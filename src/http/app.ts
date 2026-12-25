import Fastify, { type FastifyInstance } from 'fastify';
import { z } from 'zod';
import { TicketAlreadyClosedError, TicketNotFoundError } from '../domain/ticket.ts';
import { TicketService } from '../domain/ticket-service.ts';
import { registerTicketRoutes } from './ticket-routes.ts';

export function buildApp(tickets: TicketService = new TicketService()): FastifyInstance {
  const app = Fastify();

  app.setErrorHandler((error, _request, reply) => {
    if (error instanceof z.ZodError) {
      const issues = error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      }));
      return reply.code(400).send({ error: 'Invalid input', issues });
    }
    if (error instanceof TicketNotFoundError) {
      return reply.code(404).send({ error: error.message });
    }
    if (error instanceof TicketAlreadyClosedError) {
      return reply.code(409).send({ error: error.message });
    }
    return reply.send(error);
  });

  registerTicketRoutes(app, tickets);
  return app;
}
