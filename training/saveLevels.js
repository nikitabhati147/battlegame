// Turns a finished training run into the brains the game uses. Usage: node training/saveLevels.js
import { readFileSync, writeFileSync } from 'node:fs';

const { history, checkpoints } = JSON.parse(readFileSync(new URL('./history.json', import.meta.url)));
const at = (generation) => checkpoints.reduce((a, b) => (Math.abs(b.generation - generation) < Math.abs(a.generation - generation) ? b : a));
const best = checkpoints.reduce((a, b) => (b.average > a.average ? b : a));
const stages = [...new Map([at(0), at(15), at(best.generation / 2), best].map((c) => [c.generation, c])).values()];

writeFileSync(new URL('../src/ai/brains.js', import.meta.url),
  `// Made by training/saveLevels.js. Do not edit by hand.\nexport const BRAINS = ${JSON.stringify(stages.map(({ generation, weights }) => ({ generation, weights })))};\nexport const HISTORY = ${JSON.stringify(history.map((h) => Object.fromEntries(Object.entries(h).map(([k, v]) => [k, Number(v.toFixed(3))]))))};\n`);
console.log('stages', stages.map((s) => `${s.generation} (${Math.round(s.average * 100)}%)`).join(', '));

// Put the measured results in the README.
const readme = new URL('../README.md', import.meta.url);
const percent = (value) => `${Math.round(value * 100)}%`;
const step = Math.max(1, Math.floor(history.length / 6));
const rows = history.filter((h, i) => i % step === 0 || h.generation === best.generation);
const names = { random: 'Random buttons', rusher: 'Rusher', blocker: 'Blocker', kicker: 'Kicker (never trained against)' };
const table = [
  `| Generation | ${Object.values(names).join(' | ')} |`, '|---|---|---|---|---|',
  ...rows.map((h) => `| ${h.generation}${h.generation === best.generation ? ' (used in the game)' : ''} | ${Object.keys(names).map((n) => percent(h[n])).join(' | ')} |`),
].join('\n');
const text = readFileSync(readme, 'utf8');
writeFileSync(readme, text.replace(/<!-- results -->[\s\S]*?(?=\n## )/, `<!-- results -->\nHow often the AI wins as it trains, over 100 rounds against each opponent with random fighters:\n\n${table}\n`));
