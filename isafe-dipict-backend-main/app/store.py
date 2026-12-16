"""File-based store under data/application for projects and PNIDs."""

import base64
import json
import os
import re
import uuid
from datetime import datetime, timezone
from pathlib import Path
from threading import Lock
from typing import Any

from app.models import (
    AnalysisRun,
    AnalysisRunCreateRequest,
    AnalysisRunUpdateRequest,
    ComponentSummaryReport,
    Project,
    ProjectTagVerificationAnalysisResponse,
    ProjectCreateRequest,
    ProjectUpdateRequest,
    Pnid,
    PnidCreateRequest,
    PnidComponentSummaryStatus,
    PnidTagVerificationStatus,
    PnidUpdateRequest,
    ProjectComponentsSummaryResponse,
    RunSummary,
    TagVerificationReport,
    TagVerificationRunUpdateRequest,
)

BASE = Path(__file__).resolve().parent.parent / "data" / "application"
PROJECTS_BASE = BASE / "projects"
METADATA_FILE = "project_metadata.json"
PNID_METADATA_FILE = "pnid_metadata.json"
DUMMY_PNID_IMAGE_PATH = (
    Path(__file__).resolve().parent.parent
    / "data"
    / "dummy_response"
    / "P&ID_1.jpg"
)

_PNID_METADATA_LOCKS: dict[str, Lock] = {}
_PNID_METADATA_LOCKS_GUARD = Lock()


class ComponentSummaryPatchError(ValueError):
    """Raised when component-summary PATCH payload is invalid."""


def _ensure_dir(p: Path) -> None:
    p.mkdir(parents=True, exist_ok=True)


def _project_dir(project_id: str) -> Path:
    return PROJECTS_BASE / project_id


def _pnid_lock_key(project_id: str, pnid_id: str) -> str:
    return f"{project_id}:{pnid_id}"


def _get_pnid_lock(project_id: str, pnid_id: str) -> Lock:
    key = _pnid_lock_key(project_id, pnid_id)
    with _PNID_METADATA_LOCKS_GUARD:
        lock = _PNID_METADATA_LOCKS.get(key)
        if lock is None:
            lock = Lock()
            _PNID_METADATA_LOCKS[key] = lock
        return lock


def _is_enabled_env(name: str) -> bool:
    value = os.getenv(name, "false")
    if not isinstance(value, str):
        return False
    return value.strip().lower() in {"1", "true", "yes", "y", "on"}


def _derive_pnid_status_from_pipeline_states(
    current_status: str,
    pipeline_status: dict[str, str],
) -> str:
    enabled_pipelines = []
    if _is_enabled_env("ENABLE_SYMBOL_DETECTION_PIPELINE"):
        enabled_pipelines.append("symbolDetection")
    if _is_enabled_env("ENABLE_TEXT_PROCESSING_PIPELINE"):
        enabled_pipelines.append("textProcessing")
    if _is_enabled_env("ENABLE_CORRELATION_ENGINE_PIPELINE"):
        enabled_pipelines.append("correlationEngine")

    if not enabled_pipelines:
        return current_status

    states = [pipeline_status.get(name, "pending") for name in enabled_pipelines]
    if any(state == "processing" for state in states):
        return "processing"
    if any(state == "failed" for state in states):
        return "failed"
    if all(state == "completed" for state in states):
        return "processed"
    if all(state == "pending" for state in states):
        return "pending"
    return "processing"


def _pnids_dir(project_id: str) -> Path:
    return _project_dir(project_id) / "pnids"


def _pnid_dir(project_id: str, pnid_id: str) -> Path:
    return _pnids_dir(project_id) / pnid_id


def _ensure_pnid_folder_structure(pnid_root: Path) -> None:
    """Create full P&ID folder structure per README (upload, normalized, analysis runs)."""
    _ensure_dir(pnid_root / "upload")
    _ensure_dir(pnid_root / "normalized")
    _ensure_dir(pnid_root / "results")
    _ensure_dir(pnid_root / "results" / "symbol-detection+classification")
    _ensure_dir(pnid_root / "results" / "text-detection+ocr")
    analysis = pnid_root / "analysis"
    _ensure_dir(analysis / "component-summary" / "runs")
    _ensure_dir(analysis / "tag-verification" / "runs")
    _ensure_dir(analysis / "vetting-compliance" / "runs")


# --- Projects ---
def list_projects(limit: int = 20, offset: int = 0) -> tuple[list[Project], int]:
    _ensure_dir(PROJECTS_BASE)
    ids = [d.name for d in PROJECTS_BASE.iterdir() if d.is_dir()]
    ids.sort()
    total = len(ids)
    page = ids[offset : offset + limit]
    items = []
    for pid in page:
        p = get_project(pid)
        if p:
            items.append(p)
    return items, total


def get_project(project_id: str) -> Project | None:
    path = _project_dir(project_id) / METADATA_FILE
    if not path.exists():
        return None
    data = json.loads(path.read_text(encoding="utf-8"))
    for k in ("createdAt", "updatedAt"):
        s = data[k]
        if s.endswith("Z"):
            s = s[:-1] if s.endswith("+00:00Z") else s[:-1] + "+00:00"
        data[k] = datetime.fromisoformat(s)
    return Project(**data)


def create_project(body: ProjectCreateRequest) -> Project:
    _ensure_dir(PROJECTS_BASE)
    project_id = f"proj_{uuid.uuid4().hex[:12]}"
    now = datetime.now(timezone.utc)
    project = Project(
        id=project_id,
        name=body.name,
        description=body.description,
        createdAt=now,
        updatedAt=now,
    )
    d = _project_dir(project_id)
    _ensure_dir(d)
    path = d / METADATA_FILE
    out = project.model_dump()
    out["createdAt"] = out["createdAt"].isoformat()
    out["updatedAt"] = out["updatedAt"].isoformat()
    path.write_text(json.dumps(out, indent=2), encoding="utf-8")
    return project


def update_project(project_id: str, body: ProjectUpdateRequest) -> Project | None:
    project = get_project(project_id)
    if not project:
        return None
    update = body.model_dump(exclude_unset=True)
    if not update:
        return project
    now = datetime.now(timezone.utc)
    data = project.model_dump()
    data.update(update)
    data["updatedAt"] = now
    data["createdAt"] = project.createdAt
    updated = Project(**data)
    path = _project_dir(project_id) / METADATA_FILE
    out = updated.model_dump()
    out["createdAt"] = out["createdAt"].isoformat()
    out["updatedAt"] = out["updatedAt"].isoformat()
    path.write_text(json.dumps(out, indent=2), encoding="utf-8")
    return updated


def delete_project(project_id: str) -> bool:
    d = _project_dir(project_id)
    if not d.exists():
        return False
    import shutil
    shutil.rmtree(d)
    return True


# --- PNIDs ---
def list_pnids(project_id: str, limit: int = 20, offset: int = 0) -> tuple[list[Pnid], int] | None:
    if get_project(project_id) is None:
        return None
    pnids_dir = _pnids_dir(project_id)
    if not pnids_dir.exists():
        return [], 0
    ids = [d.name for d in pnids_dir.iterdir() if d.is_dir()]
    ids.sort()
    total = len(ids)
    page = ids[offset : offset + limit]
    items = []
    for pid in page:
        p = get_pnid(project_id, pid)
        if p:
            items.append(p)
    return items, total


NORMALIZED_IMAGE_NAME = "pnid_normalized.png"


def get_pnid_normalized_image_bytes(project_id: str, pnid_id: str) -> tuple[bytes, str] | None:
    """Return normalized P&ID image as (raw_bytes, media_type), or None if no image."""
    path = _pnid_dir(project_id, pnid_id) / "normalized" / NORMALIZED_IMAGE_NAME
    if path.exists():
        return (path.read_bytes(), "image/png")
    if DUMMY_PNID_IMAGE_PATH.exists():
        return (DUMMY_PNID_IMAGE_PATH.read_bytes(), "image/jpeg")
    return None


def get_pnid_normalized_image_b64(project_id: str, pnid_id: str) -> tuple[str, str] | None:
    """Return normalized P&ID image as (base64, media_type), or None."""
    result = get_pnid_normalized_image_bytes(project_id, pnid_id)
    if result is None:
        return None
    data, media_type = result
    return (base64.b64encode(data).decode("ascii"), media_type)

RUN_METADATA_FILE = "run_metadata.json"
ANALYSIS_TYPES = ("component-summary", "tag-verification", "vetting-compliance")
CORRELATION_ENGINE_RESULTS_DIRNAME = "correlation-engine"
CORRELATION_COMPONENT_SUMMARY_FILENAME = "component-summary.json"
CORRELATION_RELATIONS_FILENAME = "correlations.json"
SYMBOL_DETECTION_RESULTS_DIRNAME = "symbol-detection+classification"
SYMBOL_DETECTION_RESULTS_FILENAME = "results.json"
TAG_VERIFICATION_EDITABLE_REPORT_FILENAME = "report.json"
TAG_VERIFICATION_ORIGINAL_REPORT_FILENAME = "report.original.json"


def _get_runs_for_analysis_type(pnid_root: Path, analysis_type: str) -> list[RunSummary]:
    """List run dirs under analysis/<analysis_type>/runs/ and return id + status (from run_metadata.json or 'pending')."""
    runs_dir = pnid_root / "analysis" / analysis_type / "runs"
    if not runs_dir.exists():
        return []
    result = []
    for d in sorted(runs_dir.iterdir()):
        if not d.is_dir():
            continue
        run_id = d.name
        status = "pending"
        meta_path = d / RUN_METADATA_FILE
        if meta_path.exists():
            try:
                data = json.loads(meta_path.read_text(encoding="utf-8"))
                status = data.get("status", "pending")
            except (json.JSONDecodeError, TypeError):
                pass
        result.append(RunSummary(id=run_id, status=status))
    return result


def get_pnid_analysis_runs(project_id: str, pnid_id: str) -> tuple[list[RunSummary], list[RunSummary], list[RunSummary]]:
    """Return (component_summary_runs, tag_verification_runs, vetting_compliance_runs)."""
    pnid_root = _pnid_dir(project_id, pnid_id)
    if not pnid_root.exists():
        return [], [], []
    cs = _get_runs_for_analysis_type(pnid_root, "component-summary")
    tv = _get_runs_for_analysis_type(pnid_root, "tag-verification")
    vc = _get_runs_for_analysis_type(pnid_root, "vetting-compliance")
    return cs, tv, vc


def get_pnid(project_id: str, pnid_id: str) -> Pnid | None:
    path = _pnid_dir(project_id, pnid_id) / PNID_METADATA_FILE
    if not path.exists():
        return None
    data = json.loads(path.read_text(encoding="utf-8"))
    # Trust directory identifiers over on-disk metadata to avoid mismatches when
    # pnid_metadata.json was copied/hand-edited.
    data["id"] = pnid_id
    data["projectId"] = project_id
    if "tags" not in data or data["tags"] is None:
        data["tags"] = []
    for k in ("createdAt", "updatedAt"):
        s = data[k]
        if s.endswith("Z"):
            s = s[:-1] if s.endswith("+00:00Z") else s[:-1] + "+00:00"
        data[k] = datetime.fromisoformat(s)
    return Pnid(**data)


def create_pnid(
    project_id: str,
    body: PnidCreateRequest,
    *,
    file_content: bytes | None = None,
    file_filename: str | None = None,
) -> Pnid | None:
    if get_project(project_id) is None:
        return None
    pnid_id = f"pnid_{uuid.uuid4().hex[:12]}"
    now = datetime.now(timezone.utc)
    pnid = Pnid(
        id=pnid_id,
        projectId=project_id,
        status="pending",
        sourceFilename=body.sourceFilename,
        createdAt=now,
        updatedAt=now,
        pnidName=body.pnidName,
        tags=list(body.tags or []),
        description=body.description,
        comment=body.comment,
    )
    d = _pnid_dir(project_id, pnid_id)
    _ensure_dir(d)
    _ensure_pnid_folder_structure(d)
    if file_content is not None and file_filename:
        stem = Path(file_filename).stem
        ext = Path(file_filename).suffix or ".png"
        upload_name = f"{stem}_{uuid.uuid4().hex[:8]}{ext}"
        (d / "upload" / upload_name).write_bytes(file_content)
    path = d / PNID_METADATA_FILE
    out = pnid.model_dump()
    out["createdAt"] = out["createdAt"].isoformat()
    out["updatedAt"] = out["updatedAt"].isoformat()
    for _k in ("pnidName", "description", "comment"):
        if out.get(_k) is None:
            out.pop(_k, None)
    if not out.get("tags"):
        out.pop("tags", None)
    path.write_text(json.dumps(out, indent=2), encoding="utf-8")
    return pnid


def update_pnid(project_id: str, pnid_id: str, body: PnidUpdateRequest) -> Pnid | None:
    pnid = get_pnid(project_id, pnid_id)
    if not pnid:
        return None
    update = body.model_dump(exclude_unset=True)
    if not update:
        return pnid
    now = datetime.now(timezone.utc)
    data = pnid.model_dump()
    if "status" in update:
        data["status"] = update["status"]
    if "pnidName" in update:
        data["pnidName"] = update["pnidName"]
    if "tags" in update:
        data["tags"] = list(update["tags"] or [])
    if "description" in update:
        data["description"] = update["description"]
    if "comment" in update:
        data["comment"] = update["comment"]
    if "available" in update:
        # Normalize None -> [] so we always persist a list.
        data["available"] = update["available"] or []
    if "pipelineStatus" in update:
        data["pipelineStatus"] = update["pipelineStatus"] or {}
    if "pipelineTrace" in update:
        data["pipelineTrace"] = update["pipelineTrace"] or {}
    data["updatedAt"] = now
    data["createdAt"] = pnid.createdAt
    updated = Pnid(**data)
    path = _pnid_dir(project_id, pnid_id) / PNID_METADATA_FILE
    out = updated.model_dump()
    out["createdAt"] = out["createdAt"].isoformat()
    out["updatedAt"] = out["updatedAt"].isoformat()
    path.write_text(json.dumps(out, indent=2), encoding="utf-8")
    return updated


def merge_pnid_pipeline_state(
    project_id: str,
    pnid_id: str,
    *,
    pipeline_name: str,
    pipeline_state: str,
    available_key: str | None = None,
    workflow_run_id: str | None = None,
    ocr_results_path: str | None = None,
    last_error: str | None = None,
) -> Pnid | None:
    lock = _get_pnid_lock(project_id, pnid_id)
    with lock:
        pnid = get_pnid(project_id, pnid_id)
        if not pnid:
            return None

        data = pnid.model_dump()
        pipeline_status = dict(data.get("pipelineStatus") or {})
        pipeline_trace = dict(data.get("pipelineTrace") or {})
        available = set(data.get("available") or [])

        pipeline_status[pipeline_name] = pipeline_state

        trace_entry: dict[str, Any] = dict(pipeline_trace.get(pipeline_name) or {})
        trace_entry["updatedAt"] = datetime.now(timezone.utc).isoformat()
        if workflow_run_id is not None:
            trace_entry["workflowRunId"] = workflow_run_id
        if ocr_results_path is not None:
            trace_entry["ocrResultsPath"] = ocr_results_path
        if last_error:
            trace_entry["lastError"] = last_error
        elif pipeline_state == "completed":
            trace_entry.pop("lastError", None)
        pipeline_trace[pipeline_name] = trace_entry

        if available_key and pipeline_state == "completed":
            available.add(available_key)

        data["pipelineStatus"] = pipeline_status
        data["pipelineTrace"] = pipeline_trace
        data["available"] = sorted(available)
        data["status"] = _derive_pnid_status_from_pipeline_states(
            current_status=str(data.get("status") or "pending"),
            pipeline_status=pipeline_status,
        )
        data["updatedAt"] = datetime.now(timezone.utc)
        data["createdAt"] = pnid.createdAt

        updated = Pnid(**data)
        path = _pnid_dir(project_id, pnid_id) / PNID_METADATA_FILE
        out = updated.model_dump()
        out["createdAt"] = out["createdAt"].isoformat()
        out["updatedAt"] = out["updatedAt"].isoformat()
        path.write_text(json.dumps(out, indent=2), encoding="utf-8")
        return updated


def delete_pnid(project_id: str, pnid_id: str) -> bool:
    d = _pnid_dir(project_id, pnid_id)
    if not d.exists():
        return False
    import shutil
    shutil.rmtree(d)
    return True


# --- Component-summary runs ---
def _component_summary_runs_dir(project_id: str, pnid_id: str) -> Path:
    return _pnid_dir(project_id, pnid_id) / "analysis" / "component-summary" / "runs"


def _component_summary_run_dir(project_id: str, pnid_id: str, run_id: str) -> Path:
    return _component_summary_runs_dir(project_id, pnid_id) / run_id


def _tag_verification_runs_dir(project_id: str, pnid_id: str) -> Path:
    return _pnid_dir(project_id, pnid_id) / "analysis" / "tag-verification" / "runs"


def _tag_verification_run_dir(project_id: str, pnid_id: str, run_id: str) -> Path:
    return _tag_verification_runs_dir(project_id, pnid_id) / run_id


def _parse_iso_dt(value: str | None) -> datetime | None:
    if not value:
        return None
    s = value
    if s.endswith("Z"):
        s = s[:-1] if s.endswith("+00:00Z") else s[:-1] + "+00:00"
    return datetime.fromisoformat(s)


def _dump_iso_dt(value: datetime | None) -> str | None:
    if value is None:
        return None
    return value.isoformat()


def _load_json_file(path: Path, *, label: str, required: bool) -> dict[str, Any]:
    if not path.exists():
        if required:
            raise RuntimeError(f"{label} file not found: {path}")
        return {}
    try:
        payload = json.loads(path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as exc:
        if required:
            raise RuntimeError(f"{label} file is invalid JSON: {path}") from exc
        return {}
    if not isinstance(payload, dict):
        if required:
            raise RuntimeError(f"{label} file must contain a JSON object: {path}")
        return {}
    return payload


def _component_id_to_box_id(component_id: str, index: int) -> str:
    match = re.fullmatch(r"CMP_(\d+)", component_id)
    if match:
        return f"box_{int(match.group(1)):04d}"
    return f"box_{index:04d}"


def _first_non_empty_text(text_items: list[Any]) -> str:
    for item in text_items:
        if not isinstance(item, dict):
            continue
        candidate = item.get("text")
        if isinstance(candidate, str):
            normalized = candidate.strip()
            if normalized:
                return normalized
    return ""


def _build_box_to_tag_id_map(correlations_payload: dict[str, Any]) -> dict[str, str]:
    pairs = correlations_payload.get("symbol_text_pairs")
    if not isinstance(pairs, list):
        raise RuntimeError("correlations.json is missing a valid symbol_text_pairs array")

    box_to_tag: dict[str, str] = {}
    for pair in pairs:
        if not isinstance(pair, dict):
            continue
        symbol = pair.get("Symbol")
        if not isinstance(symbol, dict):
            continue
        label_id = symbol.get("label_id")
        if not isinstance(label_id, str) or not label_id.strip():
            continue
        text_items = pair.get("Text")
        if not isinstance(text_items, list):
            text_items = []
        tag_value = _first_non_empty_text(text_items)
        if tag_value:
            box_to_tag[label_id.strip()] = tag_value
    return box_to_tag


def _build_symbol_annotation_map(symbol_payload: dict[str, Any]) -> dict[str, dict[str, Any]]:
    annotation = symbol_payload.get("annotation")
    if not isinstance(annotation, list):
        return {}

    by_box_id: dict[str, dict[str, Any]] = {}
    for row in annotation:
        if not isinstance(row, dict):
            continue
        box_id = row.get("box_id")
        if isinstance(box_id, str) and box_id.strip():
            by_box_id[box_id.strip()] = row
    return by_box_id


def _build_component_summary_components(project_id: str, pnid_id: str) -> list[dict[str, Any]]:
    pnid_root = _pnid_dir(project_id, pnid_id)
    correlation_dir = pnid_root / "results" / CORRELATION_ENGINE_RESULTS_DIRNAME
    component_summary_path = correlation_dir / CORRELATION_COMPONENT_SUMMARY_FILENAME
    correlations_path = correlation_dir / CORRELATION_RELATIONS_FILENAME
    symbol_results_path = (
        pnid_root
        / "results"
        / SYMBOL_DETECTION_RESULTS_DIRNAME
        / SYMBOL_DETECTION_RESULTS_FILENAME
    )

    component_summary_payload = _load_json_file(
        component_summary_path,
        label=CORRELATION_COMPONENT_SUMMARY_FILENAME,
        required=True,
    )
    correlations_payload = _load_json_file(
        correlations_path,
        label=CORRELATION_RELATIONS_FILENAME,
        required=True,
    )
    symbol_payload = _load_json_file(
        symbol_results_path,
        label=SYMBOL_DETECTION_RESULTS_FILENAME,
        required=False,
    )

    summary_components = component_summary_payload.get("components")
    if not isinstance(summary_components, list):
        raise RuntimeError("component-summary.json is missing a valid components array")

    box_to_tag_id = _build_box_to_tag_id_map(correlations_payload)
    symbol_by_box_id = _build_symbol_annotation_map(symbol_payload)

    out: list[dict[str, Any]] = []
    for index, raw_component in enumerate(summary_components, start=1):
        if not isinstance(raw_component, dict):
            continue

        component_id_raw = raw_component.get("component_id")
        component_id = (
            component_id_raw.strip()
            if isinstance(component_id_raw, str) and component_id_raw.strip()
            else f"CMP_{index:04d}"
        )
        box_id = _component_id_to_box_id(component_id, index)
        tag_id = box_to_tag_id.get(box_id, "-")

        comp_class = raw_component.get("class")
        comp_type = raw_component.get("type")
        comp_sub_type = raw_component.get("sub_type")
        if not isinstance(comp_sub_type, str):
            comp_sub_type = raw_component.get("subtype")

        component: dict[str, Any] = {
            "component_id": component_id,
            "tag_id": tag_id,
            "class": comp_class if isinstance(comp_class, str) else "",
            "type": comp_type if isinstance(comp_type, str) else "",
            "sub_type": comp_sub_type if isinstance(comp_sub_type, str) else "",
            "description": (
                raw_component.get("description")
                if isinstance(raw_component.get("description"), str)
                else ""
            ),
            "status": (
                raw_component.get("status")
                if isinstance(raw_component.get("status"), str)
                else ""
            ),
            "comment": (
                raw_component.get("comment")
                if isinstance(raw_component.get("comment"), str)
                else ""
            ),
            "original_response": {
                "class": comp_class if isinstance(comp_class, str) else "",
                "type": comp_type if isinstance(comp_type, str) else "",
                "sub_type": comp_sub_type if isinstance(comp_sub_type, str) else "",
            },
        }

        symbol_row = symbol_by_box_id.get(box_id)
        if isinstance(symbol_row, dict):
            box_score = symbol_row.get("box_score")
            if isinstance(box_score, (int, float)):
                component["confidence"] = float(box_score)

            coordinates = symbol_row.get("coordinates")
            if isinstance(coordinates, dict):
                box_values: dict[str, float] = {}
                for key in ("x_center", "y_center", "width", "height"):
                    value = coordinates.get(key)
                    if isinstance(value, (int, float)):
                        box_values[key] = float(value)
                if len(box_values) == 4:
                    component["bounding_box"] = box_values

            classes = symbol_row.get("classification_result")
            if isinstance(classes, list) and classes:
                first = classes[0]
                if isinstance(first, dict):
                    component["original_response"] = {
                        "class": first.get("class") if isinstance(first.get("class"), str) else "",
                        "type": first.get("type") if isinstance(first.get("type"), str) else "",
                        "sub_type": first.get("subtype") if isinstance(first.get("subtype"), str) else "",
                    }

        out.append(component)

    if not out:
        raise RuntimeError("No valid components found in component-summary.json")
    return out


def _build_component_summary_report_payload(
    project_id: str,
    pnid_id: str,
    run_id: str,
    status: str,
    now: datetime,
) -> dict[str, Any]:
    components = _build_component_summary_components(project_id, pnid_id)
    iso_now = now.isoformat() + "Z"
    return {
        "metadata": {
            "project_id": project_id,
            "p_and_id_id": pnid_id,
            "run_id": run_id,
            "report_id": "component_summary",
            "status": status,
            "created_at": iso_now,
            "updated_at": iso_now,
        },
        "components": components,
    }


def get_latest_component_summary_run(project_id: str, pnid_id: str) -> AnalysisRun | None:
    """Return latest component-summary run for PNID.

    Latest is determined by run_metadata.json createdAt (fallback to run dir mtime).
    """
    runs_dir = _component_summary_runs_dir(project_id, pnid_id)
    if not runs_dir.exists():
        return None

    best: AnalysisRun | None = None
    best_key: tuple[datetime, float] | None = None
    for d in runs_dir.iterdir():
        if not d.is_dir():
            continue
        run_id = d.name
        run = get_component_summary_run_metadata(project_id, pnid_id, run_id)
        if not run:
            continue
        mtime = d.stat().st_mtime
        created = run.createdAt or datetime.fromtimestamp(mtime, tz=timezone.utc)
        key = (created, mtime)
        if best_key is None or key > best_key:
            best_key = key
            best = run
    return best


def get_latest_tag_verification_run(project_id: str, pnid_id: str) -> AnalysisRun | None:
    """Return latest tag-verification run for PNID."""
    runs_dir = _tag_verification_runs_dir(project_id, pnid_id)
    if not runs_dir.exists():
        return None

    best: AnalysisRun | None = None
    best_key: tuple[datetime, float] | None = None
    for d in runs_dir.iterdir():
        if not d.is_dir():
            continue
        run_id = d.name
        run = get_tag_verification_run_metadata(project_id, pnid_id, run_id)
        if not run:
            continue
        mtime = d.stat().st_mtime
        created = run.createdAt or datetime.fromtimestamp(mtime, tz=timezone.utc)
        key = (created, mtime)
        if best_key is None or key > best_key:
            best_key = key
            best = run
    return best


def list_component_summary_runs(
    project_id: str, pnid_id: str, limit: int = 20, offset: int = 0
) -> tuple[list[AnalysisRun], int] | None:
    """List component-summary runs for a PNID with pagination."""
    if get_pnid(project_id, pnid_id) is None:
        return None
    runs_dir = _component_summary_runs_dir(project_id, pnid_id)
    if not runs_dir.exists():
        return [], 0
    ids = [d.name for d in runs_dir.iterdir() if d.is_dir()]
    ids.sort()
    total = len(ids)
    page = ids[offset : offset + limit]
    items: list[AnalysisRun] = []
    for run_id in page:
        run = get_component_summary_run_metadata(project_id, pnid_id, run_id)
        if run:
            items.append(run)
    return items, total


def get_component_summary_run_metadata(
    project_id: str, pnid_id: str, run_id: str
) -> AnalysisRun | None:
    """Return AnalysisRun metadata for a single component-summary run."""
    d = _component_summary_run_dir(project_id, pnid_id, run_id)
    meta_path = d / RUN_METADATA_FILE
    if not meta_path.exists():
        return None
    data = json.loads(meta_path.read_text(encoding="utf-8"))
    # Ensure required identifiers are present
    data.setdefault("id", run_id)
    data.setdefault("projectId", project_id)
    data.setdefault("pnidId", pnid_id)
    data.setdefault("analysisType", "component-summary")
    # Parse datetimes
    for key in ("createdAt", "startedAt", "completedAt"):
        if key in data and data[key]:
            data[key] = _parse_iso_dt(data[key])
        else:
            data[key] = None
    return AnalysisRun(**data)


def create_component_summary_run(
    project_id: str,
    pnid_id: str,
    body: AnalysisRunCreateRequest | None = None,
) -> AnalysisRun | None:
    """Create a completed component-summary run and persist report from real results."""
    if get_pnid(project_id, pnid_id) is None:
        return None
    run_id = f"run_{uuid.uuid4().hex[:8]}"
    now = datetime.now(timezone.utc)
    analysis_type = "component-summary"
    status = "completed"
    report_payload = _build_component_summary_report_payload(
        project_id=project_id,
        pnid_id=pnid_id,
        run_id=run_id,
        status=status,
        now=now,
    )

    runs_dir = _component_summary_runs_dir(project_id, pnid_id)
    _ensure_dir(runs_dir)

    run_dir = _component_summary_run_dir(project_id, pnid_id, run_id)
    _ensure_dir(run_dir)

    rel_report_path = f"analysis/component-summary/runs/{run_id}/report.json"
    run = AnalysisRun(
        id=run_id,
        projectId=project_id,
        pnidId=pnid_id,
        analysisType=analysis_type,
        status=status,
        createdAt=now,
        startedAt=now,
        completedAt=now,
        reportPath=rel_report_path,
        notes=body.notes if body else None,
    )

    # Write metadata
    meta_out = run.model_dump()
    for key in ("createdAt", "startedAt", "completedAt"):
        meta_out[key] = _dump_iso_dt(meta_out[key])
    (run_dir / RUN_METADATA_FILE).write_text(json.dumps(meta_out, indent=2), encoding="utf-8")

    (run_dir / "report.json").write_text(json.dumps(report_payload, indent=2), encoding="utf-8")

    return run


def get_component_summary_report(
    project_id: str, pnid_id: str, run_id: str
) -> ComponentSummaryReport | None:
    """Return full component-summary report for a run."""
    run_dir = _component_summary_run_dir(project_id, pnid_id, run_id)
    report_path = run_dir / "report.json"
    if not report_path.exists():
        return None
    data = json.loads(report_path.read_text(encoding="utf-8"))
    return ComponentSummaryReport(**data)


def update_component_summary_run(
    project_id: str,
    pnid_id: str,
    run_id: str,
    body: AnalysisRunUpdateRequest,
) -> AnalysisRun | None:
    """Patch component-summary run metadata and optionally component fields.

    - Metadata (status/reportPath/notes) is stored in run_metadata.json.
    - Component-level edits (componentUpdates) are applied into report.json by
      matching on component_id and updating:
        class, type, sub_type, description, status, comment.
    """
    if get_pnid(project_id, pnid_id) is None:
        return None
    run_dir = _component_summary_run_dir(project_id, pnid_id, run_id)
    meta_path = run_dir / RUN_METADATA_FILE
    if not meta_path.exists():
        return None
    data = json.loads(meta_path.read_text(encoding="utf-8"))
    update = body.model_dump(exclude_unset=True, by_alias=True)
    component_updates = update.pop("componentUpdates", None)
    component_creates = update.pop("componentCreates", None)
    component_deletes = update.pop("componentDeletes", None)
    for key, value in update.items():
        data[key] = value

    # If status moved to completed and no completedAt yet, set it
    if update.get("status") == "completed" and not data.get("completedAt"):
        data["completedAt"] = datetime.now(timezone.utc).isoformat()

    # Apply componentUpdates into report.json if provided
    if component_updates or component_creates or component_deletes:
        report_path = run_dir / "report.json"
        if report_path.exists():
            report_data = json.loads(report_path.read_text(encoding="utf-8"))
            components = [
                c for c in (report_data.get("components") or []) if isinstance(c, dict)
            ]
            existing_ids = {
                str(c.get("component_id"))
                for c in components
                if c.get("component_id") is not None
            }

            delete_list = [
                str(component_id)
                for component_id in (component_deletes or [])
                if component_id is not None
            ]
            missing_delete_ids = sorted(set(delete_list) - existing_ids)
            if missing_delete_ids:
                raise ComponentSummaryPatchError(
                    f"componentDeletes contains unknown component_id values: {missing_delete_ids}"
                )
            delete_set = set(delete_list)

            # Deletes first.
            components = [
                component
                for component in components
                if str(component.get("component_id")) not in delete_set
            ]

            # Updates next (delete wins if same id appears in both).
            components_by_id: dict[str, dict[str, Any]] = {}
            for component in components:
                component_id = component.get("component_id")
                if component_id is None:
                    continue
                components_by_id[str(component_id)] = component
            for cu in (component_updates or []):
                comp_id = cu.get("component_id")
                if not comp_id:
                    continue
                comp_id = str(comp_id)
                if comp_id in delete_set:
                    continue
                target = components_by_id.get(comp_id)
                if target is None:
                    continue
                changes = {
                    k: v
                    for k, v in cu.items()
                    if k in {"class", "type", "sub_type", "description", "status", "comment"} and v is not None
                }
                target.update(changes)

            # Creates last.
            used_ids = set(components_by_id.keys())
            numeric_suffixes = []
            for component_id in used_ids:
                match = re.fullmatch(r"CMP_(\d+)", component_id)
                if match:
                    numeric_suffixes.append(int(match.group(1)))
            next_suffix = (max(numeric_suffixes) + 1) if numeric_suffixes else 1
            for create_payload in (component_creates or []):
                component_id = f"CMP_{next_suffix:04d}"
                next_suffix += 1
                while component_id in used_ids:
                    component_id = f"CMP_{next_suffix:04d}"
                    next_suffix += 1
                new_component = {
                    **create_payload,
                    "component_id": component_id,
                    "status": "user_added",
                    "confidence": None,
                }
                components.append(new_component)
                used_ids.add(component_id)

            report_data["components"] = components
            report_path.write_text(json.dumps(report_data, indent=2), encoding="utf-8")

    # Build AnalysisRun instance with parsed datetimes
    for key in ("createdAt", "startedAt", "completedAt"):
        if key in data and data[key]:
            data[key] = _parse_iso_dt(data[key])
        else:
            data[key] = None
    data.setdefault("id", run_id)
    data.setdefault("projectId", project_id)
    data.setdefault("pnidId", pnid_id)
    data.setdefault("analysisType", "component-summary")
    run = AnalysisRun(**data)

    out = run.model_dump()
    for key in ("createdAt", "startedAt", "completedAt"):
        out[key] = _dump_iso_dt(out[key])
    meta_path.write_text(json.dumps(out, indent=2), encoding="utf-8")
    return run


def delete_component_summary_run(project_id: str, pnid_id: str, run_id: str) -> bool:
    """Delete a component-summary run directory."""
    run_dir = _component_summary_run_dir(project_id, pnid_id, run_id)
    if not run_dir.exists():
        return False
    import shutil
    shutil.rmtree(run_dir)
    return True


def list_tag_verification_runs(
    project_id: str, pnid_id: str, limit: int = 20, offset: int = 0
) -> tuple[list[AnalysisRun], int] | None:
    if get_pnid(project_id, pnid_id) is None:
        return None
    runs_dir = _tag_verification_runs_dir(project_id, pnid_id)
    if not runs_dir.exists():
        return [], 0
    ids = [d.name for d in runs_dir.iterdir() if d.is_dir()]
    ids.sort()
    total = len(ids)
    page = ids[offset : offset + limit]
    items: list[AnalysisRun] = []
    for run_id in page:
        run = get_tag_verification_run_metadata(project_id, pnid_id, run_id)
        if run:
            items.append(run)
    return items, total


def get_tag_verification_run_metadata(project_id: str, pnid_id: str, run_id: str) -> AnalysisRun | None:
    run_dir = _tag_verification_run_dir(project_id, pnid_id, run_id)
    meta_path = run_dir / RUN_METADATA_FILE
    if not meta_path.exists():
        return None
    data = json.loads(meta_path.read_text(encoding="utf-8"))
    data.setdefault("id", run_id)
    data.setdefault("projectId", project_id)
    data.setdefault("pnidId", pnid_id)
    data.setdefault("analysisType", "tag-verification")
    for key in ("createdAt", "startedAt", "completedAt"):
        if key in data and data[key]:
            data[key] = _parse_iso_dt(data[key])
        else:
            data[key] = None
    return AnalysisRun(**data)


def create_tag_verification_run(
    project_id: str,
    pnid_id: str,
    report_payload: dict[str, Any],
    body: AnalysisRunCreateRequest | None = None,
) -> AnalysisRun | None:
    if get_pnid(project_id, pnid_id) is None:
        return None

    run_id = f"run_{uuid.uuid4().hex[:8]}"
    now = datetime.now(timezone.utc)
    external_status = str(report_payload.get("status") or "").strip().lower()
    status = "completed" if external_status in {"success", "completed"} else "failed"

    run_dir = _tag_verification_run_dir(project_id, pnid_id, run_id)
    _ensure_dir(run_dir)

    rel_report_path = f"analysis/tag-verification/runs/{run_id}/{TAG_VERIFICATION_EDITABLE_REPORT_FILENAME}"
    run = AnalysisRun(
        id=run_id,
        projectId=project_id,
        pnidId=pnid_id,
        analysisType="tag-verification",
        status=status,
        createdAt=now,
        startedAt=now,
        completedAt=now,
        reportPath=rel_report_path,
        notes=body.notes if body else None,
    )

    meta_out = run.model_dump()
    for key in ("createdAt", "startedAt", "completedAt"):
        meta_out[key] = _dump_iso_dt(meta_out[key])
    (run_dir / RUN_METADATA_FILE).write_text(json.dumps(meta_out, indent=2), encoding="utf-8")
    (run_dir / TAG_VERIFICATION_ORIGINAL_REPORT_FILENAME).write_text(
        json.dumps(report_payload, indent=2),
        encoding="utf-8",
    )
    (run_dir / TAG_VERIFICATION_EDITABLE_REPORT_FILENAME).write_text(
        json.dumps(report_payload, indent=2),
        encoding="utf-8",
    )
    return run


def get_tag_verification_report(
    project_id: str,
    pnid_id: str,
    run_id: str,
    *,
    original: bool = False,
) -> TagVerificationReport | None:
    run_dir = _tag_verification_run_dir(project_id, pnid_id, run_id)
    filename = (
        TAG_VERIFICATION_ORIGINAL_REPORT_FILENAME
        if original
        else TAG_VERIFICATION_EDITABLE_REPORT_FILENAME
    )
    report_path = run_dir / filename
    if not report_path.exists():
        return None
    data = json.loads(report_path.read_text(encoding="utf-8"))
    if not isinstance(data, dict):
        return None
    return TagVerificationReport(**data)


def update_tag_verification_run(
    project_id: str,
    pnid_id: str,
    run_id: str,
    body: TagVerificationRunUpdateRequest,
) -> AnalysisRun | None:
    if get_pnid(project_id, pnid_id) is None:
        return None
    run_dir = _tag_verification_run_dir(project_id, pnid_id, run_id)
    meta_path = run_dir / RUN_METADATA_FILE
    report_path = run_dir / TAG_VERIFICATION_EDITABLE_REPORT_FILENAME
    if not meta_path.exists() or not report_path.exists():
        return None

    data = json.loads(meta_path.read_text(encoding="utf-8"))
    update = body.model_dump(exclude_unset=True)
    issue_updates = update.pop("issueUpdates", None)
    for key, value in update.items():
        data[key] = value

    if update.get("status") == "completed" and not data.get("completedAt"):
        data["completedAt"] = datetime.now(timezone.utc).isoformat()

    if issue_updates:
        report_data = json.loads(report_path.read_text(encoding="utf-8"))
        results = report_data.get("results")
        if isinstance(results, list):
            issues_by_id: dict[str, dict[str, Any]] = {}
            for row in results:
                if not isinstance(row, dict):
                    continue
                issue_id = row.get("Issue_ID")
                if isinstance(issue_id, str) and issue_id.strip():
                    issues_by_id[issue_id.strip()] = row

            for issue_update in issue_updates:
                issue_id = issue_update.get("issue_id")
                if not isinstance(issue_id, str) or issue_id not in issues_by_id:
                    continue
                target = issues_by_id[issue_id]
                alias_changes = {
                    "Issue Type": issue_update.get("issue_type"),
                    "Issue Description": issue_update.get("issue_description"),
                    "Severity": issue_update.get("severity"),
                    "Suggested Action": issue_update.get("suggested_action"),
                    "Additional Comments": issue_update.get("additional_comments"),
                }
                for alias_key, alias_value in alias_changes.items():
                    if alias_value is not None:
                        target[alias_key] = alias_value
            report_data["results"] = list(issues_by_id.values())
            report_path.write_text(json.dumps(report_data, indent=2), encoding="utf-8")

    for key in ("createdAt", "startedAt", "completedAt"):
        if key in data and data[key]:
            data[key] = _parse_iso_dt(data[key])
        else:
            data[key] = None
    data.setdefault("id", run_id)
    data.setdefault("projectId", project_id)
    data.setdefault("pnidId", pnid_id)
    data.setdefault("analysisType", "tag-verification")
    run = AnalysisRun(**data)

    out = run.model_dump()
    for key in ("createdAt", "startedAt", "completedAt"):
        out[key] = _dump_iso_dt(out[key])
    meta_path.write_text(json.dumps(out, indent=2), encoding="utf-8")
    return run


def delete_tag_verification_run(project_id: str, pnid_id: str, run_id: str) -> bool:
    run_dir = _tag_verification_run_dir(project_id, pnid_id, run_id)
    if not run_dir.exists():
        return False
    import shutil

    shutil.rmtree(run_dir)
    return True


def get_project_components_summary(project_id: str) -> ProjectComponentsSummaryResponse | None:
    project = get_project(project_id)
    if project is None:
        return None

    pnids: list[Pnid] = []
    limit = 100
    offset = 0
    while True:
        result = list_pnids(project_id, limit=limit, offset=offset)
        if result is None:
            return None
        items, total = result
        pnids.extend(items)
        offset += limit
        if offset >= total:
            break

    pnid_statuses: list[PnidComponentSummaryStatus] = []
    combined_components: list[dict] = []

    for pnid in pnids:
        pnid_id = pnid.id
        run = get_latest_component_summary_run(project_id, pnid_id)
        if not run:
            pnid_statuses.append(
                PnidComponentSummaryStatus(pnidId=pnid_id, runId=None, status=None)
            )
            continue

        is_completed = (run.status or "").lower() == "completed"
        report = (
            get_component_summary_report(project_id, pnid_id, run.id)
            if is_completed
            else None
        )

        pnid_statuses.append(
            PnidComponentSummaryStatus(pnidId=pnid_id, runId=run.id, status=run.status)
        )

        if report is None:
            continue

        for comp in report.components:
            if not isinstance(comp, dict):
                continue
            out = dict(comp)
            out["pnid_id"] = pnid_id
            out["run_id"] = run.id
            combined_components.append(out)

    return ProjectComponentsSummaryResponse(
        project=project,
        pnids=pnid_statuses,
        components=combined_components,
    )


def get_project_tag_verification_analysis(
    project_id: str,
) -> ProjectTagVerificationAnalysisResponse | None:
    project = get_project(project_id)
    if project is None:
        return None

    pnids: list[Pnid] = []
    limit = 100
    offset = 0
    while True:
        result = list_pnids(project_id, limit=limit, offset=offset)
        if result is None:
            return None
        items, total = result
        pnids.extend(items)
        offset += limit
        if offset >= total:
            break

    pnid_statuses: list[PnidTagVerificationStatus] = []
    combined_issues: list[dict[str, Any]] = []

    for pnid in pnids:
        pnid_id = pnid.id
        run = get_latest_tag_verification_run(project_id, pnid_id)
        if not run:
            pnid_statuses.append(PnidTagVerificationStatus(pnidId=pnid_id, runId=None, status=None))
            continue

        pnid_statuses.append(PnidTagVerificationStatus(pnidId=pnid_id, runId=run.id, status=run.status))
        report = get_tag_verification_report(project_id, pnid_id, run.id)
        if report is None:
            continue

        for issue in report.results:
            if not isinstance(issue, dict):
                continue
            out = dict(issue)
            out["pnid_id"] = pnid_id
            out["run_id"] = run.id
            combined_issues.append(out)

    return ProjectTagVerificationAnalysisResponse(
        project=project,
        pnids=pnid_statuses,
        issues=combined_issues,
    )
