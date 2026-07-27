import { NotFoundError, ValidationError } from '@/shared/errors/http-errors.ts';

/**
 * Task-specific failures.
 *
 * These extend the shared semantic classes, so they pick an error *category*
 * rather than a raw HTTP status — the status itself lives on the base class
 * and the centralised handler does the rest.
 */

export class TaskNotFoundError extends NotFoundError {
  public override readonly code = 'TASK_NOT_FOUND';

  constructor(taskId: string) {
    super(`Task with id "${taskId}" was not found.`);
  }
}

export class InvalidTaskTitleError extends ValidationError {
  public override readonly code = 'INVALID_TASK_TITLE';

  constructor(reason: string) {
    super('The task title is invalid.', [{ field: 'title', message: reason }]);
  }
}

export class InvalidTaskDescriptionError extends ValidationError {
  public override readonly code = 'INVALID_TASK_DESCRIPTION';

  constructor(reason: string) {
    super('The task description is invalid.', [{ field: 'description', message: reason }]);
  }
}

export class EmptyTaskUpdateError extends ValidationError {
  public override readonly code = 'EMPTY_TASK_UPDATE';

  constructor() {
    super('The update payload is empty.', [
      { field: '(root)', message: 'Supply at least one field to update.' },
    ]);
  }
}
