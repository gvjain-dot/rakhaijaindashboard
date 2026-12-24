const { getSql } = require('./_lib/db');
const { send, methodNotAllowed, serverError, clientIp } = require('./_lib/http');
const { validateLead, validateBlueprint } = require('./_lib/validate');
const { createRateLimiter } = require('./_lib/rateLimit');

const LEADS_PER_WINDOW = 5;
const WINDOW_MS = 10 * 60 * 1000;

const limiter = createRateLimiter({ max: LEADS_PER_WINDOW, windowMs: WINDOW_MS });

const BLUEPRINT_KIND = 'wealth-blueprint';

async function saveBlueprint(body, res) {
  const { value, error } = validateBlueprint(body);
  if (error) return send(res, 400, null, error);
  try {
    const sql = getSql();
    const rows = await sql`
      INSERT INTO wealth_blueprint_registrations
        (full_name, email, country_code, phone, marketing_consent, lucky_draw, campaign_id, lead_source, attribution)
      VALUES (${value.fullName}, ${value.email}, ${value.countryCode}, ${value.phone}, ${value.marketingConsent},
              ${value.luckyDraw}, ${value.campaignId}, ${value.leadSource}, ${JSON.stringify(value.attribution)}::jsonb)
      RETURNING id`;
    return send(res, 200, { saved: true, reference: `REG-${rows[0].id}` });
  } catch (err) {
    return serverError(res, err);
  }
}

/**
 * POST /api/lead  { name, email, phone, designation, company, website? } - lead form that unlocks the PDF download.
 * With kind 'wealth-blueprint' it instead stores a Money Challenge registration (see validateBlueprint).
 * `website` is a honeypot hidden from people; bots that fill it get a fake success and nothing is stored.
 */
module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return methodNotAllowed(res, ['POST']);
  if (!limiter.allow(clientIp(req))) return send(res, 429, null, 'Too many attempts. Please try again later.');

  const body = req.body && typeof req.body === 'object' ? req.body : {};
  if (typeof body.website === 'string' && body.website.trim() !== '') {
    // Logged (without any personal data) so a real visitor wrongly caught here shows up in the logs.
    console.warn('lead: honeypot field was filled, submission ignored');
    return send(res, 200, { saved: true });
  }

  if (body.kind === BLUEPRINT_KIND) return saveBlueprint(body, res);

  const { value, error } = validateLead(body);
  if (error) return send(res, 400, null, error);

  try {
    const sql = getSql();
    await sql`
      INSERT INTO leads (name, email, phone, designation, company, source, utm_source)
      VALUES (${value.name}, ${value.email}, ${value.phone}, ${value.designation}, ${value.company},
              ${value.source}, ${value.utmSource})`;
    return send(res, 200, { saved: true });
  } catch (err) {
    return serverError(res, err);
  }
};
