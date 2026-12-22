import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fightScript, hpAt } from '../src/lib/fight.ts';

test('a briga segue a classificação', () => {
  const f = fightScript([['a'], ['b'], ['c']]);
  assert.ok(hpAt(f, 'a', 1) > 0, 'o 1º termina de pé');
  assert.equal(hpAt(f, 'b', 1), 0);
  assert.equal(hpAt(f, 'c', 1), 0);
  assert.ok(f.koAt.c < f.koAt.b, 'o último cai primeiro');
  for (const h of f.hits) {
    assert.notEqual(h.from, h.to);
    assert.ok(f.koAt[h.from] >= h.t, 'quem já caiu não bate');
    assert.ok(h.dmg >= 0);
  }
});

test('empate no topo: os dois terminam de pé com a mesma vida', () => {
  const f = fightScript([['a', 'b'], ['c']]);
  assert.equal(hpAt(f, 'a', 1), hpAt(f, 'b', 1));
  assert.ok(hpAt(f, 'a', 1) > 0);
  assert.equal(hpAt(f, 'c', 1), 0);
});

test('é determinística', () => {
  assert.deepEqual(fightScript([['x'], ['y', 'z']]), fightScript([['x'], ['y', 'z']]));
});
