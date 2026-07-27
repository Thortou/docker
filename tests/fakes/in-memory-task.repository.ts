import { Task, type UpdateTaskProps } from '@/modules/tasks/domain/entities/task.entity.ts';
import { TaskNotFoundError } from '@/modules/tasks/domain/errors/task.errors.ts';
import type {
  TaskFilter,
  TaskListOptions,
  TaskPage,
  TaskRepository,
} from '@/modules/tasks/domain/repositories/task.repository.ts';

/**
 * A complete, honest implementation of `TaskRepository` backed by a Map.
 *
 * This is the payoff of the repository interface: every use case can be tested
 * with no database, no Docker and no network. `failNext` lets a test force an
 * infrastructure failure so error propagation is covered too.
 */
export class InMemoryTaskRepository implements TaskRepository {
  private readonly store = new Map<string, Task>();

  /** When set, the next repository call rejects with this error. */
  public failNext: Error | null = null;

  public readonly calls: string[] = [];

  constructor(seed: readonly Task[] = []) {
    for (const task of seed) {
      this.store.set(task.id, task);
    }
  }

  private guard(method: string): void {
    this.calls.push(method);
    if (this.failNext !== null) {
      const error = this.failNext;
      this.failNext = null;
      throw error;
    }
  }

  private static matches(task: Task, filter?: TaskFilter): boolean {
    if (filter === undefined) {
      return true;
    }
    if (filter.completed !== undefined && task.completed !== filter.completed) {
      return false;
    }
    if (
      filter.search !== undefined &&
      !task.title.toLowerCase().includes(filter.search.toLowerCase())
    ) {
      return false;
    }
    return true;
  }

  public create(task: Task): Promise<Task> {
    this.guard('create');
    this.store.set(task.id, task);
    return Promise.resolve(task);
  }

  public findById(id: string): Promise<Task | null> {
    this.guard('findById');
    return Promise.resolve(this.store.get(id) ?? null);
  }

  public findMany(options: TaskListOptions): Promise<TaskPage> {
    this.guard('findMany');

    const matching = [...this.store.values()].filter((task) =>
      InMemoryTaskRepository.matches(task, options.filter),
    );

    const sortBy = options.sortBy ?? 'createdAt';
    const direction = options.sortDirection === 'asc' ? 1 : -1;

    matching.sort((a, b) => {
      if (sortBy === 'title') {
        return a.title.localeCompare(b.title) * direction;
      }
      const left = sortBy === 'updatedAt' ? a.updatedAt : a.createdAt;
      const right = sortBy === 'updatedAt' ? b.updatedAt : b.createdAt;
      return (left.getTime() - right.getTime()) * direction;
    });

    return Promise.resolve({
      items: matching.slice(options.skip, options.skip + options.take),
      total: matching.length,
    });
  }

  public count(filter?: TaskFilter): Promise<number> {
    this.guard('count');
    return Promise.resolve(
      [...this.store.values()].filter((task) => InMemoryTaskRepository.matches(task, filter))
        .length,
    );
  }

  public update(id: string, changes: UpdateTaskProps): Promise<Task> {
    this.guard('update');

    const existing = this.store.get(id);
    if (existing === undefined) {
      return Promise.reject(new TaskNotFoundError(id));
    }

    const updated = existing.update(changes);
    this.store.set(id, updated);
    return Promise.resolve(updated);
  }

  public delete(id: string): Promise<void> {
    this.guard('delete');

    if (!this.store.has(id)) {
      return Promise.reject(new TaskNotFoundError(id));
    }

    this.store.delete(id);
    return Promise.resolve();
  }

  public exists(id: string): Promise<boolean> {
    this.guard('exists');
    return Promise.resolve(this.store.has(id));
  }

  // --- test helpers ------------------------------------------------------

  public get size(): number {
    return this.store.size;
  }

  public all(): Task[] {
    return [...this.store.values()];
  }

  public seed(...tasks: Task[]): void {
    for (const task of tasks) {
      this.store.set(task.id, task);
    }
  }

  public clear(): void {
    this.store.clear();
    this.calls.length = 0;
    this.failNext = null;
  }
}

/** Convenience builder so tests are not littered with Task.create boilerplate. */
export function makeTask(overrides: Partial<Parameters<typeof Task.create>[0]> = {}): Task {
  return Task.create({ title: 'A task', ...overrides });
}
