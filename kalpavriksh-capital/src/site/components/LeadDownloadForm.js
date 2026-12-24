import React, { useId, useState } from 'react';
import { submitLead } from '../../blog/api';
import { COUNTRY_CODES, DEFAULT_CODE, INDIA_CODE } from '../countryCodes';
import {
  UserIcon, MailIcon, PhoneIcon, BriefcaseIcon, BuildingIcon, CheckCircleIcon, SpinnerIcon,
} from './leadFormIcons';

const BRAND_GREEN = '#1E5631';
const BRAND_GOLD = '#C4A747';
const INPUT_CLASS =
  'w-full rounded-lg border border-gray-300 bg-white pl-10 pr-4 py-3 text-base transition-colors ' +
  'focus:outline-none focus:border-[#1E5631] focus:ring-2 focus:ring-[#1E5631]/30';

const MAX_INTERNATIONAL_DIGITS = 14;

/**
 * Keeps only the digits of what was typed or pasted. For India a +91 / 91 / 0 prefix is dropped and the
 * number is capped at 10 digits; other countries are capped at 14.
 */
export function cleanMobileInput(raw, countryCode = DEFAULT_CODE) {
  const digits = String(raw).replace(/\D/g, '');
  if (countryCode !== INDIA_CODE) return digits.slice(0, MAX_INTERNATIONAL_DIGITS);
  const withoutPrefix = digits.length > 10 ? digits.replace(/^(?:91|0)/, '') : digits;
  return withoutPrefix.slice(0, 10);
}

/** Country-code dropdown plus phone input, laid out as one field. */
function PhoneField({ id, countryCode, phone, onCountryChange, onPhoneChange }) {
  const isIndia = countryCode === INDIA_CODE;
  return (
    <div>
      <label htmlFor={`${id}-phone`} className="block text-sm font-semibold mb-1.5 text-gray-800">Mobile number</label>
      <div className="flex gap-2">
        <select aria-label="Country code" value={countryCode} onChange={onCountryChange} autoComplete="tel-country-code"
          className="w-28 shrink-0 rounded-lg border border-gray-300 bg-white px-2 py-3 text-base focus:outline-none focus:border-[#1E5631] focus:ring-2 focus:ring-[#1E5631]/30">
          {COUNTRY_CODES.map((item) => <option key={item.iso} value={item.code}>{item.iso} {item.code}</option>)}
        </select>
        <div className="relative flex-1 min-w-0">
          <span className="absolute inset-y-0 left-3 flex items-center text-gray-400 pointer-events-none">
            <PhoneIcon className="w-5 h-5" />
          </span>
          <input id={`${id}-phone`} required type="tel" inputMode="numeric" autoComplete="tel-national" className={INPUT_CLASS}
            placeholder={isIndia ? '10-digit mobile' : 'Phone number'} value={phone} onChange={onPhoneChange}
            maxLength={isIndia ? 10 : MAX_INTERNATIONAL_DIGITS}
            {...(isIndia ? { pattern: '[6-9][0-9]{9}', title: 'Enter a 10-digit Indian mobile number starting with 6, 7, 8 or 9' } : {})} />
        </div>
      </div>
    </div>
  );
}

/** Starts a browser download by clicking a temporary link. Same-origin files honour the `download` attribute. */
function startDownload(url) {
  const link = document.createElement('a');
  link.href = url;
  link.download = '';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

/** A labelled input with a leading icon. Pass `wide` to span both columns of the grid. */
function Field({ id, label, icon: IconComponent, wide = false, ...inputProps }) {
  return (
    <div className={wide ? 'sm:col-span-2' : ''}>
      <label htmlFor={id} className="block text-sm font-semibold mb-1.5 text-gray-800">{label}</label>
      <div className="relative">
        <span className="absolute inset-y-0 left-3 flex items-center text-gray-400 pointer-events-none">
          <IconComponent className="w-5 h-5" />
        </span>
        <input id={id} required className={INPUT_CLASS} {...inputProps} />
      </div>
    </div>
  );
}

/**
 * Lead form that saves the visitor's details and then downloads `pdfUrl` automatically.
 * The hidden "website" field is a honeypot: people never fill it, so a value means a bot and the
 * server quietly ignores the submission.
 */
export default function LeadDownloadForm({ pdfUrl, title = 'Download our free guide', description = '', benefits = [], onSuccess, TitleTag = 'h3', source = 'popup' }) {
  const id = useId();
  const [fields, setFields] = useState({ name: '', email: '', countryCode: DEFAULT_CODE, phone: '', designation: '', company: '', website: '' });
  const [state, setState] = useState({ status: 'idle', message: '' });
  const sending = state.status === 'sending';

  const handleChange = (field, clean = (value) => value) => (event) =>
    setFields((current) => ({ ...current, [field]: clean(event.target.value) }));
  const bind = (field, clean) => ({ value: fields[field], onChange: handleChange(field, clean) });

  const handleSubmit = async (event) => {
    event.preventDefault();
    setState({ status: 'sending', message: '' });
    try {
      await submitLead({ ...fields, source, utmSource: new URLSearchParams(window.location.search).get('utm_source') || '' });
      startDownload(pdfUrl);
      setState({ status: 'done', message: '' });
      if (onSuccess) onSuccess();
    } catch (error) {
      setState({ status: 'error', message: error.message });
    }
  };

  if (state.status === 'done') {
    return (
      <div role="status" className="max-w-5xl mx-auto bg-white rounded-2xl shadow-md p-8 text-center space-y-3 border-t-4"
        style={{ borderColor: BRAND_GOLD }}>
        <div className="flex justify-center" style={{ color: BRAND_GREEN }}>
          <CheckCircleIcon className="w-12 h-12" />
        </div>
        <h3 className="text-xl font-bold" style={{ color: BRAND_GREEN }}>Thank you!</h3>
        <p className="text-gray-700">Your download should start automatically.</p>
        <a href={pdfUrl} download className="inline-block underline font-semibold" style={{ color: BRAND_GREEN }}>
          Download again
        </a>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto bg-white rounded-2xl shadow-md hover:shadow-lg transition-shadow duration-500 overflow-hidden">
      <div className="px-5 sm:px-8 py-6 sm:py-8 text-white text-center" style={{ backgroundColor: BRAND_GREEN }}>
        <TitleTag className="text-xl sm:text-2xl font-bold leading-snug">{title}</TitleTag>
        <div className="w-16 h-1 rounded-full mx-auto mt-3" style={{ backgroundColor: BRAND_GOLD }} />
        {description && <p className="mt-4 text-sm sm:text-base text-white/90 max-w-2xl mx-auto">{description}</p>}
        {benefits.length > 0 && (
          <ul className="mt-5 flex flex-col sm:flex-row sm:justify-center gap-2 sm:gap-6 text-sm text-left sm:text-center">
            {benefits.map((benefit) => (
              <li key={benefit} className="flex items-center gap-2 justify-start sm:justify-center">
                <span className="shrink-0" style={{ color: BRAND_GOLD }}><CheckCircleIcon className="w-5 h-5" /></span>
                {benefit}
              </li>
            ))}
          </ul>
        )}
      </div>

      <form onSubmit={handleSubmit} className="p-5 sm:p-8 grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
        <Field id={`${id}-name`} label="Name" icon={UserIcon} autoComplete="name" maxLength={100} {...bind('name')} />
        <Field id={`${id}-email`} label="Email" icon={MailIcon} type="email" autoComplete="email" {...bind('email')} />
        <PhoneField id={id} countryCode={fields.countryCode} phone={fields.phone}
          onCountryChange={(event) => setFields((current) => ({ ...current, countryCode: event.target.value, phone: cleanMobileInput(current.phone, event.target.value) }))}
          onPhoneChange={(event) => setFields((current) => ({ ...current, phone: cleanMobileInput(event.target.value, current.countryCode) }))} />
        <Field id={`${id}-designation`} label="Designation" icon={BriefcaseIcon} autoComplete="organization-title"
          maxLength={200} {...bind('designation')} />
        <Field id={`${id}-company`} label="Company" icon={BuildingIcon} wide autoComplete="organization"
          maxLength={200} {...bind('company')} />

        {/* Honeypot: off-screen and ignored by assistive tech. Its name and label avoid words like "website"
            that browsers and password managers autofill; it is still sent to the API as `website`. */}
        <div aria-hidden="true" style={{ position: 'absolute', left: '-10000px' }}>
          <label>
            Leave this field empty
            <input type="text" name="hp_field_do_not_fill" tabIndex={-1} autoComplete="off" {...bind('website')} />
          </label>
        </div>

        {state.status === 'error' && (
          <p role="alert" className="sm:col-span-2 rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-red-700 text-sm">
            {state.message}
          </p>
        )}

        <div className="sm:col-span-2 space-y-3">
          <button type="submit" disabled={sending}
            className="w-full inline-flex items-center justify-center gap-2 text-white px-6 py-3.5 rounded-lg font-semibold shadow-md hover:shadow-lg transition-all duration-300 disabled:opacity-60 disabled:cursor-not-allowed"
            style={{ backgroundColor: BRAND_GREEN }}>
            {sending && <SpinnerIcon className="w-5 h-5" />}
            {sending ? 'Please wait…' : 'Submit & Download PDF'}
          </button>
          <p className="text-center text-xs text-gray-500">We respect your privacy. No spam.</p>
        </div>
      </form>
    </div>
  );
}
