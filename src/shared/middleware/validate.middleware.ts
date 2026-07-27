import type { Context, MiddlewareHandler } from 'hono';
import { createMiddleware } from 'hono/factory';
import type { ZodError, ZodType, ZodTypeDef } from 'zod';
import { Messages } from '@/shared/constants/messages.ts';
import type { ErrorDetail } from '@/shared/errors/app-error.ts';
import { BadRequestError, ValidationError } from '@/shared/errors/http-errors.ts';
import type { AppEnv } from '@/shared/types/hono.ts';

/**
 * Zod validation at the HTTP edge.
 *
 * We hand-roll this rather than using `@hono/zod-validator` because the error
 * shape has to be *our* envelope; wrapping the library would mean
 * post-processing its output anyway. Failures throw `ValidationError`, so the
 * centralised handler renders them exactly like every other failure.
 *
 * Note the generics: `ZodType<TOut, TDef, TIn>` rather than `ZodTypeAny`.
 * `z.infer<ZodTypeAny>` collapses to `any`, which would quietly punch a hole
 * straight through the no-any rule at the most important boundary in the app.
 */

export type ValidationTarget = 'json' | 'param' | 'query';

const CONTEXT_KEY = {
  json: 'validatedJson',
  param: 'validatedParam',
  query: 'validatedQuery',
} as const satisfies Record<ValidationTarget, keyof AppEnv['Variables']>;

/** Flattens a ZodError into the `errors` array of the failure envelope. */
function toErrorDetails(error: ZodError): ErrorDetail[] {
  return error.issues.map((issue) => ({
    field: issue.path.length > 0 ? issue.path.join('.') : '(root)',
    message: issue.message,
  }));
}

async function readTarget(c: Context<AppEnv>, target: ValidationTarget): Promise<unknown> {
  switch (target) {
    case 'json': {
      // An unparseable body is a malformed request (400), not a semantic
      // failure (422) — the distinction matters to clients.
      try {
        return await c.req.json();
      } catch {
        throw new BadRequestError('Request body must be valid JSON.');
      }
    }
    case 'param':
      return c.req.param();
    case 'query':
      return c.req.query();
  }
}

export function validate<TOut, TDef extends ZodTypeDef, TIn>(
  target: ValidationTarget,
  schema: ZodType<TOut, TDef, TIn>,
): MiddlewareHandler<AppEnv> {
  return createMiddleware<AppEnv>(async (c, next) => {
    const raw = await readTarget(c, target);
    const result = schema.safeParse(raw);

    if (!result.success) {
      throw new ValidationError(Messages.VALIDATION_FAILED, toErrorDetails(result.error));
    }

    c.set(CONTEXT_KEY[target], result.data);
    await next();
  });
}

/**
 * Typed reader for controllers. The middleware guarantees the value is present
 * and parsed; passing the schema back in recovers its output type without the
 * call site having to write a cast.
 */
export function getValidated<TOut, TDef extends ZodTypeDef, TIn>(
  c: Context<AppEnv>,
  target: ValidationTarget,
  _schema: ZodType<TOut, TDef, TIn>,
): TOut {
  return c.get(CONTEXT_KEY[target]) as TOut;
}
