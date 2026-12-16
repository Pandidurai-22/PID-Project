# Design System

## Tokens (see `src/design-tokens.css`)

- **Spacing**: 8px scale (`--space-4` through `--space-32`).
- **Colors**: Header `#4a4a4a`, sidebar `#d3d3d3`, canvas `#f8f8f8`, surface white; primary blue `#2563eb`; semantic error/success/warning.
- **Typography**: `--text-title` 1.25rem, `--text-body` 0.875rem, `--text-meta` 0.75rem; `--font-sans`.
- **Radius**: `--radius` 8px, `--radius-lg` 12px.
- **Layout**: `--header-height` 48px, `--sidebar-width` 280px.

## Component states

- **Buttons**: default, hover (primary uses `--color-primary-hover`), focus (visible focus ring), disabled (reduced opacity, no pointer events).
- **Inputs**: default, focus (border color primary), error (border + inline message), disabled.
- **Collapsible panels**: expanded / collapsed; chevron and aria-expanded for accessibility.
- **Run tabs**: selected (filled primary), unselected (outline), hover.
- **Tables**: row hover (subtle background).

## Interaction tokens

- **Focus**: `--focus-ring` 2px solid primary; use `:focus-visible` only.
- **Transitions**: `--transition-fast` 150ms, `--transition-normal` 250ms for hover/focus where needed.
