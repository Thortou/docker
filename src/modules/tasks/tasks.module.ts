import type { Hono } from 'hono';
import type { AppEnv } from '@/shared/types/hono.ts';
import type { TaskRepository } from './domain/repositories/task.repository.ts';
import { CreateTaskUseCase } from './application/usecases/create-task.usecase.ts';
import { DeleteTaskUseCase } from './application/usecases/delete-task.usecase.ts';
import { GetTaskUseCase } from './application/usecases/get-task.usecase.ts';
import { ListTasksUseCase } from './application/usecases/list-tasks.usecase.ts';
import { UpdateTaskUseCase } from './application/usecases/update-task.usecase.ts';
import { PrismaTaskRepository } from './infrastructure/repositories/prisma-task.repository.ts';
import { TaskController, type TaskUseCases } from './presentation/controllers/task.controller.ts';
import { createTaskRoutes } from './presentation/routes/task.routes.ts';

/**
 * The module's composition root — the only file permitted to name both the
 * repository interface and its Prisma implementation.
 *
 * This is deliberately a hand-written factory rather than a DI container.
 * Constructor injection gives full type safety with no reflection, no
 * decorators and no `reflect-metadata` polyfill (which interacts badly with
 * Bun's transpiler). At this size the factory *is* the dependency graph
 * documentation: twenty lines you can read top to bottom.
 *
 * The repository is a parameter so tests and future callers can substitute a
 * fake without touching anything downstream.
 */
export function createTasksModule(
  repository: TaskRepository = new PrismaTaskRepository(),
): Hono<AppEnv> {
  const useCases: TaskUseCases = {
    createTask: new CreateTaskUseCase(repository),
    getTask: new GetTaskUseCase(repository),
    listTasks: new ListTasksUseCase(repository),
    updateTask: new UpdateTaskUseCase(repository),
    deleteTask: new DeleteTaskUseCase(repository),
  };

  const controller = new TaskController(useCases);

  return createTaskRoutes(controller);
}
