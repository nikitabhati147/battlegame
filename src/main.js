import * as THREE from 'three';
import { createFight, step, settle, TICKS_PER_SECOND, ROUND_TICKS, MAX_ENERGY, MAX_GUARD } from './engine/fight.js';
import { FIGHTERS, HEROES } from './engine/fighters.js';
import { createController, chooseWith } from './ai/brain.js';
import { LEVELS } from './ai/levels.js';
import { BRAINS } from './ai/brains.js';
import { createFighterModel, glowOf } from './view/fighterModel.js';
import { createArena, ARENA_IDS, arenaName } from './view/arenas.js';
import { createCameraRig, VIEWS } from './view/camera.js';
import { createEffects } from './view/effects.js';
import { sounds, wakeSound, toggleMute, isMuted, playMusic, setTension } from './view/sound.js';
import { createOverlay, CUT_IN } from './view/overlay.js';
import { readPlayer, mirror as mirrorKeys, connectTouchButtons } from './input/keyboard.js';
import { createAssist } from './input/assist.js';
import { createBodyControl } from './input/body.js';
import { PROLOGUE, CHAPTERS, BLESSINGS, boostsFrom, loadProgress, saveProgress, clearProgress } from './story.js';

const $ = (selector, root = document) => root.querySelector(selector);
/** Makes an element. Text is always added as text, never as HTML. */
function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else if (key in node) node[key] = value;
    else node.setAttribute(key, value);
  }
  node.append(...children.flat().filter((c) => c !== null && c !== undefined && c !== false));
  return node;
}
const pick = (list) => list[Math.floor(Math.random() * list.length)];

// ---------- 3D world ----------
const canvas = $('#stage');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
} catch {
  $('#screen').append(el('div', { className: 'panel' }, el('h2', {}, 'This browser can\'t show 3D'), el('p', {}, 'Turn on hardware acceleration in the browser settings, or try another browser.')));
  throw new Error('WebGL is not available');
}
renderer.shadowMap.enabled = true;
renderer.toneMapping = THREE.NeutralToneMapping;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 200);
const rig = createCameraRig(camera, canvas);
const effects = createEffects(scene);
const overlay = createOverlay($('#overlay'));
let quality = Math.min(devicePixelRatio, 1.5);
const resize = () => {
  renderer.setPixelRatio(quality);
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
};
addEventListener('resize', resize);
resize();

let arena = null;
let arenaId = null;
let models = [];
let modelKey = '';
function setArena(id) {
  if (arenaId === id) return;
  arena?.dispose();
  arena = createArena(scene, id);
  arenaId = id;
}
function setModels(...wanted) {
  const key = JSON.stringify(wanted);
  if (key === modelKey) { models.forEach((m) => m.resetPose()); return; }
  models.forEach((m) => m.dispose());
  models = wanted.map(({ id, mirror }) => createFighterModel(id, { mirror }));
  models.forEach((m) => m.addTo(scene));
  modelKey = key;
}

// ---------- Screens ----------
const screen = $('#screen');
const hud = $('#hud');
const body = createBodyControl($('#body-panel canvas'));
let back = null; // What Escape does on the current screen.
function show(node, { veil = false, onBack = null } = {}) {
  back = onBack;
  screen.replaceChildren(...(veil ? [el('div', { className: 'veil' })] : []), ...(node ? [node] : []));
  $('button', screen)?.focus({ preventScroll: true });
}
const choice = (title, detail, onclick, props = {}) => el('button', { className: 'choice', ...props, onclick: () => { sounds.click(); onclick(); } }, title, detail && el('small', {}, detail));

function backdrop(ids, arenaName_) {
  match = null;
  overlay.clear();
  playMusic('menu', arenaName_);
  hud.hidden = true;
  $('#body-panel').hidden = true;
  setArena(arenaName_);
  setModels(...ids);
}

function titleScreen() {
  backdrop([{ id: 'arjuna' }, { id: 'karna' }], 'river');
  display = { spin: 0.07, offset: -1.6, positions: [-1.2, 1.2] };
  rig.setView({ turn: 0.35, tilt: 0.14, zoom: 1 });
  const saved = loadProgress();
  show(el('div', { className: 'menu' },
    el('h1', {}, el('i', { lang: 'hi', 'aria-hidden': 'true' }, 'धर्मयुद्ध'), 'Dharmayudh'),
    el('p', { className: 'soft' }, 'Fight your way through the Mahabharata, with your keyboard or with your own body.'),
    el('div', { className: 'list' },
      saved && choice('Continue story', `Chapter ${saved.chapter + 1}: ${CHAPTERS[saved.chapter].title}, as ${FIGHTERS[saved.hero].name}`, () => chapterIntro(saved), { className: 'choice main' }),
      choice(saved ? 'New story' : 'Story', 'Six battles, from the forest to the last dawn.', () => chooseHero('Who will keep watch?', (hero) => {
        clearProgress();
        talk(PROLOGUE, hero, () => chapterIntro({ hero, chapter: 0, blessings: [] }));
      }), { className: saved ? 'choice' : 'choice main' }),
      choice('Quick fight', 'You against the AI. Pick the level.', quickSetup),
      choice('Two players', 'One keyboard.', () => chooseHero('Player 1', (a) => chooseHero('Player 2', (b) => versus(a, b), Object.keys(FIGHTERS)), Object.keys(FIGHTERS))),
      choice(`Body control: ${body.on ? 'on' : 'off'}`, 'Punch, kick and jump in front of your webcam.', bodyScreen),
      choice('Watch the AI learn', 'See the same brain before and after training.', watchSetup),
      choice('How to play', null, howTo))), { veil: true });
}

function chooseHero(heading, done, ids = HEROES) {
  let index = 0;
  const draw = () => {
    const id = ids[index];
    const f = FIGHTERS[id];
    backdrop([{ id }], 'river');
    display = { spin: 0.5, offset: innerWidth > 760 ? -1.2 : 0, positions: [0] };
    rig.setView({ tilt: 0.12, zoom: 0.72 });
    const stat = (name, value) => [el('span', {}, name), el('div', { className: 'meter' }, (() => { const bar = el('i'); bar.style.width = `${value * 100}%`; return bar; })())];
    show(el('div', { className: 'menu' },
      el('p', { className: 'soft' }, heading), el('h2', {}, f.name), el('p', {}, f.title),
      el('div', { className: 'stats' }, stat('Health', f.health / 130), stat('Speed', f.speed / 1.3), stat('Power', f.power / 1.25)),
      el('div', { className: 'list' },
        choice(`Choose ${f.name}`, null, () => done(id), { className: 'choice main' }),
        choice('Next fighter', null, () => { index = (index + 1) % ids.length; draw(); }),
        choice('Back', null, titleScreen))), { veil: true, onBack: titleScreen });
  };
  draw();
}

const option = (value, label, selected) => el('option', { value, selected }, label);
const field = (label, options) => { const select = el('select', {}, options); return { select, node: el('label', {}, label, select) }; };
const fighterOptions = (chosen) => Object.entries(FIGHTERS).map(([id, f]) => option(id, f.name, id === chosen));

function quickSetup() {
  const you = field('You', fighterOptions('arjuna'));
  const enemy = field('Enemy', fighterOptions('hidimba'));
  const level = field('Level', LEVELS.map((l, i) => option(i, l.name, i === 1)));
  const place = field('Arena', ARENA_IDS.map((id) => option(id, arenaName(id))));
  show(el('div', { className: 'panel' }, el('h2', {}, 'Quick fight'), you.node, enemy.node, level.node, place.node,
    el('div', { className: 'row' },
      choice('Fight', null, () => startMatch({
        a: { id: you.select.value }, b: { id: enemy.select.value, ai: LEVELS[level.select.value] }, arena: place.select.value,
        done: (winner, again) => resultScreen(winner === 0 ? 'You win' : 'You lose', again),
      }), { className: 'choice main' }),
      choice('Back', null, titleScreen))), { onBack: titleScreen });
}

function versus(a, b) {
  startMatch({ a: { id: a, name: 'Player 1' }, b: { id: b, name: 'Player 2', human: true }, arena: pick(ARENA_IDS),
    done: (winner, again) => resultScreen(`Player ${winner + 1} wins`, again) });
}

function watchSetup() {
  const stages = BRAINS.map((b, i) => ({ value: i, label: b.generation === 0 ? 'Before training' : `After ${b.generation} generations` }));
  const left = field('Left fighter', stages.map((s) => option(s.value, s.label, s.value === 0)));
  const right = field('Right fighter', stages.map((s) => option(s.value, s.label, s.value === BRAINS.length - 1)));
  const brain = (i) => ({ weights: BRAINS[i].weights, options: { mistakes: 0.02 } });
  const name = (i) => (BRAINS[i].generation === 0 ? 'Untrained' : `Gen ${BRAINS[i].generation}`);
  show(el('div', { className: 'panel' }, el('h2', {}, 'Watch the AI learn'),
    el('p', { className: 'soft' }, 'Nobody told the AI how to fight. It started by pressing random buttons. In every generation, 192 slightly different copies fought, and the changes that worked were kept.'),
    left.node, right.node,
    el('div', { className: 'row' },
      choice('Watch', null, () => {
        const [l, r] = [Number(left.select.value), Number(right.select.value)];
        startMatch({ a: { id: 'arjuna', name: name(l), ai: brain(l) }, b: { id: 'arjuna', name: name(r), ai: brain(r), mirror: true }, arena: 'sabha',
          done: (winner, again) => resultScreen(`${name(winner ? r : l)} wins`, again) });
      }, { className: 'choice main' }),
      choice('Back', null, titleScreen))), { onBack: titleScreen });
}

function howTo() {
  const row = (...cells) => el('tr', {}, cells.map((c) => el('td', {}, c)));
  const keys = (...names) => names.map((n) => el('kbd', {}, n)).flatMap((k, i) => (i ? [' ', k] : [k]));
  show(el('div', { className: 'panel' }, el('h2', {}, 'How to play'),
    el('table', {}, el('tr', {}, ['', 'Player 1', 'Player 2', 'Your body'].map((h) => el('th', {}, h))),
      row('Move', keys('A', 'D'), keys('←', '→'), 'Tilt your head, or lean'),
      row('Jump', keys('W'), keys('↑'), 'Jump'),
      row('Block', keys('S'), keys('↓'), 'Fists by your face'),
      row('Punch', keys('F'), keys('I'), 'Punch'),
      row('Kick', keys('G'), keys('O'), 'Lift a knee'),
      row('Special', keys('H'), keys('P'), 'Both hands above your head')),
    el('p', {}, 'Drag to look from any side, scroll to zoom, or press ', el('kbd', {}, 'C'), ' to switch view.'),
    el('p', { className: 'soft' }, 'Hitting and getting hit fills the bar under your health. When it glows, your special is ready. A punch that lands can lead straight into another attack. Block too long and your guard breaks, and kicks break it fastest.'),
    el('div', { className: 'row' }, choice('Back', null, titleScreen, { className: 'choice main' }))), { onBack: titleScreen });
}

function bodyScreen() {
  const message = el('p', { role: 'status' });
  const start = async () => {
    message.className = '';
    message.textContent = 'Starting the camera and loading body tracking. The first time can take a while.';
    try {
      await body.start();
      sounds.bell();
      practice();
    } catch (error) {
      message.className = 'error';
      message.textContent = error.message;
    }
  };
  const leave = () => titleScreen();
  show(el('div', { className: 'panel' }, el('h2', {}, 'Body control'),
    el('p', {}, 'Your webcam follows your body, and your fighter copies you.'),
    el('p', { className: 'soft' }, 'The video is processed inside this browser. It is never recorded or sent anywhere.'),
    el('p', { className: 'soft' }, 'Stand about 2 metres back, in good light, with clear space around you. The camera should see you from head to knees. Tilt your head to walk. If you punch from too far away, your fighter runs in first. Your keyboard keeps working too.'),
    message,
    el('div', { className: 'row' },
      body.on ? choice('Practise moves', null, practice, { className: 'choice main' }) : choice('Turn on camera', null, start, { className: 'choice main' }),
      body.on && choice('Turn off', null, () => { body.stop(); bodyScreen(); }),
      choice('Back', null, leave))), { onBack: leave });
}

function practice() {
  const panel = $('#body-panel');
  panel.hidden = false;
  panel.classList.add('big');
  const leave = () => { panel.classList.remove('big'); titleScreen(); };
  show(el('div', { className: 'row', style: 'align-self:end;justify-self:center;padding:20px' },
    choice('Looks good', null, leave, { className: 'choice main' }), choice('Measure me again', null, () => body.recalibrate())), { onBack: leave });
}

function resultScreen(text, again) {
  show(el('div', { className: 'panel', style: 'width:min(420px, calc(100% - 32px))' }, el('h2', {}, text),
    el('div', { className: 'list' }, choice('Fight again', null, again, { className: 'choice main' }), choice('Main menu', null, titleScreen))), { onBack: titleScreen });
}

// ---------- Story ----------
function talk(lines, hero, done) {
  let i = 0;
  const fill = (text) => text.replaceAll('{hero}', FIGHTERS[hero].name);
  const next = () => {
    if (i >= lines.length) { show(null); done(); return; }
    const [who, text] = lines[i++];
    show(el('button', { className: 'talk', onclick: () => { sounds.click(); next(); } }, el('b', {}, fill(who)), el('span', {}, fill(text)), el('em', {}, 'Press Enter or click to go on. Esc skips.')), { onBack: () => { i = lines.length; next(); } });
  };
  next();
}

function chapterIntro(progress) {
  const chapter = CHAPTERS[progress.chapter];
  saveProgress(progress);
  const enemy = chapter.mirror ? { id: progress.hero, mirror: true } : { id: chapter.enemy };
  backdrop([{ id: progress.hero }, { id: chapter.enemy }], chapter.arena);
  display = { spin: 0.05, offset: 0, positions: [-1.5, 1.5] };
  rig.setView({ turn: -0.5, tilt: 0.12, zoom: 0.95 });
  announce(chapter.title, 2.2);
  const boosts = boostsFrom(progress.blessings);
  const fightWith = (losses) => startMatch({
    a: { id: progress.hero, boosts: { ...boosts, health: boosts.health + 20 * Math.min(losses, 4) } },
    b: { ...enemy, name: chapter.mirror ? 'Your reflection' : undefined, ai: LEVELS[chapter.level] },
    arena: chapter.arena,
    done: (winner) => (winner === 0 ? chapterWon(progress) : show(el('div', { className: 'panel' }, el('h2', {}, 'Not today'),
      el('p', {}, `${FIGHTERS[progress.hero].name} falls, but Sanjaya has not finished the tale.`),
      losses < 4 && el('p', { className: 'soft' }, 'Krishna\'s counsel: you will start the next try with 20 more health.'),
      el('div', { className: 'row' }, choice('Try again', null, () => fightWith(losses + 1), { className: 'choice main' }), choice('Main menu', 'Your progress is saved.', titleScreen))), { onBack: titleScreen })),
  });
  talk(chapter.before, progress.hero, () => fightWith(0));
}

function chapterWon(progress) {
  const last = progress.chapter === CHAPTERS.length - 1;
  hud.hidden = true;
  talk(CHAPTERS[progress.chapter].after, progress.hero, () => {
    if (last) {
      clearProgress();
      show(el('div', { className: 'panel' }, el('h2', {}, 'The war is over'), el('p', {}, `${FIGHTERS[progress.hero].name} is standing. Thank you for playing.`),
        el('div', { className: 'row' }, choice('Main menu', null, titleScreen, { className: 'choice main' }))), { onBack: titleScreen });
      return;
    }
    const choose = (id) => chapterIntro({ ...progress, chapter: progress.chapter + 1, blessings: [...progress.blessings, id] });
    show(el('div', { className: 'panel' }, el('h2', {}, 'Choose a blessing'), el('p', { className: 'soft' }, 'It stays with you until the end.'),
      el('div', { className: 'list' }, Object.entries(BLESSINGS).map(([id, b]) => choice(b.name, b.text, () => choose(id))))));
  });
}

// ---------- Fighting ----------
let match = null;
let display = { spin: 0, offset: 0, positions: [-1.5, 1.5] }; // How fighters stand on menu screens.
let announceTimer = 0;
function announce(text, seconds = 1) {
  const node = $('#announce');
  node.textContent = text;
  node.classList.remove('on');
  void node.offsetWidth; // Restarts the animation.
  node.classList.add('on');
  announceTimer = seconds;
}

function startMatch(setup) {
  show(null);
  setArena(setup.arena);
  setModels({ id: setup.a.id, mirror: setup.a.mirror }, { id: setup.b.id, mirror: setup.b.mirror });
  rig.setView(VIEWS[0]);
  match = { setup, wins: [0, 0], round: 0, paused: false };
  hud.hidden = false;
  $('#body-panel').hidden = !body.on;
  setup.twoPlayers = !!setup.b.human;
  playMusic('fight', setup.arena);
  startRound();
}

function startRound() {
  const { setup } = match;
  const boostsA = { ...setup.a.boosts };
  if (body.on && !setup.a.ai) boostsA.health = (boostsA.health || 0) + 50; // Makes up for the camera being slower than keys.
  const gentle = body.on && !setup.a.ai && !!setup.b.ai; // The enemy also goes easier on body players.
  const boostsB = { power: (setup.b.ai?.power || 1) * (gentle ? 0.65 : 1) };
  const fight = createFight(setup.a.id, setup.b.id, { boostsA, boostsB });
  const controller = (side, me) => side.ai && createController(chooseWith(side.ai.weights), me, { ...side.ai.options, pauses: (side.ai.options.pauses || 0) + (gentle && me ? 0.25 : 0) });
  Object.assign(match, {
    fight, round: match.round + 1, phase: 'intro', clock: 0, waiting: 0, freeze: 0,
    brains: [controller(setup.a, 0), controller(setup.b, 1)], before: fight.fighters.map(({ x, y }) => ({ x, y })), comboUntil: [0, 0], assist: createAssist(),
  });
  models.forEach((m) => m.resetPose());
  document.querySelectorAll('#hud .side').forEach((node, i) => {
    const side = i ? setup.b : setup.a;
    $('b', node).textContent = side.name || FIGHTERS[side.id].name;
  });
  announce(match.wins[0] === 1 && match.wins[1] === 1 ? 'Final round' : `Round ${match.round}`, 1.1);
  sounds.bell();
}

function tick() {
  const { fight, brains, setup } = match;
  const flipped = rig.isFlipped();
  const human = (player) => {
    const keys = mirrorKeys(readPlayer(player, setup.twoPlayers), flipped);
    if (player !== 0 || !body.on) return keys;
    const moves = mirrorKeys(body.state.input, flipped);
    const helped = match.assist(moves, ...fight.fighters);
    return Object.fromEntries([...Object.keys(keys), ...Object.keys(helped)].map((k) => [k, keys[k] || helped[k]]));
  };
  match.before = fight.fighters.map(({ x, y }) => ({ x, y }));
  if (match.phase === 'fight') {
    const inputA = brains[0] ? brains[0](fight) : human(0);
    const inputB = brains[1] ? brains[1](fight) : human(1);
    step(fight, inputA, inputB);
    fight.events.forEach(react);
  } else if (match.phase === 'end') settle(fight);
}

/** One high-contrast black and white picture at the biggest moment, as animators do. Off if the player prefers less motion. */
function impactFrame() {
  canvas.classList.remove('impact');
  void canvas.offsetWidth;
  canvas.classList.add('impact');
}

function react(event) {
  const { fight } = match;
  const color = event.by === undefined ? 0xffffff : models[event.by].glow;
  const target = event.by === undefined ? null : models[1 - event.by];
  if (event.type === 'swing') {
    (event.attack === 'special' ? sounds.charge : sounds.swing)();
    if (event.attack === 'special') { // Time stops for a close-up of the eyes.
      const side = event.by ? match.setup.b : match.setup.a;
      overlay.cutIn(side.id, event.by, side.mirror);
      match.freeze = CUT_IN;
    }
  }
  if (event.type === 'hit') {
    const at = target.chest();
    const strength = { punch: 0.7, kick: 1.1, special: 1.9 }[event.attack];
    sounds[event.attack]();
    target.hitFlash();
    effects.burst(at, color, Math.round(14 * strength), strength);
    effects.star(at, 0.75 + strength * 0.75);
    if (event.down) effects.ring(at.setY(0.1), color, 1.2);
    if (event.attack !== 'punch') overlay.lines(event.attack === 'special' ? 1 : 0.6, event.attack === 'special' ? 0.45 : 0.18);
    if (event.attack === 'special') impactFrame();
    rig.shake(strength * 0.35);
    match.freeze = Math.max(match.freeze, 0.03 + strength * 0.045); // A tiny pause makes hits feel heavy.
    if (event.combo > 1) {
      const node = $(`[data-combo="${event.by}"]`);
      node.textContent = `${event.combo} hits`;
      match.comboUntil[event.by] = performance.now() + 900;
    }
  }
  if (event.type === 'block') { sounds.block(); effects.burst(target.chest(), 0xa9c7ff, 6, 0.5); }
  if (event.type === 'guardBreak') { sounds.guardBreak(); effects.burst(target.chest(), 0xa9c7ff, 26, 1); announce('Guard broken', 0.7); }
  if (event.type === 'over') {
    match.phase = 'end';
    match.clock = 0;
    if (event.winner !== null) match.wins[event.winner]++;
    const knockout = fight.fighters.some((f) => f.health <= 0);
    if (knockout) { impactFrame(); overlay.lines(1, 0.7); }
    announce(event.winner === null ? 'Draw' : knockout ? 'Knockout' : 'Time up', 1.6);
    sounds.bell();
  }
}

function drawHud() {
  const { fight, wins } = match;
  document.querySelectorAll('#hud .side').forEach((node, i) => {
    const f = fight.fighters[i];
    const scale = (selector, value) => { $(selector, node).style.transform = `scaleX(${Math.max(0, value)})`; };
    scale('.left', f.health / f.maxHealth);
    scale('.lost', f.health / f.maxHealth);
    $('.left', node).classList.toggle('low', f.health / f.maxHealth < 0.3);
    scale('.guard i', f.guard / MAX_GUARD);
    scale('.energy i', f.energy / MAX_ENERGY);
    $('.energy', node).classList.toggle('full', f.energy >= MAX_ENERGY);
    $('.pips', node).textContent = '●'.repeat(wins[i]) + '○'.repeat(2 - wins[i]);
    $(`[data-combo="${i}"]`).classList.toggle('on', performance.now() < match.comboUntil[i]);
  });
  $('#timer').textContent = Math.ceil((ROUND_TICKS - fight.tick) / TICKS_PER_SECOND);
}

function pause() {
  if (!match || match.paused || match.phase === 'done') return;
  match.paused = true;
  const resume = () => { show(null); match.paused = false; };
  show(el('div', { className: 'panel', style: 'width:min(420px, calc(100% - 32px))' }, el('h2', {}, 'Paused'),
    el('div', { className: 'list' }, choice('Keep fighting', null, resume, { className: 'choice main' }), choice('Main menu', null, titleScreen))), { onBack: resume });
}

const chargeSeen = [0, 0];
function advance(seconds) {
  match.clock += seconds;
  if (match.phase === 'intro' && match.clock > 1.3) { match.phase = 'fight'; announce('Fight', 0.6); }
  if (match.phase === 'end' && match.clock > 2.8) {
    if (Math.max(...match.wins) >= 2 || match.round >= 5) {
      match.phase = 'done';
      const winner = match.wins[0] >= match.wins[1] ? 0 : 1;
      const { setup } = match;
      playMusic('menu', setup.arena);
      (setup.b.ai && !setup.a.ai && winner ? sounds.lose : sounds.win)();
      setup.done(winner, () => startMatch(setup));
    } else startRound();
  }
  if (match.freeze > 0) { match.freeze -= seconds; return; }
  // The rules always run at 60 steps a second, whatever the screen's speed.
  const slow = match.phase === 'end' && match.clock < 0.9 ? 0.3 : 1;
  match.waiting = Math.min(0.1, match.waiting + seconds * slow);
  while (match.waiting >= 1 / TICKS_PER_SECOND) {
    match.waiting -= 1 / TICKS_PER_SECOND;
    tick();
    if (match.freeze > 0) break;
  }
  match.fight.fighters.forEach((f, i) => { // Launch the blast exactly when the special becomes dangerous.
    if (f.state === 'special' && f.tick >= 18 && chargeSeen[i] < 18) effects.blast(models[i].chest(), f.facing, glowOf(f.id));
    chargeSeen[i] = f.state === 'special' ? f.tick : 0;
  });
}

// If the computer can't keep up, draw fewer pixels.
let slowFrames = 0;
function watchSpeed(gap) {
  if (document.hidden || gap > 250) return; // A background tab, not a slow computer.
  slowFrames = Math.max(0, slowFrames + (gap > 24 ? 1 : -0.5));
  if (slowFrames > 60 && quality > 0.6) {
    quality = Math.max(0.6, quality * 0.8);
    slowFrames = 0;
    resize();
  }
}

const still = (x, facing) => ({ id: '', x, y: 0, vx: 0, facing, state: 'idle', tick: 0, stun: 0, safe: 0, energy: 0, health: 1 });
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const seconds = Math.min(0.1, (now - last) / 1000);
  watchSpeed(now - last);
  last = now;
  draw(seconds, now);
}

let time = 0;
function draw(seconds, now, paint = true) {
  time += seconds;
  const paused = match?.paused;

  if (body.on) {
    const state = body.update(now);
    const labels = { left: 'Moving left', right: 'Moving right', jump: 'Jump', block: 'Block', punch: 'Punch', kick: 'Kick', special: 'Special' };
    $('#body-panel p').textContent = state.ready ? labels[state.label] || 'Ready' : `${state.message}${state.progress ? ` ${Math.round(state.progress * 100)}%` : ''}`;
  }
  if (match) {
    if (!paused) advance(seconds);
  }
  if (match) {
    const { fight, before, waiting, phase, wins } = match;
    const blend = Math.min(1, waiting * TICKS_PER_SECOND);
    const spots = fight.fighters.map((f, i) => ({ x: before[i].x + (f.x - before[i].x) * blend, y: before[i].y + (f.y - before[i].y) * blend }));
    models.forEach((m, i) => m.update(fight.fighters[i], spots[i].x, spots[i].y, paused ? 0 : seconds, time, (phase === 'end' || phase === 'done') && match.clock > 1 && fight.winner === i));
    rig.update(seconds, spots[0], spots[1], { spin: phase === 'done' ? 0.25 : 0, close: phase === 'end' && match.clock < 1.2 ? 0.8 : 1 });
    if (!hud.hidden) drawHud();
    fight.fighters.forEach((f, i) => {
      const swinging = !paused && ['punch', 'kick', 'special'].includes(f.state) && f.tick > 1 && f.tick < (f.state === 'punch' ? 8 : f.state === 'kick' ? 18 : 30);
      effects.trail(i, swinging ? models[i].trailPoints(f.state) : null, models[i].glow);
    });
    setTension(phase === 'fight' ? 1 - Math.min(...fight.fighters.map((f) => f.health / f.maxHealth)) : 0);
  } else {
    const spots = display.positions.map((x) => ({ x, y: 0 }));
    models.forEach((m, i) => m.update(still(spots[i].x, i ? -1 : 1), spots[i].x, 0, seconds, time));
    const wide = innerWidth > 760 ? display.offset : 0;
    camera.setViewOffset(innerWidth, innerHeight, (wide * innerWidth) / 7, 0, innerWidth, innerHeight);
    rig.update(seconds, spots[0], spots.at(-1), { spin: display.spin });
  }
  if (match && camera.view?.enabled) camera.clearViewOffset();
  if (announceTimer > 0 && !paused && (announceTimer -= seconds) <= 0) $('#announce').classList.remove('on');
  arena?.update(paused ? 0 : seconds, time);
  effects.update(paused ? 0 : seconds);
  overlay.update(paused ? 0 : seconds);
  if (paint) renderer.render(scene, camera);
}

// ---------- Buttons and keys ----------
const showMute = () => { $('[data-tool=mute]').textContent = isMuted() ? 'Sound off' : 'Sound on'; };
const switchView = () => announce(rig.nextView(), 0.7);
$('[data-tool=view]').onclick = (e) => { switchView(); e.currentTarget.blur(); };
$('[data-tool=mute]').onclick = (e) => { toggleMute(); showMute(); e.currentTarget.blur(); };
$('[data-tool=pause]').onclick = (e) => { e.currentTarget.blur(); pause(); };
showMute();
connectTouchButtons($('#pad'));
addEventListener('pointerdown', wakeSound);
addEventListener('keydown', (e) => {
  wakeSound();
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === 'Escape') { if (back) back(); else pause(); return; }
  if (e.target.closest?.('select')) return;
  if (e.code === 'KeyC' && match) switchView();
  if (e.code === 'KeyM') { toggleMute(); showMute(); }
  if (e.code.startsWith('Arrow') && match && !match.paused) e.preventDefault();
});
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

titleScreen();
requestAnimationFrame(frame);
// For automatic checks: runs the game forward without waiting for real time.
const fastForward = (seconds) => { for (let i = Math.round(seconds * 60); i > 0; i--) draw(1 / 60, performance.now(), i === 1); };
window.game = { get match() { return match; }, rig, renderer, startMatch, fastForward, LEVELS };
