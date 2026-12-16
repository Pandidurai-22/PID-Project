# Build Order and Acceptance Checklist

## Build order (as per plan)

1. **Design tokens and shell**
   - Define design tokens (`src/design-tokens.css`).
   - Build `AppShell`, `Breadcrumbs`, global styles.

2. **Projects flow**
   - Projects page (list + header + Create New Project).
   - `CreateProjectModal`, `SearchFilterBar`, `DataTable`.
   - Routing: `/`, `/projects`.

3. **Project P&ID list flow**
   - Project P&ID list page (context header, action bar, table).
   - `UploadPidDrawer` (validation, drag-drop).
   - Route: `/projects/:projectId/pid`.
   - Links from Projects table to P&ID list; breadcrumbs.

4. **P&ID Workspace**
   - Workspace layout (sidebar + main).
   - `AnalysisSidebar`, `CollapsiblePanel`, `RunSelectorTabs`.
   - `PidCanvasViewer`, `RunResultView`.
   - Route: `/projects/:projectId/pid/:pidId`.
   - Links from P&ID list to workspace; run selection drives main area content.

5. **Home**
   - Home page (welcome, quick actions, recent activity placeholder).
   - Empty state CTAs to Create project / Upload P&ID.

6. **States and polish**
   - Empty/loading/error where specified (see STATE_AND_FEEDBACK_SPEC.md).
   - Toasts for create project and upload P&ID (when wired to API).
   - Optional: `StatusBadge`, `LoadingSkeleton`, `ErrorState` components.

---

## Acceptance checklist

- [ ] **Navigation**: Home and Projects in header; breadcrumbs reflect current path; all four routes load without error.
- [ ] **Projects**: List shows table; "Create New Project" opens modal; form submit closes modal (and can show toast when API exists).
- [ ] **P&ID list**: List shows table; "Upload P&ID" opens drawer; file validation and success path close drawer.
- [ ] **Workspace**: Sidebar shows P&ID selector and three collapsible panels; each panel has run tabs (Run 1, Run 2, …) and "+ New Run"; selecting a run shows result in main area.
- [ ] **URLs**: `/`, `/projects`, `/projects/:projectId/pid`, `/projects/:projectId/pid/:pidId` work; links use `pid` path segment.
- [ ] **Design**: Header dark gray, sidebar light gray, canvas off-white; 8px spacing and consistent radius.
- [ ] **Empty states**: Projects and P&ID list show empty message and CTA when no data; workspace shows placeholder when no run selected.
- [ ] **Build**: `npm run build` passes; no TypeScript or lint errors.
