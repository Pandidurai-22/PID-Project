# State and Feedback Specification

## Per-page states

### Home

- **Loading**: Optional skeleton for summary strip and recent activity (when data is async).
- **Empty**: No projects/P&IDs — show "Create your first project" and "Upload your first P&ID" CTAs.
- **Error**: If summary fetch fails, show inline error + retry.
- **Success**: N/A (no primary submit on page).

### Projects

- **Loading**: Table skeleton (header + 5–8 placeholder rows) while projects load.
- **Empty**: DataTable empty state + "Create your first project" button.
- **No results**: Search/filter returns no rows — "No projects match your search" with clear filters CTA.
- **Error**: Toast or inline banner + retry for list fetch failure.
- **Success**: After Create Project — toast "Project created"; optionally "Open P&ID list" action in toast.

### Project P&ID List

- **Loading**: Table skeleton while P&IDs load.
- **Empty**: DataTable empty state + "Upload your first P&ID" button.
- **No results**: Search returns no rows — message + clear search.
- **Error**: Toast or inline for list fetch; drawer shows inline validation errors for file.
- **Success**: After upload — toast "P&ID uploaded" (and processing if async); drawer closes; list refreshes.

### P&ID Workspace

- **Loading**: Canvas placeholder or skeleton while P&ID asset/runs load.
- **Empty (no runs)**: RunSelectorTabs show "No runs yet"; main area shows prompt to run analysis or select P&ID.
- **Run in progress**: Optional progress indicator in main area or next to run tab.
- **Run failed**: Error message in main area + retry action.
- **Run complete**: Run result in main area (RunResultView or real data).
- **Success**: N/A for display; "New Run" adds a run and selects it.

---

## Critical actions — feedback

| Action              | Success feedback      | Error feedback              |
|---------------------|-----------------------|-----------------------------|
| Create project      | Toast; optional link  | Inline form errors; toast   |
| Upload P&ID         | Toast; close drawer   | Inline in drawer; toast     |
| Select run          | Main area updates     | N/A                         |
| New run             | New tab selected      | Toast if API fails          |
| Open workspace link | Navigate              | 404 or toast if invalid id  |

---

## Toasts

- Short-lived (e.g. 4s); dismissible; stack if multiple.
- Use `--color-success` for success, `--color-error` for error (or semantic tokens).

## Inline validation

- Form fields: error message below field; border/outline error color (`--color-error`).
- File upload: error text below drop zone in drawer.
