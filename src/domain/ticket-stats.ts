import {
  TICKET_PRIORITIES,
  TICKET_STATUSES,
  type Ticket,
  type TicketPriority,
  type TicketStatus,
} from './ticket.ts';

export interface CloseTime {
  closedCount: number;
  averageMinutesToClose: number | null;
}

export interface TicketStats {
  total: number;
  byStatus: Record<TicketStatus, number>;
  byPriority: Record<TicketPriority, number>;
  averageMinutesToClose: number | null;
  closeTimeByPriority: Record<TicketPriority, CloseTime>;
}

/** Counts and average close times of all tickets, or of one priority. */
export function ticketStats(tickets: readonly Ticket[], priority?: TicketPriority): TicketStats {
  const selected = priority ? tickets.filter((ticket) => ticket.priority === priority) : tickets;

  return {
    total: selected.length,
    byStatus: countBy(TICKET_STATUSES, selected, (ticket) => ticket.status),
    byPriority: countBy(TICKET_PRIORITIES, selected, (ticket) => ticket.priority),
    averageMinutesToClose: closeTime(selected).averageMinutesToClose,
    closeTimeByPriority: Object.fromEntries(
      TICKET_PRIORITIES.map((key) => [
        key,
        closeTime(selected.filter((ticket) => ticket.priority === key)),
      ]),
    ) as Record<TicketPriority, CloseTime>,
  };
}

function countBy<K extends string>(
  keys: readonly K[],
  tickets: readonly Ticket[],
  keyOf: (ticket: Ticket) => K,
): Record<K, number> {
  return Object.fromEntries(
    keys.map((key) => [key, tickets.filter((ticket) => keyOf(ticket) === key).length]),
  ) as Record<K, number>;
}

function closeTime(tickets: readonly Ticket[]): CloseTime {
  const durations = tickets.flatMap(({ createdAt, closedAt }) =>
    closedAt === null ? [] : [Date.parse(closedAt) - Date.parse(createdAt)],
  );
  const closedCount = durations.length;
  if (closedCount === 0) return { closedCount, averageMinutesToClose: null };

  const totalMs = durations.reduce((sum, duration) => sum + duration, 0);
  // Math.round gives -0 for an average just below zero; adding 0 turns it into 0.
  return { closedCount, averageMinutesToClose: Math.round(totalMs / (closedCount * 60_000)) + 0 };
}
