import { buildApp } from './http/app.ts';

const port = Number(process.env.PORT ?? 3000);
const address = await buildApp().listen({ port, host: '127.0.0.1' });
console.log(`Support ticket API on ${address}`);
