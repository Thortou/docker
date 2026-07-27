import type { Task as PrismaTask, Prisma } from '@prisma/client';
import { Task } from '../../domain/entities/task.entity.ts';

/**
 * The domain ↔ persistence boundary.
 *
 * This is the *only* file allowed to know both shapes. Everything above it
 * sees domain entities; everything below sees Prisma rows. If a Prisma type
 * ever appears outside `infrastructure/`, this mapper was bypassed.
 */
export const TaskMapper = {
  /** Prisma row → domain entity. Uses `reconstitute`, not `create`. */
  toDomain(record: PrismaTask): Task {
    return Task.reconstitute({
      id: record.id,
      title: record.title,
      description: record.description,
      completed: record.completed,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    });
  },

  toDomainList(records: readonly PrismaTask[]): Task[] {
    return records.map((record) => TaskMapper.toDomain(record));
  },

  /** Domain entity → Prisma create input. */
  toCreateInput(task: Task): Prisma.TaskCreateInput {
    return {
      id: task.id,
      title: task.title,
      description: task.description,
      completed: task.completed,
      createdAt: task.createdAt,
      updatedAt: task.updatedAt,
    };
  },
} as const;
