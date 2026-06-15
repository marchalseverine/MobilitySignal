## PRD‑03 — Mobility Signal Intelligence Panel 2: Partnership Tracker

> Version 1.0 · Author: root_ · March 5, 2026  
> Scope: Panel 2 UI, partnership data model, filters, sliding detail panel

---

### 1. Context & Role in the Product

#### 1.1 Global context

- Mobility Signal Intelligence is a **Vue 3 intelligence dashboard application** (SPA) living alongside an existing confidential portal and presentation.
- Panel 2 is one of three modules:
  1. Panel 1 — Signal Feed.
  2. **Panel 2 — Partnership Tracker** (this PRD).
  3. Panel 3 — AI Brief Generator.

#### 1.2 Purpose of Panel 2

Panel 2 demonstrates ROOT’s ability to:

- Structure and visualise **OEM × AI partnerships**.
- Provide **filterable, interactive tables** with rich UX.
- Supply a sector‑relevant perspective on how OEMs collaborate with AI / tech providers.

It is a key part of conveying technical credibility before moving to the AI Brief Generator.

---

### 2. Data Model — Partnerships

#### 2.1 `partnerships[]` schema

Panel 2 consumes a global `partnerships[]` array. Each object must follow this schema exactly:

```js
{
  oem: String,            // Automaker name (e.g. "Volkswagen")
  tech: String,           // Tech partner name (e.g. "OpenAI / ChatGPT")
  type: String,           // "Voice AI" | "AI Platform" | "ADAS" | "AI Chip"
  region: String,         // "Europe" | "North America" | "Asia" | "Global"
  year: Number,           // Year partnership was announced
  status: String,         // "Active" | "Pilot" | "Watch"
  desc: String            // Detailed description in English
}
```

#### 2.2 Content rules

- Exactly **34 partnership objects**.
- All text content in English.
- `type`:
  - Must be one of `"Voice AI"`, `"AI Platform"`, `"ADAS"`, `"AI Chip"`.
- `region`:
  - One of `"Europe"`, `"North America"`, `"Asia"`, `"Global"`.
- `status`:
  - `"Active"`, `"Pilot"`, or `"Watch"`.
- Coverage:
  - Each type filter (`Voice AI`, `AI Platform`, `ADAS`) must return at least 5 results.
  - Each region filter (`Europe`, `North America`, `Asia`) must return at least 5 results.
- Data quality:
  - All partnerships must be real or highly plausible, and consistent with public announcements or realistic trends.

**Acceptance criteria**

- [ ] `partnerships[]` exists as an array of exactly 34 objects and matches the schema.
- [ ] All required fields are present on every object with correct enumerated values.
- [ ] Filter criteria for types and regions meet minimum counts specified above.

---

### 3. Panel Layout & Structure

Panel 2 is implemented as un composant Vue dédié (par ex. `PartnershipTracker.vue`) et rendu dans la section `#panel-tracker` de l’`App.vue` principale.

#### 3.1 High‑level layout

- Panel container:
  - `section#panel-tracker.panel`.
  - Full height minus nav, with vertical scroll.
- Content sections:
  1. **Header**:
     - Title: `Partnership Tracker`.
     - Subtitle: a short explanation in English, e.g. “OEM × AI partnerships across regions and technologies.”
  2. **Stats bar**:
     - A row of key figures (see below).
  3. **Filter bar**:
     - Type and region filters.
  4. **Main content area**:
     - Left: partnership table.
     - Right: sliding detail panel.

#### 3.2 Stats bar

Display four key stats derived from `partnerships[]`:

- Total partnerships: `34`.
- Number of distinct OEMs: e.g. `14`.
- Number of distinct tech partners: e.g. `12`.
- Number of regions: `5` (counting `Global` as well as regional values).

Visual:

- Each stat rendered as:
  - Big number (Rajdhani).
  - Small label (Space Mono).
  - All in a single row or small grid responsive layout.

**Acceptance criteria**

- [ ] Stats are calculated from actual data (no hardcoded figures).
- [ ] Stats update if the data set changes (for example during internal testing).

---

### 4. Filters & State

#### 4.1 Filter state

Panel‑level state field:

```js
let partnerFilter = "ALL";
```

#### 4.2 Filter options

Six filter buttons:

1. `All`
2. `Voice AI`
3. `AI Platform`
4. `ADAS`
5. `Europe`
6. `North America`
7. `Asia`

#### 4.3 Filter behaviour

- `All`:
  - Show all partnerships.
- Type filters:
  - `Voice AI`, `AI Platform`, `ADAS`:
    - Filter by `partnership.type === filterType`.
- Region filters:
  - `Europe`, `North America`, `Asia`:
    - Filter by `partnership.region === filterRegion || partnership.region === "Global"`.

Changes:

- Clicking a filter:
  - Updates `partnerFilter`.
  - Clears current row selection and closes the detail panel.
  - Re‑renders the visible rows in the table.

Visual:

- Only one filter is visually active at a time (similar styling to Panel 1 filters).

**Acceptance criteria**

- [ ] Clicking each filter updates `partnerFilter` and the visible rows.
- [ ] Region filters include entries marked `"Global"`.
- [ ] Filter change always clears any existing selection and closes the detail panel.

---

### 5. Table Design

#### 5.1 Table structure

- Columns (in order):
  1. OEM
  2. Tech Partner
  3. Type
  4. Region
  5. Year
  6. Status

- Table is:
  - Vertically scrollable within the panel.
  - Styled to match the cinematic dashboard look:
    - Row hover states.
    - Subtle separators.
    - Text alignments tuned per column (e.g. year and status right aligned if desired).

#### 5.2 Row styles & status badges

- **Default row**:
  - Background `var(--surface)`.
  - Subtle bottom border with `var(--border)`.
- **Hover state**:
  - Slight background tint with `var(--surface2)` or similar.
- **Selected row**:
  - Left border accent (cyan or another highlight color).
  - Slightly stronger background.

Status badges:

- A badge in the Status column:
  - `Active` → green.
  - `Pilot` → cyan.
  - `Watch` → amber.

**Acceptance criteria**

- [ ] All 6 columns render for each visible partnership.
- [ ] Status is visually represented with color‑coded badges.
- [ ] Hover and selected states feel consistent and not visually noisy.

---

### 6. Sliding Detail Panel

The detail panel gives a deeper look at a selected partnership, with a strategic assessment written in plain English.

#### 6.1 Behaviour

- Opening:
  - Clicking any table row:
    - Applies `.selected` class to that row.
    - Opens the detail panel by animating its width from `0` to `320px` over ~0.3s.
- Closing:
  - Clicking the close button (`×`) in the panel header.
  - Pressing Escape.
  - Changing any filter.
- Only one partnership can be selected at a time.

#### 6.2 Layout & content

Panel width: **320px** (fixed), sliding from the right edge of the panel.

Content:

1. Header:
   - OEM name.
   - Tech partner name.
   - Close button (`×`) aligned top right.
2. Meta grid:
   - 2×2 grid showing:
     - Type.
     - Region.
     - Year.
     - Status.
3. Description:
   - Full description (`desc`) in DM Sans.
4. Assessment:
   - An “Mobility Signal Intelligence Assessment” block that provides a short strategic framing in English for this partnership.
   - Text is derived via helper `getAssessment(partnership.type)`.

#### 6.3 `getAssessment()` behaviour

- Returns a canned assessment depending on `type`:
  - `"Voice AI"` → emphasise impact on infotainment / in‑car UX / voice experiences.
  - `"AI Platform"` → emphasise data intelligence, analytics, ecosystem impact.
  - `"ADAS"` → emphasise autonomy maturity and safety positioning.
  - `"AI Chip"` → emphasise compute capacity, on‑device intelligence, strategic control.

Sample pseudo‑outputs:

- For `Voice AI`:
  - “Direct impact on in‑car infotainment and driver assistance experiences. Signals strategic focus on conversational interfaces and branded voice assistants.”
- For `AI Platform`:
  - “Key signal for data intelligence and analytics. Indicates the OEM is building a long‑term foundation for AI‑powered decision support across its value chain.”

**Acceptance criteria**

- [ ] Clicking a row opens the detail panel with correct data.
- [ ] Only one row is marked `.selected` at a time.
- [ ] `getAssessment()` returns a non‑empty, coherent sentence for each supported type.
- [ ] Closing behaviour (×, Escape, filter change) always hides the panel and clears selection.

---

### 7. Integration Considerations

#### 7.1 Relationship with other panels

- Panel 2 uses `partnerships[]` solely for display and local filtering.
- Panel 3 does not depend directly on Panel 2’s state.
- Panel 2 must not mutate `partnerships[]` (read‑only usage).

#### 7.2 Global state reuse

- The `partnerFilter` variable may be held:
  - As local state in a Vue component, or
  - As a simple JS variable with DOM updating functions.
- This PRD assumes the same state conventions defined in **PRD‑01 Foundations & Shell**.

---

### 8. Accessibility & Keyboard Navigation

- Filters:
  - Implemented as `<button>`s, focusable and operable via keyboard.
- Table:
  - Each row should be selectable via keyboard (e.g. using `Enter` when focused).
- Detail panel:
  - Escape closes the panel.

**Acceptance criteria**

- [ ] All interactive controls have visible focus states in dark mode.
- [ ] It is possible to operate filters and open/close detail via keyboard only.

---

### 9. Error Handling & Edge Cases

- If `partnerships[]` is empty or fails to load:
  - Show a “No partnerships available.” placeholder in the table area.
  - No JS errors.
- If a filter combination yields 0 results:
  - Display a clear message, e.g. “No partnerships match this filter.”
  - Hide or collapse the detail panel.

**Acceptance criteria**

- [ ] Panel 2 degrades gracefully when `partnerships[]` is empty.
- [ ] There are no uncaught exceptions during filtering or row selection.

---

### 10. Acceptance Summary

To consider Panel 2 complete:

- [ ] `partnerships[]` is correctly defined and validated (34 objects, schema + content rules).
- [ ] Panel layout (header, stats, filters, table, detail panel) is implemented and matches the cinematic dashboard style.
- [ ] All 6 filters work as specified, including region logic including `Global`.
- [ ] Row selection and the sliding detail panel behave correctly (open/close, one selection, Escape support).
- [ ] `getAssessment()` returns meaningful assessments for each partnership type.
- [ ] No console errors occur when loading the page or using Panel 2.

