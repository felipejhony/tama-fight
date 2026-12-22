import { test } from 'node:test';
import assert from 'node:assert/strict';
import { groupRanking, toRoomState } from '../src/lib/remote.ts';

const player = (id: string, color: 'purple' | 'green' | 'orange', reaction = 'idle') => ({
  id, nickname: id.toUpperCase(), color, ready: true, connected: true,
  stats: { satiety: 10, energy: 20, joy: 30 }, reaction, score: 50,
});

test('agrupa o ranking do servidor por posição (empate no mesmo grupo)', () => {
  const ranking = [
    { playerId: 'c', nickname: 'C', color: 'orange', score: 10, place: 3 },
    { playerId: 'a', nickname: 'A', color: 'purple', score: 80, place: 1 },
    { playerId: 'b', nickname: 'B', color: 'green', score: 80, place: 1 },
  ] as const;
  assert.deepEqual(groupRanking({ ranking: [...ranking], winners: ['a', 'b'] }), [['a', 'b'], ['c']]);
});

test('converte o estado do servidor para o formato do celular', () => {
  const room = toRoomState({
    phase: 'baby', phaseEndsAt: 5_000, serverNow: 1_000, timeScale: 1, minPlayers: 3, maxPlayers: 3,
    players: [player('a', 'orange', 'happy') as any],
    result: null,
  });
  assert.equal(room.msLeft, 4_000);
  assert.equal(room.ranking, undefined);
  assert.deepEqual(room.players[0], {
    id: 'a', nick: 'A', color: 2, ready: true,
    stats: { hunger: 10, energy: 20, joy: 30 }, reaction: 'idle',
  });
});
