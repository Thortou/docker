/**
 * Authentication contracts.
 *
 * Deliberately minimal: this boilerplate ships JWT *verification* plumbing,
 * not an identity provider. When a users module arrives, `AuthenticatedPrincipal`
 * is the seam it plugs into — hash passwords with `Bun.password` (argon2id is
 * built in; do not reach for bcrypt).
 */

/** Claims we put in, and expect back out of, a token. */
export interface JwtPayload {
  /** Subject — the user id. */
  readonly sub: string;
  readonly email?: string;
  readonly roles?: readonly string[];
}

/** Registered claims added by the signer. */
export interface JwtClaims extends JwtPayload {
  readonly iat: number;
  readonly exp: number;
}

/** What lands on the request context once a token verifies. */
export interface AuthenticatedPrincipal {
  readonly userId: string;
  readonly email?: string;
  readonly roles: readonly string[];
}

export interface TokenSigner {
  sign(payload: JwtPayload, expiresIn?: string): Promise<string>;
}

export interface TokenVerifier {
  verify(token: string): Promise<JwtClaims>;
}
