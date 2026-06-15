## PRD‑04 — Mobility Signal Intelligence Panel 3: AI Brief Generator & Claude API

> Version 1.0 · Author: root_ · March 5, 2026  
> Scope: Panel 3 UI, signal selection, API key handling, Claude integration, markdown rendering

---

### 1. Context & Role in the Product

#### 1.1 Global context

- Mobility Signal Intelligence is a **Vue 3 intelligence dashboard application** built as a 72‑hour prototype (SPA packagée avec Vite, voir PRD‑01).
- Elle est présentée aux côtés d’une page de présentation ROOT × Mobility Signal Intelligence existante mais reste un produit séparé, avec ses propres styles et sa propre logique.
- Panel 3 is the **“wow moment”** of the demo:
  - It takes curated signals from Panel 1,
  - Sends them to Anthropic Claude,
  - Receives a structured executive brief tailored for Mobility Signal Intelligence.

#### 1.2 Purpose of Panel 3

Panel 3 must:

- Show that ROOT can **integrate Claude directly in a browser** (with proper disclaimers).
- Turn a manually curated dataset (Panel 1) into a **structured, C‑level friendly brief**.
- Demonstrate solid state management and error handling without extra dependencies.

---

### 2. Panel Layout & Structure

Panel 3 est implémenté comme un composant Vue dédié (par ex. `BriefGenerator.vue`) et rendu dans la section `#panel-brief` de l’`App.vue` principale.

#### 2.1 High‑level layout

- Two‑column layout:

  - **Left column (selector & controls)**:
    - Fixed width: 340px.
    - Contains:
      - Panel header (title + subtitle).
      - Signal selector (20 checkboxes).
      - “Select all / Deselect all” toggle.
      - API key input + Save button + status indicator.
      - “⚡ Generate Brief” CTA button.

  - **Right column (output)**:
    - `flex: 1`.
    - Contains:
      - Output header with status dot and metadata.
      - Output content area (placeholder / loading / brief / error).

#### 2.2 Responsive considerations

- Target viewports:
  - 1440×900 (primary).
  - 1920×1080 (external monitor).
- Behaviour:
  - Maintain two columns where possible.
  - On narrower windows, columns may stack but must remain usable (no overflow or clipped content).

**Acceptance criteria**

- [ ] Panel 3 renders as a clean two‑column layout at 1440×900 and 1920×1080.
- [ ] Both columns are scrollable as needed without overlapping the nav.

---

### 3. Signal Selector

#### 3.1 Relationship with `signals[]`

- Panel 3 reuses the **same `signals[]` array** defined for Panel 1:
  - Data model as per PRD‑02.
  - No duplication; Panel 3 references the existing array.
- Selection is done via signal `id` values, not via copying entire objects.

#### 3.2 Selection UI

- List of 20 checkboxes:
  - One per signal.
  - Label includes:
    - Classification badge (with color).
    - Title.
    - Source + time (small text).
- Default state:
  - All signals with `impact === "HIGH"` are pre‑checked when the panel is first rendered.
- “Select all / Deselect all” toggle:
  - Single button that:
    - If at least one signal is unselected → selects all.
    - If all signals are already selected → deselects all.
  - Text toggles between `Select all` and `Deselect all`.

#### 3.3 State model

Example (vanilla or Vue):

```js
let selectedSignalIds = new Set();  // or array if using Vue’s reactivity
let selectAll = false;
```

- When user toggles a checkbox:
  - `selectedSignalIds` is updated accordingly.
  - `selectAll` is updated based on whether all are selected.

**Acceptance criteria**

- [ ] High‑impact signals are pre‑selected on first load.
- [ ] Toggling individual checkboxes correctly updates the selected set.
- [ ] “Select all / Deselect all” behaves as described and keeps UI in sync.

---

### 4. API Key Handling & Modal Integration

#### 4.1 Global `apiKey` variable

- `let apiKey = "";` at the app level (see PRD‑01).
- Not stored anywhere persistent (no localStorage / sessionStorage).

#### 4.2 Panel 3 API key input

- In the left column:
  - Password input (`type="password"`) to enter a Claude API key.
  - “Save” button.
  - Status indicator next to or below the input:
    - `⚪` + “Not set” when `apiKey` is empty.
    - `🟢 set` when `apiKey` has a non‑empty value.

- Behaviour:
  - `saveKey()`:
    - Reads the value from the panel input.
    - Updates `apiKey`.
    - Updates status indicator.

#### 4.3 Modal (gear icon) integration

- The gear icon in the nav opens the **global API configuration modal** (see PRD‑01).
- Modal behaviour relevant to Panel 3:
  - `openModal()`:
    - Sets modal input value to current `apiKey`.
  - `saveModalKey()`:
    - Updates `apiKey`.
    - Synchronises:
      - Modal input.
      - Panel 3 input.
      - Panel 3 status indicator (should show `🟢 set`).

**Acceptance criteria**

- [ ] API key value is kept consistent between panel input and modal.
- [ ] Updating via either entry point (panel or modal) correctly updates `apiKey` and the other input.
- [ ] No key is stored in browser storage; closing and reopening the page resets `apiKey`.

---

### 5. Claude API Integration

#### 5.1 Endpoint & headers

- Endpoint:

```text
POST https://api.anthropic.com/v1/messages
```

- Required headers:

```http
Content-Type: application/json
x-api-key: {apiKey}
anthropic-version: 2023-06-01
anthropic-dangerous-direct-browser-access: true
```

#### 5.2 Request body

```json
{
  "model": "claude-sonnet-4-20250514",
  "max_tokens": 1000,
  "messages": [
    {
      "role": "user",
      "content": "{prompt}"
    }
  ]
}
```

- `prompt` is a dynamically built string (see next section).

#### 5.3 Security & demo constraints

- API key is provided **by the user at runtime**.
- It is only used as the `x-api-key` header for the Anthropic endpoint.
- No logging or transmitting of the key anywhere else.

---

### 6. Prompt Construction

The prompt must be constructed dynamically from:

1. Persona.
2. Project context.
3. Selected signals.
4. Strict output format and tone instructions.

#### 6.1 Persona

Include text similar to:

> “You are a senior analyst at Mobility Signal Intelligence. You write concise executive briefs for the Chief of Intelligence and the Group CEO.”

#### 6.2 Project context

Include:

- Mobility Signal Intelligence as a prototype dashboard.
- Built by ROOT in ~72 hours for an Mobility Signal Intelligence client context.
- Focus on automotive market + AI / data intelligence.

#### 6.3 Selected signals section

For each selected signal in `signals[]`:

- Include a structured record with:
  - `id`
  - `classification`
  - `title`
  - `source`
  - `time`
  - `summary`
  - `tags`
  - `impact`

Example (within the prompt, not JSON):

```text
Signal 7:
- Classification: OPPORTUNITY
- Title: ...
- Source: ...
- Time: ...
- Summary: ...
- Tags: OEM, GenAI
- Impact: HIGH
```

#### 6.4 Output format instructions

The prompt must explicitly ask for a markdown response with **exact section titles**:

```text
Please respond in English using markdown with exactly these sections and headings:

### Executive Summary
### Top 3 Signals for Mobility Signal Intelligence
### Risks & Opportunities
### Strategic Recommendation
```

Additional instructions:

- The tone should be:
  - Direct.
  - Analytical.
  - Targeted at a Chief of Intelligence and CEO audience.
- Avoid marketing fluff; focus on implications, risks, and concrete recommendations.

**Acceptance criteria**

- [ ] Prompt always includes persona, context, a list of selected signals, and strict markdown section instructions.
- [ ] If fewer than 3 signals are selected, the model is still instructed to produce a meaningful “Top 3” (reusing or expanding on available signals).

---

### 7. Generate Brief Button Logic

#### 7.1 Preconditions & validation

- On click of `⚡ Generate Brief`:
  1. If **no signals selected**:
     - Show alert: `"Please select at least one signal"`.
     - Do not make any API request.
  2. If **`apiKey` is empty**:
     - Open the API modal instead of making a request.

#### 7.2 Loading state

- When preconditions are met and a request is initiated:
  - Disable the button.
  - Change its label to `"⏳ Generating..."`.
  - Activate the status dot in the output header (pulsing green).
  - Replace output content with a skeleton shimmer placeholder.

#### 7.3 Success state

- On successful API response:
  - Extract the message text (markdown) from `response`.
  - Pass it to `renderBrief(markdown)` to convert into styled HTML.
  - Ensure:
    - All four expected headings render as visual sections (`Executive Summary`, `Top 3 Signals for Mobility Signal Intelligence`, `Risks & Opportunities`, `Strategic Recommendation`).
    - The `Strategic Recommendation` section appears inside a highlighted box (`rec-box`) with a label:
      - `⚡ RECOMMENDED ACTION`.

#### 7.4 Error state

- For network errors or non‑2xx responses:
  - Show a red error message in the output area.
  - Include the hint: `"Check your API key in settings"`.

#### 7.5 Cleanup

- In both success and error cases:
  - Re‑enable the button.
  - Restore button text to `"⚡ Generate Brief"`.
  - Turn off the active animation on the status dot.

**Acceptance criteria**

- [ ] Clicking the button with no selection triggers the alert and no network request.
- [ ] Clicking with no API key opens the modal instead of making a request.
- [ ] During a request, the button is disabled and the dot animates.
- [ ] On completion, the button and dot always return to idle state, regardless of success or error.

---

### 8. Markdown Rendering (`renderBrief`)

#### 8.1 Requirements

`renderBrief(markdown)` converts the Claude markdown output into styled HTML inside the right column.

- Minimum features:
  - `### Heading` → `<h3>` with appropriate styling.
  - `- bullet` → `<ul><li>...</li></ul>`.
  - `**bold**` → `<strong>`.
- The parser can be:
  - A simple custom implementation, or
  - A small markdown library loaded via CDN (only if necessary), but prefer custom for control and size.

#### 8.2 Strategic Recommendation highlighting

- Detect the `### Strategic Recommendation` section.
- Render this section inside a dedicated block:
  - `div.rec-box`:
    - Contains label `⚡ RECOMMENDED ACTION`.
    - Then the content of the Strategic Recommendation section.

**Acceptance criteria**

- [ ] Claude’s markdown is correctly transformed into readable HTML with headings and lists.
- [ ] The Strategic Recommendation content is clearly emphasised inside a special box.

---

### 9. Output Header & Metadata

The top of the right column should contain an output header bar.

Content:

- Left:
  - Title: e.g. `Executive Brief`.
  - Subtitle or metadata:
    - Number of selected signals (e.g. `Based on 7 signals`).
    - Current date/time or at least date of generation.
- Right:
  - Status dot:
    - Idle: static or subtle.
    - Active: pulsing animation while a request is in flight.

**Acceptance criteria**

- [ ] After a successful run, metadata reflects the number of selected signals.
- [ ] Status dot clearly indicates active vs idle states.

---

### 10. Error Handling, Edge Cases & UX

- If Anthropic returns an unexpected structure:
  - Show a generic error message.
  - Optionally display a condensed debug text in the console only (not visible to the client).
- Timeouts:
  - If the request exceeds a reasonable time (e.g. 30 seconds), treat this as an error and inform the user.
- Empty output:
  - If Claude responds with an empty or nearly empty message:
    - Show a fallback message in the UI.

**Acceptance criteria**

- [ ] Panel 3 never leaves the UI in a “stuck” loading state; button and dot always reset.
- [ ] No unhandled promise rejections appear in the console.

---

### 11. Acceptance Summary

Panel 3 can be considered complete when:

- [ ] The two‑column layout (selector vs output) is implemented and stable.
- [ ] Signal selection is correctly wired to `signals[]` (HIGH impact pre‑selected, select all / deselect all working).
- [ ] API key handling is fully wired between Panel 3 and the modal, with no persistence.
- [ ] The `⚡ Generate Brief` button enforces selection and API key preconditions.
- [ ] Claude API calls are correctly formed and executed, and responses are rendered into markdown‑derived HTML.
- [ ] The Strategic Recommendation section is highlighted with a `rec-box` and `⚡ RECOMMENDED ACTION` label.
- [ ] Error cases (network, validation, malformed response) are handled gracefully without console errors.

