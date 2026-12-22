/**
 * Simula uma partida completa com 3 bots conectados por Socket.IO.
 * Uso: npm run simulate            (tempo 30x mais rápido)
 *      TIME_SCALE=10 npm run simulate
 */
import { io, type Socket } from 'socket.io-client';
import { startServer } from '../src/server/server.js';
import type {
  ActionType,
  ClientToServerEvents,
  GameState,
  MatchResult,
  Phase,
  ServerToClientEvents as ServerToClient,
  Stats,
} from '../src/shared/protocol.js';

type Client = Socket<ServerToClient, ClientToServerEvents>;

type Strategy = (stats: Stats) => ActionType;

const strategies: Record<string, Strategy> = {
  // Cuida do atributo mais baixo.
  Cuidadoso: (s) => {
    const min = Math.min(s.satiety, s.energy, s.joy);
    return min === s.satiety ? 'feed' : min === s.energy ? 'rest' : 'play';
  },
  // Só alimenta.
  Guloso: () => 'feed',
  // Aleatório.
  Caotico: () => (['feed', 'rest', 'play'] as const)[Math.floor(Math.random() * 3)],
};

const timeScale = Number(process.env.TIME_SCALE ?? 30);
const server = await startServer({ port: 0, timeScale, minPlayers: 3, quiet: false });
const url = `http://127.0.0.1:${server.port}`;

const results = new Map<string, MatchResult>();

function runBot(name: string, strategy: Strategy): Promise<void> {
  return new Promise((resolve, reject) => {
    const socket: Client = io(url, { transports: ['websocket'] });
    let myId = '';
    let phase: Phase = 'lobby';
    let actTimer: NodeJS.Timeout | undefined;
    let last: GameState | undefined;

    socket.on('connect', () => {
      socket.emit('join', { nickname: name }, (res) => {
        if (!res.ok) return reject(new Error(`${name}: ${res.error}`));
        myId = res.playerId;
        socket.emit('setReady', true);
      });
    });

    socket.on('state', (state) => {
      last = state;
      if (state.result && !results.has(name)) results.set(name, state.result);

      if (state.phase === phase) return;
      const prev = phase;
      phase = state.phase;

      if (phase === 'baby' && !actTimer) {
        // Toca num botão a cada ~cooldown (com tempo acelerado).
        actTimer = setInterval(() => {
          const me = last?.players.find((p) => p.id === myId);
          if (me) socket.emit('action', strategy(me.stats));
        }, 1600 / timeScale);
      }
      if (phase === 'arena') clearInterval(actTimer);
      if (prev === 'podium' && phase === 'lobby') {
        socket.close();
        resolve();
      }
    });
  });
}

const t0 = Date.now();
await Promise.all(Object.entries(strategies).map(([n, s]) => runBot(n, s)));

console.log(`\nPartida simulada em ${((Date.now() - t0) / 1000).toFixed(1)}s (timeScale=${timeScale})`);
const all = [...results.values()].map((r) => JSON.stringify(r));
const same = all.length === 3 && all.every((r) => r === all[0]);
const result = results.values().next().value as MatchResult;
console.log('\nPódio:');
for (const r of result.ranking) {
  const crown = result.winners.includes(r.playerId) ? ' 👑' : '';
  console.log(`  ${r.place}º  ${r.nickname.padEnd(10)} ${r.color.padEnd(7)} média ${r.score}${crown}`);
}
console.log(`\nOs três clientes receberam o mesmo pódio: ${same ? 'SIM' : 'NÃO'}`);

await server.close();
process.exit(same ? 0 : 1);
