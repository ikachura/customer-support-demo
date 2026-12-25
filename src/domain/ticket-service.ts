import {
  TicketAlreadyClosedError,
  TicketNotFoundError,
  type NewTicket,
  type Ticket,
  type TicketStatus,
} from './ticket.ts';

/** Keeps tickets in memory: they are gone when the process stops. */
export class TicketService {
  #tickets = new Map<string, Ticket>();
  #now: () => Date;

  constructor(now: () => Date = () => new Date()) {
    this.#now = now;
  }

  list(status?: TicketStatus): Ticket[] {
    const all = [...this.#tickets.values()];
    return status ? all.filter((ticket) => ticket.status === status) : all;
  }

  get(id: string): Ticket {
    const ticket = this.#tickets.get(id);
    if (!ticket) throw new TicketNotFoundError(id);
    return ticket;
  }

  create(input: NewTicket): Ticket {
    const ticket: Ticket = {
      ...input,
      id: `T-${this.#tickets.size + 1}`,
      status: 'open',
      createdAt: this.#now().toISOString(),
      closedAt: null,
    };
    this.#tickets.set(ticket.id, ticket);
    return ticket;
  }

  close(id: string): Ticket {
    const ticket = this.get(id);
    if (ticket.status === 'closed') throw new TicketAlreadyClosedError(id);
    const closed: Ticket = { ...ticket, status: 'closed', closedAt: this.#now().toISOString() };
    this.#tickets.set(id, closed);
    return closed;
  }
}
