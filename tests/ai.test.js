import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFight } from '../src/engine/fight.js';
import { INPUTS, WEIGHTS, ACTIONS, observe, think, chooseWith, createController } from '../src/ai/brain.js';
import { BOTS } from '../src/ai/bots.js';
import { playMatch, seeded } from '../src/ai/match.js';

const random = seeded(5);
const weights = Array.from({ length: WEIGHTS }, () => random() - 0.5);

test('the brain gets the inputs it expects and scores every action', () => {
  const seen = observe(createFight('arjuna', 'chitra'), 0);
  assert.equal(seen.length, INPUTS);
  const scores = think(weights, seen);
  assert.equal(scores.length, ACTIONS.length);
  assert.ok(scores.every(Number.isFinite));
});

test('both sides see the same thing in a mirrored fight', () => {
  const fight = createFight('arjuna', 'arjuna');
  assert.deepEqual(observe(fight, 0).map((n) => n + 0), observe(fight, 1).map((n) => n + 0));
});

test('the AI reacts late, like a person', () => {
  const fight = createFight('arjuna', 'arjuna');
  const distances = [];
  const control = createController((seen) => { distances.push(seen[0] * 4); return 'wait'; }, 0, { delay: 12 });
  for (let tick = 0; tick <= 24; tick++) {
    fight.fighters[1].x = 2.5 + tick * 0.1;
    control(fight);
  }
  // At tick 24 it should be looking at tick 12.
  assert.ok(Math.abs(distances.at(-1) - (5 + 12 * 0.1)) < 1e-9);
});

test('the same seed replays exactly the same match', () => {
  const play = () => playMatch({ chooseA: chooseWith(weights), chooseB: BOTS.random, seed: 42 });
  assert.deepEqual(play().fighters, play().fighters);
});
