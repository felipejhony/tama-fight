// Contrato entre servidor e celulares. Proposta beta: combinar com o trio antes de mudar.

export type Phase = 'lobby' | 'egg' | 'baby' | 'adult' | 'arena' | 'podium';
export type Action = 'feed' | 'rest' | 'play';
export type Reaction = 'idle' | 'eating' | 'sleeping' | 'playing' | 'hungry' | 'tired' | 'sad';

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
  action(a: Action): void;
}

export interface ServerToClient {
  state(s: RoomState): void; // sempre o estado inteiro
}
