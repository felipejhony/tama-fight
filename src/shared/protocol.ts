/**
 * Arena Pet — contrato compartilhado entre servidor, celular (Svelte) e arte.
 * Este arquivo não depende de nada: pode ser copiado/importado pelo app do celular.
 */

// ---------- Fases da partida ----------

export const PHASES = ['lobby', 'egg', 'baby', 'adult', 'arena', 'podium'] as const;
export type Phase = (typeof PHASES)[number];

/** Duração de cada fase (ms) em velocidade normal. `lobby` espera todos ficarem prontos. */
export const PHASE_DURATION_MS: Record<Exclude<Phase, 'lobby'>, number> = {
  egg: 15_000,
  baby: 120_000,
  adult: 120_000,
  arena: 30_000,
  podium: 15_000,
};

/** Fases em que o jogador pode cuidar do pet. */
export const CARE_PHASES: readonly Phase[] = ['baby', 'adult'];

export const MAX_PLAYERS = 3;

// ---------- Pet ----------

export const PET_COLORS = ['purple', 'green', 'orange'] as const;
export type PetColor = (typeof PET_COLORS)[number];

export type ActionType = 'feed' | 'rest' | 'play';

export interface Stats {
  /** 0–100 */
  satiety: number;
  /** 0–100 */
  energy: number;
  /** 0–100 */
  joy: number;
}

/**
 * Reação que a arte deve mostrar.
 * eating/sleeping/playing: logo após uma ação (temporária).
 * hungry/tired/sad: algum atributo está baixo. happy: tudo alto.
 */
export type PetReaction =
  | 'idle'
  | 'eating'
  | 'sleeping'
  | 'playing'
  | 'hungry'
  | 'tired'
  | 'sad'
  | 'happy';

export interface PlayerState {
  id: string;
  nickname: string;
  color: PetColor;
  ready: boolean;
  connected: boolean;
  stats: Stats;
  reaction: PetReaction;
  /** Média parcial de saciedade/energia/alegria durante a criação (0–100). */
  score: number;
}

export interface RankingEntry {
  playerId: string;
  nickname: string;
  color: PetColor;
  score: number;
  /** 1 = primeiro. Empates recebem a mesma posição (1, 1, 3). */
  place: number;
}

export interface MatchResult {
  ranking: RankingEntry[];
  /** Ids dos vencedores (mais de um em caso de empate). */
  winners: string[];
}

export interface GameState {
  phase: Phase;
  /** Epoch ms em que a fase atual termina (null no lobby). Use com `serverNow` para corrigir relógio. */
  phaseEndsAt: number | null;
  serverNow: number;
  /** Fator de aceleração do tempo (1 = normal). */
  timeScale: number;
  minPlayers: number;
  maxPlayers: number;
  players: PlayerState[];
  /** Preenchido a partir da fase `arena`. */
  result: MatchResult | null;
}

// ---------- Eventos Socket.IO ----------

export interface JoinPayload {
  nickname: string;
  /** Envie o id recebido antes para reconectar no meio da partida. */
  playerId?: string;
}

export type JoinAck =
  | { ok: true; playerId: string; color: PetColor }
  | { ok: false; error: JoinError };

export type JoinError = 'invalid_nickname' | 'room_full' | 'match_in_progress';

export type ActionAck =
  | { ok: true; stats: Stats }
  | { ok: false; error: ActionError; retryInMs?: number };

export type ActionError = 'not_joined' | 'wrong_phase' | 'cooldown' | 'invalid_action';

export interface ReactionEvent {
  playerId: string;
  action: ActionType;
  reaction: PetReaction;
}

export interface ClientToServerEvents {
  join: (payload: JoinPayload, ack: (res: JoinAck) => void) => void;
  setReady: (ready: boolean) => void;
  action: (type: ActionType, ack?: (res: ActionAck) => void) => void;
}

export interface ServerToClientEvents {
  /** Estado completo — enviado a cada tick e a cada mudança. */
  state: (state: GameState) => void;
  /** Disparado na hora em que alguém faz uma ação (para animar o pet). */
  reaction: (event: ReactionEvent) => void;
}
