import { PrismaClient } from '@prisma/client';

/**
 * Development seed data. Run with `bun run db:seed`.
 *
 * Idempotent: it clears the table first, so re-running gives the same result
 * rather than accumulating duplicates.
 */

const prisma = new PrismaClient();

const SAMPLE_TASKS = [
  {
    title: 'Read the architecture notes',
    description: 'Skim openspec/changes/add-tasks-rest-api/design.md before adding a module.',
    completed: true,
  },
  {
    title: 'Add a second feature module',
    description: 'Copy src/modules/tasks and follow the recipe in the README.',
    completed: false,
  },
  {
    title: 'Turn on authentication',
    description: 'Uncomment the requireAuth line in task.routes.ts.',
    completed: false,
  },
] as const;

async function main(): Promise<void> {
  console.log('Seeding database…');

  await prisma.task.deleteMany();
  await prisma.task.createMany({ data: [...SAMPLE_TASKS] });

  const count = await prisma.task.count();
  console.log(`Seeded ${String(count)} tasks.`);
}

try {
  await main();
} catch (error) {
  console.error('Seeding failed:', error);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
