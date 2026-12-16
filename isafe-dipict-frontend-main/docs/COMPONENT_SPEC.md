# Reusable UI Components — Spec for Engineering Handoff

## AppShell

- **Props**: `children: ReactNode`
- **Behavior**: Renders top header (brand, nav Home/Projects, profile/help) and content slot. Breadcrumbs row above children.
- **Usage**: Wrap app routes.

---

## Breadcrumbs

- **Props**: none (derives from `useLocation()`)
- **Behavior**: Renders Home + path-derived segments; last segment is current (no link). Paths use `pid`; display uses "P&ID" where appropriate.
- **Usage**: Inside AppShell.

---

## SearchFilterBar

- **Props**: `searchValue: string`, `onSearchChange: (v: string) => void`, `placeholder?: string`
- **Variants**: Single search input; filter dropdowns can be added later.
- **Usage**: Projects list, P&ID list.

---

## DataTable

- **Props**: `columns: { key: string; label: string }[]`, `rows: T[]` (T extends `Record<string, string | number>`), `emptyMessage?: string`, `emptyAction?: ReactNode`, `renderCell?: (row: T, key: string) => ReactNode | undefined`
- **Behavior**: Table with thead/tbody; empty state when no rows; optional custom cell render (e.g. actions column with links).
- **Usage**: Projects table, P&ID list table.

---

## CreateProjectModal

- **Props**: `onClose: () => void`, `onSuccess: () => void`
- **Behavior**: Modal overlay; form fields Project Name (required), Code/ID, Client, Description; Cancel / Create Project. On submit, calls `onSuccess` (caller can toast and close).
- **Usage**: Projects page.

---

## UploadPidDrawer

- **Props**: `onClose: () => void`, `onSuccess: () => void`
- **Behavior**: Right drawer; drag-drop zone; file input; validation (PDF, PNG, JPG, TIFF; max size); inline error; on success calls `onSuccess`.
- **Usage**: Project P&ID list page.

---

## PidCanvasViewer

- **Props**: `children?: ReactNode`, `showPlaceholder?: boolean` (default true)
- **Behavior**: Toolbar (Zoom / Pan, +, −, Reset); main area shows `children` or placeholder text when `showPlaceholder` and no children.
- **Usage**: P&ID Workspace main area.

---

## AnalysisSidebar

- **Props**: P&ID selector: `pidOptions`, `selectedPidId`, `onSelectPid`. Per-panel runs: `componentRuns`, `tagRuns`, `ventingRuns`; `selectedComponentRunId`, `selectedTagRunId`, `selectedVentingRunId`; `onSelectComponentRun`, `onSelectTagRun`, `onSelectVentingRun`; optional `onNewComponentRun`, `onNewTagRun`, `onNewVentingRun`.
- **Behavior**: Renders P&ID dropdown and three CollapsiblePanels (Component Summary, Tag Verification Analysis, Venting Compliance Analysis), each with RunSelectorTabs.
- **Usage**: P&ID Workspace layout.

---

## CollapsiblePanel

- **Props**: `title: string`, `icon?: ReactNode`, `children: ReactNode`, `defaultOpen?: boolean`
- **Behavior**: Trigger button toggles expanded/collapsed; chevron and aria-expanded.
- **Usage**: Inside AnalysisSidebar.

---

## RunSelectorTabs

- **Props**: `runs: { id: string; label: string }[]`, `selectedRunId: string | null`, `onSelectRun: (id: string) => void`, `onNewRun?: () => void`
- **Behavior**: Tab-like buttons per run; optional "+ New Run"; empty state "No runs yet" when no runs and no onNewRun.
- **Usage**: Inside each CollapsiblePanel in AnalysisSidebar.

---

## RunResultView

- **Props**: `panelName: string`, `runId: string`
- **Behavior**: Placeholder UI for run result in main area (header + body). Can be replaced with real data/table later.
- **Usage**: Rendered in PidCanvasViewer when a run is selected.

---

## StatusBadge (referenced in plan)

- **Props**: `status: string`, `variant?: 'default' | 'success' | 'error' | 'warning'`
- **Behavior**: Small pill showing status text with semantic color. Implement when status values are defined (e.g. Uploaded, Processing, Ready, Failed).

---

## EmptyState, LoadingSkeleton, ErrorState (referenced in plan)

- **EmptyState**: `message: string`, `action?: ReactNode` — centered message + optional CTA.
- **LoadingSkeleton**: Optional `lines?: number` — table or card skeleton.
- **ErrorState**: `message: string`, `onRetry?: () => void` — error text + optional retry button.

Implement where needed (e.g. DataTable empty, future loading/error on fetch).
