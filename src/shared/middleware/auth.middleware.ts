import type { MiddlewareHandler } from 'hono';
import { createMiddleware } from 'hono/factory';
import { Messages } from '@/shared/constants/messages.ts';
import { UnauthorizedError } from '@/shared/errors/http-errors.ts';
import { tokenService as defaultTokenService } from '@/shared/auth/token.service.ts';
import type { AuthenticatedPrincipal, TokenVerifier } from '@/shared/auth/auth.types.ts';
import type { AppEnv } from '@/shared/types/hono.ts';

const BEARER_PREFIX = 'Bearer ';

/**
 * A *factory*, not a middleware — that is the whole point.
 *
 * Auth is attached per route or per router (`router.use(requireAuth())`),
 * never forced globally, so the boilerplate is runnable without minting a
 * token and so individual endpoints can opt in. The verifier is injected,
 * which is what makes the middleware unit-testable without real signing keys.
 */
export function requireAuth(
  verifier: TokenVerifier = defaultTokenService,
): MiddlewareHandler<AppEnv> {
  return createMiddleware<AppEnv>(async (c, next) => {
    const header = c.req.header('Authorization');

    if (header === undefined || header.trim().length === 0) {
      throw new UnauthorizedError(Messages.MISSING_AUTH_HEADER);
    }

    if (!header.startsWith(BEARER_PREFIX)) {
      throw new UnauthorizedError(Messages.MALFORMED_AUTH_HEADER);
    }

    const token = header.slice(BEARER_PREFIX.length).trim();
    if (token.length === 0) {
      throw new UnauthorizedError(Messages.MALFORMED_AUTH_HEADER);
    }

    // Throws UnauthorizedError on bad signature or expiry; the centralised
    // error handler turns it into the standard failure envelope.
    const claims = await verifier.verify(token);

    const principal: AuthenticatedPrincipal = {
      userId: claims.sub,
      roles: claims.roles ?? [],
      ...(claims.email !== undefined ? { email: claims.email } : {}),
    };

    c.set('auth', principal);
    await next();
  });
}
