import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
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
