# Plan: Ticket statistics | Spec: SPEC-01 | Mode: multi-agent
File: specs/SPEC-01-ticket-statistics.plan.md

**Cross-model (Codex) review of this plan: not done, at the user's choice.**

### Summary
A new pure function in `src/domain` calculates the statistics from a list of tickets, and a new route `GET /tickets/stats` validates the query with Zod and returns its result. One `sdd-engineering:implementer-backend` unit does all the code and tests, and the main session updates the README after verification. There is nothing to run in parallel, so `multi-agent` here means one implementer agent followed by the reviews. See [SPEC-01](SPEC-01-ticket-statistics.md) for what and why.

### Basis
`specs/SPEC-01-ticket-statistics.md`, status "approved".

User's answers for the plan, verbatim:
"- Execution mode: multi-agent.
- No review of the plan with Codex. Write into the plan that it was not done.
- For anything else the planner asks I choose the option it recommends."

### Decisions
| ID | Decision | Source |
|---|---|---|
| D1 | The calculation goes into a new module `src/domain/ticket-stats.ts` as `ticketStats(tickets, priority?)`, including the priority filter. It imports only from `./ticket.ts`. `TicketService` does not change. | from code (`CLAUDE.md` architecture rule 1; `src/domain/ticket-service.ts:18`) |
| D2 | The route calls `tickets.list()` once, synchronously, and derives every value from that one array. Nothing is stored or cached. | from spec (AC-12, Non-goals) |
| D3 | The query schema is `statsQuerySchema`, a `z.strictObject` with an optional `priority: z.enum(TICKET_PRIORITIES)`. The existing error handler produces the 400 response, so `app.ts` does not change. A repeated `priority` arrives as an array and fails the enum. | from code (`src/http/schemas.ts:4`, `src/http/app.ts:10-17`), AC-10, AC-11 |
| D4 | An average is the sum of the durations in milliseconds divided by `count * 60000`, then `Math.round` once. `Math.round` rounds a half toward the larger number, also for negative values. | from spec (AC-5, "half a minute rounds up"; clock-set-back edge case) |
| D5 | A result of `-0` (for example a single duration of -30 s) is normalised to `0`, so the domain function and the JSON response agree. | from code (`node:assert/strict` tells `-0` and `0` apart) |
| D6 | The overall average is calculated from the selected closed tickets themselves, never from the per-priority averages. | from spec (AC-5) |
| D7 | The route is registered in `registerTicketRoutes`, above `/tickets/:id` for readability. Fastify's router prefers the static path over the parameter in either order. No response schema is added, as the existing routes have none. | from code (`src/http/ticket-routes.ts:11`) |

### Design
**Data:** —

**Contracts:** new type `TicketStats` in `src/domain/ticket-stats.ts`, matching "Response shape" in the spec. There are no other copies of it.

```ts
interface CloseTime { closedCount: number; averageMinutesToClose: number | null }

interface TicketStats {
  total: number;
  byStatus: Record<TicketStatus, number>;
  byPriority: Record<TicketPriority, number>;
  averageMinutesToClose: number | null;
  closeTimeByPriority: Record<TicketPriority, CloseTime>;
}
```

**API**

| Method and route | Request | Response | Errors |
|---|---|---|---|
| `GET /tickets/stats` (new) | optional `priority` | 200, `TicketStats` | 400 `{ error: 'Invalid input', issues: [{ path, message }] }` |

For an unknown parameter the issue's `path` is `''`, the same as on `GET /tickets`.

**Core:** `ticketStats(tickets: readonly Ticket[], priority?: TicketPriority): TicketStats`
- Select all tickets, or those of `priority`.
- Count them by status and by priority, starting every key at 0.
- Average the closed ones, overall and per priority. An empty set gives `null`.
- Return only counts and averages.

**UI:** —

### Work units

```
U1 — Ticket statistics: calculation, route and tests   agent: sdd-engineering:implementer-backend   wave: 1
depends_on: —
covers: AC-1, AC-2, AC-3, AC-4, AC-5, AC-6, AC-7, AC-8, AC-9, AC-10, AC-11, AC-12
model: inherit
owns (create/modify):
  src/domain/ticket-stats.ts [new]
  src/http/schemas.ts [edit]
  src/http/ticket-routes.ts [edit]
  tests/ticket-stats.test.ts [new]
  tests/tickets-api.test.ts [edit]
reads (do not edit):
  CLAUDE.md
  specs/SPEC-01-ticket-statistics.md
  src/domain/ticket.ts
  src/domain/ticket-service.ts
  src/http/app.ts
  tests/ticket-service.test.ts
provides / consumes:
  provides: ticketStats(tickets, priority?), TicketStats, statsQuerySchema, GET /tickets/stats
  consumes: Ticket, TicketStatus, TicketPriority, TICKET_STATUSES, TICKET_PRIORITIES, TicketService.list()
skills: engineering-paved-path:fastify-best-practices, engineering-paved-path:zod
steps:
  1. Create src/domain/ticket-stats.ts with TicketStats and ticketStats() as in "Design" and D1, D4-D6.
     Use erasable syntax only and keep `.ts` in relative imports.
  2. Add statsQuerySchema to src/http/schemas.ts (D3).
  3. Register GET /tickets/stats in src/http/ticket-routes.ts: parse request.query, return
     ticketStats(tickets.list(), priority) (D2, D7).
  4. Write tests/ticket-stats.test.ts with node:test. Build Ticket values with fixed createdAt and
     closedAt, so the durations are exact.
  5. Add HTTP tests to tests/tickets-api.test.ts with app.inject(). Where durations matter, use
     buildApp(new TicketService(() => time)) and move `time` between requests.
  6. Run the verify commands.
done when:
  U1.1  With the three tickets of the spec's example, GET /tickets/stats returns 200 and a body
        deep-equal to the JSON under "Response shape".
  U1.2  With no tickets: every count is 0 (all status and priority keys present) and all four
        averages are null.
  U1.3  With only open tickets: the counts are correct and all averages are null.
  U1.4  Durations of 30 s and 90 s give 1 (rounding each first would give 2); 2 min and 3 min give 3;
        a single 29 s gives 0, not null.
  U1.5  A closedAt 10 min before createdAt gives -10; a single -30 s gives 0 (not -0).
  U1.6  With unequal closed counts per priority, the overall average is the mean over tickets, not the
        mean of the priority averages; open tickets do not affect any average.
  U1.7  ?priority=low, normal and high each return 200 with every value taken from that priority only;
        the other priorities show 0, closedCount 0 and null.
  U1.8  A valid priority that matches no ticket, while other tickets exist, returns 200 with all counts 0
        and all averages null.
  U1.9  ?priority= , ?priority=High, ?priority=urgent and ?priority=low&priority=high each return 400,
        error "Invalid input", with an issue whose path is "priority".
  U1.10 ?status=open and ?priority=high&foo=1 return 400, error "Invalid input", with a non-empty
        issues list.
  U1.11 On one app instance, a second request made after creating and closing tickets includes them.
  U1.12 src/domain/ticket-stats.ts imports nothing from src/http or Fastify.
  U1.13 npm test and npm run typecheck pass.
verify:
  npm test
  npm run typecheck
```

```
U2 — README: document the statistics route   agent: main   wave: after verification
depends_on: U1
covers: — documentation only
model: —
owns (create/modify):
  README.md [edit]
reads (do not edit):
  specs/SPEC-01-ticket-statistics.md
  src/http/ticket-routes.ts
provides / consumes: consumes GET /tickets/stats
skills: —
steps:
  1. Add a row for GET /tickets/stats to the route table, with the optional ?priority=low|normal|high.
  2. Say in that row that it returns ticket counts and average minutes to close.
  3. Check the wording against the implemented route.
done when:
  U2.1  The route table in README.md lists GET /tickets/stats and its priority parameter, matching the code.
verify:
  grep -n "tickets/stats" README.md
```

### Execution order
| Wave | Units (agent) | Why |
|---|---|---|
| 1 | U1 (`sdd-engineering:implementer-backend`) | All the code and its tests form one small slice; splitting it would add agent start-ups without useful parallel work. |
| after verification | U2 (`main`) | Docs describe the verified behaviour. |

The reviews start after wave 1. The caller then follows "After the code" in the skill `sdd-engineering:run-plan`: reviews, fixes, live check, `sdd-engineering:plan-verifier`, then U2. There is no UI, so no frontend implementer is needed.

### Test plan
- `tests/ticket-stats.test.ts` (new): calculation, rounding, empty sets, negative durations, filtering.
- `tests/tickets-api.test.ts` (extended): response shape, query validation, freshness between requests.
- No existing test needs to change its expectations, because no existing function or route changes behaviour.
- Final check: `npm test` and `npm run typecheck`.

**Live check**
1. Start a separate instance with `PORT=3101 npm start`. Use another port if 3101 is taken, and stop only this process afterwards.
2. `curl -i http://127.0.0.1:3101/tickets/stats` returns 200, all counts 0 and all averages `null`.
3. Create one `normal` and one `high` ticket with `POST /tickets`, then close `T-1`.
4. Request the statistics again. Expect `total` 2, one open and one closed, and an average of 0 if `T-1` was closed within 30 seconds.
5. `?priority=high` returns `total` 1. `?priority=urgent` returns 400.

### Cross-model review
Not done: the user chose not to have the plan reviewed with Codex, 2026-12-26.

### Coverage
| ID | Units | How it is verified |
|---|---|---|
| AC-1 | U1 | test U1.1, U1.7 |
| AC-2 | U1 | test U1.1, U1.2, U1.7 |
| AC-3 | U1 | test U1.1, U1.2, U1.3 |
| AC-4 | U1 | test U1.1, U1.2, U1.7 |
| AC-5 | U1 | test U1.4, U1.5, U1.6 |
| AC-6 | U1 | test U1.2, U1.3, U1.8 |
| AC-7 | U1 | test U1.1, U1.6 |
| AC-8 | U1 | test U1.2, U1.7, U1.8 |
| AC-9 | U1 | test U1.7, U1.8; live check step 5 |
| AC-10 | U1 | test U1.9; live check step 5 |
| AC-11 | U1 | test U1.10 |
| AC-12 | U1 | test U1.11; live check steps 2-4 |

### Risks & mitigations
| Risk | Impact | Mitigation |
|---|---|---|
| `/tickets/stats` is taken for `/tickets/:id` | 400 about `id` instead of statistics | A static path wins in the router; U1.1 proves it |
| Rounding each ticket before averaging | Wrong averages | D4; U1.4 |
| Tests depend on the real clock | Flaky averages | Fixed timestamps or the injected clock (steps 4 and 5) |

### Open questions
—

### Sources read
All opened for this plan; no research report was supplied.
- `CLAUDE.md`
- `specs/SPEC-01-ticket-statistics.md`
- `src/domain/ticket.ts`, `src/domain/ticket-service.ts`
- `src/http/app.ts`, `src/http/schemas.ts`, `src/http/ticket-routes.ts`
- `src/server.ts`
- `tests/ticket-service.test.ts`, `tests/tickets-api.test.ts`
- `README.md`, `package.json`, `tsconfig.json`
- `node_modules/zod/v4/core/schemas.js`, `node_modules/fast-querystring/lib/parse.js` (searched for how unknown and repeated query keys are handled)
- Installed versions: Fastify 5.12.9, Zod 4.6.7, find-my-way 9.10.2
