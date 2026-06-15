# PRD-02 — Partnership Tracker Refactor

**Tab:** Partnership Tracker (`PartnershipTracker.vue`)
**Priorité:** Moyenne-Haute
**Effort estimé:** 0.5 jour

---

## Contexte

`PartnershipTracker.vue` a une logique de filtrage fragile (type et région mélangés dans un même `ref`), une clé de sélection qui ne garantit pas l'unicité, et du CSS modal dupliqué avec `SignalFeed.vue`. La `getAssessment()` contient de la logique métier hardcodée qui devrait être dans la couche données.

---

## Objectifs

1. Séparer les filtres type et région en deux états distincts
2. Corriger la clé de sélection composite (oem + tech + year)
3. Extraire `getAssessment()` vers la couche données
4. Utiliser `BaseModal.vue` (créé dans PRD-01) pour éliminer le CSS dupliqué
5. Simplifier les trois blocs `<tbody>` en un seul

---

## Changements techniques

### 1. Séparer les filtres type et région

**Problème actuel :**

```ts
type FilterValue = 'ALL' | PartnershipType | Exclude<PartnershipRegion, 'Global'>
const partnerFilter = ref<FilterValue>('ALL')
```

La logique de `filteredPartnerships` doit tester les noms de région en dur pour savoir si le filtre est une région ou un type :

```ts
if (filter === 'Europe' || filter === 'North America' || filter === 'Asia') {
  // ...
}
```

Si un `PartnershipType` s'appelait "Europe", ce code serait silencieusement cassé.

**Solution :** Deux refs indépendantes avec leurs types propres

```ts
type TypeFilter = 'ALL' | PartnershipType
type RegionFilter = 'ALL' | Exclude<PartnershipRegion, 'Global'>

const typeFilter = ref<TypeFilter>('ALL')
const regionFilter = ref<RegionFilter>('ALL')

const TYPE_FILTERS: { value: TypeFilter; label: string }[] = [
  { value: 'ALL',          label: 'All types' },
  { value: 'Voice AI',     label: 'Voice AI' },
  { value: 'AI Platform',  label: 'AI Platform' },
  { value: 'ADAS',         label: 'ADAS' },
  { value: 'AI Chip',      label: 'AI Chip' },
]

const REGION_FILTERS: { value: RegionFilter; label: string }[] = [
  { value: 'ALL',           label: 'All regions' },
  { value: 'Europe',        label: 'Europe' },
  { value: 'North America', label: 'North America' },
  { value: 'Asia',          label: 'Asia' },
]

// filteredPartnerships simplifié et sans condition fragile
const filteredPartnerships = computed<Partnership[]>(() => {
  return allPartnerships.value.filter((p) => {
    const matchType = typeFilter.value === 'ALL' || p.type === typeFilter.value
    const matchRegion =
      regionFilter.value === 'ALL' ||
      p.region === regionFilter.value ||
      p.region === 'Global'
    return matchType && matchRegion
  })
})
```

**Template :**

```html
<!-- Type filters -->
<div class="filter-group">
  <span class="filter-group-label">TYPE</span>
  <button
    v-for="f in TYPE_FILTERS"
    :key="f.value"
    type="button"
    class="filter-btn"
    :class="{ active: typeFilter === f.value }"
    @click="typeFilter = f.value; closeDetail()"
  >
    {{ f.label }}
  </button>
</div>

<!-- Region filters -->
<div class="filter-group">
  <span class="filter-group-label">REGION</span>
  <button
    v-for="f in REGION_FILTERS"
    :key="f.value"
    type="button"
    class="filter-btn"
    :class="{ active: regionFilter === f.value }"
    @click="regionFilter = f.value; closeDetail()"
  >
    {{ f.label }}
  </button>
</div>
```

> Note UX : séparer Type et Région visuellement permet aussi de **combiner les deux filtres** (ex. ADAS en Europe), ce qui est actuellement impossible.

---

### 2. Corriger la clé de sélection

**Problème actuel :**

```ts
function isSelected(p: Partnership) {
  return selected.value?.oem === p.oem && selected.value?.tech === p.tech
}
```

Si deux partenariats ont le même OEM + même tech partner (ex. BMW × Google en 2021 et BMW × Google en 2024), les deux seraient marqués comme sélectionnés.

**Solution :** Inclure `year` dans la comparaison, cohérent avec la clé de la `<tr>` :

```ts
function isSelected(p: Partnership) {
  const s = selected.value
  return s?.oem === p.oem && s?.tech === p.tech && s?.year === p.year
}
```

---

### 3. Extraire `getAssessment()` vers les données

**Problème actuel :** Logique métier (textes d'évaluation) hardcodée dans le composant UI.

**Solution :** Ajouter une map dans `src/data/partnerships.ts`

```ts
// src/data/partnerships.ts
export const ASSESSMENT_BY_TYPE: Record<PartnershipType, string> = {
  'Voice AI':
    'Direct impact on in-car infotainment and driver assistance experiences. Signals strategic focus on conversational interfaces and branded voice assistants.',
  'AI Platform':
    'Key signal for data intelligence and analytics. Indicates the OEM is building a long-term foundation for AI-powered decision support across its value chain.',
  'ADAS':
    'Autonomous maturity indicator. Relevant for active safety, highway automation, and competitive positioning in assisted driving.',
  'AI Chip':
    'Strategic control over embedded compute capacity and on-device intelligence. Important for long-term differentiation and software-defined vehicle roadmaps.',
}
```

Dans le composant :

```ts
// Supprimer getAssessment() et importer la map
import { ASSESSMENT_BY_TYPE } from '../data/partnerships'

// Dans le template
{{ ASSESSMENT_BY_TYPE[selected.type] }}
```

---

### 4. Utiliser `BaseModal.vue`

**Problème actuel :** ~180 lignes de CSS modal dupliquées entre `SignalFeed.vue` et `PartnershipTracker.vue`.

**Solution :** Remplacer le modal info par le composant partagé (créé dans PRD-01) :

```html
<!-- Avant : modal custom avec ~180 lignes de CSS scoped -->
<div v-if="showInfoModal" class="info-modal-bg" @click.self="showInfoModal = false">
  <div class="info-modal">...</div>
</div>

<!-- Après -->
<BaseModal
  v-if="showInfoModal"
  title="Where does this data come from?"
  @close="showInfoModal = false"
>
  <p>The Partnership Tracker shows...</p>
  <!-- contenu info -->
</BaseModal>
```

Supprimer les ~180 lignes de CSS modal du `<style scoped>`.

---

### 5. Simplifier les `<tbody>` multiples

**Problème actuel :** Trois blocs `<tbody>` séparés pour loading / empty / data.

```html
<tbody v-if="!loading && filteredPartnerships.length > 0"> ... </tbody>
<tbody v-else-if="!loading && filteredPartnerships.length === 0"> ... </tbody>
<tbody v-else> ... </tbody>
```

**Solution :** Un seul `<tbody>` avec conditions sur les `<tr>` :

```html
<tbody>
  <tr v-if="loading">
    <td colspan="6" class="td-empty">Loading partnerships…</td>
  </tr>
  <tr v-else-if="filteredPartnerships.length === 0">
    <td colspan="6" class="td-empty">No partnerships match this filter.</td>
  </tr>
  <template v-else>
    <tr
      v-for="p in filteredPartnerships"
      :key="`${p.oem}-${p.tech}-${p.year}`"
      :class="{ selected: isSelected(p) }"
      tabindex="0"
      role="button"
      @click="selectPartnership(p)"
      @keydown="handleRowKeydown($event, p)"
    >
      <!-- cells -->
    </tr>
  </template>
</tbody>
```

---

## Fichiers impactés

| Fichier | Action |
|---|---|
| `src/components/PartnershipTracker.vue` | Refactor filtres, clé, tbody, modal |
| `src/data/partnerships.ts` | Ajouter `ASSESSMENT_BY_TYPE` |
| `src/components/BaseModal.vue` | Utiliser (créé dans PRD-01) |

---

## Bénéfices

| Métrique | Avant | Après |
|---|---|---|
| CSS modal scoped | ~180 lignes | ~0 (délégué à BaseModal) |
| Risque de bug filtre | Élevé (string matching fragile) | Nul (types séparés) |
| Logique métier dans UI | Oui | Non |
| Combinaison type + région | Impossible | Possible |

---

## Non inclus dans ce PRD

- Modification de l'API backend ou du format de données
- Ajout de nouvelles colonnes ou filtres
- Pagination
