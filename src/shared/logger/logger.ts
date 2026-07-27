import { env, isProduction } from '@/config/index.ts';
import type { LogLevel } from '@/config/env.ts';

/**
 * A dependency-free structured logger.
 *
 * Production emits one JSON object per line (what every log aggregator wants);
 * development emits a colourised single line (what humans want). `child()`
 * binds context — in practice the request id — so every line belonging to a
 * request can be correlated.
 */

export type LogContext = Record<string, unknown>;

const LEVEL_PRIORITY: Record<LogLevel, number> = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
};

const LEVEL_COLOUR: Record<LogLevel, string> = {
  debug: '\x1b[90m',
  info: '\x1b[36m',
  warn: '\x1b[33m',
  error: '\x1b[31m',
};

const RESET = '\x1b[0m';

export interface Logger {
  debug(message: string, context?: LogContext): void;
  info(message: string, context?: LogContext): void;
  warn(message: string, context?: LogContext): void;
  error(message: string, context?: LogContext): void;
  child(bindings: LogContext): Logger;
}

/**
 * Errors do not serialise with JSON.stringify — `{}` is a famously unhelpful
 * log line. Unwrap them, including nested causes.
 */
function serialiseValue(value: unknown): unknown {
  if (value instanceof Error) {
    return {
      name: value.name,
      message: value.message,
      stack: value.stack,
      ...(value.cause !== undefined ? { cause: serialiseValue(value.cause) } : {}),
    };
  }
  return value;
}

function serialiseContext(context: LogContext): LogContext {
  const result: LogContext = {};
  for (const [key, value] of Object.entries(context)) {
    result[key] = serialiseValue(value);
  }
  return result;
}

function createLogger(bindings: LogContext = {}): Logger {
  const threshold = LEVEL_PRIORITY[env.LOG_LEVEL];

  function write(level: LogLevel, message: string, context?: LogContext): void {
    if (LEVEL_PRIORITY[level] < threshold) {
      return;
    }

    const timestamp = new Date().toISOString();
    const payload = serialiseContext({ ...bindings, ...context });

    // warn/error to stderr, everything else to stdout — so shells and
    // container runtimes can separate diagnostics from normal output.
    const stream = LEVEL_PRIORITY[level] >= LEVEL_PRIORITY.warn ? process.stderr : process.stdout;

    if (isProduction) {
      stream.write(`${JSON.stringify({ timestamp, level, message, ...payload })}\n`);
      return;
    }

    const colour = LEVEL_COLOUR[level];
    const tail = Object.keys(payload).length > 0 ? ` ${JSON.stringify(payload)}` : '';
    stream.write(
      `${colour}${level.toUpperCase().padEnd(5)}${RESET} ${timestamp} ${message}${tail}\n`,
    );
  }

  return {
    debug: (message, context) => {
      write('debug', message, context);
    },
    info: (message, context) => {
      write('info', message, context);
    },
    warn: (message, context) => {
      write('warn', message, context);
    },
    error: (message, context) => {
      write('error', message, context);
    },
    child: (childBindings) => createLogger({ ...bindings, ...childBindings }),
  };
}

export const logger: Logger = createLogger();
