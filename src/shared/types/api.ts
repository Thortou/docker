import type { ErrorDetail } from '@/shared/errors/app-error.ts';

/**
 * The two response shapes this API is allowed to emit. Every handler returns
 * the first; only the centralised error middleware returns the second.
 */

export interface SuccessResponse<TData> {
  readonly success: true;
  readonly message: string;
  readonly data: TData;
}

export interface ErrorResponse {
  readonly success: false;
  readonly message: string;
  readonly errors: readonly ErrorDetail[];
}

export type ApiResponse<TData> = SuccessResponse<TData> | ErrorResponse;

/** Offset pagination metadata returned alongside every collection. */
export interface PaginationMeta {
  readonly total: number;
  readonly page: number;
  readonly limit: number;
  readonly totalPages: number;
  readonly hasNextPage: boolean;
  readonly hasPreviousPage: boolean;
}

export interface PaginatedData<TItem> {
  readonly items: readonly TItem[];
  readonly pagination: PaginationMeta;
}

export function buildPaginationMeta(total: number, page: number, limit: number): PaginationMeta {
  const totalPages = limit > 0 ? Math.ceil(total / limit) : 0;
  return {
    total,
    page,
    limit,
    totalPages,
    hasNextPage: page < totalPages,
    hasPreviousPage: page > 1 && totalPages > 0,
  };
}
