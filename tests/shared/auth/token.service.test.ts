import { describe, expect, it } from 'bun:test';
import { SignJWT } from 'jose';
import { TokenService } from '@/shared/auth/token.service.ts';
import { UnauthorizedError } from '@/shared/errors/http-errors.ts';
import { Messages } from '@/shared/constants/messages.ts';

const SECRET = 'test-secret-that-is-definitely-long-enough-32';
const OTHER_SECRET = 'a-completely-different-secret-also-long-enough';

const service = new TokenService(SECRET, '1h');

describe('TokenService', () => {
  describe('sign + verify round trip', () => {
    it('returns the original claims', async () => {
      const token = await service.sign({
        sub: 'user-123',
        email: 'dev@example.com',
        roles: ['admin'],
      });

      const claims = await service.verify(token);

      expect(claims.sub).toBe('user-123');
      expect(claims.email).toBe('dev@example.com');
      expect(claims.roles).toEqual(['admin']);
    });

    it('sets iat and exp', async () => {
      const before = Math.floor(Date.now() / 1000);
      const token = await service.sign({ sub: 'user-123' });
      const claims = await service.verify(token);

      expect(claims.iat).toBeGreaterThanOrEqual(before - 1);
      expect(claims.exp).toBeGreaterThan(claims.iat);
      // Default lifetime is one hour.
      expect(claims.exp - claims.iat).toBe(3600);
    });

    it('honours an explicit lifetime', async () => {
      const token = await service.sign({ sub: 'user-123' }, '15m');
      const claims = await service.verify(token);

      expect(claims.exp - claims.iat).toBe(900);
    });

    it('omits optional claims that were not supplied', async () => {
      const token = await service.sign({ sub: 'user-123' });
      const claims = await service.verify(token);

      expect(claims.email).toBeUndefined();
      expect(claims.roles).toBeUndefined();
    });
  });

  describe('verify rejects bad tokens', () => {
    it('rejects a token signed with a different secret', async () => {
      const foreign = new TokenService(OTHER_SECRET, '1h');
      const token = await foreign.sign({ sub: 'user-123' });

      const attempt = service.verify(token);

      await expect(attempt).rejects.toBeInstanceOf(UnauthorizedError);
      await expect(attempt).rejects.toThrow(Messages.INVALID_TOKEN);
    });

    it('rejects a tampered payload', async () => {
      const token = await service.sign({ sub: 'user-123' });
      const [header, , signature] = token.split('.');
      const forgedPayload = Buffer.from(
        JSON.stringify({ sub: 'attacker', iat: 1, exp: 9999999999 }),
      ).toString('base64url');

      const attempt = service.verify(`${header}.${forgedPayload}.${signature}`);

      await expect(attempt).rejects.toBeInstanceOf(UnauthorizedError);
    });

    it('rejects an expired token, naming expiry as the reason', async () => {
      const past = Math.floor(Date.now() / 1000) - 60;
      const expired = await new SignJWT({})
        .setProtectedHeader({ alg: 'HS256' })
        .setSubject('user-123')
        .setIssuedAt(past - 60)
        .setExpirationTime(past)
        .sign(new TextEncoder().encode(SECRET));

      const attempt = service.verify(expired);

      await expect(attempt).rejects.toBeInstanceOf(UnauthorizedError);
      await expect(attempt).rejects.toThrow(Messages.EXPIRED_TOKEN);
    });

    it('rejects a token that carries no subject', async () => {
      const noSubject = await new SignJWT({ email: 'x@example.com' })
        .setProtectedHeader({ alg: 'HS256' })
        .setIssuedAt()
        .setExpirationTime('1h')
        .sign(new TextEncoder().encode(SECRET));

      await expect(service.verify(noSubject)).rejects.toBeInstanceOf(UnauthorizedError);
    });

    it('rejects a structurally invalid token', async () => {
      await expect(service.verify('not-a-jwt')).rejects.toBeInstanceOf(UnauthorizedError);
    });

    it('rejects the "none" algorithm', async () => {
      // alg:none is the classic JWT downgrade attack; jose must refuse it
      // because we pin algorithms on verify.
      const header = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url');
      const payload = Buffer.from(
        JSON.stringify({ sub: 'attacker', iat: 1, exp: 9999999999 }),
      ).toString('base64url');

      await expect(service.verify(`${header}.${payload}.`)).rejects.toBeInstanceOf(
        UnauthorizedError,
      );
    });
  });
});
