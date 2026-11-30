import {
  MAX_COLUMNS, MAX_ROWS, addColumn, addRow, buildTableMarkdown, createTable, findTableAt,
  normalizeTable, pasteGrid, removeColumn, removeRow,
} from './tableMarkdown';

const sample = {
  rows: [['Asset', 'Share'], ['Equity', '60%'], ['Debt | cash', '40%']],
  align: ['', 'right'],
  caption: 'Illustrative only',
};
const SAMPLE_MARKDOWN = '| Asset | Share |\n| --- | ---: |\n| Equity | 60% |\n| Debt \\| cash | 40% |\n\nTable: Illustrative only';

test('buildTableMarkdown writes alignment, escapes pipes and adds the caption', () => {
  expect(buildTableMarkdown(sample)).toBe(SAMPLE_MARKDOWN);
});

test('buildTableMarkdown writes every alignment and flattens line breaks', () => {
  const markdown = buildTableMarkdown({ rows: [['a\nb', 'c', 'd']], align: ['left', 'center', ''], caption: '' });
  expect(markdown).toBe('| a b | c | d |\n| :--- | :---: | --- |');
});

test('buildTableMarkdown returns nothing for a completely empty table', () => {
  expect(buildTableMarkdown(createTable())).toBe('');
});

test('findTableAt round-trips a table and reports its range, including the caption', () => {
  const value = `Intro\n\n${SAMPLE_MARKDOWN}\n\nOutro`;
  const found = findTableAt(value, value.indexOf('Equity'));
  expect(found.table).toEqual(sample);
  expect(value.slice(found.start, found.end)).toBe(SAMPLE_MARKDOWN);
  expect(findTableAt(value, value.indexOf('Illustrative')).start).toBe(found.start);
});

test('findTableAt reads tables without outer pipes and keeps short rows complete', () => {
  const value = 'a | b\n:-- | :-:\n1\n';
  const found = findTableAt(value, 0);
  expect(found.table).toEqual({ rows: [['a', 'b'], ['1', '']], align: ['left', 'center'], caption: '' });
});

test('findTableAt returns null outside a table and inside fenced code', () => {
  expect(findTableAt('plain a | b text', 3)).toBeNull();
  expect(findTableAt('Intro\n\n| a |\n| --- |', 2)).toBeNull();
  const fenced = '```\n| a | b |\n| --- | --- |\n```';
  expect(findTableAt(fenced, fenced.indexOf('a'))).toBeNull();
});

test('findTableAt stops a table at a heading', () => {
  const value = '| a |\n| --- |\n| 1 |\n## Next';
  const found = findTableAt(value, 0);
  expect(value.slice(found.start, found.end)).toBe('| a |\n| --- |\n| 1 |');
});

test('row and column helpers return new tables and respect the minimum size', () => {
  const table = createTable(2, 2);
  expect(addRow(table).rows).toHaveLength(3);
  expect(addColumn(table).rows[0]).toHaveLength(3);
  expect(removeRow(table, 1).rows).toHaveLength(1);
  expect(removeRow(removeRow(table, 1), 0).rows).toHaveLength(1);
  expect(removeRow(table, 0)).toBe(table); // the header row stays
  expect(removeColumn(removeColumn(table, 0), 0).rows[0]).toHaveLength(1);
  expect(table.rows).toHaveLength(2);
  expect(table.rows[0]).toHaveLength(2);
});

test('normalizeTable pads ragged rows and trims anything over the limits', () => {
  const wide = Array.from({ length: MAX_COLUMNS + 3 }, () => 'x');
  const result = normalizeTable([wide, ...Array.from({ length: MAX_ROWS + 5 }, () => ['y'])]);
  expect(result.trimmed).toBe(true);
  expect(result.table.rows).toHaveLength(MAX_ROWS);
  expect(result.table.rows[1]).toHaveLength(MAX_COLUMNS);
  expect(normalizeTable([['a', 'b'], ['c']]).table.rows[1]).toEqual(['c', '']);
});

test('pasteGrid fills from the chosen cell and grows the table', () => {
  const table = createTable(2, 2);
  const result = pasteGrid(table, 1, 1, [['a', 'b'], ['c', 'd']]);
  expect(result.table.rows).toEqual([['', '', ''], ['', 'a', 'b'], ['', 'c', 'd']]);
  expect(result.trimmed).toBe(false);
  expect(table.rows[1][1]).toBe('');
});
