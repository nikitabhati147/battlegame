// Teaches the AI to fight using an evolution strategy:
//   1. Make many copies of the brain, each changed slightly at random.
//   2. Let every copy fight the same opponents.
//   3. Move the brain towards the changes that scored well, and repeat.
// Opponents are simple bots and the AI's own older selves, so they get harder as it improves.
// Usage: npm run train -- [minutes]
import { Worker } from 'node:worker_threads';
import { availableParallelism, constants, setPriority } from 'node:os';
import { writeFileSync } from 'node:fs';
import { WEIGHTS, chooseWith } from '../src/ai/brain.js';
import { ALL_BOTS, BOTS, TRAINING_BOTS } from '../src/ai/bots.js';
import { seeded } from '../src/ai/match.js';
import { winRate } from './evaluate.js';

const MINUTES = Number(process.argv[2] || 5);
const PAIRS = 96;
const SIGMA = 0.12;
const RATE = 0.05;
const random = seeded(2026);
const gaussian = () => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());

setPriority(constants.priority.PRIORITY_LOW); // Everything else on the computer goes first.
const workers = Array.from({ length: Math.max(1, Math.floor(availableParallelism() / 2)) }, () => new Worker(new URL('./worker.js', import.meta.url)));
const evaluateAll = async (brains, opponents, seed) => {
  const size = Math.ceil(brains.length / workers.length);
  const parts = await Promise.all(workers.map((worker, i) => new Promise((resolve, reject) => {
    worker.once('error', reject);
    worker.once('message', ({ scores }) => { worker.removeAllListeners('error'); resolve(scores); });
    worker.postMessage({ id: i, brains: brains.slice(i * size, (i + 1) * size), opponents, seed });
  })));
  return parts.flat();
};

let brain = Float64Array.from({ length: WEIGHTS }, () => gaussian() * 0.3);
const mean = new Float64Array(WEIGHTS); // Adam optimiser: remembers recent directions to move smoothly.
const spread = new Float64Array(WEIGHTS);
const pastSelves = [];
const checkpoints = [];
const history = [];
const started = Date.now();
const elapsed = () => (Date.now() - started) / 60000;

const record = (generation) => {
  const rates = Object.fromEntries(Object.keys(BOTS).map((bot) => [bot, winRate(chooseWith(brain), BOTS[bot], 100, 777)]));
  history.push({ generation, ...rates });
  checkpoints.push({ generation, weights: Array.from(brain, (w) => Number(w.toFixed(3))), average: Object.values(rates).reduce((a, b) => a + b) / 4 });
  const used = {};
  const watched = chooseWith(brain);
  const spy = (seen) => { const action = watched(seen); used[action] = (used[action] || 0) + 1; return action; };
  const still = winRate(spy, ALL_BOTS.still, 10, 5);
  winRate(spy, BOTS.rusher, 20, 5);
  winRate(spy, BOTS.random, 20, 5);
  const all = Object.values(used).reduce((a, b) => a + b);
  console.log(`   beats someone standing still ${Math.round(still * 100)}%, uses`, Object.entries(used).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${Math.round((v / all) * 100)}%`).join(' '));
  console.log(`gen ${generation} ${elapsed().toFixed(1)}m`, Object.entries(rates).map(([k, v]) => `${k} ${Math.round(v * 100)}%`).join('  '));
};

record(0);
let generation = 0;
while (elapsed() < MINUTES) {
  generation++;
  const noise = Array.from({ length: PAIRS }, () => Float64Array.from({ length: WEIGHTS }, gaussian));
  const brains = noise.flatMap((n) => [brain.map((w, i) => w + SIGMA * n[i]), brain.map((w, i) => w - SIGMA * n[i])]);
  const opponents = [...TRAINING_BOTS, 'random', 'rusher', 'rusher'];
  for (let i = 0; i < 5 && pastSelves.length; i++) opponents.push(pastSelves[Math.floor(random() * pastSelves.length)]);
  const scores = await evaluateAll(brains, opponents, Math.floor(random() * 2 ** 31));

  // Use ranks instead of raw scores, so one lucky fight can't pull the brain too far.
  const order = scores.map((s, i) => [s, i]).sort((x, y) => x[0] - y[0]);
  const rank = new Array(scores.length);
  order.forEach(([, i], place) => { rank[i] = place / (scores.length - 1) - 0.5; });
  const rate = RATE * Math.max(0.2, 1 - elapsed() / MINUTES); // Big steps first, careful steps at the end.
  for (let w = 0; w < WEIGHTS; w++) {
    let gradient = 0;
    for (let p = 0; p < PAIRS; p++) gradient += (rank[2 * p] - rank[2 * p + 1]) * noise[p][w];
    gradient = gradient / (PAIRS * SIGMA) - 0.002 * brain[w];
    mean[w] = 0.9 * mean[w] + 0.1 * gradient;
    spread[w] = 0.99 * spread[w] + 0.01 * gradient * gradient;
    brain[w] += (rate * (mean[w] / (1 - 0.9 ** generation))) / (Math.sqrt(spread[w] / (1 - 0.99 ** generation)) + 1e-8);
  }
  if (generation % 10 === 0) {
    pastSelves.push(Array.from(brain));
    if (pastSelves.length > 20) pastSelves.splice(Math.floor(random() * 10), 1);
  }
  if (generation % 15 === 0) record(generation);
}
record(generation);
workers.forEach((w) => w.terminate());

writeFileSync(new URL('./history.json', import.meta.url), JSON.stringify({ minutes: MINUTES, history, checkpoints }));
console.log('saved training/history.json');
