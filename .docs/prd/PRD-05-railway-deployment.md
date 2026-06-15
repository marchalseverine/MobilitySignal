# PRD-05 — Déploiement Backend sur Railway

**Scope:** Backend uniquement (`backend/`)
**Frontend:** Reste inchangé (local ou Vercel/Netlify — hors scope de ce PRD)
**Priorité:** Haute (bloque le fonctionnement des agents en prod)
**Effort estimé:** 2–3h

---

## Contexte

Le backend tourne actuellement uniquement en local (`node index.js` sur `:3001`). Pour que les agents (scheduler cron, briefs automatiques, delivery email/slack) fonctionnent en continu, il doit tourner sur un serveur distant. Railway est l'option la plus adaptée : déploiement depuis Git, processus persistant, volumes de stockage, variables d'environnement.

---

## Problèmes critiques à résoudre avant de déployer

Le backend a **2 dépendances fichiers** qui ne survivent pas à un redéploiement Railway sans préparation :

| Fichier | Usage | Risque sans volume |
|---|---|---|
| `backend/data/history.db` | SQLite — historique de tous les runs | **Effacé à chaque deploy** |
| `backend/data/watchlists.json` | Config de l'agent (schedule, queries, delivery) | **Effacé à chaque deploy** |
| `backend/data/partnerships.json` | Données statiques read-only | ✅ OK — vient du repo |
| `backend/data/signals.fallback.json` | Données statiques read-only | ✅ OK — vient du repo |

**Solution :** Railway **Volumes** — un disque persistant monté dans le container. Il survit aux redéploiements, aux restarts et aux crashes.

---

## Ce qu'il faut faire — Vue d'ensemble

```
1. Préparer le code        → 3 modifications de fichiers backend
2. Nettoyer le .gitignore  → ne pas committer history.db
3. Pusher sur Git          → Railway déploie depuis le repo
4. Créer le projet Railway → connecter le repo, configurer le root dir
5. Créer le Volume         → monter à /data
6. Configurer les env vars → clés API, emails, timezone
7. Déclencher le deploy    → Railway build & start
8. Connecter le frontend   → VITE_API_BASE_URL vers l'URL Railway
9. Vérifier               → sanity checks
```

---

## Phase 1 — Préparer le code

### 1.1 — `backend/data/watchlistStore.js`

**Problème :** Le chemin de `watchlists.json` est en dur relatif à `__dirname` (= `backend/data/`). Sur Railway avec volume monté à `/data`, il faut pointer vers `/data/watchlists.json`.

**Changement :** Utiliser une variable d'environnement `DATA_DIR` pour surcharger le chemin en prod.

```js
// Avant
const watchlistsPath = path.join(__dirname, 'watchlists.json')

// Après
const persistDir = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : __dirname                              // ← local : backend/data/ (comportement inchangé)

if (!fs.existsSync(persistDir)) {
  fs.mkdirSync(persistDir, { recursive: true })
}

const watchlistsPath = path.join(persistDir, 'watchlists.json')
```

> ✅ En local : `DATA_DIR` n'est pas défini → comportement identique à aujourd'hui
> ✅ En prod Railway : `DATA_DIR=/data` → `watchlists.json` est sur le volume persistant

---

### 1.2 — `backend/history/store.js`

**Problème :** Le chemin de `history.db` est en dur à `backend/data/history.db`.

**Changement :** Même logique `DATA_DIR`.

```js
// Avant
const dataDir = path.join(__dirname, '..', 'data')
const dbPath  = path.join(dataDir, 'history.db')

// Après
const dataDir = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.join(__dirname, '..', 'data')    // ← local : backend/data/ (comportement inchangé)

const dbPath = path.join(dataDir, 'history.db')
// La vérification fs.existsSync + mkdirSync est déjà présente ✅
```

---

### 1.3 — `backend/index.js` — CORS configurable

**Problème :** `app.use(cors())` accepte toutes les origines. Une fois le frontend déployé sur un domaine fixe, c'est une faille inutile.

**Changement :** Lire l'origine autorisée depuis une env var.

```js
// Avant
app.use(cors())

// Après
const allowedOrigin = process.env.CORS_ORIGIN || '*'
app.use(cors({
  origin: allowedOrigin === '*' ? true : allowedOrigin,
}))
```

> ✅ En local : `CORS_ORIGIN` non défini → `*` (comportement inchangé)
> ✅ En prod : `CORS_ORIGIN=https://mobility-signal.vercel.app` → restriction fine

---

### 1.4 — `.gitignore` — ne pas committer la base SQLite

**Problème :** `backend/data/history.db` est un fichier binaire SQLite qui peut contenir des briefs confidentiels. Il ne doit pas être dans le repo.

**Vérifier** si le fichier est déjà tracké par git :
```bash
git ls-files backend/data/history.db
```

Si la commande retourne le nom du fichier : il faut le retirer du suivi git.

**Changements dans `.gitignore` (racine du projet) :**
```
# SQLite
*.db
*.sqlite

# Watchlists (config sensible — sera sur le volume Railway)
backend/data/watchlists.json
```

**Si history.db est déjà tracké, le retirer sans le supprimer :**
```bash
git rm --cached backend/data/history.db
```

---

### 1.5 — `backend/nixpacks.toml` — support `better-sqlite3`

`better-sqlite3` est un module natif C++ qui se compile à l'installation (`npm install`). Railway utilise Nixpacks pour builder les projets Node.js. Il faut s'assurer que les outils de compilation sont présents.

**Créer `backend/nixpacks.toml` :**
```toml
[phases.setup]
nixPkgs = ["python3", "gcc", "gnumake"]
```

> Sans ce fichier, le build Railway peut échouer avec `node-gyp` sur `better-sqlite3`.

---

## Phase 2 — Git

Après les modifications de code :

```bash
# Depuis la racine du projet
git add backend/data/watchlistStore.js
git add backend/history/store.js
git add backend/index.js
git add backend/nixpacks.toml
git add .gitignore
git rm --cached backend/data/history.db   # seulement si tracké
git commit -m "chore: prepare backend for Railway deployment"
git push
```

> ⚠️ Ne pas committer le fichier `.env` ou `.env.local`
> ⚠️ Vérifier que `backend/data/history.db` n'apparaît pas dans `git status` après le commit

---

## Phase 3 — Créer le projet Railway

### 3.1 — Créer un compte

1. Aller sur [railway.app](https://railway.app)
2. Se connecter avec GitHub (recommandé — permet le déploiement automatique à chaque push)

### 3.2 — Nouveau projet

1. Cliquer **New Project**
2. Choisir **Deploy from GitHub repo**
3. Sélectionner le repo `mobility-signal`
4. Railway va détecter un monorepo — il faut configurer le **Root Directory**

### 3.3 — Configurer le Root Directory

Railway doit builder **uniquement le dossier `backend/`**, pas la racine (qui est le frontend Vue).

Dans les settings du service Railway :
```
Settings → Source → Root Directory → backend
```

Railway lira alors `backend/package.json` et utilisera `npm start` (= `node index.js`) comme commande de démarrage.

### 3.4 — Vérifier la commande de démarrage

Railway doit détecter automatiquement :
```
Build command : npm install
Start command : npm start
```

Si ce n'est pas le cas, le forcer manuellement dans :
```
Settings → Deploy → Start Command → node index.js
```

---

## Phase 4 — Créer le Volume persistant

> ⚠️ **Cette étape est obligatoire AVANT le premier déploiement.** Si le backend démarre sans volume, les données sont éphémères.

### 4.1 — Créer le volume

Dans le projet Railway :
1. Onglet **Volumes** (ou `+ New → Volume`)
2. Cliquer **Add Volume**
3. Configurer :
   - **Mount Path :** `/data`
   - **Size :** 1 GB (largement suffisant pour SQLite + JSON)

### 4.2 — Vérifier le montage

Après création, Railway affiche le volume attaché au service avec le mount path `/data`.

Le backend, avec `DATA_DIR=/data` (configuré à l'étape suivante), écrira :
- `/data/history.db` — base SQLite
- `/data/watchlists.json` — config agent

Ces fichiers **survivent aux redéploiements et aux restarts**.

---

## Phase 5 — Variables d'environnement

Dans Railway → Service → **Variables** → ajouter chaque variable :

### Obligatoires

| Variable | Valeur | Description |
|---|---|---|
| `DATA_DIR` | `/data` | Pointe vers le volume Railway |
| `PORT` | *(laisser vide — Railway le set automatiquement)* | Railway injecte `PORT` seul |
| `AGENT_TIMEZONE` | `Europe/Madrid` | Timezone pour le scheduler cron |

### APIs externes (selon usage)

| Variable | Description |
|---|---|
| `NEWSDATA_API_KEY` | Clé API NewsData.io (signals live) |
| `GNEWS_API_KEY` | Clé API GNews (fallback signals) |
| `MOBILITYSIGNAL_OPENAI_API_KEY` | Clé OpenAI pour le brief de l'agent |
| `RESEND_API_KEY` | Clé Resend pour l'envoi d'emails |
| `RESEND_FROM` | Expéditeur email ex. `Mobility Signal Intelligence <noreply@mobilitysignal.example.com>` |
| `ADMIN_EMAIL` | Email destinataire par défaut |
| `SLACK_WEBHOOK_URL` | URL webhook Slack |

### Sécurité & CORS

| Variable | Valeur | Description |
|---|---|---|
| `CACHE_SECRET` | string aléatoire (ex. `openssl rand -hex 16`) | Protège `DELETE /api/cache` |
| `CORS_ORIGIN` | `*` au début, puis URL frontend une fois déployé | Origines autorisées |

### Optionnel — Google Sheet partnerships

| Variable | Description |
|---|---|
| `PARTNERSHIPS_SHEET_URL` | URL CSV export Google Sheet (si utilisé) |

> 💡 Pour copier rapidement les variables depuis `.env` local, Railway Dashboard permet l'import de fichier `.env` directement via le bouton **Raw Editor**.

---

## Phase 6 — Déclencher le déploiement

1. Une fois les variables configurées et le volume attaché, aller dans **Deployments**
2. Cliquer **Deploy** (ou pusher un commit — Railway rebuild automatiquement)
3. Surveiller les logs en temps réel dans l'onglet **Deploy Logs**

### Logs attendus au démarrage ✅

```
[backend] Proxy running on :XXXX
[scheduler] No active watchlists — agent not scheduled
```

*(Le scheduler ne démarre pas tant qu'aucune watchlist n'est configurée — c'est normal.)*

### Erreurs fréquentes et solutions

| Erreur dans les logs | Cause | Solution |
|---|---|---|
| `node-gyp FAILED` / `better-sqlite3 build error` | Outils de compilation manquants | Vérifier `nixpacks.toml` |
| `ENOENT /data/watchlists.json` | Volume non monté ou `DATA_DIR` non défini | Vérifier Phase 4 et Phase 5 |
| `Cannot find module './routes/...'` | Root Directory mal configuré | Vérifier Settings → Source → Root Directory = `backend` |
| `Port already in use` | Ne se produit pas sur Railway (PORT auto) | — |
| `CORS error` depuis le frontend | Origine non autorisée | Mettre `CORS_ORIGIN=*` temporairement |

---

## Phase 7 — Connecter le frontend au backend Railway

Une fois le backend déployé, Railway attribue une URL publique de la forme :
```
https://mobility-signal-backend-production.up.railway.app
```
*(URL visible dans Settings → Networking → Public Domain)*

### En local (dev)

Dans le fichier `.env.local` à la racine du projet frontend :
```
VITE_API_BASE_URL=https://mobility-signal-backend-production.up.railway.app
```

Redémarrer le dev server Vite :
```bash
npm run dev
```

> ⚠️ Le proxy Vite (`vite.config.ts`) ne s'applique qu'en dev local et redirige `/api` vers `localhost:3001`. Une fois `VITE_API_BASE_URL` défini, Vite l'utilise prioritairement. **Ne pas supprimer la config proxy** — elle reste utile pour travailler en local sans Railway.

### Si le frontend est déployé (Vercel / Netlify)

Ajouter la variable d'environnement dans le dashboard Vercel/Netlify :
```
VITE_API_BASE_URL=https://mobility-signal-backend-production.up.railway.app
```

Et mettre à jour `CORS_ORIGIN` dans Railway :
```
CORS_ORIGIN=https://mobility-signal.vercel.app
```

---

## Phase 8 — Vérifications post-déploiement

### 8.1 — Sanity checks API (via navigateur ou curl)

```bash
# Le backend répond
curl https://TON-URL.up.railway.app/api/signals

# Les partnerships chargent
curl https://TON-URL.up.railway.app/api/partnerships

# Le statut de l'agent
curl https://TON-URL.up.railway.app/api/agent/status
```

Résultat attendu pour `/api/agent/status` :
```json
{ "lastRun": null, "nextRun": null, "active": false }
```

### 8.2 — Configurer l'agent depuis l'UI

1. Ouvrir le frontend (`npm run dev`)
2. Aller sur l'onglet **Intelligence Agent**
3. Configurer schedule, queries, delivery
4. Cliquer **SAVE CONFIG**
5. Les logs Railway doivent afficher :
   ```
   [scheduler] Scheduled "Mobility Signal Intelligence — Default" — cron: 0 7 * * 1-5
   [scheduler] 1 watchlist(s) scheduled
   ```
6. Cliquer **AGENT ACTIVE** pour activer
7. Cliquer **RUN NOW** pour tester un run manuel

### 8.3 — Vérifier la persistance

1. Aller dans Railway → **Deployments** → Redéployer (ou pusher un commit vide)
2. Après redéploiement, vérifier dans l'UI que :
   - L'historique est toujours présent (history.db survécu)
   - La config agent est toujours présente (watchlists.json survécu)

---

## Récapitulatif des fichiers à créer/modifier

| Fichier | Action | Impact |
|---|---|---|
| `backend/data/watchlistStore.js` | Ajouter support `DATA_DIR` | watchlists.json vers volume |
| `backend/history/store.js` | Ajouter support `DATA_DIR` | history.db vers volume |
| `backend/index.js` | CORS depuis `CORS_ORIGIN` env | Sécurité prod |
| `backend/nixpacks.toml` | Outils build pour better-sqlite3 | Build Railway réussi |
| `.gitignore` | Exclure `*.db` et `watchlists.json` | Pas de données en git |
| `.env.local` (frontend) | `VITE_API_BASE_URL` vers Railway | Frontend connecté |

---

## Architecture finale

```
┌─────────────────────────────────────────────────────┐
│  LOCAL                                              │
│  npm run dev (Vite :5173)                           │
│  └─ VITE_API_BASE_URL → Railway URL                │
└─────────────────────────────────────────────────────┘
                         │ HTTPS
                         ▼
┌─────────────────────────────────────────────────────┐
│  RAILWAY                                            │
│  Node.js service (Express :PORT)                    │
│  ├─ /api/signals      → NewsData.io / fallback      │
│  ├─ /api/partnerships → partnerships.json           │
│  ├─ /api/agent        → scheduler cron              │
│  └─ /api/history      → SQLite                      │
│                                                     │
│  Volume /data (persistant)                          │
│  ├─ history.db        → runs history                │
│  └─ watchlists.json   → agent config                │
└─────────────────────────────────────────────────────┘
```

---

## Ce que ce PRD ne couvre pas

- Déploiement du frontend (Vue/Vite) — Vercel ou Netlify, simple `npm run build`
- Mise en place d'un domaine custom Railway
- Monitoring / alertes Railway
- Rotation des clés API
- Auth sur les routes `/api/agent` (actuellement publiques)
