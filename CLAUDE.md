# Customer support demo

A small support-ticket API: Fastify 5, Zod 4, data in memory. All data is invented.

## Commands
- Tests: `npm test`
- Typecheck: `npm run typecheck`
- Run locally: `npm start` (port 3000, or `PORT`)

Node 22.18+ runs the TypeScript files directly (type stripping), so there is no build step:
use erasable syntax only and keep the `.ts` extension in relative imports.

## Layout
- `src/domain/` — tickets and the rules about them
- `src/http/` — Fastify app, routes, Zod schemas
- `tests/` — `node:test`; HTTP tests use `app.inject()`

## Architecture rules
1. `src/domain` imports nothing from `src/http` or Fastify.
2. Every route validates its input with Zod.
