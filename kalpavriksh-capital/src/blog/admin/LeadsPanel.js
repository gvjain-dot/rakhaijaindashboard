import React, { useCallback, useEffect, useMemo, useState } from 'react';
import ConfirmDialog from './ConfirmDialog';
import { toCsv } from './csv';
import { deleteLead, listLeads, UnauthorizedError } from '../api';
import { formatDate } from '../format';

const CSV_COLUMNS = [
  { key: 'name', label: 'Name' },
  { key: 'email', label: 'Email' },
  { key: 'phone', label: 'Phone' },
  { key: 'designation', label: 'Designation' },
  { key: 'company', label: 'Company' },
  { key: 'source', label: 'Source' },
  { key: 'utm_source', label: 'UTM source' },
  { key: 'created_at', label: 'Date' },
];
const SERIF = 'kj-serif';

function downloadCsv(rows) {
  const blob = new Blob([toCsv(CSV_COLUMNS, rows)], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `leads-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/** Admin tab: people who submitted the "download the guide" form, with search, delete and CSV export. */
export default function LeadsPanel({ token, onUnauthorized, notify }) {
  const [state, setState] = useState({ status: 'loading', rows: [], error: '' });
  const [search, setSearch] = useState('');
  const [pending, setPending] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setState((current) => ({ ...current, status: 'loading', error: '' }));
    try {
      const data = await listLeads(token);
      setState({ status: 'ready', rows: data.leads, error: '' });
    } catch (caught) {
      if (caught instanceof UnauthorizedError) return onUnauthorized();
      setState((current) => ({ ...current, status: 'error', error: caught.message }));
    }
    return undefined;
  }, [token, onUnauthorized]);

  useEffect(() => {
    load();
  }, [load]);

  const query = search.trim().toLowerCase();
  const visible = useMemo(
    () =>
      state.rows.filter(
        (row) =>
          !query ||
          `${row.name} ${row.email} ${row.phone} ${row.designation} ${row.company} ${row.source} ${row.utm_source}`.toLowerCase().includes(query)
      ),
    [state.rows, query]
  );

  const confirmDelete = async () => {
    setDeleting(true);
    try {
      await deleteLead(token, pending.id);
      notify('Lead removed');
      setPending(null);
      await load();
    } catch (caught) {
      if (caught instanceof UnauthorizedError) return onUnauthorized();
      notify(caught.message, 'error');
    } finally {
      setDeleting(false);
    }
    return undefined;
  };

  return (
    <section aria-labelledby="leads-heading">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 id="leads-heading" className={`${SERIF} text-3xl font-bold text-[#1E5631]`}>Leads</h1>
          <p className="mt-1 text-sm text-[#6B7280]">People who requested the guide from the contact page.</p>
        </div>
        <button
          type="button"
          onClick={() => downloadCsv(visible)}
          disabled={visible.length === 0}
          className="rounded-md bg-[#C4A747] px-5 py-2.5 text-sm font-bold text-[#0F2818] hover:bg-[#D4AF37] disabled:opacity-50"
        >
          Download CSV{query ? ' (filtered)' : ''}
        </button>
      </div>

      {state.error && (
        <div role="alert" className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <span>{state.error}</span>
          <button type="button" onClick={load} className="rounded-md bg-red-700 px-3 py-1.5 font-bold text-white hover:bg-red-800">Try again</button>
        </div>
      )}

      {state.status === 'loading' && state.rows.length === 0 && !state.error && (
        <p role="status" className="text-sm text-[#6B7280]">Loading leads…</p>
      )}

      {state.status === 'ready' && (
        <>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm font-semibold text-[#1E5631]">{state.rows.length} {state.rows.length === 1 ? 'lead' : 'leads'}</p>
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search name, email, phone, company…"
              aria-label="Search leads"
              className="w-full rounded-md border border-[#D9D3C7] bg-white px-3 py-2.5 text-sm outline-none focus:border-[#1E5631] focus:ring-2 focus:ring-[#C4A747]/40 sm:max-w-xs"
            />
          </div>

          {state.rows.length === 0 ? (
            <div className="rounded-lg border border-[#E2DDD4] bg-white p-10 text-center">
              <p className={`${SERIF} text-xl font-semibold text-[#1E5631]`}>No leads yet</p>
              <p className="mx-auto mt-1 max-w-sm text-sm text-[#6B7280]">Submissions from the guide form will appear here.</p>
            </div>
          ) : (
            <div className="max-h-[70vh] overflow-auto rounded-lg border border-[#E2DDD4] bg-white">
              <table className="min-w-full border-collapse text-sm">
                <thead className="sticky top-0 z-10">
                  <tr>
                    <th scope="col" className="whitespace-nowrap bg-[#EEF3EF] px-4 py-3 text-left text-xs font-bold uppercase tracking-wide text-[#1E5631]">Name</th>
                    <th scope="col" className="whitespace-nowrap bg-[#EEF3EF] px-4 py-3 text-left text-xs font-bold uppercase tracking-wide text-[#1E5631]">Email</th>
                    <th scope="col" className="whitespace-nowrap bg-[#EEF3EF] px-4 py-3 text-left text-xs font-bold uppercase tracking-wide text-[#1E5631]">Phone</th>
                    <th scope="col" className="whitespace-nowrap bg-[#EEF3EF] px-4 py-3 text-left text-xs font-bold uppercase tracking-wide text-[#1E5631]">Designation</th>
                    <th scope="col" className="whitespace-nowrap bg-[#EEF3EF] px-4 py-3 text-left text-xs font-bold uppercase tracking-wide text-[#1E5631]">Company</th>
                    <th scope="col" className="whitespace-nowrap bg-[#EEF3EF] px-4 py-3 text-left text-xs font-bold uppercase tracking-wide text-[#1E5631]">Source</th>
                    <th scope="col" className="whitespace-nowrap bg-[#EEF3EF] px-4 py-3 text-left text-xs font-bold uppercase tracking-wide text-[#1E5631]">UTM source</th>
                    <th scope="col" className="whitespace-nowrap bg-[#EEF3EF] px-4 py-3 text-left text-xs font-bold uppercase tracking-wide text-[#1E5631]">Date</th>
                    <th scope="col" className="whitespace-nowrap bg-[#EEF3EF] px-4 py-3 text-left text-xs font-bold uppercase tracking-wide text-[#1E5631]">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2DDD4]">
                  {visible.map((row) => (
                    <tr key={row.id}>
                      <td className="whitespace-nowrap px-4 py-3 font-bold text-[#1E5631]">{row.name}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-[#374151]">{row.email}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-[#374151]">{row.phone}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-[#374151]">{row.designation}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-[#374151]">{row.company}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-[#374151]">{row.source || 'popup'}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-[#374151]">{row.utm_source || '-'}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-[#374151]">{formatDate(row.created_at)}</td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <button type="button" onClick={() => setPending(row)} aria-label={`Remove ${row.email}`} className="rounded-md border border-red-200 px-3 py-1.5 text-xs font-bold text-red-700 hover:bg-red-50">
                          Remove
                        </button>
                      </td>
                    </tr>
                  ))}
                  {visible.length === 0 && (
                    <tr><td colSpan={9} className="px-4 py-6 text-center text-[#6B7280]">No leads match your search.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      <ConfirmDialog
        open={Boolean(pending)}
        title="Remove this lead?"
        message={pending ? `${pending.name} (${pending.email}) will be removed permanently.` : ''}
        confirmLabel="Remove"
        tone="danger"
        busy={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setPending(null)}
      />
    </section>
  );
}
