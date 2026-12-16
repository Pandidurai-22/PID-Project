# isafe-dipict-backend

Backend API for projects and P&IDs (PNIDs). Data is stored under **`data/application/`**.

### Install

```bash
pip install -r requirements.txt
```

Requires: `fastapi`, `uvicorn`, `pydantic`, `python-multipart` (and `pytest`, `httpx` for tests).

### Run the API

```bash
# Picks first free port in 8000-8999
python run.py
# With reload:
python run.py --reload

# Or specify port:
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Docs: **http://127.0.0.1:&lt;port&gt;/docs** (port printed on startup).

### Tests

```bash
python -m pytest tests/test_api.py -v
```

### API summary

| Method | Path | Description |
|--------|------|-------------|
| GET | `/projects` | List projects (query: `limit`, `offset`) |
| POST | `/projects` | Create project (JSON: `name`, `description`?) |
| GET | `/projects/{project_id}` | Get project |
| PATCH | `/projects/{project_id}` | Update project |
| DELETE | `/projects/{project_id}` | Delete project |
| GET | `/projects/{project_id}/pnids` | List P&IDs (query: `limit`, `offset`). Each item includes display metadata and pipeline fields. |
| POST | `/projects/{project_id}/pnids` | Create P&ID(s) – **multipart/form-data** (see below). Returns `{ "items": [Pnid, ...] }`. |
| GET | `/projects/{project_id}/pnids/{pnid_id}` | Get P&ID detail: same fields as list plus `imageUrl` (path to `GET .../image`), run summaries for analyses |
| PATCH | `/projects/{project_id}/pnids/{pnid_id}` | Update P&ID (JSON body): e.g. `status`, `pnidName`, `tags`, `description`, `comment`, `available`, pipeline maps |
| DELETE | `/projects/{project_id}/pnids/{pnid_id}` | Delete P&ID |

**Component-summary run PATCH supports add/update/delete in one call**

- Endpoint: `PATCH /projects/{project_id}/pnids/{pnid_id}/component-summary/runs/{run_id}`
- Operation order: `componentDeletes` -> `componentUpdates` -> `componentCreates`
- If the same `component_id` appears in delete + update, **delete wins**.
- For each created component, server enforces:
  - `component_id`: auto-generated (`CMP_####`)
  - `status`: `"user_added"`
  - `confidence`: `null`

Example payload:

```json
{
  "componentDeletes": ["CMP_0002"],
  "componentUpdates": [
    {
      "component_id": "CMP_0001",
      "description": "Reviewed by user"
    }
  ],
  "componentCreates": [
    {
      "tag_id": "USR-101",
      "class": "Instrumentation and Controls",
      "type": "Instrument",
      "sub_type": "Pressure Gauge",
      "description": "User-added component",
      "comment": "Added during manual QA",
      "bounding_box": {
        "x_center": 0.42,
        "y_center": 0.25,
        "width": 0.02,
        "height": 0.01
      },
      "original_response": {
        "class": "Instrumentation and Controls",
        "type": "Instrument",
        "sub_type": "Pressure Gauge"
      }
    }
  ]
}
```

**Multipart fields for `POST .../pnids`**

| Field | Required | Description |
|-------|----------|-------------|
| `images` | Yes | One or more files (repeat the same field name for batch). |
| `pnidName` | No | Display name (applied to every PNID in a batch upload). |
| `tags` | No | JSON array string, e.g. `["area-a","rev-1"]`, or comma-separated tags. |
| `description` | No | Longer description (shared for batch). |
| `comment` | No | Short comment (shared for batch). |

**GET P&ID by ID** returns: all persisted PNID fields (including `pnidName`, `tags`, `description`, `comment`), `imageUrl` when a normalized image exists, and `componentSummaryRuns` / `tagVerificationRuns` / `vettingComplianceRuns` (`id` + `status` per run). The JSON field `normalizedImage` is reserved and not populated; use `imageUrl` + `GET .../pnids/{pnid_id}/image` for the binary image.

Frontend integration details: **`FRONTEND_PNID_API.md`**.

### Server Folder Structure

All of the below lives under **`data/application/`** (e.g. `data/application/projects/...`).

```text
projects/
└─ <project_id>/                            # created when user creates project
   ├─ project_metadata.json                 # project info
   └─ pnids/
      └─ <pnid_id>/                         # unique PNID instance
         ├─ pnid_metadata.json
         ├─ upload/
         │  └─ <filename>_<unique_suffix>.<ext>
         ├─ normalized/
         │  └─ pnid_normalized.png
         ├─ results/
         │  └─ symbol-detection+classification/
         │     └─ results.json
         │  └─ text-detection+ocr/
         └─ analysis/
            ├─ component-summary/
            │  └─ runs/
            │     ├─ run_001/
            │     │  ├─ input/
            │     │  │  └─ normalized_pnid.png
            │     │  ├─ intermediate/
            │     │  │  ├─ text_detection/
            │     │  │  └─ symbol_detection/
            │     │  ├─ masked/
            │     │  │  └─ pnid_masked.png
            │     │  ├─ knowledge_graph/
            │     │  │  ├─ graph.cypher
            │     │  │  └─ graph.json
            │     │  ├─ reports/
            │     │  │  └─ component_summary.xlsx
            │     │  └─ logs/
            │     │     └─ pipeline.log
            │     └─ run_<n>/
            ├─ tag-verification/
            │  └─ runs/
            │     ├─ run_001/
            │     │  ├─ input/
            │     │  │  └─ normalized_pnid.png
            │     │  ├─ masked/
            │     │  │  └─ pnid_masked.png
            │     │  ├─ knowledge_graph/
            │     │  │  └─ graph.cypher
            │     │  ├─ reports/
            │     │  │  └─ tag_verification.xlsx
            │     │  └─ logs/
            │     │     └─ pipeline.log
            │     └─ run_<n>/
            └─ vetting-compliance/
               └─ runs/
                  ├─ run_001/
                  │  ├─ input/
                  │  │  └─ normalized_pnid.png
                  │  ├─ masked/
                  │  │  └─ pnid_masked.png
                  │  ├─ knowledge_graph/
                  │  │  └─ graph.cypher
                  │  ├─ reports/
                  │  │  └─ vetting_compliance.xlsx
                  │  └─ logs/
                  │     └─ pipeline.log
                  └─ run_<n>/
```

`pnid_metadata.json` includes:

- **Identity & upload**: `id`, `projectId`, `sourceFilename` (original upload name), `createdAt`, `updatedAt`
- **Display metadata** (optional): `pnidName`, `tags` (string array), `description`, `comment`
- **Processing**: `status` (`pending` / `processing` / `processed` / `failed`), `available` (e.g. `symbol-detection+classification-results`, `text-detection+ocr-results`, `correlation-engine-results` when enabled)
- **Pipelines**: `pipelineStatus` (`symbolDetection`, `textProcessing`, `correlationEngine` as applicable), `pipelineTrace` (per-pipeline timestamps, `workflowRunId`, `ocrResultsPath`, errors, etc.)

Older files may still contain a legacy `notes` field; the API ignores it on read and it is dropped on the next save.

Full OpenAPI: **`/docs`** on the running server.

```mermaid
flowchart TD
    A[projects] --> B[&lt;project_id&gt;]
    B --> B1[project_metadata.json]
    B --> C[pnids]
    C --> D[&lt;pnid_id&gt;]
    D --> D1[pnid_metadata.json]
    D --> D2[upload/ &lt;filename&gt;_&lt;unique_suffix&gt;.&lt;ext&gt;]
    D --> D3[normalized/ pnid_normalized.png]
    D --> D4[results/ symbol-detection+classification/ results.json]
    D --> D5[results/ text-detection+ocr/]
    D --> E[analysis]

    %% component-summary
    E --> F[component-summary]
    F --> F1[runs]
    F1 --> F2[run_001]
    F2 --> F2a[input/ normalized_pnid.png]
    F2 --> F2b[intermediate/ text_detection, symbol_detection]
    F2 --> F2c[masked/ pnid_masked.png]
    F2 --> F2d[knowledge_graph/ graph.cypher, graph.json]
    F2 --> F2e[reports/ component_summary.xlsx]
    F2 --> F2f[logs/ pipeline.log]
    F1 --> F3[run_&lt;n&gt;]

    %% tag-verification
    E --> G[tag-verification]
    G --> G1[runs]
    G1 --> G2[run_001]
    G2 --> G2a[input/ normalized_pnid.png]
    G2 --> G2b[masked/ pnid_masked.png]
    G2 --> G2c[knowledge_graph/ graph.cypher]
    G2 --> G2d[reports/ tag_verification.xlsx]
    G2 --> G2e[logs/ pipeline.log]
    G1 --> G3[run_&lt;n&gt;]

    %% vetting-compliance
    E --> H[vetting-compliance]
    H --> H1[runs]
    H1 --> H2[run_001]
    H2 --> H2a[input/ normalized_pnid.png]
    H2 --> H2b[masked/ pnid_masked.png]
    H2 --> H2c[knowledge_graph/ graph.cypher]
    H2 --> H2d[reports/ vetting_compliance.xlsx]
    H2 --> H2e[logs/ pipeline.log]
    H1 --> H3[run_&lt;n&gt;]
```

### Pipeline environment variables

- `ENABLE_SYMBOL_DETECTION_PIPELINE` enables symbol pipeline after PNID upload.
- `SYMBOL_DETECTION_BASE_URL` sets symbol API base URL (default `http://127.0.0.1:6001`).
- `ENABLE_TEXT_PROCESSING_PIPELINE` enables text-processing pipeline after PNID upload.
- `TEXT_PROCESSING_BASE_URL` sets text API base URL (default `http://127.0.0.1:6003`).
- `TEXT_PROCESSING_PROCESS_FROM_STORAGE_PATH` sets text endpoint path (default `/api/process-from-storage`).
- `TEXT_PROCESSING_TIMEOUT_S` sets text call timeout in seconds (default `900` for long-running 5-10 minute jobs).
- `TEXT_PROCESSING_MAX_CONCURRENCY` sets max concurrent text API calls per backend process (default `4`).
- `ENABLE_CORRELATION_ENGINE_PIPELINE` runs the correlation engine after symbol + text complete (`CORRELATION_ENGINE_BASE_URL`, `CORRELATION_ENGINE_COMPONENT_SUMMARY_PATH`, `CORRELATION_ENGINE_TIMEOUT_S`, etc.).
- Tag verification runs use `TAG_VERIFY_BASE_URL`, `TAG_VERIFY_PATH`, `TAG_VERIFY_TIMEOUT_S` (see `docker-compose.yml` for a full set).

See also **`upload-flow-diagram.md`** for the upload and pipeline sequence.
