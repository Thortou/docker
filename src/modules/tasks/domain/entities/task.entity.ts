import { InvalidTaskDescriptionError, InvalidTaskTitleError } from '../errors/task.errors.ts';

/**
 * The Task domain entity.
 *
 * Framework-free by construction: no Prisma, no Hono, no Zod. It owns its own
 * invariants, which is why the constructor is private — there is no way to
 * obtain a `Task` that skipped validation.
 *
 * Mutations return new instances rather than mutating in place, so a use case
 * cannot accidentally corrupt the value it was handed.
 */

export const TASK_TITLE_MAX_LENGTH = 200;
export const TASK_DESCRIPTION_MAX_LENGTH = 5000;

export interface TaskProps {
  readonly id: string;
  readonly title: string;
  readonly description: string | null;
  readonly completed: boolean;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export interface CreateTaskProps {
  readonly title: string;
  readonly description?: string | null | undefined;
  readonly completed?: boolean | undefined;
  /** Supplied by tests and by callers that need the id before persisting. */
  readonly id?: string | undefined;
}

export interface UpdateTaskProps {
  readonly title?: string | undefined;
  readonly description?: string | null | undefined;
  readonly completed?: boolean | undefined;
}

function normaliseTitle(title: string): string {
  const trimmed = title.trim();

  if (trimmed.length === 0) {
    throw new InvalidTaskTitleError('Title must not be empty.');
  }
  if (trimmed.length > TASK_TITLE_MAX_LENGTH) {
    throw new InvalidTaskTitleError(
      `Title must be at most ${String(TASK_TITLE_MAX_LENGTH)} characters.`,
    );
  }

  return trimmed;
}

function normaliseDescription(description: string | null | undefined): string | null {
  if (description === null || description === undefined) {
    return null;
  }

  const trimmed = description.trim();

  if (trimmed.length > TASK_DESCRIPTION_MAX_LENGTH) {
    throw new InvalidTaskDescriptionError(
      `Description must be at most ${String(TASK_DESCRIPTION_MAX_LENGTH)} characters.`,
    );
  }

  // An empty description is stored as NULL rather than "".
  return trimmed.length === 0 ? null : trimmed;
}

export class Task {
  public readonly id: string;
  public readonly title: string;
  public readonly description: string | null;
  public readonly completed: boolean;
  public readonly createdAt: Date;
  public readonly updatedAt: Date;

  private constructor(props: TaskProps) {
    this.id = props.id;
    this.title = props.title;
    this.description = props.description;
    this.completed = props.completed;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
    Object.freeze(this);
  }

  /** Creates a brand-new task, enforcing every invariant. */
  public static create(props: CreateTaskProps): Task {
    const now = new Date();

    return new Task({
      id: props.id ?? crypto.randomUUID(),
      title: normaliseTitle(props.title),
      description: normaliseDescription(props.description),
      completed: props.completed ?? false,
      createdAt: now,
      updatedAt: now,
    });
  }

  /**
   * Rebuilds a task from a persisted row.
   *
   * Deliberately does *not* re-run validation: a row written under older rules
   * must remain loadable, otherwise a historical record becomes both
   * un-readable and un-fixable through the API.
   */
  public static reconstitute(props: TaskProps): Task {
    return new Task(props);
  }

  /** Applies a partial change, validating only the fields actually supplied. */
  public update(changes: UpdateTaskProps): Task {
    return new Task({
      id: this.id,
      title: changes.title !== undefined ? normaliseTitle(changes.title) : this.title,
      description:
        changes.description !== undefined
          ? normaliseDescription(changes.description)
          : this.description,
      completed: changes.completed ?? this.completed,
      createdAt: this.createdAt,
      updatedAt: new Date(),
    });
  }

  public markCompleted(): Task {
    return this.update({ completed: true });
  }

  public markIncomplete(): Task {
    return this.update({ completed: false });
  }

  /** Plain snapshot, used by the persistence mapper. */
  public toProps(): TaskProps {
    return {
      id: this.id,
      title: this.title,
      description: this.description,
      completed: this.completed,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
    };
  }
}
