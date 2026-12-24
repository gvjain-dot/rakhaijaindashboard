import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import LeadDownloadForm from './LeadDownloadForm';
import { GUIDE_BENEFITS, GUIDE_PAGE_PATH, GUIDE_DESCRIPTION, GUIDE_PDF_URL, GUIDE_TITLE } from '../leadGuide';

const SHOW_DELAY_MS = 5000;
const SUBMITTED_HIDE_MS = 30 * 24 * 60 * 60 * 1000; // after a submit, stay away for 30 days
const CLOSED_KEY = 'kg-lead-popup-closed'; // sessionStorage: closed during this visit
const SUBMITTED_KEY = 'kg-lead-popup-submitted'; // localStorage: time of the last submit

// Storage can throw (private mode, blocked cookies); the popup then simply behaves as "not seen".
function readStorage(storage, key) {
  try { return storage.getItem(key); } catch (error) { return null; }
}
function writeStorage(storage, key, value) {
  try { storage.setItem(key, value); } catch (error) { /* ignore: nothing to remember */ }
}

function alreadyHandled() {
  if (readStorage(window.sessionStorage, CLOSED_KEY)) return true;
  const submittedAt = Number(readStorage(window.localStorage, SUBMITTED_KEY));
  return Boolean(submittedAt) && Date.now() - submittedAt < SUBMITTED_HIDE_MS;
}

/**
 * Lead-capture popup mounted once at the app root, so it appears on every public page a few seconds
 * after load. Closing it (X or Escape) hides it for the rest of the visit; submitting hides it for 30 days.
 */
export default function LeadPopup() {
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const dialogRef = useRef(null);
  const isAdmin = pathname.startsWith('/admin');
  const hidden = isAdmin || pathname.replace(/\/+$/, '').toLowerCase() === GUIDE_PAGE_PATH;

  useEffect(() => {
    if (hidden || alreadyHandled()) return undefined;
    const timer = setTimeout(() => setOpen(true), SHOW_DELAY_MS);
    return () => clearTimeout(timer);
  }, [hidden]);

  const close = useCallback(() => {
    writeStorage(window.sessionStorage, CLOSED_KEY, '1');
    setOpen(false);
  }, []);

  const handleSubmitted = useCallback(() => {
    writeStorage(window.localStorage, SUBMITTED_KEY, String(Date.now()));
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (event) => { if (event.key === 'Escape') close(); };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', onKeyDown);
    dialogRef.current?.focus();
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open, close]);

  if (!open || hidden) return null;

  return (
    <div data-testid="lead-popup-backdrop" className="fixed inset-0 z-[80] flex items-center justify-center bg-[#0F2818]/60 p-3 sm:p-6">
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-label={GUIDE_TITLE} tabIndex={-1}
        className="relative w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-2xl focus:outline-none animate-fade-in-up">
        <button type="button" onClick={close} aria-label="Close"
          className="absolute right-3 top-3 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-[#1E5631] text-2xl leading-none text-white ring-2 ring-white/70 hover:bg-[#164426] focus:outline-none focus:ring-[#C4A747]">
          <span aria-hidden="true">&times;</span>
        </button>
        <LeadDownloadForm pdfUrl={GUIDE_PDF_URL} title={GUIDE_TITLE} description={GUIDE_DESCRIPTION}
          benefits={GUIDE_BENEFITS} onSuccess={handleSubmitted} />
      </div>
    </div>
  );
}
