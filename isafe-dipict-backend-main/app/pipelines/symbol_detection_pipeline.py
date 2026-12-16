from __future__ import annotations

import asyncio
import logging
import os
from pathlib import Path

from app import store
from app.image_preprocessor import preprocess_pnid_image_to_normalized
from app.symbol_detection_client import download_results_json, poll_infer, start_infer

logger = logging.getLogger(__name__)


SYMBOL_DETECTION_AVAILABLE_KEY = "symbol-detection+classification-results"
SYMBOL_DETECTION_RESULTS_DIRNAME = "symbol-detection+classification"
SYMBOL_PIPELINE_NAME = "symbolDetection"
NORMALIZED_IMAGE_NAME = "pnid_normalized.png"


def _env_int(name: str, default: int) -> int:
    raw = os.getenv(name, str(default))
    try:
        value = int(str(raw).strip())
        return value if value >= 0 else default
    except Exception:
        return default


def _env_float(name: str, default: float) -> float:
    raw = os.getenv(name, str(default))
    try:
        value = float(str(raw).strip())
        return value if value >= 0 else default
    except Exception:
        return default


async def run_symbol_detection_pipeline(
    project_id: str,
    pnid_id: str,
    *,
    rerun: bool = False,
) -> None:
    pnid_root = store.BASE / "projects" / project_id / "pnids" / pnid_id
    results_json_path = (
        pnid_root / "results" / SYMBOL_DETECTION_RESULTS_DIRNAME / "results.json"
    )

    pnid = store.get_pnid(project_id, pnid_id)
    if pnid is None:
        logger.warning("PNID not found for symbol detection pipeline: %s/%s", project_id, pnid_id)
        return

    try:
        # Default flow stays idempotent; rerun mode must re-execute the API call.
        if not rerun and results_json_path.exists():
            store.merge_pnid_pipeline_state(
                project_id,
                pnid_id,
                pipeline_name=SYMBOL_PIPELINE_NAME,
                pipeline_state="completed",
                available_key=SYMBOL_DETECTION_AVAILABLE_KEY,
            )
            return

        store.merge_pnid_pipeline_state(
            project_id,
            pnid_id,
            pipeline_name=SYMBOL_PIPELINE_NAME,
            pipeline_state="processing",
        )

        if rerun:
            normalized_path = pnid_root / "normalized" / NORMALIZED_IMAGE_NAME
            if not normalized_path.exists():
                raise FileNotFoundError(
                    f"Normalized image not found for symbol rerun: {normalized_path}"
                )
        else:
            normalized_path = preprocess_pnid_image_to_normalized(pnid_root)

        max_retries = _env_int("SYMBOL_DETECTION_MAX_RETRIES", 2)
        retry_delay_s = _env_float("SYMBOL_DETECTION_RETRY_DELAY_S", 5.0)
        last_exc: Exception | None = None

        for attempt in range(max_retries + 1):
            try:
                job_id = await start_infer(normalized_path)
                results_url = await poll_infer(job_id)

                results_json_path.parent.mkdir(parents=True, exist_ok=True)
                await download_results_json(results_url, results_json_path)

                store.merge_pnid_pipeline_state(
                    project_id,
                    pnid_id,
                    pipeline_name=SYMBOL_PIPELINE_NAME,
                    pipeline_state="completed",
                    available_key=SYMBOL_DETECTION_AVAILABLE_KEY,
                )
                return
            except Exception as exc:
                last_exc = exc
                if attempt >= max_retries:
                    raise
                logger.warning(
                    "Retrying symbol detection for %s/%s (attempt %d/%d): %s",
                    project_id,
                    pnid_id,
                    attempt + 2,
                    max_retries + 1,
                    exc,
                )
                if retry_delay_s > 0:
                    await asyncio.sleep(retry_delay_s)

        if last_exc is not None:
            raise last_exc
    except Exception as exc:
        logger.exception("Symbol detection pipeline failed for %s/%s", project_id, pnid_id)
        store.merge_pnid_pipeline_state(
            project_id,
            pnid_id,
            pipeline_name=SYMBOL_PIPELINE_NAME,
            pipeline_state="failed",
            last_error=str(exc),
        )

