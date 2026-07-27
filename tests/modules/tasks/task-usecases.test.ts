import { beforeEach, describe, expect, it } from 'bun:test';
import { DeleteTaskUseCase } from '@/modules/tasks/application/usecases/delete-task.usecase.ts';
import { GetTaskUseCase } from '@/modules/tasks/application/usecases/get-task.usecase.ts';
import { ListTasksUseCase } from '@/modules/tasks/application/usecases/list-tasks.usecase.ts';
import { UpdateTaskUseCase } from '@/modules/tasks/application/usecases/update-task.usecase.ts';
import {
  EmptyTaskUpdateError,
  InvalidTaskTitleError,
  TaskNotFoundError,
} from '@/modules/tasks/domain/errors/task.errors.ts';
import { Task } from '@/modules/tasks/domain/entities/task.entity.ts';
import { InMemoryTaskRepository } from '../../fakes/in-memory-task.repository.ts';

const MISSING_ID = '11111111-1111-4111-8111-111111111111';

let repository: InMemoryTaskRepository;

beforeEach(() => {
  repository = new InMemoryTaskRepository();
});

/** Distinct createdAt values so ordering assertions are deterministic. */
function seedThree(): { first: Task; second: Task; third: Task } {
  const base = Date.parse('2026-01-01T00:00:00.000Z');
  const make = (title: string, completed: boolean, offsetMs: number): Task =>
    Task.reconstitute({
      id: crypto.randomUUID(),
      title,
      description: null,
      completed,
      createdAt: new Date(base + offsetMs),
      updatedAt: new Date(base + offsetMs),
    });

  const first = make('Alpha', false, 0);
  const second = make('Bravo', true, 1000);
  const third = make('Charlie', false, 2000);

  repository.seed(first, second, third);
  return { first, second, third };
}

describe('GetTaskUseCase', () => {
  it('returns the task when it exists', async () => {
    const { first } = seedThree();
    const result = await new GetTaskUseCase(repository).execute(first.id);

    expect(result.id).toBe(first.id);
    expect(result.title).toBe('Alpha');
  });

  it('throws TaskNotFoundError when it does not', async () => {
    const attempt = new GetTaskUseCase(repository).execute(MISSING_ID);

    await expect(attempt).rejects.toBeInstanceOf(TaskNotFoundError);
    await expect(attempt).rejects.toThrow(MISSING_ID);
  });

  it('reports 404 on the error', async () => {
    try {
      await new GetTaskUseCase(repository).execute(MISSING_ID);
      throw new Error('Expected a throw.');
    } catch (error) {
      expect((error as TaskNotFoundError).statusCode).toBe(404);
      expect((error as TaskNotFoundError).details).toEqual([]);
    }
  });
});

describe('ListTasksUseCase', () => {
  it('returns all tasks newest-first by default', async () => {
    const { third } = seedThree();
    const result = await new ListTasksUseCase(repository).execute({});

    expect(result.total).toBe(3);
    expect(result.items).toHaveLength(3);
    expect(result.items[0]?.id).toBe(third.id);
  });

  it('applies the completed filter to both page and total', async () => {
    seedThree();
    const result = await new ListTasksUseCase(repository).execute({ completed: true });

    expect(result.total).toBe(1);
    expect(result.items.every((item) => item.completed)).toBe(true);
  });

  it('paginates', async () => {
    seedThree();
    const useCase = new ListTasksUseCase(repository);

    const page1 = await useCase.execute({ page: 1, limit: 2 });
    const page2 = await useCase.execute({ page: 2, limit: 2 });

    expect(page1.items).toHaveLength(2);
    expect(page2.items).toHaveLength(1);
    expect(page1.total).toBe(3);
    expect(page2.total).toBe(3);
  });

  it('sorts ascending when asked', async () => {
    const { first } = seedThree();
    const result = await new ListTasksUseCase(repository).execute({ sortDirection: 'asc' });

    expect(result.items[0]?.id).toBe(first.id);
  });

  it('filters by search term', async () => {
    seedThree();
    const result = await new ListTasksUseCase(repository).execute({ search: 'brav' });

    expect(result.total).toBe(1);
    expect(result.items[0]?.title).toBe('Bravo');
  });

  it('clamps an out-of-range limit rather than trusting the caller', async () => {
    seedThree();
    const result = await new ListTasksUseCase(repository).execute({ limit: 9999 });

    expect(result.limit).toBe(100);
  });

  it('clamps a non-positive page to 1', async () => {
    seedThree();
    const result = await new ListTasksUseCase(repository).execute({ page: 0 });

    expect(result.page).toBe(1);
  });

  it('returns an empty page for an empty repository', async () => {
    const result = await new ListTasksUseCase(repository).execute({});

    expect(result.total).toBe(0);
    expect(result.items).toEqual([]);
  });
});

describe('UpdateTaskUseCase', () => {
  it('applies a partial update and leaves other fields alone', async () => {
    const { first } = seedThree();
    const result = await new UpdateTaskUseCase(repository).execute({
      id: first.id,
      changes: { completed: true },
    });

    expect(result.completed).toBe(true);
    expect(result.title).toBe('Alpha');
    expect(result.createdAt).toBe(first.createdAt.toISOString());
  });

  it('advances updatedAt', async () => {
    const { first } = seedThree();
    const result = await new UpdateTaskUseCase(repository).execute({
      id: first.id,
      changes: { title: 'Renamed' },
    });

    expect(Date.parse(result.updatedAt)).toBeGreaterThan(first.updatedAt.getTime());
  });

  it('rejects an empty payload', async () => {
    const { first } = seedThree();
    const attempt = new UpdateTaskUseCase(repository).execute({ id: first.id, changes: {} });

    await expect(attempt).rejects.toBeInstanceOf(EmptyTaskUpdateError);
  });

  it('enforces entity invariants on update', async () => {
    const { first } = seedThree();
    const attempt = new UpdateTaskUseCase(repository).execute({
      id: first.id,
      changes: { title: '   ' },
    });

    await expect(attempt).rejects.toBeInstanceOf(InvalidTaskTitleError);
  });

  it('throws TaskNotFoundError for a missing task', async () => {
    const attempt = new UpdateTaskUseCase(repository).execute({
      id: MISSING_ID,
      changes: { completed: true },
    });

    await expect(attempt).rejects.toBeInstanceOf(TaskNotFoundError);
  });

  it('can clear a description by setting it to null', async () => {
    const task = Task.create({ title: 'Has a description', description: 'Something' });
    repository.seed(task);

    const result = await new UpdateTaskUseCase(repository).execute({
      id: task.id,
      changes: { description: null },
    });

    expect(result.description).toBeNull();
  });
});

describe('DeleteTaskUseCase', () => {
  it('removes the task', async () => {
    const { first } = seedThree();
    await new DeleteTaskUseCase(repository).execute(first.id);

    expect(repository.size).toBe(2);
    expect(await repository.findById(first.id)).toBeNull();
  });

  it('throws TaskNotFoundError for a missing task', async () => {
    const attempt = new DeleteTaskUseCase(repository).execute(MISSING_ID);

    await expect(attempt).rejects.toBeInstanceOf(TaskNotFoundError);
  });

  it('does not delete anything when the task is missing', async () => {
    seedThree();
    await expect(new DeleteTaskUseCase(repository).execute(MISSING_ID)).rejects.toBeInstanceOf(
      TaskNotFoundError,
    );

    expect(repository.size).toBe(3);
  });
});
