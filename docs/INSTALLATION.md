# Installation pas-à-pas

## Pré-requis

- Node.js **18 ou plus récent** (`node -v`)
- npm 9+ (livré avec Node)
- Pour le mobile :
  - **Android** : Android Studio + un AVD (émulateur) **ou** un téléphone Android avec l'app **Expo Go** (Play Store)
  - **iOS** (bonus) : macOS + Xcode pour le simulateur, ou un iPhone avec **Expo Go** (App Store)

## 1) Backend

```bash
git clone <repo>
cd snapshoot/backend
cp .env.example .env
# Edite .env : remplace JWT_SECRET par une valeur forte en production
npm install
npm start
```

Le serveur écoute sur `http://localhost:4000`. Healthcheck : `GET /health`.

### Variables d'environnement

| Variable | Défaut | Description |
|----------|--------|-------------|
| `PORT` | `4000` | Port HTTP |
| `JWT_SECRET` | `dev_secret_change_me` | **À changer en production** |
| `JWT_EXPIRES_IN` | `7d` | Durée de vie des tokens |
| `DB_PATH` | `./snapshoot.db` | Fichier SQLite |
| `UPLOAD_DIR` | `./uploads` | Dossier pour les médias |

### Lancer les tests

```bash
npm test
```

Couvre register / login, CRUD utilisateurs, recherche par email/id, demandes
d'ami, DM, broadcast, conversation de groupe, création + recherche stories
géolocalisées, et contrôles d'auth.

## 2) App mobile

```bash
cd ../mobile
npm install
```

### Configuration de l'URL backend

Le fichier `mobile/app.json` contient :

```json
"extra": { "apiUrl": "http://10.0.2.2:4000" }
```

- `10.0.2.2` est l'alias spécial **émulateur Android** → `localhost` de l'hôte. C'est la valeur par défaut.
- Sur **simulateur iOS**, mettre `http://localhost:4000`.
- Sur un **téléphone physique** (Expo Go), mets l'IP de ta machine sur ton WiFi, par ex. `http://192.168.1.42:4000` (vérifier avec `ipconfig` / `ifconfig`).
- Assure-toi que le pare-feu autorise le port 4000.

### Lancement

```bash
# Émulateur Android (doit déjà être démarré dans Android Studio)
npm run android

# Simulateur iOS (macOS uniquement)
npm run ios

# QR code Expo Go (téléphone physique)
npm start
```

### Démo rapide

1. Lance le backend.
2. Démarre l'app, **clique sur "Sign up"**, crée un compte.
3. Crée un second compte (depuis un autre device ou en te déconnectant).
4. Onglet **Friends → Find**, tape un fragment du username → bouton **Add**.
5. Sur l'autre device : onglet **Friends → Requests → Accept**.
6. Onglet **Chats → ＋** → coche l'ami → tape un message ou pièce-jointe 📷 → **Send**.
7. Onglet **Stories → ＋ Post** → caméra/galerie + caption → publie (24 h).
8. Onglet **Stories** → modifie le rayon (1/5/10/50 km).

## 3) Déploiement

### Backend
- Pousser le dossier `backend/` sur Railway / Render / Fly.io.
- Définir `JWT_SECRET` côté plateforme, monter un volume pour `uploads/` ou brancher S3.
- Pour Postgres : remplacer `better-sqlite3` par `pg` et adapter la syntaxe SQL.

### Mobile
- `npx expo prebuild` puis `eas build --platform android` pour un APK.
- iOS : `eas build --platform ios` (requiert un compte Apple Developer).

## Dépannage

| Symptôme | Cause / Fix |
|----------|-------------|
| `Network request failed` côté mobile | URL `apiUrl` incorrecte ou pare-feu — vérifier IP, port 4000, même réseau WiFi |
| Carte des stories vide | Permission GPS refusée — autoriser dans les paramètres de l'app |
| `Unsupported media type` | Le serveur n'accepte que les MIME image/* et video/{mp4,quicktime,webm} |
| 401 sur toutes les routes | Token expiré — se reconnecter (token = 7j par défaut) |
| Échec `npm install` côté backend (better-sqlite3) | Installer build tools : `apt install build-essential python3` (Linux) ou Xcode CLT (macOS) |
