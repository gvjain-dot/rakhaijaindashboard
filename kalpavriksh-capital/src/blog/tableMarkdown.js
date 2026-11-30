// Pure helpers for tables inside articles. A table is stored as ordinary (GFM) Markdown, with an optional
// caption paragraph after it:
//   | Asset | Share |
//   | --- | ---: |
//   | Equity | 60% |
//
//   Table: Illustrative only
// Shape used by the editor: { rows: string[][] (first row is the header), align: string[], caption: string }.
// Nothing here mutates its input.

export const MAX_COLUMNS = 12;
export const MAX_ROWS = 100; // including the header
export const CAPTION_PREFIX = 'Table:';
export const ALIGNMENTS = ['', 'left', 'center', 'right'];

const DELIMITERS = { '': '---', left: ':---', center: ':---:', right: '---:' };
const DELIMITER_LINE = /^\s{0,3}\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/;
// A line that starts another Markdown block ends the table.
const BLOCK_START = /^\s{0,3}(#{1,6}\s|>|[-*+]\s|\d+[.)]\s|```|~~~|(-{3,}|\*{3,}|_{3,})\s*$)/;
const FENCE = /^\s{0,3}(`{3,}|~{3,})/;

const collapse = (text) => String(text ?? '').replace(/\s+/g, ' ').trim();
const emptyRow = (columns) => Array.from({ length: columns }, () => '');
const padRow = (row, columns) => Array.from({ length: columns }, (_, index) => row[index] ?? '');

export function createTable(rowCount = 3, columnCount = 3) {
  return {
    rows: Array.from({ length: rowCount }, () => emptyRow(columnCount)),
    align: emptyRow(columnCount),
    caption: '',
  };
}

/** Makes rows rectangular and within the limits. `trimmed` is true when something had to be dropped. */
export function normalizeTable(rows, align = [], caption = '') {
  const widest = rows.reduce((max, row) => Math.max(max, row.length), 1);
  const columns = Math.min(widest, MAX_COLUMNS);
  const kept = (rows.length ? rows : [[]]).slice(0, MAX_ROWS);
  return {
    table: { rows: kept.map((row) => padRow(row, columns)), align: padRow(align, columns), caption },
    trimmed: widest > MAX_COLUMNS || rows.length > MAX_ROWS,
  };
}

export function addRow(table) {
  if (table.rows.length >= MAX_ROWS) return table;
  return { ...table, rows: [...table.rows, emptyRow(table.align.length)] };
}

export function addColumn(table) {
  if (table.align.length >= MAX_COLUMNS) return table;
  return { ...table, rows: table.rows.map((row) => [...row, '']), align: [...table.align, ''] };
}

/** The header row (index 0) always stays. */
export function removeRow(table, index) {
  if (index === 0) return table;
  return { ...table, rows: table.rows.filter((_, rowIndex) => rowIndex !== index) };
}

export function removeColumn(table, index) {
  if (table.align.length <= 1) return table;
  const without = (row) => row.filter((_, column) => column !== index);
  return { ...table, rows: table.rows.map(without), align: without(table.align) };
}

/** Writes a block of cells into the table starting at (row, column), growing it as needed. */
export function pasteGrid(table, row, column, grid) {
  const height = Math.max(table.rows.length, row + grid.length);
  const width = grid.reduce((max, cells) => Math.max(max, column + cells.length), table.align.length);
  const rows = Array.from({ length: height }, (_, r) =>
    Array.from({ length: width }, (_, c) => grid[r - row]?.[c - column] ?? table.rows[r]?.[c] ?? '')
  );
  return normalizeTable(rows, table.align, table.caption);
}

const escapeCell = (cell) => collapse(cell).replace(/\\?\|/g, '\\|');
const toLine = (cells) => `| ${cells.join(' | ')} |`;

/** Returns '' when there is nothing in the table. */
export function buildTableMarkdown({ rows, align, caption = '' }) {
  if (rows.every((row) => row.every((cell) => !collapse(cell)))) return '';
  const [header, ...body] = rows.map((row) => row.map(escapeCell));
  const lines = [header, align.map((value) => DELIMITERS[value] || DELIMITERS['']), ...body].map(toLine);
  const note = collapse(caption);
  return `${lines.join('\n')}${note ? `\n\n${CAPTION_PREFIX} ${note}` : ''}`;
}

function splitRow(line) {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/(?<!\\)\|$/, '')
    .split(/(?<!\\)\|/)
    .map((cell) => cell.replace(/\\\|/g, '|').trim());
}

function alignmentOf(delimiter) {
  const left = delimiter.startsWith(':');
  const right = delimiter.endsWith(':');
  if (left && right) return 'center';
  if (right) return 'right';
  return left ? 'left' : '';
}

function toLines(value) {
  let offset = 0;
  return value.split('\n').map((text) => {
    const line = { text, start: offset, end: offset + text.length };
    offset = line.end + 1;
    return line;
  });
}

const isTableStart = (header, delimiter) =>
  Boolean(delimiter) &&
  header.includes('|') &&
  delimiter.includes('|') &&
  DELIMITER_LINE.test(delimiter) &&
  splitRow(header).length === splitRow(delimiter).length;

/** The caption paragraph after a table, if there is one: a blank line, then "Table: …". */
function readCaption(lines, from) {
  let index = from;
  while (index < lines.length && !lines[index].text.trim()) index += 1;
  if (index === from || !lines[index]?.text.startsWith(CAPTION_PREFIX)) return null;
  let last = index;
  while (lines[last + 1]?.text.trim()) last += 1;
  const text = collapse(lines.slice(index, last + 1).map((line) => line.text).join(' '));
  return { caption: text.slice(CAPTION_PREFIX.length).trim(), last };
}

function readTable(lines, first) {
  let last = first + 1;
  while (lines[last + 1]?.text.trim() && !BLOCK_START.test(lines[last + 1].text)) last += 1;
  const rows = [lines[first], ...lines.slice(first + 2, last + 1)].map((line) => splitRow(line.text));
  const columns = rows[0].length;
  const note = readCaption(lines, last + 1);
  const end = note ? note.last : last;
  return {
    start: lines[first].start,
    end: lines[end].end,
    lastLine: end,
    table: {
      // Like the renderer, ignore cells beyond the header and fill in missing ones.
      rows: rows.map((row) => padRow(row, columns)),
      align: splitRow(lines[first + 1].text).map(alignmentOf),
      caption: note ? note.caption : '',
    },
  };
}

/**
 * The table containing the cursor, as { start, end, table }, or null. The range covers the caption too.
 * Text inside fenced code blocks is never treated as a table.
 */
export function findTableAt(value, cursor) {
  const lines = toLines(value);
  let fence = '';
  for (let index = 0; index < lines.length; index += 1) {
    const { text } = lines[index];
    const marker = FENCE.exec(text)?.[1];
    if (fence) {
      if (marker && marker.startsWith(fence)) fence = '';
    } else if (marker) {
      fence = marker;
    } else if (isTableStart(text, lines[index + 1]?.text)) {
      const found = readTable(lines, index);
      if (cursor >= found.start && cursor <= found.end) {
        return { start: found.start, end: found.end, table: found.table };
      }
      index = found.lastLine;
    }
  }
  return null;
}
