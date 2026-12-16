from __future__ import annotations

import os
from typing import Any
from urllib.parse import urljoin

import httpx

DEFAULT_BASE_URL = "http://10.17.18.127:6003"
DEFAULT_ENDPOINT = "/api/process-from-storage"


def _env(name: str, default: str) -> str:
    value = os.getenv(name, default)
    return value.strip() if isinstance(value, str) else default


def _strip_prefix(value: str, prefix: str) -> str:
    return value[len(prefix):] if value.startswith(prefix) else value


def _build_form_fields(project_id: str, pnid_id: str, filename: str | None) -> dict[str, tuple[None, str]]:
    # The text API internally prepends "proj_" to project_id, so strip it first.
    bare_project_id = _strip_prefix(project_id, "proj_")
    fields: dict[str, tuple[None, str]] = {
        "project_id": (None, bare_project_id),
        "pnid_id": (None, pnid_id),
    }
    if filename:
        fields["filename"] = (None, filename)
    return fields


async def process_from_storage(
    project_id: str,
    pnid_id: str,
    *,
    filename: str | None = None,
) -> dict[str, Any]:
    base_url = _env("TEXT_PROCESSING_BASE_URL", DEFAULT_BASE_URL)
    endpoint = _env("TEXT_PROCESSING_PROCESS_FROM_STORAGE_PATH", DEFAULT_ENDPOINT)
    timeout_s = float(_env("TEXT_PROCESSING_TIMEOUT_S", "900"))
    target_url = urljoin(base_url.rstrip("/") + "/", endpoint.lstrip("/"))

    async with httpx.AsyncClient(timeout=timeout_s) as client:
        resp = await client.post(target_url, files=_build_form_fields(project_id, pnid_id, filename))
        resp.raise_for_status()
        payload = resp.json()
        if not isinstance(payload, dict):
            raise RuntimeError(f"Unexpected text processing response type: {type(payload)}")
        return payload
