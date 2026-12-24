const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const WORDS_PER_MINUTE = 200;

const LIMITS = {
  slug: 100,
  title: 200,
  excerpt: 500,
  category: 50,
  url: 1000,
  seoTitle: 120,
  seoDescription: 300,
  content: 200000,
  altText: 200,
  focusKeyword: 100,
  authorName: 80,
  authorBio: 500,
};
const MAX_TAGS = 10;
const MAX_TAG_LENGTH = 30;
const MIN_PUBLISH_YEAR = 2000;
const MAX_PUBLISH_YEAR = 2100;
const MAX_EMAIL_LENGTH = 254;
// Local part: dot-separated runs of allowed characters (no leading, trailing or doubled dots).
// Domain: dot-separated labels that start and end with a letter or digit, ending in a letters-only TLD of 2+.
const EMAIL_PATTERN =
  /^[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+)*@(?:[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?\.)+[A-Za-z]{2,}$/;

/** Only https URLs without embedded credentials are accepted. */
function isHttpUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password;
  } catch (error) {
    return false;
  }
}

function readingMinutes(content) {
  // Table pipes and alignment rows (| :--- |) are not words.
  const words = String(content || '').split(/\s+/).filter((word) => word && !/^[|:-]+$/.test(word)).length;
  return Math.max(1, Math.round(words / WORDS_PER_MINUTE));
}

function slugify(text) {
  return String(text || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, LIMITS.slug);
}

function optionalString(input, field, max, errors) {
  const value = input[field];
  if (value === undefined || value === null || value === '') return null;
  if (typeof value !== 'string' || value.length > max) {
    errors.push(`${field} must be text up to ${max} characters`);
    return null;
  }
  return value.trim();
}

// Same-site paths only: no `//host`, backslashes, percent-escapes or control characters.
function isSitePath(value) {
  return /^\/(?!\/)[A-Za-z0-9\-._~/?=&#]*$/.test(value);
}

function optionalUrl(input, field, errors, allowSitePath = false) {
  const value = optionalString(input, field, LIMITS.url, errors);
  if (!value) return value;
  if (isHttpUrl(value) || (allowSitePath && isSitePath(value))) return value;
  errors.push(allowSitePath ? `${field} must be an https URL or a path starting with /` : `${field} must be a valid https URL`);
  return null;
}

/** Tags are stored lowercase with single spaces, de-duplicated, so filtering by tag is exact. */
function normalizeTags(input, errors) {
  const raw = input.tags;
  if (raw === undefined || raw === null) return [];
  if (!Array.isArray(raw) || raw.some((tag) => typeof tag !== 'string')) {
    errors.push('tags must be a list of text values');
    return [];
  }
  const tags = [...new Set(raw.map((tag) => tag.trim().replace(/\s+/g, ' ').toLowerCase()).filter(Boolean))];
  if (tags.length > MAX_TAGS) {
    errors.push(`use at most ${MAX_TAGS} tags`);
    return [];
  }
  if (tags.some((tag) => tag.length > MAX_TAG_LENGTH)) {
    errors.push(`each tag may be up to ${MAX_TAG_LENGTH} characters`);
    return [];
  }
  return tags;
}

/** Returns an ISO timestamp for a valid date string, null when absent, and records an error otherwise. */
function optionalDate(input, field, errors) {
  const value = input[field];
  if (value === undefined || value === null || value === '') return null;
  const date = typeof value === 'string' ? new Date(value) : null;
  const year = date ? date.getUTCFullYear() : NaN;
  if (!date || Number.isNaN(date.getTime()) || year < MIN_PUBLISH_YEAR || year > MAX_PUBLISH_YEAR) {
    errors.push(`${field} must be a valid date`);
    return null;
  }
  return date.toISOString();
}

/** Returns the trimmed, lowercased address, or null when it is not a plausible email. */
function validateEmail(value) {
  if (typeof value !== 'string') return null;
  const email = value.trim().toLowerCase();
  return email.length <= MAX_EMAIL_LENGTH && EMAIL_PATTERN.test(email) ? email : null;
}

const MAX_NAME_LENGTH = 100;
const MAX_PHONE_LENGTH = 20; // what the visitor may type, before cleaning
const MAX_TEXT_LENGTH = 200; // designation and company
const INDIAN_MOBILE_PATTERN = /^[6-9]\d{9}$/;
const INDIAN_PHONE_MESSAGE = 'Please enter a valid 10-digit Indian mobile number.';

/** The 10 digits of an Indian mobile number (spaces, dashes, +91, 91 or 0 prefix allowed), or null. */
function normalizeIndianMobile(raw) {
  if (typeof raw !== 'string' || raw.length > MAX_PHONE_LENGTH) return null;
  const compact = raw.replace(/[\s()-]/g, '');
  const digits = compact.replace(/^(?:\+91|91|0)(?=\d{10}$)/, '');
  return INDIAN_MOBILE_PATTERN.test(digits) ? digits : null;
}

const LEAD_SOURCES = ['popup', 'family-file-page'];
const DEFAULT_LEAD_SOURCE = 'popup';
const UTM_PATTERN = /^[A-Za-z0-9_.-]{1,50}$/;

/** Where the form was filled: only known places are kept, so a visitor cannot store arbitrary text. */
const leadSource = (raw) => (LEAD_SOURCES.includes(raw) ? raw : DEFAULT_LEAD_SOURCE);

/** The utm_source from the page address, or '' when absent or not a plain short token. */
function leadUtm(raw) {
  const text = typeof raw === 'string' ? raw.trim() : '';
  return UTM_PATTERN.test(text) ? text : '';
}

/** Checks a country code and number together. Returns { countryCode, digits } or { error }. */
function checkPhone(rawCode, rawPhone) {
  const countryCode = typeof rawCode === 'string' ? rawCode.trim() : '';
  if (!COUNTRY_CODE_PATTERN.test(countryCode)) return { error: 'Please choose a country code.' };
  if (countryCode === INDIA_COUNTRY_CODE) {
    const digits = normalizeIndianMobile(rawPhone);
    return digits ? { countryCode, digits } : { error: INDIAN_PHONE_MESSAGE };
  }
  const digits = internationalDigits(rawPhone);
  return digits ? { countryCode, digits } : { error: 'Please enter a valid phone number.' };
}

/**
 * Validates a public lead-form payload (all five fields are required). Returns { value } or { error }.
 */
function validateLead(input) {
  if (!input || typeof input !== 'object') return { error: 'Please fill in the form.' };

  const name = typeof input.name === 'string' ? input.name.trim() : '';
  if (!name || name.length > MAX_NAME_LENGTH) return { error: 'Please enter your name.' };

  const email = validateEmail(input.email);
  if (!email) return { error: 'Please enter a valid email address.' };

  const countryCode = input.countryCode === undefined ? INDIA_COUNTRY_CODE : input.countryCode;
  const phoneResult = checkPhone(countryCode, input.phone);
  if (phoneResult.error) return phoneResult;
  // Indian numbers are kept as the bare 10 digits (as before); other countries keep their code.
  const phone = phoneResult.countryCode === INDIA_COUNTRY_CODE ? phoneResult.digits : `${phoneResult.countryCode} ${phoneResult.digits}`;

  const designation = typeof input.designation === 'string' ? input.designation.trim() : '';
  if (!designation || designation.length > MAX_TEXT_LENGTH) return { error: 'Please enter your designation.' };

  const company = typeof input.company === 'string' ? input.company.trim() : '';
  if (!company || company.length > MAX_TEXT_LENGTH) return { error: 'Please enter your company.' };

  return { value: { name, email, phone, designation, company, source: leadSource(input.source), utmSource: leadUtm(input.utmSource) } };
}

const MIN_NAME_LENGTH = 2;
const COUNTRY_CODE_PATTERN = /^\+\d{1,4}$/;
const INDIA_COUNTRY_CODE = '+91';
const MIN_PHONE_DIGITS = 6;
const MAX_PHONE_DIGITS = 14;

/** Digits of a non-Indian number (spaces, dashes, brackets allowed), or null when the length is implausible. */
function internationalDigits(raw) {
  const digits = typeof raw === 'string' ? raw.replace(/[\s()-]/g, '') : '';
  return /^\d+$/.test(digits) && digits.length >= MIN_PHONE_DIGITS && digits.length <= MAX_PHONE_DIGITS ? digits : null;
}
const MAX_ATTRIBUTION_KEYS = 10;
const MAX_ATTRIBUTION_KEY_LENGTH = 50;
const MAX_ATTRIBUTION_VALUE_LENGTH = 200;
const MAX_CAMPAIGN_LENGTH = 100;

/** Keeps only short string values from the marketing attribution object so nothing odd reaches the database. */
function cleanAttribution(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const entries = Object.entries(raw)
    .filter(([key, value]) => key.length <= MAX_ATTRIBUTION_KEY_LENGTH && typeof value === 'string')
    .slice(0, MAX_ATTRIBUTION_KEYS)
    .map(([key, value]) => [key, value.slice(0, MAX_ATTRIBUTION_VALUE_LENGTH)]);
  return Object.fromEntries(entries);
}

function shortText(value, fallback) {
  return typeof value === 'string' && value.trim() ? value.trim().slice(0, MAX_CAMPAIGN_LENGTH) : fallback;
}

/**
 * Validates a Money Challenge "Wealth Blueprint" registration. Mirrors the checks in the form
 * (name, email, digits-only phone with country code, privacy notice read). Returns { value } or { error }.
 */
function validateBlueprint(input) {
  if (!input || typeof input !== 'object') return { error: 'Please fill in the form.' };

  const fullName = typeof input.fullName === 'string' ? input.fullName.trim().replace(/\s+/g, ' ') : '';
  if (fullName.length < MIN_NAME_LENGTH || fullName.length > MAX_NAME_LENGTH || /[<>{}]/.test(fullName)) {
    return { error: 'Please enter your full name.' };
  }

  const email = validateEmail(input.email);
  if (!email) return { error: 'Please enter a valid email address.' };

  const phoneResult = checkPhone(input.countryCode, input.phone);
  if (phoneResult.error) return phoneResult;
  const { countryCode, digits: phone } = phoneResult;

  if (input.privacyAcknowledged !== true) return { error: 'Please confirm you have read the privacy notice.' };

  return {
    value: {
      fullName,
      email,
      countryCode,
      phone,
      marketingConsent: input.marketingConsent === true,
      luckyDraw: input.luckyDrawEntry === true,
      campaignId: shortText(input.campaignId, 'great-money-challenge'),
      leadSource: shortText(input.leadSource, 'Great Money Challenge'),
      attribution: cleanAttribution(input.attribution),
    },
  };
}

/**
 * Validates an admin post payload. Returns { value } on success or { errors } on failure.
 * Never trusts the client: every field is re-checked here.
 */
function validatePost(input) {
  const errors = [];
  if (!input || typeof input !== 'object') {
    return { errors: ['Request body must be a JSON object'] };
  }

  const title = typeof input.title === 'string' ? input.title.trim() : '';
  if (!title || title.length > LIMITS.title) {
    errors.push(`title is required (max ${LIMITS.title} characters)`);
  }

  const excerpt = typeof input.excerpt === 'string' ? input.excerpt.trim() : '';
  if (!excerpt || excerpt.length > LIMITS.excerpt) {
    errors.push(`excerpt is required (max ${LIMITS.excerpt} characters)`);
  }

  const slug = typeof input.slug === 'string' && input.slug.trim() ? input.slug.trim() : slugify(title);
  if (!slug || slug.length > LIMITS.slug || !SLUG_PATTERN.test(slug)) {
    errors.push('slug may only contain lowercase letters, numbers and hyphens');
  }

  const content = typeof input.content === 'string' ? input.content : '';
  if (content.length > LIMITS.content) {
    errors.push(`content is too long (max ${LIMITS.content} characters)`);
  }

  const externalUrl = optionalUrl(input, 'external_url', errors, true);
  if (!content.trim() && !externalUrl) {
    errors.push('content is required unless an external_url is provided');
  }

  const value = {
    slug,
    title,
    excerpt,
    content,
    feature_image: optionalUrl(input, 'feature_image', errors),
    external_url: externalUrl,
    category: optionalString(input, 'category', LIMITS.category, errors),
    seo_title: optionalString(input, 'seo_title', LIMITS.seoTitle, errors),
    seo_description: optionalString(input, 'seo_description', LIMITS.seoDescription, errors),
    feature_image_alt: optionalString(input, 'feature_image_alt', LIMITS.altText, errors),
    social_image: optionalUrl(input, 'social_image', errors),
    canonical_url: optionalUrl(input, 'canonical_url', errors),
    noindex: input.noindex === true,
    focus_keyword: optionalString(input, 'focus_keyword', LIMITS.focusKeyword, errors),
    tags: normalizeTags(input, errors),
    featured: input.featured === true,
    author_name: optionalString(input, 'author_name', LIMITS.authorName, errors),
    author_bio: optionalString(input, 'author_bio', LIMITS.authorBio, errors),
    published: input.published === true,
    published_at: optionalDate(input, 'published_at', errors),
    reading_minutes: readingMinutes(content),
  };

  return errors.length > 0 ? { errors } : { value };
}

function parsePositiveInt(raw, fallback, max) {
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed < 1) return fallback;
  return Math.min(parsed, max);
}

/** Escapes LIKE wildcards so user search text is matched literally. */
function escapeLike(text) {
  return String(text).replace(/[\\%_]/g, (char) => `\\${char}`);
}

module.exports = {
  SLUG_PATTERN,
  validatePost,
  validateEmail,
  validateLead,
  normalizeIndianMobile,
  validateBlueprint,
  parsePositiveInt,
  escapeLike,
  readingMinutes,
  slugify,
};
