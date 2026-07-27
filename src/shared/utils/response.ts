import type { Context } from 'hono';
import type { ContentfulStatusCode } from 'hono/utils/http-status';
import { HttpStatus } from '@/shared/constants/http-status.ts';
import {
  buildPaginationMeta,
  type PaginatedData,
  type SuccessResponse,
} from '@/shared/types/api.ts';

/**
 * The only sanctioned way to produce a success body. Failure bodies are
 * produced exclusively by the error middleware, so the envelope contract
 * cannot drift handler by handler.
 */
export function ok<TData>(
  c: Context,
  data: TData,
  message: string,
  status: ContentfulStatusCode = HttpStatus.OK,
): Response {
  const body: SuccessResponse<TData> = { success: true, message, data };
  return c.json(body, status);
}

export function created<TData>(c: Context, data: TData, message: string): Response {
  return ok(c, data, message, HttpStatus.CREATED);
}

/**
 * Collection responses. `data` holds both the page and its metadata so
 * clients never have to guess where the total lives.
 */
export function paginated<TItem>(
  c: Context,
  items: readonly TItem[],
  total: number,
  page: number,
  limit: number,
  message: string,
): Response {
  const data: PaginatedData<TItem> = {
    items,
    pagination: buildPaginationMeta(total, page, limit),
  };
  return ok(c, data, message);
}
