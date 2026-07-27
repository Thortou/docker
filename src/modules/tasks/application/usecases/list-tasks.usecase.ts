import type {
  TaskFilter,
  TaskListOptions,
  TaskRepository,
} from '../../domain/repositories/task.repository.ts';
import {
  DEFAULT_LIMIT,
  DEFAULT_PAGE,
  MAX_LIMIT,
  type ListTasksDto,
  type ListTasksResult,
} from '../dto/list-tasks.dto.ts';
import { toTaskResponseList } from '../dto/task-response.dto.ts';
import type { UseCase } from '../interfaces/use-case.interface.ts';

export class ListTasksUseCase implements UseCase<ListTasksDto, ListTasksResult> {
  constructor(private readonly taskRepository: TaskRepository) {}

  public async execute(input: ListTasksDto): Promise<ListTasksResult> {
    // Clamp rather than trust. The Zod schema already bounds these, but the
    // use case must hold on its own — it is also called from tests and could
    // one day be called from a queue worker with no HTTP layer in front.
    const page = Math.max(1, input.page ?? DEFAULT_PAGE);
    const limit = Math.min(MAX_LIMIT, Math.max(1, input.limit ?? DEFAULT_LIMIT));

    const filter: TaskFilter = {
      ...(input.completed !== undefined ? { completed: input.completed } : {}),
      ...(input.search !== undefined && input.search.length > 0 ? { search: input.search } : {}),
    };

    const options: TaskListOptions = {
      skip: (page - 1) * limit,
      take: limit,
      sortBy: input.sortBy ?? 'createdAt',
      sortDirection: input.sortDirection ?? 'desc',
      ...(Object.keys(filter).length > 0 ? { filter } : {}),
    };

    const { items, total } = await this.taskRepository.findMany(options);

    return {
      items: toTaskResponseList(items),
      total,
      page,
      limit,
    };
  }
}
