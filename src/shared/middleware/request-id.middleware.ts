import { createMiddleware } from 'hono/factory';
import { logger } from '@/shared/logger/logger.ts';
import type { AppEnv } from '@/shared/types/hono.ts';

const REQUEST_ID_HEADER = 'x-request-id';

/**
 * Assigns every request a correlation id, reusing one supplied by an upstream
 * proxy or gateway when present so a trace survives across service hops.
 * The id is echoed on the response and bound to a child logger.
 */
export const requestId = createMiddleware<AppEnv>(async (c, next) => {
  const inbound = c.req.header(REQUEST_ID_HEADER);
  const id = inbound && inbound.trim().length > 0 ? inbound.trim() : crypto.randomUUID();

  c.set('requestId', id);
  c.set('logger', logger.child({ requestId: id }));
  c.header(REQUEST_ID_HEADER, id);

  await next();
});
