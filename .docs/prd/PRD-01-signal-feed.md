# PRD-01 — Signal Feed Refactor

**Tab:** Signal Feed (`SignalFeed.vue`)
**Priorité:** Moyenne
**Effort estimé:** 0.5 jour

---

## Contexte

Le composant `SignalFeed.vue` est fonctionnel et sa logique métier est saine. Les problèmes identifiés sont principalement de la répétition de code (DRY), un type de filtre ambigu, et du CSS dupliqué avec `PartnershipTracker.vue`. Ce PRD couvre les optimisations à apporter sans toucher au comportement visible.

---

## Objectifs

1. Éliminer la répétition dans le template (boutons de filtre écrits à la main)
2. Clarifier le type `FilterValue` qui mélange deux concepts distincts
3. Extraire le CSS modal partagé vers un composant réutilisable
4. Extraire la logique 3D tilt dans un composable
5. Corriger l'incohérence de langue (texte français isolé)

---

## Changements techniques

### 1. Boutons de filtre — driven by arrays

**Problème actuel :** 8 boutons `<button>` écrits à la main dans le template, avec les mêmes props répétées.

**Solution :**

```ts
// Déclarer en haut du <script setup>
const CLASSIFICATION_FILTERS: { value: FilterValue; label: string; class?: string }[] = [
  { value: 'ALL',          label: 'All' },
  { value: 'OPPORTUNITY',  label: 'Opportunity', class: 'f-opp' },
  { value: 'THREAT',       label: 'Threat',      class: 'f-thr' },
  { value: 'WATCH',        label: 'Watch',       class: 'f-wat' },
]

const TAG_FILTERS: { value: FilterValue; label: string }[] = [
  { value: 'OEM',        label: 'OEM' },
  { value: 'GenAI',      label: 'GenAI' },
  { value: 'EV',         label: 'EV' },
  { value: 'Dealership', label: 'Dealership' },
]
```

```html
<!-- Template -->
<button
  v-for="f in CLASSIFICATION_FILTERS"
  :key="f.value"
  type="button"
  class="filter-btn"
  :class="[f.class, { active: currentFilter === f.value }]"
  @click="setFilter(f.value)"
>
  {{ f.label }}
</button>

<div class="filter-separator" />

<button
  v-for="f in TAG_FILTERS"
  :key="f.value"
  type="button"
  class="filter-btn"
  :class="{ active: currentFilter === f.value }"
  @click="setFilter(f.value)"
>
  {{ f.label }}
</button>
```

---

### 2. Type `FilterValue` — séparer classifications et tags

**Problème actuel :** Un seul type `FilterValue = 'ALL' | SignalClassification | 'OEM' | 'GenAI' | 'EV' | 'Dealership'` mélange deux concepts. La logique de filtre doit tester explicitement les valeurs pour savoir si c'est une classification ou un tag.

**Solution :**

```ts
type ClassificationFilter = 'ALL' | SignalClassification
type TagFilter = 'OEM' | 'GenAI' | 'EV' | 'Dealership'
type FilterValue = ClassificationFilter | TagFilter

// La logique de filteredSignals reste identique, le type est juste plus explicite
// Optionnel : deux refs séparées si on veut combiner les filtres à terme
```

---

### 3. `cardClass()` — remplacer par une map

**Problème actuel :** Fonction `if/else` pour mapper une classification vers une classe CSS.

**Solution :**

```ts
// Supprimer la fonction et utiliser une const map
const CARD_CLASS: Record<SignalClassification, string> = {
  OPPORTUNITY: 'opp',
  THREAT: 'threat',
  WATCH: 'watch',
}

// Dans le template
:class="CARD_CLASS[s.classification]"
```

---

### 4. Composable `useCardTilt`

**Problème actuel :** `onCardMouseMove` et `onCardMouseLeave` sont inline dans le composant. Cette logique de tilt 3D pourrait être réutilisée sur d'autres cards (BriefGenerator a aussi des cards).

**Solution :** Créer `src/composables/useCardTilt.ts`

```ts
// src/composables/useCardTilt.ts
export function useCardTilt() {
  function onMouseMove(e: MouseEvent) {
    const el = e.currentTarget as HTMLElement
    const rect = el.getBoundingClientRect()
    const x = (e.clientX - rect.left) / rect.width - 0.5
    const y = (e.clientY - rect.top) / rect.height - 0.5
    el.style.transform = `perspective(600px) rotateY(${x * 10}deg) rotateX(${-y * 10}deg) translateZ(4px)`
  }

  function onMouseLeave(e: MouseEvent) {
    (e.currentTarget as HTMLElement).style.transform = ''
  }

  return { onMouseMove, onMouseLeave }
}
```

```ts
// Dans SignalFeed.vue
import { useCardTilt } from '../composables/useCardTilt'
const { onMouseMove: onCardMouseMove, onMouseLeave: onCardMouseLeave } = useCardTilt()
```

---

### 5. Composant `BaseModal.vue` — CSS partagé

**Problème actuel :** `SignalFeed.vue` et `PartnershipTracker.vue` définissent chacun ~150-180 lignes de CSS quasi-identiques pour leurs modals info (`.info-modal-bg`, `.info-modal`, `.info-modal-header`, `.info-modal-close`, `.info-modal-body`, etc.).

**Solution :** Créer `src/components/BaseModal.vue`

```vue
<!-- src/components/BaseModal.vue -->
<script setup lang="ts">
defineProps<{ title: string }>()
const emit = defineEmits<{ close: [] }>()
</script>

<template>
  <div class="modal-bg" @click.self="emit('close')">
    <div class="modal-panel">
      <header class="modal-header">
        <h2 class="modal-title">{{ title }}</h2>
        <button
          type="button"
          class="modal-close"
          aria-label="Close"
          @click="emit('close')"
        >×</button>
      </header>
      <div class="modal-body">
        <slot />
      </div>
    </div>
  </div>
</template>
```

Utilisé dans SignalFeed :
```html
<BaseModal
  v-if="showInfoModal"
  title="Where does this data come from?"
  @close="showInfoModal = false"
>
  <!-- contenu info -->
</BaseModal>
```

---

### 6. Texte français → anglais

**Fichier :** `SignalFeed.vue` ligne ~258

```html
<!-- Avant -->
Lire l'article →

<!-- Après -->
Read article →
```

---

## Fichiers impactés

| Fichier | Action |
|---|---|
| `src/components/SignalFeed.vue` | Refactor filtres, cardClass, langue |
| `src/composables/useCardTilt.ts` | Créer |
| `src/components/BaseModal.vue` | Créer |

---

## Non inclus dans ce PRD

- Changement de comportement visible
- Modification de la logique de fetch ou de l'état
- Ajout de nouvelles fonctionnalités
