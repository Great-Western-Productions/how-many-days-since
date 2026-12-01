import type { MiddlewareHandler } from 'astro';
import { gameBaseFor, resolveGameRequest } from './lib/host';

/**
 * Picks the layout for the request's host, then sends a page request to the
 * one URL the canonical and the sitemap name.
 *
 * `locals.gameBase` is `/thegame` on therivalrylab.com and empty on the long
 * domain; pages prefix their internal links with it.
 */
export const onRequest: MiddlewareHandler = (context, next) => {
  const host = context.request.headers.get('x-forwarded-host') ?? context.request.headers.get('host') ?? context.url.host;
  context.locals.gameBase = gameBaseFor(host);
  const plan = resolveGameRequest(host, context.url.pathname);
  if (plan.redirectTo !== null) {
    return context.redirect(`${plan.redirectTo}${context.url.search}`, 301);
  }
  if (plan.rewriteTo !== null) return next(`${plan.rewriteTo}${context.url.search}`);
  return next();
};
