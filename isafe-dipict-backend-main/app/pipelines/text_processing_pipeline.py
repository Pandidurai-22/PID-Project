from __future__ import annotations

import asyncio
import logging
import os
from pathlib import Path
from typing import Any

from app import store
from app.text_processing_client import process_from_storage

logger = logging.getLogger(__name__)

TEXT_PROCESSING_AVAILABLE_KEY = "text-detection+ocr-results"
TEXT_PIPELINE_NAME = "textProcessing"
_TEXT_PIPELINE_SEMAPHORE: asyncio.Semaphore | None = None


def _env_int(name: str, default: int) -> int:
    raw = os.getenv(name, str(default))
    try:
        value = int(str(raw).strip())
        return value if value > 0 else default
    except Exception:
        return default


def _get_text_pipeline_semaphore() -> asyncio.Semaphore:
    global _TEXT_PIPELINE_SEMAPHORE
    if _TEXT_PIPELINE_SEMAPHORE is None:
        max_concurrency = _env_int("TEXT_PROCESSING_MAX_CONCURRENCY", 4)
        _TEXT_PIPELINE_SEMAPHORE = asyncio.Semaphore(max_concurrency)
    return _TEXT_PIPELINE_SEMAPHORE


def _pick_uploaded_filename(pnid_root: Path) -> str | None:
    upload_dir = pnid_root / "upload"
    upload_files = [p for p in upload_dir.iterdir() if p.is_file()]
    if not upload_files:
        return None
    return sorted(upload_files, key=lambda p: p.name)[0].name


def _extract_text_status(payload: dict[str, Any]) -> str:
    raw = payload.get("status")
    if isinstance(raw, str):
        return raw.strip().lower()
    return ""


async def run_text_processing_pipeline(project_id: str, pnid_id: str) -> None:
    pnid_root = store.BASE / "projects" / project_id / "pnids" / pnid_id
    pnid = store.get_pnid(project_id, pnid_id)
    if pnid is None:
        logger.warning("PNID not found for text processing pipeline: %s/%s", project_id, pnid_id)
        return

    uploaded_filename = _pick_uploaded_filename(pnid_root)
    if not uploaded_filename:
        store.merge_pnid_pipeline_state(
            project_id,
            pnid_id,
            pipeline_name=TEXT_PIPELINE_NAME,
            pipeline_state="failed",
            last_error="No uploaded image found for text processing",
        )
        return

    store.merge_pnid_pipeline_state(
        project_id,
        pnid_id,
        pipeline_name=TEXT_PIPELINE_NAME,
        pipeline_state="processing",
    )

    semaphore = _get_text_pipeline_semaphore()
    async with semaphore:
        try:
            payload = await process_from_storage(
                project_id=project_id,
                pnid_id=pnid_id,
                filename=uploaded_filename,
            )
            response_status = _extract_text_status(payload)
            workflow_run_id = payload.get("workflow_run_id")
            ocr_results_path = payload.get("ocr_results_path")
            workflow_run_id_str = workflow_run_id if isinstance(workflow_run_id, str) else None
            ocr_results_path_str = ocr_results_path if isinstance(ocr_results_path, str) else None

            if response_status == "completed":
                store.merge_pnid_pipeline_state(
                    project_id,
                    pnid_id,
                    pipeline_name=TEXT_PIPELINE_NAME,
                    pipeline_state="completed",
                    available_key=TEXT_PROCESSING_AVAILABLE_KEY,
                    workflow_run_id=workflow_run_id_str,
                    ocr_results_path=ocr_results_path_str,
                )
                return

            store.merge_pnid_pipeline_state(
                project_id,
                pnid_id,
                pipeline_name=TEXT_PIPELINE_NAME,
                pipeline_state="failed",
                workflow_run_id=workflow_run_id_str,
                ocr_results_path=ocr_results_path_str,
                last_error=f"Text processing returned non-completed status: {response_status or 'missing'}",
            )
        except Exception as exc:
            logger.exception("Text processing pipeline failed for %s/%s", project_id, pnid_id)
            store.merge_pnid_pipeline_state(
                project_id,
                pnid_id,
                pipeline_name=TEXT_PIPELINE_NAME,
                pipeline_state="failed",
                last_error=str(exc),
            )
