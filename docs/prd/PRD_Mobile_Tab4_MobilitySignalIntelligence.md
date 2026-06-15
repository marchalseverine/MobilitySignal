# PRD — Mobile-First Responsive · Tab 4: Mobility Signal Intelligence (Agent)

**Version:** 1.0 · Mars 2026
**Scope:** Adaptation mobile-first du panneau Intelligence Agent (tab `agent`)
**Breakpoints cibles:** 375px (mobile S), 430px (mobile L), 768px (tablet), 1024px+ (desktop inchangé)

---

## 1. Contexte & problèmes actuels

L'Intelligence Agent (`AgentView.vue`) est le panneau le plus complexe en termes de layout. Il comprend :

1. **Header** : titre + statut agent + toggle On/Off + badge
2. **Body en 2 colonnes** : panneau gauche (config/watchlist) + panneau droit (run history/run detail)
3. **Config panel** : schedule presets, query presets, watchlist (list d'items avec inputs)
4. **History panel** : liste de runs chronologiques + bouton Run Now
5. **Run Detail** : overlay/aside avec les détails d'un run (brief, signals, status)
6. **Modals** : run brief (markdown rendu), watchlist item editor

Sur mobile, les problèmes principaux sont :
- Le layout 2 colonnes est impossible sur 375px
- La watchlist avec inputs inline (company input + add button) déborde
- Les schedule preset buttons (5 boutons) + custom cron input → déborde
- Le history panel avec des runs en colonnes → à retravailler
- Le run detail en aside → doit devenir un overlay/sheet
- Les modals larges (run-brief-modal, watchlist-modal) → à adapter

---

## 2. Objectifs

1. **Layout single-column** sur mobile avec navigation par onglets internes (Config / History)
2. **Watchlist items compact** avec bouton delete visible au tap
3. **Schedule presets scrollables** horizontalement
4. **History list** lisible en carte verticale sur mobile
5. **Run detail en bottom sheet / overlay plein écran** sur mobile
6. **Modals** pleine hauteur sur mobile
7. Maintien total du layout 2 colonnes desktop ≥ 1024px

---

## 3. Architecture du layout mobile

### 3.1 Tabs internes sur mobile (< 768px)

Le panneau Agent se divise en 2 sections (Config + History) actuellement côte à côte. Sur mobile, introduire un système de tabs internes :

```
┌────────────────────────────────┐
│ MOBILITY SIGNAL INTELLIGENCE            │  ← titre
│ [● ACTIVE]  [INACTIVE]  [⚙]   │  ← statut + toggle
├────────────────────────────────┤
│ [  CONFIG  ] [ HISTORY  ]      │  ← tabs internes mobile
├────────────────────────────────┤
│ (vue CONFIG active)            │
│                                │
│ ▸ SCHEDULE                     │
│ [Daily][2×Daily] → (scroll)
│ [Weekly][Custom]               │
│                                │
│ ▸ QUERY PRESET                 │
│ [OEM & GenAI][CarPlay...] → (scroll)
│                                │
│ ▸ WATCHLIST (3 companies)      │
│ ┌───────────────────────────┐  │
│ │ BMW        [edit] [×]     │  │
│ │ Stellantis [edit] [×]     │  │
│ │ Renault    [edit] [×]     │  │
│ └───────────────────────────┘  │
│ [+ ADD COMPANY]                │
│                                │
│ [💾 SAVE CONFIG]               │
└────────────────────────────────┘
```

```
┌────────────────────────────────┐
│ (vue HISTORY active)           │
│                                │
│ [▶ RUN NOW]  Last run: 2h ago  │
│                                │
│ ┌──────────────────────────┐   │
│ │ ● Mon 3 Mar · 07:00      │   │
│ │ 12 signals · completed   │   │
│ │ [View brief →]           │   │
│ └──────────────────────────┘   │
│ ┌──────────────────────────┐   │
│ │ ● Fri 28 Feb · 07:00     │   │
│ │ 9 signals · completed    │   │
│ │ [View brief →]           │   │
│ └──────────────────────────┘   │
└────────────────────────────────┘
```

### 3.2 Tablet (768–1023px)

- Layout 2 colonnes mais réduites (40/60 ou 50/50)
- Pas de tabs internes → les 2 colonnes restent visibles
- Config panel scrollable indépendamment

### 3.3 Desktop (≥ 1024px)

- Comportement actuel inchangé : 2 colonnes côte à côte

---

## 4. Spécifications CSS

### 4.1 Agent Header

```css
@media (max-width: 767px) {
  .agent-header {
    padding: 16px 16px 12px;
    flex-wrap: wrap;
    gap: 8px;
  }

  .agent-title {
    font-size: 22px;
    letter-spacing: 2px;
    flex: 1;
  }

  .agent-status-row {
    width: 100%;
    display: flex;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
  }

  .agent-toggle-label {
    font-size: 11px;
  }
}
```

### 4.2 Tabs internes mobile

```css
/* Tabs internes (mobile uniquement) */
.agent-mobile-tabs {
  display: none;
}

@media (max-width: 767px) {
  .agent-mobile-tabs {
    display: flex;
    border-bottom: 1px solid var(--border);
    padding: 0 16px;
  }

  .agent-mobile-tab {
    flex: 1;
    font-family: var(--font-d);
    font-size: 12px;
    font-weight: 600;
    letter-spacing: 2px;
    text-transform: uppercase;
    padding: 10px 0;
    text-align: center;
    color: var(--text2);
    background: transparent;
    border: none;
    border-bottom: 2px solid transparent;
    cursor: pointer;
    transition: all 0.18s;
  }

  .agent-mobile-tab.active {
    color: var(--cyan2);
    border-bottom-color: var(--cyan2);
  }
}
```

### 4.3 Layout body : 2 colonnes → 1 colonne

```css
/* Desktop : flex row */
.agent-body {
  display: flex;
  flex: 1;
  overflow: hidden;
}

/* Config panel (colonne gauche) */
.agent-config-panel {
  width: 380px;
  flex-shrink: 0;
  overflow-y: auto;
  border-right: 1px solid var(--border);
}

/* History panel (colonne droite) */
.agent-history-panel {
  flex: 1;
  overflow-y: auto;
}

@media (max-width: 767px) {
  .agent-body {
    flex-direction: column;
  }

  .agent-config-panel {
    width: 100%;
    border-right: none;
    border-bottom: none;
    padding: 16px;
    /* Masqué par défaut sur mobile, montré si tab Config active */
  }

  .agent-history-panel {
    width: 100%;
    padding: 16px;
    /* Masqué par défaut sur mobile, montré si tab History active */
  }

  /* JS ou v-show basé sur activeAgentTab */
  .agent-config-panel[data-tab="config"],
  .agent-history-panel[data-tab="history"] {
    display: block;
  }
}

@media (min-width: 768px) and (max-width: 1023px) {
  .agent-config-panel {
    width: 300px;
  }
}
```

### 4.4 Schedule Presets scrollables

```css
@media (max-width: 767px) {
  .schedule-presets {
    display: flex;
    flex-wrap: nowrap;
    overflow-x: auto;
    -webkit-overflow-scrolling: touch;
    scrollbar-width: none;
    gap: 6px;
    padding-bottom: 4px;
  }

  .schedule-presets::-webkit-scrollbar {
    display: none;
  }

  .preset-btn {
    flex-shrink: 0;
    font-size: 11px;
    padding: 8px 14px;
    min-height: 36px;
    white-space: nowrap;
  }

  /* Cron input sur mobile : full width */
  .cron-input-row {
    flex-direction: column;
    gap: 8px;
  }

  .cron-input {
    width: 100%;
    font-size: 16px; /* éviter zoom iOS */
  }
}
```

### 4.5 Query Presets scrollables

```css
@media (max-width: 767px) {
  .query-presets {
    display: flex;
    flex-wrap: nowrap;
    overflow-x: auto;
    -webkit-overflow-scrolling: touch;
    scrollbar-width: none;
    gap: 6px;
    padding-bottom: 4px;
  }

  .query-presets::-webkit-scrollbar {
    display: none;
  }

  .query-preset-btn {
    flex-shrink: 0;
    font-size: 11px;
    padding: 7px 12px;
    min-height: 36px;
    white-space: nowrap;
  }
}
```

### 4.6 Watchlist items

```css
@media (max-width: 767px) {
  .watchlist-items {
    gap: 6px;
  }

  .watchlist-item {
    padding: 10px 12px;
    display: flex;
    align-items: center;
    gap: 10px;
  }

  .watchlist-item-name {
    flex: 1;
    font-size: 13px;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  /* Boutons edit/delete toujours visibles (pas de hover sur mobile) */
  .watchlist-item-actions {
    opacity: 1 !important;
    display: flex;
    gap: 6px;
  }

  .watchlist-item-btn {
    width: 32px;
    height: 32px;
    font-size: 14px;
  }

  /* Add company input + button */
  .watchlist-add-row {
    display: flex;
    gap: 8px;
  }

  .watchlist-add-input {
    flex: 1;
    font-size: 16px; /* éviter zoom iOS */
    min-width: 0;
  }

  .watchlist-add-btn {
    flex-shrink: 0;
    padding: 8px 14px;
    min-height: 38px;
  }
}
```

### 4.7 History — Run cards

```css
@media (max-width: 767px) {
  .history-list {
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding: 0 0 80px; /* espace pour un éventuel bouton flottant */
  }

  .run-card {
    padding: 14px 16px;
    border-radius: 8px;
  }

  .run-card-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    flex-wrap: wrap;
    gap: 6px;
  }

  .run-card-date {
    font-family: var(--font-m);
    font-size: 10px;
    color: var(--text2);
    letter-spacing: 0.5px;
  }

  .run-card-meta {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
    margin-top: 6px;
  }

  .run-card-signals {
    font-size: 11px;
    color: var(--text2);
  }

  .run-card-actions {
    display: flex;
    gap: 6px;
    margin-top: 8px;
  }

  .btn-view-brief {
    flex: 1;
    font-size: 10px;
    padding: 8px 12px;
    min-height: 36px;
    text-align: center;
    justify-content: center;
  }
}
```

### 4.8 Run Detail → Overlay plein écran sur mobile

```css
@media (max-width: 767px) {
  /* Le run detail est un aside sur desktop */
  .run-detail-aside {
    /* Sur mobile : overlay plein écran */
    position: fixed;
    inset: 0;
    z-index: 200;
    background: var(--bg);
    overflow-y: auto;
    transform: translateX(100%);
    transition: transform 0.3s cubic-bezier(0.4, 0, 0.2, 1);
    padding: 0;
    border-left: none;
  }

  .run-detail-aside.open {
    transform: translateX(0);
  }

  .run-detail-header {
    position: sticky;
    top: 0;
    background: rgba(2, 11, 24, 0.95);
    backdrop-filter: blur(10px);
    padding: 12px 16px;
    border-bottom: 1px solid var(--border);
    display: flex;
    align-items: center;
    gap: 12px;
    z-index: 1;
  }

  .run-detail-back-btn {
    font-family: var(--font-m);
    font-size: 10px;
    letter-spacing: 1px;
    color: var(--cyan2);
    background: transparent;
    border: none;
    cursor: pointer;
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 8px 0;
    min-height: 44px;
  }

  .run-detail-content {
    padding: 16px;
  }

  .run-brief-content {
    font-size: 13px;
    line-height: 1.7;
  }
}
```

### 4.9 Run Brief Modal → Bottom sheet sur mobile

```css
@media (max-width: 767px) {
  .run-brief-modal {
    /* Si c'est une modal (BaseModal), déjà géré par BaseModal */
    /* Sinon : */
    position: fixed;
    bottom: 0;
    left: 0;
    right: 0;
    top: auto;
    max-height: 85vh;
    border-radius: 16px 16px 0 0;
    overflow-y: auto;
    padding: 20px 16px 40px;
  }

  .run-brief-modal::before {
    content: '';
    display: block;
    width: 36px;
    height: 4px;
    background: var(--border-hi);
    border-radius: 2px;
    margin: 0 auto 16px;
  }
}
```

### 4.10 BaseModal global (pour tous les onglets)

```css
/* Applicable à tous les onglets qui utilisent BaseModal */
@media (max-width: 767px) {
  /* Si BaseModal utilise une classe .base-modal */
  .base-modal {
    width: 100%;
    max-width: 100%;
    max-height: 90vh;
    border-radius: 16px 16px 0 0;
    margin: auto 0 0;
  }

  /* Ou si inline dans BaseModal.vue */
}
```

---

## 5. État Vue : tabs internes mobile

Ajouter dans `AgentView.vue` :

```ts
// Mobile tab state
const activeMobilePanel = ref<'config' | 'history'>('config')

function switchMobilePanel(panel: 'config' | 'history') {
  activeMobilePanel.value = panel
}
```

Dans le template :

```html
<!-- Tabs internes mobile -->
<div class="agent-mobile-tabs">
  <button
    class="agent-mobile-tab"
    :class="{ active: activeMobilePanel === 'config' }"
    @click="switchMobilePanel('config')"
  >
    Config
  </button>
  <button
    class="agent-mobile-tab"
    :class="{ active: activeMobilePanel === 'history' }"
    @click="switchMobilePanel('history')"
  >
    History
  </button>
</div>

<!-- Config panel -->
<div
  class="agent-config-panel"
  v-show="activeMobilePanel === 'config' || !isMobile"
>
  <!-- contenu config existant -->
</div>

<!-- History panel -->
<div
  class="agent-history-panel"
  v-show="activeMobilePanel === 'history' || !isMobile"
>
  <!-- contenu history existant -->
</div>
```

Computed `isMobile` :

```ts
const isMobile = ref(false)

onMounted(() => {
  const mq = window.matchMedia('(max-width: 767px)')
  isMobile.value = mq.matches
  const handler = (e: MediaQueryListEvent) => { isMobile.value = e.matches }
  mq.addEventListener('change', handler)
  onBeforeUnmount(() => mq.removeEventListener('change', handler))
})
```

---

## 6. Run Now Button — sticky sur mobile

Sur mobile, le bouton "Run Now" doit être bien visible. Le placer en position sticky dans le header de la liste d'historique :

```css
@media (max-width: 767px) {
  .history-header {
    position: sticky;
    top: 0;
    background: var(--bg);
    padding: 12px 0;
    z-index: 10;
    display: flex;
    justify-content: space-between;
    align-items: center;
  }

  .btn-run-now {
    font-size: 12px;
    padding: 10px 18px;
    min-height: 40px;
  }
}
```

---

## 7. Accessibilité & touch

| Élément | Min touch target |
|---------|-----------------|
| `.agent-mobile-tab` | 44px height |
| `.preset-btn` | 36px height |
| `.watchlist-item-btn` | 32×32px (acceptable dans contexte item) |
| `.btn-run-now` | 44px height |
| `.btn-view-brief` | 36px height |
| `.run-detail-back-btn` | 44px height |

---

## 8. Ce qui ne change PAS

- Logique agent (fetchAgentConfig, saveAgentConfig, triggerAgentRun, fetchHistory)
- Toasts notifications
- Modals de configuration (BaseModal)
- Rendu Markdown du brief dans le run detail
- Système de polling (fetchAgentStatus)
- SCHEDULE_PRESETS et QUERY_PRESETS (données)
- Tout le layout desktop (≥ 1024px)

---

## 9. Fichiers à modifier

| Fichier | Changements |
|---------|-------------|
| `src/views/AgentView.vue` | Tabs internes mobile, isMobile computed, styles scoped |
| `src/style.css` | Media queries globales (si classes partagées) |
| `src/components/BaseModal.vue` | Styles bottom sheet sur mobile |

---

## 10. Critères d'acceptation

- [ ] Aucun overflow horizontal sur 375px
- [ ] Tabs internes Config / History fonctionnels sur mobile
- [ ] Schedule presets scrollables horizontalement
- [ ] Query presets scrollables horizontalement
- [ ] Watchlist items avec boutons delete visibles sans hover
- [ ] Add company input utilisable sur mobile (pas de zoom iOS)
- [ ] History : cards lisibles avec date, signal count, statut
- [ ] Bouton Run Now bien visible (sticky header)
- [ ] Run detail en overlay slide-in sur mobile
- [ ] Desktop (1024px+) : layout 2 colonnes identique à aujourd'hui

---

## 11. Note sur la nav principale

Le tab "Intelligence Agent" s'appelle "Intelligence Agent" dans le code mais le nom de l'onglet nav est **"Intelligence Agent"** (`nav-tab`). Sur mobile, la nav horizontale scrollable (décrite dans PRD Tab 1) permet d'y accéder. Aucun changement de nommage nécessaire.
