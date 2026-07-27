import { Prisma, type PrismaClient } from '@prisma/client';
import { prisma as defaultPrisma } from '@/shared/database/prisma.ts';
import type { Task, UpdateTaskProps } from '../../domain/entities/task.entity.ts';
import { TaskNotFoundError } from '../../domain/errors/task.errors.ts';
import type {
  TaskFilter,
  TaskListOptions,
  TaskPage,
  TaskRepository,
} from '../../domain/repositories/task.repository.ts';
import { TaskMapper } from '../prisma/task.mapper.ts';

/** Prisma's "an operation failed because it depends on one or more records that were required but not found". */
const RECORD_NOT_FOUND = 'P2025';

export class PrismaTaskRepository implements TaskRepository {
  // The client is injected so integration tests can supply one pointed at a
  // throwaway schema, and so this class has no hidden global dependency.
  constructor(private readonly prisma: PrismaClient = defaultPrisma) {}

  private static toWhere(filter?: TaskFilter): Prisma.TaskWhereInput {
    if (filter === undefined) {
      return {};
    }

    // Keys are added conditionally rather than spread from a partial: with
    // `exactOptionalPropertyTypes`, an explicit `undefined` is not the same as
    // an absent key, and Prisma treats the two differently.
    return {
      ...(filter.completed !== undefined ? { completed: filter.completed } : {}),
      ...(filter.search !== undefined
        ? { title: { contains: filter.search, mode: Prisma.QueryMode.insensitive } }
        : {}),
    };
  }

  public async create(task: Task): Promise<Task> {
    const record = await this.prisma.task.create({
      data: TaskMapper.toCreateInput(task),
    });

    return TaskMapper.toDomain(record);
  }

  public async findById(id: string): Promise<Task | null> {
    const record = await this.prisma.task.findUnique({ where: { id } });

    return record === null ? null : TaskMapper.toDomain(record);
  }

  public async findMany(options: TaskListOptions): Promise<TaskPage> {
    const where = PrismaTaskRepository.toWhere(options.filter);
    const orderBy: Prisma.TaskOrderByWithRelationInput = {
      [options.sortBy ?? 'createdAt']: options.sortDirection ?? 'desc',
    };

    // Page and total are read in one transaction so the count cannot drift
    // from the page under concurrent writes.
    const [records, total] = await this.prisma.$transaction([
      this.prisma.task.findMany({ where, orderBy, skip: options.skip, take: options.take }),
      this.prisma.task.count({ where }),
    ]);

    return { items: TaskMapper.toDomainList(records), total };
  }

  public async count(filter?: TaskFilter): Promise<number> {
    return this.prisma.task.count({ where: PrismaTaskRepository.toWhere(filter) });
  }

  public async update(id: string, changes: UpdateTaskProps): Promise<Task> {
    const data: Prisma.TaskUpdateInput = {
      ...(changes.title !== undefined ? { title: changes.title } : {}),
      ...(changes.description !== undefined ? { description: changes.description } : {}),
      ...(changes.completed !== undefined ? { completed: changes.completed } : {}),
    };

    try {
      const record = await this.prisma.task.update({ where: { id }, data });
      return TaskMapper.toDomain(record);
    } catch (error) {
      throw PrismaTaskRepository.translate(error, id);
    }
  }

  public async delete(id: string): Promise<void> {
    try {
      await this.prisma.task.delete({ where: { id } });
    } catch (error) {
      throw PrismaTaskRepository.translate(error, id);
    }
  }

  public async exists(id: string): Promise<boolean> {
    const found = await this.prisma.task.findUnique({ where: { id }, select: { id: true } });
    return found !== null;
  }

  /**
   * Known Prisma failures become domain errors; anything else is rethrown
   * untouched so it reaches the logged 500 path with its original stack.
   */
  private static translate(error: unknown, id: string): unknown {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === RECORD_NOT_FOUND) {
      return new TaskNotFoundError(id);
    }
    return error;
  }
}
