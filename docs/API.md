# Snapshoot — Référence API REST

Toutes les routes sont préfixées par `/api`. Toutes les réponses sont en JSON.
Toutes les routes sauf `/users/register` et `/users/login` exigent
un header `Authorization: Bearer <jwt>`.

## Sommaire

- [Users](#users)
- [Friends](#friends)
- [Messages](#messages)
- [Stories](#stories)
- [Codes d'erreur](#codes-derreur)

---

## Users

### `POST /api/users/register`
Crée un compte. Renvoie le user et un JWT.

```json
{ "email": "a@b.io", "username": "alice", "password": "min6chars", "displayName": "Alice" }
```
→ `201` `{ "user": {...}, "token": "..." }`

### `POST /api/users/login`
```json
{ "email": "a@b.io", "password": "min6chars" }
```
→ `200` `{ "user": {...}, "token": "..." }`

### `GET /api/users/me`
Renvoie l'utilisateur courant. *(auth)*

### `GET /api/users/search?email=…` / `?id=…` / `?username=…`
Recherche un utilisateur **par valeur spécifique** (cf. cahier des charges).
*(auth)* → `200` `{ "user": {...} }` ou `404`.

### `GET /api/users?q=ali`
Recherche fuzzy par fragment d'email / username / displayName. *(auth)*

### `GET /api/users/:id`
Récupère un utilisateur par ID. *(auth)*

### `PUT /api/users/:id`
Met à jour son propre profil (sinon `403`). Champs : `displayName`, `bio`, `avatarUrl`, `password`. *(auth)*

### `DELETE /api/users/:id`
Supprime son propre compte (cascade sur friendships, conversations, messages, stories). *(auth)*

---

## Friends

### `GET /api/friends`
Liste de mes amis (statut `accepted`). *(auth)*

### `GET /api/friends/pending`
`{ incoming: [...], outgoing: [...] }`. *(auth)*

### `POST /api/friends/requests`
```json
{ "userId": "uuid-cible" }
```
→ `201` `{ "friendship": { id, status: "pending", ... } }`

### `POST /api/friends/requests/:id/respond`
```json
{ "action": "accept" }    // ou "decline"
```

### `DELETE /api/friends/:userId`
Supprime la relation d'amitié. *(auth)*

---

## Messages

Toutes les routes sont multi-part friendly : un fichier optionnel `media`
(image ou vidéo MP4/QuickTime/WebM, max 50 Mo, vidéo ≤10 s côté client).

### `POST /api/messages/direct`  *(multipart)*
Envoie un message à **une personne** (crée la conversation 1-à-1 si besoin).
- `recipientId` (string, requis)
- `content` (string, optionnel si media)
- `media` (file, optionnel si content)

→ `201` `{ "conversationId", "message": {...} }`

### `POST /api/messages/broadcast`  *(multipart)*
Envoie le même message/média à **une liste** d'utilisateurs (chacun reçoit
dans sa conversation 1-à-1 avec l'expéditeur).
- `recipientIds[]` (array, requis) — passer plusieurs fois ou en string `"id1,id2"`
- `content` / `media` (au moins un)

→ `201` `{ "delivered": [{ recipientId, conversationId, messageId }, ...] }`

### `POST /api/messages/conversations`
Crée une conversation **de groupe**.
```json
{ "name": "Squad", "participantIds": ["uuid1", "uuid2", "uuid3"] }
```
L'auteur est automatiquement ajouté. → `201` `{ "conversation": {...} }`

### `GET /api/messages/conversations`
Liste les conversations de l'utilisateur (DM + groupes), avec dernier
message et participants enrichis.

### `GET /api/messages/conversations/:id`
Détails d'une conversation (vérifie l'appartenance).

### `GET /api/messages/conversations/:id/messages?limit=100`
Liste les messages (par ordre chronologique).

### `POST /api/messages/conversations/:id/messages` *(multipart)*
Poste dans une conversation existante (DM ou groupe).
- `content` / `media` (au moins un)

---

## Stories

Les stories sont géolocalisées et expirent après **24 h**.

### `POST /api/stories` *(multipart, auth)*
- `latitude` (float, requis)
- `longitude` (float, requis)
- `caption` (string, optionnel)
- `media` (file, requis)

→ `201` `{ "story": {...} }`

### `GET /api/stories/nearby?latitude=&longitude=&radius=10`
Cherche les stories actives autour d'un point (rayon en km, max 200).
Filtrage haversine côté serveur. → `{ stories: [{ ..., distanceKm }] }`

### `GET /api/stories/me`
Mes stories actives.

### `GET /api/stories/user/:userId`
Stories actives d'un autre utilisateur.

### `DELETE /api/stories/:id`
Supprime sa propre story.

---

## Codes d'erreur

| Code | Signification typique                              |
|------|----------------------------------------------------|
| 400  | Paramètres manquants ou invalides                  |
| 401  | Pas de token ou token expiré                       |
| 403  | Non autorisé (autre user, non participant)         |
| 404  | Ressource introuvable                              |
| 409  | Conflit (email déjà utilisé, amitié existante)     |
| 415  | Type de média non supporté                         |
| 500  | Erreur serveur (log côté backend)                  |

Format de l'erreur :
```json
{ "error": "Message explicite" }
```
