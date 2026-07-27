import type { Task, UpdateTaskProps } from '../entities/task.entity.ts';

/**
 * The persistence contract, expressed entirely in domain types.
 *
 * Use cases depend on this interface and nothing else, which is what makes
 * them testable against an in-memory fake with no database in sight. The
 * Prisma implementation lives in the infrastructure layer and is injected by
 * the module composition root.
 */

export type TaskSortField = 'createdAt' | 'updatedAt' | 'title';
export type SortDirection = 'asc' | 'desc';

export interface TaskFilter {
  readonly completed?: boolean;
  /** Case-insensitive partial match on the title. */
  readonly search?: string;
}

export interface TaskListOptions {
  readonly filter?: TaskFilter;
  readonly skip: number;
  readonly take: number;
  readonly sortBy?: TaskSortField;
  readonly sortDirection?: SortDirection;
}

export interface TaskPage {
  readonly items: readonly Task[];
  readonly total: number;
}

export interface TaskRepository {
  create(task: Task): Promise<Task>;

  findById(id: string): Promise<Task | null>;

  /**
   * Returns the page and the total matching the same filter. They are read
   * together so the count cannot drift from the page under concurrent writes.
   */
  findMany(options: TaskListOptions): Promise<TaskPage>;

  count(filter?: TaskFilter): Promise<number>;

  /** Throws `TaskNotFoundError` when the id does not exist. */
  update(id: string, changes: UpdateTaskProps): Promise<Task>;

  /** Throws `TaskNotFoundError` when the id does not exist. */
  delete(id: string): Promise<void>;

  exists(id: string): Promise<boolean>;
}
