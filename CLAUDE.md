# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

A REST API boilerplate on **Bun + Hono + Prisma + PostgreSQL**, organised as feature-based Clean
Architecture. The `tasks` module under `src/modules/tasks/` is the reference implementation — new
features are copied from it. See `README.md` for the folder tree, endpoint reference, and run
instructions.

## Commands

```bash
bun install
bun dev                    # watch-mode server
bun run build              # bundle to dist/ (@prisma/client stays external)
bun start                  # run the bundle
bun test                   # 69 unit tests; needs no database
bun run typecheck          # tsc --noEmit
bun run lint               # ESLint, incl. layer-boundary rules
bun run format             # Prettier write
bun run prisma:generate    # generate the Prisma client
bun run prisma:migrate     # create + apply a migration (dev)
bun run prisma:deploy      # apply existing migrations (prod)
bun run db:seed            # sample data
docker compose up --build  # full stack
```

Run a single test file with `bun test tests/modules/tasks/create-task.usecase.test.ts`.

## Architecture rules

Dependencies point **inward only**: `presentation → application → domain`, and
`infrastructure → domain`. These are enforced by `no-restricted-imports` in `eslint.config.js`, so a
violation fails `bun run lint` rather than merely attracting a review comment:

- `domain/` imports no framework at all — no Prisma, no Hono, no Zod.
- `application/` may not import `infrastructure/` or `@prisma/client`; use cases depend on the
  `TaskRepository` interface and receive it via constructor injection.
- `presentation/` may not import `infrastructure/`. Only `<feature>.module.ts` — the composition
  root — names both the interface and its Prisma implementation.
- Feature modules must not import each other. Share through `src/shared` or `src/config`.
- `src/shared` and `src/config` must not import any feature module.
- Only `src/config/env.ts` may read `process.env`.

Further invariants that are easy to break accidentally:

- **No `any`.** Beware generic helpers constrained to `ZodTypeAny` — `z.infer<ZodTypeAny>` collapses
  to `any` and quietly defeats the rule. Use `ZodType<TOut, TDef, TIn>` instead.
- **`exactOptionalPropertyTypes` is on.** Optional DTO members must spell out `| undefined`, because
  that is the shape Zod produces for an absent optional. Build Prisma inputs by adding keys
  conditionally, never by spreading a partial.
- **Prisma models never leave `infrastructure/`.** Everything crossing outward goes through
  `TaskMapper` and a response DTO.
- **Controllers hold no business logic** — read validated input, call exactly one use case, respond.
  If a controller needs an `if`, the logic belongs in a use case.
- **Only the error middleware emits a failure envelope.** Everything else throws an `AppError`.

## Gotchas

- The Postgres container publishes host port **5434**, not 5432, to avoid colliding with a locally
  installed PostgreSQL. That collision presents as `P1010: User was denied access`.
- In the Docker image, invoke the Prisma CLI as `./node_modules/.bin/prisma`. A bare `bunx prisma`
  downloads the *latest* CLI from the registry, and Prisma 7 rejects `url` in `schema.prisma`.
- `prisma` is in `dependencies`, not `devDependencies`, because the container entrypoint runs
  migrations. Its transitive tree cannot be cherry-picked.
- `@types/bun` types `expect(p).rejects.*` as returning void; the assertions do fire, so
  `await-thenable` is disabled for tests.

## OpenSpec workflow

Work here is meant to flow through OpenSpec (CLI v1.5.0, `openspec` on PATH), using the `spec-driven` schema declared in `openspec/config.yaml`. The cycle is:

1. `/opsx:explore` — think through an idea before committing to a change.
2. `/opsx:propose` — scaffolds `openspec/changes/<name>/` and generates `proposal.md` (what & why), `design.md` (how), and `tasks.md` (implementation steps).
3. `/opsx:apply` — implement the change by working through `tasks.md`, marking tasks complete as you go.
4. `/opsx:archive` — move the finished change into `openspec/changes/archive/` and fold its spec deltas into `openspec/specs/`.

Corresponding skills live in `.claude/skills/openspec-*/SKILL.md`; the slash commands in `.claude/commands/opsx/` are thin wrappers over them. Read the skill file rather than improvising the flow — each step depends on `openspec status --change "<name>" --json` and `openspec instructions <action> --change "<name>" --json` to discover artifact order, dependencies, and the actual paths to edit (`planningHome`, `changeRoot`, `artifactPaths`, `actionContext`). Never assume repo-local paths; use the ones the CLI reports.

Key constraint that is easy to get wrong: during `/opsx:apply` you edit **code**, not planning artifacts — the only permitted planning edit is ticking task checkboxes in `tasks.md`. Changing scope means going back to `/opsx:propose`.

Useful commands:

```bash
openspec list --json                          # active changes
openspec status --change "<name>" --json      # artifact status + paths
openspec validate --change "<name>"           # check a change before archiving
openspec doctor                               # diagnose setup issues
```

## Project context

`openspec/config.yaml` has an empty `context:` block and no per-artifact `rules:`. Populating `context` (tech stack, conventions, domain) is worthwhile once the stack is chosen — it is injected into every artifact-generation prompt, so it shapes all proposals and specs.
