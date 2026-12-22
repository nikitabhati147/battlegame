import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFight, step, MOVES, ROUND_TICKS, ARENA_HALF, MAX_ENERGY } from '../src/engine/fight.js';

const run = (fight, ticks, a = {}, b = {}) => {
  const events = [];
  for (let i = 0; i < ticks; i++) events.push(...step(fight, a, b).events);
  return events;
};
const close = (idA = 'arjuna', idB = 'arjuna') => {
  const fight = createFight(idA, idB);
  fight.fighters[0].x = -0.6;
  fight.fighters[1].x = 0.6;
  return fight;
};

test('a punch in range takes health and gives energy', () => {
  const fight = close();
  const events = run(fight, 12, { punch: true });
  assert.equal(events.filter((e) => e.type === 'hit').length, 1);
  assert.equal(fight.fighters[1].health, 100 - MOVES.punch.damage);
  assert.ok(fight.fighters[0].energy > 0);
});

test('a punch out of range misses', () => {
  const fight = createFight('arjuna', 'arjuna');
  assert.equal(run(fight, 30, { punch: true }).filter((e) => e.type === 'hit').length, 0);
});

test('holding the button does not repeat the attack', () => {
  const fight = close();
  assert.equal(run(fight, 120, { punch: true }).filter((e) => e.type === 'swing').length, 1);
});

test('blocking removes most of the damage', () => {
  const fight = close();
  run(fight, 20, { kick: true }, { block: true });
  assert.ok(fight.fighters[1].health > 98 && fight.fighters[1].health < 100);
});

test('blocking forever breaks the guard', () => {
  const fight = close();
  const events = [];
  for (let i = 0; i < 6; i++) {
    fight.fighters[0].x = fight.fighters[1].x - 1.2;
    events.push(...run(fight, 1, { kick: true }, { block: true }), ...run(fight, 39, {}, { block: true }));
  }
  assert.ok(events.some((e) => e.type === 'guardBreak'));
});

test('repeating one attack makes it weaker, and mixing makes it strong again', () => {
  const fight = createFight('arjuna', 'arjuna');
  const [a, b] = fight.fighters;
  const hit = (attack) => {
    a.x = -0.6; b.x = 0.6; b.state = 'idle'; b.stun = b.safe = b.combo = 0; b.health = b.maxHealth;
    let damage = 0;
    for (let i = 0; i < 60; i++) { step(fight, { [attack]: i === 0 }); for (const e of fight.events) if (e.type === 'hit') damage = e.damage; }
    return damage;
  };
  const kicks = [hit('kick'), hit('kick'), hit('kick'), hit('kick')];
  assert.ok(kicks[0] === kicks[1] && kicks[2] < kicks[1] && kicks[3] < kicks[2], `${kicks}`);
  hit('punch');
  assert.equal(hit('kick'), kicks[0]);
});

test('holding a block tires you out even if nobody attacks', () => {
  const fight = createFight('arjuna', 'arjuna');
  run(fight, 170, {}, { block: true });
  assert.equal(fight.fighters[1].state, 'dizzy');
});

test('a special needs full energy and uses it up', () => {
  const fight = close();
  assert.equal(run(fight, 60, { special: true }).length, 0);
  run(fight, 1);
  fight.fighters[0].energy = MAX_ENERGY;
  assert.ok(run(fight, 40, { special: true }).some((e) => e.type === 'hit' && e.down));
  assert.equal(fight.fighters[0].energy, 0);
});

test('two punches at the same moment hit each other', () => {
  const fight = close();
  run(fight, 12, { punch: true }, { punch: true });
  assert.equal(fight.fighters[0].health, fight.fighters[1].health);
  assert.ok(fight.fighters[0].health < 100);
});

test('mashing punch ends in a knockdown, not an endless combo', () => {
  const fight = close();
  let biggest = 0;
  let down = false;
  for (let i = 0; i < 300; i++) {
    fight.fighters[0].x = Math.max(-ARENA_HALF, fight.fighters[1].x - 1.1);
    for (const e of step(fight, { punch: i % 2 === 0 }, {}).events) {
      if (e.type === 'hit') { biggest = Math.max(biggest, e.combo); down ||= e.down; }
    }
  }
  assert.ok(down);
  assert.ok(biggest <= 4, `combo of ${biggest}`);
});

test('fighters stay in the arena and out of each other', () => {
  const fight = createFight('chitra', 'bhima');
  run(fight, 400, { left: true }, { left: true });
  const [a, b] = fight.fighters;
  assert.ok(a.x >= -ARENA_HALF);
  assert.ok(b.x - a.x > 0.9);
});

test('fighters turn round after a jump over', () => {
  const fight = close();
  fight.fighters[0].x = 1.8;
  step(fight);
  assert.equal(fight.fighters[0].facing, -1);
  assert.equal(fight.fighters[1].facing, 1);
});

test('time running out ends the round, and equal health is a draw', () => {
  const fight = createFight('arjuna', 'arjuna');
  run(fight, ROUND_TICKS);
  assert.equal(fight.over, true);
  assert.equal(fight.winner, null);
});
