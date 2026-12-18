const test = require('node:test');
const assert = require('node:assert/strict');

process.env.ADMIN_PASSWORD = 'correct horse battery staple';
process.env.ADMIN_TOKEN_SECRET = 'test-secret-with-more-than-16-chars';

const calls = [];
let nextRows = [];
const dbPath = require.resolve('./db');
require.cache[dbPath] = {
  id: dbPath,
  filename: dbPath,
  loaded: true,
  exports: {
    getSql: () => async (strings, ...values) => {
      calls.push({ text: strings.join('?'), values });
      return nextRows;
    },
  },
};

const { createToken } = require('./auth');
const leadsHandler = require('../admin/subscribers');

function fakeResponse() {
  return {
    statusCode: null,
    body: null,
    headers: {},
    setHeader(name, value) { this.headers[name] = value; },
    status(code) { this.statusCode = code; return this; },
    json(payload) { this.body = payload; return this; },
  };
}

// Leads share the subscribers function (Vercel Hobby allows 12 functions), selected with ?kind=leads.
const adminRequest = (method, query = {}, authorised = true) => ({
  method,
  query: { kind: 'leads', ...query },
  headers: authorised ? { authorization: `Bearer ${createToken()}` } : {},
});

const run = async (req) => {
  calls.length = 0;
  const res = fakeResponse();
  await leadsHandler(req, res);
  return res;
};

test('admin can list leads, newest first, uncached', async () => {
  nextRows = [{ id: 2, name: 'Asha', email: 'a@example.com', phone: '1', designation: 'CFO', company: 'Acme', created_at: '2026-02-02T00:00:00Z' }];
  const res = await run(adminRequest('GET'));
  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body.data.leads.map((row) => row.email), ['a@example.com']);
  assert.match(calls[0].text, /FROM leads/);
  assert.match(calls[0].text, /ORDER BY created_at DESC/);
  assert.equal(res.headers['Cache-Control'], 'no-store');
});

test('listing leads requires an admin token', async () => {
  const res = await run(adminRequest('GET', {}, false));
  assert.equal(res.statusCode, 401);
  assert.equal(calls.length, 0);
});

test('admin can delete a lead by id', async () => {
  nextRows = [{ id: 5 }];
  const res = await run(adminRequest('DELETE', { id: '5' }));
  assert.equal(res.statusCode, 200);
  assert.match(calls[0].text, /DELETE FROM leads/);
  assert.ok(calls[0].values.includes(5));
});

test('deleting a missing lead returns 404 and a bad id returns 400', async () => {
  nextRows = [];
  assert.equal((await run(adminRequest('DELETE', { id: '9' }))).statusCode, 404);
  for (const id of ['abc', '0', '-1', '2147483648', undefined]) {
    const res = await run(adminRequest('DELETE', { id }));
    assert.equal(res.statusCode, 400, `id=${id}`);
    assert.equal(calls.length, 0);
  }
});

test('other methods are not allowed', async () => {
  const res = await run(adminRequest('POST'));
  assert.equal(res.statusCode, 405);
});
