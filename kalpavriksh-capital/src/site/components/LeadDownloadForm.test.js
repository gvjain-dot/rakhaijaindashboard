import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import LeadDownloadForm from './LeadDownloadForm';
import { submitLead } from '../../blog/api';

jest.mock('../../blog/api', () => ({ submitLead: jest.fn() }));

const PDF_URL = '/guide.pdf';
let clickSpy;

beforeEach(() => {
  submitLead.mockReset();
  clickSpy = jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
});
afterEach(() => clickSpy.mockRestore());

const fill = () => {
  fireEvent.change(screen.getByLabelText(/name/i), { target: { value: 'Asha Patel' } });
  fireEvent.change(screen.getByLabelText(/email/i), { target: { value: 'asha@example.com' } });
  fireEvent.change(screen.getByLabelText(/phone/i), { target: { value: '+91 98765 43210' } });
  fireEvent.change(screen.getByLabelText(/designation/i), { target: { value: 'Director' } });
  fireEvent.change(screen.getByLabelText(/company/i), { target: { value: 'Acme Ltd' } });
};

test('submits the lead then downloads the PDF automatically', async () => {
  submitLead.mockResolvedValue({ saved: true });
  render(<LeadDownloadForm pdfUrl={PDF_URL} />);
  fill();
  fireEvent.click(screen.getByRole('button', { name: /download/i }));

  await waitFor(() => expect(clickSpy).toHaveBeenCalledTimes(1));
  expect(submitLead).toHaveBeenCalledWith({
    name: 'Asha Patel',
    email: 'asha@example.com',
    phone: '+91 98765 43210',
    designation: 'Director',
    company: 'Acme Ltd',
    website: '',
  });
  expect(await screen.findByRole('status')).toHaveTextContent(/thank you/i);
});

test('does not download and shows the error when the submit fails', async () => {
  submitLead.mockRejectedValue(new Error('Too many attempts. Please try again later.'));
  render(<LeadDownloadForm pdfUrl={PDF_URL} />);
  fill();
  fireEvent.click(screen.getByRole('button', { name: /download/i }));

  expect(await screen.findByRole('alert')).toHaveTextContent(/too many attempts/i);
  expect(clickSpy).not.toHaveBeenCalled();
});

test('offers a manual link in case the automatic download is blocked', async () => {
  submitLead.mockResolvedValue({ saved: true });
  render(<LeadDownloadForm pdfUrl={PDF_URL} />);
  fill();
  fireEvent.click(screen.getByRole('button', { name: /download/i }));

  const link = await screen.findByRole('link', { name: /download again/i });
  expect(link).toHaveAttribute('href', PDF_URL);
});
