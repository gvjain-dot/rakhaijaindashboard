import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  MAX_COLUMNS, MAX_ROWS, addColumn, addRow, buildTableMarkdown, pasteGrid, removeColumn, removeRow,
} from '../tableMarkdown';
import { tableFromClipboard } from '../tablePaste';
import TableGrid from './TableGrid';
import { INPUT_CLASS } from './fields';

const TRIMMED_NOTE = `Only the first ${MAX_ROWS} rows and ${MAX_COLUMNS} columns were kept.`;
const MERGED_NOTE = 'Merged cells were split into separate cells. Please check the table.';
const SMALL_BUTTON = 'rounded border border-[#E2DDD4] bg-white px-2 py-1 text-xs text-[#1E5631] hover:bg-[#F5EDD6] disabled:opacity-40';

const notesFor = (source) => [source.trimmed && TRIMMED_NOTE, source.merged && MERGED_NOTE].filter(Boolean);

/**
 * Modal grid for adding or editing a table. `source` is { table, trimmed?, merged? }; `editing` changes the
 * wording; `onPasteAsText` is offered when the grid was opened by a paste. Calls `onInsert(markdown)`.
 */
export default function TableDialog({ source, editing, onInsert, onPasteAsText, onClose }) {
  const [table, setTable] = useState(source.table);
  const [notes, setNotes] = useState(() => notesFor(source));
  const title = editing ? 'Edit table' : 'Insert table';
  const markdown = buildTableMarkdown(table);

  useEffect(() => {
    const onKey = (event) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const pasteIntoCell = (event, row, column) => {
    const found = tableFromClipboard(event.clipboardData);
    if (!found) return;
    event.preventDefault();
    const result = pasteGrid(table, row, column, found.table.rows);
    setTable(result.table);
    setNotes(notesFor({ ...found, trimmed: found.trimmed || result.trimmed }));
  };

  const submit = (event) => {
    // The editor is itself a <form>; React events bubble out of portals, so keep this submit to ourselves.
    event.preventDefault();
    event.stopPropagation();
    if (markdown) onInsert(markdown);
  };

  // A click outside does not close the dialog: that would throw away everything typed into the grid.
  return createPortal(
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4" role="presentation">
      <form role="dialog" aria-modal="true" aria-label={title} onSubmit={submit} className="max-h-[92vh] w-full max-w-4xl space-y-4 overflow-auto rounded-lg bg-white p-5 shadow-xl">
        <h2 className="text-lg font-bold text-[#1E5631]">{title}</h2>
        <p className="text-xs text-[#6B7280]">The first row is the heading. You can paste cells from Excel, Google Sheets or Word into any box.</p>
        {notes.map((note) => <p key={note} role="status" className="rounded border border-[#C4A747] bg-[#F5EDD6] p-2 text-sm text-[#7A5F0E]">{note}</p>)}

        <TableGrid table={table} onChange={setTable} onPasteCell={pasteIntoCell} onRemoveRow={(row) => setTable(removeRow(table, row))} onRemoveColumn={(column) => setTable(removeColumn(table, column))} />

        <div className="flex gap-2">
          <button type="button" onClick={() => setTable(addRow(table))} disabled={table.rows.length >= MAX_ROWS} className={SMALL_BUTTON}>Add row</button>
          <button type="button" onClick={() => setTable(addColumn(table))} disabled={table.align.length >= MAX_COLUMNS} className={SMALL_BUTTON}>Add column</button>
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold text-[#2C3344]" htmlFor="table-caption">Caption <span className="font-normal text-[#6B7280]">(optional, shown under the table, e.g. the data source)</span></label>
          <input id="table-caption" aria-label="Caption" className={INPUT_CLASS} value={table.caption} onChange={(event) => setTable({ ...table, caption: event.target.value })} />
        </div>

        <div className="flex flex-wrap justify-end gap-2">
          {onPasteAsText ? <button type="button" onClick={onPasteAsText} className="mr-auto text-sm font-bold text-[#1E5631] underline">Paste as text instead</button> : null}
          <button type="button" onClick={onClose} className="rounded border border-[#D9D3C7] px-4 py-2 text-sm font-bold text-[#2C3344]">Cancel</button>
          <button type="submit" disabled={!markdown} className="rounded bg-[#1E5631] px-4 py-2 text-sm font-bold text-white disabled:opacity-50">{editing ? 'Update table' : 'Insert'}</button>
        </div>
      </form>
    </div>,
    document.body
  );
}
