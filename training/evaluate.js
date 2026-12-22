// Measures how often the trained AI wins, on matches it has never seen. Usage: npm run evaluate
import { pathToFileURL } from 'node:url';
import { FIGHTERS } from '../src/engine/fighters.js';
import { chooseWith } from '../src/ai/brain.js';
import { BOTS } from '../src/ai/bots.js';
import { playMatch, seeded } from '../src/ai/match.js';

const IDS = Object.keys(FIGHTERS);

/** Win rate over many rounds with random characters, half on each side. A draw counts as half a win. */
export function winRate(choose, enemy, matches, seed, options = {}, power = 1) {
  const random = seeded(seed);
  let wins = 0;
  for (let i = 0; i < matches; i++) {
    const me = i % 2;
    const ids = [IDS[Math.floor(random() * IDS.length)], IDS[Math.floor(random() * IDS.length)]];
    const fight = playMatch({
      chooseA: me ? enemy : choose, chooseB: me ? choose : enemy, idA: ids[0], idB: ids[1],
      optionsA: me ? {} : options, optionsB: me ? options : {}, powerA: me ? 1 : power, powerB: me ? power : 1, seed: Math.floor(random() * 2 ** 31),
    });
    wins += fight.winner === me ? 1 : fight.winner === null ? 0.5 : 0;
  }
  return wins / matches;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { LEVELS } = await import('../src/ai/levels.js');
  const matches = 1000;
  console.log(`Win rate over ${matches} rounds per opponent`);
  for (const level of LEVELS) {
    const rates = Object.entries(BOTS).map(([name, bot]) => `${name} ${(winRate(chooseWith(level.weights), bot, matches, 99, level.options, level.power) * 100).toFixed(1)}%`);
    console.log(`${level.name.padEnd(10)} ${rates.join('  ')}`);
  }
}
