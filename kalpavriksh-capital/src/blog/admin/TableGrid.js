import React from 'react';

const ALIGN_OPTIONS = [
  { value: '', label: 'Default' },
  { value: 'left', label: 'Left' },
  { value: 'center', label: 'Centre' },
  { value: 'right', label: 'Right' },
];
const REMOVE_BUTTON = 'rounded border border-[#E2DDD4] bg-white px-2 py-1 text-xs text-[#1E5631] hover:bg-[#F5EDD6] disabled:opacity-40';
const CELL_CLASS = 'w-full min-w-[8rem] rounded border border-[#D9D3C7] px-2 py-1.5 text-sm focus:border-[#C4A747] focus:outline-none';

const cellName = (row, column) => `${row === 0 ? 'Header' : `Row ${row}`}, column ${column + 1}`;

/**
 * The editable cells of the table dialog. Rows and columns have no identity of their own, so their position
 * is used as the React key; every input is controlled, so this is safe.
 */
export default function TableGrid({ table, onChange, onPasteCell, onRemoveRow, onRemoveColumn }) {
  const setCell = (row, column, value) =>
    onChange({
      ...table,
      rows: table.rows.map((cells, r) => (r === row ? cells.map((cell, c) => (c === column ? value : cell)) : cells)),
    });
  const setAlign = (column, value) =>
    onChange({ ...table, align: table.align.map((current, c) => (c === column ? value : current)) });

  return (
    <div className="max-h-[45vh] overflow-auto rounded border border-[#E2DDD4] p-2">
      <table className="w-full border-separate border-spacing-1">
        <thead>
          <tr>
            {table.align.map((align, column) => (
              <th key={column} className="font-normal">
                <div className="flex gap-1">
                  <select aria-label={`Alignment of column ${column + 1}`} value={align} onChange={(event) => setAlign(column, event.target.value)} className="flex-1 rounded border border-[#D9D3C7] px-1 py-1 text-xs">
                    {ALIGN_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                  </select>
                  <button type="button" aria-label={`Remove column ${column + 1}`} title="Remove column" disabled={table.align.length <= 1} onClick={() => onRemoveColumn(column)} className={REMOVE_BUTTON}>×</button>
                </div>
              </th>
            ))}
            <td />
          </tr>
        </thead>
        <tbody>
          {table.rows.map((cells, row) => (
            <tr key={row}>
              {cells.map((value, column) => (
                <td key={column}>
                  <input
                    aria-label={cellName(row, column)}
                    placeholder={row === 0 ? 'Heading' : ''}
                    value={value}
                    style={{ textAlign: table.align[column] || 'left' }}
                    className={`${CELL_CLASS} ${row === 0 ? 'bg-[#F0EBE5] font-bold' : 'bg-white'}`}
                    onChange={(event) => setCell(row, column, event.target.value)}
                    // Focus must leave the article behind the dialog, or typing would change it unseen.
                    autoFocus={row === 0 && column === 0}
                    // Enter would otherwise submit the dialog and insert a half-finished table.
                    onKeyDown={(event) => event.key === 'Enter' && event.preventDefault()}
                    onPaste={(event) => onPasteCell(event, row, column)}
                  />
                </td>
              ))}
              <td className="w-8">
                {row > 0 ? <button type="button" aria-label={`Remove row ${row}`} title="Remove row" onClick={() => onRemoveRow(row)} className={REMOVE_BUTTON}>×</button> : null}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
