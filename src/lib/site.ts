import { NEW_ORIGIN, OLD_ORIGINS } from "./moved";

/** Public contact shown on /privacy. Set CONTACT_EMAIL in .env.local and on Vercel; null when unset. */
export const CONTACT_EMAIL = process.env.CONTACT_EMAIL || null;

// Vercel reports one of the project's addresses. If that's one from before a move, use the current one instead.
const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;
const reported = host ? `https://${host}` : null;

/** The deployed site's address. Vercel sets this variable; it's null in local development. */
export const SITE_URL = reported && OLD_ORIGINS.includes(reported) ? NEW_ORIGIN : reported;
