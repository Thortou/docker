# Task Management Specification

## Purpose

The tasks reference feature: the task domain entity and repository contract, the create/retrieve/list/update/delete use cases and endpoints, and the layering constraints that keep controllers, DTOs, and module boundaries clean.

## Requirements

### Requirement: Task domain entity

The system SHALL model a task as a domain entity with `id` (UUID), `title`, `description` (nullable), `completed` (boolean), `createdAt`, and `updatedAt`. The entity SHALL enforce its own invariants and SHALL NOT depend on Prisma, Hono, or any framework type.

#### Scenario: Entity enforces title invariant

- **WHEN** a task entity is constructed with a blank title or a title longer than 200 characters
- **THEN** construction fails with a domain validation error

#### Scenario: Completion state transition

- **WHEN** an existing task is marked complete
- **THEN** the entity returns a task whose `completed` is `true` and whose `updatedAt` reflects the change

### Requirement: Task repository contract

The domain layer SHALL define a `TaskRepository` interface with `create`, `findById`, `findMany`, `update`, `delete`, and `count` operations expressed entirely in domain types. All persistence access SHALL go through this interface; use cases SHALL NOT import Prisma.

#### Scenario: Use case depends only on the interface

- **WHEN** a use case is constructed
- **THEN** it receives a `TaskRepository` through its constructor and never references a concrete implementation

#### Scenario: Repository is substitutable

- **WHEN** an in-memory implementation of `TaskRepository` is supplied instead of the Prisma one
- **THEN** every use case behaves identically without modification

### Requirement: Create a task

The system SHALL create a task from a validated DTO containing `title` and optional `description`, defaulting `completed` to `false`, and SHALL return the created task.

#### Scenario: Valid creation request

- **WHEN** `POST /api/v1/tasks` is called with a valid title
- **THEN** the response is HTTP 201 with the success envelope containing the created task, including a generated UUID `id`, `completed: false`, and timestamps

#### Scenario: Missing title

- **WHEN** `POST /api/v1/tasks` is called without a `title`
- **THEN** the response is HTTP 422 with an `errors` entry for the `title` field, and no task is persisted

#### Scenario: Unknown fields rejected

- **WHEN** the request body contains fields outside the create DTO, such as `id` or `createdAt`
- **THEN** the response is HTTP 422 and the extra fields are never written

### Requirement: Retrieve a task by id

The system SHALL return a single task by its UUID.

#### Scenario: Task exists

- **WHEN** `GET /api/v1/tasks/:id` is called with the id of an existing task
- **THEN** the response is HTTP 200 with the task in the success envelope

#### Scenario: Task does not exist

- **WHEN** `GET /api/v1/tasks/:id` is called with a well-formed UUID that matches no task
- **THEN** the response is HTTP 404 with `success: false` and a task-not-found message

#### Scenario: Malformed id

- **WHEN** the `:id` path parameter is not a valid UUID
- **THEN** the response is HTTP 422 and the repository is never queried

### Requirement: List tasks

The system SHALL return a paginated list of tasks supporting `page`, `limit`, and an optional `completed` filter, sorted by `createdAt` descending by default.

#### Scenario: Default listing

- **WHEN** `GET /api/v1/tasks` is called with no query parameters
- **THEN** the response is HTTP 200 containing the first page of tasks and pagination metadata with total count, page, limit, and total pages

#### Scenario: Filter by completion

- **WHEN** `GET /api/v1/tasks?completed=true` is called
- **THEN** only completed tasks are returned and the total count reflects the filter

#### Scenario: Limit bounds enforced

- **WHEN** a `limit` above the allowed maximum or below 1 is requested
- **THEN** the response is HTTP 422 identifying the `limit` parameter

### Requirement: Update a task

The system SHALL apply a partial update to an existing task from a DTO permitting `title`, `description`, and `completed`, leaving omitted fields unchanged.

#### Scenario: Partial update succeeds

- **WHEN** `PATCH /api/v1/tasks/:id` is called with only `completed: true`
- **THEN** the response is HTTP 200 with the updated task, its other fields unchanged and `updatedAt` advanced

#### Scenario: Update of a missing task

- **WHEN** `PATCH /api/v1/tasks/:id` targets an id that does not exist
- **THEN** the response is HTTP 404 with `success: false`

#### Scenario: Empty update payload

- **WHEN** `PATCH /api/v1/tasks/:id` is called with an empty object
- **THEN** the response is HTTP 422 stating that at least one field must be supplied

### Requirement: Delete a task

The system SHALL delete an existing task by id.

#### Scenario: Deletion succeeds

- **WHEN** `DELETE /api/v1/tasks/:id` targets an existing task
- **THEN** the response is HTTP 200 with the success envelope and the task is no longer retrievable

#### Scenario: Deletion of a missing task

- **WHEN** `DELETE /api/v1/tasks/:id` targets an id that does not exist
- **THEN** the response is HTTP 404 with `success: false`

### Requirement: Controllers contain no business logic

Presentation controllers SHALL only parse validated input, invoke exactly one use case, and map the result into the response envelope. Business rules, persistence access, and cross-entity coordination SHALL live in use cases and the domain layer.

#### Scenario: Controller delegates

- **WHEN** any tasks controller method executes
- **THEN** it performs no conditional business logic and calls a single injected use case

### Requirement: Domain entities are never exposed raw

HTTP responses SHALL contain response DTOs mapped from domain entities. Prisma model objects SHALL NOT cross the infrastructure boundary and SHALL NOT be serialized to clients.

#### Scenario: Response shape is a DTO

- **WHEN** a task is returned from any endpoint
- **THEN** the payload is the task response DTO with serialized ISO-8601 timestamps, containing no Prisma-specific fields or internal columns

### Requirement: Module independence

The tasks module SHALL NOT import from another feature module. Shared behavior SHALL be reached only through `src/shared` or `src/config`.

#### Scenario: Cross-module import attempted

- **WHEN** the linter runs over a file in `src/modules/tasks` importing from another module directory
- **THEN** the lint run fails with an import-boundary violation
