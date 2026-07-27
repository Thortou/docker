import { EmptyTaskUpdateError, TaskNotFoundError } from '../../domain/errors/task.errors.ts';
import type { TaskRepository } from '../../domain/repositories/task.repository.ts';
import { toTaskResponse, type TaskResponseDto } from '../dto/task-response.dto.ts';
import type { UpdateTaskDto } from '../dto/update-task.dto.ts';
import type { UseCase } from '../interfaces/use-case.interface.ts';

export interface UpdateTaskInput {
  readonly id: string;
  readonly changes: UpdateTaskDto;
}

export class UpdateTaskUseCase implements UseCase<UpdateTaskInput, TaskResponseDto> {
  constructor(private readonly taskRepository: TaskRepository) {}

  public async execute({ id, changes }: UpdateTaskInput): Promise<TaskResponseDto> {
    if (Object.keys(changes).length === 0) {
      throw new EmptyTaskUpdateError();
    }

    const existing = await this.taskRepository.findById(id);
    if (existing === null) {
      throw new TaskNotFoundError(id);
    }

    // Route the change through the entity so invariants are enforced on
    // update, not just on create. This throws before we touch the database.
    const updated = existing.update(changes);

    const persisted = await this.taskRepository.update(id, {
      title: updated.title,
      description: updated.description,
      completed: updated.completed,
    });

    return toTaskResponse(persisted);
  }
}
