import type { Logger } from '@/shared/logger/logger.ts';
import type { AuthenticatedPrincipal } from '@/shared/auth/auth.types.ts';

/**
 * The typed context variable map for the whole application.
 *
 * Declaring it once means `c.get('auth')` and `c.get('requestId')` are fully
 * typed everywhere, with no casts and no `any` at the framework boundary.
 * Validated payloads live under their own keys, written by the validation
 * middleware and read by controllers.
 */
export interface AppVariables {
  requestId: string;
  logger: Logger;
  /** Present only on routes guarded by `requireAuth`. */
  auth: AuthenticatedPrincipal;
  validatedJson: unknown;
  validatedParam: unknown;
  validatedQuery: unknown;
}

export interface AppEnv {
  Variables: AppVariables;
}
