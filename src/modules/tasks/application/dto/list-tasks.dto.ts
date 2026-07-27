import type { SortDirection, TaskSortField } from '../../domain/repositories/task.repository.ts';
import type { TaskResponseDto } from './task-response.dto.ts';

export const DEFAULT_PAGE = 1;
export const DEFAULT_LIMIT = 20;
export const MAX_LIMIT = 100;

/**
 * Offset pagination. Cursor pagination scales better, but offset keeps the
 * reference implementation legible and is swappable behind the repository
 * interface when a module actually needs it.
 */
export interface ListTasksDto {
  readonly page?: number | undefined;
  readonly limit?: number | undefined;
  readonly completed?: boolean | undefined;
  readonly search?: string | undefined;
  readonly sortBy?: TaskSortField | undefined;
  readonly sortDirection?: SortDirection | undefined;
}

export interface ListTasksResult {
  readonly items: readonly TaskResponseDto[];
  readonly total: number;
  readonly page: number;
  readonly limit: number;
}
