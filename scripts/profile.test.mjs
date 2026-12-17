import test from 'node:test';
import assert from 'node:assert/strict';
import { strike, outcome, section } from './profile.mjs';

const fresh = { hp: 20, foe: 1, strikes: 0, last: 0, log: [] };
const rolls = (...r) => () => r.shift();

test('the difference is the damage, whichever die is higher', () => {
  assert.equal(strike(fresh, 'a', rolls(6, 1)).hp, 15);
  assert.equal(strike(fresh, 'a', rolls(1, 4)).hp, 17);
  assert.equal(outcome(strike(fresh, 'a', rolls(3, 3)).log[0]), 'Miss');
});

test('a killing blow brings a new stranger at full health', () => {
  const s = strike({ ...fresh, hp: 2 }, 'a', rolls(6, 1));
  assert.deepEqual([s.hp, s.foe, s.log[0].fell], [20, 2, true]);
});

test('real dice stay in range and the log keeps five', () => {
  let s = fresh;
  for (let i = 0; i < 500; i++) {
    s = strike(s, 'a');
    const { d6, d4 } = s.log[0];
    assert.ok(d6 >= 1 && d6 <= 6 && d4 >= 1 && d4 <= 4 && s.hp > 0 && s.hp <= 20);
  }
  assert.equal(s.log.length, 5);
});

test('section replaces only what is between its markers', () => {
  assert.equal(section('x<!-- a:start -->old<!-- a:end -->y', 'a', 'new'), 'x<!-- a:start -->\nnew\n<!-- a:end -->y');
  assert.throws(() => section('nothing', 'a', 'new'));
});
