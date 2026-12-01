import { redirectTargetFor } from './trailing-slash';

/**
 * Which host a request came in on, and how The Game is laid out there.
 *
 * One build serves two hostnames. On the long domain The Game is the root of
 * the site. On therivalrylab.com the root belongs to the platform and The Game
 * lives under `/thegame/`. A request for `/thegame/x/` on the platform host is
 * rewritten to the shared route `/x/`, so both layouts run the same pages.
 */
export const PLATFORM_HOST = 'therivalrylab.com';
export const GAME_PREFIX = '/thegame';

/** True for therivalrylab.com and www.therivalrylab.com, ignoring case and port. */
export function isPlatformHost(host: string | null | undefined): boolean {
  if (!host) return false;
  const name = host.toLowerCase().replace(/:\d+$/, '');
  return name === PLATFORM_HOST || name === `www.${PLATFORM_HOST}`;
}

/** The prefix for page links: `/thegame` on the platform host, empty elsewhere. */
export function gameBaseFor(host: string | null | undefined): string {
  return isPlatformHost(host) ? GAME_PREFIX : '';
}

/** A page link for the layout in use. `path` is the shared route, such as `/record/2024/`. */
export function gameHref(base: string, path: string): string {
  return `${base}${path}`;
}

/** The shared route for a `/thegame/...` path. Other paths come back unchanged. */
export function stripGamePrefix(pathname: string): string {
  if (pathname === GAME_PREFIX) return '/';
  if (!pathname.startsWith(`${GAME_PREFIX}/`)) return pathname;
  return pathname.slice(GAME_PREFIX.length);
}

export interface GameRequestPlan {
  /** The shared route to serve in place of the requested path, or null. */
  rewriteTo: string | null;
  /** A permanent redirect target, or null. */
  redirectTo: string | null;
}

/** What to do with a request: serve it as asked, redirect it, or rewrite it. */
export function resolveGameRequest(host: string | null | undefined, pathname: string): GameRequestPlan {
  if (!isPlatformHost(host)) {
    return { rewriteTo: null, redirectTo: redirectTargetFor(pathname) };
  }
  if (pathname !== GAME_PREFIX && !pathname.startsWith(`${GAME_PREFIX}/`)) {
    return { rewriteTo: null, redirectTo: null };
  }
  if (pathname === GAME_PREFIX) return { rewriteTo: null, redirectTo: `${GAME_PREFIX}/` };
  const shared = stripGamePrefix(pathname);
  const slashed = redirectTargetFor(shared);
  if (slashed !== null) {
    return { rewriteTo: null, redirectTo: `${GAME_PREFIX}${slashed}` };
  }
  return { rewriteTo: shared, redirectTo: null };
}
