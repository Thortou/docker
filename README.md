# Tasks REST API — Bun · Hono · Prisma · PostgreSQL

A production-ready REST API boilerplate built on **feature-based Clean Architecture**. The `tasks`
module is the reference implementation: copy it to add a feature.

- **Runtime** Bun 1.x · **HTTP** Hono · **DB** PostgreSQL 16 + Prisma · **Validation** Zod · **Auth** JWT (jose)
- Strict TypeScript, no `any`, layer boundaries enforced by ESLint
- 69 unit tests that run with no database and no Docker

## Contents

- [Quick start](#quick-start) — run it in two commands
- [Environment](#environment) — every variable, validated at startup
- [Scripts](#scripts) — the full command reference
- [API](#api) — endpoints, response envelopes, `curl` examples
- [Authentication](#authentication) — how to turn JWT on
- [Project structure](#project-structure) — the folder tree and the rules that hold it together
- [Testing](#testing)
- [Docker](#docker) — image, Compose, and the migration caveat
- [Deliberate scope limits](#deliberate-scope-limits) — what this is *not*

---

## Quick start

### Option A — everything in Docker

```bash
cp .env.example .env          # then set JWT_SECRET (>= 32 chars)
docker compose up --build
curl localhost:3000/health
```

Postgres comes up first, the API waits for it to report healthy, applies migrations, then serves.

### Option B — API on the host, Postgres in Docker

```bash
cp .env.example .env
bun install
docker compose up -d postgres
bun run prisma:generate
bun run prisma:migrate       # creates/applies migrations
bun run db:seed              # optional sample data
bun dev
```

> **Port note.** The Postgres container publishes **5434** on the host, not 5432, so it cannot
> collide with a PostgreSQL you already run locally. That collision is the cause of the otherwise
> baffling `P1010: User was denied access` — `localhost:5432` silently reaches your local server
> instead of the container. Change `POSTGRES_PORT` in `.env` if 5434 is taken.

---

## Environment

Every variable is validated by Zod at startup; the process refuses to boot if any is missing or
malformed, and reports **all** problems at once.

| Variable         | Required | Default       | Notes                                          |
| ---------------- | -------- | ------------- | ---------------------------------------------- |
| `DATABASE_URL`   | yes      | —             | Must be a `postgresql://` URL                  |
| `JWT_SECRET`     | yes      | —             | Minimum 32 characters                          |
| `PORT`           | no       | `3000`        | Coerced to an integer, 1–65535                 |
| `JWT_EXPIRES_IN` | no       | `1h`          | Format `15m`, `1h`, `7d`                       |
| `NODE_ENV`       | no       | `development` | `development` \| `test` \| `production`        |
| `LOG_LEVEL`      | no       | `info`        | `debug` \| `info` \| `warn` \| `error`         |

Generate a secret with `openssl rand -base64 48`.

Note that Compose reads the same `.env`, so `NODE_ENV=development` there also applies to the
container. Set `NODE_ENV=production` for a real deployment — that switches logs from the colourised
human format to one JSON object per line.

---

## Scripts

| Command                   | Does                                              |
| ------------------------- | ------------------------------------------------- |
| `bun install`             | Install dependencies                              |
| `bun dev`                 | Watch-mode dev server                             |
| `bun run build`           | Bundle to `dist/`                                 |
| `bun start`               | Run the bundle                                    |
| `bun test`                | Unit tests (no database needed)                   |
| `bun run typecheck`       | `tsc --noEmit`                                    |
| `bun run lint`            | ESLint, including layer-boundary rules            |
| `bun run format`          | Prettier write                                    |
| `bun run prisma:generate` | Generate the Prisma client                        |
| `bun run prisma:migrate`  | Create + apply a migration (development)          |
| `bun run prisma:deploy`   | Apply existing migrations (production)            |
| `bun run db:seed`         | Insert sample tasks                               |

---

## API

Base path `**/api/v1**`. Health is unversioned at `/health`.

Every response uses one of exactly two envelopes:

```jsonc
// success
{ "success": true,  "message": "…", "data":   { } }
// failure
{ "success": false, "message": "…", "errors": [ { "field": "title", "message": "Title is required." } ] }
```

| Method   | Path         | Success | Notes                                             |
| -------- | ------------ | ------- | ------------------------------------------------- |
| `GET`    | `/health`    | 200     | Liveness; unauthenticated by design               |
| `POST`   | `/tasks`     | 201     | `title` required, `description`/`completed` optional |
| `GET`    | `/tasks`     | 200     | `page`, `limit` (1–100), `completed`, `search`, `sortBy`, `sortDirection` |
| `GET`    | `/tasks/:id` | 200     | `id` must be a UUID                               |
| `PATCH`  | `/tasks/:id` | 200     | Partial; at least one field required              |
| `DELETE` | `/tasks/:id` | 200     | Returns the deleted id                            |

Status codes: `400` malformed JSON · `401` auth failure · `404` unknown task or route ·
`422` validation failure · `500` unexpected (generic message, full detail in the logs).

### Examples

```bash
API=localhost:3000/api/v1

# Create
curl -X POST $API/tasks -H 'Content-Type: application/json' \
  -d '{"title":"Write the README","description":"With a folder tree"}'

# List — filtered, paginated
curl "$API/tasks?completed=false&page=1&limit=10&sortBy=createdAt&sortDirection=desc"

# Read / update / delete
curl $API/tasks/<uuid>
curl -X PATCH $API/tasks/<uuid> -H 'Content-Type: application/json' -d '{"completed":true}'
curl -X DELETE $API/tasks/<uuid>
```

Unknown fields are rejected rather than ignored — every schema is `.strict()`, so
`{"title":"x","id":"forged"}` returns 422 instead of silently dropping `id`.

---

## Authentication

JWT plumbing ships ready but **is not applied to the task routes**, so the boilerplate runs without
minting a token first. To require auth, uncomment two lines in
`src/modules/tasks/presentation/routes/task.routes.ts`:

```ts
import { requireAuth } from '@/shared/middleware/auth.middleware.ts';
router.use('*', requireAuth());
```

Then send `Authorization: Bearer <token>`. Mint one for testing:

```bash
bun --eval "import {TokenService} from './src/shared/auth/token.service.ts'; \
  console.log(await new TokenService().sign({sub:'user-1',roles:['admin']}))"
```

`requireAuth()` is a factory taking a `TokenVerifier`, which is what makes it testable without real
keys, and attachable per route rather than globally. This is verification plumbing, **not** an
identity provider: there is no user table, registration, login, or refresh flow. When you add one,
hash passwords with `Bun.password` (argon2id is built in) rather than reaching for bcrypt.

---

## Project structure

```
.
├── Dockerfile                  # 3 stages: prod deps (+ prisma generate) → bundle → runtime
├── docker-compose.yml          # api + postgres (healthcheck, named volume)
├── docker-entrypoint.sh        # migrate deploy, then exec the server
├── .dockerignore               # keeps node_modules/.git/.env out of the build context
├── .env.example                # every variable, documented
├── package.json                # scripts + dependencies (note: prisma is a runtime dep)
├── tsconfig.json               # strict + noUncheckedIndexedAccess + exactOptionalPropertyTypes
├── eslint.config.js            # no-any AND the layer-boundary rules
├── .prettierrc / .lintstagedrc.json / .husky/   # formatting + pre-commit gate
│
├── prisma/
│   ├── schema.prisma           # Task model, snake_case columns, indexes
│   ├── migrations/             # checked in — deploys never generate SQL
│   └── seed.ts                 # sample data (idempotent)
│
├── tests/
│   ├── fakes/                  # InMemoryTaskRepository — the DB-free test seam
│   ├── modules/tasks/          # use case + entity tests
│   └── shared/                 # token service + auth middleware tests
│
├── openspec/                   # planning artefacts & the living spec
│   ├── specs/                  #   32 requirements / 68 scenarios
│   └── changes/archive/        #   proposal, design, tasks for each shipped change
│
└── src/                        # ← the application (expanded below)
```

### Inside `src/`

```
src/
├── config/                     # Zod-validated env. The ONLY reader of process.env
├── shared/                     # Framework-agnostic kernel, depends on no module
│   ├── auth/                   #   TokenService (jose), auth types
│   ├── constants/              #   HTTP status codes, response messages
│   ├── database/               #   Single Prisma client + lifecycle
│   ├── errors/                 #   AppError hierarchy carrying status + code
│   ├── logger/                 #   Structured logger, child bindings
│   ├── middleware/             #   request-id, request-logger, validate, auth, error-handler
│   ├── types/                  #   Response envelopes, typed Hono context map
│   └── utils/                  #   ok() / created() / paginated()
│
├── modules/
│   └── tasks/                  # A feature. Self-contained; imports no other module
│       ├── domain/             #   ← innermost. No Prisma, no Hono, no Zod
│       │   ├── entities/       #     Task: private ctor, invariants, immutable updates
│       │   ├── errors/         #     TaskNotFoundError, InvalidTaskTitleError…
│       │   └── repositories/   #     TaskRepository INTERFACE (domain types only)
│       ├── application/
│       │   ├── dto/            #     Plain interfaces + toTaskResponse mapper
│       │   ├── interfaces/     #     UseCase<TIn, TOut>
│       │   └── usecases/       #     Create/Get/List/Update/Delete
│       ├── infrastructure/
│       │   ├── prisma/         #     TaskMapper — the domain↔row boundary
│       │   └── repositories/   #     PrismaTaskRepository implements TaskRepository
│       ├── presentation/
│       │   ├── controllers/    #     Thin: read input, call one use case, respond
│       │   ├── routes/         #     Hono router
│       │   └── validators/     #     Zod schemas (.strict())
│       └── tasks.module.ts     #   Composition root — the only file naming both
│                               #   the interface and its Prisma implementation
├── app.ts                      # Middleware, /health, module mounting, error handlers
└── server.ts                   # Connect, listen, graceful shutdown
```

Dependencies point **inward only**: `presentation → application → domain`, and
`infrastructure → domain`. Nothing depends on infrastructure except the composition root.

This is enforced, not merely requested — `eslint.config.js` uses `no-restricted-imports` so a
violation fails the build:

```
$ echo "import {PrismaClient} from '@prisma/client'" > src/modules/tasks/domain/entities/x.ts
$ bun run lint
error  '@prisma/client' import is restricted … Prisma is an infrastructure detail.
```

The same mechanism stops modules importing each other, stops `shared/` depending on any module, and
stops anything but `config/env.ts` reading `process.env`.

### Adding a feature module

1. `cp -r src/modules/tasks src/modules/<feature>` and rename the files.
2. Add the model to `prisma/schema.prisma`, then `bun run prisma:migrate`.
3. Work inward-out: entity + repository interface → DTOs + use cases → Prisma repository + mapper →
   validators + controller + routes.
4. Wire it in `<feature>.module.ts`, then add one line to `src/app.ts`:
   `app.route(`${API_PREFIX}/<feature>`, create<Feature>Module());`

No existing module is edited.

---

## Testing

```bash
bun test           # 69 tests, ~50ms, no database required
bun test --watch
```

Use cases are tested against `tests/fakes/in-memory-task.repository.ts`, a full `TaskRepository`
implementation backed by a `Map` with a `failNext` switch for forcing infrastructure errors. That
substitutability is the practical payoff of the repository interface — the reason the extra layer
earns its keep.

Coverage: `CreateTask` in depth (persistence, defaults, invariants, repository failure, DI), the
other four use cases including not-found paths, the `Task` entity's invariants and immutability, the
token service (round-trip, tampering, expiry, `alg:none` downgrade), and the auth middleware.

---

## Docker

- **Multi-stage build** — production dependency tree → bundle → runtime. Runs as the non-root `bun`
  user. `@prisma/client` is left external to the bundle because it loads a platform-specific query
  engine at runtime.
- **Compose** — Postgres with a `pg_isready` healthcheck and a named volume; the API gated on
  `condition: service_healthy`, then applying migrations before serving.

Two Dockerfile details that are easy to get wrong and cost ~430 MB between them: the Prisma client is
generated in the dependency stage so `node_modules` is copied **once**, and every `COPY` sets
ownership inline via `--chown` — a trailing `chown -R /app` rewrites every file and duplicates the
whole application into an extra layer.

```bash
docker compose up --build      # start
docker compose logs -f api     # follow
docker compose down            # stop, keep data
docker compose down -v         # stop, delete data
```

**Migrations run from the app container's entrypoint.** That is correct for the single-node stack
described here and wrong the moment you run more than one replica, because concurrent migrators race
each other. Scaling out is the signal to move `prisma migrate deploy` into a dedicated job or init
container that runs exactly once per deploy.

---

## Deliberate scope limits

Honest about what this is not, so nobody discovers it in production:

- **No user/identity module.** JWT verification plumbing only.
- **No authorization** beyond "a valid token is present" — no roles, scopes, or ownership checks.
- **No task ownership** (`userId` on tasks); adding it is a migration plus a repository filter.
- **Offset pagination**, not cursor — simpler to read, swappable behind the repository interface.
- **No integration tests** against a live database, no rate limiting, no OpenAPI generation.
- **Domain errors carry HTTP status codes.** A purity violation, taken knowingly: it keeps error
  handling to a single mapping table. Confined to `shared/errors`, so a non-HTTP transport would
  touch one directory.

Planning artefacts, including the alternatives considered for each decision, are in
`openspec/changes/add-tasks-rest-api/`.
