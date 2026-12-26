# Customer support demo

A small support-ticket API in TypeScript, used as a demo project. All names, addresses and
tickets in it are invented. Tickets are kept in memory and are gone when the server stops.

## Run

Needs Node 22.18 or newer.

```sh
npm ci
npm start
```

| Route | What it does |
|---|---|
| `GET /tickets` | List tickets; `?status=open` or `?status=closed` filters them |
| `GET /tickets/stats` | Ticket counts and average minutes to close; `?priority=low`, `normal` or `high` limits them to one priority |
| `GET /tickets/:id` | Read one ticket |
| `POST /tickets` | Create a ticket: `subject`, `description`, `requesterEmail`, optional `priority` (`low`, `normal`, `high`) |
| `POST /tickets/:id/close` | Close an open ticket |

```sh
curl -X POST http://127.0.0.1:3000/tickets \
  -H 'content-type: application/json' \
  -d '{"subject":"Invoice is missing","description":"I cannot find it.","requesterEmail":"sam@example.com"}'
```

## Check

```sh
npm run typecheck
npm test
```

## License

[MIT](LICENSE)
