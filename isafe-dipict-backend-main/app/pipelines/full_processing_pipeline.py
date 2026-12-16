from __future__ import annotations

import asyncio
import logging
import os
from typing import Any
from urllib.parse import urljoin

import httpx

from app import store
from app.pipelines.correlation_engine_pipeline import run_correlation_engine_pipeline
from app.pipelines.symbol_detection_pipeline import run_symbol_detection_pipeline
from app.pipelines.text_processing_pipeline import run_text_processing_pipeline

logger = logging.getLogger(__name__)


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


async def _run_post_correlation_analyses(project_id: str, pnid_id: str) -> None:
    async def _create_component_summary_run() -> None:
        created = await asyncio.to_thread(store.create_component_summary_run, project_id, pnid_id, None)
        if created is None:
            raise RuntimeError("PNID not found while creating component summary run")

    async def _create_tag_verification_run() -> None:
        report_payload = await _call_tag_verify(project_id, pnid_id)
        created = await asyncio.to_thread(
            store.create_tag_verification_run,
            project_id,
            pnid_id,
            report_payload,
            None,
        )
        if created is None:
            raise RuntimeError("PNID not found while creating tag verification run")

    # Keep tag verification strictly after correlation-derived component summary.
    # Component summary creation validates that correlation artifacts are present.
    await _create_component_summary_run()
    await _create_tag_verification_run()


def _is_symbol_and_text_completed(project_id: str, pnid_id: str) -> bool:
    pnid = store.get_pnid(project_id, pnid_id)
    if pnid is None:
        return False
    pipeline_status = pnid.pipelineStatus or {}
    symbol_ok = pipeline_status.get("symbolDetection") == "completed"
    text_ok = pipeline_status.get("textProcessing") == "completed"
    return symbol_ok and text_ok


async def run_full_processing_pipeline(project_id: str, pnid_id: str) -> None:
    await asyncio.gather(
        run_symbol_detection_pipeline(project_id, pnid_id),
        run_text_processing_pipeline(project_id, pnid_id),
    )

    if _is_symbol_and_text_completed(project_id, pnid_id):
        await run_correlation_engine_pipeline(project_id, pnid_id)
        pnid = store.get_pnid(project_id, pnid_id)
        if pnid and (pnid.pipelineStatus or {}).get("correlationEngine") == "completed":
            try:
                await _run_post_correlation_analyses(project_id, pnid_id)
            except Exception:
                logger.exception(
                    "Post-correlation analyses failed for %s/%s",
                    project_id,
                    pnid_id,
                )


async def run_full_processing_rerun_pipeline(project_id: str, pnid_id: str) -> None:
    await asyncio.gather(
        run_symbol_detection_pipeline(project_id, pnid_id, rerun=True),
        run_text_processing_pipeline(project_id, pnid_id),
    )

    if _is_symbol_and_text_completed(project_id, pnid_id):
        await run_correlation_engine_pipeline(project_id, pnid_id)
