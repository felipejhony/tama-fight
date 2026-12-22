// Servidor falso: simula uma partida com 2 bots para testar as telas sem rede.
import type { Action, ClientToServer, Phase, Player, Reaction, RoomState, Stats } from '../../../shared/types';

const DURATION: Record<Exclude<Phase, 'lobby'>, number> = {
  egg: 15_000,
  baby: 120_000,
  adult: 120_000,
  arena: 30_000,
  podium: 15_000,
};
const NEXT: Record<Phase, Phase> = {
  lobby: 'egg', egg: 'baby', baby: 'adult', adult: 'arena', arena: 'podium', podium: 'lobby',
};
const STAT: Record<Action, keyof Stats> = { feed: 'hunger', rest: 'energy', play: 'joy' };
const DOING: Record<Action, Reaction> = { feed: 'eating', rest: 'sleeping', play: 'playing' };
const TICK = 250;

// Agrupa ids por nota (arredondada) em ordem decrescente; notas iguais = empate.
export function rank(scores: Record<string, number>): string[][] {
  const groups = new Map<number, string[]>();
  for (const [id, s] of Object.entries(scores)) {
    const k = Math.round(s);
    groups.set(k, [...(groups.get(k) ?? []), id]);
  }
  return [...groups.entries()].sort((a, b) => b[0] - a[0]).map(([, ids]) => ids);
}

const fresh = (): Stats => ({ hunger: 70, energy: 70, joy: 70 });

// speed > 1 acelera o tempo (abra o app com ?fast para speed 10).
export function createMock(onState: (s: RoomState) => void, speed = 1): ClientToServer {
  const s: RoomState = { phase: 'lobby', msLeft: 0, players: [] };
  const busyUntil: Record<string, number> = {};
  let sum: Record<string, number> = {};
  let ticks = 0;

  const emit = () => onState(structuredClone(s));

  const act = (p: Player, a: Action) => {
    if (s.phase !== 'baby' && s.phase !== 'adult') return;
    const k = STAT[a];
    p.stats[k] = Math.min(100, p.stats[k] + 15);
    if (a === 'play') p.stats.energy = Math.max(0, p.stats.energy - 5); // brincar cansa
    p.reaction = DOING[a];
    busyUntil[p.id] = Date.now() + 1000;
  };

  const go = (phase: Phase) => {
    s.phase = phase;
    s.msLeft = phase === 'lobby' ? 0 : DURATION[phase];
    if (phase === 'egg') {
      for (const p of s.players) { p.stats = fresh(); p.reaction = 'idle'; }
      sum = {}; ticks = 0; delete s.ranking;
    }
    if (phase === 'arena') {
      s.ranking = rank(Object.fromEntries(s.players.map(p => [p.id, (sum[p.id] ?? 0) / Math.max(1, ticks)])));
    }
    if (phase === 'lobby') for (const p of s.players) p.ready = p.id !== 'me';
  };

  setInterval(() => {
    if (s.phase === 'lobby') return;
    s.msLeft -= TICK * speed;
    if (s.phase === 'baby' || s.phase === 'adult') {
      ticks++;
      for (const p of s.players) {
        const d = 0.5 * speed;
        p.stats.hunger = Math.max(0, p.stats.hunger - d);
        p.stats.energy = Math.max(0, p.stats.energy - d * 0.7);
        p.stats.joy = Math.max(0, p.stats.joy - d * 0.8);
        if (p.id !== 'me' && Math.random() < 0.08 * speed) {
          const low = (Object.keys(STAT) as Action[]).sort((a, b) => p.stats[STAT[a]] - p.stats[STAT[b]])[0];
          act(p, low);
        }
        if ((busyUntil[p.id] ?? 0) < Date.now()) {
          const { hunger, energy, joy } = p.stats;
          const min = Math.min(hunger, energy, joy);
          p.reaction = min >= 30 ? 'idle' : min === hunger ? 'hungry' : min === energy ? 'tired' : 'sad';
        }
        sum[p.id] = (sum[p.id] ?? 0) + (p.stats.hunger + p.stats.energy + p.stats.joy) / 3;
      }
    }
    if (s.msLeft <= 0) go(NEXT[s.phase]);
    emit();
  }, TICK);

  return {
    join(nick, ack) {
      s.players = [
        { id: 'me', nick, color: 0, ready: false, stats: fresh(), reaction: 'idle' },
        { id: 'bot1', nick: 'Bolinha', color: 1, ready: true, stats: fresh(), reaction: 'idle' },
        { id: 'bot2', nick: 'Pipoca', color: 2, ready: true, stats: fresh(), reaction: 'idle' },
      ];
      ack('me');
      emit();
    },
    ready(value) {
      if (s.phase !== 'lobby') return;
      s.players[0].ready = value;
      if (s.players.every(p => p.ready)) go('egg');
      emit();
    },
    action(a) {
      act(s.players[0], a);
      emit();
    },
  };
}
