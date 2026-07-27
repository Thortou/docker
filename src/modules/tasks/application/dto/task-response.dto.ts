import type { Task } from '../../domain/entities/task.entity.ts';

/**
 * What the API actually returns. Timestamps are ISO-8601 strings, not `Date`
 * objects, so the wire format is explicit rather than a side effect of
 * whatever `JSON.stringify` happens to do.
 *
 * This type is the reason a Prisma model never reaches a client: everything
 * leaving the application layer is mapped through here first.
 */
export interface TaskResponseDto {
  readonly id: string;
  readonly title: string;
  readonly description: string | null;
  readonly completed: boolean;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export function toTaskResponse(task: Task): TaskResponseDto {
  return {
    id: task.id,
    title: task.title,
    description: task.description,
    completed: task.completed,
    createdAt: task.createdAt.toISOString(),
    updatedAt: task.updatedAt.toISOString(),
  };
}

export function toTaskResponseList(tasks: readonly Task[]): TaskResponseDto[] {
  return tasks.map(toTaskResponse);
}
