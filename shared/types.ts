// Contrato entre servidor e celulares. Proposta beta: combinar com o trio antes de mudar.

export type Phase = 'lobby' | 'egg' | 'baby' | 'adult' | 'arena' | 'podium';
// feed: um milho arrastado até o bico · sleep/wake: apagar/acender a luz · play: fim do minijogo (score = grãos pegos)
export type Action = 'feed' | 'sleep' | 'wake' | 'play';
export type Reaction = 'idle' | 'eating' | 'sleeping' | 'playing' | 'hungry' | 'tired' | 'sad';

export const PHASE_MS = { egg: 15_000, baby: 120_000, adult: 120_000, arena: 30_000, podium: 15_000 } as const;

export interface Stats {
  hunger: number; // saciedade 0–100
  energy: number; // 0–100
  joy: number; // alegria 0–100
}

export interface Player {
  id: string;
  nick: string;
  color: 0 | 1 | 2;
  ready: boolean;
  asleep: boolean; // luz apagada: energia sobe, não aceita outras ações
  stats: Stats;
  reaction: Reaction;
}

export interface RoomState {
  phase: Phase;
  msLeft: number; // tempo restante da fase (não um horário: os relógios dos celulares não batem)
  players: Player[];
  ranking?: string[][]; // grupos de ids, do 1º lugar para baixo; grupo com mais de um id = empate
}

// Tipos de eventos para o Socket.IO: new Server<ClientToServer, ServerToClient>() / io() as Socket<ServerToClient, ClientToServer>
export interface ClientToServer {
  join(nick: string, ack: (id: string) => void): void;
  ready(value: boolean): void; // voltar à sala com todos prontos = revanche
  action(a: Action, score?: number): void;
}

export interface ServerToClient {
  state(s: RoomState): void; // sempre o estado inteiro
}
