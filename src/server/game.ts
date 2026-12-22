import { randomUUID } from 'node:crypto';
import {
  CARE_PHASES,
  MAX_PLAYERS,
  PET_COLORS,
  PHASE_DURATION_MS,
  type ActionAck,
  type ActionType,
  type GameState,
  type JoinAck,
  type JoinPayload,
  type MatchResult,
  type PetColor,
  type PetReaction,
  type Phase,
  type PlayerState,
  type RankingEntry,
  type Stats,
} from '../shared/protocol.js';
import {
  ACTION_COOLDOWN_MS,
  ACTION_EFFECTS,
  ACTION_REACTION_MS,
  DECAY_PER_SECOND,
  HAPPY_THRESHOLD,
  INITIAL_STATS,
  LOW_THRESHOLD,
  TICK_MS,
  applyDelta,
  mean,
  round1,
} from './rules.js';

const NEXT_PHASE: Record<Exclude<Phase, 'lobby'>, Phase> = {
  egg: 'baby',
  baby: 'adult',
  adult: 'arena',
  arena: 'podium',
  podium: 'lobby',
};

const ACTION_REACTION: Record<ActionType, PetReaction> = {
  feed: 'eating',
  rest: 'sleeping',
  play: 'playing',
};

interface Player {
  id: string;
  nickname: string;
  color: PetColor;
  ready: boolean;
  connected: boolean;
  stats: Stats;
  /** Soma das médias amostradas a cada tick de cuidado. */
  scoreSum: number;
  scoreSamples: number;
  lastActionAt: number;
  actionReaction: PetReaction | null;
  actionReactionUntil: number;
}

export interface GameOptions {
  /** Acelera o tempo (2 = duas vezes mais rápido). */
  timeScale?: number;
  /** Jogadores necessários para começar. */
  minPlayers?: number;
  now?: () => number;
}

export interface GameEvents {
  onChange: () => void;
  onReaction: (playerId: string, action: ActionType, reaction: PetReaction) => void;
}

/**
 * Regras da partida, sem rede. O servidor chama `tick()` periodicamente
 * e repassa as ações dos sockets.
 */
export class Game {
  readonly timeScale: number;
  readonly minPlayers: number;
  readonly tickMs: number;
  private readonly now: () => number;

  private players = new Map<string, Player>();
  private phase: Phase = 'lobby';
  private phaseEndsAt: number | null = null;
  private result: MatchResult | null = null;

  constructor(
    private readonly events: GameEvents,
    opts: GameOptions = {},
  ) {
    this.timeScale = opts.timeScale ?? 1;
    this.minPlayers = Math.max(1, Math.min(MAX_PLAYERS, opts.minPlayers ?? MAX_PLAYERS));
    this.now = opts.now ?? Date.now;
    this.tickMs = TICK_MS / this.timeScale;
  }

  // ---------- Entrada dos jogadores ----------

  join(payload: JoinPayload): JoinAck {
    // Reconexão
    if (payload.playerId) {
      const existing = this.players.get(payload.playerId);
      if (existing) {
        existing.connected = true;
        this.events.onChange();
        return { ok: true, playerId: existing.id, color: existing.color };
      }
    }

    const nickname = typeof payload.nickname === 'string' ? payload.nickname.trim().slice(0, 16) : '';
    if (!nickname) return { ok: false, error: 'invalid_nickname' };
    if (this.phase !== 'lobby') return { ok: false, error: 'match_in_progress' };
    if (this.players.size >= MAX_PLAYERS) return { ok: false, error: 'room_full' };

    const used = new Set([...this.players.values()].map((p) => p.color));
    const color = PET_COLORS.find((c) => !used.has(c))!;
    const player: Player = {
      id: randomUUID(),
      nickname,
      color,
      ready: false,
      connected: true,
      stats: { ...INITIAL_STATS },
      scoreSum: 0,
      scoreSamples: 0,
      lastActionAt: 0,
      actionReaction: null,
      actionReactionUntil: 0,
    };
    this.players.set(player.id, player);
    this.events.onChange();
    return { ok: true, playerId: player.id, color };
  }

  disconnect(playerId: string): void {
    const p = this.players.get(playerId);
    if (!p) return;
    if (this.phase === 'lobby') {
      this.players.delete(playerId);
    } else {
      p.connected = false;
      // Se todo mundo saiu, volta para o lobby.
      if (![...this.players.values()].some((x) => x.connected)) {
        this.players.clear();
        this.enterLobby();
      }
    }
    this.events.onChange();
  }

  setReady(playerId: string, ready: boolean): void {
    const p = this.players.get(playerId);
    if (!p || this.phase !== 'lobby') return;
    p.ready = !!ready;
    this.events.onChange();
    this.tryStart();
  }

  action(playerId: string, type: ActionType): ActionAck {
    const p = this.players.get(playerId);
    if (!p) return { ok: false, error: 'not_joined' };
    const effect = ACTION_EFFECTS[type as ActionType];
    if (!effect) return { ok: false, error: 'invalid_action' };
    if (!CARE_PHASES.includes(this.phase)) return { ok: false, error: 'wrong_phase' };

    const now = this.now();
    const cooldown = ACTION_COOLDOWN_MS / this.timeScale;
    const elapsed = now - p.lastActionAt;
    if (elapsed < cooldown) {
      return { ok: false, error: 'cooldown', retryInMs: Math.ceil(cooldown - elapsed) };
    }

    p.lastActionAt = now;
    p.stats = applyDelta(p.stats, effect);
    p.actionReaction = ACTION_REACTION[type];
    p.actionReactionUntil = now + ACTION_REACTION_MS / this.timeScale;
    this.events.onReaction(p.id, type, p.actionReaction);
    this.events.onChange();
    return { ok: true, stats: { ...p.stats } };
  }

  // ---------- Tempo ----------

  /** Chamado a cada `tickMs`. */
  tick(): void {
    const decay = DECAY_PER_SECOND[this.phase];
    if (decay) {
      for (const p of this.players.values()) {
        p.stats = applyDelta(p.stats, decay, -1);
        p.scoreSum += mean(p.stats);
        p.scoreSamples += 1;
      }
    }
    if (this.phaseEndsAt !== null && this.now() >= this.phaseEndsAt) {
      this.advancePhase();
    }
    this.events.onChange();
  }

  private tryStart(): void {
    const list = [...this.players.values()];
    if (list.length >= this.minPlayers && list.every((p) => p.ready)) {
      for (const p of list) {
        p.stats = { ...INITIAL_STATS };
        p.scoreSum = 0;
        p.scoreSamples = 0;
        p.lastActionAt = 0;
        p.actionReaction = null;
      }
      this.result = null;
      this.enterPhase('egg');
    }
  }

  private advancePhase(): void {
    if (this.phase === 'lobby') return;
    const next = NEXT_PHASE[this.phase];
    if (next === 'lobby') {
      // Revanche: volta ao lobby com placar zerado; cada um confirma "pronto" de novo.
      this.players.forEach((p, id) => (p.connected ? (p.ready = false) : this.players.delete(id)));
      this.enterLobby();
      return;
    }
    if (next === 'arena') this.result = this.computeResult();
    this.enterPhase(next);
  }

  private enterPhase(phase: Exclude<Phase, 'lobby'>): void {
    this.phase = phase;
    this.phaseEndsAt = this.now() + PHASE_DURATION_MS[phase] / this.timeScale;
  }

  private enterLobby(): void {
    this.phase = 'lobby';
    this.phaseEndsAt = null;
    this.result = null;
    for (const p of this.players.values()) {
      p.stats = { ...INITIAL_STATS };
      p.scoreSum = 0;
      p.scoreSamples = 0;
    }
  }

  // ---------- Resultado ----------

  private scoreOf(p: Player): number {
    return p.scoreSamples ? round1(p.scoreSum / p.scoreSamples) : round1(mean(p.stats));
  }

  computeResult(): MatchResult {
    const sorted = [...this.players.values()]
      .map((p) => ({ p, score: this.scoreOf(p) }))
      .sort((a, b) => b.score - a.score);

    const ranking: RankingEntry[] = [];
    sorted.forEach(({ p, score }, i) => {
      const prev = ranking[i - 1];
      const place = prev && prev.score === score ? prev.place : i + 1;
      ranking.push({ playerId: p.id, nickname: p.nickname, color: p.color, score, place });
    });
    return { ranking, winners: ranking.filter((r) => r.place === 1).map((r) => r.playerId) };
  }

  // ---------- Snapshot ----------

  private reactionOf(p: Player, now: number): PetReaction {
    if (p.actionReaction && now < p.actionReactionUntil) return p.actionReaction;
    if (!CARE_PHASES.includes(this.phase)) return 'idle';
    const { satiety, energy, joy } = p.stats;
    const lowest = Math.min(satiety, energy, joy);
    if (lowest < LOW_THRESHOLD) {
      if (lowest === satiety) return 'hungry';
      if (lowest === energy) return 'tired';
      return 'sad';
    }
    if (lowest >= HAPPY_THRESHOLD) return 'happy';
    return 'idle';
  }

  getState(): GameState {
    const now = this.now();
    const players: PlayerState[] = [...this.players.values()].map((p) => ({
      id: p.id,
      nickname: p.nickname,
      color: p.color,
      ready: p.ready,
      connected: p.connected,
      stats: {
        satiety: round1(p.stats.satiety),
        energy: round1(p.stats.energy),
        joy: round1(p.stats.joy),
      },
      reaction: this.reactionOf(p, now),
      score: this.scoreOf(p),
    }));
    return {
      phase: this.phase,
      phaseEndsAt: this.phaseEndsAt,
      serverNow: now,
      timeScale: this.timeScale,
      minPlayers: this.minPlayers,
      maxPlayers: MAX_PLAYERS,
      players,
      result: this.result,
    };
  }
}
