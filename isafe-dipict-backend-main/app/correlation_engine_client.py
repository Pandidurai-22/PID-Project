from __future__ import annotations

import os
from typing import Any
from urllib.parse import urljoin

import httpx

DEFAULT_BASE_URL = "http://localhost:6005"
DEFAULT_ENDPOINT = "/component-summary"


def _env(name: str, default: str) -> str:
    value = os.getenv(name, default)
    return value.strip() if isinstance(value, str) else default


async def run_component_summary(project_id: str, pnid_id: str) -> dict[str, Any]:
    base_url = _env("CORRELATION_ENGINE_BASE_URL", DEFAULT_BASE_URL)
    endpoint = _env("CORRELATION_ENGINE_COMPONENT_SUMMARY_PATH", DEFAULT_ENDPOINT)
    timeout_s = float(_env("CORRELATION_ENGINE_TIMEOUT_S", "900"))
    target_url = urljoin(base_url.rstrip("/") + "/", endpoint.lstrip("/"))

    payload = {
        "project_id": project_id,
        "pnid_id": pnid_id,
    }

    async with httpx.AsyncClient(timeout=timeout_s) as client:
        resp = await client.post(
            target_url,
            json=payload,
            headers={"Content-Type": "application/json"},
        )
        resp.raise_for_status()
        data = resp.json()
        if not isinstance(data, dict):
            raise RuntimeError(f"Unexpected correlation response type: {type(data)}")
        return data
