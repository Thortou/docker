import type { HttpStatusCode } from '@/shared/constants/http-status.ts';

/**
 * A single field-level problem, e.g. `{ field: 'title', message: 'Required' }`.
 * These populate the `errors` array of the failure envelope.
 */
export interface ErrorDetail {
  readonly field: string;
  readonly message: string;
}

/**
 * Base class for every error the application raises deliberately.
 *
 * Carrying `statusCode` here couples the domain to HTTP, which is a known and
 * accepted trade-off (see design.md): it keeps the error middleware to a single
 * mapping and means adding an error type does not require editing a translation
 * table elsewhere. Concrete domain errors extend the semantic subclasses in
 * `http-errors.ts`, so they choose a *category*, not a raw number.
 */
export abstract class AppError extends Error {
  public abstract readonly statusCode: HttpStatusCode;
  public abstract readonly code: string;

  /** Distinguishes deliberate errors from genuine crashes in the handler. */
  public readonly isOperational: boolean = true;

  public readonly details: readonly ErrorDetail[];

  constructor(message: string, details: readonly ErrorDetail[] = []) {
    super(message);
    this.name = new.target.name;
    this.details = details;
    Error.captureStackTrace?.(this, new.target);
  }
}

/** Type guard used by the error middleware. */
export function isAppError(error: unknown): error is AppError {
  return error instanceof AppError;
}
