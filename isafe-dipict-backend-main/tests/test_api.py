"""Quick API tests for projects and PNIDs. Run with: python -m pytest tests/test_api.py -v"""
import asyncio
import json
from datetime import datetime, timezone

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.models import PnidCreateRequest, ProjectCreateRequest
from app.pipelines import full_processing_pipeline
from app.store import BASE as STORE_BASE
from app import store

client = TestClient(app)

# Ensure the external symbol-detection pipeline is never invoked during unit tests.
@pytest.fixture(autouse=True)
def _disable_symbol_detection_pipeline(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("ENABLE_SYMBOL_DETECTION_PIPELINE", "false")
    monkeypatch.setenv("ENABLE_TEXT_PROCESSING_PIPELINE", "false")


# Minimal valid 1x1 PNG (67 bytes)
DUMMY_PNG_BYTES = (
    b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01"
    b"\x08\x02\x00\x00\x00\x90wS\xde\x00\x00\x00\x0cIDATx\x9cc\xf8\x0f\x00\x00\x01\x01\x00\x05"
    b"\x18\xd8N\x00\x00\x00\x00IEND\xaeB`\x82"
)


def _write_component_summary_sources(project_id: str, pnid_id: str) -> None:
    pnid_root = STORE_BASE / "projects" / project_id / "pnids" / pnid_id
    correlation_dir = pnid_root / "results" / "correlation-engine"
    symbol_dir = pnid_root / "results" / "symbol-detection+classification"
    correlation_dir.mkdir(parents=True, exist_ok=True)
    symbol_dir.mkdir(parents=True, exist_ok=True)

    component_summary = {
        "components": [
            {
                "component_id": "CMP_0001",
                "class": "Valves and Actuators",
                "type": "Isolation Valves",
                "sub_type": "Gate Valve",
                "description": "Valve description",
                "comment": "",
            },
            {
                "component_id": "CMP_0002",
                "class": "Instrumentation and Controls",
                "type": "Instrument",
                "sub_type": "Instrument (DCS Mounted)",
                "description": "",
                "comment": "",
            },
        ]
    }
    correlations = {
        "symbol_text_pairs": [
            {
                "Symbol": {"label_id": "box_0001"},
                "Text": [{"text": "V-101"}],
            },
            {
                "Symbol": {"label_id": "box_0002"},
                "Text": [],
            },
        ]
    }
    symbol_results = {
        "annotation": [
            {
                "box_id": "box_0001",
                "box_score": 0.88,
                "coordinates": {
                    "x_center": 0.1,
                    "y_center": 0.2,
                    "width": 0.3,
                    "height": 0.4,
                },
                "classification_result": [
                    {
                        "class": "Valves and Actuators",
                        "type": "Isolation Valves",
                        "subtype": "Gate Valve",
                    }
                ],
            }
        ]
    }

    (correlation_dir / "component-summary.json").write_text(
        json.dumps(component_summary, indent=2),
        encoding="utf-8",
    )
    (correlation_dir / "correlations.json").write_text(
        json.dumps(correlations, indent=2),
        encoding="utf-8",
    )
    (symbol_dir / "results.json").write_text(
        json.dumps(symbol_results, indent=2),
        encoding="utf-8",
    )


def test_list_projects_empty():
    r = client.get("/projects")
    assert r.status_code == 200
    data = r.json()
    assert "items" in data and "total" in data
    assert data["total"] >= 0


def test_create_and_get_project():
    r = client.post("/projects", json={"name": "Test Project", "description": "API test"})
    assert r.status_code == 201
    proj = r.json()
    assert proj["name"] == "Test Project"
    assert proj["description"] == "API test"
    assert "id" in proj and proj["id"].startswith("proj_")
    project_id = proj["id"]

    r2 = client.get(f"/projects/{project_id}")
    assert r2.status_code == 200
    assert r2.json()["id"] == project_id


def test_update_project():
    r = client.post("/projects", json={"name": "Update Me"})
    assert r.status_code == 201
    project_id = r.json()["id"]
    r2 = client.patch(f"/projects/{project_id}", json={"name": "Updated Name"})
    assert r2.status_code == 200
    assert r2.json()["name"] == "Updated Name"


def test_get_project_404():
    r = client.get("/projects/nonexistent_id_12345")
    assert r.status_code == 404


def test_create_and_list_pnids():
    r = client.post("/projects", json={"name": "PNID Parent"})
    assert r.status_code == 201
    project_id = r.json()["id"]

    r2 = client.post(
        f"/projects/{project_id}/pnids",
        data={
            "pnidName": "Line Sheet A",
            "tags": '["unit-100", "rev-B"]',
            "description": "Main process",
            "comment": "From legacy archive",
        },
        files=[("images", ("drawing1.png", DUMMY_PNG_BYTES, "image/png"))],
    )
    assert r2.status_code == 201
    data = r2.json()
    assert "items" in data and len(data["items"]) == 1
    pnid = data["items"][0]
    assert pnid["projectId"] == project_id
    assert pnid["sourceFilename"] == "drawing1.png"
    assert pnid["status"] == "pending"
    assert pnid["available"] == []
    assert pnid["pnidName"] == "Line Sheet A"
    assert pnid["tags"] == ["unit-100", "rev-B"]
    assert pnid["description"] == "Main process"
    assert pnid["comment"] == "From legacy archive"
    pnid_id = pnid["id"]

    r3 = client.get(f"/projects/{project_id}/pnids")
    assert r3.status_code == 200
    assert r3.json()["total"] >= 1
    items = [x for x in r3.json()["items"] if x["id"] == pnid_id]
    assert len(items) == 1
    listed = items[0]
    assert listed["pnidName"] == "Line Sheet A"
    assert listed["tags"] == ["unit-100", "rev-B"]
    assert listed["description"] == "Main process"
    assert listed["comment"] == "From legacy archive"

    r4 = client.get(f"/projects/{project_id}/pnids/{pnid_id}")
    assert r4.status_code == 200
    det = r4.json()
    assert det["id"] == pnid_id
    assert det["pnidName"] == "Line Sheet A"
    assert det["tags"] == ["unit-100", "rev-B"]


def test_update_pnid():
    r = client.post("/projects", json={"name": "P"})
    project_id = r.json()["id"]
    r2 = client.post(
        f"/projects/{project_id}/pnids",
        files=[("images", ("x.png", DUMMY_PNG_BYTES, "image/png"))],
    )
    pnid_id = r2.json()["items"][0]["id"]
    r3 = client.patch(
        f"/projects/{project_id}/pnids/{pnid_id}",
        json={
            "status": "processed",
            "pnidName": "Updated title",
            "tags": ["t1"],
            "description": "Desc",
            "comment": "Cmt",
        },
    )
    assert r3.status_code == 200
    assert r3.json()["status"] == "processed"
    assert r3.json()["pnidName"] == "Updated title"
    assert r3.json()["tags"] == ["t1"]
    assert r3.json()["description"] == "Desc"
    assert r3.json()["comment"] == "Cmt"
    assert r3.json()["available"] == []


def test_delete_pnid_and_project():
    r = client.post("/projects", json={"name": "To Delete"})
    project_id = r.json()["id"]
    r2 = client.post(
        f"/projects/{project_id}/pnids",
        files=[("images", ("d.png", DUMMY_PNG_BYTES, "image/png"))],
    )
    pnid_id = r2.json()["items"][0]["id"]

    r3 = client.delete(f"/projects/{project_id}/pnids/{pnid_id}")
    assert r3.status_code == 204
    r4 = client.get(f"/projects/{project_id}/pnids/{pnid_id}")
    assert r4.status_code == 404

    r5 = client.delete(f"/projects/{project_id}")
    assert r5.status_code == 204
    r6 = client.get(f"/projects/{project_id}")
    assert r6.status_code == 404


def test_create_pnid_with_dummy_image():
    """POST PNID with a dummy image file; assert 201 and file saved under upload/."""
    r = client.post("/projects", json={"name": "Image Parent"})
    assert r.status_code == 201
    project_id = r.json()["id"]
    r2 = client.post(
        f"/projects/{project_id}/pnids",
        files=[("images", ("dummy_pnid.png", DUMMY_PNG_BYTES, "image/png"))],
    )
    assert r2.status_code == 201
    pnid = r2.json()["items"][0]
    assert pnid["sourceFilename"] == "dummy_pnid.png"
    assert pnid["available"] == []
    pnid_id = pnid["id"]
    upload_dir = STORE_BASE / "projects" / project_id / "pnids" / pnid_id / "upload"
    assert upload_dir.exists()
    uploaded_files = list(upload_dir.iterdir())
    assert len(uploaded_files) == 1
    assert uploaded_files[0].suffix == ".png"
    assert uploaded_files[0].read_bytes() == DUMMY_PNG_BYTES


def test_create_pnid_invalid_project():
    r = client.post(
        "/projects/bad_project_id/pnids",
        files=[("images", ("x.png", DUMMY_PNG_BYTES, "image/png"))],
    )
    assert r.status_code == 404


def test_create_pnid_batch():
    """POST multiple images; assert one PNID per image returned."""
    r = client.post("/projects", json={"name": "Batch Parent"})
    assert r.status_code == 201
    project_id = r.json()["id"]
    r2 = client.post(
        f"/projects/{project_id}/pnids",
        files=[
            ("images", ("a.png", DUMMY_PNG_BYTES, "image/png")),
            ("images", ("b.png", DUMMY_PNG_BYTES, "image/png")),
        ],
    )
    assert r2.status_code == 201
    data = r2.json()
    assert len(data["items"]) == 2
    names = {p["sourceFilename"] for p in data["items"]}
    assert names == {"a.png", "b.png"}


def test_component_summary_run_lifecycle():
    # Create project and PNID
    r = client.post("/projects", json={"name": "CS Parent"})
    assert r.status_code == 201
    project_id = r.json()["id"]
    r2 = client.post(
        f"/projects/{project_id}/pnids",
        files=[("images", ("cs.png", DUMMY_PNG_BYTES, "image/png"))],
    )
    assert r2.status_code == 201
    pnid_id = r2.json()["items"][0]["id"]
    _write_component_summary_sources(project_id, pnid_id)

    # Create component-summary run (completed immediately with real report)
    r3 = client.post(
        f"/projects/{project_id}/pnids/{pnid_id}/component-summary/runs",
        json={},
    )
    assert r3.status_code == 201
    run = r3.json()
    assert run["projectId"] == project_id
    assert run["pnidId"] == pnid_id
    assert run["analysisType"] == "component-summary"
    assert run["status"] == "completed"
    run_id = run["id"]

    # List runs
    r4 = client.get(
        f"/projects/{project_id}/pnids/{pnid_id}/component-summary/runs",
    )
    assert r4.status_code == 200
    data = r4.json()
    assert data["total"] >= 1
    ids = {item["id"] for item in data["items"]}
    assert run_id in ids

    # Get full report
    r5 = client.get(
        f"/projects/{project_id}/pnids/{pnid_id}/component-summary/runs/{run_id}",
    )
    assert r5.status_code == 200
    report = r5.json()
    assert report["metadata"]["project_id"] == project_id
    assert report["metadata"]["p_and_id_id"] == pnid_id
    assert report["metadata"]["run_id"] == run_id
    assert report["metadata"]["status"] == "completed"
    assert isinstance(report["components"], list)
    assert len(report["components"]) == 2
    assert report["components"][0]["component_id"] == "CMP_0001"
    assert report["components"][0]["tag_id"] == "V-101"
    assert report["components"][1]["component_id"] == "CMP_0002"
    assert report["components"][1]["tag_id"] == "-"

    # Patch status
    r6 = client.patch(
        f"/projects/{project_id}/pnids/{pnid_id}/component-summary/runs/{run_id}",
        json={"status": "failed", "notes": "mark as failed"},
    )
    assert r6.status_code == 200
    patched = r6.json()
    assert patched["status"] == "failed"
    assert patched["notes"] == "mark as failed"

    # Delete run
    r7 = client.delete(
        f"/projects/{project_id}/pnids/{pnid_id}/component-summary/runs/{run_id}",
    )
    assert r7.status_code == 204
    r8 = client.get(
        f"/projects/{project_id}/pnids/{pnid_id}/component-summary/runs/{run_id}",
    )
    assert r8.status_code == 404


def test_component_summary_patch_create_delete_update_flow():
    r = client.post("/projects", json={"name": "CS Mutation Parent"})
    assert r.status_code == 201
    project_id = r.json()["id"]
    r2 = client.post(
        f"/projects/{project_id}/pnids",
        files=[("images", ("cs-mutation.png", DUMMY_PNG_BYTES, "image/png"))],
    )
    assert r2.status_code == 201
    pnid_id = r2.json()["items"][0]["id"]
    _write_component_summary_sources(project_id, pnid_id)

    r3 = client.post(
        f"/projects/{project_id}/pnids/{pnid_id}/component-summary/runs",
        json={},
    )
    assert r3.status_code == 201
    run_id = r3.json()["id"]

    r4 = client.patch(
        f"/projects/{project_id}/pnids/{pnid_id}/component-summary/runs/{run_id}",
        json={
            "componentDeletes": ["CMP_0002"],
            "componentUpdates": [
                {"component_id": "CMP_0002", "description": "should be ignored because delete wins"},
                {"component_id": "CMP_0001", "description": "updated description"},
            ],
            "componentCreates": [
                {
                    "tag_id": "USR-101",
                    "class": "Instrumentation and Controls",
                    "type": "Instrument",
                    "sub_type": "Pressure Gauge",
                    "description": "user added",
                    "comment": "manual add",
                    "bounding_box": {
                        "x_center": 0.42,
                        "y_center": 0.25,
                        "width": 0.02,
                        "height": 0.01,
                    },
                    "original_response": {
                        "class": "Instrumentation and Controls",
                        "type": "Instrument",
                        "sub_type": "Pressure Gauge",
                    },
                }
            ],
        },
    )
    assert r4.status_code == 200

    r5 = client.get(
        f"/projects/{project_id}/pnids/{pnid_id}/component-summary/runs/{run_id}",
    )
    assert r5.status_code == 200
    report = r5.json()
    ids = {c["component_id"] for c in report["components"]}
    assert "CMP_0002" not in ids
    assert "CMP_0001" in ids

    cmp1 = next(c for c in report["components"] if c["component_id"] == "CMP_0001")
    assert cmp1["description"] == "updated description"

    created = next(c for c in report["components"] if c["tag_id"] == "USR-101")
    assert created["status"] == "user_added"
    assert created["confidence"] is None
    assert created["component_id"].startswith("CMP_")


def test_component_summary_patch_delete_missing_component_returns_400():
    r = client.post("/projects", json={"name": "CS Delete Missing Parent"})
    assert r.status_code == 201
    project_id = r.json()["id"]
    r2 = client.post(
        f"/projects/{project_id}/pnids",
        files=[("images", ("cs-delete-missing.png", DUMMY_PNG_BYTES, "image/png"))],
    )
    assert r2.status_code == 201
    pnid_id = r2.json()["items"][0]["id"]
    _write_component_summary_sources(project_id, pnid_id)

    r3 = client.post(
        f"/projects/{project_id}/pnids/{pnid_id}/component-summary/runs",
        json={},
    )
    assert r3.status_code == 201
    run_id = r3.json()["id"]

    r4 = client.patch(
        f"/projects/{project_id}/pnids/{pnid_id}/component-summary/runs/{run_id}",
        json={"componentDeletes": ["CMP_9999"]},
    )
    assert r4.status_code == 400
    assert "unknown component_id" in r4.json()["detail"]


def test_project_components_summary_combined_and_latest_by_created_at():
    r = client.post("/projects", json={"name": "Combined CS Parent"})
    assert r.status_code == 201
    project_id = r.json()["id"]

    r2 = client.post(
        f"/projects/{project_id}/pnids",
        files=[("images", ("a.png", DUMMY_PNG_BYTES, "image/png"))],
    )
    assert r2.status_code == 201
    pnid_a = r2.json()["items"][0]["id"]
    _write_component_summary_sources(project_id, pnid_a)

    r3 = client.post(
        f"/projects/{project_id}/pnids",
        files=[("images", ("b.png", DUMMY_PNG_BYTES, "image/png"))],
    )
    assert r3.status_code == 201
    pnid_b = r3.json()["items"][0]["id"]

    # PNID A has two runs; we will force createdAt ordering via filesystem edit.
    run1 = client.post(
        f"/projects/{project_id}/pnids/{pnid_a}/component-summary/runs",
        json={},
    )
    assert run1.status_code == 201
    run1_id = run1.json()["id"]
    run2 = client.post(
        f"/projects/{project_id}/pnids/{pnid_a}/component-summary/runs",
        json={},
    )
    assert run2.status_code == 201
    run2_id = run2.json()["id"]

    # Make run1 "newer" than run2 by createdAt.
    runs_dir = (
        STORE_BASE
        / "projects"
        / project_id
        / "pnids"
        / pnid_a
        / "analysis"
        / "component-summary"
        / "runs"
    )
    meta1 = runs_dir / run1_id / "run_metadata.json"
    meta2 = runs_dir / run2_id / "run_metadata.json"
    d1 = json.loads(meta1.read_text(encoding="utf-8"))
    d2 = json.loads(meta2.read_text(encoding="utf-8"))
    d1["createdAt"] = datetime(2030, 1, 1, tzinfo=timezone.utc).isoformat()
    d2["createdAt"] = datetime(2020, 1, 1, tzinfo=timezone.utc).isoformat()
    meta1.write_text(json.dumps(d1, indent=2), encoding="utf-8")
    meta2.write_text(json.dumps(d2, indent=2), encoding="utf-8")

    # PNID B has no runs -> must appear in missingPnids.
    r4 = client.get(f"/projects/{project_id}/components-summary")
    assert r4.status_code == 200
    data = r4.json()
    assert data["project"]["id"] == project_id
    assert "pnids" in data and isinstance(data["pnids"], list)
    b_rows = [x for x in data["pnids"] if x["pnidId"] == pnid_b]
    assert len(b_rows) == 1
    assert b_rows[0]["runId"] is None
    assert b_rows[0]["status"] is None

    # Latest run for PNID A should be run1 due to createdAt override.
    latest_for_a = [x for x in data["pnids"] if x["pnidId"] == pnid_a]
    assert len(latest_for_a) == 1
    assert latest_for_a[0]["runId"] == run1_id
    assert latest_for_a[0]["status"] == "completed"

    # Combined components should include provenance fields.
    assert isinstance(data["components"], list)
    assert len(data["components"]) >= 1
    sample = data["components"][0]
    assert sample["pnid_id"] == pnid_a
    assert sample["run_id"] == run1_id


def test_component_summary_run_returns_500_when_required_source_missing():
    r = client.post("/projects", json={"name": "CS Missing Source Parent"})
    assert r.status_code == 201
    project_id = r.json()["id"]

    r2 = client.post(
        f"/projects/{project_id}/pnids",
        files=[("images", ("missing-source.png", DUMMY_PNG_BYTES, "image/png"))],
    )
    assert r2.status_code == 201
    pnid_id = r2.json()["items"][0]["id"]

    pnid_root = STORE_BASE / "projects" / project_id / "pnids" / pnid_id
    correlation_dir = pnid_root / "results" / "correlation-engine"
    correlation_dir.mkdir(parents=True, exist_ok=True)
    (correlation_dir / "component-summary.json").write_text(
        json.dumps({"components": []}, indent=2),
        encoding="utf-8",
    )

    runs_dir = pnid_root / "analysis" / "component-summary" / "runs"
    before = {d.name for d in runs_dir.iterdir() if d.is_dir()}

    r3 = client.post(
        f"/projects/{project_id}/pnids/{pnid_id}/component-summary/runs",
        json={},
    )
    assert r3.status_code == 500
    assert "correlations.json" in r3.json()["detail"]

    after = {d.name for d in runs_dir.iterdir() if d.is_dir()}
    assert after == before


def test_tag_verification_run_lifecycle_with_original_and_editable(
    monkeypatch: pytest.MonkeyPatch,
):
    r = client.post("/projects", json={"name": "TV Parent"})
    assert r.status_code == 201
    project_id = r.json()["id"]

    r2 = client.post(
        f"/projects/{project_id}/pnids",
        files=[("images", ("tv.png", DUMMY_PNG_BYTES, "image/png"))],
    )
    assert r2.status_code == 201
    pnid_id = r2.json()["items"][0]["id"]

    source_payload = {
        "status": "success",
        "count": 2,
        "results": [
            {
                "Issue_ID": "TV0001",
                "Issue Type": "Verified tag",
                "Issue Description": "",
                "Severity": "Critical",
                "Suggested Action": "",
                "Additional Comments": "",
            },
            {
                "Issue_ID": "TV0002",
                "Issue Type": "Verified tag",
                "Issue Description": "",
                "Severity": "Critical",
                "Suggested Action": "",
                "Additional Comments": "",
            },
        ],
    }

    async def _fake_call_tag_verify(project_id_arg: str, pnid_id_arg: str) -> dict:
        assert project_id_arg == project_id
        assert pnid_id_arg == pnid_id
        return json.loads(json.dumps(source_payload))

    monkeypatch.setattr("app.main._call_tag_verify", _fake_call_tag_verify)

    r3 = client.post(
        f"/projects/{project_id}/pnids/{pnid_id}/tag-verification/runs",
        json={},
    )
    assert r3.status_code == 201
    run = r3.json()
    assert run["projectId"] == project_id
    assert run["pnidId"] == pnid_id
    assert run["analysisType"] == "tag-verification"
    run_id = run["id"]

    run_dir = (
        STORE_BASE
        / "projects"
        / project_id
        / "pnids"
        / pnid_id
        / "analysis"
        / "tag-verification"
        / "runs"
        / run_id
    )
    original_path = run_dir / "report.original.json"
    editable_path = run_dir / "report.json"
    assert original_path.exists()
    assert editable_path.exists()
    assert original_path.read_text(encoding="utf-8") == editable_path.read_text(encoding="utf-8")

    r4 = client.get(
        f"/projects/{project_id}/pnids/{pnid_id}/tag-verification/runs/{run_id}",
    )
    assert r4.status_code == 200
    assert r4.json()["status"] == "success"
    assert r4.json()["count"] == 2

    r5 = client.patch(
        f"/projects/{project_id}/pnids/{pnid_id}/tag-verification/runs/{run_id}",
        json={
            "notes": "reviewed",
            "issueUpdates": [
                {
                    "issue_id": "TV0002",
                    "issue_type": "Duplicate tag",
                    "severity": "Medium",
                    "suggested_action": "Review duplicate",
                    "additional_comments": "edited issue",
                }
            ],
        },
    )
    assert r5.status_code == 200
    assert r5.json()["notes"] == "reviewed"

    r6 = client.get(
        f"/projects/{project_id}/pnids/{pnid_id}/tag-verification/runs/{run_id}",
    )
    assert r6.status_code == 200
    changed = [x for x in r6.json()["results"] if x["Issue_ID"] == "TV0002"][0]
    assert changed["Issue Type"] == "Duplicate tag"
    assert changed["Severity"] == "Medium"
    assert changed["Suggested Action"] == "Review duplicate"
    assert changed["Additional Comments"] == "edited issue"

    r7 = client.get(
        f"/projects/{project_id}/pnids/{pnid_id}/tag-verification/runs/{run_id}?original=true",
    )
    assert r7.status_code == 200
    original_issue = [x for x in r7.json()["results"] if x["Issue_ID"] == "TV0002"][0]
    assert original_issue["Issue Type"] == "Verified tag"
    assert original_issue["Severity"] == "Critical"

    r8 = client.get(f"/projects/{project_id}/pnids/{pnid_id}/tag-verification/runs")
    assert r8.status_code == 200
    ids = {item["id"] for item in r8.json()["items"]}
    assert run_id in ids

    r9 = client.delete(
        f"/projects/{project_id}/pnids/{pnid_id}/tag-verification/runs/{run_id}",
    )
    assert r9.status_code == 204
    r10 = client.get(
        f"/projects/{project_id}/pnids/{pnid_id}/tag-verification/runs/{run_id}",
    )
    assert r10.status_code == 404


def test_project_tag_verification_analysis_combined_and_latest_by_created_at(
    monkeypatch: pytest.MonkeyPatch,
):
    r = client.post("/projects", json={"name": "Combined TV Parent"})
    assert r.status_code == 201
    project_id = r.json()["id"]

    r2 = client.post(
        f"/projects/{project_id}/pnids",
        files=[("images", ("tv-a.png", DUMMY_PNG_BYTES, "image/png"))],
    )
    assert r2.status_code == 201
    pnid_a = r2.json()["items"][0]["id"]

    r3 = client.post(
        f"/projects/{project_id}/pnids",
        files=[("images", ("tv-b.png", DUMMY_PNG_BYTES, "image/png"))],
    )
    assert r3.status_code == 201
    pnid_b = r3.json()["items"][0]["id"]

    payload1 = {
        "status": "success",
        "count": 1,
        "results": [{"Issue_ID": "TVA-001", "Issue Type": "A1"}],
    }
    payload2 = {
        "status": "success",
        "count": 1,
        "results": [{"Issue_ID": "TVA-002", "Issue Type": "A2"}],
    }
    responses = iter([payload1, payload2])

    async def _fake_call_tag_verify(project_id_arg: str, pnid_id_arg: str) -> dict:
        assert project_id_arg == project_id
        assert pnid_id_arg == pnid_a
        return json.loads(json.dumps(next(responses)))

    monkeypatch.setattr("app.main._call_tag_verify", _fake_call_tag_verify)

    run1 = client.post(
        f"/projects/{project_id}/pnids/{pnid_a}/tag-verification/runs",
        json={},
    )
    assert run1.status_code == 201
    run1_id = run1.json()["id"]

    run2 = client.post(
        f"/projects/{project_id}/pnids/{pnid_a}/tag-verification/runs",
        json={},
    )
    assert run2.status_code == 201
    run2_id = run2.json()["id"]

    runs_dir = (
        STORE_BASE
        / "projects"
        / project_id
        / "pnids"
        / pnid_a
        / "analysis"
        / "tag-verification"
        / "runs"
    )
    meta1 = runs_dir / run1_id / "run_metadata.json"
    meta2 = runs_dir / run2_id / "run_metadata.json"
    d1 = json.loads(meta1.read_text(encoding="utf-8"))
    d2 = json.loads(meta2.read_text(encoding="utf-8"))
    d1["createdAt"] = datetime(2030, 1, 1, tzinfo=timezone.utc).isoformat()
    d2["createdAt"] = datetime(2020, 1, 1, tzinfo=timezone.utc).isoformat()
    meta1.write_text(json.dumps(d1, indent=2), encoding="utf-8")
    meta2.write_text(json.dumps(d2, indent=2), encoding="utf-8")

    r4 = client.get(f"/projects/{project_id}/tag-verification-analysis")
    assert r4.status_code == 200
    data = r4.json()
    assert data["project"]["id"] == project_id
    assert "pnids" in data and isinstance(data["pnids"], list)

    b_rows = [x for x in data["pnids"] if x["pnidId"] == pnid_b]
    assert len(b_rows) == 1
    assert b_rows[0]["runId"] is None
    assert b_rows[0]["status"] is None

    latest_for_a = [x for x in data["pnids"] if x["pnidId"] == pnid_a]
    assert len(latest_for_a) == 1
    assert latest_for_a[0]["runId"] == run1_id
    assert latest_for_a[0]["status"] == "completed"

    assert isinstance(data["issues"], list)
    assert len(data["issues"]) == 1
    assert data["issues"][0]["Issue_ID"] == "TVA-001"
    assert data["issues"][0]["pnid_id"] == pnid_a
    assert data["issues"][0]["run_id"] == run1_id


def test_merge_pipeline_state_reducer_processed_and_failed(monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setenv("ENABLE_SYMBOL_DETECTION_PIPELINE", "true")
    monkeypatch.setenv("ENABLE_TEXT_PROCESSING_PIPELINE", "true")

    proj = store.create_project(ProjectCreateRequest(name="Reducer Project"))
    pnid = store.create_pnid(
        proj.id,
        PnidCreateRequest(sourceFilename="x.png"),
        file_content=DUMMY_PNG_BYTES,
        file_filename="x.png",
    )
    assert pnid is not None

    updated = store.merge_pnid_pipeline_state(
        proj.id,
        pnid.id,
        pipeline_name="symbolDetection",
        pipeline_state="completed",
        available_key="symbol-detection+classification-results",
    )
    assert updated is not None
    assert updated.status == "processing"
    assert "symbol-detection+classification-results" in updated.available
    assert updated.pipelineStatus["symbolDetection"] == "completed"

    updated = store.merge_pnid_pipeline_state(
        proj.id,
        pnid.id,
        pipeline_name="textProcessing",
        pipeline_state="completed",
        available_key="text-detection+ocr-results",
        workflow_run_id="wf_123",
        ocr_results_path="/tmp/ocr.json",
    )
    assert updated is not None
    assert updated.status == "processed"
    assert "text-detection+ocr-results" in updated.available
    assert updated.pipelineStatus["textProcessing"] == "completed"
    assert updated.pipelineTrace["textProcessing"]["workflowRunId"] == "wf_123"

    failed = store.merge_pnid_pipeline_state(
        proj.id,
        pnid.id,
        pipeline_name="textProcessing",
        pipeline_state="failed",
        last_error="timeout",
    )
    assert failed is not None
    assert failed.status == "failed"
    assert failed.pipelineStatus["textProcessing"] == "failed"
    assert failed.pipelineTrace["textProcessing"]["lastError"] == "timeout"


def test_upload_full_processing_adds_component_summary_and_tag_verification_runs(
    monkeypatch: pytest.MonkeyPatch,
):
    project = store.create_project(ProjectCreateRequest(name="Pipeline Project"))
    pnid = store.create_pnid(
        project.id,
        PnidCreateRequest(sourceFilename="pipeline.png"),
        file_content=DUMMY_PNG_BYTES,
        file_filename="pipeline.png",
    )
    assert pnid is not None
    _write_component_summary_sources(project.id, pnid.id)

    async def _fake_symbol_pipeline(project_id_arg: str, pnid_id_arg: str, rerun: bool = False) -> None:
        assert project_id_arg == project.id
        assert pnid_id_arg == pnid.id
        store.merge_pnid_pipeline_state(
            project.id,
            pnid.id,
            pipeline_name="symbolDetection",
            pipeline_state="completed",
            available_key="symbol-detection+classification-results",
        )

    async def _fake_text_pipeline(project_id_arg: str, pnid_id_arg: str) -> None:
        assert project_id_arg == project.id
        assert pnid_id_arg == pnid.id
        store.merge_pnid_pipeline_state(
            project.id,
            pnid.id,
            pipeline_name="textProcessing",
            pipeline_state="completed",
            available_key="text-detection+ocr-results",
        )

    async def _fake_correlation_pipeline(project_id_arg: str, pnid_id_arg: str) -> None:
        assert project_id_arg == project.id
        assert pnid_id_arg == pnid.id
        store.merge_pnid_pipeline_state(
            project.id,
            pnid.id,
            pipeline_name="correlationEngine",
            pipeline_state="completed",
            available_key="correlation-engine-results",
        )

    tag_verify_payload = {
        "status": "success",
        "count": 1,
        "results": [
            {
                "Issue_ID": "TV_UPLOAD_001",
                "Issue Type": "Verified tag",
                "Issue Description": "",
                "Severity": "Critical",
                "Suggested Action": "",
                "Additional Comments": "",
            }
        ],
    }

    async def _fake_call_tag_verify(project_id_arg: str, pnid_id_arg: str) -> dict:
        assert project_id_arg == project.id
        assert pnid_id_arg == pnid.id
        return json.loads(json.dumps(tag_verify_payload))

    monkeypatch.setattr(
        "app.pipelines.full_processing_pipeline.run_symbol_detection_pipeline",
        _fake_symbol_pipeline,
    )
    monkeypatch.setattr(
        "app.pipelines.full_processing_pipeline.run_text_processing_pipeline",
        _fake_text_pipeline,
    )
    monkeypatch.setattr(
        "app.pipelines.full_processing_pipeline.run_correlation_engine_pipeline",
        _fake_correlation_pipeline,
    )
    monkeypatch.setattr(
        "app.pipelines.full_processing_pipeline._call_tag_verify",
        _fake_call_tag_verify,
    )

    asyncio.run(full_processing_pipeline.run_full_processing_pipeline(project.id, pnid.id))

    component_runs = store.list_component_summary_runs(project.id, pnid.id, limit=20, offset=0)
    assert component_runs is not None
    component_items, component_total = component_runs
    assert component_total == 1
    assert len(component_items) == 1

    tag_runs = store.list_tag_verification_runs(project.id, pnid.id, limit=20, offset=0)
    assert tag_runs is not None
    tag_items, tag_total = tag_runs
    assert tag_total == 1
    assert len(tag_items) == 1
