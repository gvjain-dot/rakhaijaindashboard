import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import PostEditor from './PostEditor';

jest.mock('./PostContent', () => ({ __esModule: true, default: ({ markdown }) => <div>{markdown}</div> }));
jest.mock('./api', () => ({
  createPost: jest.fn(),
  updatePost: jest.fn(),
  ConflictError: class ConflictError extends Error {},
  UnauthorizedError: class UnauthorizedError extends Error {},
  uploadImage: jest.fn(),
}));

beforeEach(() => window.localStorage.clear());

const renderEditor = () =>
  render(<PostEditor token="t" post={null} categories={[]} tagSuggestions={[]} onSaved={jest.fn()} onCancel={jest.fn()} onUnauthorized={jest.fn()} />);

const content = () => screen.getByLabelText('Content');
const setContent = (value, cursor = value.length) => {
  fireEvent.change(content(), { target: { value } });
  content().setSelectionRange(cursor, cursor);
};
const openDialog = () => userEvent.click(screen.getByRole('button', { name: 'Insert table' }));
const cell = (name) => screen.getByRole('textbox', { name });
const type = (name, value) => fireEvent.change(cell(name), { target: { value } });
const clipboard = (data, files = []) => ({
  clipboardData: { files, getData: (kind) => data[kind] || '' },
});

test('builds a table in the grid and inserts it at the cursor', () => {
  renderEditor();
  setContent('Intro');
  openDialog();
  type('Header, column 1', 'Asset');
  type('Header, column 2', 'Share');
  type('Row 1, column 1', 'Equity');
  type('Row 1, column 2', '60%');
  userEvent.click(screen.getByRole('button', { name: 'Remove column 3' }));
  userEvent.click(screen.getByRole('button', { name: 'Remove row 2' }));
  userEvent.selectOptions(screen.getByRole('combobox', { name: 'Alignment of column 2' }), 'right');
  type('Caption', 'Illustrative');
  userEvent.click(screen.getByRole('button', { name: 'Insert' }));

  expect(content()).toHaveValue('Intro\n\n| Asset | Share |\n| --- | ---: |\n| Equity | 60% |\n\nTable: Illustrative\n');
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

test('adds rows and columns, and cannot insert an empty table', () => {
  renderEditor();
  openDialog();
  expect(screen.getByRole('button', { name: 'Insert' })).toBeDisabled();
  userEvent.click(screen.getByRole('button', { name: 'Add row' }));
  userEvent.click(screen.getByRole('button', { name: 'Add column' }));
  expect(cell('Row 3, column 4')).toBeInTheDocument();
});

test('reopens the table under the cursor and replaces it', () => {
  renderEditor();
  const value = 'Intro\n\n| a | b |\n| --- | --- |\n| 1 | 2 |\n\nOutro';
  setContent(value, value.indexOf('| 1'));
  openDialog();
  expect(screen.getByRole('dialog', { name: 'Edit table' })).toBeInTheDocument();
  expect(cell('Row 1, column 2')).toHaveValue('2');
  type('Row 1, column 2', '9');
  userEvent.click(screen.getByRole('button', { name: 'Update table' }));
  expect(content()).toHaveValue('Intro\n\n| a | b |\n| --- | --- |\n| 1 | 9 |\n\nOutro');
});

test('pasting a spreadsheet range into the article opens the grid, even with an image on the clipboard', () => {
  renderEditor();
  const image = new File(['x'], 'range.png', { type: 'image/png' });
  fireEvent.paste(content(), clipboard({ 'text/plain': 'a\tb\n1\t2' }, [image]));
  expect(screen.getByRole('dialog', { name: 'Insert table' })).toBeInTheDocument();
  expect(screen.queryByRole('dialog', { name: 'Insert image' })).not.toBeInTheDocument();
  expect(cell('Row 1, column 2')).toHaveValue('2');
});

test('"Paste as text instead" inserts the original text', () => {
  renderEditor();
  fireEvent.paste(content(), clipboard({ 'text/plain': 'a\tb\n1\t2' }));
  userEvent.click(screen.getByRole('button', { name: 'Paste as text instead' }));
  expect(content()).toHaveValue('a\tb\n1\t2');
});

test('pasting a table while inside one adds it after, not inside', () => {
  renderEditor();
  const value = '| a | b |\n| --- | --- |\n| 1 | 2 |';
  setContent(value, 3);
  fireEvent.paste(content(), clipboard({ 'text/plain': 'c\td\n3\t4' }));
  userEvent.click(screen.getByRole('button', { name: 'Insert' }));
  expect(content()).toHaveValue(`${value}\n\n| c | d |\n| --- | --- |\n| 3 | 4 |\n`);
});

test('ordinary text pastes normally', () => {
  renderEditor();
  fireEvent.paste(content(), clipboard({ 'text/plain': 'just words' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

test('the cursor moves into the first cell, and Enter there does not insert the table', () => {
  renderEditor();
  openDialog();
  expect(cell('Header, column 1')).toHaveFocus();
  userEvent.type(cell('Header, column 1'), 'Asset{enter}');
  expect(screen.getByRole('dialog', { name: 'Insert table' })).toBeInTheDocument();
  expect(content()).toHaveValue('');
});

test('pasting a range into a cell fills the grid from that cell', () => {
  renderEditor();
  openDialog();
  fireEvent.paste(cell('Row 2, column 3'), clipboard({ 'text/plain': 'a\tb\n1\t2' }));
  expect(cell('Row 3, column 4')).toHaveValue('2');
});
