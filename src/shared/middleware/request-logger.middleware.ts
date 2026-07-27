import { createMiddleware } from 'hono/factory';
import type { AppEnv } from '@/shared/types/hono.ts';

/**
 * One structured line per completed request. Runs after `requestId`, so the
 * child logger on the context already carries the correlation id.
 *
 * The timing is recorded in a `finally` block: a request that throws still
 * gets logged, and the error middleware supplies the status code.
 */
export const requestLogger = createMiddleware<AppEnv>(async (c, next) => {
  const start = performance.now();
  const log = c.get('logger');

  log.debug('Request received', {
    method: c.req.method,
    path: c.req.path,
  });

  try {
    await next();
  } finally {
    const durationMs = Math.round((performance.now() - start) * 100) / 100;
    const status = c.res.status;

    log[status >= 500 ? 'error' : status >= 400 ? 'warn' : 'info']('Request completed', {
      method: c.req.method,
      path: c.req.path,
      status,
      durationMs,
    });
  }
});
