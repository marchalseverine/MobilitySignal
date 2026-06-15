# PRD-03 — AI Brief Generator Refactor

**Tab:** AI Brief Generator (`BriefGenerator.vue`)
**Priorité:** Haute
**Effort estimé:** 1 jour

---

## Contexte

`BriefGenerator.vue` est le composant le plus complexe et le plus problématique du projet. Il a subi plusieurs refactors partiels sans nettoyage des versions précédentes. Il cumule ~400 lignes de CSS mort, 5 fonctions jamais appelées, des appels API directs dans le composant, une source de données incohérente avec `SignalFeed`, et un `v-html` avec contenu LLM non sanitisé.

Ce PRD est le plus prioritaire des trois car les problèmes affectent à la fois la maintenabilité, la sécurité, et la cohérence fonctionnelle.

---

## Objectifs

1. Supprimer le dead code (fonctions et CSS orphelins issus d'anciens refactors)
2. Corriger l'incohérence de source de données avec SignalFeed
3. Extraire les appels API vers un service dédié
4. Sécuriser le `v-html` avec DOMPurify + remplacer le parser markdown maison
5. Remplacer le `alert()` natif par une erreur inline
6. Nettoyer le `sortBy` ref inutilisable
7. Dédupliquer le calcul de date

---

## Changements techniques

### 1. Supprimer le dead code — fonctions

Les fonctions suivantes sont définies dans `<script setup>` mais **aucun bouton ni directive dans le template ne les appelle**. Elles sont des résidus d'une ancienne version de l'UI.

**À supprimer :**

```ts
// Lignes ~173-176
function selectAllFiltered() { ... }          // ← jamais appelée

// Lignes ~183-205
function toggleCategorySelection(...) { ... } // ← jamais appelée
function selectCategory(...) { ... }          // ← jamais appelée
function deselectCategory(...) { ... }        // ← jamais appelée
function isCategoryFullySelected(...) { ... } // ← jamais appelée
```

Vérifier avant suppression qu'aucun `@click` ou autre directive dans le template ne les référence (grep confirme leur absence).

---

### 2. Supprimer le dead code — CSS (~400 lignes)

Le `<style scoped>` contient les styles des deux versions précédentes de l'UI superposées. Les classes suivantes n'ont aucun élément correspondant dans le template actuel :

**Blocs CSS à supprimer entièrement :**

```css
/* Ancienne structure step */
.step-block, .step-block:last-of-type, .step-heading

/* Ancien layout filter */
.filter-row, .filter-row.search-sort

/* Anciens pills category/impact */
.category-pills, .impact-pills,
.category-pill, .category-pill:hover,
.category-pill.active, .category-pill.opp.active,
.category-pill.threat.active, .category-pill.watch.active,
.impact-pill, .impact-pill:hover, .impact-pill.active

/* Ancien layout signal list */
.signal-list, .signal-group,
.group-header, .group-header:first-child,
.group-header.opportunity, .group-header.threat, .group-header.watch,
.group-count

/* Ancienne card signal */
.signal-card, .signal-card:hover, .signal-card.selected,
.signal-card input[type='checkbox'],
.signal-card-body, .signal-card-top,
.signal-badge, .signal-badge.opportunity, .signal-badge.threat, .signal-badge.watch,
.signal-meta, .signal-card-title, .signal-card-summary,
.signal-card-tags, .signal-card-tags .tag

/* Ancienne row API */
.api-label-row, .api-hint

/* Ancien état output */
.loading-state, .loading-hint,
.output-error, .output-error .error-main, .output-error .error-detail,
.output-error .hint,
.p3-right--empty .output-body,
.output-cta-card, .output-cta-card .output-placeholder,
.output-cta-card .output-placeholder svg,
.cta-card-title, .cta-card-desc,
.gen-btn--card, .gen-btn--card:disabled

/* Ancien output header */
.output-header-actions .gen-btn

/* Anciennes actions brief */
.brief-actions, .brief-action-btn, .brief-action-btn:hover

/* Anciens summary pills */
.summary-count, .summary-pills, .summary-pill,
.summary-pill.opp, .summary-pill.threat, .summary-pill.watch

/* Anciennes category actions */
.category-actions, .select-cat-btn, .select-cat-btn:hover,
.select-cat-btn.secondary, .select-cat-btn.active,
.select-cat-btn.opp.active, .select-cat-btn.threat.active, .select-cat-btn.watch.active
```

**Résultat attendu :** ~950 lignes au lieu de 1376 (réduction de ~31%).

---

### 3. Corriger la source de données

**Problème actuel :** `BriefGenerator` importe les signaux statiquement depuis le module `signals.ts`, tandis que `SignalFeed` charge les signaux depuis l'API (live ou fallback). L'utilisateur voit des signaux live dans Signal Feed mais le Brief est généré à partir de données statiques potentiellement différentes.

```ts
// Avant (ligne 3)
import { signals, type Signal } from '../data/signals'

// Utilisation directe du tableau statique
const selected = signals.filter((s) => selectedIds.value.includes(s.id))
```

**Solution :** Charger les signaux via `fetchSignals()` au montage, comme le fait `SignalFeed`.

```ts
// Après
import { ref, onMounted } from 'vue'
import { fetchSignals } from '../services/signalService'
import type { Signal } from '../data/signals'

const allSignals = ref<Signal[]>([])
const loadingSignals = ref(true)

onMounted(async () => {
  allSignals.value = await fetchSignals()
  // Sélection initiale = tout
  selectedIds.value = allSignals.value.map((s) => s.id)
  loadingSignals.value = false
})
```

Mettre à jour toutes les références à `signals` (array statique) pour utiliser `allSignals.value`.

> Note : le watcher sur `[categoryFilter, impactFilter, searchQuery]` qui initialise `selectedIds` doit être adapté pour attendre que `allSignals` soit chargé.

---

### 4. Extraire les appels API vers `briefService.ts`

**Problème actuel :** 3 blocs `fetch()` (OpenAI, Anthropic, Gemini) dans `generateBrief()` directement dans le composant. ~60 lignes de logique réseau dans l'UI.

**Solution :** Créer `src/services/briefService.ts`

```ts
// src/services/briefService.ts
import type { AiProvider } from '../components/BriefGenerator.vue' // ou déplacer le type ici

interface BriefRequest {
  prompt: string
  provider: AiProvider
  model: string
  apiKey: string
  maxTokens?: number
}

export async function callAiProvider({ prompt, provider, model, apiKey, maxTokens = 1000 }: BriefRequest): Promise<string> {
  if (provider === 'openai') {
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        max_tokens: maxTokens,
        messages: [{ role: 'user', content: prompt }],
      }),
    })
    const data = await res.json()
    if (!res.ok || data.error) {
      throw new Error(data?.error?.message ?? `HTTP ${res.status}`)
    }
    return data?.choices?.[0]?.message?.content ?? ''
  }

  if (provider === 'anthropic') {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model,
        max_tokens: maxTokens,
        messages: [{ role: 'user', content: prompt }],
      }),
    })
    const data = await res.json()
    if (!res.ok || data.error) {
      throw new Error(data?.error?.message ?? `HTTP ${res.status}`)
    }
    const block = data?.content?.[0]
    return block?.type === 'text' ? (block.text ?? '') : ''
  }

  // gemini
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { maxOutputTokens: maxTokens },
    }),
  })
  const data = await res.json()
  if (!res.ok || data.error) {
    throw new Error(data?.error?.message ?? `HTTP ${res.status}`)
  }
  return data?.candidates?.[0]?.content?.parts?.[0]?.text ?? ''
}
```

Dans `BriefGenerator.vue`, `generateBrief()` devient :

```ts
import { callAiProvider } from '../services/briefService'

// Dans generateBrief()
const text = await callAiProvider({
  prompt,
  provider,
  model: config.model,
  apiKey: key,
})
```

---

### 5. Sécuriser `v-html` — DOMPurify + marked

**Problème actuel :**

```html
<div v-else-if="briefHtml" class="brief-rendered" v-html="briefHtml" />
```

`briefHtml` est construit depuis une réponse LLM. Le parser markdown maison (`buildBriefHtml()`) est fragile (~50 lignes de parsing ligne par ligne).

**Solution :**

```bash
npm install marked dompurify
npm install -D @types/dompurify
```

```ts
import { marked } from 'marked'
import DOMPurify from 'dompurify'

function renderMarkdownSafe(markdown: string): string {
  const raw = marked(markdown) as string
  return DOMPurify.sanitize(raw)
}
```

Supprimer `buildBriefHtml()` (~75 lignes) et le remplacer :

```ts
// Dans generateBrief(), à la place de buildBriefHtml(text, selected)
briefHtml.value = renderMarkdownSafe(text)
briefMarkdown.value = text
```

> Note : Le header custom du brief (kicker, dateline, powered-by) actuellement injecté par `buildBriefHtml()` peut être rendu séparément dans le template pour ne pas mélanger métadonnées et contenu LLM.

---

### 6. Remplacer `alert()` par erreur inline

**Problème actuel :**

```ts
// Ligne ~411
alert('Please select at least one signal')
```

**Solution :** Utiliser `errorMessage` qui existe déjà :

```ts
async function generateBrief() {
  if (selected.length === 0) {
    errorMessage.value = 'Please select at least one signal before generating.'
    return
  }
  // ...
}
```

Dans le template, l'erreur est déjà affichée via :
```html
<div v-else-if="errorMessage" class="brief-error">
  <p class="error-main">We couldn't generate the brief.</p>
  <p class="error-detail">{{ errorMessage }}</p>
  ...
</div>
```

Ou ajouter une erreur inline dans la `generate-tray` si `briefViewVisible` n'est pas encore ouvert.

---

### 7. Supprimer `sortBy` — ref inutilisable

**Problème actuel :**

```ts
const sortBy = ref<'impact' | 'recency'>('impact')
```

Utilisé dans `filteredSignals` computed mais **aucun `<select>` dans le template** ne permet à l'utilisateur de le changer. Il reste bloqué à `'impact'`.

**Option A (recommandée) :** Supprimer `sortBy` et hardcoder le tri par impact dans `filteredSignals`.

```ts
const ORDER = { HIGH: 0, MEDIUM: 1, LOW: 2 } as const
const filteredSignals = computed(() => {
  // ... filtres ...
  return [...list].sort((a, b) => ORDER[a.impact] - ORDER[b.impact])
})
```

**Option B :** Ajouter le `<select>` de tri dans le template si la fonctionnalité est souhaitée.

---

### 8. Dédupliquer le calcul de date

**Problème actuel :** La date est calculée deux fois indépendamment :
- Dans `briefDateFormatted` computed (pour la topbar)
- Dans `buildBriefHtml()` (dans le contenu brief)

Les deux pourraient diverger si la génération traverse minuit.

**Solution :** Une seule source de vérité :

```ts
const briefDate = ref<Date | null>(null)

const briefDateFormatted = computed(() =>
  briefDate.value
    ? briefDate.value.toLocaleDateString('en-GB', {
        day: '2-digit', month: 'long', year: 'numeric',
      }).toUpperCase()
    : ''
)

// Dans generateBrief(), avant showBriefView()
briefDate.value = new Date()
```

Passer la date en paramètre à la fonction de rendu plutôt que de rappeler `new Date()`.

---

## Résumé des changements

| Changement | Lignes supprimées | Lignes ajoutées |
|---|---|---|
| Dead code CSS | ~400 | 0 |
| Dead code fonctions | ~40 | 0 |
| Extraction briefService | ~60 (dans composant) | ~70 (nouveau fichier) |
| Remplacement parser markdown | ~75 | ~10 |
| Correction source données | ~5 | ~15 |
| Suppression `sortBy` | ~5 | 0 |
| Déduplication date | ~5 | ~5 |
| Remplacement `alert()` | ~4 | ~3 |
| **Total** | **~594 lignes supprimées** | **~103 ajoutées** |

**Taille du composant : 1376 → ~885 lignes (-36%)**

---

## Fichiers impactés

| Fichier | Action |
|---|---|
| `src/components/BriefGenerator.vue` | Nettoyage majeur |
| `src/services/briefService.ts` | Créer |
| `package.json` | Ajouter `marked`, `dompurify`, `@types/dompurify` |

---

## Dépendances

- PRD-01 doit être fait en premier (création de `BaseModal.vue` et `useCardTilt`)
- PRD-03 peut être fait indépendamment de PRD-02

---

## Non inclus dans ce PRD

- Modification du prompt LLM
- Ajout de nouveaux providers AI
- Streaming de la réponse (SSE)
- Export PDF
