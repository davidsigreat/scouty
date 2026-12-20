/** Public contact shown on /privacy. Set CONTACT_EMAIL in .env.local and on Vercel; null when unset. */
export const CONTACT_EMAIL = process.env.CONTACT_EMAIL || null;

// With several addresses Vercel reports the shortest, which is the one from before the rename. It still works.
const host = process.env.VERCEL_PROJECT_PRODUCTION_URL?.replace("scouty-omega.", "alliance-scope.");

/** The deployed site's address. Vercel sets this variable; it's null in local development. */
export const SITE_URL = host ? `https://${host}` : null;
