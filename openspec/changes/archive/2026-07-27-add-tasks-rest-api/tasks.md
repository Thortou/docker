## 1. Project scaffolding and tooling

- [x] 1.1 Run `git init` (Husky requires a git repo) and add `.gitignore` covering `node_modules`, `dist`, `.env`, `*.log`, and Prisma generated output
- [x] 1.2 Create `package.json` with `"type": "module"`, dependencies (`hono`, `@prisma/client`, `zod`, `jose`) and dev dependencies (`prisma`, `typescript`, `@types/bun`, `eslint`, `typescript-eslint`, `@eslint/js`, `prettier`, `eslint-config-prettier`, `husky`, `lint-staged`)
- [x] 1.3 Add scripts: `dev`, `build`, `start`, `typecheck`, `lint`, `lint:fix`, `format`, `test`, `prisma:generate`, `prisma:migrate`, `prisma:deploy`, `prepare` (guarded `husky || true`)
- [x] 1.4 Create `tsconfig.json` with strict mode, `noUncheckedIndexedAccess`, `noImplicitOverride`, `exactOptionalPropertyTypes`, `verbatimModuleSyntax`, Bun types, and the `@/*` → `src/*` path alias
- [x] 1.5 Create `eslint.config.js` (flat config) with typescript-eslint recommended-type-checked, `no-explicit-any: error`, and `no-restricted-imports` rules enforcing layer boundaries (domain ⊅ application/infrastructure/presentation; application ⊅ infrastructure/`@prisma/client`; no cross-module imports)
- [x] 1.6 Create `.prettierrc`, `.prettierignore`, `.lintstagedrc.json`, and the Husky `pre-commit` hook running lint-staged
- [x] 1.7 Create `.env.example` with `DATABASE_URL`, `JWT_SECRET`, `PORT=3000`, `NODE_ENV`, `LOG_LEVEL`; create local `.env`
- [x] 1.8 Run `bun install` and confirm `bun run typecheck` and `bun run lint` both pass on the empty tree

## 2. Configuration and shared kernel

- [x] 2.1 Implement `src/config/env.ts`: Zod schema over `process.env` (`JWT_SECRET` min 32 chars, `PORT` coerced to number), parsed once, exported frozen; fail fast with every error listed and a non-zero exit
- [x] 2.2 Implement `src/config/index.ts` re-exporting the typed config object
- [x] 2.3 Implement `src/shared/constants/http-status.ts` and `src/shared/constants/messages.ts`
- [x] 2.4 Implement `src/shared/errors/app-error.ts` (abstract `AppError` with `statusCode`, `code`, `message`, `details`) and `src/shared/errors/http-errors.ts` (`ValidationError` 422, `UnauthorizedError` 401, `ForbiddenError` 403, `NotFoundError` 404, `ConflictError` 409, `InternalError` 500)
- [x] 2.5 Implement `src/shared/types/api.ts` (`SuccessResponse`, `ErrorResponse`, `ErrorDetail`, `PaginationMeta`) and `src/shared/types/hono.ts` declaring the typed Hono context variable map (`requestId`, `auth`, validated payloads)
- [x] 2.6 Implement `src/shared/logger/logger.ts`: structured JSON logger with level filtering from `LOG_LEVEL` and a `child({ requestId })` binding
- [x] 2.7 Implement `src/shared/utils/response.ts` with `ok()` and `paginated()` success-envelope helpers
- [x] 2.8 Implement `src/shared/middleware/request-id.middleware.ts` (reuse inbound `x-request-id`, else generate; echo on response, set on context)
- [x] 2.9 Implement `src/shared/middleware/request-logger.middleware.ts` logging method, path, status, duration, and request id on completion
- [x] 2.10 Implement `src/shared/middleware/error-handler.ts`: `onError` mapping `AppError` → envelope, `HTTPException` → its status, unknown → logged 500 with generic message; plus a `notFound` handler using the same envelope
- [x] 2.11 Implement `src/shared/middleware/validate.middleware.ts`: generic Zod validator for `json` / `param` / `query` that throws `ValidationError` with per-field details and stores the parsed value on the typed context

## 3. Database layer

- [x] 3.1 Create `prisma/schema.prisma` with the PostgreSQL datasource, client generator, and the `Task` model (uuid id, `VarChar(200)` title, nullable text description, `completed` default false, `created_at`/`updated_at` mapped, indexes on `createdAt desc` and `completed`, `@@map("tasks")`)
- [x] 3.2 Run `bun run prisma:generate` and verify the client type-checks
- [x] 3.3 Start a local Postgres, run `prisma migrate dev --name init`, and commit the generated migration under `prisma/migrations/`
- [x] 3.4 Implement `src/shared/database/prisma.ts`: single client instance cached on `globalThis` outside production, with `connectDatabase()` and `disconnectDatabase()` helpers
- [x] 3.5 Add `prisma/seed.ts` plus its `package.json` seed hook inserting a couple of sample tasks

## 4. Authentication

- [x] 4.1 Implement `src/shared/auth/token.service.ts` using `jose`: `sign(payload)` (HS256, `sub`/`iat`/`exp`) and `verify(token)` returning typed claims, throwing `UnauthorizedError` on bad signature or expiry
- [x] 4.2 Implement `src/shared/auth/auth.types.ts` defining `JwtPayload` and `AuthenticatedPrincipal`
- [x] 4.3 Implement `src/shared/middleware/auth.middleware.ts` as a `requireAuth(tokenService)` factory: parse `Authorization: Bearer <token>`, verify, set the typed principal on context, throw `UnauthorizedError` on missing/malformed/invalid token
- [x] 4.4 Add `bun test` coverage for the token service (round-trip, tampered signature, expired token) and the middleware (valid, missing header, malformed header, invalid token)

## 5. Tasks module — domain

- [x] 5.1 Implement `src/modules/tasks/domain/entities/task.entity.ts`: private constructor, `Task.create()` enforcing title invariants, `Task.reconstitute()` for persisted rows, immutable `markCompleted()` / `update()` returning new instances
- [x] 5.2 Implement `src/modules/tasks/domain/errors/task.errors.ts` (`TaskNotFoundError` extending `NotFoundError`, `InvalidTaskTitleError` extending `ValidationError`)
- [x] 5.3 Implement `src/modules/tasks/domain/repositories/task.repository.ts`: the `TaskRepository` interface (`create`, `findById`, `findMany`, `count`, `update`, `delete`) plus its `TaskFilter` / `TaskListOptions` types, expressed only in domain types

## 6. Tasks module — application

- [x] 6.1 Implement `src/modules/tasks/application/dto/` — `create-task.dto.ts`, `update-task.dto.ts`, `list-tasks.dto.ts`, and `task-response.dto.ts` with a `toTaskResponse(task)` mapper emitting ISO-8601 timestamps
- [x] 6.2 Implement `src/modules/tasks/application/interfaces/use-case.interface.ts` (generic `UseCase<TInput, TOutput>` with `execute`)
- [x] 6.3 Implement `create-task.usecase.ts` — build the entity, persist, return the response DTO
- [x] 6.4 Implement `get-task.usecase.ts` — fetch by id, throw `TaskNotFoundError` when absent
- [x] 6.5 Implement `list-tasks.usecase.ts` — apply filter/pagination, return items plus pagination metadata
- [x] 6.6 Implement `update-task.usecase.ts` — load, apply the partial update through the entity, persist, return the DTO
- [x] 6.7 Implement `delete-task.usecase.ts` — verify existence and delete
- [x] 6.8 Confirm every use case takes `TaskRepository` via constructor injection and imports nothing from infrastructure or presentation

## 7. Tasks module — infrastructure

- [x] 7.1 Implement `src/modules/tasks/infrastructure/prisma/task.mapper.ts` translating Prisma records ↔ domain entities in both directions
- [x] 7.2 Implement `src/modules/tasks/infrastructure/repositories/prisma-task.repository.ts` implementing `TaskRepository`, building Prisma inputs explicitly (omitting undefined keys for `exactOptionalPropertyTypes`)
- [x] 7.3 Run `findMany` and `count` inside `prisma.$transaction([...])` so the page and total are consistent
- [x] 7.4 Map `PrismaClientKnownRequestError` `P2025` to `TaskNotFoundError`; rethrow unknown codes so they reach the logged 500 path

## 8. Tasks module — presentation and wiring

- [x] 8.1 Implement `src/modules/tasks/presentation/validators/task.validators.ts`: strict Zod schemas for create, partial-with-`refine` update, UUID param, and list query (`page`/`limit` bounds, optional `completed`)
- [x] 8.2 Implement `src/modules/tasks/presentation/controllers/task.controller.ts`: five thin methods, each reading validated input, calling exactly one injected use case, and returning via the response helper — no business logic
- [x] 8.3 Implement `src/modules/tasks/presentation/routes/task.routes.ts` binding `POST /`, `GET /`, `GET /:id`, `PATCH /:id`, `DELETE /:id` with their validators, plus a commented `requireAuth` line showing how to guard the router
- [x] 8.4 Implement `src/modules/tasks/tasks.module.ts` as the composition root: instantiate `PrismaTaskRepository`, inject it into all five use cases, construct the controller, return the router
- [x] 8.5 Implement `src/app.ts`: create the Hono app, attach request-id/logger/CORS middleware, register `GET /health`, mount the tasks router at `/api/v1/tasks`, and register the `onError` and `notFound` handlers
- [x] 8.6 Implement `src/server.ts`: validate config, connect the database, start the Bun server on `PORT`, and handle `SIGINT`/`SIGTERM` by closing the server and disconnecting Prisma

## 9. Testing

- [x] 9.1 Implement `tests/fakes/in-memory-task.repository.ts` — a full `TaskRepository` implementation backed by a `Map`, with a switch to force failures
- [x] 9.2 Write `tests/modules/tasks/create-task.usecase.test.ts` covering: persists a valid task, defaults `completed` to `false`, generates an id and timestamps, rejects a blank title, rejects a title over 200 chars, and propagates repository failures
- [x] 9.3 Add unit tests for the remaining use cases (`GetTask`, `ListTasks`, `UpdateTask`, `DeleteTask`) against the same fake, including the not-found paths
- [x] 9.4 Add a `Task` entity test covering the invariants and immutable transitions
- [x] 9.5 Run `bun test` with no database or Docker running and confirm the whole suite passes

## 10. Docker and Compose

- [x] 10.1 Write `.dockerignore` excluding `node_modules`, `.git`, `.env`, `dist`, and test/planning directories
- [x] 10.2 Write the multi-stage `Dockerfile`: `deps` (`bun install --frozen-lockfile`) → `build` (`prisma generate`, `bun build --target=bun --outdir dist`) → `runtime` on `oven/bun:1-alpine` running as non-root, copying `dist`, `prisma/`, and the generated Prisma client explicitly
- [x] 10.3 Add the entrypoint that runs `prisma migrate deploy` before starting the server
- [x] 10.4 Write `docker-compose.yml` with a `postgres:16-alpine` service (named volume, `pg_isready` healthcheck, env-driven credentials) and the API service (`depends_on: condition: service_healthy`, port mapping, env from `.env`)
- [x] 10.5 Verify `docker compose up --build` on a clean volume: Postgres becomes healthy, migrations apply, `GET /health` returns 200
- [x] 10.6 Verify data persists across `docker compose down` / `up` without `-v`

## 11. Verification and documentation

- [x] 11.1 Run `bun run typecheck`, `bun run lint`, and `bun test` — all must pass with zero errors and no `any` in source
- [x] 11.2 Exercise all five endpoints end-to-end against the running stack and confirm the success and failure envelopes match the specs exactly, including 422 field errors and 404 shapes
- [x] 11.3 Verify a request with an invalid UUID param 422s before any database query, and that an unknown route returns the failure envelope
- [x] 11.4 Confirm the pre-commit hook blocks a lint-failing staged file and auto-formats an unformatted one
- [x] 11.5 Write `README.md` with the complete folder tree, prerequisites, env var table, local and Docker run instructions, the endpoint reference with `curl` examples, a JWT-usage example, and the "add a new module" recipe
- [x] 11.6 Update `CLAUDE.md`: replace the "no application code yet" section with the real stack, architecture rules, and build/lint/test commands
- [x] 11.7 Populate the `context:` block in `openspec/config.yaml` with the chosen stack and conventions
- [x] 11.8 Run `openspec validate add-tasks-rest-api` and confirm it passes
