## Why

This repository has no application code — only OpenSpec scaffolding. We need a production-ready REST API boilerplate that future services in this project can be cloned from, with the architectural decisions (layering, DI, error contract, containerization) settled once rather than re-litigated per feature. The `tasks` module serves as the reference implementation that demonstrates the pattern end-to-end.

## What Changes

- Bootstrap a Bun + TypeScript + Hono HTTP service with strict compiler settings and no `any`.
- Introduce **feature-based Clean Architecture**: `src/config`, `src/shared`, and `src/modules/<feature>` split into `domain` / `application` / `infrastructure` / `presentation` layers, with dependencies pointing inward only.
- Add PostgreSQL persistence via Prisma, with a `Task` model (`id` uuid, `title`, `description`, `completed`, `createdAt`, `updatedAt`) and a generated initial migration.
- Implement the `tasks` CRUD surface: `POST /tasks`, `GET /tasks`, `GET /tasks/:id`, `PATCH /tasks/:id`, `DELETE /tasks/:id`.
- Define a `TaskRepository` domain interface and a `PrismaTaskRepository` infrastructure implementation; Prisma models are mapped to domain entities and never leak past the infrastructure layer.
- Implement five use cases — `CreateTask`, `GetTask`, `ListTasks`, `UpdateTask`, `DeleteTask` — each receiving its repository through constructor injection, wired in a per-module composition root.
- Add Zod validation at the presentation boundary (body, params, query) producing structured field errors.
- Establish a uniform envelope: `{ success, message, data }` on success and `{ success, message, errors }` on failure, produced by a centralized error middleware over a typed `AppError` hierarchy.
- Add modular JWT authentication middleware (sign/verify helpers plus a route-attachable guard) that is available but not forcibly applied to the tasks routes.
- Add a structured logger, request-id/request-logging middleware, and a `/health` endpoint.
- Add environment configuration validated at startup with Zod (`DATABASE_URL`, `JWT_SECRET`, `PORT`, plus `NODE_ENV`/log level).
- Add Docker packaging: multi-stage `Dockerfile` and a `docker-compose.yml` running the Bun API alongside PostgreSQL with a healthcheck and named volume.
- Add code-quality tooling: ESLint, Prettier, Husky, lint-staged, and Bun Test with unit tests for the `CreateTask` use case against an in-memory repository fake.

## Capabilities

### New Capabilities

- `api-foundation`: HTTP application bootstrap, environment configuration, response envelope, centralized error handling, logging, and health check.
- `task-management`: The task domain entity, repository contract, CRUD use cases, and REST endpoints with validation.
- `authentication`: Modular JWT signing/verification and a route-level auth guard that populates an authenticated request context.
- `persistence`: PostgreSQL/Prisma schema, migration, client lifecycle, and the domain↔persistence mapping boundary.
- `deployment-tooling`: Docker image, Docker Compose topology, package scripts, and code-quality/test tooling.

### Modified Capabilities

None — this is the first change in the repository.

## Impact

- **New code**: entire `src/` tree, `prisma/`, `tests/`.
- **New config files**: `package.json`, `tsconfig.json`, `eslint.config.js`, `.prettierrc`, `.husky/`, `.lintstagedrc`, `.env.example`, `.dockerignore`, `.gitignore`.
- **New infrastructure**: `Dockerfile`, `docker-compose.yml`; requires Docker and a PostgreSQL 16 container locally.
- **New dependencies**: `hono`, `@prisma/client`, `prisma`, `zod`, `jose` (JWT), plus dev tooling (`typescript`, `eslint`, `typescript-eslint`, `prettier`, `husky`, `lint-staged`, `@types/bun`).
- **APIs introduced**: `GET /health`, and `/tasks` CRUD under an `/api/v1` prefix.
- **Docs**: `README.md` with folder tree and run instructions; `CLAUDE.md` updated with real build/lint/test commands.
