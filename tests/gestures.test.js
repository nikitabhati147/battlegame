import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createAssist } from '../src/input/assist.js';
import { createFight, step } from '../src/engine/fight.js';
import { createGestureReader } from '../src/input/gestures.js';

// A stick figure standing in front of the camera. Torso height is 0.3 of the picture.
function body({ tilt = 0, x = 0.5, y = 0, wristL, wristR, elbowL, elbowR, kneeR = 0.27, visible = 1 } = {}) {
  const points = Array.from({ length: 33 }, () => ({ x, y: 0.5 + y, z: 0, visibility: visible }));
  const put = (i, px, py) => { points[i] = { x: x + px, y: 0.35 + y + py, z: 0, visibility: visible }; };
  put(0, 0, -0.13);
  put(3, 0.03, -0.15 - tilt); put(6, -0.03, -0.15 + tilt);
  put(11, 0.08, 0); put(12, -0.08, 0);
  put(13, ...(elbowL || [0.12, 0.12])); put(14, ...(elbowR || [-0.12, 0.12]));
  put(15, ...(wristL || [0.07, -0.05])); put(16, ...(wristR || [-0.07, -0.05]));
  put(23, 0.05, 0.3); put(24, -0.05, 0.3);
  put(25, 0.05, 0.57); put(26, -0.05, 0.3 + kneeR);
  return points;
}
const low = { wristL: [0.04, 0.12], wristR: [-0.04, 0.12] }; // Bent arms, fists at the chest: not blocking.

function player() {
  const reader = createGestureReader();
  let now = 0;
  const show = (pose, ms = 33) => { now += ms; const p = body(pose); return reader.update(p, p, now); };
  for (let i = 0; i < 60; i++) show(low);
  return { show, reader };
}

test('it measures the player first, then is ready', () => {
  const reader = createGestureReader();
  const p = body(low);
  assert.equal(reader.update(p, p, 0).ready, false);
  assert.equal(reader.update(p, p, 1600).ready, true);
});

test('standing still presses nothing', () => {
  const { show } = player();
  assert.equal(show(low).label, '');
});

test('stretching a bent arm is one punch, not many', () => {
  const { show } = player();
  const straight = { ...low, elbowR: [-0.2, 0.01], wristR: [-0.32, 0.02] };
  assert.equal(show(straight).input.punch, true);
  let presses = 0;
  let before = true;
  for (let i = 0; i < 30; i++) { const now = show(straight).input.punch; if (now && !before) presses++; before = now; }
  assert.equal(presses, 0);
  show(low);
  assert.equal(show(straight).input.punch, true);
});

test('a quick jab that never fully straightens still counts, five out of five', () => {
  const { show } = player();
  let presses = 0;
  let before = false;
  const see = (pose) => { const now = show(pose).input.punch; if (now && !before) presses++; before = now; };
  for (let i = 0; i < 5; i++) {
    see({ ...low, elbowR: [-0.16, 0.08], wristR: [-0.17, 0.0] });
    see({ ...low, elbowR: [-0.17, 0.05], wristR: [-0.26, 0.03] });
    see(low); see(low);
  }
  assert.equal(presses, 5);
});

test('dropping your hands is not a punch', () => {
  const { show } = player();
  for (const y of [0.16, 0.2, 0.24, 0.28, 0.32]) assert.equal(show({ wristL: [0.1, y], wristR: [-0.1, y] }).input.punch, false);
});

test('tilting your head walks that way', () => {
  const { show } = player();
  assert.equal(show({ ...low, tilt: 0.02 }).label, 'right');
  assert.equal(show({ ...low, tilt: -0.02 }).label, 'left');
  assert.equal(show(low).label, '');
});

test('punching from too far away runs in and then punches', () => {
  const fight = createFight('arjuna', 'hidimba');
  const [me, enemy] = fight.fighters;
  const assist = createAssist();
  let hit = false;
  for (let i = 0; i < 100; i++) { step(fight, assist({ punch: i < 5 }, me, enemy), {}); hit ||= fight.events.some((e) => e.type === 'hit' && e.by === 0); }
  assert.ok(hit);
});

test('stepping right on the mirrored picture moves right', () => {
  const { show } = player();
  assert.equal(show({ ...low, x: 0.38 }).input.right, true);
  assert.equal(show({ ...low, x: 0.62 }).input.left, true);
  assert.equal(show(low).label, '');
});

test('jump, kick, block and special are told apart', () => {
  const { show } = player();
  assert.equal(show({ ...low, y: -0.08 }).label, 'jump');
  show(low, 300);
  assert.equal(show({ ...low, kneeR: 0.08 }).label, 'kick');
  show(low, 300);
  assert.equal(show({}).label, 'block');
  show(low, 300);
  assert.equal(show({ elbowL: [0.12, -0.2], elbowR: [-0.12, -0.2], wristL: [0.1, -0.34], wristR: [-0.1, -0.34] }).label, 'special');
});

test('leaving the picture releases every button', () => {
  const { show } = player();
  const state = show({ visible: 0.1 });
  assert.equal(state.ready, false);
  assert.deepEqual(state.input, {});
});
