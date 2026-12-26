import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Ticket, TicketPriority } from '../src/domain/ticket.ts';
import { ticketStats } from '../src/domain/ticket-stats.ts';

const createdAt = '2026-01-05T10:00:00.000Z';

function open(priority: TicketPriority = 'normal'): Ticket {
  return {
    id: 'T-1',
    subject: 'Cannot download my invoice',
    description: 'The download button does nothing.',
    requesterEmail: 'sam@example.com',
    priority,
    status: 'open',
    createdAt,
    closedAt: null,
  };
}

function closedAfter(seconds: number, priority: TicketPriority = 'normal'): Ticket {
  const closedAt = new Date(Date.parse(createdAt) + seconds * 1000).toISOString();
  return { ...open(priority), status: 'closed', closedAt };
}

const nothing = { closedCount: 0, averageMinutesToClose: null };

const empty = {
  total: 0,
  byStatus: { open: 0, closed: 0 },
  byPriority: { low: 0, normal: 0, high: 0 },
  averageMinutesToClose: null,
  closeTimeByPriority: { low: nothing, normal: nothing, high: nothing },
};

describe('ticketStats', () => {
  it('gives every key with 0 and null when there are no tickets', () => {
    assert.deepEqual(ticketStats([]), empty);
  });

  it('counts open tickets and gives no averages for them', () => {
    assert.deepEqual(ticketStats([open('low'), open('high'), open('high')]), {
      ...empty,
      total: 3,
      byStatus: { open: 3, closed: 0 },
      byPriority: { low: 1, normal: 0, high: 2 },
    });
  });

  it('rounds once, after averaging, with half a minute rounding up', () => {
    const average = (...seconds: number[]) =>
      ticketStats(seconds.map((value) => closedAfter(value))).averageMinutesToClose;

    assert.equal(average(30, 90), 1);
    assert.equal(average(120, 180), 3);
    assert.equal(average(29), 0);
  });

  it('keeps negative durations and never gives -0', () => {
    assert.equal(ticketStats([closedAfter(-600)]).averageMinutesToClose, -10);

    const stats = ticketStats([closedAfter(-30)]);
    assert.equal(stats.averageMinutesToClose, 0);
    assert.equal(stats.closeTimeByPriority.normal.averageMinutesToClose, 0);
  });

  it('averages over closed tickets, not over the priority averages', () => {
    const stats = ticketStats([
      closedAfter(600, 'low'),
      closedAfter(600, 'low'),
      closedAfter(600, 'low'),
      closedAfter(3000, 'high'),
      open('high'),
      open('normal'),
    ]);

    assert.equal(stats.averageMinutesToClose, 20);
    assert.deepEqual(stats.closeTimeByPriority, {
      low: { closedCount: 3, averageMinutesToClose: 10 },
      normal: nothing,
      high: { closedCount: 1, averageMinutesToClose: 50 },
    });
  });

  it('takes every value from the requested priority only', () => {
    const tickets = [
      open('low'),
      closedAfter(600, 'low'),
      closedAfter(1200, 'normal'),
      open('high'),
      closedAfter(1800, 'high'),
    ];

    for (const [priority, minutes] of [['low', 10], ['normal', 20], ['high', 30]] as const) {
      const opened = priority === 'normal' ? 0 : 1;
      assert.deepEqual(ticketStats(tickets, priority), {
        total: opened + 1,
        byStatus: { open: opened, closed: 1 },
        byPriority: { ...empty.byPriority, [priority]: opened + 1 },
        averageMinutesToClose: minutes,
        closeTimeByPriority: {
          ...empty.closeTimeByPriority,
          [priority]: { closedCount: 1, averageMinutesToClose: minutes },
        },
      });
    }
  });

  it('is empty when no ticket has the requested priority', () => {
    assert.deepEqual(ticketStats([open('low'), closedAfter(60, 'normal')], 'high'), empty);
  });
});
