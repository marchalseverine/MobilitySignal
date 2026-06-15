## PRD‑01 — Mobility Signal Intelligence Foundations & Application Shell

> Version 1.0 · Author: root_ · March 5, 2026  
> Scope: Foundations, visual system, single‑file architecture, shell & navigation hooks

---

### 1. Project Context

#### 1.1 Overall project

- **Client**: Mobility Signal Intelligence (data & market intelligence division of Mobility Signal Intelligence Group).  
- **Goal**: Demonstrate ROOT’s ability to design and build a sector‑relevant product in **72 hours**, not just a slide deck.  
- **Deliverables for the meeting**:
  - A **confidential access portal** (`index.html`) and a **presentation page** (`presentation.html`) already implemented and used as a narrative deck.
  - A new **interactive demo product**, **Mobility Signal Intelligence**, implemented as a single HTML file with a Vue‑based UI, which will be reachable from the presentation via navigation.

This PRD focuses on the **foundations and global shell** of the Mobility Signal Intelligence product file. Other PRDs will define each functional panel in detail.

#### 1.2 Positioning

- We are not selling a SaaS platform; we are demonstrating **execution speed and product quality**.
- Mobility Signal Intelligence must:
  - Look and feel like a **serious intelligence tool**.
  - Be **fully self‑contained** (single HTML file).
  - Be **safe to drop next to the existing portal/presentation** without build tooling or dependency conflicts.

---

### 2. Deliverable & Architectural Constraints

#### 2.1 Deliverable format

- **Codebase**: Vue 3 application in a dedicated folder (e.g. `mobility-signal/`) using a lightweight bundler (Vite).
- **Entry point (dev)**:
  - Runs via `npm run dev` on `http://localhost:5173/` (or similar, depending on Vite config).
  - No server‑side code; purely client‑side SPA.
- **Entry point (demo build)**:
  - Static build produced by `npm run build`.
  - Output `index.html` (or `mobility_signal.html`) can be copied next to `presentation.html` if we want a single‑file drop for the meeting, but this is now a **build artefact**, not a constraint on the source.

#### 2.2 Technology choices

- **Allowed**:
  - Vue 3 (Composition API) as the primary UI framework.
  - Vite (or équivalent minimal bundler) for dev server & build.
  - TypeScript optionnel pour la logique, si cela ne ralentit pas l’implémentation.
  - HTML5, CSS3 (ou SCSS), JavaScript/TypeScript dans des fichiers séparés.
  - Petites dépendances npm ciblées si nécessaire (par ex. utilitaires, markdown parser), en restant léger.
- **Forbidden**:
  - Coupler Mobility Signal Intelligence au backend existant (le projet reste un front autonome).
  - Changer le runtime du portail / de la présentation (`index.html`, `presentation.html` restent du vanilla HTML/CSS/JS, sans Vite).

#### 2.3 Relation to the existing portal & presentation

- `index.html` (portal) and `presentation.html` (deck) **stay exactly as they are**.
- Mobility Signal Intelligence is a **separate product file** that:
  - Can be opened directly from the browser.
  - Will later be **linked from the presentation** (e.g. a CTA button “Open Mobility Signal Intelligence demo”).
  - May optionally link back to the presentation or to the portal, but this is not required by this PRD.
- No global CSS or JS from `mobility_signal.html` must leak into other pages.

---

### 3. File Structure & High‑Level Layout

#### 3.1 HTML structure

Le **runtime buildé** reste une page HTML unique servie par Vite, mais la source est organisée en composants Vue. Conceptuellement, la structure au runtime est :

```text
index.html (output Vite)
  <head>
    - <meta> tags
    - <title>Mobility Signal Intelligence — Intelligence Dashboard Prototype</title>
    - Google Fonts (Rajdhani, Space Mono, DM Sans)
    - <link rel="stylesheet" href="/assets/index-xxxxx.css"> // bundle CSS
    - <script type="module" src="/assets/index-xxxxx.js"></script> // bundle JS
  <body>
    - <canvas id="bg">              // particle background (fixed, z-index: 0)
    - <div class="scanlines">       // scanline overlay (fixed, z-index: 1)
    - <div class="noise">           // noise overlay (fixed, z-index: 1)
    - <section id="intro">          // full-screen intro (fixed, z-index: 200)
    - <div id="app-root">           // racine Vue (z-index: 2)
        <App>                       // shell Vue
          <nav>                     // top navigation bar
          <main>                    // panels container
            <SignalFeed />          // Panel 1
            <PartnershipTracker />  // Panel 2
            <BriefGenerator />      // Panel 3
          </main>
        </App>
      </div>
    - <ApiModal />                  // composant modal API
```

**Acceptance criteria**

- [ ] `npm run dev` lance l’app sans erreur dans la console.
- [ ] `npm run build && npm run preview` produisent un bundle statique qui reproduit exactement le design de la démo actuelle.
- [ ] L’intro couvre tout le viewport et cache l’app au chargement.
- [ ] Aucune erreur JavaScript au runtime dans Chrome, Firefox, Safari.

#### 3.2 Application shell layout

- `html, body`:
  - `height: 100%`, `background: var(--bg)`, `color: var(--text)`.
  - No body scrollbars where possible; internal panels handle their own scroll.
- `body`:
  - `display: flex; flex-direction: column; min-height: 100vh;`
- `#app`:
  - `display: flex; flex-direction: column; height: 100vh; position: relative; z-index: 2;`
- Navigation:
  - Fixed height: **58px**.
  - Positioned at the top of `#app`, with backdrop blur and border bottom.
- Panels area:
  - Fills the remaining space (`flex: 1; overflow: hidden;`).
  - Each panel manages its own scroll (`overflow-y: auto;`).

**Acceptance criteria**

- [ ] The nav bar is always visible at the top (58px fixed).
- [ ] Exactly three main panels exist with IDs `panel-signals`, `panel-tracker`, `panel-brief`.
- [ ] Switching between panels does not cause the page to jump or resize unexpectedly; only the panel content area scrolls.

---

### 4. Design System

The design language is **cinematic dark mode**, inspired by mission control dashboards and trading terminals. It must visually differentiate Mobility Signal Intelligence from the marketing presentation while remaining consistent in quality and polish.

#### 4.1 Color palette

- Define all colors as CSS custom properties in `:root`, as specified in the global PRD:
  - Backgrounds: `--bg`, `--surface`, `--surface2`, `--surface3`.
  - Texts: `--text`, `--text2`, `--muted`.
  - Accents: `--cyan`, `--cyan2`, `--coral`, `--coral2`.
  - Status: `--opp` (OPPORTUNITY), `--threat` (THREAT), `--watch` (WATCH).
  - Borders: `--border`, `--border-hi`.

**Acceptance criteria**

- [ ] All colors listed in section 3.1 of the global PRD exist as CSS variables in `:root`.
- [ ] No hard‑coded hex values are used for main UI elements; they must reference the variables.

#### 4.2 Typography

- Load the following Google Fonts in the `<head>`:
  - `Rajdhani` for display / headers (`--font-d`).
  - `Space Mono` for technical labels, metadata, counts (`--font-m`).
  - `DM Sans` for body copy (`--font-b`).
- Apply a clear mapping:
  - Navigation labels, panel titles, big numbers → Rajdhani.
  - Small labels, timestamps, tags, KPI labels → Space Mono.
  - Descriptions, summaries, paragraphs → DM Sans.

**Acceptance criteria**

- [ ] All three fonts are loaded from Google Fonts or have defined fallbacks.
- [ ] Panel headers, badges, and key labels use Rajdhani; body text uses DM Sans.

#### 4.3 Key animations

Implement the **global** animations described in the original PRD:

- Particle background: continuous canvas animation, 1 particle / 14,000px², connection lines at 120px distance.
- Panel transitions: `opacity` 0→1 + `translateY` 8px→0, ~0.4s ease, triggered when panels change.
- Intro exit: `opacity` 1→0 + `translateY` 0→–24px, 0.7s cubic‑bezier(0.4, 0, 0.2, 1), then `display: none`.
- App entry: `opacity` 0→1, 0.5s ease on `#app`.
- Loading shimmer: gradient sweep for skeleton placeholders (used in Panel 3).

**Acceptance criteria**

- [ ] Animations are implemented as reusable CSS classes / keyframes (no inline styles).
- [ ] The intro exit and app entry feel smooth and do not cause layout flicker.

---

### 5. Background Canvas & Visual Overlays

#### 5.1 Particle canvas

- Canvas element:
  - `<canvas id="bg"></canvas>` positioned as:
    - `position: fixed; inset: 0; z-index: 0; pointer-events: none;`
- Particle logic:
  - Number of particles: `Math.round((viewportWidth * viewportHeight) / 14000)`.
  - Each particle has position and velocity; they bounce on viewport edges.
  - When two particles are within 120px, draw a line between them with opacity fading with distance.
  - Color: `rgba(0, 200, 255, alpha)` for both particles and lines.
  - Use `requestAnimationFrame` for smooth animation.
  - On `resize`, recompute canvas size and regenerate the particle set.

**Acceptance criteria**

- [ ] Particle density roughly matches 1 particle per 14,000px² at all tested resolutions.
- [ ] Lines appear between close particles and fade with distance.
- [ ] The animation runs smoothly without visibly dropping frames on a modern laptop.

#### 5.2 Scanlines & noise overlays

- `.scanlines`:
  - Full viewport fixed layer, z‑index 1.
  - Background using `repeating-linear-gradient` to create horizontal scanlines.
- `.noise`:
  - Full viewport fixed layer, z‑index 1.
  - Background with subtle SVG noise (`feTurbulence`) at very low opacity.

**Acceptance criteria**

- [ ] Overlays are visible but do not harm text readability.
- [ ] Overlays are independent of panel content and do not scroll with it.

---

### 6. Intro Screen

The intro screen is the very first thing the user sees when opening `mobility_signal.html`. Its role is to frame ROOT’s positioning and the story behind the prototype **before** any interaction.

#### 6.1 Layout & content

- Full viewport section `#intro`:
  - `position: fixed; inset: 0; z-index: 200; background: var(--bg);`
  - Animated grid background + radial glow.
- Content blocks:
  - Coral ROOT badge (e.g. `root_`).
  - Main title: `MOBILITY SIGNAL INTELLIGENCE`.
  - Subtitle: `Intelligence Dashboard · Prototype`.
  - Divider line.
  - Three stat blocks:
    - `72h build time`
    - `3 active modules`
    - `0 templates used`
  - Short pitch paragraph (in English) explaining:
    - This is a prototype for Mobility Signal Intelligence’s **clients**, not an internal tool.
    - ROOT acts as a technical execution partner.
  - Primary CTA button: `"View the demo →"`.
  - `"Built in 72H"` badge in top‑right corner.

#### 6.2 Animations & timing

All elements should use a **staggered fade‑up** animation in this order and timing:

1. Eyebrow / badge: 0.2s delay
2. Logo / title: 0.35s
3. Subtitle: 0.5s
4. Divider: 0.65s
5. Stat blocks: 0.8–0.9s
6. Pitch text: 1.0s
7. CTA: 1.15s
8. `Built in 72H` badge: 1.3s

#### 6.3 Transition to the app

- Function `enterDashboard()`:
  - Adds a CSS class to `#intro` that:
    - Fades it out (`opacity: 0`).
    - Moves it slightly upward (`translateY(-24px)`).
  - After 0.7s:
    - Hides `#intro` completely (`display: none`).
    - Fades in `#app` (`opacity: 1`, `pointer-events: auto`).
- `#app` initially:
  - `opacity: 0; pointer-events: none;`

**Acceptance criteria**

- [ ] The intro covers the full viewport and completely hides the app on load.
- [ ] Clicking the CTA button calls `enterDashboard()` and transitions cleanly to the app shell.
- [ ] After the transition, `#intro` is not focusable and is not visible.

---

### 7. Navigation & Panels (Structure Only)

This PRD defines the **structure and basic behavior** of navigation; detailed content and behaviors of each panel are defined in the subsequent PRDs.

#### 7.1 Navigation bar

- Content:
  - Left: `MOBILITY SIGNAL INTELLIGENCE` logo line (using Rajdhani).
  - Center: three tabs for panels:
    - `Signal Feed`
    - `Partnership Tracker`
    - `AI Brief Generator`
  - Right:
    - `BUILT BY root_` coral badge.
    - Settings icon (gear) that opens the API modal.
- Visual:
  - Height: 58px.
  - Background: semi‑transparent with backdrop blur.
  - Bottom border using `--border`.

#### 7.2 Panel switching

- Exactly one panel is visible at a time.
- Implementation:
  - Add a class `.active` to the visible panel.
  - Use CSS transitions to animate panel entry (opacity + translateY).
  - Tabs reflect active state via color and underline.
- JS function `switchPanel(targetId)`:
  - Hides all panels (`remove .active`).
  - Sets `.active` on the target panel by ID.
  - Updates active tab.

**Acceptance criteria**

- [ ] Clicking each tab switches the visible panel via `switchPanel`.
- [ ] Only one panel has `.active` at any time.
- [ ] The nav bar always stays visible at the top during panel changes.

---

### 8. API Modal Skeleton

The API modal is used to configure the Claude API key. The full behavior and syncing logic are detailed in the API PRD, but the **container and basic interactions** must be defined in the foundations.

#### 8.1 Structure

- `.modal-bg` overlay:
  - `position: fixed; inset: 0; z-index: 150;`
  - Semi‑transparent dark backdrop with blur.
  - Hidden by default (`opacity: 0; pointer-events: none;`).
- `.modal` content box centered in the viewport:
  - Title: `Claude API configuration`
  - Description text.
  - Password input for API key.
  - Buttons: `Cancel` and `Save Key`.

#### 8.2 Basic interactions

- Functions:
  - `openModal()`:
    - Shows the modal (`opacity: 1; pointer-events: auto;`).
    - Pre‑fills the input with current `apiKey` value.
  - `closeModal()`:
    - Hides the modal.
  - `saveModalKey()`:
    - Updates global `apiKey` variable.
    - Closes the modal.
    - (Detailed syncing with Panel 3 will be specified later.)
- Behaviour:
  - Escape key closes the modal.
  - Clicking on backdrop does **not** close the modal (to avoid accidental close during demo).

**Acceptance criteria**

- [ ] Clicking the gear icon opens the modal.
- [ ] Escape closes the modal.
- [ ] The modal cannot be closed by clicking the backdrop.

---

### 9. Global State Management

Even though Vue may be used, the **logical state model** must remain simple and explicit.

#### 9.1 State variables

At application level (whether in vanilla JS or Vue setup function / `data()`):

- `signals[]`: array of 20 signal objects (see dedicated PRD).
- `partnerships[]`: array of 34 partnership objects (see dedicated PRD).
- `currentFilter`: string (Panel 1 filter, default `"ALL"`).
- `partnerFilter`: string (Panel 2 filter, default `"ALL"`).
- `selectAll`: boolean (Panel 3 “Select all” toggle).
- `apiKey`: string (Anthropic API key), default `""`.
- Canvas state:
  - `particles[]`, `W`, `H`.

#### 9.2 Principles

- `signals[]` and `partnerships[]` are **never mutated in place**; filters operate on them without editing original values.
- `apiKey` is only held in memory; it is never persisted to localStorage/sessionStorage.
- No global event bus or external state library is introduced; standard Vue reactivity or plain JS variables are enough.

**Acceptance criteria**

- [ ] All state variables listed above exist in the global JS logic or Vue app state.
- [ ] `signals[]` and `partnerships[]` are used as single sources of truth across panels.

---

### 10. Non‑Functional Requirements

#### 10.1 Performance & compatibility

- The app must run smoothly on a modern laptop (Chrome) at 1440×900 and 1920×1080.
- No more than ~200KB total file size target (HTML + CSS + JS, excluding fonts).
- No console errors or unhandled promise rejections in Chrome, Firefox, Safari.

#### 10.2 Separation of concerns

- Mobility Signal Intelligence must be **fully self‑contained**:
  - No reliance on external CSS/JS from the presentation or portal.
  - No modification of global browser storage that could impact `index.html` or `presentation.html` behaviour.

---

### 11. Summary & Dependencies

- This PRD defines the **foundational layer** of the Mobility Signal Intelligence product:
  - Single file architecture.
  - Visual language.
  - Background and intro.
  - Basic shell and navigation.
  - Global state structure.
- It is the prerequisite for:
  - **PRD‑02 — Panel 1: Signal Feed**
  - **PRD‑03 — Panel 2: Partnership Tracker**
  - **PRD‑04 — Panel 3 & Claude API**

All implementation work for `mobility_signal.html` must start by satisfying this PRD before moving to panel‑specific functionality.

