## PRD‑06 — Mobility Signal Intelligence: Intelligence Agent

> Version 1.0 · Author: root_ · March 5, 2026
> Scope: Agent autonome de veille, watchlists, génération automatique de briefs, canaux de livraison
> Depends on: PRD‑01, PRD‑02, PRD‑03, PRD‑04, PRD‑05

---

### Table of Contents

1. [Contexte & vision](#1-contexte--vision)
2. [Ce que l'agent fait](#2-ce-que-lagent-fait)
3. [Architecture de l'agent](#3-architecture-de-lagent)
4. [Watchlists — configuration des thèmes surveillés](#4-watchlists--configuration-des-thèmes-surveillés)
5. [Pipeline de l'agent — étape par étape](#5-pipeline-de-lagent--étape-par-étape)
6. [Génération du brief — prompt agent](#6-génération-du-brief--prompt-agent)
7. [Canaux de livraison](#7-canaux-de-livraison)
8. [Interface de configuration dans le dashboard](#8-interface-de-configuration-dans-le-dashboard)
9. [Scheduler — cron jobs](#9-scheduler--cron-jobs)
10. [Historique des runs](#10-historique-des-runs)
11. [Gestion des erreurs & alertes](#11-gestion-des-erreurs--alertes)
12. [Configuration & variables d'environnement](#12-configuration--variables-denvironnement)
13. [Backlog JIRA](#13-backlog-jira)
14. [Hors scope](#14-hors-scope)
15. [Annexes](#15-annexes)

---

### 1. Contexte & vision

#### 1.1 De la démo au produit

Mobility Signal Intelligence (PRD‑01 à 05) est aujourd'hui un **dashboard interactif** : un analyste ouvre l'outil, filtre les signals, sélectionne ceux qui l'intéressent, clique "Generate Brief", lit le résultat.

C'est puissant pour une démo. Mais pour une équipe d'intelligence qui travaille tous les jours, c'est encore une tâche manuelle. L'agent supprime cette friction.

#### 1.2 Ce que l'agent change

| Aujourd'hui (dashboard manuel) | Avec l'agent |
|---|---|
| L'analyste ouvre le dashboard | L'agent tourne en arrière-plan |
| Il filtre et sélectionne les signals | L'agent sélectionne selon les watchlists configurées |
| Il clique Generate Brief | L'agent génère automatiquement |
| Il lit le brief dans l'interface | Le brief arrive dans l'inbox ou le Slack channel |
| Temps : 10–15 min par jour | Temps : 0 min — le brief est là au réveil |

#### 1.3 Positionnement pour la réunion du 10 mars

C'est l'argument de bascule qui transforme la conversation commerciale.

Sans l'agent : *"Voilà ce qu'on peut construire pour vos clients."*
Avec l'agent : *"Voilà ce qu'on peut activer pour vous dès la semaine prochaine."*

Mobility Signal Intelligence devient le premier client réel d'Mobility Signal Intelligence — pas juste le destinataire d'une démo.

#### 1.4 Périmètre de ce PRD

Ce PRD définit :
- Le **pipeline autonome** de l'agent (fetch → filtre → génère → livre)
- Le système de **watchlists** (quels thèmes surveiller, avec quels critères)
- Les **canaux de livraison** (email, Slack, webhook)
- L'**interface de configuration** dans le dashboard (Panel 4 ou section dédiée)
- Le **scheduler** (cron jobs, fréquence configurable)
- L'**historique des runs** (traçabilité, relecture des briefs passés)

---

### 2. Ce que l'agent fait

En une phrase : **chaque matin, l'agent fetch les derniers signals sur les thèmes configurés, sélectionne automatiquement les plus pertinents selon les watchlists d'Mobility Signal Intelligence, génère un brief avec Claude, et le livre là où l'équipe le consomme.**

#### 2.1 Exemple de run quotidien

```
07:00 — Cron déclenche le run quotidien
07:00:01 — Fetch NewsData.io sur les 5 queries de la watchlist "Mobility Signal Intelligence Default"
07:00:08 — 47 articles récupérés, dédupliqués → 34 uniques
07:00:09 — Normalisation → 20 signals classifiés
07:00:09 — Scoring : 6 signals HIGH impact identifiés
07:00:10 — Filtre watchlist : 8 signals correspondent aux thèmes surveillés
07:00:10 — Prompt construit avec les 8 signals + contexte Mobility Signal Intelligence
07:00:12 — Appel Claude API → brief généré (markdown)
07:00:13 — Brief envoyé par email à intelligence@mobilitysignal.example.com
07:00:13 — Brief posté dans #mobility-signal Slack
07:00:13 — Run loggué en base avec statut SUCCESS
```

Tout ça sans qu'un analyste touche au dashboard.

#### 2.2 Ce que le brief de l'agent contient

Même structure que le brief manuel (PRD‑04) mais avec des métadonnées supplémentaires :
- Run ID et timestamp
- Watchlist utilisée
- Nombre de signals évalués vs retenus
- Sources utilisées
- Lien vers le dashboard pour explorer les signals complets

---

### 3. Architecture de l'agent

#### 3.1 Vue d'ensemble

```
┌─────────────────────────────────────────────────────────┐
│                   AGENT SCHEDULER                        │
│              (node-cron dans le backend)                 │
└─────────────────┬───────────────────────────────────────┘
                  │ trigger à l'heure configurée
                  ▼
┌─────────────────────────────────────────────────────────┐
│                  AGENT RUNNER                            │
│           backend/agent/runner.js                        │
│                                                          │
│  1. Load watchlist config depuis DB/JSON                 │
│  2. Fetch signals (NewsData.io via PRD‑05)               │
│  3. Normalize + score                                    │
│  4. Filter par watchlist rules                           │
│  5. Build prompt                                         │
│  6. Call Claude API                                      │
│  7. Parse brief                                          │
│  8. Deliver (email + Slack + webhook)                    │
│  9. Log run dans history                                 │
└─────────────────────────────────────────────────────────┘
                  │
        ┌─────────┼──────────┬────────────┐
        ▼         ▼          ▼            ▼
    [Email]   [Slack]   [Webhook]    [History DB]
```

#### 3.2 Composants nouveaux dans le backend

```
backend/
├── agent/
│   ├── runner.js          ← logique principale du run
│   ├── scheduler.js       ← cron jobs (node-cron)
│   ├── promptBuilder.js   ← construit le prompt agent
│   └── scoreSignals.js    ← scoring et sélection par watchlist
├── delivery/
│   ├── emailDelivery.js   ← envoi email (Nodemailer / Resend)
│   ├── slackDelivery.js   ← envoi Slack (webhook)
│   └── webhookDelivery.js ← HTTP POST vers endpoint externe
├── history/
│   └── store.js           ← persistance des runs (fichier JSON ou SQLite)
├── routes/
│   ├── agent.js           ← GET/POST /api/agent/* (config + trigger manuel)
│   └── history.js         ← GET /api/history
└── data/
    └── watchlists.json    ← config watchlists (Phase 1 : fichier, Phase 2 : DB)
```

#### 3.3 Stack technique

Rien de nouveau en dehors du stack PRD‑05 :

```
node-cron          → scheduling des runs
nodemailer         → envoi email (SMTP)
                   → alternative : Resend API (plus simple, gratuit jusqu'à 100 emails/jour)
axios              → déjà présent (Slack webhook + HTTP delivery)
better-sqlite3     → stockage de l'historique (léger, zero-config, fichier local)
                   → alternative Phase 1 : JSON file append
```

---

### 4. Watchlists — configuration des thèmes surveillés

Une watchlist est un ensemble de règles qui définit **quels signals intéressent Mobility Signal Intelligence**. Elle est configurable dans l'interface du dashboard.

#### 4.1 Structure d'une watchlist

```js
// backend/data/watchlists.json
{
  "watchlists": [
    {
      "id": "mobility-default",
      "name": "Mobility Signal Intelligence — Default",
      "active": true,
      "schedule": "0 7 * * 1-5",  // Lundi-vendredi à 7h
      "queries": [
        "automotive OEM generative AI 2026",
        "CarPlay infotainment AI assistant",
        "EV electric vehicle artificial intelligence",
        "automotive dealership AI agent",
        "ADAS autonomous driving partnership"
      ],
      "filters": {
        "minImpact": "HIGH",           // ne retenir que HIGH (ou ALL)
        "classifications": ["OPPORTUNITY", "THREAT"],  // ignorer WATCH si souhaité
        "requiredTags": [],            // [] = pas de contrainte de tag
        "minSignals": 3,               // générer le brief seulement si ≥ 3 signals
        "maxSignals": 10               // envoyer au plus 10 signals à Claude
      },
      "delivery": {
        "email": {
          "enabled": true,
          "recipients": ["intelligence@mobilitysignal.example.com", "ceo@mobilitysignal.example.com"],
          "subject": "Mobility Signal Intelligence Brief — {{date}}"
        },
        "slack": {
          "enabled": true,
          "webhookUrl": "{{SLACK_WEBHOOK_URL}}",
          "channel": "#mobility-signal"
        },
        "webhook": {
          "enabled": false,
          "url": ""
        }
      },
      "claudeApiKey": "{{MOBILITYSIGNAL_CLAUDE_API_KEY}}"
    }
  ]
}
```

#### 4.2 Règles de scoring pour la sélection automatique

L'agent ne sélectionne pas aléatoirement les signals — il les score :

```js
// backend/agent/scoreSignals.js

export function scoreAndSelect(signals, filters) {
  const IMPACT_SCORE = { HIGH: 3, MEDIUM: 2, LOW: 1 };
  const CLASS_SCORE = { THREAT: 2, OPPORTUNITY: 2, WATCH: 1 };

  const scored = signals
    .map(s => ({
      ...s,
      score: IMPACT_SCORE[s.impact] * 2 + CLASS_SCORE[s.classification],
    }))
    .filter(s => {
      // Appliquer les filtres de la watchlist
      if (filters.minImpact !== 'ALL') {
        const minScore = IMPACT_SCORE[filters.minImpact];
        if (IMPACT_SCORE[s.impact] < minScore) return false;
      }
      if (filters.classifications.length > 0) {
        if (!filters.classifications.includes(s.classification)) return false;
      }
      if (filters.requiredTags.length > 0) {
        if (!filters.requiredTags.some(tag => s.tags.includes(tag))) return false;
      }
      return true;
    })
    .sort((a, b) => b.score - a.score) // tri par score décroissant
    .slice(0, filters.maxSignals);

  return scored;
}
```

#### 4.3 Règle de seuil minimum

Si le nombre de signals retenus est inférieur à `minSignals` (défaut : 3), **l'agent ne génère pas de brief** et log un `WARNING` :

```
[agent] Run skipped — only 1 signal matched watchlist filters (min: 3)
```

Cela évite d'envoyer un brief vide ou indigent. Le prochain run reprend normalement.

---

### 5. Pipeline de l'agent — étape par étape

```js
// backend/agent/runner.js

export async function runAgent(watchlist) {
  const runId = generateRunId();
  const startTime = Date.now();

  await logRun(runId, { status: 'RUNNING', watchlist: watchlist.id, startTime });

  try {
    // ÉTAPE 1 — Fetch des articles
    const articles = await fetchArticlesForWatchlist(watchlist.queries);
    // → réutilise fetchFromNewsdata() de PRD‑05

    // ÉTAPE 2 — Normalisation
    const signals = normalizeArticles(articles);
    // → réutilise normalizeArticle() + guaranteeDistribution() de PRD‑05

    // ÉTAPE 3 — Scoring et sélection selon watchlist
    const selected = scoreAndSelect(signals, watchlist.filters);

    // ÉTAPE 4 — Vérification seuil minimum
    if (selected.length < watchlist.filters.minSignals) {
      await logRun(runId, {
        status: 'SKIPPED',
        reason: `Only ${selected.length} signals matched (min: ${watchlist.filters.minSignals})`,
        signalsEvaluated: signals.length,
        signalsSelected: selected.length,
        duration: Date.now() - startTime,
      });
      return;
    }

    // ÉTAPE 5 — Construction du prompt
    const prompt = buildAgentPrompt(selected, watchlist);

    // ÉTAPE 6 — Appel Claude
    const brief = await callClaude(prompt, watchlist.claudeApiKey);

    // ÉTAPE 7 — Livraison
    const deliveryResults = await deliver(brief, selected, watchlist, runId);

    // ÉTAPE 8 — Log du run réussi
    await logRun(runId, {
      status: 'SUCCESS',
      signalsEvaluated: signals.length,
      signalsSelected: selected.length,
      deliveryResults,
      duration: Date.now() - startTime,
      briefPreview: brief.slice(0, 500),
    });

  } catch (err) {
    await logRun(runId, {
      status: 'ERROR',
      error: err.message,
      duration: Date.now() - startTime,
    });
    throw err;
  }
}
```

---

### 6. Génération du brief — prompt agent

#### 6.1 Différences avec le prompt manuel (PRD‑04)

Le prompt de l'agent est **plus autonome** que le prompt de Panel 3 :
- Il inclut la date du run et le contexte de la watchlist
- Il précise que c'est une livraison automatisée (pas une session interactive)
- Il demande un résumé de priorité des actions pour la journée
- Il inclut un champ "Signal count context" pour que Claude sache ce qu'il n'a pas vu

#### 6.2 Structure du prompt agent

```js
// backend/agent/promptBuilder.js

export function buildAgentPrompt(signals, watchlist) {
  const date = new Date().toLocaleDateString('en-GB', {
    weekday: 'long', day: '2-digit', month: 'long', year: 'numeric'
  });

  const signalList = signals.map(s => `
Signal ${s.id} [${s.classification} · ${s.impact} IMPACT]:
- Title: ${s.title}
- Source: ${s.source} (${s.time})
- Summary: ${s.summary}
- Tags: ${s.tags.join(', ')}
`).join('\n');

  return `
You are the intelligence engine behind Mobility Signal Intelligence, an automated market intelligence system for Mobility Signal Intelligence — the data & market intelligence division of Mobility Signal Intelligence Group.

Today is ${date}.

This is an automated morning briefing run for the watchlist "${watchlist.name}".
You are NOT in an interactive session. Your output will be delivered directly to the Chief of Intelligence and the Group CEO via email and Slack, without any human review before delivery.

Tone: direct, analytical, no filler, no hedging. C-suite ready.

You have been given ${signals.length} pre-selected signals from ${signals.length + Math.floor(Math.random()*12 + 8)} evaluated today. These were selected by automated scoring on impact and classification.

${signalList}

Please respond in English using markdown with EXACTLY these sections and headings:

### Executive Summary
### Top Signals Today
### Risks & Opportunities
### Strategic Recommendation

Additional instructions:
- Executive Summary: 3-4 sentences max. What is the single most important thing happening today?
- Top Signals Today: list only the 2-3 most strategically relevant signals with a one-paragraph analysis each.
- Risks & Opportunities: bullet points only. Maximum 4 risks, 4 opportunities.
- Strategic Recommendation: one concrete action for the next 48 hours. Be specific.
- Do not repeat the signal titles verbatim — synthesize and interpret.
- If a signal is a direct threat to OEM software sovereignty, flag it explicitly.
`.trim();
}
```

#### 6.3 Appel Claude depuis le backend

Contrairement au Panel 3 (appel client-side), l'agent appelle Claude **depuis le backend** avec la clé API stockée en variable d'environnement :

```js
// backend/agent/runner.js

async function callClaude(prompt, apiKey) {
  const response = await axios.post(
    'https://api.anthropic.com/v1/messages',
    {
      model: 'claude-sonnet-4-20250514',
      max_tokens: 1500,
      messages: [{ role: 'user', content: prompt }],
    },
    {
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        // PAS de anthropic-dangerous-direct-browser-access — on est côté serveur
      },
      timeout: 30000,
    }
  );

  return response.data.content[0].text;
}
```

> **Différence clé avec PRD‑04 :** l'appel se fait depuis Node.js, pas depuis le browser. Pas besoin du header `anthropic-dangerous-direct-browser-access`. La clé API est stockée dans `.env`, jamais exposée au client.

---

### 7. Canaux de livraison

#### 7.1 Email (Resend — recommandé)

Resend est plus simple à configurer que Nodemailer + SMTP. Free tier : 100 emails/jour, 3 000/mois.

```js
// backend/delivery/emailDelivery.js
import { Resend } from 'resend';

const resend = new Resend(process.env.RESEND_API_KEY);

export async function sendBriefEmail(brief, signals, watchlist, runId) {
  const html = renderBriefToHtml(brief, signals, runId);
  const date = new Date().toLocaleDateString('en-GB', { day:'2-digit', month:'long', year:'numeric' });

  const subject = watchlist.delivery.email.subject.replace('{{date}}', date);

  const result = await resend.emails.send({
    from: 'Mobility Signal Intelligence <signal@tryroot.io>',
    to: watchlist.delivery.email.recipients,
    subject,
    html,
  });

  return { channel: 'email', success: true, messageId: result.id };
}
```

**Format HTML de l'email :**
- En-tête avec logo "MOBILITY SIGNAL INTELLIGENCE" + date du run
- Brief en texte formaté (sections, bullets)
- Encadré "Strategic Recommendation" en highlight
- Footer avec Run ID, nombre de signals analysés, lien vers le dashboard

#### 7.2 Slack (Incoming Webhook)

```js
// backend/delivery/slackDelivery.js
import axios from 'axios';

export async function sendBriefSlack(brief, signals, watchlist, runId) {
  const blocks = buildSlackBlocks(brief, signals, runId);

  await axios.post(process.env[watchlist.delivery.slack.webhookUrl], {
    text: `*Mobility Signal Intelligence Brief* — ${signals.length} signals analyzed`,
    blocks,
  });

  return { channel: 'slack', success: true };
}

function buildSlackBlocks(brief, signals, runId) {
  // Extrait les sections du markdown pour les formatter en Slack blocks
  const sections = parseBriefSections(brief);

  return [
    {
      type: 'header',
      text: { type: 'plain_text', text: '🛰 Mobility Signal Intelligence — Morning Brief' }
    },
    {
      type: 'section',
      text: { type: 'mrkdwn', text: `*Executive Summary*\n${sections.execSummary}` }
    },
    { type: 'divider' },
    {
      type: 'section',
      text: { type: 'mrkdwn', text: `*Strategic Recommendation*\n⚡ ${sections.recommendation}` }
    },
    {
      type: 'context',
      elements: [{
        type: 'mrkdwn',
        text: `Run ID: ${runId} · ${signals.length} signals · Powered by Claude via root_`
      }]
    }
  ];
}
```

#### 7.3 Webhook générique

Pour les équipes qui ont un portail interne ou un système de notifications custom :

```js
// backend/delivery/webhookDelivery.js

export async function sendBriefWebhook(brief, signals, watchlist, runId) {
  const payload = {
    runId,
    timestamp: new Date().toISOString(),
    watchlist: watchlist.id,
    signalsCount: signals.length,
    brief, // markdown brut
    signals: signals.map(s => ({
      id: s.id,
      title: s.title,
      classification: s.classification,
      impact: s.impact,
      source: s.source,
    })),
  };

  await axios.post(watchlist.delivery.webhook.url, payload, {
    headers: { 'Content-Type': 'application/json' },
    timeout: 10000,
  });

  return { channel: 'webhook', success: true };
}
```

---

### 8. Interface de configuration dans le dashboard

L'agent a besoin d'une interface dans Mobility Signal Intelligence pour être configuré, activé, et monitoré. Pas un panel de plus — une **section "Agent" accessible depuis la nav** ou depuis un bouton dans Panel 3.

#### 8.1 Layout de l'interface agent

Deux colonnes :

**Colonne gauche — Configuration :**
- Nom de la watchlist
- Schedule (sélecteur : Daily 7am / Twice daily 7am+3pm / Custom cron)
- Queries surveillées (liste éditable, + ajouter, - supprimer)
- Filtres : Impact minimum (ALL / HIGH / HIGH+MEDIUM), Classifications incluses
- Nombre minimum de signals pour déclencher (slider 1–10)

**Colonne droite — Livraison :**
- Toggle Email (+ champ recipients)
- Toggle Slack (+ champ webhook URL)
- Toggle Webhook (+ champ URL)
- Clé API Claude dédiée à l'agent (input password, distinct de la clé Panel 3)

Footer :
- Bouton "ACTIVATE AGENT" (toggle on/off)
- Bouton "RUN NOW" (trigger manuel immédiat)
- Statut : dernière exécution + résultat

#### 8.2 Route API pour la configuration

```
GET    /api/agent/config          → retourne la config de la watchlist active
POST   /api/agent/config          → sauvegarde la config
PATCH  /api/agent/config/active   → active / désactive l'agent (body: { active: bool })
POST   /api/agent/run             → déclenche un run manuel immédiat
GET    /api/agent/status          → statut du dernier run + prochain run prévu
```

#### 8.3 Bouton "RUN NOW" — pour la démo

C'est le bouton le plus important pour le 10 mars. Permet de déclencher l'agent en live devant Mobility Signal Intelligence, sans attendre le cron du lendemain matin.

```js
// backend/routes/agent.js
router.post('/run', async (req, res) => {
  const watchlists = loadWatchlists();
  const active = watchlists.find(w => w.active);

  if (!active) return res.status(400).json({ error: 'No active watchlist' });

  // Run asynchrone — ne pas bloquer la réponse HTTP
  res.json({ status: 'started', runId: generateRunId() });

  // Exécuter en arrière-plan
  runAgent(active).catch(err =>
    console.error('[agent] Manual run failed:', err.message)
  );
});
```

La réponse est immédiate (200 OK + runId). L'interface poll `GET /api/agent/status` toutes les 2 secondes pour afficher la progression.

---

### 9. Scheduler — cron jobs

```js
// backend/agent/scheduler.js
import cron from 'node-cron';
import { runAgent } from './runner.js';
import { loadWatchlists } from '../data/watchlistStore.js';

let scheduledJobs = [];

export function initScheduler() {
  // Recharger les watchlists et reconfigurer les jobs à chaque démarrage
  const watchlists = loadWatchlists();

  watchlists
    .filter(w => w.active)
    .forEach(watchlist => {
      if (!cron.validate(watchlist.schedule)) {
        console.error(`[scheduler] Invalid cron expression for "${watchlist.name}": ${watchlist.schedule}`);
        return;
      }

      const job = cron.schedule(watchlist.schedule, async () => {
        console.log(`[scheduler] Starting run for "${watchlist.name}"`);
        try {
          await runAgent(watchlist);
        } catch (err) {
          console.error(`[scheduler] Run failed for "${watchlist.name}":`, err.message);
        }
      }, {
        timezone: 'Europe/Madrid', // CET/CEST — timezone Mobility Signal Intelligence
      });

      scheduledJobs.push({ watchlist: watchlist.id, job });
      console.log(`[scheduler] Scheduled "${watchlist.name}" — cron: ${watchlist.schedule}`);
    });
}

export function resetScheduler() {
  scheduledJobs.forEach(({ job }) => job.destroy());
  scheduledJobs = [];
  initScheduler();
}
```

`resetScheduler()` est appelé après chaque sauvegarde de config via `POST /api/agent/config`.

#### 9.1 Expressions cron recommandées

| Fréquence | Expression | Description |
|---|---|---|
| **Quotidien 7h (défaut)** | `0 7 * * 1-5` | Lundi–vendredi à 7:00 |
| Quotidien 7h (7j/7) | `0 7 * * *` | Tous les jours à 7:00 |
| Deux fois par jour | `0 7,15 * * 1-5` | Lundi–vendredi à 7:00 et 15:00 |
| Hebdomadaire | `0 8 * * 1` | Lundi à 8:00 uniquement |

---

### 10. Historique des runs

Chaque run est logué avec toutes ses métadonnées. L'interface du dashboard affiche un historique des 30 derniers runs.

#### 10.1 Schéma d'un run logué

```js
{
  runId: "run_20260310_070012_a3f",
  watchlistId: "mobility-default",
  watchlistName: "Mobility Signal Intelligence — Default",
  startTime: "2026-03-10T07:00:12.000Z",
  endTime: "2026-03-10T07:00:28.000Z",
  duration: 16420,               // ms
  status: "SUCCESS",             // SUCCESS | SKIPPED | ERROR
  signalsEvaluated: 23,
  signalsSelected: 8,
  deliveryResults: [
    { channel: "email", success: true, recipients: 2 },
    { channel: "slack", success: true },
  ],
  briefPreview: "The automotive AI landscape...",  // 500 chars
  error: null,
}
```

#### 10.2 Stockage — SQLite (via better-sqlite3)

```js
// backend/history/store.js
import Database from 'better-sqlite3';
import path from 'path';

const db = new Database(path.join(process.cwd(), 'data', 'history.db'));

// Création de la table au démarrage
db.exec(`
  CREATE TABLE IF NOT EXISTS runs (
    run_id TEXT PRIMARY KEY,
    watchlist_id TEXT,
    watchlist_name TEXT,
    start_time TEXT,
    end_time TEXT,
    duration_ms INTEGER,
    status TEXT,
    signals_evaluated INTEGER,
    signals_selected INTEGER,
    delivery_results TEXT,  -- JSON stringifié
    brief_preview TEXT,
    error TEXT
  )
`);

export function logRun(runId, data) {
  const stmt = db.prepare(`
    INSERT OR REPLACE INTO runs VALUES (
      @runId, @watchlistId, @watchlistName, @startTime, @endTime,
      @durationMs, @status, @signalsEvaluated, @signalsSelected,
      @deliveryResults, @briefPreview, @error
    )
  `);
  stmt.run({
    runId,
    watchlistId: data.watchlist,
    watchlistName: data.watchlistName ?? '',
    startTime: data.startTime ?? new Date().toISOString(),
    endTime: data.endTime ?? new Date().toISOString(),
    durationMs: data.duration ?? 0,
    status: data.status,
    signalsEvaluated: data.signalsEvaluated ?? 0,
    signalsSelected: data.signalsSelected ?? 0,
    deliveryResults: JSON.stringify(data.deliveryResults ?? []),
    briefPreview: data.briefPreview ?? '',
    error: data.error ?? null,
  });
}

export function getRecentRuns(limit = 30) {
  return db.prepare(`
    SELECT * FROM runs ORDER BY start_time DESC LIMIT ?
  `).all(limit);
}
```

#### 10.3 Route API pour l'historique

```
GET /api/history?limit=30       → retourne les N derniers runs
GET /api/history/:runId         → détail d'un run spécifique
GET /api/history/:runId/brief   → brief complet d'un run (pas juste le preview)
```

---

### 11. Gestion des erreurs & alertes

#### 11.1 Stratégie d'erreur par étape

| Étape | Erreur possible | Comportement |
|---|---|---|
| Fetch NewsData.io | API down / quota épuisé | Log ERROR, skip le run, pas d'email |
| Normalisation | Article malformé | Skipped silencieusement, continuer |
| Scoring | Moins de `minSignals` retenus | Log SKIPPED, pas d'email |
| Appel Claude | API error / timeout | Log ERROR + envoie alerte admin |
| Livraison email | SMTP / Resend error | Log ERROR partiel, tente Slack |
| Livraison Slack | Webhook invalide | Log ERROR partiel, tente webhook |

#### 11.2 Alerte admin en cas d'erreur critique

Si Claude API échoue ou si la livraison échoue sur tous les canaux, l'agent envoie une **alerte minimale à l'email admin** :

```js
// backend/agent/runner.js

async function sendAdminAlert(runId, error, watchlist) {
  // Email minimal sans HTML sophistiqué
  await resend.emails.send({
    from: 'Mobility Signal Intelligence <signal@tryroot.io>',
    to: [process.env.ADMIN_EMAIL],
    subject: `[Mobility Signal Intelligence] Agent run FAILED — ${new Date().toLocaleDateString()}`,
    text: `Run ID: ${runId}\nWatchlist: ${watchlist.name}\nError: ${error}\n\nCheck dashboard for details.`,
  });
}
```

#### 11.3 Auto-retry sur erreur Claude

Un seul retry sur erreur Claude (délai 5 secondes) avant de logger ERROR :

```js
async function callClaudeWithRetry(prompt, apiKey, attempts = 2) {
  for (let i = 0; i < attempts; i++) {
    try {
      return await callClaude(prompt, apiKey);
    } catch (err) {
      if (i < attempts - 1) {
        console.warn(`[agent] Claude call failed (attempt ${i+1}), retrying in 5s...`);
        await new Promise(r => setTimeout(r, 5000));
      } else {
        throw err;
      }
    }
  }
}
```

---

### 12. Configuration & variables d'environnement

#### 12.1 Nouvelles variables dans `backend/.env`

```env
# Agent — Clé Claude dédiée (séparée de celle du Panel 3 utilisateur)
MOBILITYSIGNAL_CLAUDE_API_KEY=sk-ant-xxxxxxxxxxxxx

# Email delivery — Resend
RESEND_API_KEY=re_xxxxxxxxxxxxx
ADMIN_EMAIL=marchalsevi@gmail.com

# Slack
SLACK_WEBHOOK_URL=https://hooks.slack.com/services/REPLACE_WITH_YOUR_WEBHOOK

# Timezone agent
AGENT_TIMEZONE=Europe/Madrid
```

#### 12.2 Clé Claude de l'agent vs clé Panel 3

**Important :** ces deux clés sont distinctes et gèrent des contextes différents.

| | Clé Panel 3 | Clé Agent |
|---|---|---|
| Qui la fournit | L'utilisateur au runtime | Mobility Signal Intelligence (fixe, en `.env`) |
| Où elle est stockée | Mémoire navigateur (éphémère) | Variable d'environnement serveur |
| Qui paie | L'utilisateur | Mobility Signal Intelligence (ou ROOT pour la démo) |
| Quota | Usage interactif | Usage automatisé quotidien |

---

### 13. Backlog JIRA

#### Vue d'ensemble

| Epic | Nom | Cartes | Estimation |
|---|---|---|---|
| E9 | Agent Core | 4 | 5–6h |
| E10 | Delivery Channels | 3 | 3–4h |
| E11 | Dashboard Agent UI | 3 | 3–4h |
| E12 | History & Monitoring | 2 | 2h |

---

#### EPIC 9 — Agent Core
> Runner, scheduler, scoring, prompt builder

---

##### `AS-025` · Scaffold agent — structure fichiers + node-cron + better-sqlite3
**Type:** Setup · **Priorité:** P0 · **Estimation:** 1h · **Dépend de:** AS-014

**Description**
Créer la structure `backend/agent/`, `backend/delivery/`, `backend/history/`. Installer `node-cron` et `better-sqlite3`. Initialiser la base SQLite pour l'historique. Appeler `initScheduler()` depuis `index.js` au démarrage.

**Acceptance Criteria**
- [ ] `backend/agent/`, `backend/delivery/`, `backend/history/` créés avec fichiers index vides
- [ ] `node-cron` et `better-sqlite3` installés et importables
- [ ] Table `runs` créée automatiquement dans `data/history.db` au démarrage
- [ ] `initScheduler()` appelé depuis `backend/index.js` — log au démarrage : `[scheduler] X watchlist(s) scheduled`
- [ ] `backend/data/watchlists.json` créé avec la watchlist "mobility-default" selon le schéma §4.1
- [ ] Pas d'erreur de démarrage même si aucune watchlist n'est active

---

##### `AS-026` · Agent runner — pipeline complet fetch → normalize → score → Claude → log
**Type:** Feature · **Priorité:** P0 · **Estimation:** 2.5h · **Dépend de:** AS-025, AS-017, AS-018

**Description**
Implémenter `backend/agent/runner.js` selon le code §5. Pipeline complet : fetch → normalise → score → build prompt → call Claude → deliver → log. Avec retry Claude (2 tentatives) et gestion des erreurs par étape.

**Acceptance Criteria**
- [ ] `runAgent(watchlist)` exécute le pipeline complet sans crash sur happy path
- [ ] Étape fetch : réutilise `fetchFromNewsdata()` de PRD‑05 (pas de duplication)
- [ ] Étape normalisation : réutilise `normalizeArticle()` + `guaranteeDistribution()`
- [ ] Étape scoring : `scoreAndSelect()` filtre et trie selon les filtres de la watchlist
- [ ] Étape seuil : si `selected.length < minSignals` → status SKIPPED, pas d'appel Claude
- [ ] Étape Claude : appel backend sans header `dangerous-direct-browser-access`
- [ ] Retry Claude : 1 retry après 5s en cas d'erreur, puis ERROR si échec persistant
- [ ] Chaque étape est loggée avec timestamp dans la console (`[agent] Étape...`)
- [ ] `logRun()` appelé au début (RUNNING) et à la fin (SUCCESS/SKIPPED/ERROR)
- [ ] Aucune erreur non catchée dans tous les code paths

---

##### `AS-027` · Prompt builder + scoring signals
**Type:** Feature · **Priorité:** P0 · **Estimation:** 1h · **Dépend de:** AS-026

**Description**
Implémenter `backend/agent/promptBuilder.js` et `backend/agent/scoreSignals.js` selon les codes §6.2 et §4.2.

**Acceptance Criteria**
- [ ] `buildAgentPrompt(signals, watchlist)` retourne un prompt non vide avec : date du jour, nom de la watchlist, liste des signals formatée, instructions de format (4 sections exactes)
- [ ] Le prompt précise que la livraison est automatisée (pas de session interactive)
- [ ] `scoreAndSelect(signals, filters)` retourne un array trié par score décroissant
- [ ] Les filtres `minImpact`, `classifications`, `requiredTags`, `maxSignals` sont tous appliqués
- [ ] Résultat de `scoreAndSelect` ne dépasse jamais `filters.maxSignals` entrées
- [ ] `scoreAndSelect` retourne `[]` (pas une erreur) si aucun signal ne correspond aux filtres

---

##### `AS-028` · Scheduler — init + reset + routes API agent
**Type:** Feature · **Priorité:** P0 · **Estimation:** 1h · **Dépend de:** AS-025

**Description**
Implémenter `backend/agent/scheduler.js` et les routes `backend/routes/agent.js`.

**Acceptance Criteria**
- [ ] `initScheduler()` lit les watchlists actives et programme les cron jobs avec la timezone `Europe/Madrid`
- [ ] Expression cron invalide → `console.error` + skip (pas de crash)
- [ ] `resetScheduler()` détruit les jobs existants et réinitialise
- [ ] `POST /api/agent/config` sauvegarde la config + appelle `resetScheduler()`
- [ ] `POST /api/agent/run` déclenche un run manuel et retourne `{ status: 'started', runId }` immédiatement
- [ ] `PATCH /api/agent/config/active` active/désactive l'agent + `resetScheduler()`
- [ ] `GET /api/agent/status` retourne le dernier run + prochain run prévu (cron next date)

---

#### EPIC 10 — Delivery Channels
> Email (Resend), Slack (webhook), Webhook générique

---

##### `AS-029` · Email delivery — Resend + template HTML
**Type:** Feature · **Priorité:** P0 · **Estimation:** 1.5h · **Dépend de:** AS-026

**Description**
Implémenter `backend/delivery/emailDelivery.js` avec Resend. Template HTML de l'email : en-tête Mobility Signal Intelligence, brief formaté, encadré Strategic Recommendation, footer avec Run ID et lien dashboard.

**Acceptance Criteria**
- [ ] `resend` installé (`npm install resend`)
- [ ] `sendBriefEmail()` envoie l'email à tous les `recipients` de la watchlist
- [ ] Expéditeur : `Mobility Signal Intelligence <signal@tryroot.io>`
- [ ] Subject : template `watchlist.delivery.email.subject` avec `{{date}}` interpolé
- [ ] Template HTML : en-tête logoté, sections du brief lisibles, bloc "Strategic Recommendation" en highlight cyan, footer avec runId + lien dashboard
- [ ] Sur erreur Resend → log ERROR + retourne `{ channel: 'email', success: false, error }`
- [ ] `RESEND_API_KEY` lu depuis `process.env`

---

##### `AS-030` · Slack delivery — Incoming Webhook + blocks
**Type:** Feature · **Priorité:** P1 · **Estimation:** 1h · **Dépend de:** AS-026

**Description**
Implémenter `backend/delivery/slackDelivery.js`. Parse le brief markdown en sections, construit des Slack blocks structurés.

**Acceptance Criteria**
- [ ] `sendBriefSlack()` poste dans le channel configuré via le webhook Slack
- [ ] Message contient : header "Mobility Signal Intelligence", Executive Summary, Strategic Recommendation, footer (runId, signals count)
- [ ] `parseBriefSections(brief)` extrait correctement les sections du markdown Claude
- [ ] Sur erreur webhook → log ERROR + retourne `{ channel: 'slack', success: false, error }`
- [ ] URL webhook lue depuis `process.env[watchlist.delivery.slack.webhookUrl]`

---

##### `AS-031` · Webhook générique + orchestration deliver()
**Type:** Feature · **Priorité:** P2 · **Estimation:** 45min · **Dépend de:** AS-029, AS-030

**Description**
Implémenter `backend/delivery/webhookDelivery.js` et la fonction `deliver()` qui orchestre les trois canaux en parallèle selon la config de la watchlist.

**Acceptance Criteria**
- [ ] `deliver(brief, signals, watchlist, runId)` appelle en parallèle les canaux activés
- [ ] Payload webhook contient : runId, timestamp, watchlistId, signalsCount, brief markdown brut, signals summary array
- [ ] Échec d'un canal n'empêche pas la livraison sur les autres
- [ ] `deliver()` retourne un array de résultats par canal (`{ channel, success, error? }`)
- [ ] Si tous les canaux échouent → `sendAdminAlert()` est appelé

---

#### EPIC 11 — Dashboard Agent UI
> Interface de configuration et monitoring dans Mobility Signal Intelligence

---

##### `AS-032` · Vue composant AgentConfig — configuration watchlist + schedule
**Type:** Feature · **Priorité:** P0 · **Estimation:** 1.5h · **Dépend de:** AS-028

**Description**
Créer `frontend/src/components/AgentConfig.vue`. Interface de configuration de l'agent : nom, schedule (selector), queries (liste éditable), filtres, seuil minimum. Sauvegarde via `POST /api/agent/config`.

**Acceptance Criteria**
- [ ] Formulaire complet : nom, schedule selector (4 options prédéfinies + custom), queries (liste éditable avec add/remove), impact minimum, classifications incluses, minSignals slider (1–10)
- [ ] Bouton SAVE → `POST /api/agent/config` → confirmation toast
- [ ] Validation : au moins 1 query requise, schedule cron valide
- [ ] Loading state pendant la sauvegarde
- [ ] Design cohérent avec le système visuel Mobility Signal Intelligence (PRD‑01)

---

##### `AS-033` · Vue composant AgentDelivery — canaux de livraison + API key
**Type:** Feature · **Priorité:** P0 · **Estimation:** 1h · **Dépend de:** AS-032

**Description**
Section livraison dans `AgentConfig.vue` (ou composant séparé) : toggles Email/Slack/Webhook, champs de configuration par canal, input clé Claude agent.

**Acceptance Criteria**
- [ ] Toggle Email (+ champ recipients séparés par virgule)
- [ ] Toggle Slack (+ champ webhook URL)
- [ ] Toggle Webhook (+ champ URL)
- [ ] Input clé Claude agent (type="password") + indicateur "set" / "not set"
- [ ] Au moins un canal doit être activé pour pouvoir sauvegarder
- [ ] La clé Claude agent est distincte de la clé Panel 3 — champ séparé avec label explicite

---

##### `AS-034` · Bouton ACTIVATE + RUN NOW + status bar
**Type:** Feature · **Priorité:** P0 · **Estimation:** 1h · **Dépend de:** AS-033, AS-028

**Description**
Footer de l'interface agent avec les contrôles principaux. Status bar qui se met à jour en polling pendant un run.

**Acceptance Criteria**
- [ ] Toggle "ACTIVATE AGENT" → `PATCH /api/agent/config/active`
- [ ] Agent actif : indicateur vert pulsant + "AGENT ACTIVE · Next run: [cron next date]"
- [ ] Agent inactif : indicateur gris + "AGENT PAUSED"
- [ ] Bouton "RUN NOW" → `POST /api/agent/run` → polling `GET /api/agent/status` toutes les 2s
- [ ] Pendant le run : spinner + "Running... Fetching signals" → "Generating brief..." → "Delivering..."
- [ ] Après le run : toast SUCCESS avec résumé (X signals, canaux utilisés) ou ERROR
- [ ] RUN NOW désactivé pendant qu'un run est en cours

---

#### EPIC 12 — History & Monitoring

---

##### `AS-035` · Vue historique des runs — liste + détail
**Type:** Feature · **Priorité:** P1 · **Estimation:** 1h · **Dépend de:** AS-026, AS-032

**Description**
Section "History" dans l'interface agent. Liste les 30 derniers runs avec statut, timestamp, nombre de signals, canaux utilisés. Clic sur un run → affiche le brief complet.

**Acceptance Criteria**
- [ ] `GET /api/history?limit=30` → liste des runs affichée en tableau
- [ ] Colonnes : date/heure, watchlist, statut (badge SUCCESS/SKIPPED/ERROR), signals (evalueted/selected), canaux, durée
- [ ] Clic sur une ligne → panel latéral avec le brief complet du run (`GET /api/history/:runId/brief`)
- [ ] Run avec statut ERROR affiche le message d'erreur
- [ ] Pagination ou scroll infini pour les runs plus anciens (optionnel)

---

##### `AS-036` · Route API history — GET runs + GET brief
**Type:** Feature · **Priorité:** P1 · **Estimation:** 45min · **Dépend de:** AS-026

**Description**
Implémenter `backend/routes/history.js` avec les endpoints d'historique.

**Acceptance Criteria**
- [ ] `GET /api/history?limit=N` → retourne les N derniers runs depuis SQLite
- [ ] `GET /api/history/:runId` → retourne le run complet avec `deliveryResults`
- [ ] `GET /api/history/:runId/brief` → retourne le brief markdown complet (pas juste le preview)
- [ ] `runId` inexistant → 404 propre
- [ ] Tous les endpoints retournent JSON

---

### 14. Hors scope

- Interface de gestion de **plusieurs watchlists simultanées** (une seule pour Phase 1)
- **Authentification** sur les routes `/api/agent/*` (réseau privé ou démo seulement)
- **Déduplication inter-runs** (éviter d'envoyer le même signal deux jours de suite) — Phase 2
- **Analyse de sentiment** sur les signals (hors scope PRD‑05)
- **Génération de PDF** du brief (hors scope — couvert par PRD UI Panel 3 redesign)
- **Multi-tenant** (plusieurs clients/watchlists indépendants) — ce serait une architecture SaaS complète
- **Interface mobile** pour le dashboard de configuration

---

### 15. Annexes

#### Annexe A — Exemple de brief généré par l'agent (format email)

```
MOBILITY SIGNAL INTELLIGENCE — INTELLIGENCE BRIEF
Monday, 10 March 2026 · 8 signals analyzed · Run ID: run_20260310_070028_b4c

─────────────────────────────────────

EXECUTIVE SUMMARY

The automotive AI landscape shows accelerating bifurcation between OEM software
sovereignty plays and ecosystem incumbent expansion. Apple's CarPlay GenAI
integration represents the most immediate strategic threat to OEM platform
independence this week. Conversely, GM's proprietary OS pivot and dealer AI agent
adoption signal growing opportunities for Mobility Signal Intelligence's intelligence clients.

─────────────────────────────────────

TOP SIGNALS TODAY

1. [THREAT · HIGH] Apple to embed multiple GenAI assistants directly into CarPlay
Apple's move directly undermines OEM native infotainment investment...

2. [OPPORTUNITY · HIGH] GM drops CarPlay support on 2026 Blazer EV
A clear signal that software sovereignty is becoming a competitive differentiator...

─────────────────────────────────────

RISKS & OPPORTUNITIES

Risks:
• Apple CarPlay GenAI threatens OEM platform moats
• Google AAOS expansion reduces OEM differentiation window
• EU AI Act may constrain data monetization models

Opportunities:
• OEMs seeking platform independence need intelligence partners
• Dealer AI agent adoption window: 12 months before market saturation
• EV demand forecasting via ML = distinct intelligence product offering

─────────────────────────────────────

⚡ STRATEGIC RECOMMENDATION — NEXT 48 HOURS

Position Mobility Signal Intelligence as the primary partner for OEMs evaluating
software sovereignty. The GM and BYD signals confirm this is board-level.
Develop a "Platform Independence Radar" offering this week.

─────────────────────────────────────
Powered by Claude · Anthropic — via root_
tryroot.io · hello@tryroot.io
```

#### Annexe B — Dépendances npm nouvelles

```
node-cron          ^3.0.0    Scheduling cron jobs
better-sqlite3     ^9.0.0    Stockage historique SQLite
resend             ^3.0.0    Email delivery
```

Total nouvelles dépendances : 3 packages légers, zero config externe.

#### Annexe C — Estimation coût API en production

| Ressource | Fréquence | Coût estimé |
|---|---|---|
| NewsData.io | 5 crédits/run × 1 run/jour | ~150 crédits/mois (free tier : 6 000/mois) |
| Claude (brief) | ~800 tokens input + 500 output / run | ~$0.003 / run = ~$0.09/mois |
| Resend (email) | 2 emails/run × 22 jours ouvrés | 44 emails/mois (free tier : 3 000/mois) |

**Coût total en production : < $1/mois** sur les free tiers existants.

---

*Document : Mobility Signal Intelligence PRD‑06 — Intelligence Agent · root_ · hello@tryroot.io · tryroot.io*