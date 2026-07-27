import { z } from 'zod';

/**
 * The single place in the codebase permitted to read `process.env`.
 * Everything else imports the validated, frozen object from `@/config`.
 *
 * Validation runs at module load, i.e. before the HTTP listener binds, so a
 * misconfigured deployment fails immediately and loudly rather than at the
 * first request that happens to need the missing value.
 */

const nodeEnvSchema = z.enum(['development', 'test', 'production']);
const logLevelSchema = z.enum(['debug', 'info', 'warn', 'error']);

const envSchema = z.object({
  DATABASE_URL: z
    .string({ required_error: 'DATABASE_URL is required' })
    .min(1, 'DATABASE_URL must not be empty')
    .refine(
      (value) => value.startsWith('postgresql://') || value.startsWith('postgres://'),
      'DATABASE_URL must be a PostgreSQL connection string',
    ),

  JWT_SECRET: z
    .string({ required_error: 'JWT_SECRET is required' })
    .min(
      32,
      'JWT_SECRET must be at least 32 characters — generate one with `openssl rand -base64 48`',
    ),

  JWT_EXPIRES_IN: z
    .string()
    .regex(/^\d+[smhd]$/, 'JWT_EXPIRES_IN must look like 15m, 1h or 7d')
    .default('1h'),

  PORT: z.coerce
    .number({ invalid_type_error: 'PORT must be a number' })
    .int('PORT must be an integer')
    .min(1, 'PORT must be between 1 and 65535')
    .max(65535, 'PORT must be between 1 and 65535')
    .default(3000),

  NODE_ENV: nodeEnvSchema.default('development'),

  LOG_LEVEL: logLevelSchema.default('info'),
});

export type NodeEnv = z.infer<typeof nodeEnvSchema>;
export type LogLevel = z.infer<typeof logLevelSchema>;
export type Env = z.infer<typeof envSchema>;

function loadEnv(): Env {
  const parsed = envSchema.safeParse(process.env);

  if (!parsed.success) {
    // Report *every* problem at once. Fixing config one error per restart is
    // a miserable way to spend an afternoon.
    const problems = parsed.error.issues
      .map((issue) => `  • ${issue.path.join('.') || '(root)'}: ${issue.message}`)
      .join('\n');

    console.error(`\nInvalid environment configuration:\n${problems}\n`);
    console.error('See .env.example for the expected values.\n');
    process.exit(1);
  }

  return Object.freeze(parsed.data);
}

export const env: Env = loadEnv();

export const isProduction = env.NODE_ENV === 'production';
export const isDevelopment = env.NODE_ENV === 'development';
export const isTest = env.NODE_ENV === 'test';
