import { Hono } from 'hono';
import { validate } from '@/shared/middleware/validate.middleware.ts';
import type { AppEnv } from '@/shared/types/hono.ts';
import type { TaskController } from '../controllers/task.controller.ts';
import {
  createTaskSchema,
  listTasksQuerySchema,
  taskIdParamSchema,
  updateTaskSchema,
} from '../validators/task.validators.ts';

/**
 * The tasks router. Mounted by `app.ts` at `/api/v1/tasks`, so the paths here
 * are relative and the module knows nothing about its own prefix.
 */
export function createTaskRoutes(controller: TaskController): Hono<AppEnv> {
  const router = new Hono<AppEnv>();

  // ---------------------------------------------------------------------
  // To require a JWT for every task endpoint, uncomment the two lines below.
  // Auth is deliberately off by default so the boilerplate runs end to end
  // without minting a token first.
  //
  // import { requireAuth } from '@/shared/middleware/auth.middleware.ts';
  // router.use('*', requireAuth());
  // ---------------------------------------------------------------------

  router.post('/', validate('json', createTaskSchema), controller.create);

  router.get('/', validate('query', listTasksQuerySchema), controller.list);

  router.get('/:id', validate('param', taskIdParamSchema), controller.getById);

  router.patch(
    '/:id',
    validate('param', taskIdParamSchema),
    validate('json', updateTaskSchema),
    controller.update,
  );

  router.delete('/:id', validate('param', taskIdParamSchema), controller.remove);

  return router;
}
