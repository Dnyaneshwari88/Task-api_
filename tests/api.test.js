const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const app = require('../src/app');
const { resetStore } = require('../src/data/store');

let server;
let baseUrl;

async function request(path, options = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {})
    }
  });
  const text = await res.text();
  let body = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = text;
  }
  return { status: res.status, body };
}

async function login(username, password) {
  const res = await request('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ username, password })
  });
  assert.equal(res.status, 200);
  return res.body.token;
}

describe('Task API', () => {
  before((_, done) => {
    server = app.listen(0, () => {
      const { port } = server.address();
      baseUrl = `http://127.0.0.1:${port}`;
      done();
    });
  });

  after((_, done) => {
    server.close(done);
  });

  beforeEach(() => {
    resetStore();
  });

  it('returns health check on GET /', async () => {
    const res = await request('/');
    assert.equal(res.status, 200);
    assert.equal(res.body.message, 'Task API is running');
  });

  it('lists seeded tasks with pagination metadata', async () => {
    const res = await request('/tasks');
    assert.equal(res.status, 200);
    assert.equal(res.body.data.length, 3);
    assert.deepEqual(res.body.pagination, {
      total: 3,
      page: 1,
      limit: 10,
      totalPages: 1
    });
  });

  it('supports pagination, filtering, and sorting on GET /tasks', async () => {
    const paged = await request('/tasks?page=2&limit=2');
    assert.equal(paged.status, 200);
    assert.equal(paged.body.data.length, 1);
    assert.equal(paged.body.data[0].id, 3);
    assert.equal(paged.body.pagination.totalPages, 2);

    const filtered = await request('/tasks?status=pending');
    assert.equal(filtered.status, 200);
    assert.equal(filtered.body.data.length, 1);
    assert.equal(filtered.body.data[0].id, 3);

    const sorted = await request('/tasks?sortBy=priority&order=desc');
    assert.equal(sorted.status, 200);
    assert.deepEqual(
      sorted.body.data.map((t) => t.priority),
      ['high', 'medium', 'low']
    );

    const searched = await request('/tasks?search=validation');
    assert.equal(searched.status, 200);
    assert.equal(searched.body.data.length, 1);
    assert.equal(searched.body.data[0].id, 2);
  });

  it('returns 400 on invalid query parameters', async () => {
    const res = await request('/tasks?page=0&sortBy=unknown');
    assert.equal(res.status, 400);
    assert.ok(Array.isArray(res.body.errors));
  });

  it('retrieves a single task and handles invalid/missing IDs', async () => {
    const ok = await request('/tasks/1');
    assert.equal(ok.status, 200);
    assert.equal(ok.body.data.id, 1);

    const badId = await request('/tasks/abc');
    assert.equal(badId.status, 400);

    const missing = await request('/tasks/999');
    assert.equal(missing.status, 404);
  });

  it('rejects unauthenticated write requests with 401', async () => {
    const createRes = await request('/tasks', {
      method: 'POST',
      body: JSON.stringify({ title: 'Test', description: 'Needs auth' })
    });
    assert.equal(createRes.status, 401);

    const updateRes = await request('/tasks/1', {
      method: 'PUT',
      body: JSON.stringify({ title: 'Test', description: 'Needs auth' })
    });
    assert.equal(updateRes.status, 401);

    const deleteRes = await request('/tasks/1', { method: 'DELETE' });
    assert.equal(deleteRes.status, 401);
  });

  it('creates and updates tasks when authenticated and validates payloads', async () => {
    const userToken = await login('user', 'user123');
    const authHeader = { Authorization: `Bearer ${userToken}` };

    const invalid = await request('/tasks', {
      method: 'POST',
      headers: authHeader,
      body: JSON.stringify({ title: '' })
    });
    assert.equal(invalid.status, 400);
    assert.ok(invalid.body.errors.length >= 2);

    const created = await request('/tasks', {
      method: 'POST',
      headers: authHeader,
      body: JSON.stringify({
        title: 'Review pull request',
        description: 'Check error middleware and tests',
        priority: 'high'
      })
    });
    assert.equal(created.status, 201);
    assert.equal(created.body.data.id, 4);
    assert.equal(created.body.data.createdBy, 'user');
    assert.equal(created.body.data.status, 'pending');

    const updated = await request('/tasks/4', {
      method: 'PUT',
      headers: authHeader,
      body: JSON.stringify({
        title: 'Review pull request (updated)',
        description: 'Checked and approved',
        status: 'completed'
      })
    });
    assert.equal(updated.status, 200);
    assert.equal(updated.body.data.status, 'completed');
    assert.equal(updated.body.data.priority, 'high');
  });

  it('enforces ownership on PUT and admin role on DELETE', async () => {
    const userToken = await login('user', 'user123');
    const adminToken = await login('admin', 'admin123');

    // Task 1 belongs to admin, so standard user cannot modify it
    const forbiddenPut = await request('/tasks/1', {
      method: 'PUT',
      headers: { Authorization: `Bearer ${userToken}` },
      body: JSON.stringify({ title: 'Hijack', description: 'Should fail' })
    });
    assert.equal(forbiddenPut.status, 403);

    // Standard user cannot delete tasks
    const forbiddenDel = await request('/tasks/2', {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${userToken}` }
    });
    assert.equal(forbiddenDel.status, 403);

    // Admin can delete any task
    const deleted = await request('/tasks/2', {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    assert.equal(deleted.status, 200);
    assert.equal(deleted.body.data.id, 2);

    const afterDelete = await request('/tasks/2');
    assert.equal(afterDelete.status, 404);
  });

  it('handles malformed JSON and unknown routes gracefully', async () => {
    const badJson = await fetch(`${baseUrl}/tasks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{"title": "broken"'
    });
    assert.equal(badJson.status, 400);
    const badJsonBody = await badJson.json();
    assert.equal(badJsonBody.error, 'Malformed JSON in request body');

    const notFound = await request('/does-not-exist');
    assert.equal(notFound.status, 404);
  });
});
