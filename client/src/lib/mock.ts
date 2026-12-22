// Servidor falso: simula uma partida com 2 bots para testar as telas sem rede.
import { PHASE_MS, type Action, type ClientToServer, type Phase, type Player, type RoomState, type Stats } from '../../../shared/types.ts';

const NEXT: Record<Phase, Phase> = {
  lobby: 'egg', egg: 'baby', baby: 'adult', adult: 'arena', arena: 'podium', podium: 'lobby',
};
const TICK = 250;
const DECAY = 0.03; // pontos por tick: ~0,12/s, cai bem devagar
const SLEEP_GAIN = 0.6; // energia por tick dormindo: ~2,4/s

// Efeito de cada ação; dormir é contínuo (ver tick).
export function effect(a: Action, score = 0): Partial<Stats> {
  if (a === 'feed') return { hunger: 12 };
  if (a === 'play') return { joy: Math.min(35, score * 3), energy: -10, hunger: -6 };
  return {};
}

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
const clamp = (v: number) => Math.min(100, Math.max(0, v));

// speed > 1 acelera a criação (abra o app com ?fast para speed 10); arena e pódio ficam no tempo real.
export function createMock(onState: (s: RoomState) => void, speed = 1): ClientToServer {
  const s: RoomState = { phase: 'lobby', msLeft: 0, players: [] };
  const busyUntil: Record<string, number> = {};
  let sum: Record<string, number> = {};
  let ticks = 0;

  const emit = () => onState(structuredClone(s));
  const caring = () => s.phase === 'baby' || s.phase === 'adult';

  const act = (p: Player, a: Action, score?: number) => {
    if (!caring()) return;
    if (a === 'sleep' || a === 'wake') { p.asleep = a === 'sleep'; p.reaction = p.asleep ? 'sleeping' : 'idle'; return; }
    if (p.asleep) return;
    for (const [k, v] of Object.entries(effect(a, score)) as [keyof Stats, number][]) p.stats[k] = clamp(p.stats[k] + v);
    p.reaction = a === 'feed' ? 'eating' : 'playing';
    busyUntil[p.id] = Date.now() + 1000;
  };

  const go = (phase: Phase) => {
    s.phase = phase;
    s.msLeft = phase === 'lobby' ? 0 : PHASE_MS[phase];
    for (const p of s.players) p.asleep = false;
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
    s.msLeft -= TICK * (s.phase === 'arena' || s.phase === 'podium' ? 1 : speed);
    if (caring()) {
      ticks++;
      for (const p of s.players) {
        const d = DECAY * speed;
        p.stats.hunger = clamp(p.stats.hunger - d);
        p.stats.joy = clamp(p.stats.joy - d);
        p.stats.energy = clamp(p.stats.energy + (p.asleep ? SLEEP_GAIN * speed : -d));
        if (p.asleep && p.stats.energy >= 100) p.asleep = false; // acorda sozinho descansado

        if (p.id !== 'me' && !p.asleep && Math.random() < 0.03 * speed) {
          const { hunger, energy, joy } = p.stats;
          const min = Math.min(hunger, energy, joy);
          if (min === energy) act(p, 'sleep');
          else act(p, min === hunger ? 'feed' : 'play', 3 + Math.floor(Math.random() * 8));
        }
        if (p.asleep) p.reaction = 'sleeping';
        else if ((busyUntil[p.id] ?? 0) < Date.now()) {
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
      const p = (id: string, nick: string, color: 0 | 1 | 2, ready: boolean): Player =>
        ({ id, nick, color, ready, asleep: false, stats: fresh(), reaction: 'idle' });
      s.players = [p('me', nick, 0, false), p('bot1', 'Bolinha', 1, true), p('bot2', 'Pipoca', 2, true)];
      ack('me');
      emit();
    },
    ready(value) {
      if (s.phase !== 'lobby') return;
      s.players[0].ready = value;
      if (s.players.every(p => p.ready)) go('egg');
      emit();
    },
    action(a, score) {
      act(s.players[0], a, score);
      emit();
    },
  };
}
