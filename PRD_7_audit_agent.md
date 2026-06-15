Contexte produit
Projet : mobility-signal — Agent d'intelligence de marché automatisé pour Mobility Signal Intelligence Group.
État actuel : Local uniquement. Les clés API (OpenAI, Resend, NewsData, GNews) sont en .env local — cela est intentionnel à ce stade. Elles seront configurées comme variables d'environnement sur Railway lors du déploiement.
Objectif : Assainir le projet, le publier sur un dépôt GitHub privé, puis déployer le backend sur Railway.

Périmètre du PRD
Ce document liste les changements fonctionnels et structurels requis avant le déploiement. Il ne contient pas de code.

1. Corrections fonctionnelles
1.1 Déclenchement de l'agent
Comportement actuel :

Cron fixe 0 7 * * 1-5 (lun-ven, 7h, Madrid)
Aucune option d'activation/désactivation exposée proprement à l'utilisateur

Comportement attendu :

Mode automatique (activé par l'utilisateur) : déclenchement automatique à 10h30 tous les jours (7j/7)
Mode manuel : déclenchement à la demande via l'interface ou l'API
Le fuseau horaire reste Europe/Madrid
Le cron doit être 30 10 * * * quand le mode automatique est activé
Pas de changement du cron lui-même si l'agent est désactivé — il suffit de ne pas exécuter le pipeline

Fichier concerné : backend/agent/scheduler.js

1.2 Nombre de signaux (paramètre utilisateur)
Comportement actuel :

maxSignals et minSignals fixés à 10 dans watchlists.json
Non exposé à l'utilisateur de façon claire

Comportement attendu :

L'utilisateur doit pouvoir sélectionner un nombre de signaux entre 1 et 10
Cette valeur pilote maxSignals dans les filtres
L'interface doit exposer ce paramètre (curseur ou champ numérique, min 1, max 10)
Par défaut : 5 signaux

Fichiers concernés :

backend/data/watchlists.json (valeur par défaut)
backend/routes/agent.js (validation de la valeur reçue)
src/views/AgentView.vue (contrôle UI)


1.3 Sources d'articles : NewsData.io + GNews (les deux obligatoires)
Comportement actuel :

GNews est configuré en fallback uniquement (si NewsData échoue)
La source des articles n'est pas indiquée dans les signaux affichés

Comportement attendu :

Les deux APIs sont interrogées systématiquement pour chaque run, en parallèle
Les résultats sont fusionnés puis dédupliqués
Chaque signal doit afficher clairement sa source d'origine : [NewsData] ou [GNews]
Ce label doit apparaître dans :

Le brief envoyé par email
Le brief envoyé sur Slack
L'affichage dans le frontend



Fichiers concernés :

backend/agent/runner.js (logique de collecte)
backend/services/normalizer.js (ajout du champ sourceApi: "newsdata" | "gnews")
backend/delivery/emailDelivery.js (affichage source dans template email)
backend/delivery/slackDelivery.js (affichage source dans bloc Slack)


1.4 Validation des signaux avant le prompt
Comportement actuel :

Les signaux issus des APIs sont injectés directement dans le prompt sans validation

Comportement attendu :

Avant la construction du prompt, chaque signal doit passer par une étape de validation :

Champ title : non vide, max 200 caractères, pas de balises HTML ou Markdown bruts
Champ summary : non vide, max 400 caractères, nettoyage des caractères de contrôle
Champ url : format URL valide ou null
Champ source : chaîne non vide, max 100 caractères


Les signaux invalides sont écartés (loggés, non bloquants pour le run)
Un run avec 0 signal valide doit se terminer en statut SKIPPED avec message explicite

Fichier à créer : backend/agent/validateSignals.js
Fichier concerné : backend/agent/runner.js (appel de validation entre étapes 5 et 7)

1.5 Renommage claudeApiKey → openaiApiKey
Comportement actuel :

Le champ watchlist.claudeApiKey dans watchlists.json est utilisé pour stocker la clé OpenAI
Crée une confusion (le projet utilise OpenAI, pas Claude)

Changements attendus :

Renommer claudeApiKey → openaiApiKey dans :

backend/data/watchlists.json
backend/agent/runner.js (lecture de la clé)
backend/routes/agent.js (si exposé dans l'API config)
src/services/agentService.ts (si le frontend envoie ce champ)
Documentation / README




2. Préparation au déploiement Railway
2.1 Variables d'environnement
Toutes les clés sensibles doivent être configurées comme variables d'environnement Railway, jamais dans le code source.
Liste des variables à configurer sur Railway :
VariableDescriptionRequisMOBILITYSIGNAL_OPENAI_API_KEYClé API OpenAIOuiRESEND_API_KEYClé API Resend (email)OuiRESEND_FROMAdresse expéditriceOuiADMIN_EMAILEmail de réceptionOuiNEWSDATA_API_KEYClé API NewsData.ioOuiGNEWS_API_KEYClé API GNewsOuiPORTPort serveur (Railway l'injecte automatiquement)AutoAGENT_TIMEZONETimezone cron (Europe/Madrid)OuiCACHE_SECRETSecret cache (valeur forte)OuiSLACK_WEBHOOK_URLURL Webhook SlackOptionnelPARTNERSHIPS_SHEET_URLURL Google Sheet CSVOptionnel
Le fichier .env ne doit jamais être commité. Vérifier que .env est dans .gitignore avant le premier push.

2.2 Configuration Railway
Service : Backend Node.js (Express)
Commande de démarrage : node index.js
Répertoire : backend/
Port : Variable PORT injectée automatiquement par Railway
Base de données SQLite :

SQLite est un fichier local (backend/data/history.db)
Sur Railway, le filesystem est éphémère — les données SQLite seront perdues à chaque redéploiement
Décision à prendre : migrer vers PostgreSQL (offre gratuite Railway) ou accepter la perte d'historique entre déploiements


Recommandation : Migrer vers PostgreSQL Railway pour la persistance de l'historique des runs. La structure de la table runs est simple et la migration est directe.


2.3 Fichier .gitignore à vérifier
S'assurer que les éléments suivants sont bien ignorés avant le premier push :
backend/.env
backend/data/history.db
backend/node_modules/
node_modules/
dist/

2.4 README à mettre à jour
Le README doit documenter :

Comment démarrer le projet localement (backend/ + frontend séparément)
Liste des variables d'environnement requises (sans les valeurs)
Comment déployer sur Railway (référence aux variables env)
Comment accéder à l'interface


3. Structure des changements résumée
#ChangementPrioritéFichiers1Cron → 10h30 quotidienHAUTEscheduler.js2Signaux configurables 1-10HAUTEwatchlists.json, agent.js, AgentView.vue3NewsData + GNews en parallèleHAUTErunner.js, normalizer.js4Affichage source [NewsData]/[GNews]HAUTEnormalizer.js, emailDelivery.js, slackDelivery.js5Validation signaux avant promptHAUTENouveau validateSignals.js, runner.js6Renommage claudeApiKey → openaiApiKeyMOYENNEwatchlists.json, runner.js, agent.js, agentService.ts7.gitignore vérifiéHAUTE.gitignore8Décision SQLite vs PostgreSQLHAUTEhistory/store.js9README à jourMOYENNEREADME.md

4. Phase 2 — Avant de partager l'URL publiquement
Ces items ne bloquent pas le déploiement Railway (Phase 1), mais doivent être complétés avant de partager l'URL avec Mobility Signal Intelligence ou toute autre partie.
4.1 Authentification sur les endpoints API
Pourquoi : Les routes /api/agent/run et /api/agent/config permettent actuellement à n'importe qui de déclencher l'agent ou modifier la configuration.
Attendu :

Ajouter un middleware d'authentification par Bearer token sur toutes les routes /api/agent/*
Le token est défini en variable d'environnement Railway (API_SECRET_TOKEN)
Le frontend envoie ce token dans l'header Authorization
Réponse 401 Unauthorized si absent ou invalide

Fichiers : backend/index.js (middleware global), backend/routes/agent.js

4.2 Rate limiting
Pourquoi : Sans limite, un acteur malveillant peut saturer les appels LLM (coût) ou les APIs de news (quota).
Attendu :

Max 10 requêtes/minute sur /api/agent/run
Max 60 requêtes/minute sur les endpoints read-only (/api/signals, /api/history)
Bibliothèque recommandée : express-rate-limit

Fichiers : backend/index.js

4.3 Monitoring des coûts OpenAI
Pourquoi : Chaque run coûte des tokens. Sans monitoring, les coûts peuvent déraper sans alerte.
Attendu :

Logguer dans la table runs : tokens_used (prompt + completion), estimated_cost_usd
Extraire ces valeurs de la réponse OpenAI (usage.prompt_tokens, usage.completion_tokens)
Afficher le coût estimé dans l'historique du frontend
Tarif de référence : gpt-4.1-mini (à mettre à jour si le modèle change)

Fichiers : backend/agent/runner.js, backend/history/store.js, src/views/AgentView.vue

4.4 Chiffrement des briefs en base
Pourquoi : Les briefs contiennent des analyses stratégiques confidentielles (signaux de menace, recommandations CEO).
Attendu :

Chiffrement AES-256 du champ brief_full avant écriture en base
Déchiffrement à la lecture
Clé de chiffrement en variable d'environnement Railway (DB_ENCRYPTION_KEY)
Applicable uniquement si migration vers PostgreSQL

Note : Si SQLite local reste l'option choisie, ce point peut être dépriorisé.

4.5 Tests unitaires (minimaux)
Pourquoi : Trois fonctions critiques n'ont aucun test — un bug dans le scoring peut produire des briefs vides sans erreur visible.
Périmètre minimal :

scoreSignals.js : tester les cas HIGH/MEDIUM/LOW, les filtres classifications, le cas 0 signal
promptBuilder.js : vérifier que le prompt contient bien les sections attendues
validateSignals.js (nouveau) : tester les cas invalides (titre vide, URL malformée, injection HTML)

Framework recommandé : Vitest (déjà dans l'écosystème Vite) ou Jest

Résumé des phases
PhaseQuandObjectifPhase 1< 24hCorrections fonctionnelles + déploiement RailwayPhase 2Avant partage URLSécurisation + monitoring + tests