import type { Context } from 'hono';
import { Messages } from '@/shared/constants/messages.ts';
import { getValidated } from '@/shared/middleware/validate.middleware.ts';
import type { AppEnv } from '@/shared/types/hono.ts';
import { created, ok, paginated } from '@/shared/utils/response.ts';
import type { CreateTaskUseCase } from '../../application/usecases/create-task.usecase.ts';
import type { DeleteTaskUseCase } from '../../application/usecases/delete-task.usecase.ts';
import type { GetTaskUseCase } from '../../application/usecases/get-task.usecase.ts';
import type { ListTasksUseCase } from '../../application/usecases/list-tasks.usecase.ts';
import type { UpdateTaskUseCase } from '../../application/usecases/update-task.usecase.ts';
import {
  createTaskSchema,
  listTasksQuerySchema,
  taskIdParamSchema,
  updateTaskSchema,
} from '../validators/task.validators.ts';

export interface TaskUseCases {
  readonly createTask: CreateTaskUseCase;
  readonly getTask: GetTaskUseCase;
  readonly listTasks: ListTasksUseCase;
  readonly updateTask: UpdateTaskUseCase;
  readonly deleteTask: DeleteTaskUseCase;
}

/**
 * Thin by mandate.
 *
 * Every method does exactly three things: read the already-validated input,
 * call exactly one use case, hand the result to the response helper. There is
 * no branching, no error handling (the centralised handler owns that) and no
 * business rule anywhere in this file. If a method ever needs an `if`, the
 * logic belongs in a use case.
 */
export class TaskController {
  constructor(private readonly useCases: TaskUseCases) {}

  public create = async (c: Context<AppEnv>): Promise<Response> => {
    const dto = getValidated(c, 'json', createTaskSchema);
    const task = await this.useCases.createTask.execute(dto);

    return created(c, task, Messages.TASK_CREATED);
  };

  public list = async (c: Context<AppEnv>): Promise<Response> => {
    const query = getValidated(c, 'query', listTasksQuerySchema);
    const result = await this.useCases.listTasks.execute(query);

    return paginated(
      c,
      result.items,
      result.total,
      result.page,
      result.limit,
      Messages.TASKS_RETRIEVED,
    );
  };

  public getById = async (c: Context<AppEnv>): Promise<Response> => {
    const { id } = getValidated(c, 'param', taskIdParamSchema);
    const task = await this.useCases.getTask.execute(id);

    return ok(c, task, Messages.TASK_RETRIEVED);
  };

  public update = async (c: Context<AppEnv>): Promise<Response> => {
    const { id } = getValidated(c, 'param', taskIdParamSchema);
    const changes = getValidated(c, 'json', updateTaskSchema);
    const task = await this.useCases.updateTask.execute({ id, changes });

    return ok(c, task, Messages.TASK_UPDATED);
  };

  public remove = async (c: Context<AppEnv>): Promise<Response> => {
    const { id } = getValidated(c, 'param', taskIdParamSchema);
    await this.useCases.deleteTask.execute(id);

    return ok(c, { id }, Messages.TASK_DELETED);
  };
}
