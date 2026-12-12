const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const db = require('./setup'); // must load first: sets NODE_ENV=test
const request = require('supertest');
const app = require('../src/app');
const Application = require('../src/models/Application');

before(db.connect);
after(db.close);

let token;
let otherToken;

async function registerUser(email) {
  const res = await request(app)
    .post('/api/auth/register')
    .send({ name: 'Test', email, password: 'secret123' });
  return res.body.token;
}

const api = (method, url, tok = token) =>
  request(app)[method](url).set('Authorization', `Bearer ${tok}`);

const errorFields = (res) => res.body.details.map((d) => d.field);

beforeEach(async () => {
  await db.clear();
  token = await registerUser('a@test.com');
  otherToken = await registerUser('b@test.com');
});

describe('Applications CRUD', () => {
  it('requires authentication', async () => {
    const res = await request(app).get('/api/applications');
    assert.equal(res.status, 401);
  });

  it('creates an application and stores it in the database', async () => {
    const res = await api('post', '/api/applications').send({
      company: 'Acme', role: 'SDE Intern', status: 'applied', salary: 25000,
    });

    assert.equal(res.status, 201);
    assert.equal(res.body.data.company, 'Acme');
    assert.equal(res.body.data.status, 'applied');
    assert.ok(res.body.data.appliedOn, 'appliedOn is set automatically for non-wishlist status');

    const inDb = await Application.findById(res.body.data._id);
    assert.equal(inDb.company, 'Acme');
    assert.equal(inDb.salary, 25000);
  });

  it('validates required fields, status, URL, dates and salary', async () => {
    const res = await api('post', '/api/applications').send({
      status: 'hired', jobUrl: 'not a url', appliedOn: 'yesterday', salary: -1,
    });

    assert.equal(res.status, 400);
    const fields = errorFields(res);
    for (const f of ['company', 'role', 'status', 'jobUrl', 'appliedOn', 'salary']) {
      assert.ok(fields.includes(f), `missing error for ${f}`);
    }
    assert.equal(await Application.countDocuments(), 0);
  });

  it('ignores fields the client must not set, such as user', async () => {
    const res = await api('post', '/api/applications').send({
      company: 'Acme', role: 'Dev', user: '507f1f77bcf86cd799439011',
    });
    assert.equal(res.status, 201);
    const me = await api('get', '/api/auth/me');
    assert.equal(res.body.data.user, me.body.user._id);
  });

  it('reads, updates and deletes an application', async () => {
    const { body } = await api('post', '/api/applications').send({ company: 'Acme', role: 'Dev' });
    const id = body.data._id;

    const got = await api('get', `/api/applications/${id}`);
    assert.equal(got.status, 200);
    assert.equal(got.body.data.status, 'wishlist');
    assert.equal(got.body.data.appliedOn, undefined);

    const updated = await api('patch', `/api/applications/${id}`).send({ status: 'interview', notes: 'Round 1 on Monday' });
    assert.equal(updated.status, 200);
    assert.equal(updated.body.data.status, 'interview');
    assert.equal(updated.body.data.notes, 'Round 1 on Monday');
    assert.equal(updated.body.data.company, 'Acme'); // untouched fields kept
    assert.ok(updated.body.data.appliedOn);

    const del = await api('delete', `/api/applications/${id}`);
    assert.equal(del.status, 200);
    assert.equal(await Application.countDocuments(), 0);
    assert.equal((await api('get', `/api/applications/${id}`)).status, 404);
  });

  it('rejects an empty company on update', async () => {
    const { body } = await api('post', '/api/applications').send({ company: 'Acme', role: 'Dev' });
    const res = await api('patch', `/api/applications/${body.data._id}`).send({ company: '   ' });
    assert.equal(res.status, 400);
  });

  it('returns 400 for a malformed id and 404 for an unknown one', async () => {
    assert.equal((await api('get', '/api/applications/123')).status, 400);
    assert.equal((await api('get', '/api/applications/507f1f77bcf86cd799439011')).status, 404);
  });

  it("does not let one user see or change another user's application", async () => {
    const { body } = await api('post', '/api/applications').send({ company: 'Secret', role: 'Dev' });
    const id = body.data._id;

    assert.equal((await api('get', `/api/applications/${id}`, otherToken)).status, 404);
    assert.equal((await api('patch', `/api/applications/${id}`, otherToken).send({ status: 'offer' })).status, 404);
    assert.equal((await api('delete', `/api/applications/${id}`, otherToken)).status, 404);

    const list = await api('get', '/api/applications', otherToken);
    assert.equal(list.body.data.length, 0);
    assert.equal((await Application.findById(id)).status, 'wishlist');
  });
});

describe('Listing, filtering and stats', () => {
  beforeEach(async () => {
    const soon = new Date(Date.now() + 2 * 86400000).toISOString();
    for (const a of [
      { company: 'Acme', role: 'Frontend Intern', status: 'applied', followUpOn: soon },
      { company: 'Globex', role: 'Backend Intern', status: 'interview' },
      { company: 'Initech', role: 'Data Intern', status: 'rejected' },
      { company: 'Umbrella', role: 'Frontend Dev', status: 'wishlist' },
    ]) {
      await api('post', '/api/applications').send(a);
    }
  });

  it('filters by status', async () => {
    const res = await api('get', '/api/applications?status=interview');
    assert.deepEqual(res.body.data.map((a) => a.company), ['Globex']);
  });

  it('searches case-insensitively and treats regex characters literally', async () => {
    const res = await api('get', '/api/applications?search=frontend&sort=company');
    assert.deepEqual(res.body.data.map((a) => a.company), ['Acme', 'Umbrella']);

    const special = await api('get', '/api/applications?search=.*');
    assert.equal(special.status, 200);
    assert.equal(special.body.data.length, 0);
  });

  it('paginates results', async () => {
    const res = await api('get', '/api/applications?limit=3&page=2&sort=company');
    assert.deepEqual(res.body.data.map((a) => a.company), ['Umbrella']);
    assert.deepEqual(res.body.pagination, { page: 2, limit: 3, total: 4, pages: 2 });
  });

  it('rejects invalid query parameters', async () => {
    assert.equal((await api('get', '/api/applications?status=foo')).status, 400);
    assert.equal((await api('get', '/api/applications?limit=1000')).status, 400);
  });

  it('computes stats per user', async () => {
    const res = await api('get', '/api/applications/stats');
    assert.equal(res.status, 200);
    assert.equal(res.body.data.total, 4);
    assert.deepEqual(res.body.data.byStatus, { wishlist: 1, applied: 1, interview: 1, offer: 0, rejected: 1 });
    assert.equal(res.body.data.responseRate, 67); // 2 responses out of 3 submitted
    assert.deepEqual(res.body.data.upcomingFollowUps.map((a) => a.company), ['Acme']);

    const other = await api('get', '/api/applications/stats', otherToken);
    assert.equal(other.body.data.total, 0);
  });
});

describe('Error handling', () => {
  it('returns JSON 404 for unknown routes', async () => {
    const res = await request(app).get('/api/nope');
    assert.equal(res.status, 404);
    assert.equal(res.body.success, false);
  });

  it('returns 400 for malformed JSON', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email":');
    assert.equal(res.status, 400);
    assert.equal(res.body.message, 'Malformed JSON body');
  });
});
