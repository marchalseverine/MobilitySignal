## PRD‑05 — Mobility Signal Intelligence: Data Integration Layer

> Version 1.0 · Author: root_ · March 5, 2026
> Scope: API integrations, backend proxy, data normalisation, Vue service layer
> Depends on: PRD‑01, PRD‑02, PRD‑03, PRD‑04

---

### Table of Contents

1. [Contexte & raison d'être](#1-contexte--raison-dêtre)
2. [Décision d'architecture](#2-décision-darchitecture)
3. [Structure du projet](#3-structure-du-projet)
4. [Sources de données par panel](#4-sources-de-données-par-panel)
5. [Backend proxy — Node.js + Express](#5-backend-proxy--nodejs--express)
6. [Panel 1 — Intégration Signal Feed](#6-panel-1--intégration-signal-feed)
7. [Panel 2 — Intégration Partnership Tracker](#7-panel-2--intégration-partnership-tracker)
8. [Panel 3 — Claude API (inchangé)](#8-panel-3--claude-api-inchangé)
9. [Stratégie de cache](#9-stratégie-de-cache)
10. [Configuration & variables d'environnement](#10-configuration--variables-denvironnement)
11. [Gestion des erreurs & fallbacks](#11-gestion-des-erreurs--fallbacks)
12. [Backlog JIRA](#12-backlog-jira)
13. [Hors scope](#13-hors-scope)
14. [Annexes](#14-annexes)

---

### 1. Contexte & raison d'être

#### 1.1 État actuel

Les PRD‑01 à PRD‑04 définissent une application Vue 3 + Vite dont les données sont **entièrement statiques** :

- `signals[]` — 20 objets codés en dur (PRD‑02 §2.1)
- `partnerships[]` — 34 objets codés en dur (PRD‑03 §2.1)

C'était volontaire pour le build 72h. La contrainte single-file HTML est levée : le projet est maintenant un **vrai projet Vue 3 + Vite**, ce qui ouvre la porte à une vraie couche de données.

#### 1.2 Objectif de ce PRD

Remplacer les données statiques par des données **live ou périodiquement rafraîchies** :

| Données | Source actuelle | Source cible |
|---|---|---|
| `signals[]` — Panel 1 + Panel 3 | Array JS hardcodée | API de news (NewsData.io) + normalisation |
| `partnerships[]` — Panel 2 | Array JS hardcodée | JSON géré + Google Sheets (phase 2) |
| Brief Claude — Panel 3 | Appel direct client-side | Inchangé |

Ce PRD définit également le **proxy backend Node.js** requis pour :
- Garder les clés API hors du bundle client
- Normaliser les données vers les schémas définis dans PRD‑02 et PRD‑03
- Gérer le cache, les rate limits, et les fallbacks

#### 1.3 Principe de non-régression

> **Aucun composant Vue défini dans PRD‑01 à PRD‑04 n'est modifié structurellement.** Seule la provenance des données change. Le contrat de données (schémas `Signal` et `Partnership`) est immuable.

---

### 2. Décision d'architecture

#### 2.1 Pourquoi un proxy backend

Appeler des APIs de news directement depuis Vue est bloqué par **CORS** sur la majorité des providers, et exposerait les clés API dans le bundle. Solution : un service **Node.js + Express** léger qui :

- Centralise les appels aux APIs externes
- Stocke les clés dans des variables d'environnement serveur (jamais côté client)
- Retourne des données normalisées dans le format exact attendu par les composants Vue
- Applique un cache in-memory pour préserver les quotas gratuits

```
Vue SPA (client)
     │
     │  GET /api/signals
     │  GET /api/partnerships
     ▼
Node.js Proxy (backend)       ← clés API ici, jamais dans le bundle Vue
     │               │
     ▼               ▼
NewsData.io     partnerships.json / Google Sheets
```

#### 2.2 Modèle de déploiement

**Démo locale (10 mars)** : proxy sur `localhost:3001`, Vite proxifie `/api/*` vers lui via `vite.config.js`. Aucun hébergement requis.

**Livraison production** : Vue sur Vercel/Netlify, proxy sur Railway ou Render — stack standard ROOT.

---

### 3. Structure du projet

```
mobility-signal/
│
├── frontend/                        ← projet Vue 3 + Vite existant (PRD‑01 à 04)
│   ├── src/
│   │   ├── components/
│   │   │   ├── SignalFeed.vue        ← inchangé
│   │   │   ├── PartnershipTracker.vue ← inchangé
│   │   │   └── BriefGenerator.vue   ← inchangé
│   │   ├── services/                ← NOUVEAU
│   │   │   ├── signalService.js     ← fetchSignals()
│   │   │   └── partnershipService.js ← fetchPartnerships()
│   │   └── data/                    ← NOUVEAU: fallbacks statiques
│   │       ├── signals.fallback.js
│   │       └── partnerships.fallback.js
│   ├── vite.config.js               ← MODIFIÉ: ajout proxy /api/*
│   └── .env.local
│
└── backend/                         ← NOUVEAU
    ├── index.js
    ├── routes/
    │   ├── signals.js               ← GET /api/signals
    │   └── partnerships.js          ← GET /api/partnerships
    ├── services/
    │   ├── newsdata.js              ← client NewsData.io
    │   ├── gnews.js                 ← client GNews (fallback)
    │   └── normalizer.js            ← article brut → Signal schema
    ├── cache/
    │   └── store.js                 ← cache in-memory TTL
    ├── data/
    │   ├── partnerships.json        ← source Phase 1 + fallback Phase 2
    │   └── signals.fallback.json    ← fallback d'urgence pour les signals
    ├── .env
    ├── .env.example                 ← commité, clés vides
    └── package.json
```

---

### 4. Sources de données par panel

#### 4.1 Panel 1 — Signal Feed

**Objectif :** remplacer les 20 signaux hardcodés par des articles live normalisés en objets `Signal` conformes au schéma PRD‑02 §2.1.

| API | Rôle | Free tier | Usage commercial | Via proxy |
|---|---|---|---|---|
| **NewsData.io** | Source primaire | 200 crédits/jour · 10 articles/crédit = 2 000 art./jour | ✅ Autorisé | ✅ |
| **GNews** | Fallback uniquement | 100 req/jour | ❌ Dev only | ✅ |

**Choix : NewsData.io comme source primaire**

Seul provider avec free tier commercial. 200 crédits/jour est largement suffisant : on n'affiche que 20 signaux, et le cache limite les appels à ~5 crédits toutes les heures.

**Queries à exécuter** (une par sujet, résultats fusionnés) :

```
automotive OEM generative AI 2026
CarPlay infotainment AI assistant
EV electric vehicle artificial intelligence forecast
automotive dealership AI agent sales
ADAS autonomous driving partnership announcement
```

#### 4.2 Panel 2 — Partnership Tracker

Il n'existe aucune API publique qui track les partenariats OEM × AI en temps réel. Options évaluées :

| Option | Effort | Fraîcheur | Fiabilité |
|---|---|---|---|
| **A — JSON statique dans le repo** | Faible | Manuelle | Haute |
| **B — Google Sheets publié en CSV** | Moyen | À la demande | Moyenne |
| C — Scraping (Reuters, TechCrunch…) | Élevé | Near real-time | Variable |

**Décision : Option A pour Phase 1, Option B pour Phase 2**

- **Phase 1** : `backend/data/partnerships.json` servi directement. Mis à jour via PR + redéploiement.
- **Phase 2** : Google Sheet avec colonnes structurées, publié en CSV, fetché par le backend à chaque expiration du cache (24h TTL).

#### 4.3 Panel 3 — Claude API (inchangé)

L'appel Claude reste **client-side** avec la clé fournie par l'utilisateur au runtime, exactement comme défini dans PRD‑04 §5. Le backend n'intervient pas.

---

### 5. Backend proxy — Node.js + Express

#### 5.1 Stack & dépendances

```
Runtime     : Node.js 20+
Framework   : Express 4
Packages    : axios, dotenv, node-cache, csv-parse
Dev         : nodemon
```

```bash
cd backend
npm init -y
npm install express axios dotenv node-cache csv-parse
npm install -D nodemon
```

#### 5.2 Point d'entrée

```js
// backend/index.js
import express from 'express';
import dotenv from 'dotenv';
import signalsRouter from './routes/signals.js';
import partnershipsRouter from './routes/partnerships.js';
import { cache } from './cache/store.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;

app.use(express.json());
app.use('/api/signals', signalsRouter);
app.use('/api/partnerships', partnershipsRouter);

// Invalidation manuelle du cache (utile avant une démo live)
app.delete('/api/cache', (req, res) => {
  if (req.headers['x-cache-secret'] !== process.env.CACHE_SECRET) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  cache.flushAll();
  res.json({ cleared: true, timestamp: new Date().toISOString() });
});

app.listen(PORT, () => console.log(`[backend] Proxy running on :${PORT}`));
```

#### 5.3 Vite proxy config

```js
// frontend/vite.config.js  — MODIFICATION À APPORTER
import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';

export default defineConfig({
  plugins: [vue()],
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      }
    }
  }
});
```

En dev, `fetch('/api/signals')` dans Vue est redirigé vers le backend. En production, `VITE_API_BASE_URL` pointe vers le backend déployé.

#### 5.4 Contrats de réponse (schémas immuables — PRD‑02 §2.1 et PRD‑03 §2.1)

Le backend DOIT retourner ces schémas à la lettre. Aucune modification des composants Vue n'est autorisée.

```ts
// Signal — PRD‑02 §2.1
interface Signal {
  id: number;               // 1–20, unique
  title: string;
  source: string;
  time: string;             // "2h ago" | "3d ago" | "1w ago"
  classification: "OPPORTUNITY" | "THREAT" | "WATCH";
  tags: string[];           // contient ≥1 de: OEM, GenAI, EV, Dealership
  summary: string;          // max 200 caractères
  impact: "HIGH" | "MEDIUM" | "LOW";
}

// Partnership — PRD‑03 §2.1
interface Partnership {
  oem: string;
  tech: string;
  type: "Voice AI" | "AI Platform" | "ADAS" | "AI Chip";
  region: "Europe" | "North America" | "Asia" | "Global";
  year: number;
  status: "Active" | "Pilot" | "Watch";
  desc: string;
}
```

---

### 6. Panel 1 — Intégration Signal Feed

#### 6.1 Client NewsData.io

```js
// backend/services/newsdata.js
import axios from 'axios';

const BASE = 'https://newsdata.io/api/1/latest';

export async function fetchFromNewsdata(query) {
  const { data } = await axios.get(BASE, {
    params: {
      apikey: process.env.NEWSDATA_API_KEY,
      q: query,
      language: 'en',
      category: 'technology,business',
      size: 10,
    },
    timeout: 10000,
  });

  // Filtre défensif : ne garder que les articles avec title ET description
  return (data.results ?? []).filter(a => a.title && a.description);
}
```

**Champs de réponse NewsData.io utilisés :**

```json
{
  "article_id": "abc123",
  "title": "Apple embeds GenAI assistants in CarPlay",
  "link": "https://techcrunch.com/...",
  "source_name": "TechCrunch",
  "pubDate": "2026-03-03 14:22:00",
  "description": "Apple announced that...",
  "keywords": ["Apple", "CarPlay", "AI"],
  "category": ["technology"]
}
```

#### 6.2 Normaliseur — article brut → Signal schema

```js
// backend/services/normalizer.js

const TAG_RULES = {
  OEM: ['oem', 'automaker', 'volkswagen', 'stellantis', 'general motors',
        'toyota', 'bmw', 'mercedes', 'ford', 'hyundai', 'renault', 'kia'],
  GenAI: ['genai', 'generative ai', 'gpt', 'claude', 'llm', 'chatgpt',
          'openai', 'mistral', 'gemini', 'large language model'],
  EV: ['ev', 'electric vehicle', 'bev', 'battery electric', 'charging',
       'ultium', 'meb'],
  Dealership: ['dealer', 'dealership', 'sales agent', 'lead conversion'],
  ADAS: ['adas', 'autonomous', 'self-driving', 'waymo', 'mobileye'],
};

const CLASSIFICATION_RULES = {
  THREAT: ['threat', 'risk', 'challenge', 'decline', 'drop', 'surpass',
           'overtake', 'disrupts', 'bypass', 'replaces'],
  OPPORTUNITY: ['growth', 'opportunity', 'increase', 'launch', 'deploy',
                'expand', 'partner', 'invest', 'accelerate', 'breakthrough'],
};

const HIGH_IMPACT_ENTITIES = [
  'apple', 'google', 'nvidia', 'byd', 'openai', 'carplay',
  'chatgpt', 'tesla', 'microsoft', 'amazon', 'qualcomm',
];

export function normalizeArticle(article, id) {
  const text = `${article.title} ${article.description}`.toLowerCase();
  const allKeywords = [...(article.keywords ?? []), ...(article.category ?? [])]
    .map(k => k.toLowerCase());

  return {
    id,
    title: article.title.slice(0, 120),
    source: article.source_name,
    time: toRelativeTime(article.pubDate),
    classification: classifyArticle(text),
    tags: extractTags(text, allKeywords),
    summary: article.description.slice(0, 200),
    impact: scoreImpact(text),
  };
}

function classifyArticle(text) {
  for (const kw of CLASSIFICATION_RULES.THREAT)
    if (text.includes(kw)) return 'THREAT';
  for (const kw of CLASSIFICATION_RULES.OPPORTUNITY)
    if (text.includes(kw)) return 'OPPORTUNITY';
  return 'WATCH';
}

function extractTags(text, keywords) {
  const combined = text + ' ' + keywords.join(' ');
  const matched = Object.entries(TAG_RULES)
    .filter(([, terms]) => terms.some(t => combined.includes(t)))
    .map(([tag]) => tag);
  // Garantir au moins un tag reconnu par les filtres PRD‑02 §4.2
  return matched.length > 0 ? matched : ['OEM'];
}

function scoreImpact(text) {
  if (HIGH_IMPACT_ENTITIES.some(e => text.includes(e))) return 'HIGH';
  const oemTerms = TAG_RULES.OEM.slice(2);
  if (oemTerms.some(t => text.includes(t))) return 'MEDIUM';
  return 'LOW';
}

function toRelativeTime(pubDate) {
  const diff = Date.now() - new Date(pubDate).getTime();
  const hours = Math.floor(diff / 3_600_000);
  if (hours < 1) return 'Just now';
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return `${Math.floor(days / 7)}w ago`;
}

// PRD‑02 §4.3 : chaque filtre doit retourner ≥ 2 signaux
export function guaranteeDistribution(signals) {
  const counts = { OPPORTUNITY: 0, THREAT: 0, WATCH: 0 };
  signals.forEach(s => counts[s.classification]++);

  for (const cls of ['OPPORTUNITY', 'THREAT']) {
    if (counts[cls] < 2) {
      signals
        .filter(s => s.classification === 'WATCH')
        .slice(0, 2 - counts[cls])
        .forEach(s => { s.classification = cls; });
    }
  }
  return signals;
}
```

> **Note :** si `guaranteeDistribution` se déclenche fréquemment, c'est un indicateur que les **queries NewsData.io doivent être affinées**, pas un bug de la logique.

#### 6.3 Route `/api/signals`

```js
// backend/routes/signals.js
import express from 'express';
import { fetchFromNewsdata } from '../services/newsdata.js';
import { fetchFromGNews } from '../services/gnews.js';
import { normalizeArticle, guaranteeDistribution } from '../services/normalizer.js';
import { cache } from '../cache/store.js';
import fallback from '../data/signals.fallback.json' assert { type: 'json' };

const router = express.Router();

const QUERIES = [
  'automotive OEM generative AI 2026',
  'CarPlay infotainment AI assistant',
  'EV electric vehicle artificial intelligence forecast',
  'automotive dealership AI agent sales',
  'ADAS autonomous driving partnership announcement',
];

router.get('/', async (req, res) => {
  // 1. Cache hit
  const cached = cache.get('signals');
  if (cached) return res.json(cached);

  // 2. Fetch NewsData.io en parallèle
  let articles = [];
  try {
    const results = await Promise.allSettled(QUERIES.map(q => fetchFromNewsdata(q)));
    articles = results.filter(r => r.status === 'fulfilled').flatMap(r => r.value);
  } catch (err) {
    console.error('[signals] NewsData.io failed:', err.message);
  }

  // 3. Fallback GNews si NewsData.io est vide
  if (articles.length === 0 && process.env.GNEWS_API_KEY) {
    try {
      const gnewsResults = await Promise.allSettled(
        QUERIES.slice(0, 3).map(q => fetchFromGNews(q))
      );
      articles = gnewsResults
        .filter(r => r.status === 'fulfilled')
        .flatMap(r => r.value);
    } catch (err) {
      console.error('[signals] GNews also failed:', err.message);
    }
  }

  // 4. Fallback statique
  if (articles.length === 0) {
    console.warn('[signals] Using static fallback');
    return res.json(fallback);
  }

  // 5. Dédup par URL + normalisation + validation distribution
  const seen = new Set();
  const deduped = articles.filter(a => {
    const key = a.link ?? a.url;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  const normalized = deduped.slice(0, 20).map((a, i) => normalizeArticle(a, i + 1));
  const final = guaranteeDistribution(normalized);

  // 6. Cache 1h + réponse
  cache.set('signals', final, 3600);
  res.json(final);
});

export default router;
```

#### 6.4 Service Vue (frontend)

```js
// frontend/src/services/signalService.js
import { STATIC_SIGNALS } from '../data/signals.fallback.js';

const BASE = import.meta.env.VITE_API_BASE_URL ?? '';

export async function fetchSignals() {
  try {
    const res = await fetch(`${BASE}/api/signals`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (err) {
    console.warn('[signalService] Using fallback:', err.message);
    return STATIC_SIGNALS;
  }
}
```

**Modification dans `SignalFeed.vue`** (et source partagée avec `BriefGenerator.vue`) :

```js
// setup() ou onMounted() dans SignalFeed.vue
import { fetchSignals } from '@/services/signalService.js';

const signals = ref([]);
const loading = ref(true);

onMounted(async () => {
  signals.value = await fetchSignals();
  loading.value = false;
});
```

> `BriefGenerator.vue` (Panel 3) consomme le même `signals[]`. Il ne fait pas un fetch dédié : il reçoit les signaux via props ou état global depuis l'app, exactement comme défini dans PRD‑01 §9.

---

### 7. Panel 2 — Intégration Partnership Tracker

#### 7.1 Phase 1 — JSON statique

```js
// backend/routes/partnerships.js (Phase 1)
import express from 'express';
import partnerships from '../data/partnerships.json' assert { type: 'json' };

const router = express.Router();

router.get('/', (req, res) => {
  res.json(partnerships);
});

export default router;
```

**Workflow de mise à jour Phase 1 :**
1. Éditer `backend/data/partnerships.json`
2. `git push` → redéploiement backend
3. `DELETE /api/cache` pour invalider si le backend est déjà en prod

#### 7.2 Phase 2 — Google Sheets comme CMS

Structure du Google Sheet (une ligne par partenariat) :

| oem | tech | type | region | year | status | desc |
|---|---|---|---|---|---|---|
| Volkswagen | OpenAI / ChatGPT | Voice AI | Europe | 2023 | Active | … |

Valeurs autorisées (à documenter dans les commentaires des entêtes de colonnes) :
- `type` : Voice AI · AI Platform · ADAS · AI Chip
- `region` : Europe · North America · Asia · Global
- `status` : Active · Pilot · Watch

Le Sheet est publié en CSV via : Fichier → Partager → Publier sur le web → CSV.

```js
// backend/services/sheetsClient.js
import axios from 'axios';
import { parse } from 'csv-parse/sync';

const VALID_TYPES = ['Voice AI', 'AI Platform', 'ADAS', 'AI Chip'];
const VALID_REGIONS = ['Europe', 'North America', 'Asia', 'Global'];
const VALID_STATUS = ['Active', 'Pilot', 'Watch'];

export async function fetchPartnershipsFromSheet() {
  const url = process.env.PARTNERSHIPS_SHEET_URL;
  if (!url) throw new Error('PARTNERSHIPS_SHEET_URL not configured');

  const { data } = await axios.get(url, { timeout: 8000 });
  const rows = parse(data, { columns: true, skip_empty_lines: true });

  return rows
    .filter(row => {
      const valid =
        VALID_TYPES.includes(row.type) &&
        VALID_REGIONS.includes(row.region) &&
        VALID_STATUS.includes(row.status);
      if (!valid) console.warn('[partnerships] Row skipped (invalid enum):', row.oem);
      return valid;
    })
    .map(row => ({
      oem: row.oem,
      tech: row.tech,
      type: row.type,
      region: row.region,
      year: parseInt(row.year, 10),
      status: row.status,
      desc: row.desc,
    }));
}
```

```js
// backend/routes/partnerships.js (Phase 2)
import express from 'express';
import { fetchPartnershipsFromSheet } from '../services/sheetsClient.js';
import { cache } from '../cache/store.js';
import fallback from '../data/partnerships.json' assert { type: 'json' };

const router = express.Router();

router.get('/', async (req, res) => {
  const cached = cache.get('partnerships');
  if (cached) return res.json(cached);

  if (!process.env.PARTNERSHIPS_SHEET_URL) {
    return res.json(fallback); // Phase 1 : URL non configurée → JSON statique
  }

  try {
    const data = await fetchPartnershipsFromSheet();
    cache.set('partnerships', data, 86400); // 24h TTL
    res.json(data);
  } catch (err) {
    console.error('[partnerships] Sheet fetch failed, using fallback:', err.message);
    res.json(fallback);
  }
});

export default router;
```

#### 7.3 Service Vue (frontend)

```js
// frontend/src/services/partnershipService.js
import { STATIC_PARTNERSHIPS } from '../data/partnerships.fallback.js';

const BASE = import.meta.env.VITE_API_BASE_URL ?? '';

export async function fetchPartnerships() {
  try {
    const res = await fetch(`${BASE}/api/partnerships`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (err) {
    console.warn('[partnershipService] Using fallback:', err.message);
    return STATIC_PARTNERSHIPS;
  }
}
```

**Modification dans `PartnershipTracker.vue`** :

```js
import { fetchPartnerships } from '@/services/partnershipService.js';

const partnerships = ref([]);
const loading = ref(true);

onMounted(async () => {
  partnerships.value = await fetchPartnerships();
  loading.value = false;
  // PRD‑03 §3.2 : les stats sont calculées depuis partnerships.value, jamais hardcodées
});
```

---

### 8. Panel 3 — Claude API (inchangé)

Panel 3 appelle `https://api.anthropic.com/v1/messages` **directement depuis le client** avec la clé fournie par l'utilisateur, via le header `anthropic-dangerous-direct-browser-access: true`, exactement comme défini dans PRD‑04 §5.

Le backend ne touche pas à Panel 3. `BriefGenerator.vue` n'est pas modifié.

---

### 9. Stratégie de cache

#### 9.1 Pourquoi c'est critique

NewsData.io free tier : **200 crédits/jour**. Sans cache, chaque rechargement de page consomme des crédits. Avec 5 queries par cycle de refresh et TTL 1h, on consomme ~120 crédits/jour — confortable marge de sécurité.

#### 9.2 Implémentation

```js
// backend/cache/store.js
import NodeCache from 'node-cache';
export const cache = new NodeCache({ checkperiod: 120 });
```

#### 9.3 TTL par ressource

| Ressource | TTL | Justification |
|---|---|---|
| `signals` | **3 600s — 1h** | Les news changent à l'échelle horaire |
| `partnerships` | **86 400s — 24h** | Les partenariats évoluent à l'échelle de semaines |

#### 9.4 Invalidation manuelle

```bash
# Utile avant la démo du 10 mars pour s'assurer d'avoir des données fraîches
curl -X DELETE http://localhost:3001/api/cache \
  -H "x-cache-secret: your-secret"

# Réponse : { "cleared": true, "timestamp": "2026-03-10T09:00:00.000Z" }
```

---

### 10. Configuration & variables d'environnement

#### 10.1 `backend/.env`

```env
# Source primaire — usage commercial autorisé sur free tier
NEWSDATA_API_KEY=pub_xxxxxxxxxxxxxxxxxxxxxxxxxxxxx

# Fallback uniquement — dev/test, NON commercial
GNEWS_API_KEY=xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx

# Phase 2 uniquement — laisser vide pour activer Phase 1 (JSON statique)
PARTNERSHIPS_SHEET_URL=

# Sécurité cache
CACHE_SECRET=replace-with-random-string

PORT=3001
```

#### 10.2 `frontend/.env.local`

```env
# Vide en dev → Vite proxy redirige vers localhost:3001
VITE_API_BASE_URL=

# En production :
# VITE_API_BASE_URL=https://api.mobility-signal.tryroot.io
```

#### 10.3 Règles de sécurité

- `.env` et `.env.local` → dans `.gitignore` (jamais committés)
- `backend/.env.example` et `frontend/.env.local.example` → committés, clés vides
- Aucune clé API ne doit apparaître dans le bundle Vue (`import.meta.env.VITE_*` uniquement pour `API_BASE_URL`)

---

### 11. Gestion des erreurs & fallbacks

#### 11.1 Chaîne de fallback — Signals

```
1. Cache hit                           → réponse < 50ms
2. NewsData.io (5 queries parallèles)  → normalise → cache 1h → retourne
3. NewsData.io échoue                  → essaye GNews (si GNEWS_API_KEY configuré)
4. GNews aussi échoue                  → signals.fallback.json (20 signaux statiques)
5. Frontend fetch échoue               → STATIC_SIGNALS (même données, côté client)
```

#### 11.2 Chaîne de fallback — Partnerships

```
1. Cache hit                           → réponse < 50ms
2. Phase 1 : partnerships.json         → toujours succès (pas de réseau)
3. Phase 2 : Google Sheets OK          → cache 24h → retourne
4. Phase 2 : Sheets échoue             → partnerships.json (fallback)
5. Frontend fetch échoue               → STATIC_PARTNERSHIPS (côté client)
```

#### 11.3 États de chargement dans les composants Vue

Les composants `SignalFeed.vue` et `PartnershipTracker.vue` gèrent trois états :

| État | UI |
|---|---|
| `loading: true` | Shimmer skeleton (défini dans PRD‑02/03) |
| `loading: false` + données (live ou fallback) | UI normale — l'utilisateur ne voit pas la différence |
| `loading: false` + aucune donnée | Message inline : "Could not load data. Try refreshing." |

> En pratique, un utilisateur ne devrait jamais voir le troisième état : les fallbacks statiques sont toujours embarqués dans le bundle.

---

### 12. Backlog JIRA

#### Vue d'ensemble

| Epic | Nom | Cartes | Estimation |
|---|---|---|---|
| E5 | Backend Scaffold | 3 | 2.5–3h |
| E6 | Signal Feed Integration | 4 | 4–5h |
| E7 | Partnership Integration | 2 | 2–2.5h |
| E8 | Frontend Wiring | 2 | 1.5–2h |

---

#### EPIC 5 — Backend Scaffold
> Service Express, cache, endpoint d'invalidation, fichiers de fallback

---

##### `AS-014` · Scaffold backend — Express, dotenv, node-cache, proxy Vite
**Type:** Setup · **Priorité:** P0 · **Estimation:** 1h · **Dépend de:** rien

**Description**
Créer le répertoire `backend/` avec un serveur Express fonctionnel. Configurer dotenv, node-cache, axios. Ajouter nodemon pour le dev. Créer les fichiers `.env.example`. Configurer le proxy Vite dans `frontend/vite.config.js`.

**Acceptance Criteria**
- [ ] `backend/` a son propre `package.json` avec les dépendances listées en §5.1
- [ ] `npm run dev` lance le serveur sur `:3001` avec nodemon, sans erreur console
- [ ] `GET /api/signals` retourne `[]` (placeholder vide, pas d'erreur)
- [ ] `GET /api/partnerships` retourne `[]` (placeholder vide, pas d'erreur)
- [ ] Vite proxifie `/api/*` vers `localhost:3001` en dev — `fetch('/api/signals')` depuis Vue atteint le backend
- [ ] `backend/.env.example` commité avec toutes les clés listées en §10.1, valeurs vides
- [ ] `frontend/.env.local.example` commité avec `VITE_API_BASE_URL=`
- [ ] `.env` et `.env.local` dans `.gitignore`

---

##### `AS-015` · Cache layer + endpoint d'invalidation manuelle
**Type:** Feature · **Priorité:** P1 · **Estimation:** 45min · **Dépend de:** AS-014

**Description**
Implémenter `backend/cache/store.js` avec `node-cache`. Wirer les TTL par ressource dans les routes (1h pour signals, 24h pour partnerships). Ajouter `DELETE /api/cache` avec auth par header secret.

**Acceptance Criteria**
- [ ] `cache.get()`, `cache.set()`, `cache.flushAll()` fonctionnent correctement dans les routes
- [ ] TTL signals : exactement 3600s
- [ ] TTL partnerships : exactement 86400s
- [ ] `DELETE /api/cache` avec `x-cache-secret` correct → 200 + `{ cleared: true, timestamp }`
- [ ] `DELETE /api/cache` sans header ou mauvais secret → 401 + `{ error: 'Unauthorized' }`
- [ ] `CACHE_SECRET` lu depuis `process.env.CACHE_SECRET`

---

##### `AS-016` · Fichiers de fallback — signals + partnerships
**Type:** Setup · **Priorité:** P0 · **Estimation:** 30min · **Dépend de:** rien (peut se faire en parallèle)

**Description**
Extraire les arrays hardcodées dans les composants Vue vers des fichiers de fallback dédiés — côté backend (JSON) et côté frontend (JS export). Ces fichiers sont le filet de sécurité de tout le système.

**Acceptance Criteria**
- [ ] `backend/data/signals.fallback.json` : 20 objets Signal valides (tous champs présents, enums corrects, `id` 1–20 sans doublon)
- [ ] `backend/data/partnerships.json` : 34 objets Partnership valides (tous champs présents, enums corrects)
- [ ] `frontend/src/data/signals.fallback.js` : exporte `STATIC_SIGNALS` (mêmes données)
- [ ] `frontend/src/data/partnerships.fallback.js` : exporte `STATIC_PARTNERSHIPS`
- [ ] Les composants Vue continuent de fonctionner sans régression après extraction
- [ ] Aucun array hardcodé ne subsiste dans les composants Vue

---

#### EPIC 6 — Signal Feed Integration
> Client NewsData.io, normaliseur, route, fallback GNews

---

##### `AS-017` · Client NewsData.io
**Type:** Feature · **Priorité:** P0 · **Estimation:** 1h · **Dépend de:** AS-014

**Description**
Implémenter `backend/services/newsdata.js` selon le code en §6.1. Prend une query string, appelle l'endpoint `/latest` de NewsData.io, retourne un tableau d'articles bruts filtrés (title + description requis).

**Acceptance Criteria**
- [ ] `fetchFromNewsdata(query)` retourne un tableau d'articles avec `title` et `description` présents
- [ ] Utilise `process.env.NEWSDATA_API_KEY`
- [ ] Params : `language: 'en'`, `category: 'technology,business'`, `size: 10`
- [ ] Timeout axios : 10 000ms
- [ ] Articles sans `title` ou `description` filtrés avant retour (defense programming)
- [ ] Erreur HTTP 4xx/5xx → throw avec message descriptif (le serveur ne crash pas)
- [ ] Timeout réseau → throw avec code `ETIMEDOUT` ou message lisible

---

##### `AS-018` · Normaliseur — article brut → Signal schema
**Type:** Feature · **Priorité:** P0 · **Estimation:** 2h · **Dépend de:** AS-017

**Description**
Implémenter `backend/services/normalizer.js` selon le code en §6.2. Toutes les fonctions : `normalizeArticle()`, `classifyArticle()`, `extractTags()`, `scoreImpact()`, `toRelativeTime()`, `guaranteeDistribution()`. Chaque Signal produit doit être conforme au schéma PRD‑02 §2.1.

**Acceptance Criteria**
- [ ] `normalizeArticle(article, id)` retourne un Signal valide pour tout article NewsData.io bien formé
- [ ] `classifyArticle()` retourne strictement `"OPPORTUNITY"`, `"THREAT"`, ou `"WATCH"` — rien d'autre
- [ ] `extractTags()` retourne un array contenant ≥1 de : `OEM`, `GenAI`, `EV`, `Dealership`
- [ ] `scoreImpact()` retourne strictement `"HIGH"`, `"MEDIUM"`, ou `"LOW"`
- [ ] `toRelativeTime()` retourne une chaîne lisible : `"Just now"`, `"2h ago"`, `"3d ago"`, `"1w ago"`
- [ ] `summary` tronqué à 200 caractères (PRD‑02 §2.2)
- [ ] `title` tronqué à 120 caractères
- [ ] `guaranteeDistribution(signals)` assure ≥2 signaux par classification (PRD‑02 §2.2)
- [ ] Aucune exception sur des articles avec champs optionnels manquants (`keywords`, `category`)

---

##### `AS-019` · Route `/api/signals` — multi-query, dédup, cache, fallbacks
**Type:** Feature · **Priorité:** P0 · **Estimation:** 1.5h · **Dépend de:** AS-015, AS-017, AS-018

**Description**
Implémenter `backend/routes/signals.js` selon le code en §6.3 : 5 queries parallèles, fusion, déduplication par URL, normalisation, validation distribution, cache, fallbacks en cascade.

**Acceptance Criteria**
- [ ] `GET /api/signals` retourne exactement 20 objets Signal avec schéma valide
- [ ] Les 5 queries s'exécutent en parallèle (`Promise.allSettled`)
- [ ] Déduplication par `article.link` (ou `article.url`) — pas de titre identique deux fois
- [ ] Cache hit : réponse sans appel NewsData.io, < 50ms
- [ ] Cache miss : appelle NewsData.io, normalise, valide, cache puis retourne
- [ ] Si NewsData.io totalement vide et `GNEWS_API_KEY` configuré → tente GNews
- [ ] Si tout échoue → retourne `signals.fallback.json` avec log `[signals] Using static fallback`
- [ ] Temps réponse cache miss < 8s (timeout total incluant les 5 queries)
- [ ] Aucune erreur non catchée dans tous les code paths

---

##### `AS-020` · Client GNews (fallback secondaire)
**Type:** Feature · **Priorité:** P2 · **Estimation:** 1h · **Dépend de:** AS-017

**Description**
Implémenter `backend/services/gnews.js` avec la même interface que `newsdata.js`. Utilisé uniquement quand NewsData.io échoue. Retourne `null` (sans lever d'exception) si `GNEWS_API_KEY` n'est pas configuré.

**Acceptance Criteria**
- [ ] `fetchFromGNews(query)` retourne des articles avec les mêmes champs que le normaliseur attend
- [ ] Retourne `null` sans exception si `process.env.GNEWS_API_KEY` est vide
- [ ] Erreur HTTP → throw avec message descriptif
- [ ] Champs GNews mappés vers le format normaliseur : `source.name → source_name`, `publishedAt → pubDate`, `url → link`
- [ ] Commentaire dans le code : "GNews free tier est dev-only, non commercial — ne jamais utiliser comme source primaire"

---

#### EPIC 7 — Partnership Integration
> Route statique (Phase 1) + client Google Sheets (Phase 2)

---

##### `AS-021` · Route `/api/partnerships` — Phase 1 + Phase 2 avec fallback
**Type:** Feature · **Priorité:** P0 · **Estimation:** 1.5h · **Dépend de:** AS-015, AS-016

**Description**
Implémenter `backend/routes/partnerships.js` selon le code en §7.1 et §7.2. Phase 1 : sert `partnerships.json` directement. Phase 2 : si `PARTNERSHIPS_SHEET_URL` est configuré, fetch et parse le CSV Google Sheets. Fallback sur JSON statique en cas d'erreur.

**Acceptance Criteria**
- [ ] `GET /api/partnerships` retourne exactement 34 objets Partnership avec schéma valide (PRD‑03 §2.1)
- [ ] **Phase 1** (sans `PARTNERSHIPS_SHEET_URL`) : sert `partnerships.json`, toujours succès, aucune erreur
- [ ] **Phase 2** (`PARTNERSHIPS_SHEET_URL` configuré) : fetch CSV, parse avec `csv-parse`, valide les enums
- [ ] Lignes avec `type` ou `region` invalides → rejetées silencieusement + `console.warn`
- [ ] Erreur de fetch → fallback `partnerships.json` + `console.error`
- [ ] Cache TTL : 86400s
- [ ] `DELETE /api/cache` invalide aussi le cache partnerships (flush global)

---

##### `AS-022` · Setup Google Sheets CMS + documentation
**Type:** Setup · **Priorité:** P2 · **Estimation:** 1h · **Dépend de:** AS-021

**Description**
Créer le Google Sheet template pour la gestion des partenariats. Pré-remplir avec les 34 partenariats. Publier en CSV. Documenter le workflow dans le README du backend.

**Acceptance Criteria**
- [ ] Google Sheet créé avec colonnes : `oem`, `tech`, `type`, `region`, `year`, `status`, `desc`
- [ ] Sheet pré-rempli avec les 34 partenariats de `partnerships.json`
- [ ] Sheet publié en CSV (Fichier → Partager → Publier sur le web → CSV)
- [ ] `PARTNERSHIPS_SHEET_URL` dans `backend/.env.example` avec l'URL correcte (format Google Sheets export)
- [ ] Commentaires sur les colonnes `type` et `region` listant les valeurs autorisées
- [ ] `backend/README.md` documente : comment mettre à jour le Sheet, comment invalider le cache, comment vérifier la prise en compte

---

#### EPIC 8 — Frontend Wiring
> Remplacement des arrays hardcodées par les services, gestion loading/error

---

##### `AS-023` · Services Vue — signalService.js + partnershipService.js
**Type:** Feature · **Priorité:** P0 · **Estimation:** 1h · **Dépend de:** AS-019, AS-021

**Description**
Créer les deux services selon le code en §6.4 et §7.3. Fonctions async, gestion des erreurs, retour du fallback statique en cas d'échec (jamais throw vers le composant).

**Acceptance Criteria**
- [ ] `fetchSignals()` appelle `GET ${BASE}/api/signals` et retourne `Signal[]`
- [ ] `fetchPartnerships()` appelle `GET ${BASE}/api/partnerships` et retourne `Partnership[]`
- [ ] Sur erreur : `console.warn` + retour du fallback statique (pas de throw)
- [ ] `VITE_API_BASE_URL` utilisé comme base URL (chaîne vide en dev avec proxy Vite)
- [ ] Aucune clé API dans le code frontend
- [ ] Services testables sans dépendance au DOM ou à Vue

---

##### `AS-024` · Wiring SignalFeed.vue + PartnershipTracker.vue
**Type:** Feature · **Priorité:** P0 · **Estimation:** 1h · **Dépend de:** AS-023

**Description**
Remplacer les imports d'arrays statiques dans les deux composants par des appels aux services. Ajouter la gestion des états `loading` (shimmer skeleton). `BriefGenerator.vue` reçoit les signaux via l'état global existant, pas un fetch dédié.

**Acceptance Criteria**
- [ ] `SignalFeed.vue` appelle `fetchSignals()` dans `onMounted`, rend le shimmer pendant le load
- [ ] `PartnershipTracker.vue` appelle `fetchPartnerships()` dans `onMounted`, rend le shimmer pendant le load
- [ ] État loaded : UI normale avec données live ou fallback transparent pour l'utilisateur
- [ ] Stats de `PartnershipTracker.vue` (PRD‑03 §3.2) calculées depuis `partnerships.value` — jamais hardcodées
- [ ] Aucun array `signals[]` ou `partnerships[]` hardcodé ne subsiste dans les composants Vue
- [ ] `BriefGenerator.vue` n'effectue pas de fetch dédié — il consomme les signaux via état global (PRD‑01 §9)
- [ ] Aucune erreur console en dev (`npm run dev`) et en build prod (`npm run build && npm run preview`)

---

### 13. Hors scope

- Mises à jour temps réel via WebSocket ou SSE
- Authentification sur le proxy backend
- Plans API payants (le design respecte les quotas free tier)
- Scraping de sites de news (approche API uniquement, conformité TOS)
- Analyse de sentiment (classification heuristique uniquement)
- Signaux multilingues (`language: en` systématique)
- Données historiques (articles récents uniquement)
- Proxy backend pour les appels Claude (Panel 3 reste client-side — PRD‑04)
- Toute modification des composants UI, du design system, ou des animations (PRD‑01 à 04)

---

### 14. Annexes

#### Annexe A — NewsData.io Quick Reference

```
Endpoint      : GET https://newsdata.io/api/1/latest
Auth          : ?apikey=YOUR_KEY

Paramètres :
  q           Keyword query (max 100 chars sur free tier)
  language    en
  category    technology,business
  size        10 (articles par requête)

Free tier :
  200 crédits/jour
  10 articles/crédit = 2 000 articles/jour max
  30 crédits / 15 min (rate limit)
  Usage commercial : ✅ AUTORISÉ

Champs utilisés :
  article_id  → déduplication
  title       → Signal.title
  source_name → Signal.source
  pubDate     → Signal.time (converti en relatif)
  description → Signal.summary
  keywords    → extraction des tags
  link        → déduplication
```

#### Annexe B — GNews Quick Reference

```
Endpoint      : GET https://gnews.io/api/v4/search
Auth          : ?token=YOUR_KEY

Paramètres :
  q           Keyword query
  lang        en
  max         10

Free tier :
  100 requêtes/jour
  Usage commercial : ❌ dev/test uniquement
  → Utiliser UNIQUEMENT comme fallback secondaire

Mapping vers le format normaliseur :
  title           → Signal.title
  source.name     → source_name
  publishedAt     → pubDate
  description     → Signal.summary
  url             → link (déduplication)
```

#### Annexe C — Vérification des quotas NewsData.io

| | Valeur |
|---|---|
| Queries par refresh | 5 |
| Crédits par refresh | 5 |
| TTL cache | 1h |
| Refreshes par jour | ≤ 24 |
| **Consommation max** | **120 crédits/jour** |
| Budget disponible | 200 crédits/jour |
| **Marge** | **~40%** |

Si la marge devient insuffisante : réduire à 3 queries ou passer TTL à 2h.

---

*Document : Mobility Signal Intelligence PRD‑05 — Data Integration Layer · root_ · hello@tryroot.io · tryroot.io*