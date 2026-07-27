import { TaskNotFoundError } from '../../domain/errors/task.errors.ts';
import type { TaskRepository } from '../../domain/repositories/task.repository.ts';
import type { UseCase } from '../interfaces/use-case.interface.ts';

export class DeleteTaskUseCase implements UseCase<string, void> {
  constructor(private readonly taskRepository: TaskRepository) {}

  public async execute(id: string): Promise<void> {
    const exists = await this.taskRepository.exists(id);

    if (!exists) {
      throw new TaskNotFoundError(id);
    }

    await this.taskRepository.delete(id);
  }
}
