# Deployment Tooling Specification

## Purpose

Containerization and developer tooling: the container image, the Docker Compose topology, package scripts, strict TypeScript configuration, lint/format/pre-commit enforcement, unit tests, and run documentation.

## Requirements

### Requirement: Container image

The repository SHALL provide a multi-stage `Dockerfile` based on an official Bun image that installs dependencies with a frozen lockfile, generates the Prisma client, builds the application, and produces a runtime stage containing only what is needed to run. The container SHALL run as a non-root user and expose the configured port.

#### Scenario: Image builds

- **WHEN** `docker build` runs against the repository root
- **THEN** the build completes and the resulting image starts the API with no source-only dev dependencies required at runtime

#### Scenario: Non-root runtime

- **WHEN** the container is inspected while running
- **THEN** the application process is owned by a non-root user

#### Scenario: Build context is pruned

- **WHEN** the image is built
- **THEN** `.dockerignore` excludes `node_modules`, `.git`, `.env`, and build output from the context

### Requirement: Docker Compose topology

The repository SHALL provide a `docker-compose.yml` defining the Bun API service and a PostgreSQL service. Postgres SHALL declare a healthcheck and persist data in a named volume; the API SHALL wait for Postgres to report healthy, read its configuration from the environment, and apply migrations before serving traffic.

#### Scenario: Stack starts from scratch

- **WHEN** `docker compose up` runs on a machine with no prior volumes
- **THEN** Postgres becomes healthy, the API applies migrations, and `GET /health` returns HTTP 200

#### Scenario: Data survives restart

- **WHEN** the stack is stopped and started again without removing volumes
- **THEN** previously created tasks are still present

#### Scenario: API waits for the database

- **WHEN** the API container starts before Postgres is accepting connections
- **THEN** it does not start serving until the database dependency reports healthy

### Requirement: Package scripts

`package.json` SHALL define scripts covering development with watch mode, production build, production start, Prisma client generation, migration in development, migration deploy, linting, formatting, type checking, and tests.

#### Scenario: Documented commands work

- **WHEN** a developer runs `bun install`, `bun dev`, `bun run build`, `bun start`, `bun run prisma:generate`, `bun run prisma:migrate`, and `bun test`
- **THEN** each command performs its documented function without further arguments

### Requirement: Strict TypeScript configuration

The project SHALL compile under TypeScript strict mode with `noUncheckedIndexedAccess`, `noImplicitOverride`, and `exactOptionalPropertyTypes` enabled. The `any` type SHALL NOT appear in source, enforced by lint rules.

#### Scenario: Type check passes

- **WHEN** the type-check script runs over the whole project
- **THEN** it exits zero with no errors

#### Scenario: Explicit any rejected

- **WHEN** a source file introduces an explicit `any`
- **THEN** the lint run fails

### Requirement: Lint, format, and pre-commit enforcement

The project SHALL configure ESLint with the TypeScript plugin, Prettier for formatting, Husky for a pre-commit hook, and lint-staged so that staged files are linted and formatted before a commit is accepted.

#### Scenario: Offending commit blocked

- **WHEN** a commit is attempted with a staged file that fails lint
- **THEN** the pre-commit hook fails and the commit is rejected

#### Scenario: Formatting applied automatically

- **WHEN** a commit is attempted with a staged file that is merely unformatted
- **THEN** lint-staged formats it in place and includes the formatted content in the commit

### Requirement: Unit tests for the CreateTask use case

The project SHALL include Bun Test unit tests for the `CreateTask` use case executed against an in-memory `TaskRepository` fake, with no database required.

#### Scenario: Test suite runs without infrastructure

- **WHEN** `bun test` runs with no database or Docker available
- **THEN** the `CreateTask` tests execute and pass

#### Scenario: Coverage of success and failure paths

- **WHEN** the `CreateTask` test suite runs
- **THEN** it asserts persistence of a valid task, rejection of an invalid title, defaulting of `completed` to `false`, and propagation of repository failures

### Requirement: Run documentation

The repository SHALL include a `README.md` documenting the folder tree, prerequisites, environment variables, local run instructions, Docker Compose instructions, and the API endpoint reference. An `.env.example` SHALL list every required variable.

#### Scenario: New developer onboarding

- **WHEN** a developer follows the README from a clean checkout
- **THEN** they can start the stack and successfully call every documented endpoint without consulting source code
