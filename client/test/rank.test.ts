import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rank } from '../src/lib/mock.ts';

test('ordena do maior para o menor e agrupa empates', () => {
  assert.deepEqual(rank({ a: 50, b: 80.2, c: 79.8 }), [['b', 'c'], ['a']]);
  assert.deepEqual(rank({ a: 10, b: 20, c: 30 }), [['c'], ['b'], ['a']]);
});
