import React from 'react';
import LeadDownloadForm from '../components/LeadDownloadForm';
import { GUIDE_BENEFITS, GUIDE_DESCRIPTION, GUIDE_PDF_URL, GUIDE_TITLE } from '../leadGuide';

/** Standalone page for the QR code: just the download form inside the site header and footer. */
export default function FamilyFilePage() {
  return (
    <div className="px-4 sm:px-6 pb-12 sm:pb-16">
      <LeadDownloadForm pdfUrl={GUIDE_PDF_URL} title={GUIDE_TITLE} description={GUIDE_DESCRIPTION}
        benefits={GUIDE_BENEFITS} TitleTag="h1" source="family-file-page" />
    </div>
  );
}
