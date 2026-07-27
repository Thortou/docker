## Context

The repository is empty apart from OpenSpec scaffolding. We are laying the first stone: a Bun + Hono + Prisma REST service organised as feature-based Clean Architecture, with a `tasks` module as the reference feature. Because every later feature will be copied from this shape, the layering rules, DI wiring, error contract, and container topology matter more than the tasks CRUD itself.

Constraints that shape the design:

- Bun is both the runtime and the test runner/bundler — no ts-node, no Jest, no Nodemon.
- Prisma's client is generated code that only works inside the infrastructure layer; keeping it out of domain/application is the main boundary we must actively defend.
- Strict TypeScript with no `any`, so every boundary needs an explicit type — including Hono's context variables and Zod-inferred DTOs.
- No git repository exists yet, which affects how Husky is set up.

## Goals / Non-Goals

**Goals:**

- A dependency graph that points strictly inward: presentation → application → domain, with infrastructure depending on domain and nothing depending on infrastructure except the composition root.
- One place to add a feature (`src/modules/<name>`) with zero edits to existing modules other than one mount line in `app.ts`.
- A single, uniform response envelope for success and failure, produced centrally rather than per handler.
- Authentication that is present, tested, and attachable, but not imposed on the tasks routes.
- `docker compose up` on a clean machine yields a working API against a fresh migrated database.
- The project type-checks, lints, and passes `bun test` with no database present.

**Non-Goals:**

- User registration/login endpoints, refresh tokens, password storage, or a `users` table. The change delivers JWT *verification* plumbing and a signing helper, not an identity provider.
- Authorization beyond "a valid token is present" — no roles, scopes, or per-resource ownership.
- Task ownership (`userId` on tasks). Adding it later is a migration plus a repository filter; wiring it now would require the user model we are explicitly deferring.
- A DI container library, event bus, CQRS read models, or multi-tenancy.
- Integration/E2E tests against a live database, rate limiting, and OpenAPI generation — all natural follow-ups, none required here.

## Decisions

### Layering and dependency direction

Each module is four directories:

- `domain/` — entity, repository interface, module-specific errors. Zero third-party imports.
- `application/` — DTOs, use cases, port interfaces. Imports domain only.
- `infrastructure/` — Prisma repository implementation and mapper. Imports domain (to satisfy the interface) and Prisma.
- `presentation/` — controllers, routes, Zod validators. Imports application and shared.

**Rationale:** the value of Clean Architecture here is testability of use cases without a database, which `bun test` gets for free once the repository is an interface. **Alternative considered:** flat `service.ts` + `controller.ts` per feature — less ceremony, but it puts Prisma calls inside services and makes the "never expose the Prisma model" rule unenforceable. Given the stated enterprise-scalability goal, the extra layer is the point.

Enforcement is via ESLint `no-restricted-imports` path patterns rather than convention alone: domain may not import from `application|infrastructure|presentation`, application may not import `infrastructure` or `@prisma/client`, and no module may import `src/modules/<other>`.

### Manual composition root over a DI container

Each module exposes `src/modules/tasks/tasks.module.ts` that instantiates the Prisma repository, injects it into the five use cases, builds the controller, and returns the router. `app.ts` calls it once.

**Rationale:** constructor injection with a hand-written factory gives full type safety, zero runtime reflection, and no decorator/`emitDecoratorMetadata` requirement — which matters because Bun's transpiler and `tsyringe`-style containers interact poorly. **Alternatives considered:** `tsyringe`/`inversify` (needs `reflect-metadata` and experimental decorators, adds startup cost, obscures the graph for a graph this small); a global singleton registry (hidden dependencies, hostile to tests). The factory is ~20 lines and is itself the documentation of the module's wiring.

### Entity design: private constructor with static factories

`Task` uses a private constructor plus `Task.create(props)` for new tasks and `Task.reconstitute(props)` for rows loaded from the database. Invariant checks (title non-blank, ≤200 chars) live in `create`; `reconstitute` trusts persisted data. Mutations return new instances rather than mutating in place.

**Rationale:** without a private constructor there is no way to guarantee validation ran, and validating on reconstitute would make an old bad row un-loadable and un-fixable. **Trade-off:** two factories is mild boilerplate; the alternative — validating in the use case — spreads a domain rule across every call site.

### Zod at the edge, plain types inside

Zod schemas live in `presentation/validators`. Request DTO *types* in `application/dto` are declared as plain interfaces, not `z.infer` of a presentation schema — otherwise application would depend on presentation and invert the arrow. A small `zValidator`-style middleware wraps Zod parsing, converts `ZodError` into `ValidationError` (422) with `errors: [{ field, message }]`, and stores the parsed value on the Hono context under a typed key.

**Rationale:** keeps the application layer framework-agnostic while still getting one-line validation per route. **Alternative considered:** `@hono/zod-validator` — nearly the same, but its error shape is not our envelope, so we would be post-processing it anyway; a ~30-line local middleware is clearer and keeps the error contract in one place.

**Note on `PATCH`:** the update schema is `.partial()` plus a `.refine()` requiring at least one key, and uses `.strict()` so unknown fields 422 rather than being silently dropped. All create/update schemas use `.strict()`.

### Error model

`AppError` (abstract) carries `statusCode`, `code`, `message`, and optional `details: ErrorDetail[]`. Concrete shared subclasses: `ValidationError` (422), `UnauthorizedError` (401), `ForbiddenError` (403), `NotFoundError` (404), `ConflictError` (409), `InternalError` (500). Module-specific errors (`TaskNotFoundError`, `InvalidTaskTitleError`) extend the shared ones and live in `modules/tasks/domain/errors`.

A single `onError` handler on the Hono app: `AppError` → its status and the failure envelope; `HTTPException` → its status; anything else → log with stack, respond 500 with a generic message. `notFound` handler returns the same envelope. Nothing else in the codebase writes an error response.

**Rationale:** one mapping table means the response contract cannot drift. **Trade-off:** domain errors carrying HTTP status codes is a purity violation (the domain "knows" about HTTP). The alternative — a translation table in presentation mapping error classes to statuses — is purer but adds a file that must be updated in lockstep with every new error. For a boilerplate meant to be copied, the coupling is worth the reduced ceremony; the status lives on the shared base classes, so domain errors only pick a *category*.

### JWT via `jose`

`jose` for signing/verification, HS256, secret from validated config.

**Rationale:** `jsonwebtoken` is callback-first, CJS, depends on Node crypto internals, and ships no types; `jose` is ESM, typed, promise-based, and works on Bun's Web Crypto. The auth middleware is a Hono middleware factory `requireAuth(tokenService)` returning a handler — attachable per-router or per-route, never global — that sets `c.set('auth', principal)`. The context variable map is declared once in `shared/types` so `c.get('auth')` is typed without casts.

Password hashing, when a user module arrives, will use `Bun.password` (argon2id built in) — noted here so the follow-up does not reach for `bcrypt`.

### Prisma client lifecycle

A single client in `shared/database/prisma.ts`, cached on `globalThis` in non-production to survive `--watch` reloads. `server.ts` registers `SIGINT`/`SIGTERM` handlers that stop the Hono server and `await prisma.$disconnect()`.

Repository methods catch `Prisma.PrismaClientKnownRequestError` and map `P2025` (record not found) to `TaskNotFoundError`; unknown codes are rethrown to reach the 500 path with a full log. `findMany` + `count` for the list endpoint run inside `prisma.$transaction([...])` so the total is consistent with the page.

### Schema and migration

```prisma
model Task {
  id          String   @id @default(uuid()) @db.Uuid
  title       String   @db.VarChar(200)
  description String?  @db.Text
  completed   Boolean  @default(false)
  createdAt   DateTime @default(now()) @map("created_at")
  updatedAt   DateTime @updatedAt @map("updated_at")

  @@index([createdAt(sort: Desc)])
  @@index([completed])
  @@map("tasks")
}
```

Snake_case column names via `@map` (Postgres convention) with camelCase in TS. `@default(uuid())` generates client-side, which keeps the entity able to know its id before insert. The migration is generated with `prisma migrate dev --name init` and checked in; deploys use `migrate deploy`.

### Response envelope helpers

`shared/utils/response.ts` exports `ok(c, data, message, status)` and `paginated(c, items, meta, message)`. Failure envelopes are only ever produced by the error handler. Response DTO mapping (`Task` → `TaskResponseDto` with ISO-8601 strings) lives in `application/dto/task-response.dto.ts` as a `toTaskResponse(task)` function.

### Docker topology

Multi-stage Dockerfile: `deps` (`bun install --frozen-lockfile`) → `build` (`prisma generate`, `bun build --target=bun --outdir dist`) → `runtime` (`oven/bun:1-alpine`, non-root `bun` user, copies `dist`, `prisma/`, and the generated client). Compose runs `postgres:16-alpine` with `pg_isready` healthcheck and a named volume, and the API with `depends_on: condition: service_healthy`. The API entrypoint runs `prisma migrate deploy` then starts the server.

**Trade-off:** running migrations from the app container is wrong for multi-replica production (concurrent migrators) but right for a single-node dev boilerplate. Called out in the README as the first thing to change when scaling out.

**Rationale for `bun build` over shipping TS directly:** Bun can execute TypeScript, so a build step is optional — but bundling gives faster cold starts and lets the runtime image drop dev dependencies. `bun start` runs `dist/server.js`; `bun dev` runs `src/server.ts --watch` directly.

### Husky in a non-git repository

`git init` is not currently true for this directory, and `husky install` fails outside a git repo. The setup task must `git init` first (or the `prepare` script must tolerate failure via `husky || true`) — otherwise `bun install` errors on a fresh clone-less checkout. We will `git init` as part of the change and guard the `prepare` script.

## Risks / Trade-offs

- **Layer boundaries erode over time** → ESLint `no-restricted-imports` rules make violations a CI failure, not a review comment.
- **Boilerplate volume for one CRUD entity** (~40 files) discourages contributors → README documents the "add a feature" recipe, and the tasks module is deliberately complete so it can be copied wholesale.
- **`exactOptionalPropertyTypes` friction with Prisma's optional update inputs** → the repository builds Prisma input objects explicitly, omitting undefined keys rather than spreading a partial DTO.
- **`@default(uuid())` is client-side, so raw SQL inserts get no id** → acceptable; all writes go through Prisma. Noted in the schema comment.
- **Domain errors carry HTTP status codes** (accepted above) → confined to the shared base classes; if a non-HTTP transport is ever added, only `shared/errors` changes.
- **Migrations run from the app container** → documented as single-node-only; the fix is a separate migration job or init container.
- **`jose` API changes between majors** → pinned to an exact minor range, and all JWT use is behind `TokenService` so a swap touches one file.
- **`bun build` bundling Prisma's generated client can miss the query engine binary** → the runtime stage copies `node_modules/.prisma` and `node_modules/@prisma/client` explicitly rather than relying on the bundle; verified by the "image builds and `/health` responds" scenario.

## Migration Plan

Greenfield — no data or consumers to migrate.

1. Scaffold config/tooling, confirm `bun run typecheck` passes on an empty `src`.
2. Build `shared/` (errors, envelope, logger, middleware, types) and prove it via `/health`.
3. Add Prisma schema, run `migrate dev --name init`, commit the migration.
4. Build the tasks module inward-out: domain → application → infrastructure → presentation.
5. Add auth middleware and its tests; leave the tasks router unguarded.
6. Add `CreateTask` unit tests with the in-memory repository fake.
7. Add Docker/Compose, verify a clean `docker compose up` reaches a healthy `/health` and a successful `POST /tasks`.
8. Write README and update `CLAUDE.md` with real commands.

Rollback is `rm -rf` of the added paths; nothing pre-existing is modified except `CLAUDE.md`.

## Open Questions

- Should the tasks routes ship guarded by JWT by default? Current decision: **no** — unguarded so the boilerplate is runnable without minting a token, with a commented one-line `router.use(requireAuth(...))` showing how to turn it on. Revisit if the boilerplate is used as a template for a service that is authenticated by default.
- Pagination style: offset-based (`page`/`limit`) is chosen for simplicity; cursor-based would be better at scale but complicates the reference implementation. Offset is fine for a boilerplate and swappable behind the repository interface.
- Whether to add a `users` module now to make JWT end-to-end demonstrable. Deferred to keep this change reviewable; the token-signing helper plus a documented `curl` example covers the demo need.
