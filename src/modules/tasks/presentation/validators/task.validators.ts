import { z } from 'zod';
import {
  TASK_DESCRIPTION_MAX_LENGTH,
  TASK_TITLE_MAX_LENGTH,
} from '../../domain/entities/task.entity.ts';
import { DEFAULT_LIMIT, DEFAULT_PAGE, MAX_LIMIT } from '../../application/dto/list-tasks.dto.ts';
import type { CreateTaskDto } from '../../application/dto/create-task.dto.ts';
import type { UpdateTaskDto } from '../../application/dto/update-task.dto.ts';

/**
 * Zod schemas — the outermost edge of the application.
 *
 * All object schemas are `.strict()`: an unknown field is a 422, not something
 * silently dropped. That is what stops a client "setting" `id` or `createdAt`
 * and believing it worked.
 */

const titleSchema = z
  .string({ required_error: 'Title is required.', invalid_type_error: 'Title must be a string.' })
  .trim()
  .min(1, 'Title must not be empty.')
  .max(TASK_TITLE_MAX_LENGTH, `Title must be at most ${String(TASK_TITLE_MAX_LENGTH)} characters.`);

const descriptionSchema = z
  .string({ invalid_type_error: 'Description must be a string.' })
  .trim()
  .max(
    TASK_DESCRIPTION_MAX_LENGTH,
    `Description must be at most ${String(TASK_DESCRIPTION_MAX_LENGTH)} characters.`,
  )
  .nullable();

export const createTaskSchema = z
  .object({
    title: titleSchema,
    description: descriptionSchema.optional(),
    completed: z.boolean({ invalid_type_error: 'Completed must be a boolean.' }).optional(),
  })
  .strict('Unknown field. Only title, description and completed may be set.');

export const updateTaskSchema = z
  .object({
    title: titleSchema.optional(),
    description: descriptionSchema.optional(),
    completed: z.boolean({ invalid_type_error: 'Completed must be a boolean.' }).optional(),
  })
  .strict('Unknown field. Only title, description and completed may be updated.')
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Supply at least one field to update.',
  });

export const taskIdParamSchema = z
  .object({
    id: z.string().uuid('Task id must be a valid UUID.'),
  })
  .strict();

/**
 * Query strings are always strings, so booleans and numbers are coerced here
 * — and coercion is deliberately explicit rather than `z.coerce.boolean()`,
 * which treats the string "false" as `true`.
 */
export const listTasksQuerySchema = z
  .object({
    page: z.coerce
      .number({ invalid_type_error: 'Page must be a number.' })
      .int('Page must be an integer.')
      .min(1, 'Page must be at least 1.')
      .default(DEFAULT_PAGE),
    limit: z.coerce
      .number({ invalid_type_error: 'Limit must be a number.' })
      .int('Limit must be an integer.')
      .min(1, 'Limit must be at least 1.')
      .max(MAX_LIMIT, `Limit must be at most ${String(MAX_LIMIT)}.`)
      .default(DEFAULT_LIMIT),
    completed: z
      .enum(['true', 'false'], {
        invalid_type_error: 'Completed must be "true" or "false".',
        message: 'Completed must be "true" or "false".',
      })
      .transform((value) => value === 'true')
      .optional(),
    search: z.string().trim().min(1).max(200).optional(),
    sortBy: z.enum(['createdAt', 'updatedAt', 'title']).default('createdAt'),
    sortDirection: z.enum(['asc', 'desc']).default('desc'),
  })
  .strict();

/**
 * Compile-time proof that the schemas still match the application DTOs.
 *
 * The DTOs cannot be derived from these schemas — that would make the
 * application layer depend on presentation — so this assignment stands in for
 * that link. If either side drifts, the build fails here rather than at
 * runtime in a controller.
 */
type AssertAssignable<TTarget, TSource extends TTarget> = TSource;

export type _CreateContract = AssertAssignable<CreateTaskDto, z.infer<typeof createTaskSchema>>;
export type _UpdateContract = AssertAssignable<UpdateTaskDto, z.infer<typeof updateTaskSchema>>;
