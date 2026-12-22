import { startServer } from './server.js';

const num = (v: string | undefined) => (v ? Number(v) : undefined);

await startServer({
  port: num(process.env.PORT) ?? 3000,
  timeScale: num(process.env.TIME_SCALE) ?? 1,
  minPlayers: num(process.env.MIN_PLAYERS),
});
