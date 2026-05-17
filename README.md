# Snapshoot

Plateforme sociale "snap & share" type Snapchat / BeReal, ciblant les 16–35 ans.
Le projet propose à la fois un **backend Node.js (architecture microservices)**
et une **application mobile React Native** (Android + iOS via Expo).

> Tous les livrables demandés dans le cahier des charges (cf. `docs/SUJET.md`) sont implémentés.

## Sommaire

| Critère                              | Points | Implémenté          |
|--------------------------------------|--------|---------------------|
| Gestion utilisateur (CRUD)           | 4      | ✅ `users` service  |
| Trouver des amis (par email / id)    | 2      | ✅ `friends` + recherche utilisateur |
| Envoyer messages / images à 1 user   | 4      | ✅ `messages/direct` |
| Envoyer à un groupe                  | 5      | ✅ groupe + broadcast |
| Découverte par géolocalisation       | 3      | ✅ `stories/nearby` |
| Documentation                        | 2      | ✅ `README.md`, `docs/` |
| Bonus iOS                            | +2     | ✅ via Expo         |

## Architecture

```
┌──────────────┐        REST/JSON        ┌────────────────────────────┐
│ Mobile App   │ ──────────────────────► │   API Gateway (Express)    │
│ (Expo / RN)  │ ◄────────────────────── │  ┌──────────────────────┐  │
│ Android + iOS│   /api/users            │  │ users  (auth + CRUD) │  │
└──────────────┘   /api/friends          │  │ friends              │  │
                   /api/messages         │  │ messages (DM/groupe) │  │
                   /api/stories          │  │ stories (geo TTL 24h)│  │
                                         │  └──────────────────────┘  │
                                         │  SQLite + uploads/ (média) │
                                         └────────────────────────────┘
```

Chaque domaine du backend est isolé dans `backend/src/services/<domaine>/`
(`routes.js` + `controller.js`), ce qui permet de migrer facilement chaque
"service" vers un déploiement séparé (microservice) ou vers un BaaS
(Firebase / Supabase) sans changer la signature des endpoints.

## Démarrage rapide

### Pré-requis
- Node.js 18+ et npm
- Expo CLI (`npm i -g expo` ou via `npx`)
- Un émulateur Android (Android Studio) ou un téléphone avec l'app **Expo Go**

### 1) Backend

```bash
cd backend
cp .env.example .env       # ajuster JWT_SECRET pour la prod
npm install
npm start                  # http://localhost:4000
```

Lancer les tests :
```bash
npm test
```

### 2) App mobile

```bash
cd mobile
npm install
npm run android            # ou: npm run ios  /  npm start
```

**Important — URL de l'API** : par défaut, le mobile utilise
`http://10.0.2.2:4000` (alias émulateur Android ↔ localhost de l'hôte).
Sur un appareil physique ou un simulateur iOS, change la valeur
`extra.apiUrl` dans `mobile/app.json` pour pointer vers l'IP locale
de la machine qui exécute le backend (ex. `http://192.168.1.42:4000`).

### Test rapide via curl

```bash
# 1. créer un utilisateur
curl -X POST http://localhost:4000/api/users/register \
  -H "Content-Type: application/json" \
  -d '{"email":"alice@snap.io","username":"alice","password":"pass1234"}'

# 2. récupérer un token, puis rechercher par email
TOKEN="..."
curl -H "Authorization: Bearer $TOKEN" \
  "http://localhost:4000/api/users/search?email=alice@snap.io"

# 3. découvrir des stories à 10 km de Paris
curl -H "Authorization: Bearer $TOKEN" \
  "http://localhost:4000/api/stories/nearby?latitude=48.8566&longitude=2.3522&radius=10"
```

## Fonctionnalités côté mobile

| Onglet     | Écran                        | Fonctions                                                          |
|------------|------------------------------|--------------------------------------------------------------------|
| Chats      | Liste des conversations      | Conversations 1-à-1 et de groupe, dernier message                  |
|            | Chat                         | Envoi texte + photo + vidéo ≤10 s, polling 4 s                     |
|            | Nouveau message              | Sélection multiple → DM, broadcast ou création de groupe           |
| Friends    | Friends / Requests / Find    | Recherche email/username, demande d'ami, accept/decline             |
| Stories    | Liste géolocalisée           | Filtre par rayon (1/5/10/50 km), distance affichée                  |
|            | Création                     | Caméra ou galerie, caption, position GPS auto                      |
| Profile    | Profil                       | Update displayName/bio, logout, suppression de compte              |

## Stack technique

- **Backend** : Node 18, Express 4, SQLite (better-sqlite3), JWT, bcrypt, multer
- **Mobile**  : React Native 0.74 via Expo 51, React Navigation, AsyncStorage, expo-location, expo-image-picker, expo-camera
- **Tests**   : Jest + Supertest (couvre auth, CRUD, friends, DM, broadcast, group, stories)

## Documentation détaillée

- [`docs/API.md`](docs/API.md) — Documentation complète de l'API REST
- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — Choix d'architecture et flux
- [`docs/INSTALLATION.md`](docs/INSTALLATION.md) — Installation détaillée pas-à-pas
- [`docs/SUJET.md`](docs/SUJET.md) — Cahier des charges d'origine

## Sécurité

- Hash bcrypt des mots de passe (10 rounds)
- JWT signé HS256 avec expiration 7 j
- Middleware `authRequired` sur toutes les routes sauf register/login
- Vérification d'appartenance pour chaque conversation
- Filtrage du type MIME et limite de taille à 50 Mo sur les uploads

## Limites connues / pistes d'amélioration

- Polling 4 s pour les messages (WebSocket / Socket.io en suite logique)
- Stockage local des médias (à remplacer par S3/Cloudinary en prod)
- Pas encore de notifications push (Expo Notifications côté mobile facile à brancher)
- Trim vidéo côté client à <10 s pourrait être renforcé par re-encodage côté serveur
