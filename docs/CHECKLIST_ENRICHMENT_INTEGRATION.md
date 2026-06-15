# Checklist — Intégration Partnership Enrichment Agent (PRD-07)

Validation front + back de l’agent d’enrichissement du Partnership Tracker.

---

## 1. Backend

### 1.1 Variables d’environnement

À définir dans `backend/.env` (ou via Railway / ton hébergeur) :

| Variable | Obligatoire pour run | Description |
|----------|----------------------|--------------|
| `CACHE_SECRET` | Oui (pour les routes enrichment) | Même valeur que `VITE_CACHE_SECRET` côté front. Utilisé pour `x-cache-secret`. |
| `NEWSDATA_API_KEY` | Oui | Clé NewsData.io pour récupérer les articles. |
| `OPENAI_API_KEY` ou `MOBILITYSIGNAL_OPENAI_API_KEY` | Si `LLM_PROVIDER=openai` | Clé OpenAI pour l’extraction. |
| `CLAUDE_API_KEY_ENRICHMENT` | Si `LLM_PROVIDER=claude` | Clé Anthropic pour l’extraction. |
| `LLM_PROVIDER` | Non (défaut: `openai`) | `openai` ou `claude`. |
| `ENRICHMENT_SCHEDULE` | Non | Cron, ex: `30 7 * * 1` (lundi 07:30). |
| `ENRICHMENT_DAYS_BACK` | Non | Jours de lookback pour les articles (défaut: 7). |
| `ENRICHMENT_REVIEW_MODE` | Non | `true` = file pending, `false` = écriture directe dans `partnerships.json`. |
| `GNEWS_API_KEY` | Non | Optionnel, source d’articles supplémentaire. |

- [ ] `CACHE_SECRET` défini (chaîne aléatoire).
- [ ] Au moins une source d’articles : `NEWSDATA_API_KEY` (obligatoire).
- [ ] Au moins un LLM : `OPENAI_API_KEY` (ou `MOBILITYSIGNAL_OPENAI_API_KEY`) si `LLM_PROVIDER=openai`, sinon `CLAUDE_API_KEY_ENRICHMENT` si `LLM_PROVIDER=claude`.

### 1.2 Démarrer le backend

```bash
cd backend && node index.js
```

- [ ] Le serveur écoute (ex: `Proxy running on 0.0.0.0:3001`).
- [ ] Aucune erreur au démarrage du scheduler (enrichment + watchlists).
- [ ] Log attendu : `Partnership enrichment scheduled — cron: 30 7 * * 1` (ou la valeur de `ENRICHMENT_SCHEDULE`).

### 1.3 Endpoints (avec secret)

Remplace `YOUR_CACHE_SECRET` par la valeur de `CACHE_SECRET`.

- [ ] **GET** `http://localhost:3001/api/health`  
  → `200` sans header (health check public).

- [ ] **GET** `http://localhost:3001/api/enrichment/status`  
  Header : `x-cache-secret: YOUR_CACHE_SECRET`  
  → `200` + JSON avec `totalPartnerships`, `pendingReview`, `reviewMode`, `schedule`, `daysBack`, `lastRun` (ou `null`).

- [ ] **GET** sans header ou avec mauvais secret  
  → `401 Unauthorized`.

- [ ] **POST** `http://localhost:3001/api/enrichment/run`  
  Header : `x-cache-secret: YOUR_CACHE_SECRET`  
  → `202 Accepted` + body avec `accepted: true`, `message`, `timestamp`.  
  En backend, un run démarre en arrière-plan (logs `[enrichment] Manual run triggered` puis résultat après ~30–60 s).

### 1.4 Données

- [ ] Fichier `backend/data/partnerships.json` existe et est un tableau JSON valide.
- [ ] Après un run réussi (sans review mode) : nouveaux partenariats éventuels avec `id` en `auto_...`.
- [ ] Si `ENRICHMENT_REVIEW_MODE=true` : les nouveaux vont dans `backend/data/partnerships.pending.json`.

### 1.5 History

- [ ] Après un run (manuel ou cron), une entrée existe dans `backend/data/history.db` (table `runs`) avec `watchlist_id = 'enrichment'` et `status` = SUCCESS / ERROR / SKIPPED.

---

## 2. Frontend

### 2.1 Variables d’environnement

En dev, dans `.env` à la racine du projet (ou `.env.local`) :

| Variable | Description |
|----------|-------------|
| `VITE_API_BASE_URL` | URL du backend (ex: `http://localhost:3001`). Vide = même origine (proxy Vite). |
| `VITE_CACHE_SECRET` | **Même valeur que `CACHE_SECRET`** du backend. Requis pour les appels enrichment. |

- [ ] `VITE_CACHE_SECRET` défini et identique à `CACHE_SECRET` du backend (sinon 401 sur status/run/pending/approve/reject).

### 2.2 Build / dev

```bash
npm run dev
```

- [ ] L’app démarre sans erreur.
- [ ] Onglet Panel 2 (Partnership Tracker) s’ouvre et la liste des partenariats se charge depuis `GET /api/partnerships`.

### 2.3 Affichage statut enrichment

Dans le Partnership Tracker (sidebar ou zone « Auto-enrichment ») :

- [ ] Bloc « Auto-enrichment » visible avec :
  - Last run : date/heure du dernier run ou « No runs yet ».
  - Stats : New partnerships (+X), Total in DB, Articles scanned, Rejected.
  - Config : Schedule, Lookback (days), Review mode (ON/OFF).
- [ ] Si aucune config / backend pas joignable : pas de crash ; les champs peuvent être vides ou « — ». Vérifier que l’échec est silencieux (pas d’erreur bloquante si pas de `VITE_CACHE_SECRET` ou 401).

### 2.4 Lancement manuel d’un run

- [ ] Bouton du type « RUN ENRICHMENT NOW » (ou équivalent) présent.
- [ ] Clic → requête `POST /api/enrichment/run` avec header `x-cache-secret`.
- [ ] Comportement : bouton en loading (ex: « ⏳ Running… »), puis après ~8 s rechargement du statut + liste des partenariats.
- [ ] Si 401 (secret manquant ou faux) : pas de run ; gérer l’erreur (toast ou message) sans crasher.

### 2.5 Mode review (pending)

Si `ENRICHMENT_REVIEW_MODE=true` et qu’un run a mis des partenariats en attente :

- [ ] Section « Pending approval » avec la liste des `pendingItems`.
- [ ] Chaque item affiche au moins : OEM, tech partner, type, source.
- [ ] **Approve** : clic → `POST /api/enrichment/approve/:id` → l’item disparaît du pending et le partenariat apparaît dans la liste principale (après refresh).
- [ ] **Reject** : clic → `DELETE /api/enrichment/pending/:id` → l’item disparaît du pending.

### 2.6 Données partenariats

- [ ] La liste principale du tracker affiche les partenariats retournés par `GET /api/partnerships` (dont ceux ajoutés par l’agent, id `auto_...`).
- [ ] Filtres (type, région, etc.) et détail d’un partenariat fonctionnent comme avant.

---

## 3. Scénario de bout en bout

1. **Backend** : `.env` avec `CACHE_SECRET`, `NEWSDATA_API_KEY`, `OPENAI_API_KEY` (ou Claude), `ENRICHMENT_REVIEW_MODE=false` pour tester l’écriture directe.
2. **Frontend** : `.env` avec `VITE_API_BASE_URL=http://localhost:3001` et `VITE_CACHE_SECRET=<même que CACHE_SECRET>`.
3. Démarrer backend puis frontend.
4. Ouvrir le Partnership Tracker, vérifier le bloc Auto-enrichment et le dernier run (ou « No runs yet »).
5. Cliquer « RUN ENRICHMENT NOW » → 202 côté backend, run en arrière-plan.
6. Attendre ~30–60 s (ou 8 s côté UI), rafraîchir le statut : `lastRun` avec `status: SUCCESS`, `articlesFound`, `extracted`, `added`, etc.
7. Vérifier que le nombre total de partenariats a augmenté si des articles ont été trouvés et extraits (sinon `added: 0` est normal).
8. (Optionnel) Passer `ENRICHMENT_REVIEW_MODE=true`, relancer un run, vérifier les pending dans l’UI puis Approve/Reject.

---

## 4. Dépannage rapide

| Symptôme | Vérification |
|----------|---------------|
| 401 sur `/api/enrichment/*` | `VITE_CACHE_SECRET` = `CACHE_SECRET`, header `x-cache-secret` envoyé. |
| 0 articles / run skipped | `NEWSDATA_API_KEY` valide, requêtes NewsData dans les logs. |
| 0 extracted / LLM errors | Clé OpenAI ou Claude valide, `LLM_PROVIDER` cohérent. |
| Statut enrichment vide en front | Backend joignable, `VITE_API_BASE_URL` correct, secret OK. |
| Run ne se lance pas (cron) | `ENRICHMENT_SCHEDULE` valide (ex: `30 7 * * 1`), timezone `AGENT_TIMEZONE` si besoin. |

---

*Référence : PRD-07 Partnership Enrichment Agent, `backend/agent/enrichmentRunner.js`, `backend/routes/enrichment.js`, `src/services/enrichmentService.ts`, `PartnershipTracker.vue`.*
