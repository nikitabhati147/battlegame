// Plays a whole round without graphics.
import { createFight, step } from '../engine/fight.js';
import { createController } from './brain.js';

/** A seeded random number generator (mulberry32), so every match can be replayed exactly. */
export function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function playMatch({ chooseA, chooseB, idA = 'arjuna', idB = 'arjuna', optionsA = {}, optionsB = {}, seed = 1, watch = null, powerA = 1, powerB = 1 }) {
  const random = seeded(seed);
  const fight = createFight(idA, idB, { boostsA: { power: powerA }, boostsB: { power: powerB } });
  const a = createController(chooseA, 0, { ...optionsA, random });
  const b = createController(chooseB, 1, { ...optionsB, random });
  while (!fight.over) {
    const inputA = a(fight);
    step(fight, inputA, b(fight));
    watch?.(fight);
  }
  return fight;
}
