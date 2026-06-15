# Déploiement en production (Netlify + backend)

En production, le frontend (Netlify) et le backend (Railway ou autre) sont déployés séparément. **Sans configuration, les appels API partent vers le domaine Netlify et renvoient 404** — les APIs et l’agent ne fonctionnent pas.

## Routes SPA (Vue Router en mode history)

L'app utilise le **mode history** (URLs sans `#`, ex. `/signal`, `/login`). Pour que le rechargement et l'accès direct à une URL fonctionnent sur Netlify, le fichier `public/_redirects` est inclus dans le build : il envoie toutes les requêtes vers `index.html` (règle `/* /index.html 200`). Sans cela, recharger sur `/signal` renverrait une 404 Netlify.

## Pourquoi les APIs renvoient 404 / 405

- Le frontend utilise `VITE_API_BASE_URL` pour construire l’URL des APIs. Cette variable est injectée **au build** (pas au runtime).
- Si `VITE_API_BASE_URL` n’est **pas définie** sur Netlify au moment du build, elle vaut `''` et les appels vont vers le même domaine (ex. `https://mobilitysignalbyroot.netlify.app/api/...`). Netlify ne sert que des fichiers statiques → **404** sur toutes les routes `/api/*`, et **405** si le serveur Netlify répond autrement à certaines méthodes (ex. PATCH).

## Ce qu’il faut faire

### 1. Backend déployé et accessible

Le backend doit être déployé (ex. Railway) et avoir une **URL publique**. Sur Railway : aller dans le service → **Networking** → **Generate Domain** (ou « Add public domain »). Railway attribue alors une URL du type `https://<nom>.up.railway.app`. C’est cette URL qu’il faut utiliser pour `VITE_API_BASE_URL`.

Voir `docs/prd/PRD-05-railway-deployment.md` pour le déploiement backend complet.

### 2. Variable d’environnement sur Netlify

Dans le **dashboard Netlify** du site (ex. mobilitysignalbyroot) :

1. **Site configuration** → **Environment variables**
2. Ajouter une variable :
   - **Key :** `VITE_API_BASE_URL`
   - **Value :** l’URL **complète** du backend, **avec `https://`**, sans slash final (ex. `https://mobilitysignal-production.up.railway.app`).  
   - ⚠️ Sans `https://`, le navigateur traite la valeur comme un chemin relatif → les requêtes partent vers `mobilitysignalbyroot.netlify.app/mobilitysignal-production.up.railway.app/api/...` → 404.
3. **Trigger un nouveau build** (Deploys → Trigger deploy → Deploy site). Les variables Vite sont prises en compte uniquement au build.

### 3. CORS sur le backend

Sur le backend (Railway), définir l’origine autorisée pour le frontend Netlify, par exemple dans les variables d’environnement :

```env
CORS_ORIGIN=https://mobilitysignalbyroot.netlify.app
```

(Adapter le domaine si votre site Netlify a une autre URL.)

---

## Vérification

Après un nouveau déploiement Netlify :

- Les requêtes doivent aller vers l’URL du backend (ex. `https://...railway.app/api/...`) et non vers `...netlify.app/api/...`.
- Dans la console du navigateur : plus de 404 sur `/api/signals`, `/api/partnerships`, `/api/agent/config`, `/api/agent/status`, `/api/history`, et plus de 405 sur `PATCH /api/agent/config/active`.
- L’agent (activation, statut, historique) doit fonctionner.

Pour tester l’API directement :

```bash
curl https://VOTRE-URL-BACKEND/api/agent/status
curl https://VOTRE-URL-BACKEND/api/signals
```
