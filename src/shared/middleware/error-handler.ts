import type { Context, ErrorHandler, NotFoundHandler } from 'hono';
import { HTTPException } from 'hono/http-exception';
import type { ContentfulStatusCode } from 'hono/utils/http-status';
import { HttpStatus } from '@/shared/constants/http-status.ts';
import { Messages } from '@/shared/constants/messages.ts';
import { isAppError, type ErrorDetail } from '@/shared/errors/app-error.ts';
import { logger as rootLogger } from '@/shared/logger/logger.ts';
import type { ErrorResponse } from '@/shared/types/api.ts';
import type { AppEnv } from '@/shared/types/hono.ts';

/**
 * The single place in the application that produces a failure response.
 *
 * Everything else throws; this decides the status, the message, and what the
 * client is allowed to see. Unrecognised throwables are logged in full and
 * reported as a generic 500 so internal details never reach the wire.
 */

function failure(
  c: Context,
  status: ContentfulStatusCode,
  message: string,
  errors: readonly ErrorDetail[] = [],
): Response {
  const body: ErrorResponse = { success: false, message, errors };
  return c.json(body, status);
}

/** Falls back to the root logger when the failure happened before requestId ran. */
function contextLogger(c: Context<AppEnv>): ReturnType<typeof rootLogger.child> {
  return c.get('logger') ?? rootLogger;
}

export const errorHandler: ErrorHandler<AppEnv> = (err, c) => {
  const log = contextLogger(c);

  // 1. Deliberate application errors — the expected path.
  if (isAppError(err)) {
    if (err.isOperational) {
      log.warn('Request failed', {
        code: err.code,
        status: err.statusCode,
        message: err.message,
        details: err.details,
      });
    } else {
      log.error('Application error', { code: err.code, error: err, cause: err.cause });
    }

    return failure(c, err.statusCode as ContentfulStatusCode, err.message, err.details);
  }

  // 2. Errors raised by Hono itself (malformed JSON body, aborted request…).
  if (err instanceof HTTPException) {
    log.warn('HTTP exception', { status: err.status, message: err.message });
    return failure(c, err.status, err.message);
  }

  // 3. Anything else is a bug. Log everything, disclose nothing.
  log.error('Unhandled error', { error: err, path: c.req.path, method: c.req.method });
  return failure(c, HttpStatus.INTERNAL_SERVER_ERROR, Messages.INTERNAL_ERROR);
};

export const notFoundHandler: NotFoundHandler<AppEnv> = (c) => {
  return failure(c, HttpStatus.NOT_FOUND, Messages.ROUTE_NOT_FOUND);
};
