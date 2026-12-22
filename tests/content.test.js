import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { FIGHTERS, HEROES } from '../src/engine/fighters.js';
import { CHAPTERS, BLESSINGS, PROLOGUE, boostsFrom } from '../src/story.js';
import { LEVELS } from '../src/ai/levels.js';
import { WEIGHTS, chooseWith } from '../src/ai/brain.js';
import { ALL_BOTS, BOTS } from '../src/ai/bots.js';
import { winRate } from '../training/evaluate.js';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('every chapter uses a real fighter, arena and level', () => {
  const arenas = read('src/view/arenas.js');
  for (const chapter of CHAPTERS) {
    assert.ok(FIGHTERS[chapter.enemy], chapter.enemy);
    assert.ok(arenas.includes(`\n  ${chapter.arena}: {`), chapter.arena);
    assert.ok(LEVELS[chapter.level]);
    assert.ok(chapter.before.length && chapter.after.length);
  }
  assert.ok(PROLOGUE.length && HEROES.every((id) => FIGHTERS[id]));
});

test('every fighter has a look and a costume', () => {
  const model = read('src/view/fighterModel.js');
  const looks = read('src/view/looks.js');
  for (const id of Object.keys(FIGHTERS)) {
    assert.ok(looks.includes(`\n  ${id}: { build`), id);
    assert.ok(model.includes(`\n    ${id}() {`), id);
  }
});

test('blessings add up', () => {
  assert.deepEqual(boostsFrom([]), { power: 1, health: 0, energy: 1 });
  assert.equal(boostsFrom(['life', 'life']).health, 30);
  assert.equal(Object.keys(BLESSINGS).length, 3);
});

test('the trained AI beats an opponent it never trained against, and harder levels are harder', () => {
  const rates = LEVELS.map((level) => {
    assert.equal(level.weights.length, WEIGHTS);
    return winRate(chooseWith(level.weights), BOTS.kicker, 200, 31, level.options, level.power);
  });
  assert.ok(rates.at(-1) > 0.75, `hardest level won ${rates.at(-1)}`);
  assert.ok(rates[0] < rates.at(-1) - 0.15, `win rates by level: ${rates}`);
});

test('the AI goes and gets someone who just stands there', () => {
  const best = LEVELS.at(-1);
  assert.ok(winRate(chooseWith(best.weights), ALL_BOTS.still, 20, 3, best.options) >= 0.95);
});

test('imports point at files that exist, with the exact same capital letters', () => {
  // Windows ignores capital letters in file names. The servers that host the game do not.
  const files = ['src', 'src/engine', 'src/ai', 'src/view', 'src/input'].flatMap((folder) => readdirSync(new URL(`../${folder}`, import.meta.url)).filter((f) => f.endsWith('.js')).map((f) => `${folder}/${f}`));
  for (const file of files) {
    for (const [, target] of read(file).matchAll(/from '(\.[^']+)'/g)) {
      const path = join(dirname(file), target);
      assert.ok(existsSync(new URL(`../${path.replaceAll('\\', '/')}`, import.meta.url)), `${file} -> ${target}`);
      assert.ok(files.includes(path.replaceAll('\\', '/')), `${file} -> ${target}`);
    }
  }
});
