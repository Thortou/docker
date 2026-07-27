import { describe, expect, it } from 'bun:test';
import {
  Task,
  TASK_DESCRIPTION_MAX_LENGTH,
  TASK_TITLE_MAX_LENGTH,
} from '@/modules/tasks/domain/entities/task.entity.ts';
import {
  InvalidTaskDescriptionError,
  InvalidTaskTitleError,
} from '@/modules/tasks/domain/errors/task.errors.ts';

describe('Task entity', () => {
  describe('create', () => {
    it('enforces the title invariant', () => {
      expect(() => Task.create({ title: '' })).toThrow(InvalidTaskTitleError);
      expect(() => Task.create({ title: '   ' })).toThrow(InvalidTaskTitleError);
      expect(() => Task.create({ title: 'x'.repeat(TASK_TITLE_MAX_LENGTH + 1) })).toThrow(
        InvalidTaskTitleError,
      );
    });

    it('enforces the description invariant', () => {
      expect(() =>
        Task.create({ title: 'ok', description: 'x'.repeat(TASK_DESCRIPTION_MAX_LENGTH + 1) }),
      ).toThrow(InvalidTaskDescriptionError);
    });

    it('normalises whitespace and empty descriptions', () => {
      const task = Task.create({ title: '  Trimmed  ', description: '  ' });

      expect(task.title).toBe('Trimmed');
      expect(task.description).toBeNull();
    });

    it('defaults completed to false and stamps both timestamps', () => {
      const task = Task.create({ title: 'A task' });

      expect(task.completed).toBe(false);
      expect(task.createdAt.getTime()).toBe(task.updatedAt.getTime());
    });
  });

  describe('reconstitute', () => {
    it('trusts persisted data rather than re-validating it', () => {
      // A row written under older rules must stay loadable — otherwise it is
      // both un-readable and un-fixable through the API.
      const legacy = Task.reconstitute({
        id: crypto.randomUUID(),
        title: 'x'.repeat(TASK_TITLE_MAX_LENGTH + 50),
        description: null,
        completed: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      expect(legacy.title).toHaveLength(TASK_TITLE_MAX_LENGTH + 50);
    });
  });

  describe('immutability', () => {
    it('returns a new instance from update and leaves the original untouched', () => {
      const original = Task.create({ title: 'Original' });
      const updated = original.update({ title: 'Changed' });

      expect(updated).not.toBe(original);
      expect(original.title).toBe('Original');
      expect(updated.title).toBe('Changed');
    });

    it('is frozen', () => {
      const task = Task.create({ title: 'Frozen' });

      expect(Object.isFrozen(task)).toBe(true);
    });

    it('preserves id and createdAt across updates', () => {
      const original = Task.create({ title: 'Original' });
      const updated = original.update({ completed: true });

      expect(updated.id).toBe(original.id);
      expect(updated.createdAt.getTime()).toBe(original.createdAt.getTime());
    });

    it('validates fields supplied to update', () => {
      const task = Task.create({ title: 'Original' });

      expect(() => task.update({ title: '' })).toThrow(InvalidTaskTitleError);
    });

    it('leaves omitted fields untouched', () => {
      const task = Task.create({ title: 'Original', description: 'Keep me' });
      const updated = task.update({ completed: true });

      expect(updated.description).toBe('Keep me');
      expect(updated.title).toBe('Original');
    });
  });

  describe('completion transitions', () => {
    it('markCompleted sets completed and advances updatedAt', () => {
      const task = Task.reconstitute({
        id: crypto.randomUUID(),
        title: 'A task',
        description: null,
        completed: false,
        createdAt: new Date(Date.parse('2026-01-01T00:00:00.000Z')),
        updatedAt: new Date(Date.parse('2026-01-01T00:00:00.000Z')),
      });

      const done = task.markCompleted();

      expect(done.completed).toBe(true);
      expect(done.updatedAt.getTime()).toBeGreaterThan(task.updatedAt.getTime());
    });

    it('markIncomplete reverses it', () => {
      const task = Task.create({ title: 'A task', completed: true });

      expect(task.markIncomplete().completed).toBe(false);
    });
  });

  describe('toProps', () => {
    it('round-trips through reconstitute', () => {
      const original = Task.create({ title: 'Round trip', description: 'Yes' });
      const copy = Task.reconstitute(original.toProps());

      expect(copy.toProps()).toEqual(original.toProps());
    });
  });
});
