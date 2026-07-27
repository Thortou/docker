import { SignJWT, jwtVerify, errors as joseErrors } from 'jose';
import { env } from '@/config/index.ts';
import { Messages } from '@/shared/constants/messages.ts';
import { UnauthorizedError } from '@/shared/errors/http-errors.ts';
import type { JwtClaims, JwtPayload, TokenSigner, TokenVerifier } from './auth.types.ts';

const ALGORITHM = 'HS256';

/**
 * Signs and verifies HS256 JWTs.
 *
 * `jose` over `jsonwebtoken`: ESM, typed, promise-based, and backed by Web
 * Crypto, which is what Bun actually implements. All JWT usage in the codebase
 * goes through this class, so swapping the library later touches one file.
 */
export class TokenService implements TokenSigner, TokenVerifier {
  private readonly secret: Uint8Array;
  private readonly defaultExpiresIn: string;

  constructor(secret: string = env.JWT_SECRET, defaultExpiresIn: string = env.JWT_EXPIRES_IN) {
    this.secret = new TextEncoder().encode(secret);
    this.defaultExpiresIn = defaultExpiresIn;
  }

  public async sign(payload: JwtPayload, expiresIn?: string): Promise<string> {
    const { sub, ...rest } = payload;

    return new SignJWT({ ...rest })
      .setProtectedHeader({ alg: ALGORITHM })
      .setSubject(sub)
      .setIssuedAt()
      .setExpirationTime(expiresIn ?? this.defaultExpiresIn)
      .sign(this.secret);
  }

  public async verify(token: string): Promise<JwtClaims> {
    try {
      const { payload } = await jwtVerify(token, this.secret, { algorithms: [ALGORITHM] });

      // `sub`, `iat` and `exp` are typed optional by jose because a raw JWT
      // need not carry them. We always set them when signing, so their absence
      // means the token did not come from us.
      if (
        typeof payload.sub !== 'string' ||
        payload.iat === undefined ||
        payload.exp === undefined
      ) {
        throw new UnauthorizedError(Messages.INVALID_TOKEN);
      }

      return {
        sub: payload.sub,
        iat: payload.iat,
        exp: payload.exp,
        ...(typeof payload.email === 'string' ? { email: payload.email } : {}),
        ...(Array.isArray(payload.roles)
          ? { roles: payload.roles.filter((role): role is string => typeof role === 'string') }
          : {}),
      };
    } catch (error) {
      if (error instanceof UnauthorizedError) {
        throw error;
      }
      if (error instanceof joseErrors.JWTExpired) {
        throw new UnauthorizedError(Messages.EXPIRED_TOKEN);
      }
      throw new UnauthorizedError(Messages.INVALID_TOKEN);
    }
  }
}

/** Shared instance used by the app; tests construct their own with a fixed secret. */
export const tokenService = new TokenService();
