import { tableFromClipboard } from './tablePaste';

const clipboard = ({ html = '', text = '' }) => ({
  getData: (type) => ({ 'text/html': html, 'text/plain': text }[type] || ''),
});

test('reads an HTML table as plain text, with alignment', () => {
  const html = `<html><head><style>td{color:red}</style></head><body><!--StartFragment-->
    <table><tr><th>Asset</th><th align="right">Share</th></tr>
    <tr><td><b>Equity</b><br>funds</td><td style="text-align:right">60%</td></tr></table><!--EndFragment--></body></html>`;
  const result = tableFromClipboard(clipboard({ html, text: 'Asset\tShare' }));
  expect(result.table.rows).toEqual([['Asset', 'Share'], ['Equity funds', '60%']]);
  expect(result.table.align).toEqual(['', 'right']);
  expect(result.merged).toBe(false);
  expect(result.text).toBe('Asset\tShare');
});

test('splits merged cells into blank cells', () => {
  const html = '<table><tr><td colspan="2">Title</td></tr><tr><td rowspan="2">A</td><td>1</td></tr><tr><td>2</td></tr></table>';
  const result = tableFromClipboard(clipboard({ html }));
  expect(result.table.rows).toEqual([['Title', ''], ['A', '1'], ['', '2']]);
  expect(result.merged).toBe(true);
});

test('leaves HTML alone when the table is mixed with other text', () => {
  const html = '<p>Some intro</p><table><tr><td>a</td><td>b</td></tr></table>';
  expect(tableFromClipboard(clipboard({ html, text: 'Some intro\na\tb\nc\td' }))).toBeNull();
});

test('ignores a single-cell table used only for layout', () => {
  expect(tableFromClipboard(clipboard({ html: '<table><tr><td>just text</td></tr></table>', text: 'just text' }))).toBeNull();
});

test('reads consistent tab-separated text', () => {
  const result = tableFromClipboard(clipboard({ text: 'a\tb\r\n1\t2\r\n' }));
  expect(result.table.rows).toEqual([['a', 'b'], ['1', '2']]);
});

test.each([
  ['plain prose', 'Hello world\nSecond line'],
  ['one line', 'a\tb'],
  ['uneven columns', 'a\tb\n1\t2\t3'],
  ['tab-indented code', '\tconst a = 1;\n\tconst b = 2;'],
  ['empty clipboard', ''],
])('does not treat %s as a table', (_, text) => {
  expect(tableFromClipboard(clipboard({ text }))).toBeNull();
});

test('handles a missing clipboard', () => {
  expect(tableFromClipboard(null)).toBeNull();
});
