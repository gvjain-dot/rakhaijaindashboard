import React, { useId, useState } from 'react';
import { submitLead } from '../../blog/api';

const BRAND_GREEN = '#1E5631';
const INPUT_CLASS = 'w-full rounded-lg border border-gray-300 px-4 py-3 text-base focus:outline-none focus:ring-2';

/** Starts a browser download by clicking a temporary link. Same-origin files honour the `download` attribute. */
function startDownload(url) {
  const link = document.createElement('a');
  link.href = url;
  link.download = '';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

/**
 * Lead form that saves the visitor's details and then downloads `pdfUrl` automatically.
 * The hidden "website" field is a honeypot: people never fill it, so a value means a bot and the
 * server quietly ignores the submission.
 */
export default function LeadDownloadForm({ pdfUrl, title = 'Download our free guide', description = '' }) {
  const id = useId();
  const [fields, setFields] = useState({ name: '', email: '', phone: '', designation: '', company: '', website: '' });
  const [state, setState] = useState({ status: 'idle', message: '' });
  const sending = state.status === 'sending';

  const handleChange = (field) => (event) => setFields((current) => ({ ...current, [field]: event.target.value }));

  const handleSubmit = async (event) => {
    event.preventDefault();
    setState({ status: 'sending', message: '' });
    try {
      await submitLead(fields);
      startDownload(pdfUrl);
      setState({ status: 'done', message: '' });
    } catch (error) {
      setState({ status: 'error', message: error.message });
    }
  };

  if (state.status === 'done') {
    return (
      <div role="status" className="text-center space-y-3">
        <h3 className="text-xl font-bold" style={{ color: BRAND_GREEN }}>Thank you!</h3>
        <p className="text-gray-700">Your download should start automatically.</p>
        <a href={pdfUrl} download className="inline-block underline font-semibold" style={{ color: BRAND_GREEN }}>
          Download again
        </a>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 max-w-md mx-auto">
      <h3 className="text-xl font-bold text-center" style={{ color: BRAND_GREEN }}>{title}</h3>
      {description && <p className="text-center text-gray-600">{description}</p>}

      <div>
        <label htmlFor={`${id}-name`} className="block text-sm font-semibold mb-1">Name</label>
        <input id={`${id}-name`} className={INPUT_CLASS} required autoComplete="name" maxLength={100}
          value={fields.name} onChange={handleChange('name')} />
      </div>
      <div>
        <label htmlFor={`${id}-email`} className="block text-sm font-semibold mb-1">Email</label>
        <input id={`${id}-email`} type="email" className={INPUT_CLASS} required autoComplete="email"
          value={fields.email} onChange={handleChange('email')} />
      </div>
      <div>
        <label htmlFor={`${id}-phone`} className="block text-sm font-semibold mb-1">Phone</label>
        <input id={`${id}-phone`} type="tel" className={INPUT_CLASS} required autoComplete="tel" maxLength={20}
          value={fields.phone} onChange={handleChange('phone')} />
      </div>
      <div>
        <label htmlFor={`${id}-designation`} className="block text-sm font-semibold mb-1">Designation</label>
        <input id={`${id}-designation`} className={INPUT_CLASS} required autoComplete="organization-title" maxLength={200}
          value={fields.designation} onChange={handleChange('designation')} />
      </div>
      <div>
        <label htmlFor={`${id}-company`} className="block text-sm font-semibold mb-1">Company</label>
        <input id={`${id}-company`} className={INPUT_CLASS} required autoComplete="organization" maxLength={200}
          value={fields.company} onChange={handleChange('company')} />
      </div>

      {/* Honeypot: off-screen and ignored by assistive tech. */}
      <div aria-hidden="true" style={{ position: 'absolute', left: '-10000px' }}>
        <label>
          Website
          <input type="text" name="website" tabIndex={-1} autoComplete="off"
            value={fields.website} onChange={handleChange('website')} />
        </label>
      </div>

      {state.status === 'error' && (
        <p role="alert" className="text-red-700 text-sm">{state.message}</p>
      )}

      <button type="submit" disabled={sending}
        className="w-full text-white px-6 py-3 rounded-lg font-semibold disabled:opacity-60"
        style={{ backgroundColor: BRAND_GREEN }}>
        {sending ? 'Please wait…' : 'Submit & Download PDF'}
      </button>
    </form>
  );
}
