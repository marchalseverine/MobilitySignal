# PRD — Mobile-First Responsive · Tab 2: Partnership Tracker

**Version:** 1.0 · Mars 2026
**Scope:** Adaptation mobile-first du panneau Partnership Tracker (tab `tracker`)
**Breakpoints cibles:** 375px (mobile S), 430px (mobile L), 768px (tablet), 1024px+ (desktop inchangé)

---

## 1. Contexte & problèmes actuels

Le Partnership Tracker est structuré autour d'un `<table>` HTML à 6 colonnes (OEM, Tech Partner, Type, Region, Year, Status) + un panneau détail latéral (`.detail-panel`). Sur mobile :

- Un tableau à 6 colonnes sur 375px est **illisible** → overflow horizontal ou colonnes compressées à l'extrême
- Le `.detail-panel` s'ouvre en aside latéral avec `flex` → sur mobile il pousse le tableau hors écran
- Les `.p2-filters` ont 2 groupes (TYPE × 5 + REGION × 4) alignés horizontalement → overflow sur mobile
- Les `.p2-stats` (4 indicateurs) ne tiennent pas sur 1 ligne à 375px
- Le `detail-meta-grid` en 2 colonnes peut déborder

---

## 2. Objectifs

1. **Remplacer la table par des cards** sur mobile (≤ 767px) — table conservée sur tablet+
2. **Détail en bottom sheet** sur mobile au lieu du panneau latéral
3. **Filtres scrollables** horizontalement sur mobile
4. **Stats en grille 2×2** sur mobile
5. Maintien total du comportement desktop (table + sidebar) ≥ 1024px

---

## 3. Layout par breakpoint

### 3.1 Mobile (< 768px) — Cards au lieu de table

```
┌──────────────────────────────┐
│ Partnership Tracker          │
│ OEM × AI across regions      │
├──────────────────────────────┤
│ [34] [12]  [8]  [4]          │
│ Part. OEMs Tech  Reg.        │
├──────────────────────────────┤
│ TYPE → [All] [Voice AI] [AI Platform] → (scroll)
│ REGION → [All] [Europe] [N.Am] [Asia] → (scroll)
├──────────────────────────────┤
│ ┌──────────────────────────┐ │
│ │ BMW × Cerence            │ │
│ │ Voice AI · Europe · 2021 │ │
│ │ [Active]                 │ │
│ └──────────────────────────┘ │
│ ┌──────────────────────────┐ │
│ │ Toyota × Nvidia          │ │
│ │ AI Platform · Asia · 2023│ │
│ │ [Expanding]              │ │
│ └──────────────────────────┘ │
└──────────────────────────────┘

→ Tap sur une card → bottom sheet avec détails complets
```

### 3.2 Tablet (768px–1023px)

- Table avec scroll horizontal natif (`overflow-x: auto` sur un wrapper)
- Colonnes Year et Region peuvent être masquées si espace insuffisant
- Détail panel en bas en `position: fixed` ou drawer

### 3.3 Desktop (≥ 1024px)

- Layout actuel inchangé : table + aside latéral
- Ouverture du detail panel à droite

---

## 4. Spécifications CSS

### 4.1 Panel 2 Header

```css
@media (max-width: 767px) {
  .p2-header {
    padding: 16px 16px 0;
  }

  .p2-title-row {
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
  }

  .panel-title {
    font-size: 22px;
    letter-spacing: 2px;
  }

  .p2-stats {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 8px;
  }

  .p2-stat {
    flex-direction: column;
    align-items: center;
    text-align: center;
    padding: 10px 8px;
  }

  .p2-stat .n {
    font-size: 22px;
  }

  .p2-filters {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding-bottom: 12px;
  }

  .filter-group {
    flex-wrap: nowrap !important;
    overflow-x: auto;
    -webkit-overflow-scrolling: touch;
    scrollbar-width: none;
    padding-bottom: 4px;
    gap: 6px !important;
  }

  .filter-group::-webkit-scrollbar {
    display: none;
  }

  .filter-group + .filter-group {
    margin-left: 0 !important;
    padding-left: 0 !important;
    border-left: none !important;
    border-top: 1px solid var(--border);
    padding-top: 8px;
  }

  .filter-btn {
    flex-shrink: 0;
    font-size: 11px;
    padding: 7px 12px;
    min-height: 36px;
    white-space: nowrap;
  }

  .filter-group-label {
    flex-shrink: 0;
    line-height: 36px; /* alignement vertical avec les boutons */
  }
}
```

### 4.2 Table → masquée sur mobile, cards visibles

```css
/* Desktop/tablet : table visible, cards masquées */
.tracker-cards-mobile {
  display: none;
}

.tracker-table {
  display: block;
}

@media (max-width: 767px) {
  .tracker-table {
    display: none;
  }

  .tracker-cards-mobile {
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding: 12px 16px 80px;
    overflow-y: auto;
    flex: 1;
  }
}
```

### 4.3 Partnership Card (mobile uniquement)

```css
.partnership-card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 14px 16px;
  cursor: pointer;
  transition: border-color 0.18s, background 0.18s;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.partnership-card:active {
  background: var(--surface2);
  border-color: var(--border-hi);
}

.partnership-card-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 8px;
}

.partnership-card-names {
  flex: 1;
  min-width: 0;
}

.partnership-card-oem {
  font-family: var(--font-d);
  font-size: 16px;
  font-weight: 600;
  color: var(--text);
  letter-spacing: 1px;
}

.partnership-card-tech {
  font-family: var(--font-m);
  font-size: 10px;
  color: var(--cyan2);
  letter-spacing: 0.5px;
  margin-top: 2px;
}

.partnership-card-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  font-family: var(--font-m);
  font-size: 9px;
  color: var(--text2);
  letter-spacing: 0.5px;
}

/* Type badge */
.partnership-type-badge {
  font-family: var(--font-m);
  font-size: 8px;
  letter-spacing: 1px;
  text-transform: uppercase;
  padding: 3px 7px;
  border-radius: 2px;
  border: 1px solid var(--border);
  color: var(--text2);
}
```

### 4.4 Detail Panel → Bottom Sheet sur mobile

```css
@media (max-width: 767px) {
  .detail-panel {
    position: fixed;
    bottom: 0;
    left: 0;
    right: 0;
    top: auto;
    width: 100%;
    max-height: 70vh;
    border-radius: 16px 16px 0 0;
    border: 1px solid var(--border-hi);
    border-bottom: none;
    transform: translateY(100%);
    transition: transform 0.3s cubic-bezier(0.4, 0, 0.2, 1);
    z-index: 120;
    overflow-y: auto;
    background: var(--surface);
    /* Drag handle */
  }

  .detail-panel::before {
    content: '';
    display: block;
    width: 36px;
    height: 4px;
    background: var(--border-hi);
    border-radius: 2px;
    margin: 12px auto 4px;
  }

  .detail-panel.open {
    transform: translateY(0);
  }

  .detail-inner {
    padding: 8px 20px 40px;
  }

  /* Overlay derrière le bottom sheet */
  .detail-panel-overlay {
    display: none;
  }

  .detail-panel.open ~ .detail-panel-overlay,
  .detail-panel-overlay.visible {
    display: block;
    position: fixed;
    inset: 0;
    background: rgba(2, 11, 24, 0.6);
    z-index: 119;
  }

  .detail-meta-grid {
    grid-template-columns: 1fr 1fr; /* ok, mais vérifier sur 375px */
  }
}

@media (max-width: 767px) and (max-width: 400px) {
  .detail-meta-grid {
    grid-template-columns: 1fr;
  }
}
```

### 4.5 Table sur tablet (scroll horizontal)

```css
@media (min-width: 768px) and (max-width: 1023px) {
  .p2-body {
    flex-direction: column;
  }

  .tracker-table {
    overflow-x: auto;
    -webkit-overflow-scrolling: touch;
  }

  .tracker-table table {
    min-width: 600px;
  }

  .detail-panel {
    position: fixed;
    bottom: 0;
    left: 0;
    right: 0;
    /* même bottom sheet */
  }
}
```

---

## 5. Composant Vue : ajout des cards mobile

Dans `PartnershipTracker.vue`, ajouter une section template conditionnelle :

```html
<!-- Cards (mobile uniquement, visible via CSS) -->
<div class="tracker-cards-mobile">
  <div
    v-for="p in filteredPartnerships"
    :key="`card-${p.oem}-${p.tech}`"
    class="partnership-card"
    :class="{ selected: isSelected(p) }"
    @click="selectPartnership(p)"
  >
    <div class="partnership-card-header">
      <div class="partnership-card-names">
        <div class="partnership-card-oem">{{ p.oem }}</div>
        <div class="partnership-card-tech">× {{ p.tech }}</div>
      </div>
      <span class="status-badge" :class="`status-${p.status}`">{{ p.status }}</span>
    </div>
    <div class="partnership-card-meta">
      <span class="partnership-type-badge">{{ p.type }}</span>
      <span>{{ p.region }}</span>
      <span>·</span>
      <span>{{ p.year }}</span>
    </div>
  </div>
</div>
```

---

## 6. Overlay backdrop pour bottom sheet

Ajouter dans le template un `<div class="detail-panel-overlay" :class="{ visible: !!selected }" @click="closeDetail" />` avant le `detail-panel`.

---

## 7. Accessibilité & touch

| Élément | Min touch target |
|---------|-----------------|
| `.partnership-card` | plein width, padding ≥ 14px |
| `.filter-btn` | 36px height min |
| `.close-btn` | 44×44px |
| `.detail-panel` | scroll natif sur tout le contenu |

---

## 8. Ce qui ne change PAS

- Logique de filtrage (typeFilter, regionFilter)
- Keyboard navigation (Enter/Space sur rows)
- Données et service `fetchPartnerships()`
- Couleurs status-badge
- `ASSESSMENT_BY_TYPE` map
- Tout le layout desktop (≥ 1024px)

---

## 9. Fichiers à modifier

| Fichier | Changements |
|---------|-------------|
| `src/style.css` | Media queries p2-header, filters, p2-body |
| `src/components/PartnershipTracker.vue` | Ajout `.tracker-cards-mobile` + styles scoped + overlay |

---

## 10. Critères d'acceptation

- [ ] Aucun overflow horizontal sur 375px
- [ ] Cards lisibles et tapables (OEM, Tech, Type, Region, Year, Status visibles)
- [ ] Filtres TYPE et REGION scrollables horizontalement
- [ ] Tap sur card → bottom sheet détail
- [ ] Bottom sheet ferme au clic overlay ou bouton ×
- [ ] Stats 4 chips sur 1 ligne (grille 4col compacte) ou 2×2
- [ ] Desktop (1024px+) : table + sidebar identiques à aujourd'hui
