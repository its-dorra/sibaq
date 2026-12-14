# سباق (Sibaq)

Sibaq is an Arabic-first, real-time quiz competition app for a group of
friends. One manager creates and runs timed rounds; players answer from their
own devices, see their results, and follow the live rankings.

The interface is right-to-left, with calendar and ranking periods based on
Algeria time (`Africa/Algiers`).

## Features

- Username/password login, player registration, and one-time setup for the
  app's single manager.
- Timed multiple-choice, open-ended, and reranking questions.
- Question drafts, publishing, automatic deadline handling, early close when
  all currently connected players submit, and live answers over WebSockets.
- Automatic grading for multiple-choice and reranking questions; manager
  evaluation and re-evaluation for open-ended answers.
- Per-answer points, question history, day/week/month rankings, and evaluation
  status for players.
- Manager controls to cancel or delete questions (including finished
  questions, with score revocation) and kick a player.
- Optional image, audio, and video attachments stored in Cloudflare R2.
- Persistent data in Cloudflare D1 and live competition coordination with a
  Durable Object.

## Technology

TypeScript, React 19, TanStack Start/Router/Query, Vite, Tailwind CSS 4,
Better Auth, Drizzle ORM, Zod, and Cloudflare Workers, D1, R2, and Durable
Objects. Bun is used for package management and tests.

## Local setup

### Requirements

- [Bun](https://bun.sh/)
- A local Better Auth secret

Install dependencies:

```sh
bun install
```

Create `.dev.vars` in the project root (this file is ignored by git):

```dotenv
BETTER_AUTH_SECRET=replace-with-a-long-random-secret
BETTER_AUTH_URL=http://localhost:3000
```

Generate a secret with:

```sh
bunx --bun @better-auth/cli secret
```

`BETTER_AUTH_SECRET` is required and must remain server-side. The auth URL is
optional in the app configuration and defaults to `http://localhost:3000`.

Apply the migrations to the local D1 database and start the app:

```sh
bunx wrangler d1 migrations apply sibaq-db --local
bun run dev
```

Open [http://localhost:3000](http://localhost:3000). Create the single manager
at `/setup` before registering players at `/register`. The first-manager setup
is open to whoever can reach the app until it has been claimed; do not expose
an uninitialized deployment publicly.

## Common commands

```sh
bun run dev                    # Start local development
bun test                       # Run unit and database integration tests
bun run tsc --noEmit           # Check TypeScript
bun run build                  # Build client and Worker
bun run db:generate            # Generate Drizzle SQL migrations
bunx wrangler d1 migrations apply sibaq-db --local
bun run deploy                 # Build and deploy with Wrangler
```

For production, configure `BETTER_AUTH_SECRET` as a Cloudflare Worker secret,
set `BETTER_AUTH_URL` to the public app URL, apply D1 migrations remotely, and
ensure the configured D1 database, R2 bucket, and Durable Object are available.
The deployment bindings and Algeria timezone are defined in
[wrangler.jsonc](./wrangler.jsonc).

## Project layout

- `src/routes/` — app pages, routing, and auth/media API endpoints.
- `src/features/` — UI and client-side data hooks grouped by product feature.
- `src/server/functions/` — validated server functions and authorization.
- `src/server/db/` — Drizzle schema, queries, and D1 migrations.
- `src/server/durable-objects/` — live competition WebSocket room.
- `src/server/realtime/` — Durable Object client and retryable event outbox.
- `src/server/scoring/` — automatic answer scoring.
- `src/schemas/` — shared validation schemas and realtime message types.
- `src/components/ui/` — shared accessible UI components.

See [AGENTS.md](./AGENTS.md) for the application flow, architecture details,
development conventions, and guidance for future code changes.
