import asyncio
import json
import logging
import os
from typing import Any
from urllib.parse import urljoin

import httpx
from fastapi import FastAPI, File, Form, HTTPException, Query, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response

from app.models import (
    AnalysisRun,
    AnalysisRunCreateRequest,
    AnalysisRunListResponse,
    AnalysisRunUpdateRequest,
    ComponentSummaryReport,
    ProjectComponentsSummaryResponse,
    ProjectTagVerificationAnalysisResponse,
    Project,
    ProjectCreateRequest,
    ProjectUpdateRequest,
    Pnid,
    PnidBatchCreateResponse,
    PnidCreateRequest,
    PnidDetail,
    PnidListResponse,
    PnidUpdateRequest,
    TagVerificationReport,
    TagVerificationRunUpdateRequest,
)
from app import store
from app.pipelines.full_processing_pipeline import (
    run_full_processing_pipeline,
    run_full_processing_rerun_pipeline,
)
from app.pipelines.symbol_detection_pipeline import run_symbol_detection_pipeline
from app.pipelines.text_processing_pipeline import run_text_processing_pipeline

logger = logging.getLogger(__name__)


def _is_truthy_env(value: str | None) -> bool:
    if not isinstance(value, str):
        return False
    return value.strip().lower() in {"1", "true", "yes", "y", "on"}


def _spawn_pipeline_task(task: asyncio.Task[None], *, label: str) -> None:
    # Ensure exceptions in background tasks are visible in server logs.
    def _on_task_done(t: asyncio.Task[None]) -> None:
        try:
            t.result()
        except Exception:
            logger.exception("%s task failed", label)

    task.add_done_callback(_on_task_done)


def _env(name: str, default: str) -> str:
    value = os.getenv(name, default)
    return value.strip() if isinstance(value, str) else default


async def _call_tag_verify(project_id: str, pnid_id: str) -> dict[str, Any]:
    base_url = _env("TAG_VERIFY_BASE_URL", "http://127.0.0.1:6010")
    endpoint = _env("TAG_VERIFY_PATH", "/tag/verify")
    timeout_s = float(_env("TAG_VERIFY_TIMEOUT_S", "900"))
    max_retries = int(_env("TAG_VERIFY_RETRY_ON_MISSING_CORRELATION_RETRIES", "3"))
    retry_delay_s = float(_env("TAG_VERIFY_RETRY_ON_MISSING_CORRELATION_DELAY_S", "2"))
    target_url = urljoin(base_url.rstrip("/") + "/", endpoint.lstrip("/"))
    payload = {"project_id": project_id, "pnid_id": pnid_id}

    async with httpx.AsyncClient(timeout=timeout_s) as client:
        for attempt in range(max_retries + 1):
            response = await client.post(
                target_url,
                json=payload,
                headers={"Content-Type": "application/json"},
            )
            if response.status_code == 404 and "Correlation JSON missing" in response.text:
                if attempt < max_retries:
                    await asyncio.sleep(retry_delay_s)
                    continue
            response.raise_for_status()
            data = response.json()
            if not isinstance(data, dict):
                raise RuntimeError(f"Unexpected tag verify response type: {type(data)}")
            return data
    raise RuntimeError("Tag verify retries exhausted without response")

app = FastAPI(
    title="isafe-dipict-backend API",
    version="0.1.0",
    description="Projects and PNIDs API; data stored under data/application.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# --- Projects ---


@app.get("/projects", tags=["Projects"])
def list_projects(
    limit: int = Query(20, ge=1, le=100, description="Max items"),
    offset: int = Query(0, ge=0, description="Items to skip"),
):
    items, total = store.list_projects(limit=limit, offset=offset)
    return {"items": items, "total": total, "limit": limit, "offset": offset}


@app.post("/projects", response_model=Project, status_code=201, tags=["Projects"])
def create_project(body: ProjectCreateRequest):
    return store.create_project(body)


@app.get("/projects/{project_id}", response_model=Project, tags=["Projects"])
def get_project(project_id: str):
    project = store.get_project(project_id)
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    return project


@app.patch("/projects/{project_id}", response_model=Project, tags=["Projects"])
def update_project(project_id: str, body: ProjectUpdateRequest):
    project = store.update_project(project_id, body)
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    return project


@app.delete("/projects/{project_id}", status_code=204, tags=["Projects"])
def delete_project(project_id: str):
    if not store.delete_project(project_id):
        raise HTTPException(status_code=404, detail="Project not found")


# ---   PROJECT COMPONENTS SUMMARY ---
@app.get(
    "/projects/{project_id}/components-summary",
    response_model=ProjectComponentsSummaryResponse,
    tags=["ComponentsSummary"],
)
def get_components_summary(project_id: str):
    result = store.get_project_components_summary(project_id)
    if result is None:
        raise HTTPException(status_code=404, detail="Project not found")
    return result


@app.get(
    "/projects/{project_id}/tag-verification-analysis",
    response_model=ProjectTagVerificationAnalysisResponse,
    tags=["TagVerificationAnalysis"],
)
def get_project_tag_verification_analysis(project_id: str):
    result = store.get_project_tag_verification_analysis(project_id)
    if result is None:
        raise HTTPException(status_code=404, detail="Project not found")
    return result



# --- PNIDs (scoped by project_id) ---


def _parse_tags_form(tags: str | None) -> list[str]:
    """Accept JSON array string (e.g. '["a","b"]') or comma-separated tags."""
    if tags is None or not str(tags).strip():
        return []
    s = str(tags).strip()
    try:
        parsed = json.loads(s)
        if isinstance(parsed, list):
            return [str(x).strip() for x in parsed if str(x).strip()]
    except json.JSONDecodeError:
        pass
    return [part.strip() for part in s.split(",") if part.strip()]


@app.get(
    "/projects/{project_id}/pnids",
    response_model=PnidListResponse,
    tags=["PNIDs"],
    summary="List P&IDs for project",
)
def list_pnids(
    project_id: str,
    limit: int = Query(20, ge=1, le=100),
    offset: int = Query(0, ge=0),
):
    """Returns a paginated list of P&IDs including pnidName, tags, description, comment, pipeline fields, and timestamps."""
    result = store.list_pnids(project_id, limit=limit, offset=offset)
    if result is None:
        raise HTTPException(status_code=404, detail="Project not found")
    items, total = result
    return PnidListResponse(items=items, total=total, limit=limit, offset=offset)


@app.post(
    "/projects/{project_id}/pnids",
    response_model=PnidBatchCreateResponse,
    status_code=201,
    tags=["PNIDs"],
    summary="Create P&ID(s) – single or batch image upload",
)
async def create_pnid(
    project_id: str,
    pnidName: str | None = Form(None, description="Display name for the P&ID (applies to all when batch)"),
    tags: str | None = Form(
        None,
        description='Tag list as JSON array (e.g. ["area-a","rev-1"]) or comma-separated',
    ),
    description: str | None = Form(None, description="Optional description (applies to all when batch)"),
    comment: str | None = Form(None, description="Optional comment (applies to all when batch)"),
    images: list[UploadFile] = File(..., description="One or more P&ID image files (single or batch)"),
):
    """Upload one or multiple P&ID images. Creates one PNID per image; each uses its file's name as sourceFilename."""
    if not images:
        raise HTTPException(status_code=400, detail="At least one image file is required")
    tag_list = _parse_tags_form(tags)
    created: list[Pnid] = []
    for img in images:
        if not img.filename:
            continue
        file_content = await img.read()
        source_filename = img.filename
        body = PnidCreateRequest(
            sourceFilename=source_filename,
            pnidName=pnidName,
            tags=tag_list,
            description=description,
            comment=comment,
        )
        pnid = store.create_pnid(project_id, body, file_content=file_content, file_filename=source_filename)
        if pnid:
            created.append(pnid)
    if not created:
        raise HTTPException(status_code=404, detail="Project not found")

    enable_symbol_detection = _is_truthy_env(os.getenv("ENABLE_SYMBOL_DETECTION_PIPELINE", "false"))
    enable_text_processing = _is_truthy_env(os.getenv("ENABLE_TEXT_PROCESSING_PIPELINE", "false"))
    enable_correlation_engine = _is_truthy_env(os.getenv("ENABLE_CORRELATION_ENGINE_PIPELINE", "false"))
    for pnid in created:
        if enable_correlation_engine:
            _spawn_pipeline_task(
                asyncio.create_task(run_full_processing_pipeline(project_id, pnid.id)),
                label="Full processing pipeline",
            )
            continue
        if enable_symbol_detection:
            _spawn_pipeline_task(
                asyncio.create_task(run_symbol_detection_pipeline(project_id, pnid.id)),
                label="Symbol detection pipeline",
            )
        if enable_text_processing:
            _spawn_pipeline_task(
                asyncio.create_task(run_text_processing_pipeline(project_id, pnid.id)),
                label="Text processing pipeline",
            )

    return PnidBatchCreateResponse(items=created)


@app.get("/projects/{project_id}/pnids/{pnid_id}", response_model=PnidDetail, tags=["PNIDs"])
def get_pnid(project_id: str, pnid_id: str):
    pnid = store.get_pnid(project_id, pnid_id)
    if not pnid:
        raise HTTPException(status_code=404, detail="PNID not found")
    has_image = store.get_pnid_normalized_image_bytes(project_id, pnid_id) is not None
    image_url = (
        f"/projects/{project_id}/pnids/{pnid_id}/image" if has_image else None
    )
    cs_runs, tv_runs, vc_runs = store.get_pnid_analysis_runs(project_id, pnid_id)
    return PnidDetail(
        **pnid.model_dump(),
        normalizedImage=None,
        imageUrl=image_url,
        componentSummaryRuns=cs_runs,
        tagVerificationRuns=tv_runs,
        vettingComplianceRuns=vc_runs,
    )


@app.get(
    "/projects/{project_id}/pnids/{pnid_id}/image",
    response_class=Response,
    tags=["PNIDs"],
    summary="Get PNID normalized image",
)
def get_pnid_image(project_id: str, pnid_id: str):
    """Returns the normalized P&ID image as binary (PNG or JPEG). Use imageUrl from GET PNID detail for the URL."""
    if store.get_pnid(project_id, pnid_id) is None:
        raise HTTPException(status_code=404, detail="PNID not found")
    result = store.get_pnid_normalized_image_bytes(project_id, pnid_id)
    if result is None:
        raise HTTPException(status_code=404, detail="Image not found")
    content, media_type = result
    return Response(content=content, media_type=media_type)


@app.patch(
    "/projects/{project_id}/pnids/{pnid_id}",
    response_model=Pnid,
    tags=["PNIDs"],
)
def update_pnid(project_id: str, pnid_id: str, body: PnidUpdateRequest):
    pnid = store.update_pnid(project_id, pnid_id, body)
    if not pnid:
        raise HTTPException(status_code=404, detail="PNID not found")
    return pnid


@app.delete(
    "/projects/{project_id}/pnids/{pnid_id}",
    status_code=204,
    tags=["PNIDs"],
)
def delete_pnid(project_id: str, pnid_id: str):
    if not store.delete_pnid(project_id, pnid_id):
        raise HTTPException(status_code=404, detail="PNID not found")


# --- Component-summary runs ---


@app.get(
    "/projects/{project_id}/pnids/{pnid_id}/component-summary/runs",
    response_model=AnalysisRunListResponse,
    tags=["ComponentSummaryRuns"],
)
def list_component_summary_runs(
    project_id: str,
    pnid_id: str,
    limit: int = Query(20, ge=1, le=100),
    offset: int = Query(0, ge=0),
):
    result = store.list_component_summary_runs(project_id, pnid_id, limit=limit, offset=offset)
    if result is None:
        raise HTTPException(status_code=404, detail="PNID not found")
    items, total = result
    return AnalysisRunListResponse(items=items, total=total, limit=limit, offset=offset)


@app.post(
    "/projects/{project_id}/pnids/{pnid_id}/component-summary/runs",
    response_model=AnalysisRun,
    status_code=201,
    tags=["ComponentSummaryRuns"],
)
async def create_component_summary_run(
    project_id: str,
    pnid_id: str,
    body: AnalysisRunCreateRequest,
):
    await run_full_processing_rerun_pipeline(project_id, pnid_id)
    try:
        run = store.create_component_summary_run(project_id, pnid_id, body)
    except RuntimeError as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc
    if not run:
        raise HTTPException(status_code=404, detail="PNID not found")
    return run


@app.get(
    "/projects/{project_id}/pnids/{pnid_id}/component-summary/runs/{run_id}",
    response_model=ComponentSummaryReport,
    tags=["ComponentSummaryRuns"],
)
def get_component_summary_run(
    project_id: str,
    pnid_id: str,
    run_id: str,
):
    report = store.get_component_summary_report(project_id, pnid_id, run_id)
    if not report:
        raise HTTPException(status_code=404, detail="Run not found")
    return report


@app.patch(
    "/projects/{project_id}/pnids/{pnid_id}/component-summary/runs/{run_id}",
    response_model=AnalysisRun,
    tags=["ComponentSummaryRuns"],
)
def update_component_summary_run(
    project_id: str,
    pnid_id: str,
    run_id: str,
    body: AnalysisRunUpdateRequest,
):
    try:
        run = store.update_component_summary_run(project_id, pnid_id, run_id, body)
    except store.ComponentSummaryPatchError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    if not run:
        raise HTTPException(status_code=404, detail="Run not found")
    return run


@app.delete(
    "/projects/{project_id}/pnids/{pnid_id}/component-summary/runs/{run_id}",
    status_code=204,
    tags=["ComponentSummaryRuns"],
)
def delete_component_summary_run(
    project_id: str,
    pnid_id: str,
    run_id: str,
):
    if not store.delete_component_summary_run(project_id, pnid_id, run_id):
        raise HTTPException(status_code=404, detail="Run not found")


# --- Tag-verification runs ---
@app.get(
    "/projects/{project_id}/pnids/{pnid_id}/tag-verification/runs",
    response_model=AnalysisRunListResponse,
    tags=["TagVerificationRuns"],
)
def list_tag_verification_runs(
    project_id: str,
    pnid_id: str,
    limit: int = Query(20, ge=1, le=100),
    offset: int = Query(0, ge=0),
):
    result = store.list_tag_verification_runs(project_id, pnid_id, limit=limit, offset=offset)
    if result is None:
        raise HTTPException(status_code=404, detail="PNID not found")
    items, total = result
    return AnalysisRunListResponse(items=items, total=total, limit=limit, offset=offset)


@app.post(
    "/projects/{project_id}/pnids/{pnid_id}/tag-verification/runs",
    response_model=AnalysisRun,
    status_code=201,
    tags=["TagVerificationRuns"],
)
async def create_tag_verification_run(
    project_id: str,
    pnid_id: str,
    body: AnalysisRunCreateRequest,
):
    await run_full_processing_rerun_pipeline(project_id, pnid_id)
    try:
        report_payload = await _call_tag_verify(project_id, pnid_id)
    except httpx.HTTPStatusError as exc:
        detail = exc.response.text or str(exc)
        raise HTTPException(status_code=502, detail=detail) from exc
    except httpx.HTTPError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc
    except RuntimeError as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc

    run = store.create_tag_verification_run(project_id, pnid_id, report_payload, body)
    if not run:
        raise HTTPException(status_code=404, detail="PNID not found")
    return run


@app.get(
    "/projects/{project_id}/pnids/{pnid_id}/tag-verification/runs/{run_id}",
    response_model=TagVerificationReport,
    tags=["TagVerificationRuns"],
)
def get_tag_verification_run(
    project_id: str,
    pnid_id: str,
    run_id: str,
    original: bool = Query(False, description="Return immutable original response when true."),
):
    report = store.get_tag_verification_report(project_id, pnid_id, run_id, original=original)
    if not report:
        raise HTTPException(status_code=404, detail="Run not found")
    return report


@app.patch(
    "/projects/{project_id}/pnids/{pnid_id}/tag-verification/runs/{run_id}",
    response_model=AnalysisRun,
    tags=["TagVerificationRuns"],
)
def update_tag_verification_run(
    project_id: str,
    pnid_id: str,
    run_id: str,
    body: TagVerificationRunUpdateRequest,
):
    run = store.update_tag_verification_run(project_id, pnid_id, run_id, body)
    if not run:
        raise HTTPException(status_code=404, detail="Run not found")
    return run


@app.delete(
    "/projects/{project_id}/pnids/{pnid_id}/tag-verification/runs/{run_id}",
    status_code=204,
    tags=["TagVerificationRuns"],
)
def delete_tag_verification_run(
    project_id: str,
    pnid_id: str,
    run_id: str,
):
    if not store.delete_tag_verification_run(project_id, pnid_id, run_id):
        raise HTTPException(status_code=404, detail="Run not found")
