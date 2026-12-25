import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { TicketAlreadyClosedError, TicketNotFoundError } from '../src/domain/ticket.ts';
import { TicketService } from '../src/domain/ticket-service.ts';

const input = {
  subject: 'Cannot download my invoice',
  description: 'The download button does nothing.',
  requesterEmail: 'sam@example.com',
  priority: 'normal',
} as const;

describe('TicketService', () => {
  it('creates an open ticket with the next id and the current time', () => {
    const tickets = new TicketService(() => new Date('2026-01-05T10:00:00Z'));

    const first = tickets.create(input);
    const second = tickets.create(input);

    assert.equal(first.id, 'T-1');
    assert.equal(second.id, 'T-2');
    assert.equal(first.status, 'open');
    assert.equal(first.createdAt, '2026-01-05T10:00:00.000Z');
    assert.equal(first.closedAt, null);
  });

  it('records when a ticket was closed', () => {
    let time = new Date('2026-01-05T10:00:00Z');
    const tickets = new TicketService(() => time);
    const { id } = tickets.create(input);

    time = new Date('2026-01-05T12:30:00Z');
    const closed = tickets.close(id);

    assert.equal(closed.status, 'closed');
    assert.equal(closed.closedAt, '2026-01-05T12:30:00.000Z');
  });

  it('refuses to close a ticket twice', () => {
    const tickets = new TicketService();
    const { id } = tickets.create(input);
    tickets.close(id);

    assert.throws(() => tickets.close(id), TicketAlreadyClosedError);
  });

  it('reports an unknown ticket', () => {
    assert.throws(() => new TicketService().get('T-9'), TicketNotFoundError);
  });
});
