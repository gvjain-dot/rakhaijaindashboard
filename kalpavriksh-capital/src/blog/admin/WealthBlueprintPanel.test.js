import React from 'react';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import WealthBlueprintPanel from './WealthBlueprintPanel';
import { deleteBlueprint, listBlueprint } from '../api';

jest.mock('../api', () => ({
  listBlueprint: jest.fn(),
  deleteBlueprint: jest.fn(),
  UnauthorizedError: class UnauthorizedError extends Error {},
}));

const ROWS = [
  { id: 1, full_name: 'Parth Soni', email: 'parth@example.com', country_code: '+971', phone: '501234567', marketing_consent: true, lucky_draw: false, lead_source: 'Great Money Challenge', zoho_status: 'pending', created_at: '2026-06-10T00:00:00Z' },
  { id: 2, full_name: 'Ravi Shah', email: 'ravi@sample.org', country_code: '+91', phone: '9111122222', marketing_consent: false, lucky_draw: true, lead_source: 'Great Money Challenge', zoho_status: 'pending', created_at: '2026-06-11T00:00:00Z' },
];

const setup = () => {
  const props = { token: 't', onUnauthorized: jest.fn(), notify: jest.fn() };
  render(<WealthBlueprintPanel {...props} />);
  return props;
};

beforeEach(() => {
  listBlueprint.mockReset().mockResolvedValue({ registrations: ROWS });
  deleteBlueprint.mockReset().mockResolvedValue({ deleted: 1 });
});

test('lists each registration with name, email and full phone number', async () => {
  setup();
  expect(await screen.findByText('Parth Soni')).toBeInTheDocument();
  expect(screen.getByText(/parth@example.com/)).toBeInTheDocument();
  expect(screen.getByText(/\+971 501234567/)).toBeInTheDocument();
  expect(screen.getByText('Ravi Shah')).toBeInTheDocument();
});

test('shows the registrations in a table with column headings', async () => {
  setup();
  await screen.findByText('Parth Soni');
  const headings = screen.getAllByRole('columnheader').map((cell) => cell.textContent);
  expect(headings).toEqual(['Name', 'Email', 'Phone', 'Newsletter', 'Lucky draw', 'Source', 'Date', 'Action']);
  const row = screen.getByText('Ravi Shah').closest('tr');
  expect(within(row).getByText('+91 9111122222')).toBeInTheDocument();
  expect(within(row).getAllByText('No').length).toBe(1);
  expect(within(row).getByText('Yes')).toBeInTheDocument();
});

test('shows the heading "Wealth Blueprint" and the count', async () => {
  setup();
  expect(await screen.findByText('2 registrations')).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Wealth Blueprint' })).toBeInTheDocument();
});

test('shows an empty state when nobody has registered', async () => {
  listBlueprint.mockResolvedValue({ registrations: [] });
  setup();
  expect(await screen.findByText(/no registrations yet/i)).toBeInTheDocument();
});

test('searching filters by name, email or phone', async () => {
  setup();
  await screen.findByText('Parth Soni');
  userEvent.type(screen.getByLabelText(/search registrations/i), 'sample.org');
  await waitFor(() => expect(screen.queryByText('Parth Soni')).not.toBeInTheDocument());
  expect(screen.getByText('Ravi Shah')).toBeInTheDocument();
});

test('removing a registration asks for confirmation, then deletes and reloads', async () => {
  const { notify } = setup();
  await screen.findByText('Parth Soni');
  userEvent.click(screen.getByRole('button', { name: /remove parth@example.com/i }));
  expect(deleteBlueprint).not.toHaveBeenCalled();
  userEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: /^remove$/i }));
  await waitFor(() => expect(deleteBlueprint).toHaveBeenCalledWith('t', 1));
  await waitFor(() => expect(notify).toHaveBeenCalledWith('Registration removed'));
  expect(listBlueprint).toHaveBeenCalledTimes(2);
});

test('shows the error and a retry button when loading fails', async () => {
  listBlueprint.mockRejectedValueOnce(new Error('Boom'));
  setup();
  expect(await screen.findByRole('alert')).toHaveTextContent('Boom');
  userEvent.click(screen.getByRole('button', { name: /try again/i }));
  expect(await screen.findByText('Parth Soni')).toBeInTheDocument();
});
