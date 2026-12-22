import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { networkInterfaces } from 'node:os';
import { fileURLToPath } from 'node:url';
import { Server } from 'socket.io';
import type { ClientToServerEvents, ServerToClientEvents } from '../shared/protocol.js';
import { Game, type GameOptions } from './game.js';

export interface ServerOptions extends GameOptions {
  port?: number;
  host?: string;
  quiet?: boolean;
}

export interface RunningServer {
  port: number;
  game: Game;
  close: () => Promise<void>;
}

const DEBUG_PAGE = fileURLToPath(new URL('../../public/debug.html', import.meta.url));

export function lanAddresses(): string[] {
  return Object.values(networkInterfaces())
    .flat()
    .filter((a): a is NonNullable<typeof a> => !!a && a.family === 'IPv4' && !a.internal)
    .map((a) => a.address);
}

export function startServer(opts: ServerOptions = {}): Promise<RunningServer> {
  const log = (...args: unknown[]) => !opts.quiet && console.log(...args);

  const http = createServer(async (req, res) => {
    if (req.url === '/' || req.url === '/debug') {
      try {
        res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
        res.end(await readFile(DEBUG_PAGE));
      } catch {
        res.writeHead(500).end('debug page missing');
      }
      return;
    }
    if (req.url === '/health') {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify(game.getState()));
      return;
    }
    res.writeHead(404).end();
  });

  // CORS liberado: o app Svelte roda no Vite (outra porta) durante o desenvolvimento.
  const io = new Server<ClientToServerEvents, ServerToClientEvents>(http, {
    cors: { origin: '*' },
  });

  let broadcastQueued = false;
  const game: Game = new Game(
    {
      onChange: () => {
        // Junta várias mudanças do mesmo ciclo num único envio.
        if (broadcastQueued) return;
        broadcastQueued = true;
        queueMicrotask(() => {
          broadcastQueued = false;
          io.emit('state', game.getState());
        });
      },
      onReaction: (playerId, action, reaction) => {
        io.emit('reaction', { playerId, action, reaction });
      },
    },
    opts,
  );

  let lastPhase = game.getState().phase;
  const timer = setInterval(() => {
    game.tick();
    const phase = game.getState().phase;
    if (phase !== lastPhase) {
      log(`[fase] ${lastPhase} -> ${phase}`);
      lastPhase = phase;
    }
  }, game.tickMs);

  io.on('connection', (socket) => {
    let playerId: string | null = null;
    socket.emit('state', game.getState());

    socket.on('join', (payload, ack) => {
      const res = game.join(payload ?? { nickname: '' });
      if (res.ok) {
        playerId = res.playerId;
        log(`[sala] ${payload.nickname} entrou (${res.color})`);
      }
      if (typeof ack === 'function') ack(res);
    });

    socket.on('setReady', (ready) => {
      if (playerId) game.setReady(playerId, ready);
    });

    socket.on('action', (type, ack) => {
      const res = playerId ? game.action(playerId, type) : ({ ok: false, error: 'not_joined' } as const);
      if (typeof ack === 'function') ack(res);
    });

    socket.on('disconnect', () => {
      if (playerId) game.disconnect(playerId);
    });
  });

  const port = opts.port ?? 3000;
  return new Promise((resolve) => {
    http.listen(port, opts.host ?? '0.0.0.0', () => {
      const addr = http.address();
      const actualPort = typeof addr === 'object' && addr ? addr.port : port;
      log(`Arena Pet rodando na porta ${actualPort} (timeScale=${game.timeScale}, minPlayers=${game.minPlayers})`);
      for (const ip of lanAddresses()) log(`  celulares: http://${ip}:${actualPort}`);
      resolve({
        port: actualPort,
        game,
        close: () =>
          new Promise<void>((done) => {
            clearInterval(timer);
            io.close(() => done());
          }),
      });
    });
  });
}
