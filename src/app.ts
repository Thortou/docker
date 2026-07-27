import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { secureHeaders } from 'hono/secure-headers';
import { env } from '@/config/index.ts';
import { Messages } from '@/shared/constants/messages.ts';
import { errorHandler, notFoundHandler } from '@/shared/middleware/error-handler.ts';
import { requestId } from '@/shared/middleware/request-id.middleware.ts';
import { requestLogger } from '@/shared/middleware/request-logger.middleware.ts';
import type { AppEnv } from '@/shared/types/hono.ts';
import { ok } from '@/shared/utils/response.ts';
import { createTasksModule } from '@/modules/tasks/tasks.module.ts';

export const API_PREFIX = '/api/v1';

/**
 * Builds the HTTP application.
 *
 * Adding a feature is one line in the mount block below — modules are
 * self-contained routers and never edit each other.
 */
export function createApp(): Hono<AppEnv> {
  const app = new Hono<AppEnv>();

  // --- Cross-cutting middleware, outermost first ------------------------
  app.use('*', requestId);
  app.use('*', requestLogger);
  app.use('*', secureHeaders());
  app.use('*', cors());

  // --- Liveness ---------------------------------------------------------
  // Unauthenticated by design: an orchestrator's health probe carries no token.
  app.get('/health', (c) =>
    ok(
      c,
      {
        status: 'ok',
        uptime: Math.round(process.uptime()),
        environment: env.NODE_ENV,
        timestamp: new Date().toISOString(),
      },
      Messages.HEALTHY,
    ),
  );

  // --- Feature modules --------------------------------------------------
  app.route(`${API_PREFIX}/tasks`, createTasksModule());

  // --- Failure paths ----------------------------------------------------
  // Registered last; these are the only producers of the failure envelope.
  app.notFound(notFoundHandler);
  app.onError(errorHandler);

  return app;
}

export const app = createApp();
