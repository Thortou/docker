import { describe, expect, it } from 'bun:test';
import { Hono } from 'hono';
import { requireAuth } from '@/shared/middleware/auth.middleware.ts';
import { errorHandler } from '@/shared/middleware/error-handler.ts';
import { TokenService } from '@/shared/auth/token.service.ts';
import { Messages } from '@/shared/constants/messages.ts';
import type { AppEnv } from '@/shared/types/hono.ts';
import type { ErrorResponse } from '@/shared/types/api.ts';

const SECRET = 'middleware-test-secret-long-enough-for-hs256';
const tokens = new TokenService(SECRET, '1h');

/**
 * A minimal app with the guard attached to exactly one route, so the tests
 * also prove the "unguarded routes are unaffected" requirement.
 */
function buildApp(): Hono<AppEnv> {
  const app = new Hono<AppEnv>();
  app.onError(errorHandler);

  app.get('/open', (c) => c.json({ ok: true }));

  app.get('/guarded', requireAuth(tokens), (c) => {
    const auth = c.get('auth');
    return c.json({ userId: auth.userId, roles: auth.roles, email: auth.email ?? null });
  });

  return app;
}

const app = buildApp();

async function errorBody(response: Response): Promise<ErrorResponse> {
  return (await response.json()) as ErrorResponse;
}

describe('requireAuth', () => {
  it('lets a valid bearer token through and exposes the principal', async () => {
    const token = await tokens.sign({
      sub: 'user-42',
      email: 'dev@example.com',
      roles: ['admin', 'editor'],
    });

    const res = await app.request('/guarded', {
      headers: { Authorization: `Bearer ${token}` },
    });

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      userId: 'user-42',
      roles: ['admin', 'editor'],
      email: 'dev@example.com',
    });
  });

  it('defaults roles to an empty array when the token carries none', async () => {
    const token = await tokens.sign({ sub: 'user-42' });

    const res = await app.request('/guarded', {
      headers: { Authorization: `Bearer ${token}` },
    });

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ userId: 'user-42', roles: [], email: null });
  });

  it('rejects a request with no Authorization header', async () => {
    const res = await app.request('/guarded');
    const body = await errorBody(res);

    expect(res.status).toBe(401);
    expect(body.success).toBe(false);
    expect(body.message).toBe(Messages.MISSING_AUTH_HEADER);
    expect(body.errors).toEqual([]);
  });

  it('rejects a header that is not in Bearer form', async () => {
    const res = await app.request('/guarded', {
      headers: { Authorization: 'Basic dXNlcjpwYXNz' },
    });
    const body = await errorBody(res);

    expect(res.status).toBe(401);
    expect(body.message).toBe(Messages.MALFORMED_AUTH_HEADER);
  });

  it('rejects a Bearer header with an empty token', async () => {
    const res = await app.request('/guarded', {
      headers: { Authorization: 'Bearer    ' },
    });

    expect(res.status).toBe(401);
    expect((await errorBody(res)).message).toBe(Messages.MALFORMED_AUTH_HEADER);
  });

  it('rejects a token signed with the wrong secret', async () => {
    const foreign = new TokenService('an-entirely-different-secret-32-chars-long', '1h');
    const token = await foreign.sign({ sub: 'intruder' });

    const res = await app.request('/guarded', {
      headers: { Authorization: `Bearer ${token}` },
    });

    expect(res.status).toBe(401);
    expect((await errorBody(res)).message).toBe(Messages.INVALID_TOKEN);
  });

  it('renders auth failures through the standard failure envelope', async () => {
    const res = await app.request('/guarded');
    const body = await errorBody(res);

    // Exactly three keys — no ad-hoc shape, no leaked internals.
    expect(Object.keys(body).sort()).toEqual(['errors', 'message', 'success']);
  });

  it('leaves unguarded routes open', async () => {
    const res = await app.request('/open');

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
  });
});
