import React from 'react';
import { render, screen } from '@testing-library/react';
import ArticleTable from './ArticleTable';
import { rehypeTableCaption } from './tableCaption';

// react-markdown is ESM-only and cannot be loaded by this Jest setup, so the component and the caption
// plugin are tested directly with the shapes react-markdown gives them.
const body = (
  <tbody>
    <tr><td>Equity</td></tr>
  </tbody>
);

const element = (tagName, children) => ({ type: 'element', tagName, properties: {}, children });
const text = (value) => ({ type: 'text', value });

test('shows the caption under the table and names the table with it', () => {
  const { container } = render(
    <ArticleTable><caption>Source <strong>AMFI</strong></caption>{body}</ArticleTable>
  );
  expect(screen.getByRole('table', { name: /source amfi/i })).toBeInTheDocument();
  expect(container.querySelector('figcaption').textContent).toBe('Source AMFI');
  expect(container.querySelector('table caption')).toBeNull();
});

test('a table that fits has no caption, hint or scroll region', () => {
  const { container } = render(<ArticleTable>{body}</ArticleTable>);
  expect(container.querySelector('figcaption')).toBeNull();
  expect(screen.queryByText(/scroll sideways/i)).not.toBeInTheDocument();
  expect(screen.queryByRole('region')).not.toBeInTheDocument();
});

describe('when the table is wider than the page', () => {
  const sizes = { scrollWidth: 900, clientWidth: 300 };
  beforeEach(() => {
    Object.entries(sizes).forEach(([name, value]) =>
      Object.defineProperty(HTMLElement.prototype, name, { configurable: true, get: () => value })
    );
  });
  afterEach(() => {
    Object.keys(sizes).forEach((name) => delete HTMLElement.prototype[name]);
  });

  test('shows a scroll hint and makes the region reachable by keyboard', () => {
    render(<ArticleTable>{body}</ArticleTable>);
    expect(screen.getByText(/scroll sideways/i)).toBeInTheDocument();
    expect(screen.getByRole('region', { name: /scrollable table/i })).toHaveAttribute('tabindex', '0');
  });
});

describe('rehypeTableCaption', () => {
  const run = (...children) => rehypeTableCaption()({ type: 'root', children });
  const table = () => element('table', [element('tbody', [])]);

  test('moves a following "Table:" paragraph into the table, keeping inline formatting', () => {
    const strong = element('strong', [text('AMFI')]);
    const input = [table(), text('\n'), element('p', [text('Table: Source '), strong]), element('p', [text('After')])];
    const output = run(...input);
    const [caption] = output.children[0].children;
    expect(caption.tagName).toBe('caption');
    expect(caption.children).toEqual([text('Source '), strong]);
    expect(output.children.filter((child) => child.tagName === 'p')).toHaveLength(1);
    expect(input[0].children).toHaveLength(1);
  });

  test('leaves other paragraphs alone', () => {
    const output = run(table(), element('p', [text('Some text')]), element('p', [text('Table: not a caption')]));
    expect(output.children).toHaveLength(3);
    expect(output.children[0].children).toHaveLength(1);
  });

  test('finds tables nested inside other elements', () => {
    const output = run(element('blockquote', [table(), element('p', [text('Table: Nested')])]));
    expect(output.children[0].children).toHaveLength(1);
    expect(output.children[0].children[0].children[0].tagName).toBe('caption');
  });
});
