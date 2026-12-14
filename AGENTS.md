<!-- intent-skills:start -->
## Skill Loading

Use the repository’s installed Intent. If it is unavailable, report the missing dependency instead of downloading a replacement.
Before editing files for a substantial task:
- Run `bunx --no-install --package @tanstack/intent intent list` from the workspace root to see available local skills.
- If a listed skill matches the task, run `bunx --no-install --package @tanstack/intent intent load <package>#<skill>` before changing files.
- Use the loaded `SKILL.md` guidance while making the change.
- Monorepos: when working across packages, run the skill check from the workspace root and prefer the local skill for the package being changed.
- Multiple matches: prefer the most specific local skill for the package or concern you are changing; load additional skills only when the task spans multiple packages or concerns.
<!-- intent-skills:end -->

# Sibaq — Agent Guide

## What this app is

Sibaq (سباق) is a private, Arabic-first live quiz competition for a group of
friends. It has one manager and multiple players. The manager prepares and
publishes timed questions; players answer in real time; the app grades eligible
answers, tracks scores, and provides rankings and history.

The interface is Arabic and right-to-left. Calendar displays, date boundaries,
and ranking periods use Algeria time (`Africa/Algiers`).

## Product behavior

- **Accounts and roles:** username/password authentication through Better Auth.
  `/setup` bootstraps the single manager once; regular accounts are players.
  Manager-only actions are guarded by both route checks and server middleware.
  A kicked player is denied access even if a session still exists.
- **Question types:**
  - Multiple choice (MCQ), with one or multiple correct options.
  - Open-ended, with a configurable number of answers for the round.
  - Reranking, where players order the displayed items.
- **Question lifecycle:** manager saves drafts, publishes one active question,
  and can end it manually. A question also closes at its deadline or after all
  currently connected, non-kicked players submit. Offline accounts do not block
  early closure, and a player disconnecting is removed from the eligible set.
  MCQ and reranking are automatically graded;
  open-ended answers are evaluated by the manager. The manager can re-evaluate
  answers. Questions can be cancelled or deleted after a round, which revokes
  its points.
- **Scoring:** MCQ uses `max(0, correct selections - incorrect selections) *
  pointsPerCorrect`. Reranking awards `pointsPerCorrect` for each item in its
  exact correct position. New question types default to one point per correct
  answer. Open-ended scoring is entered during manager evaluation.
- **Live competition:** players see the live question, a server-timed
  countdown, and their submission/evaluation status. Draft answers are saved
  over WebSocket while answering. The manager can see connected players and
  remove a player; removal marks the account kicked, invalidates sessions, and
  updates the live room.
- **History and rankings:** history is filtered by date (today by default, or
  all dates). Rankings support day, Sunday-to-Saturday week, and month
  selection. Date boundaries and labels are calculated in `Africa/Algiers`.
- **Question media:** questions may include images, audio, or video. Uploads
  are validated and stored in the `MEDIA_BUCKET` R2 binding.

## Stack and runtime

- TypeScript, React 19, TanStack Start/Router/Query, Vite, Tailwind CSS 4.
- Cloudflare Workers runtime through the Cloudflare Vite plugin and Wrangler.
- Cloudflare D1 (SQLite, accessed via Drizzle ORM), R2 media storage, and a
  SQLite-backed Durable Object for the live competition WebSocket room.
- Better Auth username/password authentication; Radix UI/shadcn-style local
  components; Zod schemas for input validation.
- `bun` is the package manager and test runner.

## Source map

- `src/routes/` — file-based routes and API endpoints. `_app.tsx` is the
  authenticated application shell; `/`, `/rankings`, and `/history` are player
  views; `/manage/*` routes are manager-only; `/login`, `/register`, and
  `/setup` handle account flows.
- `src/features/` — feature UI, hooks, and TanStack Query options, grouped by
  auth, competition, evaluation, history, media, players, questions, rankings,
  and submissions.
- `src/server/functions/` — TanStack server functions and input validation
  entry points. Use auth/manager middleware for protected mutations.
- `src/server/db/queries/` — Drizzle query and business-logic layer.
- `src/server/db/schema/` — Better Auth, competition, question, submission,
  score, media, and realtime-outbox schema.
- `src/server/db/migrations/` — SQL migrations applied to D1 by Wrangler.
- `src/server/durable-objects/competition.do.ts` — WebSocket room state,
  active question timing, answer drafts, and live notifications.
- `src/server/realtime/` — Durable Object client and the D1 outbox dispatcher.
- `src/server/scoring/` — automatic MCQ and reranking scoring.
- `src/server/storage/r2.ts` and `src/routes/api/media/` — media validation,
  upload, and serving.
- `src/schemas/` — shared Zod schemas and WebSocket DTOs used across client and
  server.
- `src/components/ui/` — shared accessible UI primitives.
- `src/lib/` — shared formatting, Arabic error translation, and utilities.
- `wrangler.jsonc` — Worker entry point, D1/R2/DO bindings, cron, and timezone.

Use the `#/` source alias as established by neighboring files; prefer the
existing feature and server boundaries instead of adding a new top-level
pattern.

## Local development

Prerequisites: Bun and the dependencies in `package.json`.

1. Install packages:

   ```sh
   bun install
   ```

2. Create a local `.dev.vars` file with a private Better Auth secret. Keep this
   file out of version control; never put the secret in client code or the
   browser form.

   ```dotenv
   BETTER_AUTH_SECRET=replace-with-a-long-random-secret
   BETTER_AUTH_URL=http://localhost:3000
   ```

   The auth URL defaults to `http://localhost:3000` in the server auth config.
   `BETTER_AUTH_SECRET` is required. Generate a secret with
   `bunx --bun @better-auth/cli secret`.

3. Apply the D1 migrations to the local database:

   ```sh
   bunx wrangler d1 migrations apply sibaq-db --local
   ```

4. Start the app:

   ```sh
   bun run dev
   ```

5. Visit `http://localhost:3000/setup` to create the one manager, then use
   `/register` for player accounts. The setup endpoint is intentionally
   available only until the first manager is created. Do not expose an
   uninitialized deployment to the public internet.

Cloudflare bindings are declared in `wrangler.jsonc`; local development uses
Wrangler's local bindings/emulation. The configured application timezone is
`Africa/Algiers`.

## Useful commands

```sh
bun run dev                    # Vite + Cloudflare local development
bun test                       # All unit and database integration tests
bun run tsc --noEmit           # TypeScript check
bun run build                  # Production client and Worker build
bun run db:generate            # Generate Drizzle SQL migrations
bunx wrangler d1 migrations apply sibaq-db --local
bun run deploy                 # Build and deploy with Wrangler
```

When schema changes are made, generate a migration and apply it with Wrangler's
D1 migration command. Apply remote migrations before deploying the Worker.
Production also needs a configured `BETTER_AUTH_SECRET`, the correct
`BETTER_AUTH_URL`, and the D1, R2, and Durable Object resources in
`wrangler.jsonc`.

## Change and review guidance

- Read the related schema, query, server function, feature hook, and route
  before changing behavior. Keep the end-to-end feature flow consistent.
- Validate all server-function inputs with the shared Zod schemas. Keep
  authorization on the server; route guards are not a substitute for protected
  server functions.
- Keep user-facing validation and failures in Arabic. Use
  `src/lib/errors.ts` for translating unexpected/database/network errors; do
  not return raw SQL details to users.
- D1 does not provide the usual interactive Drizzle transaction workflow used
  by server-side SQLite. For related writes that need atomic execution, follow
  the existing `executeD1Batch(db, statements)` / `db.batch(...)` pattern.
- Preserve score, history, and realtime invariants when changing question
  lifecycle behavior. Cancellation/deletion must revoke points; evaluation
  changes must update scores and the player's evaluation status.
- Realtime writes use a durable outbox in D1 and are retried by the Worker
  scheduled handler. Do not treat a failed immediate notification as though
  persistence failed, and do not silently discard unknown outbox event types.
- The competition Durable Object is the live WebSocket coordinator. Authenticate
  WebSocket upgrades in `src/server/worker.ts`; do not trust a client-supplied
  user identity or role.
- Store dates as instants in the database, but calculate calendar day/week/month
  bounds in `Africa/Algiers`. Week selection starts on Sunday.
- Keep the UI RTL-aware and accessible: associate labels with controls, use
  unique IDs for repeated forms/groups, provide keyboard-operable controls,
  and use the shared AlertDialog for destructive actions.
- Prefer the shared `Button`, `Input`, `Label`, `Calendar`, `Popover`, and
  `AlertDialog` components. Match nearby styling and formatting.
- Add focused tests for behavior changes in the existing test files; run at
  least `bun test`, `bun run tsc --noEmit`, and `bun run build` for application
  changes.
- Keep secrets in Cloudflare secrets or ignored local environment files. Never
  commit credentials, user data, local databases, or generated build output.

## Important constraints

- There is one manager; the app does not support promoting additional
  managers.
- Do not add application access tokens. User authentication is handled by
  Better Auth and its session cookies.
- Do not remove the Algeria timezone behavior or hard-code UTC boundaries for
  user-selected periods.
- Avoid destructive actions on real users or competition data when doing
  manual browser validation. Use temporary data and clean it up afterward.
