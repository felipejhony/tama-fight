// Conexão com o servidor real (Socket.IO). Mesma interface do servidor falso (mock.ts):
// traduz o contrato do servidor (src/shared/protocol.ts) para o do celular (shared/types.ts).
import { io, type Socket } from 'socket.io-client';
import type { ClientToServer, Player, Reaction, RoomState } from '../../../shared/types';
import type {
  ClientToServerEvents,
  GameState,
  MatchResult,
  PetColor,
  PetReaction,
  ServerToClientEvents,
} from '../../../src/shared/protocol';

const COLOR_INDEX: Record<PetColor, 0 | 1 | 2> = { purple: 0, green: 1, orange: 2 };
// O celular ainda não tem "happy": mostra como "idle" até o Pet ganhar essa cara.
const REACTION: Record<PetReaction, Reaction> = {
  idle: 'idle', eating: 'eating', sleeping: 'sleeping', playing: 'playing',
  hungry: 'hungry', tired: 'tired', sad: 'sad', happy: 'idle',
};
const ERRORS: Record<string, string> = {
  invalid_nickname: 'Apelido inválido.',
  room_full: 'A sala está cheia (3 jogadores).',
  match_in_progress: 'Partida em andamento. Espere acabar para entrar.',
};
const ID_KEY = 'arenaPetId';

/** Agrupa o ranking do servidor por posição: [[1º], [2º...], ...]; grupo com mais de um id = empate. */
export function groupRanking(result: MatchResult): string[][] {
  const byPlace = new Map<number, string[]>();
  for (const r of [...result.ranking].sort((a, b) => a.place - b.place)) {
    byPlace.set(r.place, [...(byPlace.get(r.place) ?? []), r.playerId]);
  }
  return [...byPlace.values()];
}

export function toRoomState(s: GameState, now = s.serverNow): RoomState {
  const players: Player[] = s.players.map(p => ({
    id: p.id,
    nick: p.nickname,
    color: COLOR_INDEX[p.color],
    ready: p.ready,
    stats: { hunger: p.stats.satiety, energy: p.stats.energy, joy: p.stats.joy },
    reaction: REACTION[p.reaction],
  }));
  const room: RoomState = {
    phase: s.phase,
    msLeft: s.phaseEndsAt === null ? 0 : Math.max(0, s.phaseEndsAt - now),
    players,
  };
  if (s.result) room.ranking = groupRanking(s.result);
  return room;
}

/**
 * @param url endereço do servidor, ex.: http://192.168.0.10:3000
 * @param onError mensagem para mostrar ao jogador (null = sem erro)
 */
export function createRemote(
  url: string,
  onState: (s: RoomState) => void,
  onError: (msg: string | null) => void = () => {},
): ClientToServer {
  const socket: Socket<ServerToClientEvents, ClientToServerEvents> = io(url);
  let last: GameState | null = null;
  let offset = 0; // relógio do servidor - relógio do celular
  let joined: { nick: string; ack: (id: string) => void } | null = null;

  const emit = () => last && onState(toRoomState(last, Date.now() + offset));

  const doJoin = () => {
    if (!joined) return;
    const { nick, ack } = joined;
    socket.emit('join', { nickname: nick, playerId: localStorage.getItem(ID_KEY) ?? undefined }, res => {
      if (!res.ok) {
        onError(ERRORS[res.error] ?? res.error);
        return;
      }
      onError(null);
      localStorage.setItem(ID_KEY, res.playerId);
      ack(res.playerId);
    });
  };

  socket.on('connect', () => {
    onError(null);
    doJoin(); // reconecta sozinho se a rede cair
  });
  socket.on('connect_error', () => onError(`Sem conexão com o servidor (${url}).`));
  socket.on('disconnect', () => onError('Conexão perdida. Tentando reconectar…'));
  socket.on('state', s => {
    last = s;
    offset = s.serverNow - Date.now();
    emit();
  });

  // O servidor manda o estado a cada segundo; o relógio na tela anda mais liso assim.
  setInterval(() => last?.phaseEndsAt && emit(), 250);

  return {
    join(nick, ack) {
      joined = { nick, ack };
      if (socket.connected) doJoin();
    },
    ready(value) {
      socket.emit('setReady', value);
    },
    action(a) {
      socket.emit('action', a);
    },
  };
}
