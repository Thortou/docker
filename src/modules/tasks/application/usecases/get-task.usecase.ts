import { TaskNotFoundError } from '../../domain/errors/task.errors.ts';
import type { TaskRepository } from '../../domain/repositories/task.repository.ts';
import { toTaskResponse, type TaskResponseDto } from '../dto/task-response.dto.ts';
import type { UseCase } from '../interfaces/use-case.interface.ts';

export class GetTaskUseCase implements UseCase<string, TaskResponseDto> {
  constructor(private readonly taskRepository: TaskRepository) {}

  public async execute(id: string): Promise<TaskResponseDto> {
    const task = await this.taskRepository.findById(id);

    if (task === null) {
      throw new TaskNotFoundError(id);
    }

    return toTaskResponse(task);
  }
}
