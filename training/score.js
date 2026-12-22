import { FIGHTERS } from '../src/engine/fighters.js';
import { chooseWith } from '../src/ai/brain.js';
import { ALL_BOTS } from '../src/ai/bots.js';
import { playMatch, seeded } from '../src/ai/match.js';

const IDS = Object.keys(FIGHTERS);

/** How well a brain does: health left minus the enemy's health, plus a bonus for winning,
 *  points for style, and a small cost for keeping away from the fight. */
export function score(weights, opponents, seed) {
  const random = seeded(seed);
  const choose = chooseWith(weights);
  let total = 0;
  for (const opponent of opponents) {
    const me = random() < 0.5 ? 0 : 1; // Practise on both sides.
    const ids = [IDS[Math.floor(random() * IDS.length)], IDS[Math.floor(random() * IDS.length)]];
    const enemy = typeof opponent === 'string' ? ALL_BOTS[opponent] : chooseWith(opponent);
    let away = 0;
    const landed = { punch: 0, kick: 0, special: 0 };
    const watch = ({ fighters: [a, b], events }) => {
      away += Math.max(0, Math.abs(a.x - b.x) - 2);
      for (const e of events) if (e.type === 'hit' && e.by === me) landed[e.attack]++;
    };
    const fight = playMatch({
      watch,
      chooseA: me === 0 ? choose : enemy, chooseB: me === 0 ? enemy : choose,
      idA: ids[0], idB: ids[1], seed: Math.floor(random() * 2 ** 31),
      optionsA: { mistakes: 0.03 }, optionsB: { mistakes: 0.03 },
    });
    const mine = fight.fighters[me];
    const theirs = fight.fighters[1 - me];
    total += mine.health / mine.maxHealth - 1.5 * (theirs.health / theirs.maxHealth);
    if (mine.health > 0 && theirs.health > 0) total -= 0.5; // Running out of time is never a good result.
    total -= (0.15 * away) / fight.tick;
    const hits = landed.punch + landed.kick + landed.special;
    if (hits) total += 0.4 * (1 - Math.max(...Object.values(landed)) / hits); // Using only one move earns no style points.
    if (fight.winner === me) total += 0.6 + 0.4 * (1 - fight.tick / 3600);
  }
  return total / opponents.length;
}
