# ISAFE DEPICT

P&ID analysis and compliance workflow: manage projects, P&ID documents, and run Component Summary, Tag Verification, and Venting Compliance analyses with run-level results in a workspace.

**Stack:** React 18, TypeScript, Vite 7, React Router 6.

## Quick start

```bash
npm install
npm run dev    # dev server (e.g. http://localhost:5173)
npm run build  # production build
npm run preview # preview production build
```

## Routes

| Path | Description |
|------|-------------|
| `/` | Home — summary, quick actions, recent activity |
| `/projects` | Projects list; **Create New Project** |
| `/projects/:projectId/pid` | P&ID list for project; **Upload P&ID** |
| `/projects/:projectId/pid/:pidId` | **P&ID Workspace** — analysis sidebar + main result area |

### Workspace

- **Sidebar:** P&ID selector; collapsible panels: **Component Summary**, **Tag Verification Analysis**, **Venting Compliance Analysis**.
- **Runs:** Each panel has Run 1, Run 2, … and **+ New Run**. Per-run menu (⋮) on each tab: **Rename**, **Delete**, **Hide**.
- **Venting:** **+ New Run** opens a modal (SDS required, optional compliance doc; upload or select from list).
- **Main area:** Selected run result (tables, status, metadata). Zoom / Pan controls live in the breadcrumb row (right) on this route.
- **Layout:** Sidebar and main panel scroll independently; responsive (stacked on small screens).

## Color theme

Theme source: ISAFE compliance checker v2 (dark). Tokens in `src/design-tokens.css`.

| Category | Token | Value |
|----------|-------|-------|
| **Surface** | `--color-surface-900` | `#1a1d24` |
| | `--color-surface-800` | `#252932` |
| | `--color-surface-750` | `#2a2f38` |
| | `--color-surface-700` | `#2f343d` |
| | `--color-surface-600` | `#3a4049` |
| | `--color-surface-500` | `#454b56` |
| **Border** | `--color-border` | `#3d4450` |
| | `--color-border-light` | `#4a525f` |
| | `--color-divider` | `rgba(255,255,255,0.08)` |
| **Glass** | `--glass-bg` | `rgba(37,41,50,0.85)` |
| | `--glass-border` | `rgba(255,255,255,0.12)` |
| | `--glass-highlight` | `rgba(255,255,255,0.05)` |
| **Accent** | `--color-accent` | `#5b8def` |
| | `--color-accent-hover` | `#4a7de8` |
| | `--color-accent-active` | `#3a6de1` |
| | `--color-accent-light` | `rgba(91,141,239,0.12)` |
| | `--color-accent-lighter` | `rgba(91,141,239,0.06)` |
| **Text** | `--color-text-primary` | `#ffffff` |
| | `--color-text-secondary` | `#b4bcc8` |
| | `--color-text-tertiary` | `#8a94a3` |
| | `--color-text-disabled` | `#6b7280` |
| **Status** | `--color-success` | `#10b981` |
| | `--color-error` | `#ef4444` |
| | `--color-warning` | `#f59e0b` |
| | `--color-info` | `#3b82f6` |
| | `--color-success-bg` | `rgba(16,185,129,0.15)` |
| | `--color-error-bg` | `rgba(239,68,68,0.15)` |
| | `--color-warning-bg` | `rgba(245,158,11,0.15)` |
| **Card** | `--color-card` | `#2a2e37` |
| | `--color-card-hover` | `#323640` |
| | `--color-overlay` | `rgba(0,0,0,0.6)` |
| **Aliases** | `--color-header-bg` | `var(--color-surface-800)` |
| | `--color-sidebar-bg` | `var(--color-surface-800)` |
| | `--color-canvas-bg` | `var(--color-surface-900)` |
| | `--color-surface` | `var(--color-surface-700)` |
| | `--color-primary` | `var(--color-accent)` |
| | `--color-primary-hover` | `var(--color-accent-hover)` |

## Docs

- `docs/DESIGN_SYSTEM.md` — tokens, states, interactions
- `docs/USER_FLOWS.md` — key journeys
- `docs/COMPONENT_SPEC.md` — reusable components and props
- `docs/STATE_AND_FEEDBACK_SPEC.md` — loading, empty, error, success
- `docs/BUILD_ORDER_AND_CHECKLIST.md` — build order and acceptance checklist
