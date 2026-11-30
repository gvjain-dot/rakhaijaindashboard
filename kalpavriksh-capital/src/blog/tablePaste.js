// Turns clipboard data from Excel, Google Sheets, Word or Docs into the editor's table shape.
// Pasted HTML is parsed into a detached document and only its text is read; it is never inserted into the page.
import { ALIGNMENTS, MAX_COLUMNS, MAX_ROWS, normalizeTable } from './tableMarkdown';

const collapse = (text) => String(text || '').replace(/\s+/g, ' ').trim();

function cellText(cell) {
  const copy = cell.cloneNode(true);
  // Line breaks and stacked paragraphs would otherwise glue words together.
  copy.querySelectorAll('br, p, div, li').forEach((node) => node.after(' '));
  return collapse(copy.textContent);
}

function cellAlignment(cell) {
  const value = (cell.style.textAlign || cell.getAttribute('align') || '').toLowerCase();
  return ALIGNMENTS.includes(value) ? value : '';
}

const span = (cell, name, limit) => Math.min(Math.max(1, parseInt(cell.getAttribute(name), 10) || 1), limit);

/** Lays the cells out on a grid so that merged cells leave blanks in the right places. */
function readCells(tableElement) {
  const rowElements = Array.from(tableElement.rows);
  const rows = rowElements.map(() => []);
  const alignments = rowElements.map(() => []);
  let merged = false;
  rowElements.forEach((rowElement, r) => {
    let column = 0;
    Array.from(rowElement.cells).forEach((cell) => {
      while (rows[r][column] !== undefined) column += 1;
      const width = span(cell, 'colspan', MAX_COLUMNS + 1);
      const height = span(cell, 'rowspan', Math.min(rowElements.length - r, MAX_ROWS + 1));
      if (width > 1 || height > 1) merged = true;
      for (let dy = 0; dy < height; dy += 1) {
        for (let dx = 0; dx < width; dx += 1) {
          rows[r + dy][column + dx] = dy === 0 && dx === 0 ? cellText(cell) : '';
        }
      }
      alignments[r][column] = cellAlignment(cell);
      column += width;
    });
  });
  return { rows: rows.map((row) => Array.from(row, (value) => value || '')), alignments, merged };
}

/** Only a clipboard that is a single table (nothing else around it) counts. */
function fromHtml(html) {
  const { body } = new DOMParser().parseFromString(html, 'text/html');
  const tables = Array.from(body.querySelectorAll('table')).filter((table) => !table.parentElement.closest('table'));
  if (tables.length !== 1) return null;
  const rest = body.cloneNode(true);
  rest.querySelectorAll('table, style, script, meta, title').forEach((node) => node.remove());
  if (collapse(rest.textContent)) return null;

  const { rows, alignments, merged } = readCells(tables[0]);
  if (rows.length < 1 || rows.reduce((total, row) => total + row.length, 0) < 2) return null;
  // The first data row is the best guide to a column's alignment; headers are often centred by default.
  const guide = alignments[1] || alignments[0];
  return { ...normalizeTable(rows, Array.from(guide, (value) => value || '')), merged };
}

function fromTabbedText(text) {
  const lines = text.replace(/\r\n?/g, '\n').replace(/\n+$/, '').split('\n');
  const rows = lines.map((line) => line.split('\t'));
  const columns = rows[0].length;
  if (rows.length < 2 || columns < 2 || rows.some((row) => row.length !== columns)) return null;
  // Tab-indented code or lists start every line with an empty first cell.
  if (rows.every((row) => !row[0].trim())) return null;
  return { ...normalizeTable(rows.map((row) => row.map(collapse))), merged: false };
}

/** Returns { table, trimmed, merged, text } when the clipboard holds a table, otherwise null. */
export function tableFromClipboard(data) {
  if (!data || !data.getData) return null;
  const html = data.getData('text/html');
  const text = data.getData('text/plain') || '';
  let found = null;
  if (/<table[\s>]/i.test(html)) found = fromHtml(html);
  else if (!html) found = fromTabbedText(text);
  return found ? { ...found, text } : null;
}
