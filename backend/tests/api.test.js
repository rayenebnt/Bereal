const fs = require('fs');
const path = require('path');

const TEST_DB = path.join(__dirname, 'test-snapshoot.db');
process.env.DB_PATH = TEST_DB;
process.env.JWT_SECRET = 'test_secret';
if (fs.existsSync(TEST_DB)) fs.unlinkSync(TEST_DB);

const request = require('supertest');
const app = require('../server');

let aliceToken, bobToken, charlieToken;
let alice, bob, charlie;

afterAll(() => {
  if (fs.existsSync(TEST_DB)) fs.unlinkSync(TEST_DB);
});

describe('Snapshoot API', () => {
  test('register users', async () => {
    let res = await request(app).post('/api/users/register').send({
      email: 'alice@test.io', username: 'alice', password: 'password1', displayName: 'Alice',
    });
    expect(res.status).toBe(201);
    aliceToken = res.body.token; alice = res.body.user;

    res = await request(app).post('/api/users/register').send({
      email: 'bob@test.io', username: 'bob', password: 'password1',
    });
    expect(res.status).toBe(201);
    bobToken = res.body.token; bob = res.body.user;

    res = await request(app).post('/api/users/register').send({
      email: 'charlie@test.io', username: 'charlie', password: 'password1',
    });
    expect(res.status).toBe(201);
    charlieToken = res.body.token; charlie = res.body.user;
  });

  test('login', async () => {
    const res = await request(app).post('/api/users/login').send({ email: 'alice@test.io', password: 'password1' });
    expect(res.status).toBe(200);
    expect(res.body.token).toBeDefined();
  });

  test('reject duplicate email', async () => {
    const res = await request(app).post('/api/users/register').send({
      email: 'alice@test.io', username: 'alice2', password: 'password1',
    });
    expect(res.status).toBe(409);
  });

  test('search by email', async () => {
    const res = await request(app).get('/api/users/search?email=bob@test.io').set('Authorization', `Bearer ${aliceToken}`);
    expect(res.status).toBe(200);
    expect(res.body.user.username).toBe('bob');
  });

  test('search by id', async () => {
    const res = await request(app).get(`/api/users/search?id=${bob.id}`).set('Authorization', `Bearer ${aliceToken}`);
    expect(res.status).toBe(200);
    expect(res.body.user.id).toBe(bob.id);
  });

  test('list users with query', async () => {
    const res = await request(app).get('/api/users?q=ali').set('Authorization', `Bearer ${aliceToken}`);
    expect(res.status).toBe(200);
    expect(res.body.users.some((u) => u.username === 'alice')).toBe(true);
  });

  test('update self', async () => {
    const res = await request(app).put(`/api/users/${alice.id}`).set('Authorization', `Bearer ${aliceToken}`).send({ bio: 'hello' });
    expect(res.status).toBe(200);
    expect(res.body.user.bio).toBe('hello');
  });

  test('cannot update another user', async () => {
    const res = await request(app).put(`/api/users/${bob.id}`).set('Authorization', `Bearer ${aliceToken}`).send({ bio: 'x' });
    expect(res.status).toBe(403);
  });

  test('friend request flow', async () => {
    let res = await request(app).post('/api/friends/requests').set('Authorization', `Bearer ${aliceToken}`).send({ userId: bob.id });
    expect(res.status).toBe(201);
    const fid = res.body.friendship.id;

    res = await request(app).post(`/api/friends/requests/${fid}/respond`).set('Authorization', `Bearer ${bobToken}`).send({ action: 'accept' });
    expect(res.status).toBe(200);
    expect(res.body.friendship.status).toBe('accepted');

    res = await request(app).get('/api/friends').set('Authorization', `Bearer ${aliceToken}`);
    expect(res.status).toBe(200);
    expect(res.body.friends.some((f) => f.id === bob.id)).toBe(true);
  });

  test('direct message', async () => {
    const res = await request(app).post('/api/messages/direct').set('Authorization', `Bearer ${aliceToken}`)
      .field('recipientId', bob.id).field('content', 'Hello Bob!');
    expect(res.status).toBe(201);
    expect(res.body.conversationId).toBeDefined();
  });

  test('list conversations', async () => {
    const res = await request(app).get('/api/messages/conversations').set('Authorization', `Bearer ${bobToken}`);
    expect(res.status).toBe(200);
    expect(res.body.conversations.length).toBeGreaterThan(0);
  });

  test('group conversation + message', async () => {
    let res = await request(app).post('/api/messages/conversations').set('Authorization', `Bearer ${aliceToken}`).send({
      name: 'The Squad', participantIds: [bob.id, charlie.id],
    });
    expect(res.status).toBe(201);
    const convId = res.body.conversation.id;

    res = await request(app).post(`/api/messages/conversations/${convId}/messages`).set('Authorization', `Bearer ${aliceToken}`)
      .field('content', 'Hello group!');
    expect(res.status).toBe(201);

    res = await request(app).get(`/api/messages/conversations/${convId}/messages`).set('Authorization', `Bearer ${charlieToken}`);
    expect(res.status).toBe(200);
    expect(res.body.messages.length).toBeGreaterThan(0);
  });

  test('broadcast to a list', async () => {
    const res = await request(app).post('/api/messages/broadcast').set('Authorization', `Bearer ${aliceToken}`)
      .field('recipientIds', JSON.stringify([bob.id, charlie.id])).field('content', 'mass DM');
    // supertest field with array: send each id
    // Above sends a JSON string of array, which our controller normalizes via split(',') only for strings.
    // Provide alternative via repeated fields:
    if (res.status !== 201) {
      const res2 = await request(app).post('/api/messages/broadcast').set('Authorization', `Bearer ${aliceToken}`)
        .field('recipientIds[]', bob.id).field('recipientIds[]', charlie.id).field('content', 'mass DM');
      expect(res2.status).toBe(201);
      return;
    }
    expect(res.status).toBe(201);
  });

  test('stories: create + nearby', async () => {
    const fakeJpg = path.join(__dirname, 'fake.jpg');
    fs.writeFileSync(fakeJpg, Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0]));

    let res = await request(app).post('/api/stories').set('Authorization', `Bearer ${aliceToken}`)
      .field('latitude', '48.8566').field('longitude', '2.3522').field('caption', 'Paris!')
      .attach('media', fakeJpg);
    expect(res.status).toBe(201);

    res = await request(app).get('/api/stories/nearby?latitude=48.86&longitude=2.35&radius=5').set('Authorization', `Bearer ${bobToken}`);
    expect(res.status).toBe(200);
    expect(res.body.stories.length).toBeGreaterThan(0);

    res = await request(app).get('/api/stories/nearby?latitude=40.7128&longitude=-74.0060&radius=5').set('Authorization', `Bearer ${bobToken}`);
    expect(res.body.stories.length).toBe(0);

    fs.unlinkSync(fakeJpg);
  });

  test('auth required', async () => {
    const res = await request(app).get('/api/users');
    expect(res.status).toBe(401);
  });

  test('delete user', async () => {
    const res = await request(app).delete(`/api/users/${charlie.id}`).set('Authorization', `Bearer ${charlieToken}`);
    expect(res.status).toBe(204);
  });
});
