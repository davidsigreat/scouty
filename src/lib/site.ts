/** Public contact shown on /privacy. Set CONTACT_EMAIL in .env.local and on Vercel; null when unset. */
export const CONTACT_EMAIL = process.env.CONTACT_EMAIL || null;

/** The deployed site's address. Vercel sets this variable; it's null in local development. */
export const SITE_URL = process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : null;
