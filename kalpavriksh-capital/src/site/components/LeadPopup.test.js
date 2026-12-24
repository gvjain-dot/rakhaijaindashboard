import React from 'react';
import { render, screen, fireEvent, act, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import LeadPopup from './LeadPopup';
import { submitLead } from '../../blog/api';

jest.mock('../../blog/api', () => ({ submitLead: jest.fn() }));

const SHOW_DELAY_MS = 5000;

const renderAt = (path = '/') =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <LeadPopup />
    </MemoryRouter>
  );

const advance = (ms) => act(() => { jest.advanceTimersByTime(ms); });

beforeEach(() => {
  jest.useFakeTimers();
  window.sessionStorage.clear();
  window.localStorage.clear();
  submitLead.mockReset();
  jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

test('is hidden at first and opens after 5 seconds', () => {
  renderAt('/about-us');
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

  advance(SHOW_DELAY_MS - 1);
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

  advance(1);
  expect(screen.getByRole('dialog')).toBeInTheDocument();
  expect(screen.getByLabelText(/^name/i)).toBeInTheDocument();
});

test('never opens on the standalone download page', () => {
  renderAt('/family-continuity-affairs-file');
  advance(SHOW_DELAY_MS * 2);
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

test('never opens on the download page with a trailing slash or capitals', () => {
  renderAt('/Family-Continuity-Affairs-File/');
  advance(SHOW_DELAY_MS * 2);
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

test('never opens on the admin pages', () => {
  renderAt('/admin');
  advance(SHOW_DELAY_MS * 2);
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

test('closes with the X button and stays closed for the rest of the visit', () => {
  const first = renderAt();
  advance(SHOW_DELAY_MS);
  fireEvent.click(screen.getByRole('button', { name: /close/i }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

  first.unmount();
  renderAt('/services');
  advance(SHOW_DELAY_MS * 2);
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

test('closes with the Escape key', () => {
  renderAt();
  advance(SHOW_DELAY_MS);
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

test('does not close when the backdrop is clicked', () => {
  renderAt();
  advance(SHOW_DELAY_MS);
  fireEvent.click(screen.getByTestId('lead-popup-backdrop'));
  expect(screen.getByRole('dialog')).toBeInTheDocument();
});

test('stays hidden for 30 days after a lead is submitted', async () => {
  submitLead.mockResolvedValue({ saved: true });
  const first = renderAt();
  advance(SHOW_DELAY_MS);
  fireEvent.change(screen.getByLabelText(/^name/i), { target: { value: 'Asha Patel' } });
  fireEvent.change(screen.getByLabelText(/email/i), { target: { value: 'asha@example.com' } });
  fireEvent.change(screen.getByLabelText(/phone/i), { target: { value: '+91 98765 43210' } });
  fireEvent.change(screen.getByLabelText(/designation/i), { target: { value: 'Director' } });
  fireEvent.change(screen.getByLabelText(/company/i), { target: { value: 'Acme Ltd' } });
  fireEvent.click(screen.getByRole('button', { name: /download/i }));
  await waitFor(() => expect(submitLead).toHaveBeenCalledTimes(1));
  expect(await screen.findByRole('status')).toHaveTextContent(/thank you/i);

  first.unmount();
  window.sessionStorage.clear();
  renderAt();
  advance(SHOW_DELAY_MS * 2);
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});
