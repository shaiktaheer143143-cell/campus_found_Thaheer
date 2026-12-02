import assert from 'node:assert/strict';
import test from 'node:test';
import { createApp } from '../src/app.js';
import { closeDb } from '../src/config/db.js';

let server;
let baseUrl;
let studentToken;
let otherStudentToken;
let adminToken;
let createdItemId;
let createdClaimId;

test.before(async () => {
  process.env.NODE_ENV = 'test';
  const app = createApp({ dbPath: ':memory:', autoSeed: true });
  await new Promise((resolve) => {
    server = app.listen(0, () => {
      const { port } = server.address();
      baseUrl = `http://127.0.0.1:${port}`;
      resolve();
    });
  });
});

test.after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  closeDb();
});

async function api(path, options = {}) {
  const headers = { ...(options.headers || {}) };
  let body = options.body;
  if (body && typeof body === 'object') {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(body);
  }
  const res = await fetch(`${baseUrl}${path}`, { ...options, headers, body });
  const data = await res.json();
  return { status: res.status, data };
}

test('TC01: Health check returns 200', async () => {
  const { status, data } = await api('/api/health');
  assert.equal(status, 200);
  assert.equal(data.success, true);
});

test('TC02: Seeded dataset has at least 10 sample items', async () => {
  const { status, data } = await api('/api/items');
  assert.equal(status, 200);
  assert.ok(data.total >= 12);
  assert.ok(data.items.length >= 12);
});

test('TC03: Register new student succeeds and forces student role', async () => {
  const { status, data } = await api('/api/auth/register', {
    method: 'POST',
    body: {
      name: 'Test Student',
      email: 'test.student@saiuniversity.edu.in',
      student_id: 'SCDS2026101',
      password: 'Password123!',
      role: 'admin', // Should be ignored by server
    },
  });
  assert.equal(status, 201);
  assert.equal(data.user.role, 'student');
  assert.ok(data.token);
  studentToken = data.token;
});

test('TC04: Invalid registration input returns 400', async () => {
  const { status, data } = await api('/api/auth/register', {
    method: 'POST',
    body: { name: 'X', email: 'bad-email', password: '12' },
  });
  assert.equal(status, 400);
  assert.equal(data.success, false);
});

test('TC05: Unauthenticated item creation returns 401', async () => {
  const { status } = await api('/api/items', {
    method: 'POST',
    body: {
      title: 'Unauthorized Test',
      type: 'lost',
      category: 'Electronics',
      description: 'Should fail without authentication token.',
      location: 'Central Library',
      item_date: '2026-11-28',
    },
  });
  assert.equal(status, 401);
});

test('TC06: Authenticated student can create, search, and update item', async () => {
  const created = await api('/api/items', {
    method: 'POST',
    headers: { Authorization: `Bearer ${studentToken}` },
    body: {
      title: 'Logitech MX Master 3S Mouse',
      type: 'lost',
      category: 'Electronics',
      description: 'Graphite wireless mouse lost near computer lab seating row 3.',
      location: 'Computer Lab 2',
      item_date: '2026-11-28',
    },
  });
  assert.equal(created.status, 201);
  createdItemId = created.data.item.id;

  const filtered = await api('/api/items?type=lost&category=Electronics&q=Logitech');
  assert.equal(filtered.status, 200);
  assert.equal(filtered.data.items.length, 1);
  assert.equal(filtered.data.items[0].id, createdItemId);

  const updated = await api(`/api/items/${createdItemId}`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${studentToken}` },
    body: { location: 'Computer Lab 2 - Desk 12' },
  });
  assert.equal(updated.status, 200);
  assert.equal(updated.data.item.location, 'Computer Lab 2 - Desk 12');
});

test('TC07: Non-owner student cannot modify another user item (403)', async () => {
  const loginRes = await api('/api/auth/login', {
    method: 'POST',
    body: {
      email: 'priya.nair@saiuniversity.edu.in',
      password: 'Password123!',
    },
  });
  assert.equal(loginRes.status, 200);
  otherStudentToken = loginRes.data.token;

  const forbiddenUpdate = await api(`/api/items/${createdItemId}`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${otherStudentToken}` },
    body: { status: 'resolved' },
  });
  assert.equal(forbiddenUpdate.status, 403);
});

test('TC08: Another student can submit claim and owner cannot claim own item', async () => {
  const selfClaim = await api('/api/claims', {
    method: 'POST',
    headers: { Authorization: `Bearer ${studentToken}` },
    body: {
      item_id: createdItemId,
      proof_description: 'Trying to claim my own posted item.',
      contact_info: 'test.student@saiuniversity.edu.in',
    },
  });
  assert.equal(selfClaim.status, 400);

  const claimRes = await api('/api/claims', {
    method: 'POST',
    headers: { Authorization: `Bearer ${otherStudentToken}` },
    body: {
      item_id: createdItemId,
      proof_description: 'Has custom serial ending 99B and matte grip tape on side.',
      contact_info: 'priya.nair@saiuniversity.edu.in',
    },
  });
  assert.equal(claimRes.status, 201);
  assert.equal(claimRes.data.claim.status, 'pending');
  createdClaimId = claimRes.data.claim.id;
});

test('TC09: Student is blocked from admin endpoints (403)', async () => {
  const { status } = await api('/api/admin/stats', {
    headers: { Authorization: `Bearer ${studentToken}` },
  });
  assert.equal(status, 403);
});

test('TC10: Admin can view dashboard chart stats and approve claim', async () => {
  const adminLogin = await api('/api/auth/login', {
    method: 'POST',
    body: {
      email: 'admin@saiuniversity.edu.in',
      password: 'Password123!',
    },
  });
  assert.equal(adminLogin.status, 200);
  adminToken = adminLogin.data.token;

  const statsRes = await api('/api/admin/stats', {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  assert.equal(statsRes.status, 200);
  assert.ok(statsRes.data.summary.totalItems >= 13);
  assert.ok(Array.isArray(statsRes.data.byCategory));
  assert.ok(Array.isArray(statsRes.data.byStatus));
  assert.ok(Array.isArray(statsRes.data.byLocation));

  const reviewRes = await api(`/api/claims/${createdClaimId}/review`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${adminToken}` },
    body: {
      status: 'approved',
      reviewer_note: 'Verified serial number with lab supervisor.',
    },
  });
  assert.equal(reviewRes.status, 200);
  assert.equal(reviewRes.data.claim.status, 'approved');
  assert.equal(reviewRes.data.claim.item_status, 'claimed');
});
