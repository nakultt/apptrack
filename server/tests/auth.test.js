const { describe, it, before, after, afterEach, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const db = require('./setup'); // must load first: sets NODE_ENV=test
const request = require('supertest');
const app = require('../src/app');
const User = require('../src/models/User');

before(db.connect);
afterEach(db.clear);
after(db.close);

const valid = { name: 'Asha', email: 'Asha@Example.com', password: 'secret123' };

describe('POST /api/auth/register', () => {
  it('creates a user, hashes the password and returns a token', async () => {
    const res = await request(app).post('/api/auth/register').send(valid);

    assert.equal(res.status, 201);
    assert.equal(typeof res.body.token, 'string');
    assert.equal(res.body.user.name, 'Asha');
    assert.equal(res.body.user.email, 'asha@example.com'); // normalised to lowercase
    assert.equal(res.body.user.password, undefined); // never sent to the client

    const stored = await User.findOne({ email: 'asha@example.com' }).select('+password');
    assert.notEqual(stored.password, valid.password);
    assert.match(stored.password, /^\$2[ab]\$/); // bcrypt hash
  });

  it('rejects invalid input with field-level errors', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: '', email: 'not-an-email', password: 'short' });

    assert.equal(res.status, 400);
    const fields = res.body.details.map((d) => d.field);
    for (const f of ['name', 'email', 'password']) assert.ok(fields.includes(f), `missing error for ${f}`);
  });

  it('rejects a duplicate email (case-insensitive)', async () => {
    await request(app).post('/api/auth/register').send(valid);
    const res = await request(app)
      .post('/api/auth/register')
      .send({ ...valid, email: 'ASHA@example.com' });

    assert.equal(res.status, 409);
  });
});

describe('POST /api/auth/login', () => {
  beforeEach(() => request(app).post('/api/auth/register').send(valid));

  it('logs in with correct credentials', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: valid.email, password: valid.password });
    assert.equal(res.status, 200);
    assert.equal(typeof res.body.token, 'string');
  });

  it('returns the same 401 for a wrong password and an unknown email', async () => {
    const wrongPw = await request(app).post('/api/auth/login').send({ email: valid.email, password: 'nope12345' });
    const noUser = await request(app).post('/api/auth/login').send({ email: 'x@y.com', password: 'nope12345' });

    assert.equal(wrongPw.status, 401);
    assert.equal(noUser.status, 401);
    assert.equal(wrongPw.body.message, noUser.body.message);
  });
});

describe('GET /api/auth/me', () => {
  it('returns the current user for a valid token', async () => {
    const { body } = await request(app).post('/api/auth/register').send(valid);
    const res = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${body.token}`);
    assert.equal(res.status, 200);
    assert.equal(res.body.user.email, 'asha@example.com');
  });

  it('rejects missing and invalid tokens', async () => {
    assert.equal((await request(app).get('/api/auth/me')).status, 401);
    const bad = await request(app).get('/api/auth/me').set('Authorization', 'Bearer garbage');
    assert.equal(bad.status, 401);
  });
});
