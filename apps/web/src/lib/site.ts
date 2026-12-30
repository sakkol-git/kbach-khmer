/**
 * The website's public address, without a slash at the end, for the files
 * search engines read. Vercel sets the variable during a build, and Next.js
 * uses the same one for social images.
 */
const host = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();

export const SITE_URL = host ? `https://${host}` : "http://localhost:3000";
