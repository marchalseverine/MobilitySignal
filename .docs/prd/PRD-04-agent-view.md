# PRD-04 — Intelligence Agent Refactor

**Tab:** Intelligence Agent (`AgentView.vue`)
**Priorité:** Moyenne
**Effort estimé:** 0.75 jour

---

## Contexte

`AgentView.vue` est le composant le plus monolithique du projet : 1061 lignes dont ~430 de CSS scoped, tout en un seul fichier. Il contient plusieurs bugs silencieux (slack webhook ignoré dans le payload, type `signals` incohérent), du dead code (`saveError`, `saveSuccess`, `runPollInterval`, `.bp-section-title`), des expressions complexes directement dans le template (KPIs), et une incohérence de rendu du brief par rapport à `BriefGenerator`. Il duplique aussi le système de toast de `BriefGenerator` sans partager de composable.

---

## Audit — problèmes identifiés

### Bugs

**1. `slackWebhook` ignoré dans `buildPayload()`**

Le champ de saisie du webhook Slack est correctement bindé (`v-model="slackWebhook"`), mais dans `buildPayload()`, la valeur est ignorée et remplacée par une chaîne hardcodée :

```ts
// Ligne 180 — BUG : slackWebhook.value n'est pas utilisé
slack: { enabled: slackEnabled.value, webhookUrl: 'SLACK_WEBHOOK_URL', channel: '#mobility-signal' },
```

L'utilisateur entre une URL dans le champ, sauvegarde la config, mais le backend reçoit toujours `'SLACK_WEBHOOK_URL'`.

**Fix :**
```ts
slack: { enabled: slackEnabled.value, webhookUrl: slackWebhook.value || 'SLACK_WEBHOOK_URL', channel: '#mobility-signal' },
```

---

**2. `briefMeta.signals` — type incohérent**

```ts
// Déclaration initiale (inféré) : signals: number
const briefMeta = ref({ runId: '', date: '', signals: 0 })

// Assignation dans openBrief() : parfois une string
briefMeta.value = {
  signals: r.minSignalsTarget != null
    ? `${r.signalsSelected}/${r.minSignalsTarget}`  // ← string
    : r.signalsSelected,                             // ← number
}
```

TypeScript ne lèvera pas d'erreur à la compilation car le type de `signals` est `number`, mais à l'exécution la valeur peut être une string. Le template affiche `{{ briefMeta.signals }}` — ça "marche" mais le type est incorrect.

**Fix :** Typer `briefMeta` explicitement et normaliser `signals` en string :

```ts
const briefMeta = ref<{ runId: string; date: string; signals: string }>({
  runId: '',
  date: '',
  signals: '',
})

// Dans openBrief()
briefMeta.value = {
  runId: r.runId,
  date: r.startTime ? new Date(r.startTime).toLocaleString() : '',
  signals: r.minSignalsTarget != null
    ? `${r.signalsSelected}/${r.minSignalsTarget}`
    : `${r.signalsSelected}`,
}
```

---

### Dead code

**3. `saveError` et `saveSuccess` — refs jamais affichées**

```ts
const saveError = ref('')   // défini ligne 51
const saveSuccess = ref('')  // défini ligne 52
```

Ces deux refs sont mutées dans `saveConfig()` mais aucun élément du template n'est conditionnel sur elles. Le système de `toast` les a remplacées sans qu'on les supprime.

**À supprimer :** `saveError`, `saveSuccess`, et leurs assignations dans `saveConfig()`.

---

**4. `runPollInterval` — jamais assigné**

```ts
let runPollInterval: ReturnType<typeof setInterval> | null = null
```

Déclaré ligne 91, nettoyé dans `onBeforeUnmount()`, mais **jamais assigné**. `runNow()` utilise `setTimeout` récursif (pattern polling), pas `setInterval`. La variable est toujours `null`.

**À supprimer :** la déclaration et le `clearInterval(runPollInterval)` dans `onBeforeUnmount`.

---

**5. `.bp-section-title` et `.bp-section-title:first-child` — CSS mort**

```css
/* Lignes 1031-1035 */
.bp-section-title { ... }
.bp-section-title:first-child { ... }
```

Aucun élément avec cette classe dans le template. Le brief est affiché comme `<pre>` brut. Ces styles sont un résidu d'une ancienne version avec sections structurées.

**À supprimer.**

---

**6. `classificationsList` — `computed` inutile**

```ts
// Ligne 93 — computed sur un tableau statique
const classificationsList = computed(() => [
  { key: 'OPP', label: 'OPP' },
  { key: 'RISK', label: 'RISK' },
  { key: 'WATCH', label: 'WATCH' },
])
```

Ce tableau ne dépend d'aucun état réactif. Un `computed` est inutile ici et crée une dépendance de tracking inutile.

**Fix :**
```ts
const CLASSIFICATIONS = [
  { key: 'OPP',   label: 'OPP' },
  { key: 'RISK',  label: 'RISK' },
  { key: 'WATCH', label: 'WATCH' },
] as const
```

---

### Logique dans le template

**7. Expressions complexes inline dans les KPIs**

Les 3 cartes KPI de droite contiennent des calculs inline :

```html
<!-- Taux de succès -->
{{ historyRuns.length
  ? Math.round((historyRuns.filter((r) => r.status === 'SUCCESS').length / historyRuns.length) * 100)
  : 0 }}%

<!-- Moyenne signaux -->
{{ historyRuns.length
  ? (historyRuns.reduce((a, r) => a + r.signalsSelected, 0) / historyRuns.length).toFixed(1)
  : '—' }}

<!-- Durée moyenne -->
{{ historyRuns.length
  ? formatDuration(Math.round(historyRuns.reduce((a, r) => a + r.durationMs, 0) / historyRuns.length))
  : '—' }}
```

Ces calculs s'exécutent à chaque re-render du composant. Doivent être des `computed`.

**Fix :**

```ts
const kpiSuccessRate = computed(() => {
  if (!historyRuns.value.length) return '0'
  const successCount = historyRuns.value.filter((r) => r.status === 'SUCCESS').length
  return Math.round((successCount / historyRuns.value.length) * 100).toString()
})

const kpiAvgSignals = computed(() => {
  if (!historyRuns.value.length) return '—'
  const total = historyRuns.value.reduce((a, r) => a + r.signalsSelected, 0)
  return (total / historyRuns.value.length).toFixed(1)
})

const kpiAvgDuration = computed(() => {
  if (!historyRuns.value.length) return '—'
  const total = historyRuns.value.reduce((a, r) => a + r.durationMs, 0)
  return formatDuration(Math.round(total / historyRuns.value.length))
})
```

```html
<!-- Template simplifié -->
<div class="kpi-val cyan">{{ kpiSuccessRate }}%</div>
<div class="kpi-val">{{ kpiAvgSignals }}</div>
<div class="kpi-val">{{ kpiAvgDuration }}</div>
```

---

**8. `navigator.clipboard` inline dans le template**

```html
<!-- Ligne 620 — logique dans le template, sans feedback -->
<button type="button" class="btn-sm" @click="navigator.clipboard?.writeText(briefContent)">⎘ COPY</button>
```

Problèmes :
- Logique dans le template
- Aucun feedback (pas de toast)
- `navigator.clipboard` peut être `undefined` en HTTP ou certains navigateurs

**Fix :** Extraire en méthode, réutiliser le système de `toast` existant :

```ts
async function copyBriefContent() {
  if (!briefContent.value) return
  try {
    await navigator.clipboard.writeText(briefContent.value)
    showToast('success', 'Brief copied to clipboard')
  } catch {
    showToast('error', 'Could not copy to clipboard')
  }
}
```

---

### Incohérences cross-composants

**9. Brief affiché en `<pre>` brut — incohérence avec BriefGenerator**

Dans `AgentView`, le brief de l'historique est affiché comme du texte brut :
```html
<pre class="bp-markdown">{{ briefContent }}</pre>
```

Dans `BriefGenerator`, le même type de contenu markdown est rendu via `marked` + `DOMPurify` en HTML structuré.

Le brief généré par l'agent est du même format markdown (même prompt, même structure). L'afficher en `<pre>` brut est fonctionnel mais incohérent visuellement.

**Fix :** Appliquer `renderMarkdownSafe()` comme dans `BriefGenerator` :

```ts
// Importer ou extraire dans un helper partagé
import { renderMarkdownSafe } from '../utils/markdown'
```

```html
<div class="bp-body">
  <div class="bp-rendered" v-html="renderMarkdownSafe(briefContent)" />
</div>
```

> Note : `renderMarkdownSafe()` (DOMPurify + marked) doit être extrait dans `src/utils/markdown.ts` pour être partagé entre `BriefGenerator` et `AgentView`.

---

**10. Système de toast dupliqué — pas de composable partagé**

`AgentView` a son propre système de toast (`toast` ref, `showToast()`, `toastTimer`, animation `toast-fade`) avec ~80 lignes de CSS.

`BriefGenerator` a un système différent (`copyToast` ref booléen, `copyToastTimer`, animation `toast`) avec ~30 lignes de CSS.

Ce sont deux implémentations du même pattern. Le système d'`AgentView` est plus complet (support success/error).

**Fix :** Extraire un composable `src/composables/useToast.ts` :

```ts
// src/composables/useToast.ts
import { ref } from 'vue'

type ToastKind = 'success' | 'error'

export function useToast(defaultDuration = 2600) {
  const toast = ref<{ kind: ToastKind; message: string } | null>(null)
  let timer: ReturnType<typeof setTimeout> | null = null

  function show(kind: ToastKind, message: string, ms = defaultDuration) {
    toast.value = { kind, message }
    if (timer) clearTimeout(timer)
    timer = setTimeout(() => {
      toast.value = null
      timer = null
    }, ms)
  }

  function clear() {
    if (timer) clearTimeout(timer)
    toast.value = null
  }

  return { toast, show, clear }
}
```

Utilisation dans `AgentView` et `BriefGenerator` :

```ts
// AgentView.vue
const { toast, show: showToast, clear: clearToast } = useToast()
onBeforeUnmount(() => { clearToast() })

// BriefGenerator.vue — remplace copyToast + copyToastTimer
const { toast: copyToast, show: showCopyToast } = useToast(2000)
```

Et extraire le template toast + son CSS dans un composant `AppToast.vue`.

---

**11. `loadConfig/loadStatus/loadHistory` — `.then()` au lieu de `async/await`**

```ts
// Style .then() — incohérent avec saveConfig() et runNow() qui utilisent async/await
function loadConfig() {
  fetchAgentConfig().then((r) => { ... }).catch(() => {})
}
function loadStatus() {
  fetchAgentStatus().then((s) => { ... }).catch(() => {})
}
function loadHistory() {
  fetchHistory(30).then((r) => { ... }).catch(() => {})
}
```

**Fix :** Uniformiser en `async/await` :

```ts
async function loadConfig() {
  try {
    const r = await fetchAgentConfig()
    watchlist.value = r.watchlist
    if (r.watchlist) { /* ... */ }
  } catch { /* silencieux */ }
}

async function loadStatus() {
  try {
    const s = await fetchAgentStatus()
    agentActive.value = s.active
    /* ... */
  } catch { /* silencieux */ }
}

async function loadHistory() {
  try {
    historyRuns.value = await fetchHistory(30)
  } catch { /* silencieux */ }
}
```

---

**12. Langue — textes français isolés**

```ts
// Ligne 196
saveSuccess.value = 'Config enregistrée'         // FR
showToast('success', 'Config enregistrée')        // FR
showToast('error', `Échec de l'enregistrement...`) // FR

// Template ligne 394 (aria-label et placeholder)
aria-label="Requête prédéfinie"
<option value="">Ajouter une requête prédéfinie…</option>
```

**Fix :**
```ts
showToast('success', 'Config saved')
showToast('error', `Save failed · ${saveError}`)
```
```html
aria-label="Preset query"
<option value="">Add a preset query…</option>
```

---

**13. `.run-progress` — visibilité CSS au lieu de `v-show`**

```html
<div v-if="running" class="run-progress visible">
```

```css
.run-progress { display: none; }
.run-progress.visible { display: block; }
```

Le composant utilise `v-if="running"` (donc l'élément est retiré du DOM si non-running) mais définit quand même `.run-progress { display: none }` et `.run-progress.visible { display: block }`. Si `v-if` est là, le CSS `display: none` est superflu — l'élément n'est pas dans le DOM.

**Fix :** Choisir l'un ou l'autre. Avec `v-if`, supprimer les règles CSS `.run-progress` et `.run-progress.visible`.

---

## Résumé des changements

| Catégorie | Problème | Type |
|---|---|---|
| 🔴 Bug | `slackWebhook` ignoré dans `buildPayload()` | Bug fonctionnel |
| 🔴 Bug | `briefMeta.signals` type incohérent | Bug TypeScript |
| 🟠 Dead code | `saveError`, `saveSuccess` non affichés | Dead refs |
| 🟠 Dead code | `runPollInterval` jamais assigné | Dead variable |
| 🟠 Dead code | `.bp-section-title` CSS orphelin | Dead CSS |
| 🟠 Dead code | `classificationsList` computed inutile | Perf mineure |
| 🟡 DRY | `useToast` composable partagé | Cross-composant |
| 🟡 DRY | `renderMarkdownSafe` utilitaire partagé | Cross-composant |
| 🟡 Qualité | KPI calculés en computed | Lisibilité/perf |
| 🟡 Qualité | `navigator.clipboard` inline → méthode | Bonnes pratiques |
| 🟡 Qualité | `.then()` → `async/await` | Cohérence |
| 🟡 Qualité | Textes français → anglais | Cohérence |
| 🟡 Qualité | CSS `display: none` redondant avec `v-if` | Nettoyage |

---

## Fichiers impactés

| Fichier | Action |
|---|---|
| `src/views/AgentView.vue` | Corrections bugs, nettoyage dead code, refactor |
| `src/composables/useToast.ts` | Créer (partagé avec BriefGenerator) |
| `src/utils/markdown.ts` | Créer (partagé avec BriefGenerator) |
| `src/components/AppToast.vue` | Créer (template toast partagé) |
| `src/components/BriefGenerator.vue` | Adapter pour utiliser useToast + markdown utils |

---

## Dépendances

- PRD-03 doit être finalisé avant (DOMPurify + marked déjà installés)
- Les utilitaires `renderMarkdownSafe` et `useToast` peuvent être extraits simultanément avec les corrections de ce PRD

---

## Non inclus dans ce PRD

- Ajout d'un loading state pour l'historique
- Pagination de l'historique (actuellement limité à 30 runs hardcodé)
- Support webhook dans les channels dots (seuls email et slack sont affichés)
- Refactor responsive (le layout collapse mal sur tablette)
