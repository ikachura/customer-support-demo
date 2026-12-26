import { z } from 'zod';
import { TICKET_PRIORITIES, TICKET_STATUSES } from '../domain/ticket.ts';

export const listQuerySchema = z.strictObject({
  status: z.enum(TICKET_STATUSES).optional(),
});

export const statsQuerySchema = z.strictObject({
  priority: z.enum(TICKET_PRIORITIES).optional(),
});

export const ticketParamsSchema = z.strictObject({
  id: z.string().regex(/^T-\d+$/, 'Expected an id such as T-1'),
});

export const createTicketSchema = z.strictObject({
  subject: z.string().trim().min(1).max(120),
  description: z.string().trim().min(1).max(2000),
  requesterEmail: z.email(),
  priority: z.enum(TICKET_PRIORITIES).default('normal'),
});
