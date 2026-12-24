import React from 'react';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import LeadsPanel from './LeadsPanel';
import { deleteLead, listLeads } from '../api';

jest.mock('../api', () => ({
  listLeads: jest.fn(),
  deleteLead: jest.fn(),
  UnauthorizedError: class UnauthorizedError extends Error {},
}));

const ROWS = [
  { id: 1, name: 'Asha Patel', email: 'asha@example.com', phone: '+91 98765 43210', designation: 'Director', company: 'Acme Ltd', source: 'family-file-page', utm_source: 'qr', created_at: '2026-06-10T00:00:00Z' },
  { id: 2, name: 'Ravi Shah', email: 'ravi@sample.org', phone: '+91 91111 22222', designation: 'CFO', company: 'Globex', created_at: '2026-06-11T00:00:00Z' },
];

const setup = () => {
  const props = { token: 't', onUnauthorized: jest.fn(), notify: jest.fn() };
  render(<LeadsPanel {...props} />);
  return props;
};

beforeEach(() => {
  listLeads.mockReset().mockResolvedValue({ leads: ROWS });
  deleteLead.mockReset().mockResolvedValue({ deleted: 1 });
});

test('lists each lead with name, email and phone', async () => {
  setup();
  expect(await screen.findByText('Asha Patel')).toBeInTheDocument();
  expect(screen.getByText('asha@example.com', { exact: false })).toBeInTheDocument();
  expect(screen.getByText(/98765 43210/)).toBeInTheDocument();
  expect(screen.getByText(/Director/)).toBeInTheDocument();
  expect(screen.getByText(/Acme Ltd/)).toBeInTheDocument();
  expect(screen.getByText('Ravi Shah')).toBeInTheDocument();
});

test('shows the leads in a table with column headings', async () => {
  setup();
  await screen.findByText('Asha Patel');
  const headings = screen.getAllByRole('columnheader').map((cell) => cell.textContent);
  expect(headings).toEqual(['Name', 'Email', 'Phone', 'Designation', 'Company', 'Source', 'UTM source', 'Date', 'Action']);
  const row = screen.getByText('Asha Patel').closest('tr');
  expect(within(row).getByText('asha@example.com')).toBeInTheDocument();
  expect(within(row).getByText('family-file-page')).toBeInTheDocument();
  expect(within(row).getByText('qr')).toBeInTheDocument();
});

test('shows an empty state when there are no leads', async () => {
  listLeads.mockResolvedValue({ leads: [] });
  setup();
  expect(await screen.findByText(/no leads yet/i)).toBeInTheDocument();
});

test('searching filters by name, email or phone', async () => {
  setup();
  await screen.findByText('Asha Patel');
  userEvent.type(screen.getByLabelText(/search leads/i), 'sample.org');
  await waitFor(() => expect(screen.queryByText('Asha Patel')).not.toBeInTheDocument());
  expect(screen.getByText('Ravi Shah')).toBeInTheDocument();
});

test('removing a lead asks for confirmation, then deletes and reloads', async () => {
  const { notify } = setup();
  await screen.findByText('Asha Patel');
  userEvent.click(screen.getByRole('button', { name: /remove asha@example.com/i }));
  expect(deleteLead).not.toHaveBeenCalled();
  userEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: /^remove$/i }));
  await waitFor(() => expect(deleteLead).toHaveBeenCalledWith('t', 1));
  await waitFor(() => expect(notify).toHaveBeenCalledWith('Lead removed'));
  expect(listLeads).toHaveBeenCalledTimes(2);
});

test('shows the error and a retry button when loading fails', async () => {
  listLeads.mockRejectedValueOnce(new Error('Boom'));
  setup();
  expect(await screen.findByRole('alert')).toHaveTextContent('Boom');
  userEvent.click(screen.getByRole('button', { name: /try again/i }));
  expect(await screen.findByText('Asha Patel')).toBeInTheDocument();
});
