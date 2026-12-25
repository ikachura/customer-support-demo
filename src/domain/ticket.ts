export const TICKET_STATUSES = ['open', 'closed'] as const;
export type TicketStatus = (typeof TICKET_STATUSES)[number];

export const TICKET_PRIORITIES = ['low', 'normal', 'high'] as const;
export type TicketPriority = (typeof TICKET_PRIORITIES)[number];

export interface NewTicket {
  subject: string;
  description: string;
  requesterEmail: string;
  priority: TicketPriority;
}

export interface Ticket extends NewTicket {
  id: string;
  status: TicketStatus;
  createdAt: string;
  closedAt: string | null;
}

export class TicketNotFoundError extends Error {
  constructor(id: string) {
    super(`Ticket ${id} was not found`);
  }
}

export class TicketAlreadyClosedError extends Error {
  constructor(id: string) {
    super(`Ticket ${id} is already closed`);
  }
}
