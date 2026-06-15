## PRD‑07 — Mobility Signal Intelligence: Partnership Enrichment Agent

> Version 1.0 · Author: root_ · March 7, 2026
> Scope: Agent autonome d'enrichissement du Partnership Tracker (Panel 2)
> Depends on: PRD‑02, PRD‑05, PRD‑06
> Note: Implémentation Claude API — migration depuis OpenAI documentée en §10

---

### Table of Contents

1. [Contexte & problème](#1-contexte--problème)
2. [Ce que l'agent fait](#2-ce-que-lagent-fait)
3. [Architecture](#3-architecture)
4. [Pipeline détaillé](#4-pipeline-détaillé)
5. [Prompt d'extraction — Claude](#5-prompt-dextraction--claude)
6. [Schéma Partnership — contraintes strictes](#6-schéma-partnership--contraintes-strictes)
7. [Stratégie de déduplication](#7-stratégie-de-déduplication)
8. [Scheduler & déclenchement](#8-scheduler--déclenchement)
9. [Interface de configuration](#9-interface-de-configuration)
10. [Migration OpenAI → Claude](#10-migration-openai--claude)
11. [Configuration & variables d'environnement](#11-configuration--variables-denvironnement)
12. [Gestion des erreurs](#12-gestion-des-erreurs)
13. [Backlog JIRA](#13-backlog-jira)
14. [Hors scope](#14-hors-scope)

---

### 1. Contexte & problème

#### 1.1 État actuel du Panel 2

Le Partnership Tracker (PRD‑02) affiche 34 partenariats OEM × AI. Jusqu'à présent, ces données sont un **JSON statique** — construit manuellement, non mis à jour automatiquement.

Deux conséquences directes :
- Les partenariats 2025-2026 ne sont pas couverts (CES 2026, Stellantis×Mistral Oct 2025, Toyota×Waymo Avr 2025, etc.)
- Maintenir le fichier manuellement n'est pas viable dès que le produit devient un outil de travail quotidien

#### 1.2 Pourquoi pas une API ?

Il n'existe aucune API publique ou commerciale qui agrège les partenariats OEM × AI de façon structurée et exhaustive. Crunchbase et PitchBook contiennent des données partielles, mais :
- Coût enterprise ($4,000–$20,000/an)
- Non spécialisés automotive × AI
- Pas de champ "type de partenariat" (Voice AI, ADAS, GenAI…)

#### 1.3 La solution : Claude comme extracteur de données

Les annonces de partenariats sont publiées dans des articles de presse. Claude peut lire ces articles et en extraire les champs structurés définis par le schéma Partnership (PRD‑02).

Pipeline cible :
```
NewsData.io — queries ciblées "OEM AI partnership"
      ↓
Articles bruts (titre + description + contenu)
      ↓
Claude — extraction structurée en JSON
      ↓
Validation contre schéma + contraintes
      ↓
Déduplication contre partnerships.json existant
      ↓
Nouveaux partnerships ajoutés automatiquement
```

---

### 2. Ce que l'agent fait

En une phrase : **chaque semaine, l'agent recherche des annonces de nouveaux partenariats OEM × AI dans la presse, extrait les données structurées avec Claude, valide les champs, déduplique contre la base existante, et enrichit automatiquement le Panel 2.**

#### 2.1 Exemple de run hebdomadaire

```
Lundi 07:30 — Cron déclenche le run d'enrichissement partnerships
07:30:01 — 8 queries NewsData.io sur les annonces de partenariats
07:30:10 — 34 articles récupérés → 28 uniques après dédup URL
07:30:11 — Filtre articles : publiés dans les 7 derniers jours
07:30:11 — 12 articles candidats passent le filtre date
07:30:12 — Appels Claude en parallèle sur chaque article (batch de 4)
07:30:18 — 12 résultats d'extraction
07:30:18 — Validation schéma : 9 valides, 3 rejetés (champs manquants)
07:30:18 — Déduplication : 7 nouveaux, 2 déjà connus
07:30:19 — 7 nouveaux partenariats ajoutés à partnerships.json
07:30:19 — Run loggué : 7 ajouts, 2 dupes, 3 rejets
07:30:19 — Dashboard Panel 2 rechargera les données au prochain fetch
```

#### 2.2 Ce qui reste manuel

Certains partenariats ne feront jamais l'objet d'un article de presse explicite :
- Renouvellements tacites
- Accords sous NDA publiés partiellement
- Rumeurs ou mentions indirectes

Pour ces cas, l'interface admin du Panel 2 (Google Sheets CMS, PRD‑05) reste le canal manuel. L'agent complète, il ne remplace pas.

---

### 3. Architecture

#### 3.1 Vue d'ensemble

```
┌──────────────────────────────────────────────────────────┐
│           PARTNERSHIP ENRICHMENT AGENT                    │
│         backend/agent/enrichmentRunner.js                 │
│                                                           │
│  1. Fetch articles NewsData.io (8 queries ciblées)        │
│  2. Filtre par date (7 derniers jours)                    │
│  3. Extract structured data — Claude API (batch)          │
│  4. Validate schema                                       │
│  5. Deduplicate vs partnerships.json                      │
│  6. Append new partnerships                               │
│  7. Log run                                               │
└──────────────────────────────────────────────────────────┘
```

#### 3.2 Nouveaux fichiers dans le backend

```
backend/
├── agent/
│   ├── enrichmentRunner.js     ← pipeline principal
│   ├── enrichmentExtractor.js  ← appel Claude + parsing
│   └── enrichmentDedup.js      ← déduplication
├── data/
│   └── partnerships.json       ← source de vérité enrichie automatiquement
└── routes/
    └── enrichment.js           ← GET /api/enrichment/status + POST /api/enrichment/run
```

#### 3.3 Intégration avec PRD‑05 et PRD‑06

- Réutilise `fetchFromNewsdata()` de PRD‑05 (même client, queries différentes)
- Réutilise `logRun()` de PRD‑06 avec un type de run distinct : `ENRICHMENT`
- Scheduler de PRD‑06 ajoute un job hebdomadaire pour ce runner
- Pas de nouveau service Node.js — tout dans le même backend

---

### 4. Pipeline détaillé

```js
// backend/agent/enrichmentRunner.js

export async function runEnrichmentAgent() {
  const runId = generateRunId('enrich');
  await logRun(runId, { type: 'ENRICHMENT', status: 'RUNNING' });

  // ÉTAPE 1 — Fetch articles sur les partenariats
  const queries = [
    'automotive OEM AI partnership announcement 2026',
    'automaker artificial intelligence deal agreement',
    'car manufacturer generative AI collaboration',
    'OEM voice assistant AI integration',
    'autonomous driving partnership automaker',
    'automotive ADAS AI chip agreement',
    'electric vehicle AI platform partnership',
    'carmaker LLM in-vehicle integration',
  ];

  const articles = await fetchArticlesMultiQuery(queries, { daysBack: 7 });
  // → réutilise fetchFromNewsdata() de PRD-05

  // ÉTAPE 2 — Filtre : articles publiés dans les 7 derniers jours seulement
  const cutoff = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const recent = articles.filter(a => new Date(a.pubDate) > cutoff);

  if (recent.length === 0) {
    await logRun(runId, { status: 'SKIPPED', reason: 'No recent articles found' });
    return;
  }

  // ÉTAPE 3 — Extraction Claude en batch (4 articles en parallèle)
  const existing = loadPartnerships(); // partnerships.json actuel
  const results = await extractInBatches(recent, 4);

  // ÉTAPE 4 — Validation schéma
  const valid = results.filter(r => validatePartnership(r));
  const rejected = results.length - valid.length;

  // ÉTAPE 5 — Déduplication
  const { newOnes, duplicates } = deduplicate(valid, existing);

  // ÉTAPE 6 — Sauvegarde
  if (newOnes.length > 0) {
    const updated = [...existing, ...newOnes];
    savePartnerships(updated);
  }

  // ÉTAPE 7 — Log
  await logRun(runId, {
    type: 'ENRICHMENT',
    status: 'SUCCESS',
    articlesFound: articles.length,
    articlesRecent: recent.length,
    extracted: results.length,
    valid: valid.length,
    rejected,
    duplicates: duplicates.length,
    added: newOnes.length,
  });

  return { added: newOnes.length, duplicates: duplicates.length, rejected };
}
```

---

### 5. Prompt d'extraction — Claude

#### 5.1 Principe

Chaque article est envoyé à Claude avec un prompt d'extraction structurée. Claude retourne un objet JSON ou `null` si l'article ne contient pas de partenariat clairement annoncé.

#### 5.2 Le prompt

```js
// backend/agent/enrichmentExtractor.js

export function buildExtractionPrompt(article) {
  return `
You are a data extraction engine for an automotive market intelligence system.

Your task: extract ONE structured partnership record from this article, if and only if the article announces a clear, formal partnership, agreement, collaboration, or integration between an automotive OEM (or major automotive supplier) and an AI company.

ARTICLE:
Title: ${article.title}
Published: ${article.pubDate}
Source: ${article.source_id}
Content: ${article.description}${article.content ? '\n\n' + article.content.slice(0, 2000) : ''}

EXTRACTION RULES:
1. Only extract if there is an EXPLICIT partnership/agreement/collaboration mentioned
2. Do NOT extract from speculative or rumor articles ("might", "considering", "could")
3. Do NOT extract partnerships between two non-automotive companies
4. If multiple partnerships are mentioned, extract only the MOST prominent one

REQUIRED OUTPUT — respond with ONLY valid JSON or null:

If a valid partnership exists:
{
  "oem": "string — the automotive OEM or major Tier-1 supplier name",
  "techPartner": "string — the AI company name",
  "type": "one of: Voice AI | GenAI | ADAS | AI Chip | AI Platform | AI Manufacturing | Autonomous",
  "region": "one of: Global | Europe | North America | China | Asia Pacific | LATAM",
  "year": number — year of announcement (use ${new Date().getFullYear()} if not specified),
  "status": "one of: Active | Announced | Pilot | Expanded",
  "description": "string — 1-2 sentences, factual, no marketing language",
  "signal": "string — 1 sentence, strategic implication for Mobility Signal Intelligence clients",
  "source": "string — publication name + month/year"
}

If the article does NOT contain a valid partnership: respond with exactly: null

Do not include any explanation, preamble, or markdown. Only the JSON object or null.
`.trim();
}
```

#### 5.3 Appel Claude + parsing

```js
export async function extractPartnership(article, apiKey) {
  const prompt = buildExtractionPrompt(article);

  const response = await callClaude(prompt, apiKey, {
    maxTokens: 500, // Court — juste un JSON
    temperature: 0, // Déterministe pour l'extraction
  });

  if (!response || response.trim() === 'null') return null;

  try {
    // Nettoyer les backticks éventuels
    const clean = response.replace(/```json|```/g, '').trim();
    const parsed = JSON.parse(clean);

    // Ajouter l'ID et la date d'extraction
    return {
      id: generatePartnershipId(parsed.oem, parsed.techPartner),
      ...parsed,
      extractedAt: new Date().toISOString(),
      extractedFrom: article.link,
    };
  } catch {
    console.warn('[enrichment] Claude returned invalid JSON:', response.slice(0, 100));
    return null;
  }
}

export async function extractInBatches(articles, batchSize = 4) {
  const results = [];
  for (let i = 0; i < articles.length; i += batchSize) {
    const batch = articles.slice(i, i + batchSize);
    const batchResults = await Promise.allSettled(
      batch.map(a => extractPartnership(a, process.env.CLAUDE_API_KEY_ENRICHMENT))
    );
    results.push(
      ...batchResults
        .filter(r => r.status === 'fulfilled' && r.value !== null)
        .map(r => r.value)
    );
    // Pause entre batches pour respecter rate limits
    if (i + batchSize < articles.length) {
      await new Promise(r => setTimeout(r, 1000));
    }
  }
  return results;
}
```

---

### 6. Schéma Partnership — contraintes strictes

#### 6.1 Champs obligatoires

```js
// backend/agent/enrichmentRunner.js

const VALID_TYPES = ['Voice AI', 'GenAI', 'ADAS', 'AI Chip', 'AI Platform', 'AI Manufacturing', 'Autonomous'];
const VALID_REGIONS = ['Global', 'Europe', 'North America', 'China', 'Asia Pacific', 'LATAM'];
const VALID_STATUSES = ['Active', 'Announced', 'Pilot', 'Expanded'];

export function validatePartnership(p) {
  if (!p || typeof p !== 'object') return false;

  const required = ['oem', 'techPartner', 'type', 'region', 'year', 'status', 'description', 'signal'];
  for (const field of required) {
    if (!p[field] || typeof p[field] === 'undefined') return false;
  }

  if (!VALID_TYPES.includes(p.type)) return false;
  if (!VALID_REGIONS.includes(p.region)) return false;
  if (!VALID_STATUSES.includes(p.status)) return false;
  if (typeof p.year !== 'number' || p.year < 2020 || p.year > 2030) return false;
  if (p.description.length < 30 || p.description.length > 500) return false;

  return true;
}
```

#### 6.2 Génération de l'ID

```js
export function generatePartnershipId(oem, techPartner) {
  const slug = `${oem}-${techPartner}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 40);
  return `auto_${slug}_${Date.now().toString(36)}`;
}
```

IDs générés automatiquement commencent par `auto_` pour distinguer les entrées extraites des entrées manuelles (qui ont des IDs comme `p001`).

---

### 7. Stratégie de déduplication

Un partenariat est considéré comme doublon si un partenariat existant a le même `oem` + `techPartner` + `type` (insensible à la casse et aux espaces).

```js
// backend/agent/enrichmentDedup.js

export function deduplicate(candidates, existing) {
  const key = p =>
    `${p.oem}|${p.techPartner}|${p.type}`
      .toLowerCase()
      .replace(/\s+/g, ' ')
      .trim();

  const existingKeys = new Set(existing.map(key));

  const newOnes = [];
  const duplicates = [];

  for (const candidate of candidates) {
    if (existingKeys.has(key(candidate))) {
      duplicates.push(candidate);
    } else {
      newOnes.push(candidate);
      existingKeys.add(key(candidate)); // Évite les dupes intra-batch
    }
  }

  return { newOnes, duplicates };
}
```

#### 7.1 Cas d'un partenariat étendu

Si un partenariat existant est "étendu" (ex: Stellantis×Mistral passe de Pilot à Active), l'agent **ne modifie pas** l'entrée existante. Il ajoute un nouvel enregistrement avec un `status: "Expanded"` et un nouveau `year`.

Raison : préserver l'historique pour l'analyse de l'évolution des partenariats dans le temps.

---

### 8. Scheduler & déclenchement

#### 8.1 Ajout dans scheduler.js (PRD‑06)

```js
// backend/agent/scheduler.js — ajout au initScheduler() existant

// Run hebdomadaire enrichissement partnerships — lundi 7h30
cron.schedule('30 7 * * 1', async () => {
  console.log('[scheduler] Starting partnership enrichment run');
  try {
    const result = await runEnrichmentAgent();
    console.log(`[scheduler] Enrichment done: +${result.added} new partnerships`);
  } catch (err) {
    console.error('[scheduler] Enrichment failed:', err.message);
  }
}, { timezone: 'Europe/Madrid' });
```

#### 8.2 Routes API

```
POST /api/enrichment/run     → déclenche un run manuel immédiat
GET  /api/enrichment/status  → dernier run + nombre total de partenariats
GET  /api/enrichment/pending → partenariats extraits mais non validés (si review mode activé)
```

---

### 9. Interface de configuration

Pas de panel dédié — l'enrichissement s'intègre dans la section Agent (Panel 4, PRD‑06).

#### 9.1 Ajout dans AgentConfig.vue

Nouvelle section "Partnership Enrichment" dans la configuration de l'agent :

```
┌─ PARTNERSHIP ENRICHMENT ──────────────────────────────┐
│                                                        │
│  Auto-enrich Panel 2 with new partnerships  [ON ●]    │
│                                                        │
│  Schedule   [Weekly · Monday 07:30     ▼]             │
│                                                        │
│  Review mode                                          │
│  □ Require manual approval before adding              │
│    (recommended for production)                        │
│                                                        │
│  Last run: Mon 3 Mar · +2 partnerships added          │
│  Total in database: 41 partnerships                   │
│                                                        │
│  [RUN ENRICHMENT NOW]                                 │
└────────────────────────────────────────────────────────┘
```

#### 9.2 Review mode

Si activé, les partenariats extraits ne sont pas ajoutés automatiquement. Ils sont mis en attente dans `partnerships.pending.json` pour revue manuelle.

L'interface affiche les partenariats en attente avec : OEM, Tech Partner, Type, Source, Description extraite — et deux boutons : **Approve** (→ ajoute à partnerships.json) ou **Reject** (→ supprime).

Ce mode est recommandé en production pour maintenir la qualité de la base.

---

### 10. Migration OpenAI → Claude

#### 10.1 Situation actuelle

L'agent d'extraction utilise actuellement OpenAI. La migration vers Claude se fait à la fin des tokens OpenAI restants.

#### 10.2 Différences d'API à prendre en compte

| | OpenAI | Claude (Anthropic) |
|---|---|---|
| Endpoint | `api.openai.com/v1/chat/completions` | `api.anthropic.com/v1/messages` |
| Format messages | `{ role, content }` | `{ role, content }` (identique) |
| Header auth | `Authorization: Bearer sk-...` | `x-api-key: sk-ant-...` |
| Header version | — | `anthropic-version: 2023-06-01` |
| Modèle | `gpt-4o` | `claude-sonnet-4-20250514` |
| Paramètre tokens | `max_tokens` | `max_tokens` (identique) |
| Réponse content | `data.choices[0].message.content` | `data.content[0].text` |

#### 10.3 Wrapper universel — zéro refactor

Créer un wrapper `callLLM()` qui abstrait les deux providers. La migration = changer une variable d'environnement.

```js
// backend/services/llmClient.js

export async function callLLM(prompt, options = {}) {
  const provider = process.env.LLM_PROVIDER || 'claude'; // 'claude' | 'openai'

  if (provider === 'claude') {
    return callClaude(prompt, process.env.CLAUDE_API_KEY_ENRICHMENT, options);
  } else {
    return callOpenAI(prompt, process.env.OPENAI_API_KEY, options);
  }
}

async function callClaude(prompt, apiKey, options) {
  const response = await axios.post(
    'https://api.anthropic.com/v1/messages',
    {
      model: 'claude-sonnet-4-20250514',
      max_tokens: options.maxTokens || 500,
      messages: [{ role: 'user', content: prompt }],
    },
    {
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      timeout: 30000,
    }
  );
  return response.data.content[0].text;
}

async function callOpenAI(prompt, apiKey, options) {
  const response = await axios.post(
    'https://api.openai.com/v1/chat/completions',
    {
      model: 'gpt-4o',
      max_tokens: options.maxTokens || 500,
      messages: [{ role: 'user', content: prompt }],
    },
    {
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      timeout: 30000,
    }
  );
  return response.data.choices[0].message.content;
}
```

**Migration complète en 1 ligne :**
```env
# Aujourd'hui
LLM_PROVIDER=openai

# Quand les tokens OpenAI sont épuisés
LLM_PROVIDER=claude
```

Aucun autre changement dans le code.

#### 10.4 Pourquoi Claude est préférable pour cette tâche

- **JSON strict** : Claude respecte mieux les contraintes de format JSON pur sans markdown parasite
- **Instructions négatives** : Claude gère très bien "respond with null if no partnership" sans halluciner
- **Factualité** : Claude est plus conservateur sur les extractions incertaines — moins de faux positifs
- **Coût** : claude-sonnet-4 < gpt-4o pour des prompts courts d'extraction

---

### 11. Configuration & variables d'environnement

#### 11.1 Nouvelles variables dans `backend/.env`

```env
# LLM Provider (migration en 1 ligne)
LLM_PROVIDER=openai           # → 'claude' quand tokens OpenAI épuisés

# Clé OpenAI (phase actuelle)
OPENAI_API_KEY=sk-...

# Clé Claude dédiée à l'enrichissement (distincte de la clé Intelligence Agent)
CLAUDE_API_KEY_ENRICHMENT=sk-ant-api03-...

# Enrichissement partnerships
ENRICHMENT_SCHEDULE=30 7 * * 1    # Lundi 07:30 par défaut
ENRICHMENT_REVIEW_MODE=false       # true = approbation manuelle requise
ENRICHMENT_DAYS_BACK=7            # Lookback window en jours
```

#### 11.2 Clés distinctes par usage

| Usage | Variable | Raison |
|---|---|---|
| Panel 3 (utilisateur) | fournie au runtime par l'utilisateur | Clé personnelle, ephémère |
| Intelligence Agent (PRD‑06) | `MOBILITYSIGNAL_CLAUDE_API_KEY` | Budget usage automatisé daily |
| Partnership Enrichment | `CLAUDE_API_KEY_ENRICHMENT` | Budget usage automatisé weekly, quota différent |

Trois clés distinctes = trois lignes de quota séparées = pas d'interférence entre usages.

---

### 12. Gestion des erreurs

| Étape | Erreur | Comportement |
|---|---|---|
| Fetch NewsData.io | API down / quota | Log SKIPPED, retry au prochain run |
| Pas d'articles récents | 0 articles | Log SKIPPED avec message "No recent articles" |
| Claude retourne non-JSON | Parse error | Log WARNING, article ignoré, continuer |
| Claude hallucine un OEM | Validation échoue | Log REJECTED, article ignoré |
| Doublon détecté | Dupe key | Log DUPLICATE, non ajouté, run continue |
| Écriture partnerships.json | Disk error | Log ERROR, rollback (garder ancien fichier) |

#### 12.1 Sauvegarde avant écriture

Avant toute modification de `partnerships.json` :
```js
fs.copyFileSync('data/partnerships.json', 'data/partnerships.backup.json');
// Écrire les nouvelles données
// En cas d'erreur → restaurer depuis backup
```

---

### 13. Backlog JIRA

#### EPIC 13 — Partnership Enrichment Agent
> Extraction automatique + déduplication + migration OpenAI→Claude

---

##### `AS-037` · Scaffold enrichment agent — structure + wrapper LLM universel
**Type:** Setup · **Priorité:** P0 · **Estimation:** 1h · **Dépend de:** AS-025

**Acceptance Criteria**
- [ ] `backend/agent/enrichmentRunner.js`, `enrichmentExtractor.js`, `enrichmentDedup.js` créés
- [ ] `backend/services/llmClient.js` implémenté avec `callLLM()`, `callClaude()`, `callOpenAI()`
- [ ] Variable `LLM_PROVIDER` lue depuis `.env` — switch en 1 ligne
- [ ] Tests unitaires : `callLLM()` avec `LLM_PROVIDER=openai` et `LLM_PROVIDER=claude`
- [ ] Aucun import direct de `axios` vers Anthropic ou OpenAI en dehors de `llmClient.js`

---

##### `AS-038` · Pipeline enrichissement — fetch + filtre date + extraction batch
**Type:** Feature · **Priorité:** P0 · **Estimation:** 2h · **Dépend de:** AS-037, AS-017

**Acceptance Criteria**
- [ ] `runEnrichmentAgent()` exécute le pipeline complet sans crash sur happy path
- [ ] 8 queries NewsData.io executées via `fetchArticlesMultiQuery()` (réutilise PRD-05)
- [ ] Filtre date `ENRICHMENT_DAYS_BACK` appliqué correctement
- [ ] `extractInBatches()` traite les articles par batches de 4 avec pause 1s entre batches
- [ ] Chaque article envoyé à Claude avec `buildExtractionPrompt()`
- [ ] Réponse `null` de Claude correctement gérée (article ignoré, pas d'erreur)
- [ ] Réponse JSON invalide de Claude : log WARNING + article ignoré + pipeline continue
- [ ] Run loggué avec type `ENRICHMENT` via `logRun()` de PRD-06

---

##### `AS-039` · Validation schéma + déduplication + sauvegarde
**Type:** Feature · **Priorité:** P0 · **Estimation:** 1.5h · **Dépend de:** AS-038

**Acceptance Criteria**
- [ ] `validatePartnership()` vérifie tous les champs obligatoires et les enums
- [ ] Partenariat avec `type` invalide → rejeté avec log `REJECTED`
- [ ] `deduplicate()` détecte les doublons sur `oem|techPartner|type` insensible à la casse
- [ ] Un partenariat "étendu" (même oem+partner+type) est logué comme DUPLICATE, pas ajouté
- [ ] Sauvegarde : `partnerships.backup.json` créé AVANT toute modification
- [ ] En cas d'erreur d'écriture → restauration automatique depuis backup
- [ ] `generatePartnershipId()` génère des IDs préfixés `auto_`

---

##### `AS-040` · Scheduler + routes API enrichissement
**Type:** Feature · **Priorité:** P0 · **Estimation:** 45min · **Dépend de:** AS-038, AS-028

**Acceptance Criteria**
- [ ] `initScheduler()` de PRD-06 inclut le job d'enrichissement (lundi 07:30)
- [ ] Schedule configurable via `ENRICHMENT_SCHEDULE` en `.env`
- [ ] `POST /api/enrichment/run` → run manuel immédiat + réponse JSON avec runId
- [ ] `GET /api/enrichment/status` → `{ lastRun, nextRun, totalPartnerships, lastAdded }`
- [ ] Routes protégées par `x-cache-secret` header (même mécanisme que PRD-05 cache delete)

---

##### `AS-041` · Review mode + interface approbation dans AgentConfig.vue
**Type:** Feature · **Priorité:** P1 · **Estimation:** 1.5h · **Dépend de:** AS-040, AS-032

**Acceptance Criteria**
- [ ] Toggle "Review mode" dans la section Partnership Enrichment de AgentConfig.vue
- [ ] Review mode ON → partenariats extraits écrits dans `partnerships.pending.json`
- [ ] `GET /api/enrichment/pending` retourne les partenariats en attente
- [ ] Interface affiche les partenariats en attente : OEM, Tech Partner, Type, Source, Description
- [ ] Bouton "Approve" → déplace vers `partnerships.json` via `POST /api/enrichment/approve/:id`
- [ ] Bouton "Reject" → supprime de pending via `DELETE /api/enrichment/pending/:id`
- [ ] Badge count sur la section Partnership Enrichment si des entrées sont en attente

---

##### `AS-042` · Migration OpenAI → Claude — documentation + test de bascule
**Type:** Tech · **Priorité:** P1 · **Estimation:** 30min · **Dépend de:** AS-037

**Acceptance Criteria**
- [ ] `LLM_PROVIDER=claude` dans `.env` → toutes les extractions utilisent Claude sans modifier le code
- [ ] Test de régression : même article → résultat équivalent avec OpenAI et Claude
- [ ] Commentaire dans `llmClient.js` documente les différences d'API (header, réponse)
- [ ] `.env.example` mis à jour avec les deux variables et le commentaire de migration
- [ ] README backend mis à jour avec section "Switching LLM provider"

---

### 14. Hors scope

- **Modification** d'un partenariat existant (l'agent ajoute uniquement, jamais ne modifie)
- **Sources non-textuelles** (PDF de communiqués de presse, tweets)
- **Extraction depuis des paywalls** — NewsData.io donne accès aux articles libres uniquement
- **Scoring de fiabilité** par source (TechCrunch > un blog inconnu) — Phase 2
- **Alertes en temps réel** sur les nouveaux partenariats — couvert par le Signal Feed PRD-05 et l'Intelligence Agent PRD-06
- **Multi-langue** : l'agent cherche et extrait en anglais uniquement. Articles FR/ES/DE ignorés.

---

*Document : Mobility Signal Intelligence PRD‑07 — Partnership Enrichment Agent · root_ · hello@tryroot.io · tryroot.io*
