import { Task } from '../../domain/entities/task.entity.ts';
import type { TaskRepository } from '../../domain/repositories/task.repository.ts';
import type { CreateTaskDto } from '../dto/create-task.dto.ts';
import { toTaskResponse, type TaskResponseDto } from '../dto/task-response.dto.ts';
import type { UseCase } from '../interfaces/use-case.interface.ts';

export class CreateTaskUseCase implements UseCase<CreateTaskDto, TaskResponseDto> {
  // Constructor injection of the *interface* — never the Prisma implementation.
  // This is the seam the unit tests use.
  constructor(private readonly taskRepository: TaskRepository) {}

  public async execute(input: CreateTaskDto): Promise<TaskResponseDto> {
    // The entity enforces its own invariants, so an invalid title throws here
    // and never reaches the database.
    const task = Task.create({
      title: input.title,
      description: input.description ?? null,
      completed: input.completed ?? false,
    });

    const created = await this.taskRepository.create(task);

    return toTaskResponse(created);
  }
}
