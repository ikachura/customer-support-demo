# Spec: Ticket statistics | Spec ID: SPEC-01 | Status: implemented
Supersedes: —

## Problem and why
The API can list and read tickets, but it gives no summary of them. To learn how many tickets are open,
how they spread over priorities, or how long closing takes, a caller has to fetch every ticket and
calculate the numbers itself. `GET /tickets/stats` (**new**) returns these numbers in one response.

## Goals / Non-goals
**Goals**
- Ticket counts per status and per priority, and the total.
- Average time from creation to closing, overall and per priority.
- Optionally, the same statistics for one priority only.

**Non-goals**
- Working-hours calculation: nights, weekends and holidays count like any other time.
- Priorities broken down within each status.
- Filters other than `priority`, including date ranges.
- Median, percentiles, trends over time, or the age of open tickets.
- Storing or caching statistics, or keeping them across a server restart. Tickets are kept in memory, so
  the statistics cover only the tickets the running server holds.
- Authentication for this route: the existing ticket routes have none.
- Pagination: the response has the same fields however many tickets there are.
- A performance target: none was requested.

## User stories
- **US-1:** As a user of the support API, I want to see how many tickets there are per status and per
  priority, so that I can judge the current workload.
- **US-2:** As a user of the support API, I want to know how long it takes on average until a ticket is
  closed, so that I can judge how fast support works.
- **US-3:** As a user of the support API, I want to limit the statistics to one priority, so that I can
  look at that group of tickets alone.

## Acceptance criteria (EARS)
"Selected tickets" means all tickets, or, when the request has a valid `priority` parameter, only the
tickets of that priority.

- **AC-1** (US-1, US-2): WHEN `GET /tickets/stats` is requested with no query parameters or with only a
  valid `priority`, the system SHALL respond with status 200 and a JSON object that has exactly the fields
  shown under "Response shape".
- **AC-2** (US-1): WHEN statistics are returned, the system SHALL set `total` to the number of selected
  tickets.
- **AC-3** (US-1): WHEN statistics are returned, the system SHALL give in `byStatus` the number of selected
  tickets for each of `open` and `closed`, including a status whose number is 0.
- **AC-4** (US-1): WHEN statistics are returned, the system SHALL give in `byPriority` the number of
  selected tickets for each of `low`, `normal` and `high`, including a priority whose number is 0.
- **AC-5** (US-2): WHEN at least one selected ticket is closed, the system SHALL set
  `averageMinutesToClose` to the mean of `closedAt` minus `createdAt` over the selected closed tickets
  only, in minutes, rounded once, after averaging, to the nearest whole number (half a minute rounds up).
- **AC-6** (US-2): IF no selected ticket is closed, THEN the system SHALL set `averageMinutesToClose` to
  `null`.
- **AC-7** (US-2): WHEN statistics are returned, the system SHALL give in `closeTimeByPriority` an entry for
  each of `low`, `normal` and `high`, with `closedCount` (the number of selected closed tickets of that
  priority) and `averageMinutesToClose` (their average, calculated and rounded as in AC-5).
- **AC-8** (US-2): IF a priority has no selected closed ticket, THEN the system SHALL give its entry in
  `closeTimeByPriority` as `closedCount` 0 and `averageMinutesToClose` `null`.
- **AC-9** (US-3): WHEN the request has `priority` equal to `low`, `normal` or `high`, the system SHALL
  calculate every value in the response from the tickets of that priority only.
- **AC-10** (US-3): IF `priority` is present and is not exactly one of `low`, `normal` or `high`, THEN the
  system SHALL respond with status 400, `error` equal to `Invalid input` and an `issues` entry whose `path`
  is `priority`, as the existing routes do for invalid input.
- **AC-11** (US-3): IF the request has a query parameter other than `priority`, THEN the system SHALL
  respond with status 400 and `error` equal to `Invalid input` with an `issues` list, as `GET /tickets`
  does for an unknown parameter.
- **AC-12** (US-1, US-2): WHEN statistics are requested, the system SHALL calculate them for that request
  from the tickets as they are at that moment, so that all values in one response describe the same set of
  tickets and include every ticket created or closed before the request.

### Response shape
Field names and nesting are part of the contract; the order of fields is not. The example has three
tickets: one `normal` closed after 30 minutes, one `high` closed after 60 minutes, and one `normal` open.

```json
{
  "total": 3,
  "byStatus": { "open": 1, "closed": 2 },
  "byPriority": { "low": 0, "normal": 2, "high": 1 },
  "averageMinutesToClose": 45,
  "closeTimeByPriority": {
    "low": { "closedCount": 0, "averageMinutesToClose": null },
    "normal": { "closedCount": 1, "averageMinutesToClose": 30 },
    "high": { "closedCount": 1, "averageMinutesToClose": 60 }
  }
}
```

## Edge cases
| Case | Result | Covered by |
|---|---|---|
| No tickets at all (for example right after a start) | All counts 0, all averages `null` | AC-2, AC-3, AC-4, AC-6, AC-8 |
| Tickets exist, none closed | Counts as usual, all averages `null` | AC-6, AC-8 |
| A ticket closed less than 30 seconds after creation, and no other closed ticket | Average is 0, which differs from `null` | AC-5 |
| Filter matches no ticket | All counts 0, all averages `null`, status 200 | AC-6, AC-8, AC-9 |
| Filtered to one priority | The other two priorities show 0 in `byPriority`, and `closedCount` 0 with average `null` | AC-4, AC-8, AC-9 |
| `?priority=`, `?priority=High`, `?priority=urgent`, or `priority` given twice | Refused with 400 | AC-10 |
| The server clock was set back between creation and closing | The stored times are used as they are, so that ticket's duration is negative | AC-5 |
| Very many tickets | Same fields; only the numbers grow | AC-1 |

## Non-functional
- Privacy: the response holds only counts and averages, never a subject, description, email address or
  ticket id (AC-1).

## Inputs (provenance)
| Input | Provenance | Source |
|---|---|---|
| `status`, `priority` of each ticket | `[deterministic: code]` | ticket store, `src/domain/ticket-service.ts` |
| `createdAt`, `closedAt` of each ticket | `[deterministic: code]` | server clock, stored on create and close |
| `priority` query parameter | `[user]` | request query string |

## Untrusted inputs
The query string of the request is the only caller-supplied input of this route. It is data, never
commands: it is validated (AC-10, AC-11) before it is used. Ticket text written by requesters is not part
of the calculation or the response.

## Design coverage
Not relevant: there are no designs; the feature has no user interface.

## [NEEDS CLARIFICATION]
None.
