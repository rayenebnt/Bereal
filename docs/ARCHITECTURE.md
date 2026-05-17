# Architecture Snapshoot

## Vue d'ensemble

Snapshoot est découpé en **deux livrables** :

1. Un **backend HTTP** organisé en services autonomes (users, friends, messages, stories), exécutés ensemble dans un seul process Express pour la simplicité locale, mais facilement séparables.
2. Une **application mobile** universelle Android / iOS bâtie sur Expo + React Native.

L'architecture suit un schéma "API Gateway + Services" :

```
                        ┌────────────────────────┐
                        │   Mobile (Expo / RN)   │
                        │  Android · iOS · Web   │
                        └────────────┬───────────┘
                                     │ HTTPS / JSON
                                     ▼
                        ┌────────────────────────┐
                        │   Express API Router   │
                        │   /api/{domaine}       │
                        └────────────┬───────────┘
       ┌──────────────┬──────────────┼──────────────┬──────────────┐
       ▼              ▼              ▼              ▼              ▼
   users svc     friends svc    messages svc    stories svc     uploads/
   (auth+CRUD)   (graph        (DM/group/      (geo+TTL)     (multer FS)
                  d'amis)       broadcast)
       \              \              │              /
        \              \             ▼             /
         └───────────► SQLite (better-sqlite3) ◄──┘
```

## Choix technologiques

| Composant | Choix | Raison |
|-----------|-------|--------|
| Runtime backend | Node.js 18 | Performance I/O bound, écosystème large |
| Framework | Express 4 | Minimaliste, mature, parfait pour un gateway |
| DB | SQLite (better-sqlite3) | Zéro config, fichier portable, suffisant pour démo + tests, swap facile vers PG |
| Auth | JWT (HS256) | Stateless, fonctionne sur mobile sans cookies |
| Hash | bcryptjs (10 rounds) | Standard, pas de dépendance native pour la portabilité |
| Upload | multer + disque local | Simple à démontrer; à remplacer par S3/Cloudinary en prod |
| Mobile | Expo SDK 51 | Build Android + iOS depuis une seule base de code |
| Navigation | React Navigation 6 | Stack + Tabs natifs |
| Stockage local mobile | AsyncStorage | JWT + cache user |

## Modèle de données

```sql
users(id, email UNIQUE, username UNIQUE, password_hash, display_name, bio, avatar_url, created_at, updated_at)

friendships(id, requester_id → users, addressee_id → users, status, created_at)
  status ∈ {pending, accepted, declined}

conversations(id, name, is_group, created_by, created_at)
conversation_participants(conversation_id, user_id, joined_at)

messages(id, conversation_id, sender_id, content, media_url, media_type, created_at)

stories(id, user_id, media_url, media_type, caption, latitude, longitude, created_at, expires_at)
```

Index :
- `users(email)`, `users(username)` pour la recherche par valeur spécifique
- `messages(conversation_id, created_at)` pour la pagination chronologique
- `stories(latitude, longitude, expires_at)` pour pré-filtrer les nearby

## Flux clés

### 1. DM avec image
```
Mobile          API                            DB / FS
  │  POST /messages/direct (multipart)
  ├─►│
  │  │ multer écrit le fichier dans uploads/  ─►  FS
  │  │ getOrCreateDirectConversation()        ─►  conversations / participants
  │  │ INSERT messages                        ─►  messages
  │◄─┤ 201 + media_url
```

### 2. Broadcast
Le contrôleur boucle sur `recipientIds`, pour chacun il garantit une
conversation 1-à-1 et insère un message — le média est uploadé **une seule
fois**, les messages réutilisent l'URL.

### 3. Stories nearby
1. Pré-filtre par bounding box (lat ± Δ, lng ± Δ) — utilise les index SQLite.
2. Calcul haversine en JS sur les candidats.
3. Tri par distance croissante.
4. Filtre `expires_at > now` pour ne renvoyer que les stories actives.

Complexité acceptable jusqu'à ~10k stories actives. Pour passer à l'échelle :
PostgreSQL + PostGIS (`ST_DWithin`) ou un index géospatial type S2/H3.

## Sécurité

- **Auth** : tous les endpoints sensibles passent par le middleware `authRequired`.
- **Autorisation** :
  - `PUT/DELETE /users/:id` exige `req.user.id === req.params.id`.
  - Lecture / écriture dans une conversation : vérification `conversation_participants`.
  - Suppression d'une story : check `story.user_id === req.user.id`.
- **Validation** : email regex, password ≥ 6, coordonnées GPS bornées, type MIME whitelisté, taille ≤ 50 MB.
- **CORS** activé pour le client mobile / dev.

## Évolutivité — passage à de vrais microservices

Chaque dossier `backend/src/services/<x>/` contient `routes.js` + `controller.js`
qui n'utilisent que `db`, `auth` et `upload`. Pour extraire un service :

1. Copier `controller.js` + `routes.js` dans un nouveau projet.
2. Brancher la même DB (ou la sienne propre) et ajouter un `server.js` minimal.
3. Mettre l'API Gateway (Express) en proxy via `http-proxy-middleware`.

L'approche est volontairement **monolithique modulaire** : pratique pour la
démo, tout en restant prête à être éclatée.

## Cycle de vie d'une session mobile

1. Au démarrage, `AuthContext` lit le token AsyncStorage. Si présent, il
   appelle `/users/me` pour valider — sinon redirection vers `Login`.
2. Toutes les requêtes passent par `api/client.js` qui injecte le header
   `Authorization`. Si une 401 arrive, l'utilisateur est déconnecté.
3. L'écran Chat fait un polling léger toutes les 4 s. Pour un vrai produit,
   passer à WebSocket via `socket.io` est trivial.
