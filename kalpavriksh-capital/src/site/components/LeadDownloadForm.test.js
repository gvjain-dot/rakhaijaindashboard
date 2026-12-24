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

const chooseIndia = () => fireEvent.change(screen.getByLabelText(/country code/i), { target: { value: '+91' } });

const fill = () => {
  fireEvent.change(screen.getByLabelText(/name/i), { target: { value: 'Asha Patel' } });
  fireEvent.change(screen.getByLabelText(/email/i), { target: { value: 'asha@example.com' } });
  fireEvent.change(screen.getByLabelText(/mobile/i), { target: { value: '9876543210' } });
  fireEvent.change(screen.getByLabelText(/designation/i), { target: { value: 'Director' } });
  fireEvent.change(screen.getByLabelText(/company/i), { target: { value: 'Acme Ltd' } });
};

test('submits the lead then downloads the PDF automatically', async () => {
  submitLead.mockResolvedValue({ saved: true });
  render(<LeadDownloadForm pdfUrl={PDF_URL} />);
  chooseIndia();
  fill();
  fireEvent.click(screen.getByRole('button', { name: /download/i }));

  await waitFor(() => expect(clickSpy).toHaveBeenCalledTimes(1));
  expect(submitLead).toHaveBeenCalledWith({
    name: 'Asha Patel',
    email: 'asha@example.com',
    countryCode: '+91',
    phone: '9876543210',
    designation: 'Director',
    company: 'Acme Ltd',
    website: '',
    source: 'popup',
    utmSource: '',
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

test('lists the benefits only when they are passed in', () => {
  const { rerender } = render(<LeadDownloadForm pdfUrl={PDF_URL} />);
  expect(screen.queryByRole('list')).not.toBeInTheDocument();

  rerender(<LeadDownloadForm pdfUrl={PDF_URL} benefits={['Nominee checklist', 'Asset register']} />);
  const items = screen.getAllByRole('listitem');
  expect(items).toHaveLength(2);
  expect(items[0]).toHaveTextContent('Nominee checklist');
});

test('shows a privacy note under the button', () => {
  render(<LeadDownloadForm pdfUrl={PDF_URL} />);
  expect(screen.getByText(/we respect your privacy/i)).toBeInTheDocument();
});

test('disables the button and shows a spinner while sending', async () => {
  submitLead.mockReturnValue(new Promise(() => {}));
  render(<LeadDownloadForm pdfUrl={PDF_URL} />);
  fill();
  fireEvent.click(screen.getByRole('button', { name: /download/i }));

  const button = await screen.findByRole('button', { name: /please wait/i });
  expect(button).toBeDisabled();
  expect(button.querySelector('svg.animate-spin')).not.toBeNull();
});

test('offers a manual link in case the automatic download is blocked', async () => {
  submitLead.mockResolvedValue({ saved: true });
  render(<LeadDownloadForm pdfUrl={PDF_URL} />);
  fill();
  fireEvent.click(screen.getByRole('button', { name: /download/i }));

  const link = await screen.findByRole('link', { name: /download again/i });
  expect(link).toHaveAttribute('href', PDF_URL);
});

test('sends the given source and the utm_source from the address', async () => {
  window.history.pushState({}, '', '/?utm_source=qr');
  submitLead.mockResolvedValue({ saved: true });
  render(<LeadDownloadForm pdfUrl={PDF_URL} source="family-file-page" />);
  fill();
  fireEvent.click(screen.getByRole('button', { name: /download/i }));

  await waitFor(() => expect(submitLead).toHaveBeenCalled());
  expect(submitLead).toHaveBeenCalledWith(expect.objectContaining({ source: 'family-file-page', utmSource: 'qr' }));
  window.history.pushState({}, '', '/');
});

test('the hidden trap field is not named or labelled like something browsers autofill', () => {
  const { container } = render(<LeadDownloadForm pdfUrl={PDF_URL} />);
  expect(container.querySelector('input[name="website"]')).toBeNull();
  expect(screen.queryByLabelText(/website/i)).toBeNull();
  expect(container.querySelector('input[name="hp_field_do_not_fill"]')).not.toBeNull();
});

test('cleans a pasted Indian number to 10 digits and limits the field to Indian mobiles', () => {
  render(<LeadDownloadForm pdfUrl={PDF_URL} />);
  chooseIndia();
  const phone = screen.getByLabelText(/mobile/i);
  fireEvent.change(phone, { target: { value: '+91 98765-43210' } });
  expect(phone).toHaveValue('9876543210');
  fireEvent.change(phone, { target: { value: 'abc12' } });
  expect(phone).toHaveValue('12');
  expect(phone).toHaveAttribute('pattern', '[6-9][0-9]{9}');
  expect(phone).toHaveAttribute('maxlength', '10');
});

test('offers a country dropdown defaulting to the UAE, then India, and sends the chosen code', async () => {
  submitLead.mockResolvedValue({ saved: true });
  render(<LeadDownloadForm pdfUrl={PDF_URL} />);
  const country = screen.getByLabelText(/country code/i);
  expect(country).toHaveValue('+971');
  const [first, second] = Array.from(country.options).map((option) => option.value);
  expect([first, second]).toEqual(['+971', '+91']);
  const phone = screen.getByLabelText(/mobile/i);
  expect(phone).not.toHaveAttribute('pattern');
  fill();
  fireEvent.change(phone, { target: { value: '501234567' } });
  fireEvent.click(screen.getByRole('button', { name: /download/i }));
  await waitFor(() => expect(submitLead).toHaveBeenCalled());
  expect(submitLead).toHaveBeenCalledWith(expect.objectContaining({ countryCode: '+971', phone: '501234567' }));
});
