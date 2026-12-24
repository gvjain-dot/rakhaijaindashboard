const { send } = require('./http');

const MAX_ROWS = 5000;
const MAX_ID = 2147483647; // leads.id is an int4

/** A positive int4, or null. Checked here so an oversized id is a 400, not a database error. */
function parseId(raw) {
  if (typeof raw !== 'string' || !/^\d+$/.test(raw)) return null;
  const id = Number(raw);
  return id > 0 && id <= MAX_ID ? id : null;
}

async function listLeads(sql, req, res) {
  const rows = await sql`
    SELECT id, name, email, phone, designation, company, source, utm_source, created_at
    FROM leads
    ORDER BY created_at DESC
    LIMIT ${MAX_ROWS}`;
  res.setHeader('Cache-Control', 'no-store');
  return send(res, 200, { leads: rows });
}

async function deleteLead(sql, req, res) {
  const id = parseId(req.query.id);
  if (!id) return send(res, 400, null, 'A valid lead id is required');
  const rows = await sql`DELETE FROM leads WHERE id = ${id} RETURNING id`;
  if (rows.length === 0) return send(res, 404, null, 'Lead not found');
  return send(res, 200, { deleted: id });
}

async function listBlueprint(sql, req, res) {
  const rows = await sql`
    SELECT id, full_name, email, country_code, phone, marketing_consent, lucky_draw, campaign_id, lead_source,
           zoho_status, zoho_error, created_at
    FROM wealth_blueprint_registrations
    ORDER BY created_at DESC
    LIMIT ${MAX_ROWS}`;
  res.setHeader('Cache-Control', 'no-store');
  return send(res, 200, { registrations: rows });
}

async function deleteBlueprint(sql, req, res) {
  const id = parseId(req.query.id);
  if (!id) return send(res, 400, null, 'A valid registration id is required');
  const rows = await sql`DELETE FROM wealth_blueprint_registrations WHERE id = ${id} RETURNING id`;
  if (rows.length === 0) return send(res, 404, null, 'Registration not found');
  return send(res, 200, { deleted: id });
}

/**
 * Admin actions for the leads table (?kind=leads) and the Money Challenge "Wealth Blueprint" registrations
 * (?kind=wealth), both mounted by api/admin/subscribers.js.
 */
module.exports = { listLeads, deleteLead, listBlueprint, deleteBlueprint };
