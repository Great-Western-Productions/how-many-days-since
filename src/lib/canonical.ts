import { stripGamePrefix } from './host';

/**
 * The one canonical URL for a page.
 *
 * Most pages here are server-rendered, so `Astro.url.pathname` carries whatever
 * form the visitor asked for. Both `/mo-carmen` and `/mo-carmen/` return 200, so
 * deriving the canonical straight from the request makes each variant declare
 * itself canonical and consolidates nothing.
 *
 * Astro builds directory-style URLs and the sitemap publishes the trailing-slash
 * form, so that is the form every page points at, whichever way it was reached.
 */
export const SITE_URL = 'https://howmanydayssincemichiganhasbeatenohiostate.com';

/** The trailing-slash path for a request path. The root stays `/`. */
export function canonicalPath(pathname: string): string {
  // `/thegame/x/` on therivalrylab.com is the same page as `/x/` on the long
  // domain, and the long domain holds the canonical until the flip.
  const trimmed = stripGamePrefix(pathname).replace(/\/+$/, '');
  return trimmed === '' ? '/' : `${trimmed}/`;
}

/** The absolute canonical URL, matching the sitemap entry for the same page. */
export function canonicalUrl(pathname: string): string {
  return new URL(canonicalPath(pathname), SITE_URL).toString();
}
