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
    SELECT id, name, email, phone, designation, company, created_at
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

/** Admin actions for the leads table, mounted by api/admin/subscribers.js under ?kind=leads. */
module.exports = { listLeads, deleteLead };
