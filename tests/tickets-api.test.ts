import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { TicketService } from '../src/domain/ticket-service.ts';
import { buildApp } from '../src/http/app.ts';

const payload = {
  subject: 'Password reset email never arrives',
  description: 'I asked for it twice this morning.',
  requesterEmail: 'alex@example.com',
};

describe('tickets API', () => {
  it('creates a ticket and returns it by id', async () => {
    const app = buildApp();

    const created = await app.inject({ method: 'POST', url: '/tickets', payload });
    const read = await app.inject({ url: '/tickets/T-1' });

    assert.equal(created.statusCode, 201);
    assert.equal(created.json().priority, 'normal');
    assert.deepEqual(read.json(), created.json());
  });

  it('filters the list by status', async () => {
    const app = buildApp();
    await app.inject({ method: 'POST', url: '/tickets', payload });
    await app.inject({ method: 'POST', url: '/tickets', payload });
    await app.inject({ method: 'POST', url: '/tickets/T-1/close' });

    const open = await app.inject({ url: '/tickets?status=open' });
    const all = await app.inject({ url: '/tickets' });

    assert.deepEqual(open.json().tickets.map((ticket: { id: string }) => ticket.id), ['T-2']);
    assert.equal(all.json().tickets.length, 2);
  });

  it('rejects invalid input with 400', async () => {
    const app = buildApp();

    const badBody = await app.inject({
      method: 'POST',
      url: '/tickets',
      payload: { ...payload, requesterEmail: 'not-an-email' },
    });
    const badQuery = await app.inject({ url: '/tickets?status=lost' });
    const badId = await app.inject({ url: '/tickets/42' });

    assert.equal(badBody.statusCode, 400);
    assert.equal(badBody.json().issues[0].path, 'requesterEmail');
    assert.equal(badQuery.statusCode, 400);
    assert.equal(badId.statusCode, 400);
  });

  it('answers 404 for an unknown ticket and 409 for a second close', async () => {
    const app = buildApp();
    await app.inject({ method: 'POST', url: '/tickets', payload });
    await app.inject({ method: 'POST', url: '/tickets/T-1/close' });

    const unknown = await app.inject({ url: '/tickets/T-9' });
    const again = await app.inject({ method: 'POST', url: '/tickets/T-1/close' });

    assert.equal(unknown.statusCode, 404);
    assert.equal(again.statusCode, 409);
  });
});

describe('GET /tickets/stats', () => {
  it('returns the statistics, including tickets changed since the last request', async () => {
    let time = new Date('2026-01-05T10:00:00Z');
    const app = buildApp(new TicketService(() => time));
    const create = (priority: string) =>
      app.inject({ method: 'POST', url: '/tickets', payload: { ...payload, priority } });

    const before = await app.inject({ url: '/tickets/stats' });
    await create('normal');
    await create('high');
    await create('normal');
    time = new Date('2026-01-05T10:30:00Z');
    await app.inject({ method: 'POST', url: '/tickets/T-1/close' });
    time = new Date('2026-01-05T11:00:00Z');
    await app.inject({ method: 'POST', url: '/tickets/T-2/close' });
    const after = await app.inject({ url: '/tickets/stats' });

    assert.equal(before.statusCode, 200);
    assert.equal(before.json().total, 0);
    assert.equal(after.statusCode, 200);
    assert.deepEqual(after.json(), {
      total: 3,
      byStatus: { open: 1, closed: 2 },
      byPriority: { low: 0, normal: 2, high: 1 },
      averageMinutesToClose: 45,
      closeTimeByPriority: {
        low: { closedCount: 0, averageMinutesToClose: null },
        normal: { closedCount: 1, averageMinutesToClose: 30 },
        high: { closedCount: 1, averageMinutesToClose: 60 },
      },
    });
  });

  it('limits the statistics to the requested priority', async () => {
    const app = buildApp();
    for (const priority of ['low', 'normal', 'normal', 'high', 'high', 'high']) {
      await app.inject({ method: 'POST', url: '/tickets', payload: { ...payload, priority } });
    }

    for (const [priority, count] of [['low', 1], ['normal', 2], ['high', 3]] as const) {
      const response = await app.inject({ url: `/tickets/stats?priority=${priority}` });

      assert.equal(response.statusCode, 200);
      assert.equal(response.json().total, count);
      assert.deepEqual(response.json().byPriority, { low: 0, normal: 0, high: 0, [priority]: count });
    }
  });

  it('answers 200 with empty statistics when no ticket has the priority', async () => {
    const app = buildApp();
    await app.inject({ method: 'POST', url: '/tickets', payload });

    const response = await app.inject({ url: '/tickets/stats?priority=high' });

    const nothing = { closedCount: 0, averageMinutesToClose: null };
    assert.equal(response.statusCode, 200);
    assert.deepEqual(response.json(), {
      total: 0,
      byStatus: { open: 0, closed: 0 },
      byPriority: { low: 0, normal: 0, high: 0 },
      averageMinutesToClose: null,
      closeTimeByPriority: { low: nothing, normal: nothing, high: nothing },
    });
  });

  it('rejects a priority that is not low, normal or high', async () => {
    const app = buildApp();

    for (const query of ['priority=', 'priority=High', 'priority=urgent', 'priority=low&priority=high']) {
      const response = await app.inject({ url: `/tickets/stats?${query}` });

      assert.equal(response.statusCode, 400, query);
      assert.equal(response.json().error, 'Invalid input', query);
      assert.equal(response.json().issues[0].path, 'priority', query);
    }
  });

  it('rejects an unknown query parameter', async () => {
    const app = buildApp();

    for (const query of ['status=open', 'priority=high&foo=1']) {
      const response = await app.inject({ url: `/tickets/stats?${query}` });

      assert.equal(response.statusCode, 400, query);
      assert.equal(response.json().error, 'Invalid input', query);
      // An unknown key is reported on the query as a whole, not on a field.
      assert.equal(response.json().issues[0].path, '', query);
    }
  });
});
