# Upload Flow Diagram

## Sequence (P&ID upload -> preprocessing -> parallel symbol detection + text processing -> correlation engine -> component summary + tag verification -> metadata update)

```mermaid
sequenceDiagram
    autonumber
    participant Client as Client/UI
    participant Orchestrator as Upload Orchestrator
    participant Pre as Image Preprocessor
    participant Sym as Symbol Detection API (http://127.0.0.1:6001)
    participant Txt as Text Detection & OCR API (http://127.0.0.1:6003)
    participant Corr as Correlation Engine (http://127.0.0.1:6005)
    participant Store as Storage (/normalized, /results)
    participant Meta as pnid_metadata.json

    Client->>Orchestrator: POST multipart: images + optional pnidName, tags, description, comment
    Orchestrator->>Pre: Trigger preprocessing
    Pre->>Store: Resize + rename
    Pre->>Store: Save normalized image to /normalized
    Pre-->>Orchestrator: Preprocessing done

    par Symbol detection (async, unchanged)
        Orchestrator->>Sym: POST /infer (with preprocessed image)
        Sym-->>Orchestrator: job_id
        loop Every 10 seconds
            Orchestrator->>Sym: GET /infer/{job_id}
            Sym-->>Orchestrator: processing status + results URL when ready
        end
        Orchestrator->>Store: Download results.json
        Orchestrator->>Store: Save to /results/symbol-detection+classification/
    and Text detection/OCR (direct response)
        Orchestrator->>Txt: POST /api/process-from-storage (project_id, pnid_id, filename)
        Txt-->>Orchestrator: status + stats + ocr_results_path + workflow_run_id
        Note over Orchestrator,Txt: If status == "completed", text module is done.\nNo polling. No download/save.
    end

    alt Both symbol detection AND text processing succeeded
        Orchestrator->>Corr: POST /component-summary (project_id, pnid_id)
        Corr-->>Orchestrator: success response
        Note over Orchestrator,Corr: Correlation engine saves results internally.\nNo download/save by orchestrator.
        par Post-correlation analyses (parallel)
            Orchestrator->>Store: Create component-summary run
            Store-->>Orchestrator: component-summary run saved
        and
            Orchestrator->>Store: Call tag verify + create tag-verification run
            Store-->>Orchestrator: tag-verification run saved
        end
        Orchestrator->>Meta: status = "processed"
        Orchestrator->>Meta: available += ["symbol-detection+classification-results", "text-detection+ocr-results", "correlation-engine-results"]
    else Either branch failed
        Orchestrator->>Meta: status = "failed"
        Note over Orchestrator,Meta: Correlation engine skipped.\nMetadata reflects partial failure.
    end
```

## Metadata in `pnid_metadata.json`

**On upload (same request as the image):** the API persists optional user fields in the same file:

- `pnidName`, `tags` (array of strings), `description`, `comment`

**After pipelines run**, the store merges processing state, for example:

```json
{
  "status": "processed",
  "available": [
    "symbol-detection+classification-results",
    "text-detection+ocr-results",
    "correlation-engine-results"
  ],
  "pipelineStatus": {
    "symbolDetection": "completed",
    "textProcessing": "completed",
    "correlationEngine": "completed"
  }
}
```

(User metadata keys above remain alongside these fields.)

**Operational remarks:**
- Text processing is a direct call (no polling loop).
- `workflow_run_id` from text API is tracked for internal traceability in metadata `pipelineTrace`.
- Correlation engine (`POST /component-summary`) is **only called** if both parallel branches return success.
- After successful correlation, component-summary run creation and tag-verification run creation are triggered in parallel during upload processing.
- Correlation engine saves its own results internally — orchestrator does not download or store anything.
- If either parallel branch fails, correlation engine is skipped and metadata is marked `failed`.

