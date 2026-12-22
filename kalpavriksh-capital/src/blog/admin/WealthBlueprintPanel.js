import React, { useCallback, useEffect, useMemo, useState } from 'react';
import ConfirmDialog from './ConfirmDialog';
import { toCsv } from './csv';
import { deleteBlueprint, listBlueprint, UnauthorizedError } from '../api';
import { formatDate } from '../format';

const SERIF = 'kj-serif';

const CSV_COLUMNS = [
  { key: 'full_name', label: 'Name' },
  { key: 'email', label: 'Email' },
  { key: 'phone_full', label: 'Phone' },
  { key: 'marketing_label', label: 'Newsletter consent' },
  { key: 'lucky_draw_label', label: 'Lucky draw' },
  { key: 'lead_source', label: 'Source' },
  { key: 'created_at', label: 'Date' },
];

const yesNo = (flag) => (flag ? 'Yes' : 'No');

/** Adds the display-only fields (full phone, Yes/No labels) used by search and the CSV export. */
const withLabels = (row) => ({
  ...row,
  phone_full: `${row.country_code} ${row.phone}`,
  marketing_label: yesNo(row.marketing_consent),
  lucky_draw_label: yesNo(row.lucky_draw),
});

function downloadCsv(rows) {
  const blob = new Blob([toCsv(CSV_COLUMNS, rows)], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `wealth-blueprint-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function Badge({ children }) {
  return (
    <span className="rounded-full bg-[#EEF3EF] px-2 py-0.5 text-[11px] font-semibold text-[#1E5631]">{children}</span>
  );
}

/** Admin tab: people who registered for My Wealth Blueprint in the Money Challenge, with search, delete and CSV export. */
export default function WealthBlueprintPanel({ token, onUnauthorized, notify }) {
  const [state, setState] = useState({ status: 'loading', rows: [], error: '' });
  const [search, setSearch] = useState('');
  const [pending, setPending] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setState((current) => ({ ...current, status: 'loading', error: '' }));
    try {
      const data = await listBlueprint(token);
      setState({ status: 'ready', rows: data.registrations.map(withLabels), error: '' });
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
        (row) => !query || `${row.full_name} ${row.email} ${row.phone_full}`.toLowerCase().includes(query)
      ),
    [state.rows, query]
  );

  const confirmDelete = async () => {
    setDeleting(true);
    try {
      await deleteBlueprint(token, pending.id);
      notify('Registration removed');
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

  const total = state.rows.length;

  return (
    <section aria-labelledby="wealth-heading">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 id="wealth-heading" className={`${SERIF} text-3xl font-bold text-[#1E5631]`}>Wealth Blueprint</h1>
          <p className="mt-1 text-sm text-[#6B7280]">People who registered for My Wealth Blueprint in the Money Challenge.</p>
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

      {state.status === 'loading' && total === 0 && !state.error && (
        <p role="status" className="text-sm text-[#6B7280]">Loading registrations…</p>
      )}

      {state.status === 'ready' && (
        <>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm font-semibold text-[#1E5631]">{total} {total === 1 ? 'registration' : 'registrations'}</p>
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search name, email, phone…"
              aria-label="Search registrations"
              className="w-full rounded-md border border-[#D9D3C7] bg-white px-3 py-2.5 text-sm outline-none focus:border-[#1E5631] focus:ring-2 focus:ring-[#C4A747]/40 sm:max-w-xs"
            />
          </div>

          {total === 0 ? (
            <div className="rounded-lg border border-[#E2DDD4] bg-white p-10 text-center">
              <p className={`${SERIF} text-xl font-semibold text-[#1E5631]`}>No registrations yet</p>
              <p className="mx-auto mt-1 max-w-sm text-sm text-[#6B7280]">Registrations from the Money Challenge will appear here.</p>
            </div>
          ) : (
            <ul className="divide-y divide-[#E2DDD4] overflow-hidden rounded-lg border border-[#E2DDD4] bg-white">
              {visible.map((row) => (
                <li key={row.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-[#1E5631]">{row.full_name}</p>
                    <p className="truncate text-xs text-[#6B7280]">{row.email} · {row.phone_full}</p>
                    <p className="text-xs text-[#6B7280]">{formatDate(row.created_at)}</p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {row.marketing_consent && <Badge>Newsletter</Badge>}
                      {row.lucky_draw && <Badge>Lucky draw</Badge>}
                    </div>
                  </div>
                  <button type="button" onClick={() => setPending(row)} aria-label={`Remove ${row.email}`} className="rounded-md border border-red-200 px-3 py-1.5 text-xs font-bold text-red-700 hover:bg-red-50">
                    Remove
                  </button>
                </li>
              ))}
              {visible.length === 0 && <li className="px-4 py-6 text-center text-sm text-[#6B7280]">No registrations match your search.</li>}
            </ul>
          )}
        </>
      )}

      <ConfirmDialog
        open={Boolean(pending)}
        title="Remove this registration?"
        message={pending ? `${pending.full_name} (${pending.email}) will be removed permanently.` : ''}
        confirmLabel="Remove"
        tone="danger"
        busy={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setPending(null)}
      />
    </section>
  );
}
