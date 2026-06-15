# PRD — Mobile-First Responsive · Tab 1: Signal Feed

**Version:** 1.0 · Mars 2026
**Scope:** Adaptation mobile-first du panneau Signal Feed (tab active `signals`)
**Breakpoints cibles:** 375px (mobile S), 430px (mobile L), 768px (tablet), 1024px+ (desktop inchangé)

---

## 1. Contexte & problèmes actuels

Le Signal Feed est conçu desktop-first avec une grille `auto-fill minmax(360px, 1fr)`. Sur mobile :

- Les cards sont trop larges pour tenir en colonnes → overflow horizontal
- Le header `.p1-header` a un padding `28px` latéral → espace perdu sur petit écran
- La `.p1-title-row` align les éléments en `baseline` sur une seule ligne → overflow sur 375px avec le titre + bouton info + sous-titre
- La `.stats-row` avec 4 chips horizontaux déborde sous 430px
- Les `.filters` avec 7+ boutons en `flex-wrap` génèrent 3 lignes de filtres non organisées
- Le `.filter-separator` vertical ne fait pas sens sur mobile
- Les cards ont un `padding: 20px 22px` → trop dense sur petit écran
- Le modal signal (`.signal-modal`) fait `min(560px, 90vw)` → ok, mais le padding interne reste dense
- L'effet 3D tilt (useCardTilt) doit être désactivé sur touch device

---

## 2. Objectifs

1. **1 colonne pleine largeur** pour les cards sur mobile
2. **Header compact** avec stats en grille 2×2 sur mobile, une ligne sur tablet+
3. **Filtres scrollables horizontalement** (no-wrap + overflow-x: auto) sur mobile
4. **Touch-friendly** : zones de tap ≥ 44×44px pour filtres et cards
5. **Modal plein écran** sur mobile (bottom sheet pattern)
6. Maintenir l'identité visuelle dark/cyber sans aucun changement sur desktop (≥1024px)

---

## 3. Layout par breakpoint

### 3.1 Mobile (< 768px)

```
┌─────────────────────────────┐
│ [Signal Feed]               │  ← titre + badge [i] sur 1 ligne
│ Curated signals · 20 shown  │  ← sous-titre line 2
├─────────────────────────────┤
│ [20]      [12]      [5]  [3]│  ← stats-row: 4 chips en 2×2 grid
│ Signals   Opp    Threat  Watch│
├─────────────────────────────┤
│  ← [All] [Opp] [Threat] [Watch] →  │  ← scroll horizontal
│  ← [OEM] [GenAI] [EV] [Deal]   →  │  ← row 2 scroll horizontal
├─────────────────────────────┤
│ ┌─────────────────────────┐ │
│ │ OPPORTUNITY             │ │
│ │ Source · 2h ago         │ │
│ │ Titre du signal         │ │
│ │ Résumé court...         │ │
│ │ [Read article →] [#EV]  │ │
│ └─────────────────────────┘ │
│ ┌─────────────────────────┐ │
│ │ THREAT                  │ │
│ │ ...                     │ │
│ └─────────────────────────┘ │
└─────────────────────────────┘
```

### 3.2 Tablet (768px–1023px)

- Grille 2 colonnes : `grid-template-columns: repeat(2, 1fr)`
- Header sur 1 ligne : titre + stats horizontaux
- Filtres sur 1 ligne avec wrap autorisé

### 3.3 Desktop (≥ 1024px)

- Comportement actuel inchangé (`auto-fill minmax(360px, 1fr)`)
- Tilt 3D activé

---

## 4. Spécifications CSS à implémenter

### 4.1 Nav (global — `MobilitySignalView.vue` + `style.css`)

```css
@media (max-width: 767px) {
  nav {
    padding: 0 16px;
    height: auto;
    min-height: 56px;
    flex-wrap: wrap;
    gap: 0;
    row-gap: 0;
  }

  .nav-logo {
    flex: 1;
    min-width: 0;
  }

  .logo-text {
    font-size: 15px;
    letter-spacing: 2px;
  }

  .logo-sub {
    display: none; /* masqué sur mobile */
  }

  .nav-tabs {
    order: 3;
    width: 100%;
    margin: 0;
    padding: 4px 0 6px;
    gap: 2px;
    overflow-x: auto;
    -webkit-overflow-scrolling: touch;
    scrollbar-width: none;
    border-top: 1px solid var(--border);
  }

  .nav-tabs::-webkit-scrollbar {
    display: none;
  }

  .nav-tab {
    flex-shrink: 0;
    font-size: 11px;
    padding: 6px 12px;
    letter-spacing: 1px;
    white-space: nowrap;
  }

  .nav-right {
    margin-left: 0;
    gap: 8px;
  }

  .root-badge {
    display: none; /* masqué sur très petit écran */
  }

  .btn-pres {
    display: none; /* lien "Presentation" masqué sur mobile */
  }
}
```

### 4.2 Panel 1 Header (`.p1-header`)

```css
@media (max-width: 767px) {
  .p1-header {
    padding: 16px 16px 0;
    gap: 10px;
  }

  .p1-title-row {
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
  }

  .panel-title {
    font-size: 22px;
    letter-spacing: 2px;
  }

  .panel-sub {
    width: 100%;
    font-size: 9px;
  }

  .stats-row {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
    margin-top: 0;
  }

  .stat-chip {
    padding: 8px 12px;
    justify-content: space-between;
  }

  .stat-chip .val {
    font-size: 18px;
  }

  .filters {
    flex-wrap: nowrap;
    overflow-x: auto;
    -webkit-overflow-scrolling: touch;
    scrollbar-width: none;
    padding: 4px 0 8px;
    gap: 6px;
  }

  .filters::-webkit-scrollbar {
    display: none;
  }

  .filter-btn {
    flex-shrink: 0;
    font-size: 11px;
    padding: 7px 12px;
    white-space: nowrap;
    min-height: 36px; /* touch target */
  }

  .filter-separator {
    display: none; /* remplacé par espacement naturel */
  }
}
```

### 4.3 Signal Grid

```css
@media (max-width: 767px) {
  .signal-grid {
    padding: 12px 16px 80px; /* bottom padding pour la nav bottom potentielle */
    grid-template-columns: 1fr;
    gap: 12px;
  }

  .sig-card {
    padding: 16px;
    border-radius: 8px;
  }

  .sig-card .card-title {
    font-size: 15px;
  }

  .sig-card .card-summary {
    font-size: 12px;
  }
}

@media (min-width: 768px) and (max-width: 1023px) {
  .signal-grid {
    grid-template-columns: repeat(2, 1fr);
    padding: 16px 20px 28px;
  }
}
```

### 4.4 Modal signal (bottom sheet sur mobile)

```css
@media (max-width: 767px) {
  .signal-modal-bg {
    align-items: flex-end;
  }

  .signal-modal {
    width: 100%;
    max-height: 85vh;
    border-radius: 12px 12px 0 0;
    padding: 20px 16px 32px; /* bottom safe area */
    /* Drag indicator */
    --drag-handle: content;
  }

  .signal-modal::before {
    content: '';
    display: block;
    width: 36px;
    height: 4px;
    background: var(--border-hi);
    border-radius: 2px;
    margin: 0 auto 16px;
  }

  .signal-modal-title {
    font-size: 16px;
  }
}
```

### 4.5 Désactiver le tilt 3D sur touch

Dans `useCardTilt.ts` (ou `SignalFeed.vue`) :

```ts
// Désactiver le tilt sur les appareils touch
const isTouchDevice = 'ontouchstart' in window || navigator.maxTouchPoints > 0
if (!isTouchDevice) {
  // activer les listeners mousemove/mouseleave
}
```

---

## 5. Comportement des filtres sur mobile

- **2 rangées de filtres horizontales scrollables** :
  - Rangée 1 : Classification (All, Opportunity, Threat, Watch)
  - Rangée 2 : Tags (OEM, GenAI, EV, Dealership)
- Un indicateur de scroll discret (gradient fade → droite) peut être ajouté en `::after` sur le wrapper
- Le filtre actif doit rester visible (scroll automatique vers lui au clic)

---

## 6. Accessibilité & touch

| Élément | Min touch target |
|---------|-----------------|
| `.filter-btn` | 36px height, plein width disponible |
| `.sig-card` | plein width, tap sur toute la surface |
| `.signal-modal-close` | 44×44px |
| `.card-article-link` | padding vertical ≥ 12px |

---

## 7. Ce qui ne change PAS

- Variables CSS (`--bg`, `--cyan`, etc.) → identiques
- Typography (Rajdhani, Space Mono) → identiques
- Animation `sig-in` → identique
- Couleurs de classification (opp/threat/watch) → identiques
- Logique Vue (filtres, modal, fetch) → aucun changement

---

## 8. Fichiers à modifier

| Fichier | Changements |
|---------|-------------|
| `src/style.css` | Media queries nav, p1-header, signal-grid, modal |
| `src/components/SignalFeed.vue` | Styles scoped pour signal-modal bottom sheet |
| `src/composables/useCardTilt.ts` | Guard touch device |
| `src/views/MobilitySignalView.vue` | Scoped styles nav mobile (ou dans style.css global) |

---

## 9. Critères d'acceptation

- [ ] Aucun overflow horizontal sur iPhone SE (375px)
- [ ] Cards lisibles et tapables sur 375px (1 colonne)
- [ ] Filtres scrollables sans overflow visible
- [ ] Stats en grille 2×2 sur mobile
- [ ] Modal en bottom sheet sur mobile
- [ ] Desktop (1024px+) : comportement identique à aujourd'hui
- [ ] Tablet (768px) : 2 colonnes de cards
