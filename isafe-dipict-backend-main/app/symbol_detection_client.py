from __future__ import annotations

import asyncio
import logging
import os
from pathlib import Path
from typing import Any
from urllib.parse import urljoin

import httpx

logger = logging.getLogger(__name__)


DEFAULT_BASE_URL = "http://127.0.0.1:6001"

# Status values that commonly indicate completion across job-style APIs.
_COMPLETED_STATUS_VALUES = {
    "completed",
    "succeeded",
    "success",
    "done",
    "ready",
    "finished",
}


def _env(name: str, default: str) -> str:
    value = os.getenv(name, default)
    return value.strip() if isinstance(value, str) else default


def _infer_mime_type(path: Path) -> str:
    ext = path.suffix.lower().lstrip(".")
    return {
        "png": "image/png",
        "jpg": "image/jpeg",
        "jpeg": "image/jpeg",
        "webp": "image/webp",
        "bmp": "image/bmp",
        "tif": "image/tiff",
        "tiff": "image/tiff",
    }.get(ext, "application/octet-stream")


def _make_absolute_url(base_url: str, maybe_url: str) -> str:
    if maybe_url.startswith("http://") or maybe_url.startswith("https://"):
        return maybe_url
    # urljoin handles leading '/' and relative paths.
    return urljoin(base_url.rstrip("/") + "/", maybe_url.lstrip("/"))


def _extract_job_id(payload: Any) -> str | None:
    if isinstance(payload, dict):
        for key in ("job_id", "jobId", "jobID", "id"):
            value = payload.get(key)
            if isinstance(value, (str, int)):
                return str(value)
        # Sometimes the job object is nested.
        for value in payload.values():
            found = _extract_job_id(value)
            if found:
                return found
    elif isinstance(payload, list):
        for item in payload:
            found = _extract_job_id(item)
            if found:
                return found
    return None


def _find_results_json_url(payload: Any) -> str | None:
    """
    Best-effort search for a string containing result JSON URL.
    This avoids hard-coding a single response schema for the external service.
    """
    if isinstance(payload, str):
        if "result.json" in payload or "results.json" in payload:
            return payload
        return None

    if isinstance(payload, dict):
        # Prefer explicit URL-ish keys first.
        for key in ("result_json_url", "results_json_url", "resultsUrl", "results_url", "results"):
            if key in payload:
                value = payload[key]
                found = _find_results_json_url(value)
                if found:
                    return found

        for value in payload.values():
            found = _find_results_json_url(value)
            if found:
                return found

    if isinstance(payload, list):
        for item in payload:
            found = _find_results_json_url(item)
            if found:
                return found

    return None


def _extract_completion_status(payload: Any) -> str | None:
    if isinstance(payload, dict):
        for key in ("status", "state", "phase", "resultStatus"):
            value = payload.get(key)
            if isinstance(value, str):
                return value
        for value in payload.values():
            found = _extract_completion_status(value)
            if found:
                return found
    elif isinstance(payload, list):
        for item in payload:
            found = _extract_completion_status(item)
            if found:
                return found
    return None


async def start_infer(image_path: Path) -> str:
    """
    Starts an async symbol-detection job and returns a `job_id`.
    Best-effort schema parsing is used because the external contract is not fully pinned here.
    """
    base_url = _env("SYMBOL_DETECTION_BASE_URL", DEFAULT_BASE_URL)
    infer_url = urljoin(base_url.rstrip("/") + "/", "infer")
    image_field = _env("SYMBOL_DETECTION_IMAGE_FIELD", "image")

    timeout_s = float(_env("SYMBOL_DETECTION_POST_TIMEOUT_S", "60"))
    async with httpx.AsyncClient(timeout=timeout_s) as client:
        with image_path.open("rb") as f:
            files = {image_field: (image_path.name, f, _infer_mime_type(image_path))}
            resp = await client.post(infer_url, files=files)
        resp.raise_for_status()
        payload = resp.json()

    job_id = _extract_job_id(payload)
    if not job_id:
        raise RuntimeError(f"Unable to extract job_id from symbol detection response: {payload}")
    return job_id


async def poll_infer(job_id: str) -> str:
    """
    Poll GET `/infer?job_id=...` until we find a result JSON URL in the response.
    Returns the results URL.
    """
    base_url = _env("SYMBOL_DETECTION_BASE_URL", DEFAULT_BASE_URL)
    infer_get_url = urljoin(base_url.rstrip("/") + "/", "infer")

    poll_interval_s = float(_env("SYMBOL_DETECTION_POLL_INTERVAL_S", "10"))
    max_polls = int(_env("SYMBOL_DETECTION_MAX_POLLS", "60"))
    timeout_s = float(_env("SYMBOL_DETECTION_GET_TIMEOUT_S", "60"))

    async with httpx.AsyncClient(timeout=timeout_s) as client:
        for _ in range(max_polls):
            resp = await client.get(infer_get_url, params={"job_id": job_id})
            resp.raise_for_status()
            payload = resp.json()

            results_url = _find_results_json_url(payload)
            if results_url:
                return results_url

            completion_status = _extract_completion_status(payload)
            if completion_status and completion_status.lower() in _COMPLETED_STATUS_VALUES:
                # Completed, but we didn't find results.json in the schema.
                raise RuntimeError(
                    f"Symbol detection completed but results.json URL not found. status={completion_status}, payload={payload}"
                )

            await asyncio.sleep(poll_interval_s)

    raise TimeoutError(f"Timed out polling symbol detection job_id={job_id}")


async def download_results_json(results_url: str, dest_path: Path) -> Path:
    """
    Downloads the referenced `results.json` and writes it to `dest_path`.
    """
    base_url = _env("SYMBOL_DETECTION_BASE_URL", DEFAULT_BASE_URL)
    absolute_url = _make_absolute_url(base_url, results_url)

    dest_path.parent.mkdir(parents=True, exist_ok=True)

    timeout_s = float(_env("SYMBOL_DETECTION_DOWNLOAD_TIMEOUT_S", "120"))
    async with httpx.AsyncClient(timeout=timeout_s) as client:
        resp = await client.get(absolute_url)
        resp.raise_for_status()
        dest_path.write_bytes(resp.content)

    return dest_path

