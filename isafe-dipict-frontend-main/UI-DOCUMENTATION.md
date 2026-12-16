# ISAFE DEPICT — Design & content reference

Use this for **visual redesign** and **copy audits**. It describes what users **see** and **read**, plus the **current color theme** and layout rhythm. Implementation code is not the focus.

---

## Product in one line

**ISAFE DEPICT** helps teams manage **projects**, upload **P&IDs** (piping & instrumentation drawings), run **analyses** (component summary, tag check, venting compliance), and work in a **workspace** that combines the drawing, a run list, and results.

---

## Color theme

The UI follows a **dark theme** named in-product as **“ISAFE compliance checker v2.”** Contrast is high on primary text; borders are subtle cool grays; the main interactive color is a **periwinkle blue** accent.

### Core surfaces (background layers)

| Role | Hex | Use |
|------|-----|-----|
| **Canvas / page base** | `#1a1d24` | App background behind content; workspace drawing area feels “deepest” |
| **Header & sidebar** | `#252932` | Top bar, side rails |
| **Raised panels** | `#2a2f38` · `#2f343d` | Panels, toolbars, nested blocks |
| **Step lighter** | `#3a4049` · `#454b56` | Hover states, stronger chips |

### Text

| Role | Hex | Use |
|------|-----|-----|
| **Primary** | `#ffffff` | Headlines, table data, primary labels |
| **Secondary** | `#b4bcc8` | Subtitles, descriptions, secondary labels |
| **Tertiary** | `#8a94a3` | Meta, hints, disabled-feel copy |
| **Disabled** | `#6b7280` | Truly inactive text |

### Accent (primary actions & links)

| State | Hex | Use |
|-------|-----|-----|
| **Default** | `#5b8def` | Primary buttons, text links, logo hover, focus ring |
| **Hover** | `#4a7de8` | Hover on primary controls |
| **Active / pressed** | `#3a6de1` | Active press |
| **Tint light** | `rgba(91, 141, 239, 0.12)` | Selected rows, soft highlights |
| **Tint lighter** | `rgba(91, 141, 239, 0.06)` | Very subtle fills |

### Borders & dividers

| Role | Value | Use |
|------|--------|-----|
| **Border default** | `#3d4450` | Card edges, inputs, tables |
| **Border light** | `#4a525f` | Hover emphasis on dividers |
| **Hairline divider** | `rgba(255, 255, 255, 0.08)` | Under header, subtle separators |

### Status colors

| Meaning | Hex | Notes |
|---------|-----|--------|
| **Success** | `#10b981` | Ready, compliant, high confidence |
| **Warning** | `#f59e0b` | Caution, medium confidence |
| **Error** | `#ef4444` | Failures, low confidence, destructive emphasis |
| **Info** | `#3b82f6` | Informational (often aligned with blue family) |

**Soft status backgrounds** (badges / pills behind text): green, amber, and red at **~15% opacity** over the dark surface (`rgba` variants of the above).

### Overlays & glass

| Role | Value | Use |
|------|--------|-----|
| **Modal scrim (create/edit dialogs)** | `rgba(0, 0, 0, 0.4)` | Centered modals (projects, P&ID rename, etc.) |
| **Upload drawer scrim** | `rgba(0, 0, 0, 0.4)` | Same weight; drawer slides from the **right** |
| **Heavy overlay (design token)** | `rgba(0, 0, 0, 0.6)` | Defined for stronger dimming; use depends on screen |
| **Glass panel** | `rgba(37, 41, 50, 0.85)` with light border | Optional frosted strips |
| **Card surface** | `#2a2e37` | Default card fill |
| **Card hover** | `#323640` | Table row hover, card hover |

**Drawer edge:** Right-hand drawer casts a **left** shadow (`-4px` horizontal) so it reads as a sheet above the page.

### Semantic map (where colors apply)

- **Page background:** darkest surface (`#1a1d24`).
- **Tables & list cards:** mid surfaces (`#2f343d` range) + border `#3d4450`.
- **Primary CTA:** fill accent `#5b8def`, white label; hover slightly deeper blue.
- **Secondary CTA:** neutral fill or outline on dark surface, white or secondary text.
- **Workspace:** canvas stays darkest; left rail matches **header** family; results panel matches **panels/toolbar**.
- **Confidence dots** (component tables): green ≥ ~90%, amber ≥ ~75%, red below (matches success / warning / error).

---

## Typography

| Token | Size | Use |
|-------|------|-----|
| **Page title** | ~1.5rem (24px scale) | “Welcome”, “Projects”, “P&ID List — …” |
| **Section / panel title** | 1.25rem | Card titles, panel headers |
| **Body** | 0.875rem (~14px) | Tables, form fields, main copy |
| **Meta / captions** | 0.75rem (~12px) | Breadcrumbs, timestamps, KPI hints |

**Font stack:** system UI fonts (`system-ui`, `-apple-system`, sans-serif).

**Line height:** ~1.25 for titles, ~1.5 for body paragraphs.

---

## Spacing, radius & layout rhythm

- **Base unit:** **8px** — spacing steps include 4, 8, 12, 16, 20, 24, 32px.
- **Page padding:** typically **24px** gutter; tightens to **16px** / **12px** / **8px** on smaller breakpoints.
- **Corner radius:** **8px** default; **12px** for larger cards and shells.
- **Header bar height:** **48px** — compact global chrome.
- **Default sidebar width (workspace):** **280px** (resizable by the user).
- **Home page content:** ~**960px** max width — feels more “marketing” than full-bleed data tables.

---

## Elevation & depth

| Level | Effect | Typical use |
|-------|--------|-------------|
| **Flat** | No shadow | Inset panels |
| **Low** | Soft `0 1px 3px` dark shadow | Header bar |
| **Medium** | `0 4px 12px` | Dropdowns, floating toolbars |
| **High** | `0 8px 24px` | Modals, drawers |

Motion is short (**~120–300ms**, ease) on hovers and toggles—not flashy.

**Focus (keyboard):** **2px** outline in **accent blue** with small offset—visible for accessibility, not a heavy ring on every click.

---

## Recurring UI patterns (verified)

These patterns repeat across list pages, workspace, and modals.

### Data tables (projects & P&ID lists)

- **Header row:** **Sticky** on vertical scroll; background uses the **toolbar** panel tone (`#2f343d`); labels are **uppercase**, **small caps feel**, **letter-spaced**, **secondary** gray text.
- **Body:** Primary text color; **row hover** uses **card hover** (`#323640`) — not zebra stripes.
- **Overflow:** Table wrapper allows **horizontal scroll** on narrow viewports.
- **Empty state:** Centered padding, secondary message + optional action button.

### Toasts (feedback after actions)

- **Size:** About **280px–420px** wide; **rounded** corners; light **shadow**.
- **Success:** Green **tinted** background + green **border** + green text (same success hue as theme).
- **Error variant** exists in the design (red tint + border); the app may still show success styling for some error messages — worth unifying in a redesign.
- **Dismiss:** **×** control on the right.

### Modals (create / edit project, edit P&ID)

- **Placement:** Centered on **40%** dark scrim.
- **Panel:** **Max width ~480px**; **12px** radius; **surface** fill; header **border-bottom**; title **1.25rem** semibold.
- **Required field marker:** Asterisk **red** (`#b91c1c`), not the main error token.
- **Inputs:** Full width, **bordered**, **8px** radius, vertical **textarea** resize where used.

### Breadcrumbs

- **Default** crumb links: **secondary** gray; **hover** shifts toward **accent** (link).
- **Current** page segment: **primary** white, **medium** weight — not a link.

### Status badges (P&ID list)

- **Shape:** Rounded **pill**; **meta** font size; medium weight.
- **Variants:** Neutral (bordered + canvas tint), **success** (green fill tint), **warning** (amber fill tint), **error** (red fill tint).

### Analysis switcher (breadcrumb row, project analysis)

- **Container:** **Pill** (`999px` radius) with light **border**, **raised** surface, **inset** highlight.
- **“Analysis” label:** Small caps; **accent-tinted** background; **accent** text; **hidden** on very narrow screens so only the dropdown remains.
- **Dropdown:** **Pill** shape, **~196px** min width, **custom chevron** (no native arrow), **dark** option list.

### Workspace panel toggles (breadcrumb row)

- **Default:** **Mid** gray fill (`#3a4049`), **border**, **8px** radius.
- **Hover:** **Accent** border + **very light** blue tint fill.
- **Active (panel visible):** **Accent** border + **accent** light tint + **accent** text/icon — reads clearly as “on.”

---

## Visual & interaction language (summary)

- **Overall feel:** Dark, technical, calm; **blue** is the only strong hue besides status greens/ambers/reds.
- **Hierarchy:** Large page titles → section titles → dense tables; muted meta under titles.
- **Primary actions:** Solid **accent blue** buttons; **white** text on primary.
- **Secondary actions:** Ghost / outline / neutral dark fills; **accent** text links.
- **Data density:** Lists and workspaces pack a lot of columns; workspace uses **three columns**: runs | drawing | results.
- **Resize:** Vertical drag handles between sidebar and main, and between canvas and results—narrow **grip** dots on dividers.
- **Toggles (workspace):** **Eye / eye-off** style icons next to **Sidebar**, **P&ID**, **Results**; active state reads as “panel visible.”

---

## Global chrome (every screen)

### Top bar

- **Background:** `#252932` (same family as sidebars).
- **Bottom edge:** subtle **divider** (light line) + light **shadow** so chrome floats above content.
- **Left:** **Shield / check** style logo in **accent** blue; wordmark **ISAFE DEPICT** in **primary white**, semibold, slight letter-spacing.
- **Right:** **Profile** · **Help** in **secondary** gray (placeholders; not separate screens today).

### Breadcrumb row

- **Home** is a link when not on home; current step is **not** a link and reads slightly **emphasized**.
- Separators: **/** between crumbs.
- **Caveat:** On **project analysis**, the last crumb may still say **Component Summary** even when the dropdown is set to Tag or Venting—label mismatch to fix in a redesign.

### Project analysis only

- **“Analysis”** label (can hide on very narrow widths) + **pill-shaped** control with **dropdown**: **Component Summary** · **Tag ID Verification** · **Venting Compliance**.
- Visually: compact, bordered, slightly **raised** chip next to breadcrumbs.

### P&ID workspace only

- Three **toggle buttons**: **Sidebar** · **P&ID** · **Results** — each with icon + label; **pressed** when that panel is shown.

---

## Screen: Home

**Purpose:** Welcome the user, point them to projects, show recent work, short product explanation.

**Layout:** Content column **narrower** than list pages (~max readable width). Vertical stack: hero → CTAs → recent card → about card.

**Visual treatment:** Welcome block is open; **Recent activity** and **About** sit in **rounded cards** with border on the dark canvas; primary CTA is **blue fill**, secondary is **outlined / neutral**.

### Copy & content

| Area | Content |
|------|--------|
| **Main title** | **Welcome** |
| **Subtitle (loading)** | **Loading…** |
| **Subtitle (loaded)** | **You have {N} project(s). Go to projects to manage and upload P&IDs.** (singular: “1 project”) |
| **Primary button** | **View projects** |
| **Secondary button** | **Create project** (same destination as View projects; creating a project happens on the Projects screen) |
| **Section: Recent activity** | Title: **Recent activity** |
| **Recent — loading** | **Loading…** |
| **Recent — error** | **Could not load recent activity.** |
| **Recent — empty** | **No projects yet.** + link **Create your first project** |
| **Recent — row** | Project name (link) + relative time: **Today**, **Yesterday**, **N days ago**, **N weeks ago**, or a short date |
| **Section: About** | Title: **About** |
| **About body** | **ISAFE DEPICT** helps you manage P&ID documents and projects. Create projects, upload P&IDs, and open them in the workspace to view and analyze drawings. |

---

## Screen: Projects

**Purpose:** List all projects; search; create, edit, delete.

**Layout:** Row 1: **page title** + **search** + **primary button** (button often **right-aligned** on wide layouts). Row 2: full-width **table inside a card** (rounded, bordered).

**Visual treatment:** Search is a **single full-width field** in the toolbar row; tables use **sticky uppercase headers** and **hover** on rows (not zebra stripes); row actions are **accent** links; **⋮** opens a small **menu** over the table.

### Copy & content

| Area | Content |
|------|--------|
| **Page title** | **Projects** |
| **Search placeholder** | **Search projects** |
| **Primary button** | **Create New Project** |
| **Table headers** | **Name** · **Client / Site** · **Owner** · **Last updated** · **P&ID count** · **Actions** |
| **Row actions (links)** | **Open** · **Analysis** |
| **Row menu (⋮)** | **Edit** · **Delete** |
| **Empty table** | **No projects yet. Create your first project.** + button **Create your first project** |
| **Loading** | **Loading projects…** |
| **Load error** | Error message or **Failed to load projects** |

### Modals & confirmations

| Context | Title / headline | Body / fields | Buttons |
|---------|------------------|---------------|---------|
| Create | **Create New Project** | **Project Name** * · **Code / ID** · **Client** · **Description** | **Cancel** · **Create Project** (shows **Creating…** while saving) |
| Edit | **Edit Project** | **Project Name** * · **Description** | **Cancel** · **Save** (shows **Saving…** while saving) |
| Delete | **Delete project?** | Confirms name: *"{name}" will be permanently deleted. This cannot be undone.* | **Cancel** · **Delete** · close **×** |

### Toasts (short messages after actions)

- **Project created.**
- **Project updated.**
- **Project deleted.**
- Or an error message if delete fails.

---

## Screen: P&ID list (inside a project)

**Purpose:** List drawings for one project; search; upload; open workspace; rename or delete a drawing.

**Layout:** **Title** (project name) → **toolbar row**: **Analysis** (secondary style) · **search** · **Upload P&ID** (primary) → **table card**.

**Visual treatment:** **Upload** opens a **right-hand drawer** (not full screen): **~420px** wide max, **dimmed** backdrop; drop zone is a large **dashed / bordered** area. Status column uses **colored pills** (green ready, amber warning, neutral processing).

### Copy & content

| Area | Content |
|------|--------|
| **Page title** | **P&ID List — {project name}** (fallback: **Project {id}** if name missing) |
| **Link** | **Analysis** (goes to project analysis) |
| **Search placeholder** | **Search by P&ID name or tag** |
| **Primary button** | **Upload P&ID** |
| **Table headers** | **File name** · **Revision** · **Upload date** · **Status** · **Last analyzed** · **Actions** |
| **Row link** | **Open workspace** |
| **Row menu** | **Rename** · **Delete** |
| **Empty table** | **No P&IDs in this project.** + **Upload your first P&ID** |
| **Loading** | **Loading P&IDs…** |
| **Error** | Error message or **Failed to load P&IDs** |
| **Missing project** | **Project not found.** |

### Upload panel (drawer)

| Area | Content |
|------|--------|
| **Title** | **Upload P&ID** |
| **Instructions** | **Drag and drop files here, or click to select.** |
| **Hint** | **PDF, PNG, JPG, TIFF. Max 50 MB. Single or batch.** |
| **Uploading** | **Uploading…** |

### Edit / delete

| Context | Title | Fields | Buttons |
|---------|-------|--------|---------|
| Rename | **Edit P&ID name** | **Name** | **Cancel** · **Save** ( **Saving…** ) |
| Delete | **Delete P&ID?** | *"{name}" will be permanently deleted. This cannot be undone.* | **Cancel** · **Delete** · **×** |

### Toasts

- **P&ID uploaded.**
- **P&ID name updated.**
- **P&ID deleted.**
- Or error text.

---

## Screen: Project analysis

**Purpose:** Project-wide view of detected components (and placeholders for other analysis types).

**Layout:** Navigation is **breadcrumbs** + **Analysis** dropdown (no large in-page H1). Body: **panel** with optional **collapsible KPI strip**, **filter toolbar**, **wide table**; row opens a **detail drawer** (split: **fields** | **P&ID preview**) and optional **fullscreen preview** and **edit modal**.

**Visual treatment:** KPI block is a **collapsible** header with chevron; filter bar uses **icon** filter, **multi-select** chips as dropdowns, **sort** as text button. Table first column = **status icons** (✓✓ / ✎ / **dot**). Drawer uses **group headings** (Identification, Classification, …). Preview has a **segmented** control: **Component** vs **Full P&ID** and a **zoom** cluster.

### Analysis type switcher (dropdown)

- **Component Summary**
- **Tag ID Verification**
- **Venting Compliance**

### Tag ID Verification & Venting Compliance (placeholders)

| Analysis | Section title | Body |
|----------|---------------|------|
| Tag | **Tag ID Verification** | **Coming soon. This analysis will be available at project level in the next phase.** |
| Venting | **Venting Compliance Analysis** | Same sentence as Tag. |

### Component Summary

**States**

| State | What the user sees |
|-------|---------------------|
| Bad project | **Project not found.** |
| Loading | Section title **Component Summary** + **Loading component summary…** |
| Error | **Failed to load component summary** (or server message) + **Retry** |
| No data | **No components found for this project yet.** |
| Has data | Summary strip, filters, table (below) |

**Collapsible summary (KPI block)**

- **Header (collapsed/expanded):** **Summary** · *{N} components · {M} P&IDs* · chevron
- **Cards when expanded:**
  - **Total components** — number
  - **P&IDs with components** — number
  - **Runs** — *X* **completed** · *Y* **running**
  - **P&IDs without run** — number

**Toolbar**

- Search placeholder: **Search component, tag, class, type, P&ID…**
- **Clear** (when filters/search active)
- Filters: **P&ID** dropdown (default **All P&IDs**), **Status** (default **All statuses**), **Sort: A–Z** / **Sort: Z–A**
- Advanced (when opened): **All classes** · **All types** · **All sub-types**

**Table headers**

| (icon) | Component ID | Tag | Class | Type | Sub-type | P&ID ID | Description | Comment |

**Row icons (first column)**

- **Verified** — double checkmark ✓✓
- **Edited** — pencil ✎
- **Otherwise** — colored **dot** by confidence (green / amber / red)

**Detail drawer (row selected)**

- Title: **Component: {tag}**
- Meta: component id · link to P&ID (opens workspace with highlight)
- Actions: hide/show **P&ID preview**, **edit**, **close ×**
- **Identification / Classification / Source / Status / Notes** group labels
- Preview toolbar: **Component** / **Full P&ID**, zoom, **re-center**, fullscreen
- Preview fullscreen title: **P&ID Preview - {id}**

**Edit component (modal)**

- Title: **Component: {tag}**
- Fields: **Class** · **Type** · **Sub-type** · **Description** · **Verified** (Yes/No) · **Comment**; **Confidence** readout
- **Reset to system prediction** · **Cancel** · **Save changes**

---

## Screen: P&ID workspace

**Purpose:** One place to pick a drawing and an analysis **run**, see the **P&ID image** with overlays, and read **results** in a side panel.

**Layout:** Full viewport height under the header: **left rail** (resizable) | **center canvas** | **right results** (resizable split). User can hide **sidebar**, **drawing**, or **results** from the top bar.

**Visual treatment:** **Darkest** background in the **canvas**; **sidebar** matches **header** tone; **dividers** are ~4px **gray** drag strips with optional **blue** grip dot. Canvas has a **floating** zoom bar; component boxes are **outlined** overlays with small **id** labels. Results panel mirrors **analysis** tables (search, filters, dense grid).

### Left rail

- Label **P&ID Name** + dropdown (placeholder option **P&ID Name**)
- Three collapsible sections (star icon **★**):
  1. **Component Summary**
  2. **Tag Verification Analysis**
  3. **Venting Compliance Analysis**
- Each run row: run label, **⋮** menu (**Rename** · **Delete** · **Hide**), and **+ New Run** where applicable
- If no runs: **No runs yet**

**Rename run:** Uses the **browser’s simple prompt** (title **Rename run**) — not a custom styled dialog.

### Center (canvas)

- Zoom: **−** · **percentage** · **+**; pinch/wheel zoom with modifier keys as implemented
- Hint when nothing is selected: **Choose an analysis panel and run from the sidebar.**

### Right (results)

**No run selected**

- **Run results appear here.**
- **Choose an analysis panel and run from the sidebar.**

**Component summary run**

- Loading: **Loading run…**
- Error: **Failed to load run.**
- Header: panel name, run id + short date/time, status
- Table: search, filters, sort; columns include Component ID, Tag, Class, Type, Sub-type, Description
- Click row → edit modal; double-click → highlight on drawing

**Tag & venting (sample content)**

- Tag: sample tags, **Verified** / issue counts, short table
- Venting: **Compliance score**, **SDS** / **Compliance** doc labels, findings table

### New venting run (modal)

- **New Venting Compliance Run**
- **Safety Data Sheet (SDS)** * required — dropdown + optional upload
- **Compliance Standards Document (Optional)**
- **Cancel** · **Run**

---

## Messages & patterns to remember

- **Consistency:** “P&ID” is spelled with an ampersand in UI copy.
- **Destructive actions:** Delete flows repeat that the action **cannot be undone**.
- **Placeholders:** Tag and Venting at **project** level are explicitly **coming soon**; workspace tag/venting may show **demo** tables.
- **Visual references:** Add screenshots or PDFs under `export-ui-capture/` and `export-pdf/` and link them here for handoff to tools like Stitch.

### Optional screenshot embeds

```md
![Home](export-ui-capture/01-home/01-loaded.png)
![Projects](export-ui-capture/02-projects/01-list.png)
![Analysis](export-ui-capture/04-project-analysis/01-page.png)
![Workspace](export-ui-capture/05-pid-workspace/01-workspace.png)
```

---

## Design verification (recheck)

Cross-checked against the app’s design tokens and shared styles. **Accurate:**

- Surface / text / accent / status hex values from the token file.
- **40%** scrim on centered modals and upload drawer (**60%** exists as a token for heavier overlays).
- Table **sticky** header, **uppercase** header labels, **hover** row state, **horizontal** scroll.
- Toast width band and success/error **tint + border** pattern.
- Modal **~480px** max width, **required** asterisk color.
- Breadcrumb **link vs current** color behavior.
- Status badge **pill** variants.
- Analysis **pill** + workspace **toggle** active/hover states.
- Home **~960px** content width.

**Optional gaps for a future redesign pass (not token bugs):** unify toast styling for errors; align breadcrumb last label with Tag/Venting when selected; consider one scrim opacity story (40% vs 60%) for consistency.

---

*This document emphasizes **design tokens, color, and content**. It avoids implementation specifics.*
