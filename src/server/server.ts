import { createServer, type ServerResponse } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, isAbsolute, relative, resolve } from 'node:path';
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

const PUBLIC_DIR = fileURLToPath(new URL('../../public/', import.meta.url));

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
};

/** Entrega arquivos de public/ (debug, arte). Bloqueia caminhos fora da pasta. */
async function serveStatic(pathname: string, res: ServerResponse): Promise<void> {
  const file = resolve(PUBLIC_DIR, '.' + pathname);
  const rel = relative(PUBLIC_DIR, file);
  if (rel.startsWith('..') || isAbsolute(rel)) {
    res.writeHead(403).end();
    return;
  }
  try {
    const info = await stat(file);
    if (!info.isFile()) throw new Error('not a file');
    const data = await readFile(file);
    res.writeHead(200, {
      'content-type': MIME[extname(file).toLowerCase()] ?? 'application/octet-stream',
      'cache-control': 'no-cache',
    });
    res.end(data);
  } catch {
    res.writeHead(404).end();
  }
}

export function lanAddresses(): string[] {
  return Object.values(networkInterfaces())
    .flat()
    .filter((a): a is NonNullable<typeof a> => !!a && a.family === 'IPv4' && !a.internal)
    .map((a) => a.address);
}

export function startServer(opts: ServerOptions = {}): Promise<RunningServer> {
  const log = (...args: unknown[]) => !opts.quiet && console.log(...args);

  const http = createServer(async (req, res) => {
    let pathname: string;
    try {
      pathname = decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname);
    } catch {
      res.writeHead(400).end();
      return;
    }
    if (pathname === '/health') {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify(game.getState()));
      return;
    }
    if (pathname === '/' || pathname === '/debug') pathname = '/debug.html';
    if (pathname === '/arte') {
      // Barra final necessária: a galeria usa caminhos relativos (arte.css, arte.js).
      res.writeHead(301, { location: '/arte/' }).end();
      return;
    }
    if (pathname === '/arte/') pathname = '/arte/demo.html';
    await serveStatic(pathname, res);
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
      for (const ip of lanAddresses()) {
        log(`  celulares: http://${ip}:${actualPort}   ·   arte: http://${ip}:${actualPort}/arte/`);
      }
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
