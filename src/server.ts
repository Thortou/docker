import { env } from '@/config/index.ts';
import { connectDatabase, disconnectDatabase } from '@/shared/database/prisma.ts';
import { logger } from '@/shared/logger/logger.ts';
import { app } from '@/app.ts';

/**
 * Process entry point: connect, listen, and shut down cleanly.
 *
 * Importing `@/config` has already validated the environment by this point —
 * a bad config exits before we get here.
 */

async function bootstrap(): Promise<void> {
  // Fail at boot rather than on the first request that needs the database.
  await connectDatabase();

  const server = Bun.serve({
    port: env.PORT,
    fetch: app.fetch,
  });

  logger.info('Server started', {
    url: `http://localhost:${String(env.PORT)}`,
    environment: env.NODE_ENV,
  });

  let shuttingDown = false;

  const shutdown = (signal: string): void => {
    // A second Ctrl-C should not race the first one's cleanup.
    if (shuttingDown) {
      return;
    }
    shuttingDown = true;

    logger.info('Shutting down', { signal });

    void (async (): Promise<void> => {
      try {
        // Stop accepting connections, then let in-flight requests finish
        // before closing the connection pool underneath them.
        await server.stop(false);
        await disconnectDatabase();
        logger.info('Shutdown complete');
        process.exit(0);
      } catch (error) {
        logger.error('Error during shutdown', { error });
        process.exit(1);
      }
    })();
  };

  process.on('SIGINT', () => {
    shutdown('SIGINT');
  });
  process.on('SIGTERM', () => {
    shutdown('SIGTERM');
  });
}

try {
  await bootstrap();
} catch (error) {
  logger.error('Failed to start server', { error });
  process.exit(1);
}
