import { HttpStatus, type HttpStatusCode } from '@/shared/constants/http-status.ts';
import { Messages } from '@/shared/constants/messages.ts';
import { AppError, type ErrorDetail } from './app-error.ts';

/** 400 — the request itself is malformed. */
export class BadRequestError extends AppError {
  public readonly statusCode: HttpStatusCode = HttpStatus.BAD_REQUEST;
  public readonly code: string = 'BAD_REQUEST';
}

/** 401 — no credentials, or credentials that do not verify. */
export class UnauthorizedError extends AppError {
  public readonly statusCode: HttpStatusCode = HttpStatus.UNAUTHORIZED;
  public readonly code: string = 'UNAUTHORIZED';

  constructor(message: string = Messages.UNAUTHORIZED, details: readonly ErrorDetail[] = []) {
    super(message, details);
  }
}

/** 403 — authenticated, but not allowed. */
export class ForbiddenError extends AppError {
  public readonly statusCode: HttpStatusCode = HttpStatus.FORBIDDEN;
  public readonly code: string = 'FORBIDDEN';

  constructor(message: string = Messages.FORBIDDEN, details: readonly ErrorDetail[] = []) {
    super(message, details);
  }
}

/** 404 — the addressed resource does not exist. */
export class NotFoundError extends AppError {
  public readonly statusCode: HttpStatusCode = HttpStatus.NOT_FOUND;
  public readonly code: string = 'NOT_FOUND';

  constructor(message: string = Messages.NOT_FOUND, details: readonly ErrorDetail[] = []) {
    super(message, details);
  }
}

/** 409 — the request fights the current state of the resource. */
export class ConflictError extends AppError {
  public readonly statusCode: HttpStatusCode = HttpStatus.CONFLICT;
  public readonly code: string = 'CONFLICT';

  constructor(message: string = Messages.CONFLICT, details: readonly ErrorDetail[] = []) {
    super(message, details);
  }
}

/**
 * 422 — the request is well-formed but semantically invalid.
 * This is what Zod failures and domain invariant violations become.
 */
export class ValidationError extends AppError {
  public readonly statusCode: HttpStatusCode = HttpStatus.UNPROCESSABLE_ENTITY;
  public readonly code: string = 'VALIDATION_ERROR';

  constructor(message: string = Messages.VALIDATION_FAILED, details: readonly ErrorDetail[] = []) {
    super(message, details);
  }
}

/**
 * 500 — something we did not anticipate. `isOperational` is false so the
 * handler knows to log this at error level with the full cause.
 */
export class InternalError extends AppError {
  public readonly statusCode: HttpStatusCode = HttpStatus.INTERNAL_SERVER_ERROR;
  public readonly code: string = 'INTERNAL_ERROR';
  public override readonly isOperational = false;

  /** The original throwable, kept for logging and never serialised. */
  public override readonly cause?: unknown;

  constructor(message: string = Messages.INTERNAL_ERROR, cause?: unknown) {
    super(message);
    if (cause !== undefined) {
      this.cause = cause;
    }
  }
}
