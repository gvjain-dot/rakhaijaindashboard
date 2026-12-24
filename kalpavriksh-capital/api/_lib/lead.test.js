const test = require('node:test');
const assert = require('node:assert/strict');

const calls = [];
const dbPath = require.resolve('./db');
require.cache[dbPath] = {
  id: dbPath,
  filename: dbPath,
  loaded: true,
  exports: {
    getSql: () => async (strings, ...values) => {
      calls.push({ text: strings.join('?'), values });
      return [];
    },
  },
};

const leadHandler = require('../lead');
const { validateLead } = require('./validate');

let ipCounter = 0;
const freshIp = () => `10.1.0.${++ipCounter}`;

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

const submitLead = async (body, { ip = freshIp(), method = 'POST' } = {}) => {
  calls.length = 0;
  const res = fakeResponse();
  await leadHandler({ method, headers: { 'x-real-ip': ip }, query: {}, body }, res);
  return res;
};

const valid = {
  name: 'Asha Patel',
  email: 'Asha@Example.com',
  phone: '+91 98765 43210',
  designation: 'Director',
  company: 'Acme Ltd',
};

test('validateLead normalises a good submission', () => {
  const result = validateLead({ ...valid, name: '  Asha Patel ' });
  assert.deepEqual(result.value, {
    name: 'Asha Patel',
    email: 'asha@example.com',
    phone: '9876543210',
    designation: 'Director',
    company: 'Acme Ltd',
    source: 'popup',
    utmSource: '',
  });
});

test('validateLead keeps a known source and a clean utm_source', () => {
  const result = validateLead({ ...valid, source: 'family-file-page', utmSource: ' qr ' });
  assert.equal(result.value.source, 'family-file-page');
  assert.equal(result.value.utmSource, 'qr');
});

test('validateLead falls back for an unknown source and drops an unsafe utm_source', () => {
  assert.equal(validateLead({ ...valid, source: 'evil' }).value.source, 'popup');
  assert.equal(validateLead({ ...valid, utmSource: '<script>' }).value.utmSource, '');
  assert.equal(validateLead({ ...valid, utmSource: 'a'.repeat(51) }).value.utmSource, '');
});

test('validateLead accepts only 10-digit Indian mobiles and stores the bare digits', () => {
  ['9033251314', '+91 90332 51314', '09033251314', '91-9033251314'].forEach((phone) => {
    assert.equal(validateLead({ ...valid, phone }).value.phone, '9033251314', phone);
  });
  ['903325131', '90332513145', '5033251314', '90332 5131a', '+971 501234567'].forEach((phone) => {
    assert.ok(validateLead({ ...valid, phone }).error, phone);
  });
});

test('validateLead accepts other countries with a general digit check and keeps the code', () => {
  assert.equal(validateLead({ ...valid, countryCode: '+971', phone: '50 123 4567' }).value.phone, '+971 501234567');
  assert.equal(validateLead({ ...valid, countryCode: '+91', phone: '9033251314' }).value.phone, '9033251314');
  assert.ok(validateLead({ ...valid, countryCode: '+971', phone: '12' }).error);
  assert.ok(validateLead({ ...valid, countryCode: '+971', phone: '5012a3' }).error);
  assert.ok(validateLead({ ...valid, countryCode: 'abc', phone: '9033251314' }).error);
  assert.ok(validateLead({ ...valid, countryCode: '+91', phone: '5033251314' }).error);
});

test('validateLead rejects malformed email addresses', () => {
  ['a@b', 'a..b@example.com', 'a@exam_ple.com', 'a@example.c', '@example.com', 'a b@example.com', 'a@-example.com'].forEach((email) => {
    assert.ok(validateLead({ ...valid, email }).error, email);
  });
  assert.equal(validateLead({ ...valid, email: 'first.last+tag@sub.example.co.in' }).value.email, 'first.last+tag@sub.example.co.in');
});

test('validateLead rejects a missing or invalid field', () => {
  assert.ok(validateLead({ ...valid, name: '' }).error);
  assert.ok(validateLead({ ...valid, email: 'nope' }).error);
  assert.ok(validateLead({ ...valid, phone: 'abc' }).error);
  assert.ok(validateLead({ ...valid, phone: '' }).error);
  assert.ok(validateLead({ ...valid, designation: '  ' }).error);
  assert.ok(validateLead({ ...valid, company: '' }).error);
  assert.ok(validateLead({ ...valid, company: 'x'.repeat(201) }).error);
  assert.ok(validateLead(null).error);
});

test('stores the lead and reports success', async () => {
  const res = await submitLead(valid);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.data.saved, true);
  assert.equal(calls.length, 1);
  assert.match(calls[0].text, /INSERT INTO leads/);
  assert.ok(calls[0].values.includes('asha@example.com'));
  assert.ok(calls[0].values.includes('Director'));
  assert.ok(calls[0].values.includes('Acme Ltd'));
});

test('rejects invalid input without touching the database', async () => {
  const res = await submitLead({ ...valid, email: 'bad' });
  assert.equal(res.statusCode, 400);
  assert.equal(calls.length, 0);
});

test('honeypot gets a fake success and stores nothing', async (t) => {
  const warn = t.mock.method(console, 'warn', () => {});
  const res = await submitLead({ ...valid, website: 'http://spam.example' });
  assert.equal(res.statusCode, 200);
  assert.equal(calls.length, 0);
  assert.equal(warn.mock.callCount(), 1);
});

test('only POST is allowed', async () => {
  const res = await submitLead(valid, { method: 'GET' });
  assert.equal(res.statusCode, 405);
});

test('rate limits repeated submissions from one client', async () => {
  const ip = freshIp();
  let last;
  for (let i = 0; i < 6; i += 1) last = await submitLead(valid, { ip });
  assert.equal(last.statusCode, 429);
});
