from __future__ import annotations

import logging

from app import store
from app.correlation_engine_client import run_component_summary

logger = logging.getLogger(__name__)

CORRELATION_AVAILABLE_KEY = "correlation-engine-results"
CORRELATION_PIPELINE_NAME = "correlationEngine"


async def run_correlation_engine_pipeline(project_id: str, pnid_id: str) -> None:
    pnid = store.get_pnid(project_id, pnid_id)
    if pnid is None:
        logger.warning("PNID not found for correlation engine pipeline: %s/%s", project_id, pnid_id)
        return

    store.merge_pnid_pipeline_state(
        project_id,
        pnid_id,
        pipeline_name=CORRELATION_PIPELINE_NAME,
        pipeline_state="processing",
    )

    try:
        await run_component_summary(project_id=project_id, pnid_id=pnid_id)
        store.merge_pnid_pipeline_state(
            project_id,
            pnid_id,
            pipeline_name=CORRELATION_PIPELINE_NAME,
            pipeline_state="completed",
            available_key=CORRELATION_AVAILABLE_KEY,
        )
    except Exception as exc:
        logger.exception("Correlation engine pipeline failed for %s/%s", project_id, pnid_id)
        store.merge_pnid_pipeline_state(
            project_id,
            pnid_id,
            pipeline_name=CORRELATION_PIPELINE_NAME,
            pipeline_state="failed",
            last_error=str(exc),
        )
