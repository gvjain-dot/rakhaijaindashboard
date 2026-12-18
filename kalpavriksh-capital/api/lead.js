const { getSql } = require('./_lib/db');
const { send, methodNotAllowed, serverError, clientIp } = require('./_lib/http');
const { validateLead } = require('./_lib/validate');
const { createRateLimiter } = require('./_lib/rateLimit');

const LEADS_PER_WINDOW = 5;
const WINDOW_MS = 10 * 60 * 1000;

const limiter = createRateLimiter({ max: LEADS_PER_WINDOW, windowMs: WINDOW_MS });

/**
 * POST /api/lead  { name, email, phone, designation, company, website? } - lead form that unlocks the PDF download.
 * `website` is a honeypot hidden from people; bots that fill it get a fake success and nothing is stored.
 */
module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return methodNotAllowed(res, ['POST']);
  if (!limiter.allow(clientIp(req))) return send(res, 429, null, 'Too many attempts. Please try again later.');

  const body = req.body && typeof req.body === 'object' ? req.body : {};
  if (typeof body.website === 'string' && body.website.trim() !== '') return send(res, 200, { saved: true });

  const { value, error } = validateLead(body);
  if (error) return send(res, 400, null, error);

  try {
    const sql = getSql();
    await sql`
      INSERT INTO leads (name, email, phone, designation, company)
      VALUES (${value.name}, ${value.email}, ${value.phone}, ${value.designation}, ${value.company})`;
    return send(res, 200, { saved: true });
  } catch (err) {
    return serverError(res, err);
  }
};
