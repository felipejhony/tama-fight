import type { ActionType, Phase, Stats } from '../shared/protocol.js';

/** Valores provisórios — ajustar a dificuldade no dia 05. */

export const INITIAL_STATS: Stats = { satiety: 70, energy: 70, joy: 70 };

/** Efeito de cada ação nos atributos. */
export const ACTION_EFFECTS: Record<ActionType, Stats> = {
  feed: { satiety: +20, energy: -2, joy: 0 },
  rest: { satiety: -2, energy: +20, joy: -3 },
  play: { satiety: -5, energy: -8, joy: +20 },
};

/** Intervalo mínimo entre ações do mesmo jogador (ms, velocidade normal). */
export const ACTION_COOLDOWN_MS = 1_500;

/** Quanto tempo a reação de uma ação fica na tela (ms, velocidade normal). */
export const ACTION_REACTION_MS = 1_500;

/** Perda de atributos por segundo em cada fase de cuidado. */
export const DECAY_PER_SECOND: Partial<Record<Phase, Stats>> = {
  baby: { satiety: 1.5, energy: 1.0, joy: 1.2 },
  adult: { satiety: 2.0, energy: 1.4, joy: 1.6 },
};

/** Abaixo disso o pet fica faminto/cansado/triste. */
export const LOW_THRESHOLD = 25;
/** Acima disso (em todos os atributos) o pet fica feliz. */
export const HAPPY_THRESHOLD = 70;

export const TICK_MS = 1_000;

export function clamp(v: number, min = 0, max = 100): number {
  return Math.max(min, Math.min(max, v));
}

export function applyDelta(stats: Stats, delta: Stats, factor = 1): Stats {
  return {
    satiety: clamp(stats.satiety + delta.satiety * factor),
    energy: clamp(stats.energy + delta.energy * factor),
    joy: clamp(stats.joy + delta.joy * factor),
  };
}

export function mean(stats: Stats): number {
  return (stats.satiety + stats.energy + stats.joy) / 3;
}

export function round1(v: number): number {
  return Math.round(v * 10) / 10;
}
