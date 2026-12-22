// The six arenas. Each one surrounds the fighters completely, because the camera can look from any side.
import * as THREE from 'three';
import { seeded } from '../ai/match.js';
import { shapes, toon } from './shapes.js';

const forms = { box: new THREE.BoxGeometry(1, 1, 1), tube: shapes.tube(), ball: shapes.ball(), soft: shapes.soft(), spike: shapes.spike(), rock: new THREE.IcosahedronGeometry(0.55, 0) };

/** Draws many copies of one shape in a single go, which is much faster than one at a time. */
function boxes(group, color, list, { glow = 0, shadows = true, form = 'box' } = {}) {
  if (!list.length) return null;
  const material = toon({ color, emissive: glow ? color : 0, emissiveIntensity: glow });
  const mesh = new THREE.InstancedMesh(forms[form], material, list.length);
  const helper = new THREE.Object3D();
  list.forEach(([x, y, z, w, h, d, turn = 0, lean = 0], i) => {
    helper.position.set(x, y, z);
    helper.scale.set(w, h, d);
    helper.rotation.set(lean, turn, 0);
    helper.updateMatrix();
    mesh.setMatrixAt(i, helper.matrix);
  });
  mesh.computeBoundingSphere();
  mesh.castShadow = shadows;
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

function sky(scene, stops) {
  const canvas = document.createElement('canvas');
  canvas.width = 4;
  canvas.height = 256;
  const ink = canvas.getContext('2d');
  const gradient = ink.createLinearGradient(0, 0, 0, 256);
  stops.forEach(([at, color]) => gradient.addColorStop(at, color));
  ink.fillStyle = gradient;
  ink.fillRect(0, 0, 4, 256);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const dome = new THREE.Mesh(new THREE.SphereGeometry(85, 24, 16), new THREE.MeshBasicMaterial({ map: texture, side: THREE.BackSide, fog: false, depthWrite: false }));
  scene.add(dome);
}

let softDot = null;
/** A soft round glow, so particles never look like squares. */
function glowMap() {
  if (softDot) return softDot;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ink = canvas.getContext('2d');
  const fade = ink.createRadialGradient(32, 32, 1, 32, 32, 31);
  fade.addColorStop(0, '#fff');
  fade.addColorStop(0.3, '#fffc');
  fade.addColorStop(1, '#fff0');
  ink.fillStyle = fade;
  ink.fillRect(0, 0, 64, 64);
  softDot = new THREE.CanvasTexture(canvas);
  return softDot;
}

function particles(group, random, { color, count, spread = 16, height = 7, size = 0.12, rise = 0.3 }) {
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) positions.set([(random() - 0.5) * spread * 2, random() * height, (random() - 0.5) * spread * 2], i * 3);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const points = new THREE.Points(geometry, new THREE.PointsMaterial({ color, size: size * 1.6, map: glowMap(), transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending }));
  points.frustumCulled = false;
  group.add(points);
  return (seconds, time) => {
    for (let i = 0; i < count; i++) {
      positions[i * 3] += Math.sin(time + i) * 0.004;
      positions[i * 3 + 1] = (positions[i * 3 + 1] + rise * seconds * (0.5 + (i % 5) / 5) + height) % height;
    }
    geometry.attributes.position.needsUpdate = true;
  };
}

/** Places things in a ring around the stage, never on it. */
function ring(random, count, from, to, place) {
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + random() * 0.25;
    const distance = from + random() * (to - from);
    place(Math.cos(angle) * distance, Math.sin(angle) * distance, random, angle);
  }
}

function stage(group, { top, edge, line, glow = 0 }) {
  const slab = (radius, height, y, color) => {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius + 0.25, height, 48), toon({ color }));
    mesh.position.y = y;
    mesh.receiveShadow = true;
    group.add(mesh);
  };
  slab(9.2, 0.3, -0.45, edge);
  slab(8.6, 0.3, -0.15, top);
  // A lotus of thin lines cut into the floor.
  const lines = [];
  for (let i = 0; i < 16; i++) {
    const angle = (i / 16) * Math.PI * 2;
    lines.push([Math.cos(angle) * 4.2, 0.005, Math.sin(angle) * 4.2, 5.2, 0.012, 0.07, -angle]);
    lines.push([Math.cos(angle) * 7, 0.005, Math.sin(angle) * 7, 0.09, 0.012, 2.75, -angle]);
    lines.push([Math.cos(angle) * 1.55, 0.005, Math.sin(angle) * 1.55, 0.07, 0.012, 0.6, -angle]);
  }
  boxes(group, line, lines, { glow, shadows: false });
}

function ground(group, color, y = -0.6) {
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(80, 40), new THREE.MeshStandardMaterial({ color, roughness: 1 }));
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = y;
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

/** A temple spire, the shikhara: round tiers that curve inwards, with a gold pot on top. */
function tower(stone, gold, x, z, size, levels, base = -0.6) {
  let y = base;
  for (let i = 0; i < levels; i++) {
    const width = size * Math.cos((i / (levels + 0.6)) * (Math.PI / 2)) ** 0.8;
    const height = size * 0.33;
    stone.push([x, y + height / 2, z, width, height, width]);
    gold.push([x, y + height, z, width * 1.07, height * 0.12, width * 1.07]);
    y += height * 1.05;
  }
  gold.push([x, y + size * 0.05, z, size * 0.2, size * 0.16, size * 0.2], [x, y + size * 0.2, z, size * 0.05, size * 0.26, size * 0.05]);
}

/** A huge moon low in the sky, on every side the camera can look from the front or back. */
function moon(group, color, { x = -26, y = 25, z = -62, size = 11, halo = 0.16 } = {}) {
  const disc = (radius, opacity, depth) => {
    const mesh = new THREE.Mesh(new THREE.CircleGeometry(radius, 48), new THREE.MeshBasicMaterial({ color, transparent: true, opacity, fog: false, depthWrite: false }));
    mesh.position.set(x, y, z + depth);
    mesh.lookAt(0, 2, 0);
    group.add(mesh);
  };
  disc(size * 1.9, halo * 0.5, -1);
  disc(size * 1.35, halo, -0.5);
  disc(size, 1, 0);
}

/** Slow sheets of mist close to the ground. */
function mist(group, random, color, opacity = 0.3) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ink = canvas.getContext('2d');
  const fade = ink.createRadialGradient(64, 64, 4, 64, 64, 64);
  fade.addColorStop(0, '#fff');
  fade.addColorStop(1, '#fff0');
  ink.fillStyle = fade;
  ink.fillRect(0, 0, 128, 128);
  const map = new THREE.CanvasTexture(canvas);
  const puffs = Array.from({ length: 26 }, (_, i) => {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, color, transparent: true, opacity: opacity * (0.5 + random() * 0.5), depthWrite: false }));
    const angle = random() * 7;
    const far = 9.5 + random() * 16;
    sprite.position.set(Math.cos(angle) * far, 0.1 + random() * 0.9, Math.sin(angle) * far);
    sprite.scale.set(9 + random() * 9, 1.8 + random() * 2, 1);
    group.add(sprite);
    return { sprite, angle, far, speed: (0.01 + random() * 0.02) * (i % 2 ? 1 : -1) };
  });
  return (seconds) => puffs.forEach((p) => {
    p.angle += p.speed * seconds;
    p.sprite.position.x = Math.cos(p.angle) * p.far;
    p.sprite.position.z = Math.sin(p.angle) * p.far;
  });
}

/** Kurukshetra after the fighting stops: broken chariots, banners, and arrows in the ground. */
function battlefield(group, random, palette) {
  ground(group, palette.dirt);
  stage(group, { top: 0x7d4a40, edge: 0x4a2622, line: 0xffa070 });
  const wood = [], gold = [], poles = [], saffron = [], blue = [], rocks = [], fire = [], arrows = [], tents = [];
  ring(random, 15, 13, 32, (x, z) => { // Broken chariots.
    const turn = random() * 3;
    gold.push([x, 0.2, z, 1.7, 0.7, 1.2, turn, 0.25 * random()]);
    wood.push([x, 0.75, z, 1.8, 0.12, 1.3, turn, 0.25]);
    for (const side of [-1, 1]) for (let i = 0; i < 4; i++) wood.push([x + Math.cos(turn) * side * 0.95, 0.1, z - Math.sin(turn) * side * 0.95, 0.1, 1.5, 0.12, turn, (i / 4) * Math.PI]);
    if (random() < 0.5) fire.push([x, 1.2, z, 0.4, 0.7, 0.4, 0.8]);
  });
  ring(random, 34, 10.6, 40, (x, z) => { // Banners of both sides.
    const h = 3.6 + random() * 3;
    poles.push([x, h / 2 - 0.6, z, 0.1, h, 0.1]);
    (random() < 0.5 ? saffron : blue).push([x + 0.62, h - 1.25, z, 1.2, 0.95, 0.05, 0]);
  });
  ring(random, 120, 9.6, 30, (x, z) => arrows.push([x, -0.2, z, 0.04, 0.95, 0.04, random() * 3, (random() - 0.5) * 1.1]));
  ring(random, 26, 12, 44, (x, z) => rocks.push([x, -0.5, z, 1.5 + random() * 2, 0.5, 1.5 + random() * 2, random() * 3]));
  ring(random, 16, 44, 54, (x, z) => { for (let i = 0; i < 4; i++) tents.push([x, i * 1.3, z, 7 - i * 1.8, 1.4, 7 - i * 1.8, 0.6]); });
  boxes(group, 0x5a3220, wood);
  boxes(group, 0xd9a03a, gold, { form: 'tube' });
  boxes(group, 0x4a2c1e, poles, { form: 'tube' });
  boxes(group, 0xf08a24, saffron);
  boxes(group, 0x3a4a9c, blue);
  boxes(group, 0x8c5a3e, rocks, { form: 'rock' });
  boxes(group, 0xe5d2b0, arrows, { shadows: false });
  boxes(group, 0xd6b48a, tents, { form: 'spike' });
  boxes(group, palette.fire, fire, { form: 'spike', glow: 2.2, shadows: false });
  moon(group, palette.moon, { size: palette.size });
  return [mist(group, random, palette.mist, 0.26), particles(group, random, { color: palette.spark, count: 200, rise: 0.7, size: 0.1, height: 9 })];
}

const ARENAS = {
  forest: {
    name: 'The Forest of Hidimba', fog: [0x0d2022, 11, 46], sun: [0xbfe6ff, 2.6], fill: [0x5f9a96, 0x141a26, 1.7],
    sky: [[0, '#03060f'], [0.4, '#0c2a33'], [0.53, '#1f4d4a'], [1, '#060d0d']],
    build(group, random) {
      ground(group, 0x1d3322);
      stage(group, { top: 0x3f5552, edge: 0x22302f, line: 0x8fbf7a });
      const trunks = [], leaves = [], light = [], stones = [], shrooms = [];
      ring(random, 64, 12, 40, (x, z) => {
        const h = 6 + random() * 8;
        const w = 0.6 + random() * 0.7;
        trunks.push([x, h / 2 - 0.6, z, w, h, w, random() * 3]);
        for (let i = 0; i < 3; i++) (i % 2 ? light : leaves).push([x + (random() - 0.5) * 2, h - 1 + i * 1.1, z + (random() - 0.5) * 2, 4.4 - i, 1.3, 4.4 - i, random() * 3]);
        for (let i = 0; i < 2; i++) trunks.push([x + (random() - 0.5) * 1.6, 2 + random() * 3, z + (random() - 0.5) * 1.6, 0.16, 3, 0.16, random() * 6, 0.9]);
        if (random() < 0.5) shrooms.push([x + 1, -0.35, z + 0.6, 0.35, 0.18, 0.35, random()]);
      });
      ring(random, 14, 9.8, 12, (x, z) => stones.push([x, -0.3, z, 0.7 + random(), 0.5 + random() * 0.9, 0.7 + random(), random() * 3]));
      boxes(group, 0x3d2c22, trunks, { form: 'tube' });
      boxes(group, 0x1f5136, leaves, { form: 'ball' });
      boxes(group, 0x2f6e43, light, { form: 'ball' });
      boxes(group, 0x55635a, stones, { form: 'rock' });
      boxes(group, 0x7dffb0, shrooms, { form: 'ball', glow: 1.6 });
      moon(group, 0xd8f5ee);
      return [mist(group, random, 0x8fc4bc, 0.32),
        particles(group, random, { color: 0xc8ff7a, count: 130, rise: 0.12, size: 0.13 })];
    },
  },
  river: {
    name: 'The Five Sacred Waters', fog: [0x6b2f4a, 18, 70], sun: [0xffc0a0, 2.9], fill: [0xc07a9c, 0x2a2446, 1.9],
    sky: [[0, '#120a26'], [0.35, '#4a1c48'], [0.5, '#c23f4a'], [0.54, '#7a2a48'], [1, '#1a1230']],
    build(group, random) {
      const water = ground(group, 0x2a2f58, -0.75);
      water.material.roughness = 0.25;
      water.material.metalness = 0.25;
      stage(group, { top: 0x94708a, edge: 0x4f3550, line: 0xffd9b0 });
      const stone = [], steps = [], gold = [], pillars = [], lamps = [], flames = [], petals = [];
      for (let i = 0; i < 9; i++) steps.push([0, -0.7 + i * 0.32, -15 - i * 1.2, 46, 0.34, 1.25]); // Steps down to the water.
      [[0, -30, 11, 7], [-13, -29, 7, 6], [13, -29, 7, 6], [-24, -31, 5, 5], [24, -31, 5, 5]].forEach(([x, z, s, l]) => tower(stone, gold, x, z, s, l, 2));
      tower(stone, gold, -30, 26, 6, 5);
      tower(stone, gold, 27, 30, 7, 6);
      ring(random, 8, 10.6, 10.6, (x, z) => {
        pillars.push([x, 1.2, z, 0.55, 3.8, 0.55], [x, 3.2, z, 0.9, 0.25, 0.9]);
        flames.push([x, 3.5, z, 0.24, 0.36, 0.24, 0.7]);
      });
      ring(random, 46, 12, 34, (x, z) => {
        if (z < -13) return;
        lamps.push([x, -0.68, z, 0.4, 0.12, 0.4, random() * 3]);
        flames.push([x, -0.52, z, 0.12, 0.2, 0.12]);
        petals.push([x + 0.7, -0.72, z + 0.4, 0.3, 0.05, 0.3, random() * 3]);
      });
      boxes(group, 0x6b4a5e, steps);
      boxes(group, 0x7a5068, stone, { form: 'tube' });
      boxes(group, 0xffcf6b, gold, { form: 'tube' });
      boxes(group, 0xa8809a, pillars, { form: 'tube' });
      boxes(group, 0x8c4a2a, lamps, { form: 'ball' });
      boxes(group, 0xf26d85, petals, { form: 'ball' });
      boxes(group, 0xffb03b, flames, { form: 'spike', glow: 2.4, shadows: false });
      moon(group, 0xff5a48, { size: 14, y: 21 });
      return [mist(group, random, 0xc98aa6, 0.22),
        particles(group, random, { color: 0xffd98a, count: 70, rise: 0.2, size: 0.1 })];
    },
  },
  night: {
    name: 'The Field at Midnight', fog: [0x0f1c30, 10, 50], sun: [0xb8d4ff, 2.5], fill: [0x5a7ab0, 0x141226, 1.7],
    sky: [[0, '#02030a'], [0.4, '#0b1730'], [0.53, '#274a66'], [1, '#05070d']],
    build: (group, random) => battlefield(group, random, { dirt: 0x2a3040, fire: 0x4fd8ff, moon: 0xcfe6ff, size: 12, mist: 0x7fa6c8, spark: 0x9fe8ff }),
  },
  kurukshetra: {
    name: 'Kurukshetra', fog: [0x6b2018, 15, 62], sun: [0xffb088, 3.1], fill: [0xd0705a, 0x2a1220, 2],
    sky: [[0, '#12040c'], [0.3, '#4a0f14'], [0.48, '#c22f1c'], [0.53, '#7a1c18'], [1, '#1c0a0c']],
    build: (group, random) => battlefield(group, random, { dirt: 0x4f2a22, fire: 0xff8a3b, moon: 0xff7a3a, size: 15, mist: 0xc0604a, spark: 0xffb070 }),
  },
  sabha: {
    name: 'The Hall of Illusions', fog: [0x1a1140, 20, 80], sun: [0xe0c8ff, 2.3], fill: [0x9a7bff, 0x1a1030, 1.7],
    sky: [[0, '#07041a'], [0.4, '#2a1766'], [0.55, '#7a3aa8'], [0.7, '#2a1766'], [1, '#05030f']],
    build(group, random) {
      stage(group, { top: 0x4a3a86, edge: 0x2a1f5e, line: 0xe6b8ff, glow: 1 });
      const islands = [], grass = [], stone = [], gold = [], crystals = [];
      ring(random, 26, 14, 40, (x, z) => {
        const y = -7 + random() * 15;
        const s = 2 + random() * 4;
        islands.push([x, y, z, s, s * 0.5, s, random() * 3], [x, y - s * 0.45, z, s * 0.6, s * 0.5, s * 0.6, random() * 3]);
        grass.push([x, y + s * 0.27, z, s * 1.05, 0.2, s * 1.05]);
        crystals.push([x, y + s * 0.27 + 0.8, z, 0.4, 1.8, 0.4, random() * 3, 0.25]);
      });
      [[-20, -18], [20, -18], [0, -26], [-18, 20], [18, 20], [0, 26]].forEach(([x, z], i) => tower(stone, gold, x, z, 6 + (i % 3), 6, -4));
      boxes(group, 0x3a2a72, islands, { form: 'rock' });
      boxes(group, 0x7a5ac8, grass, { form: 'tube' });
      boxes(group, 0x3a2f78, stone, { form: 'tube' });
      boxes(group, 0xe6c6ff, gold, { form: 'tube', glow: 0.4 });
      const crystal = boxes(group, 0xd08aff, crystals, { form: 'spike', glow: 1.5, shadows: false });
      moon(group, 0xe9c8ff, { size: 13, y: 27 });
      return [mist(group, random, 0x9a78e0, 0.2),
        particles(group, random, { color: 0xffffff, count: 420, spread: 42, height: 34, rise: 0.05, size: 0.16 }),
        particles(group, random, { color: 0xd9a0ff, count: 90, rise: 0.4, size: 0.14 }),
        (seconds, time) => { crystal.material.emissiveIntensity = 1.4 + Math.sin(time * 2) * 0.5; }];
    },
  },
  lake: {
    name: 'The Lake at Dawn', fog: [0x7f93a6, 9, 46], sun: [0xe6ecff, 2.6], fill: [0x9fb4cc, 0x3a4256, 1.9],
    sky: [[0, '#1c2740'], [0.35, '#5f7690'], [0.5, '#b9b4bd'], [0.54, '#8a97a6'], [1, '#33414f']],
    build(group, random) {
      const water = ground(group, 0x6f98ab, -0.7);
      water.material.roughness = 0.2;
      water.material.metalness = 0.3;
      stage(group, { top: 0x9aa39c, edge: 0x6b756f, line: 0xe8f2ee });
      const pads = [], petals = [], hearts = [], reeds = [], hills = [], trunks = [], leaves = [], stones = [];
      ring(random, 70, 11, 32, (x, z) => {
        pads.push([x, -0.67, z, 1 + random(), 0.05, 1 + random(), random() * 3]);
        if (random() < 0.5) {
          for (let i = 0; i < 4; i++) petals.push([x, -0.5, z, 0.42, 0.22, 0.12, (i / 4) * Math.PI, 0.35]);
          hearts.push([x, -0.36, z, 0.12, 0.12, 0.12]);
        }
      });
      ring(random, 110, 9.9, 13, (x, z) => { if (random() < 0.6) reeds.push([x, 0, z, 0.06, 1.2 + random() * 1.1, 0.06, random() * 3, (random() - 0.5) * 0.3]); });
      ring(random, 22, 34, 44, (x, z) => {
        trunks.push([x, 1.5, z, 0.6, 5, 0.6]);
        leaves.push([x, 4.6, z, 5, 1.8, 5, random() * 3], [x, 6, z, 3.4, 1.4, 3.4, random() * 3]);
      });
      ring(random, 18, 52, 60, (x, z) => hills.push([x, 1, z, 16, 6 + random() * 9, 16, random() * 3]));
      ring(random, 10, 10, 11, (x, z) => stones.push([x, -0.45, z, 1.1, 0.6, 1.1, random() * 3]));
      boxes(group, 0x3f7a55, pads, { form: 'tube' });
      boxes(group, 0xf2a0b8, petals, { form: 'ball' });
      boxes(group, 0xffd35a, hearts, { form: 'ball', glow: 0.5 });
      boxes(group, 0x7a8f4a, reeds, { form: 'tube', shadows: false });
      boxes(group, 0x4a3a30, trunks, { form: 'tube' });
      boxes(group, 0x4a7a5c, leaves, { form: 'ball' });
      boxes(group, 0x7f97a8, hills, { form: 'rock' });
      boxes(group, 0x7c857f, stones, { form: 'rock' });
      moon(group, 0xf4f1ff, { halo: 0.25 });
      return [mist(group, random, 0xe6eef5, 0.5),
        particles(group, random, { color: 0xffffff, count: 90, rise: 0.08, size: 0.1, height: 4 })];
    },
  },
};
export const ARENA_IDS = Object.keys(ARENAS);
export const arenaName = (id) => ARENAS[id].name;

// One set of lights is shared by every arena. Only the colours change.
let lights = null;
function setLights(scene, { sun, fill }) {
  if (!lights) {
    const main = new THREE.DirectionalLight();
    main.position.set(6, 13, 9);
    main.castShadow = true;
    main.shadow.mapSize.set(1024, 1024);
    Object.assign(main.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 1, far: 40 });
    main.shadow.bias = -0.0006;
    main.shadow.normalBias = 0.03;
    const back = new THREE.DirectionalLight(); // So fighters are lit from behind too.
    back.position.set(-6, 7, -10);
    lights = { main, back, around: new THREE.HemisphereLight() };
    scene.add(main, back, lights.around);
  }
  const { main, back, around } = lights;
  main.color.set(sun[0]);
  main.intensity = sun[1];
  back.color.set(sun[0]);
  back.intensity = sun[1] * 0.45;
  around.color.set(fill[0]);
  around.groundColor.set(fill[1]);
  around.intensity = fill[2];
}

export function createArena(scene, id) {
  const arena = ARENAS[id];
  const group = new THREE.Group();
  sky(group, arena.sky);
  scene.fog = new THREE.Fog(...arena.fog);
  setLights(scene, arena);

  const animations = arena.build(group, seeded(7));
  scene.add(group);
  return {
    update: (seconds, time) => animations.forEach((animate) => animate(seconds, time)),
    dispose() {
      group.traverse((o) => {
        if (o.geometry && !Object.values(forms).includes(o.geometry)) o.geometry.dispose();
        if (o.material) { o.material.map?.dispose(); o.material.dispose(); }
        if (o.isInstancedMesh) o.dispose();
      });
      group.removeFromParent();
    },
  };
}
