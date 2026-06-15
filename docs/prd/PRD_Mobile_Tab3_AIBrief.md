# PRD — Mobile-First Responsive · Tab 3: AI Brief Generator

**Version:** 1.0 · Mars 2026
**Scope:** Adaptation mobile-first du panneau AI Brief Generator (tab `brief`)
**Breakpoints cibles:** 375px (mobile S), 430px (mobile L), 768px (tablet), 1024px+ (desktop inchangé)

---

## 1. Contexte & problèmes actuels

Le Brief Generator est l'onglet le plus dense en interactions : filtres, grille de signals sélectionnables, tray flottant, et vue brief. Sur mobile :

- La `.filter-bar` a 2 rangées complexes :
  - Rangée 1 : search input + séparateur + groupe CATEGORY (4 pills) + séparateur + groupe IMPACT (4 pills) → déborde massivement sur mobile
  - Rangée 2 : selection-summary + provider select + api key input + save button + ✓ → inutilisable sur 375px
- Le `.step-bar` avec 3 étapes en ligne déborde sur mobile
- La `.signal-grid` (dans le brief) utilise auto-fill minmax(320px, 1fr) → 1 colonne sur mobile mais le padding reste pour desktop
- Le `.generate-tray` flottant en bas prend trop de place sur petit écran (4 éléments en ligne)
- La `.brief-view` overlay : le `.brief-topbar` a 3 blocs en flexrow → déborde sur 375px
- Le `.brief-rendered` avec titre géant "AUTOMOTIVE AI SIGNAL BRIEF" → ok en responsive mais le dateline à 4 spans déborde

---

## 2. Objectifs

1. **Filter bar repensée pour mobile** : recherche pleine largeur + pills scrollables
2. **API key row compacte** sur mobile (select + input empilés)
3. **Step bar simplifiée** sur mobile (puces numérotées compactes)
4. **Generate tray** réduit sur mobile (bouton principal proéminent + counts en chips)
5. **Brief topbar** en 2 lignes sur mobile
6. Maintien total du comportement desktop ≥ 1024px

---

## 3. Layout par breakpoint

### 3.1 Mobile — Filter Bar

```
┌────────────────────────────────┐
│ AI BRIEF GENERATOR             │
│ From live signals to brief...  │
│                                │
│ ① FILTER  ② SELECT  ③ GENERATE │  ← step bar compact
├────────────────────────────────┤
│ [🔍 Search by name or keyword] │  ← pleine largeur
│                                │
│ CATEGORY                       │
│ [All(20)] [Opp(8)] [Risk(7)] [Watch(5)] →  scroll
│                                │
│ IMPACT                         │
│ [All] [High] [Medium] [Low] →  scroll
│                                │
│ AI PROVIDER                    │
│ [OpenAI (GPT)          ▼]      │
│ [OPENAI API key (sk-...) ] [✓] │
├────────────────────────────────┤
│ OPPORTUNITY (8)                │
│ ┌─────────────────────────┐   │
│ │ [✓] OPPORTUNITY · HIGH  │   │
│ │ Titre du signal         │   │
│ │ Résumé...               │   │
│ └─────────────────────────┘   │
│ ...                            │
└────────────────────────────────┘

[⬆ FLOATING TRAY]
┌────────────────────────────────┐
│ 20 selected  ★ GENERATE BRIEF  │
│ [12 Opp] [7 Risk] [1 Watch]    │
│ [Select all] [Clear]           │
└────────────────────────────────┘
```

### 3.2 Mobile — Brief View

```
┌────────────────────────────────┐
│ ← BACK  INTELLIGENCE BRIEF     │
│         [COPY] [↓ MD]          │
├────────────────────────────────┤
│ INTELLIGENCE BRIEF             │
│ AUTOMOTIVE AI                  │
│ SIGNAL BRIEF                   │
│ MOBILITY SIGNAL INTELLIGENCE · DATE · N sigs  │
├────────────────────────────────┤
│ ### Executive Summary          │
│ ...                            │
│ ### Top 3 Signals              │
│ ...                            │
│ ### Risks & Opportunities      │
│ ...                            │
│ ### Strategic Recommendation   │
│ ...                            │
└────────────────────────────────┘
```

### 3.3 Tablet (768–1023px)

- Filter bar : search + pills sur 1–2 lignes avec wrapping
- API row : inline (select + input + save)
- Grille signals : 2 colonnes

### 3.4 Desktop (≥ 1024px)

- Comportement actuel inchangé

---

## 4. Spécifications CSS

### 4.1 Step Bar

```css
@media (max-width: 767px) {
  .step-bar {
    display: flex;
    gap: 0;
    padding: 8px 0;
  }

  .step-item {
    flex: 1;
    font-size: 9px;
    letter-spacing: 0.5px;
    padding: 6px 4px;
    text-align: center;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .step-num {
    width: 18px;
    height: 18px;
    font-size: 9px;
    margin: 0 auto 4px;
  }
}
```

### 4.2 Filter Bar — Mobile

```css
@media (max-width: 767px) {
  .filter-bar {
    padding: 12px 16px;
    gap: 12px;
    display: flex;
    flex-direction: column;
  }

  .filter-row-main {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  /* Dividers verticaux → masqués */
  .filter-divider--v {
    display: none;
  }

  .filter-search-wrap {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .search-input {
    width: 100%;
  }

  .filter-group {
    gap: 6px;
  }

  .filter-pills {
    display: flex;
    flex-wrap: nowrap;
    overflow-x: auto;
    -webkit-overflow-scrolling: touch;
    scrollbar-width: none;
    gap: 6px;
    padding-bottom: 4px;
  }

  .filter-pills::-webkit-scrollbar {
    display: none;
  }

  .pill {
    flex-shrink: 0;
    font-size: 11px;
    padding: 7px 12px;
    min-height: 36px;
    white-space: nowrap;
  }

  /* Rangée API sur mobile : empilée */
  .filter-row-meta {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .filter-api-row {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    align-items: center;
  }

  .provider-select {
    flex: 1;
    min-width: 0;
    width: 100%;
  }

  .api-key-input {
    flex: 1;
    min-width: 0;
  }

  .btn-save-key {
    flex-shrink: 0;
    padding: 7px 14px;
    min-height: 36px;
  }

  .selection-summary {
    font-size: 10px;
    gap: 6px 8px;
  }
}
```

### 4.3 Signal Grid (dans le brief)

```css
@media (max-width: 767px) {
  .signal-grid-wrap {
    padding: 8px 16px 120px; /* bottom = espace pour le tray flottant */
    overflow-y: auto;
    flex: 1;
  }

  .signal-section-label {
    font-size: 9px;
    letter-spacing: 1.5px;
    margin: 12px 0 6px;
  }

  .signal-grid {
    grid-template-columns: 1fr;
    gap: 8px;
  }

  .sig-card {
    padding: 12px 14px;
  }

  .sig-title {
    font-size: 13px;
  }

  .sig-summary {
    font-size: 11px;
    /* Limiter à 2 lignes sur mobile */
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }

  .sig-checkbox {
    flex-shrink: 0;
    width: 18px;
    height: 18px;
  }
}

@media (min-width: 768px) and (max-width: 1023px) {
  .signal-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}
```

### 4.4 Generate Tray (flottant)

```css
@media (max-width: 767px) {
  .generate-tray {
    padding: 10px 16px;
    flex-direction: column;
    gap: 8px;
    border-radius: 12px 12px 0 0;
    bottom: 0; /* colle au bas */
  }

  .generate-tray > div:first-child {
    display: flex;
    justify-content: space-between;
    align-items: center;
    width: 100%;
  }

  .tray-count {
    font-size: 13px;
  }

  .tray-breakdown {
    display: flex;
    gap: 6px;
    flex-wrap: wrap;
  }

  .tray-sep {
    display: none; /* pas de séparateur vertical */
  }

  .tray-actions {
    display: flex;
    gap: 8px;
    width: 100%;
    align-items: center;
  }

  .btn-generate {
    flex: 1;
    padding: 10px 16px;
    font-size: 12px;
    justify-content: center;
  }

  .btn-select-all,
  .btn-clear {
    flex-shrink: 0;
    padding: 8px 12px;
    font-size: 10px;
    min-height: 38px;
  }
}
```

### 4.5 Brief View Overlay — Topbar mobile

```css
@media (max-width: 767px) {
  .brief-topbar {
    padding: 12px 16px;
    flex-wrap: wrap;
    gap: 8px;
    flex-direction: row;
    align-items: center;
  }

  .btn-back {
    order: 1;
    flex-shrink: 0;
  }

  .brief-meta {
    order: 2;
    flex: 1;
    font-size: 8px;
    letter-spacing: 0.5px;
    justify-content: flex-end;
    /* Masquer certains éléments */
  }

  .brief-meta .dot {
    display: none; /* simplifier sur mobile */
  }

  /* Garder date + count, masquer "INTELLIGENCE BRIEF" répété */
  .brief-meta > span:first-child {
    display: none;
  }

  .brief-topbar-actions {
    order: 3;
    width: 100%;
    display: flex;
    gap: 8px;
    justify-content: flex-end;
  }

  .btn-copy,
  .btn-md {
    flex: 1;
    justify-content: center;
    padding: 8px 12px;
    font-size: 10px;
  }
}
```

### 4.6 Brief Rendered — Contenu

```css
@media (max-width: 767px) {
  .brief-content-wrap {
    padding: 16px;
    overflow-y: auto;
  }

  .brief-kicker {
    font-size: 8px;
    letter-spacing: 2px;
  }

  .brief-main-title {
    font-size: clamp(24px, 8vw, 48px);
    line-height: 1.1;
    margin: 8px 0 12px;
  }

  .brief-dateline {
    flex-wrap: wrap;
    gap: 4px;
    font-size: 8px;
    letter-spacing: 0.5px;
  }

  .brief-dateline-powered {
    width: 100%;
    margin-top: 4px;
  }

  .brief-body {
    font-size: 13px;
    line-height: 1.7;
  }

  .brief-body h3 {
    font-size: 14px;
    margin: 16px 0 8px;
  }
}
```

---

## 5. Comportement du tray flottant sur mobile

- Le tray occupe la zone de navigation basse (safe area iOS à gérer)
- Il doit être `position: fixed; bottom: 0; left: 0; right: 0` (déjà présent)
- Ajouter `padding-bottom: env(safe-area-inset-bottom, 12px)` pour iPhone avec notch
- Le scroll de `.signal-grid-wrap` doit avoir un `padding-bottom` suffisant pour ne pas être masqué par le tray

---

## 6. Gestion du provider select sur mobile

Sur mobile, le select natif est préférable — ne pas remplacer par un custom dropdown. S'assurer que :
- Le `font-size` du select est ≥ 16px pour éviter le zoom auto iOS
- `appearance: none` maintenu pour le style visuel

```css
@media (max-width: 767px) {
  .provider-select {
    font-size: 16px; /* évite le zoom iOS */
    min-width: 100%;
  }

  .api-key-input {
    font-size: 16px; /* idem */
  }
}
```

---

## 7. Accessibilité & touch

| Élément | Min touch target |
|---------|-----------------|
| `.pill` | 36px height, largeur auto |
| `.sig-card` | plein width, tap toute surface |
| `.sig-checkbox` | 20×20px visuellement (+ padding du card) |
| `.btn-generate` | 44px height min |
| `.btn-back` | 44px height min |
| `.btn-copy`, `.btn-md` | 44px height min sur mobile |

---

## 8. Ce qui ne change PAS

- Logique de sélection des signals (selectedIds)
- Logic step indicators (step2Active, step2Done, step3Active)
- Appels API (callAiProvider)
- Rendu Markdown (renderMarkdownSafe)
- Copy/download brief
- Toast notifications
- Tout le layout desktop (≥ 1024px)

---

## 9. Fichiers à modifier

| Fichier | Changements |
|---------|-------------|
| `src/style.css` | Media queries step-bar, filter-bar si global |
| `src/components/BriefGenerator.vue` | Styles scoped : filter-bar, signal-grid, tray, brief-view |

---

## 10. Critères d'acceptation

- [ ] Aucun overflow horizontal sur 375px
- [ ] Search input pleine largeur sur mobile
- [ ] Pills CATEGORY et IMPACT scrollables horizontalement
- [ ] Provider select + API key input utilisables sur mobile (pas de zoom iOS)
- [ ] Tray flottant compact sur mobile (bouton Generate proéminent)
- [ ] Brief view : topbar lisible sur 375px
- [ ] Brief rendu lisible sur 375px (titre, sections, texte)
- [ ] Safe area iOS prise en compte (notch)
- [ ] Desktop (1024px+) : comportement identique à aujourd'hui
