import type { FastifyInstance } from 'fastify';
import type { TicketService } from '../domain/ticket-service.ts';
import { ticketStats } from '../domain/ticket-stats.ts';
import {
  createTicketSchema,
  listQuerySchema,
  statsQuerySchema,
  ticketParamsSchema,
} from './schemas.ts';

export function registerTicketRoutes(app: FastifyInstance, tickets: TicketService): void {
  app.get('/tickets', async (request) => {
    const { status } = listQuerySchema.parse(request.query);
    return { tickets: tickets.list(status) };
  });

  app.get('/tickets/stats', async (request) => {
    const { priority } = statsQuerySchema.parse(request.query);
    return ticketStats(tickets.list(), priority);
  });

  app.get('/tickets/:id', async (request) => {
    const { id } = ticketParamsSchema.parse(request.params);
    return tickets.get(id);
  });

  app.post('/tickets', async (request, reply) => {
    const input = createTicketSchema.parse(request.body);
    reply.code(201);
    return tickets.create(input);
  });

  app.post('/tickets/:id/close', async (request) => {
    const { id } = ticketParamsSchema.parse(request.params);
    return tickets.close(id);
  });
}
