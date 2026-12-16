# Key User Journeys

## 1. Create project

1. User is on **Home** or **Projects**.
2. Clicks **Create Project** or **Create New Project**.
3. Modal opens: Project Name (required), Code/ID, Client, Description.
4. Submits form → success toast; optional redirect to new project’s P&ID list.
5. Projects list updates (or user navigates to Projects and sees the new project).

## 2. Upload P&ID

1. User is on **Project P&ID list** (`/projects/:projectId/pid`).
2. Clicks **Upload P&ID** → drawer opens with drag-drop zone.
3. Drops or selects file (PDF, PNG, JPG, TIFF; max size validated).
4. Validation errors show inline; on success, upload runs (Uploaded → Processing → Ready).
5. Drawer closes; list refreshes; new P&ID appears with status.

## 3. Open workspace

1. User is on **Projects** → clicks **Open** on a project row → lands on **Project P&ID list**.
2. Clicks **Open workspace** on a P&ID row → lands on **P&ID Workspace** (`/projects/:projectId/pid/:pidId`).
3. Sees left **Analysis sidebar** (P&ID selector + collapsible Component Summary, Tag Verification, Venting Compliance) and main **canvas** (P&ID viewer + run result area).

## 4. Run analysis panels

1. In **P&ID Workspace**, user selects P&ID from sidebar dropdown (if multiple).
2. Expands **Component Summary** / **Tag Verification** / **Venting Compliance**.
3. Selects a run (Run 1, Run 2, Run 3) or **+ New Run**.
4. Selected run result renders in the **main area** (sidebar is control-only).
5. Optional: compare two runs (current vs previous) for delta in findings.
