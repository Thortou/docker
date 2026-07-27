import { beforeEach, describe, expect, it } from 'bun:test';
import { CreateTaskUseCase } from '@/modules/tasks/application/usecases/create-task.usecase.ts';
import {
  InvalidTaskDescriptionError,
  InvalidTaskTitleError,
} from '@/modules/tasks/domain/errors/task.errors.ts';
import { TASK_TITLE_MAX_LENGTH } from '@/modules/tasks/domain/entities/task.entity.ts';
import { InMemoryTaskRepository } from '../../fakes/in-memory-task.repository.ts';

/**
 * Unit tests for the CreateTask use case.
 *
 * No database, no Docker, no HTTP — the use case only ever knew the repository
 * interface, so a Map-backed fake is a complete substitute.
 */

let repository: InMemoryTaskRepository;
let useCase: CreateTaskUseCase;

beforeEach(() => {
  repository = new InMemoryTaskRepository();
  useCase = new CreateTaskUseCase(repository);
});

describe('CreateTaskUseCase', () => {
  describe('successful creation', () => {
    it('persists the task and returns the response DTO', async () => {
      const result = await useCase.execute({
        title: 'Write the migration',
        description: 'Then commit it.',
      });

      expect(repository.size).toBe(1);
      expect(result.title).toBe('Write the migration');
      expect(result.description).toBe('Then commit it.');
    });

    it('generates a UUID id', async () => {
      const result = await useCase.execute({ title: 'A task' });

      expect(result.id).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
      );
    });

    it('defaults completed to false', async () => {
      const result = await useCase.execute({ title: 'A task' });

      expect(result.completed).toBe(false);
    });

    it('honours completed when supplied', async () => {
      const result = await useCase.execute({ title: 'A task', completed: true });

      expect(result.completed).toBe(true);
    });

    it('sets createdAt and updatedAt to matching ISO-8601 timestamps', async () => {
      const result = await useCase.execute({ title: 'A task' });

      expect(result.createdAt).toMatch(/^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/);
      expect(result.updatedAt).toBe(result.createdAt);
      expect(Number.isNaN(Date.parse(result.createdAt))).toBe(false);
    });

    it('defaults a missing description to null', async () => {
      const result = await useCase.execute({ title: 'A task' });

      expect(result.description).toBeNull();
    });

    it('stores an empty description as null rather than an empty string', async () => {
      const result = await useCase.execute({ title: 'A task', description: '   ' });

      expect(result.description).toBeNull();
    });

    it('trims surrounding whitespace from the title', async () => {
      const result = await useCase.execute({ title: '  Padded title  ' });

      expect(result.title).toBe('Padded title');
    });

    it('accepts a title of exactly the maximum length', async () => {
      const title = 'x'.repeat(TASK_TITLE_MAX_LENGTH);
      const result = await useCase.execute({ title });

      expect(result.title).toHaveLength(TASK_TITLE_MAX_LENGTH);
    });

    it('returns a plain DTO with no domain methods attached', async () => {
      const result = await useCase.execute({ title: 'A task' });

      expect(Object.keys(result).sort()).toEqual([
        'completed',
        'createdAt',
        'description',
        'id',
        'title',
        'updatedAt',
      ]);
    });
  });

  describe('invariant violations', () => {
    it('rejects an empty title and persists nothing', async () => {
      await expect(useCase.execute({ title: '' })).rejects.toBeInstanceOf(InvalidTaskTitleError);
      expect(repository.size).toBe(0);
    });

    it('rejects a whitespace-only title', async () => {
      await expect(useCase.execute({ title: '   ' })).rejects.toBeInstanceOf(InvalidTaskTitleError);
      expect(repository.size).toBe(0);
    });

    it('rejects a title over the maximum length', async () => {
      const title = 'x'.repeat(TASK_TITLE_MAX_LENGTH + 1);

      await expect(useCase.execute({ title })).rejects.toBeInstanceOf(InvalidTaskTitleError);
      expect(repository.size).toBe(0);
    });

    it('reports the offending field on the error', async () => {
      try {
        await useCase.execute({ title: '' });
        throw new Error('Expected the use case to throw.');
      } catch (error) {
        expect(error).toBeInstanceOf(InvalidTaskTitleError);
        const details = (error as InvalidTaskTitleError).details;
        expect(details[0]?.field).toBe('title');
        expect((error as InvalidTaskTitleError).statusCode).toBe(422);
      }
    });

    it('rejects an over-long description', async () => {
      await expect(
        useCase.execute({ title: 'A task', description: 'x'.repeat(5001) }),
      ).rejects.toBeInstanceOf(InvalidTaskDescriptionError);
      expect(repository.size).toBe(0);
    });

    it('never calls the repository when validation fails', async () => {
      await expect(useCase.execute({ title: '' })).rejects.toBeInstanceOf(InvalidTaskTitleError);
      expect(repository.calls).toEqual([]);
    });
  });

  describe('repository failures', () => {
    it('propagates an infrastructure error to the caller', async () => {
      repository.failNext = new Error('connection refused');

      await expect(useCase.execute({ title: 'A task' })).rejects.toThrow('connection refused');
      expect(repository.size).toBe(0);
    });
  });

  describe('dependency injection', () => {
    it('uses whichever repository it was constructed with', async () => {
      const other = new InMemoryTaskRepository();
      const otherUseCase = new CreateTaskUseCase(other);

      await otherUseCase.execute({ title: 'Goes to the other repository' });

      expect(other.size).toBe(1);
      expect(repository.size).toBe(0);
    });
  });
});
