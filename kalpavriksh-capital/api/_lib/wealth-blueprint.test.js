const test = require('node:test');
const assert = require('node:assert/strict');

process.env.ADMIN_PASSWORD = 'correct horse battery staple';
process.env.ADMIN_TOKEN_SECRET = 'test-secret-with-more-than-16-chars';

const calls = [];
let nextRows = [{ id: 7 }];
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

const leadHandler = require('../lead');
const adminHandler = require('../admin/subscribers');
const { createToken } = require('./auth');
const { validateBlueprint } = require('./validate');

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

let ipCounter = 0;
const submit = async (body, ip = `10.2.0.${++ipCounter}`) => {
  calls.length = 0;
  const res = fakeResponse();
  await leadHandler({ method: 'POST', headers: { 'x-real-ip': ip }, query: {}, body }, res);
  return res;
};

const valid = {
  kind: 'wealth-blueprint',
  fullName: '  Parth   Soni ',
  email: 'Parth@Example.com',
  countryCode: '+91',
  phone: '98765 43210',
  privacyAcknowledged: true,
  marketingConsent: true,
  luckyDrawEntry: false,
  campaignId: 'great-money-challenge',
  leadSource: 'Great Money Challenge',
  attribution: { utm_source: 'qr' },
};

test('validateBlueprint normalises a good submission', () => {
  const { value } = validateBlueprint(valid);
  assert.equal(value.fullName, 'Parth Soni');
  assert.equal(value.email, 'parth@example.com');
  assert.equal(value.countryCode, '+91');
  assert.equal(value.phone, '9876543210');
  assert.equal(value.marketingConsent, true);
  assert.equal(value.luckyDraw, false);
  assert.deepEqual(value.attribution, { utm_source: 'qr' });
});

test('validateBlueprint keeps other countries but holds India to 10-digit mobiles', () => {
  const uae = validateBlueprint({ ...valid, countryCode: '+971', phone: '50 123 4567' });
  assert.equal(uae.value.countryCode, '+971');
  assert.equal(uae.value.phone, '501234567');
  assert.ok(validateBlueprint({ ...valid, countryCode: '+91', phone: '123456' }).error);
});

test('validateBlueprint rejects bad fields', () => {
  assert.ok(validateBlueprint({ ...valid, fullName: 'A' }).error);
  assert.ok(validateBlueprint({ ...valid, email: 'nope' }).error);
  assert.ok(validateBlueprint({ ...valid, phone: '12ab' }).error);
  assert.ok(validateBlueprint({ ...valid, phone: '123' }).error);
  assert.ok(validateBlueprint({ ...valid, countryCode: 'abc' }).error);
  assert.ok(validateBlueprint({ ...valid, countryCode: '+971', phone: '123' }).error);
  assert.ok(validateBlueprint({ ...valid, phone: '5876543210' }).error);
  assert.ok(validateBlueprint({ ...valid, phone: '98765432101' }).error);
  assert.ok(validateBlueprint({ ...valid, privacyAcknowledged: false }).error);
  assert.ok(validateBlueprint(null).error);
});

test('validateBlueprint drops non-string attribution values and caps size', () => {
  const { value } = validateBlueprint({ ...valid, attribution: { ok: 'x', bad: { a: 1 }, long: 'y'.repeat(500) } });
  assert.equal(value.attribution.ok, 'x');
  assert.equal(value.attribution.bad, undefined);
  assert.equal(value.attribution.long.length, 200);
});

test('stores a registration and returns a reference', async () => {
  const res = await submit(valid);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.data.saved, true);
  assert.equal(res.body.data.reference, 'REG-7');
  assert.equal(calls.length, 1);
  assert.match(calls[0].text, /INSERT INTO wealth_blueprint_registrations/);
  assert.ok(calls[0].values.includes('parth@example.com'));
  assert.ok(calls[0].values.includes('Parth Soni'));
});

test('does not touch the leads table', async () => {
  await submit(valid);
  assert.doesNotMatch(calls[0].text, /INSERT INTO leads/);
});

test('rejects invalid input without touching the database', async () => {
  const res = await submit({ ...valid, email: 'bad' });
  assert.equal(res.statusCode, 400);
  assert.equal(calls.length, 0);
});

test('honeypot gets a fake success and stores nothing', async () => {
  const res = await submit({ ...valid, website: 'http://spam.example' });
  assert.equal(res.statusCode, 200);
  assert.equal(calls.length, 0);
});

test('rate limits repeated submissions from one client', async () => {
  const ip = '10.2.9.1';
  let last;
  for (let i = 0; i < 6; i += 1) last = await submit(valid, ip);
  assert.equal(last.statusCode, 429);
});

// ---- admin ----
const adminRequest = (method, query = {}, authorised = true) => ({
  method,
  query: { kind: 'wealth', ...query },
  headers: authorised ? { authorization: `Bearer ${createToken()}` } : {},
});
const runAdmin = async (req) => {
  calls.length = 0;
  const res = fakeResponse();
  await adminHandler(req, res);
  return res;
};

test('admin can list registrations, newest first, uncached', async () => {
  nextRows = [{ id: 2, full_name: 'Parth', email: 'p@example.com' }];
  const res = await runAdmin(adminRequest('GET'));
  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body.data.registrations.map((r) => r.email), ['p@example.com']);
  assert.match(calls[0].text, /FROM wealth_blueprint_registrations/);
  assert.match(calls[0].text, /ORDER BY created_at DESC/);
  assert.equal(res.headers['Cache-Control'], 'no-store');
});

test('listing registrations requires an admin token', async () => {
  const res = await runAdmin(adminRequest('GET', {}, false));
  assert.equal(res.statusCode, 401);
  assert.equal(calls.length, 0);
});

test('admin can delete a registration; missing is 404; bad id is 400', async () => {
  nextRows = [{ id: 5 }];
  const ok = await runAdmin(adminRequest('DELETE', { id: '5' }));
  assert.equal(ok.statusCode, 200);
  assert.match(calls[0].text, /DELETE FROM wealth_blueprint_registrations/);
  nextRows = [];
  assert.equal((await runAdmin(adminRequest('DELETE', { id: '9' }))).statusCode, 404);
  for (const id of ['abc', '0', '2147483648', undefined]) {
    assert.equal((await runAdmin(adminRequest('DELETE', { id }))).statusCode, 400, `id=${id}`);
  }
});
