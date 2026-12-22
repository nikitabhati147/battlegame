// Builds a fighter: a sculpted body, fitted clothes, jewellery, flowing hair and cloth, and joints to move it all.
// All the artwork is code, so there are no model files.
import * as THREE from 'three';
import { attackPhase } from '../engine/fight.js';
import { LOOKS, drawFace } from './looks.js';
import { shapes, figure, inkMaterial, merge } from './shapes.js';
import { bodyOf, ANKLE } from './bodies.js';
import { egg, bar, both, carve, sculpt, shell, band, faceOf } from './sculpt.js';
import { createCloth } from './cloth.js';

export const glowOf = (id) => LOOKS[id].glow;
const ink = inkMaterial();
const fineInk = inkMaterial(0x0d0612, 0.0045);
const MOODS = ['calm', 'shout', 'hurt', 'blink'];
const kept = new Map(); // Finished shapes, so a second Arjuna costs nothing.
const keep = (key, make) => { if (!kept.has(key)) kept.set(key, make()); return kept.get(key); };

function joint(parent, x, y, z) {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  parent.add(group);
  return group;
}
const turned = (points, segments = 24) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), segments);

export function createFighterModel(id, { mirror = false } = {}) {
  const look = LOOKS[id];
  const body = bodyOf(look.build);
  const w = body.shoulder[0] / 0.232;
  const woman = look.build === 'heroine';
  const up = body.shoulder[1] - 0.475;
  const materials = new Map();
  const paint = (color, { glow = 0, sculpted = false, sheet = false } = {}) => {
    const key = `${color}-${glow}-${sculpted}-${sheet}`;
    if (!materials.has(key)) {
      const base = new THREE.Color(color);
      if (mirror && !glow) base.lerp(new THREE.Color(0x1b2a6e), 0.72);
      const material = figure({ color: base, vertexColors: sculpted, side: sheet ? THREE.DoubleSide : THREE.FrontSide }, color === look.hair ? 0.5 : 0.26);
      material.emissive.set(glow ? (mirror ? 0x9fe0ff : color) : 0);
      material.emissiveIntensity = glow;
      material.userData.rest = { color: material.emissive.clone(), intensity: glow };
      materials.set(key, material);
    }
    return materials.get(key);
  };

  const pieces = new Map(); // Small shapes waiting to be joined together, by the joint they belong to.
  const helper = new THREE.Object3D();
  const add = (parent, geometry, [sx, sy, sz], [x, y, z], color, { glow = 0, tilt = 0, turn = 0, roll = 0 } = {}) => {
    helper.position.set(x, y, z);
    helper.scale.set(sx, sy, sz);
    helper.rotation.set(tilt, turn, roll);
    helper.updateMatrix();
    if (!pieces.has(parent)) pieces.set(parent, []);
    pieces.get(parent).push({ geometry, matrix: helper.matrix.clone(), material: paint(color, { glow }) });
  };
  const ball = (parent, size, at, color, options) => add(parent, shapes.ball(), size, at, color, options);
  const spike = (parent, size, at, color, options) => add(parent, shapes.spike(), size, at, color, options);
  const ring = (parent, size, at, color, options) => add(parent, shapes.ring(), size, at, color, options);
  const tube = (parent, size, at, color, options) => add(parent, shapes.tube(), size, at, color, options);
  const sculpted = (parent, geometry, color, line = ink) => {
    const mesh = new THREE.Mesh(geometry, paint(color, { sculpted: true }));
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh, new THREE.Mesh(geometry, line));
    return mesh;
  };

  // The model is built facing +Z. The root turns it to face along the fighting line.
  const root = new THREE.Group();
  const tumble = joint(root, 0, 0, 0); // Falls over from the feet.
  const hips = joint(tumble, 0, body.hip, 0);
  const torso = joint(hips, 0, 0, 0);
  const head = joint(torso, 0, body.neck + 0.045, 0.012);

  // ---------- Body ----------
  sculpted(torso, body.torsoMesh, look.skin);
  sculpted(head, body.headMesh, look.skin, fineInk);
  /** Fitted cloth or metal on the torso. */
  const wrap = (name, lift, color, inside) => sculpted(torso, keep(`${id}-${name}`, () => shell(body.torsoMesh, lift, inside)), color);

  const arm = (side) => {
    const shoulder = joint(torso, side * body.shoulder[0], body.shoulder[1], 0);
    const elbow = joint(shoulder, 0, -body.upper, 0);
    const hand = joint(elbow, 0, -body.fore, 0);
    const skins = [shoulder, elbow, hand].map((part) => { const g = joint(part, 0, 0, 0); g.scale.x = side; return g; });
    sculpted(skins[0], body.upperMesh, look.skin);
    sculpted(skins[1], body.foreMesh, look.skin);
    sculpted(skins[2], body.fistMesh, look.skin, fineInk);
    return { side, shoulder, elbow, hand, skins, tip: joint(hand, 0, -0.07, 0) };
  };
  const leg = (side) => {
    const hip = joint(hips, side * body.hipOut, -0.05, 0);
    const knee = joint(hip, 0, -body.thigh, 0);
    const ankle = joint(knee, 0, -body.shin + ANKLE, 0);
    const skins = [hip, knee, ankle].map((part) => { const g = joint(part, 0, 0, 0); g.scale.x = side; return g; });
    sculpted(skins[0], body.thighMesh, look.legs);
    sculpted(skins[1], body.shinMesh, look.skin);
    sculpted(skins[2], body.footMesh, look.skin, fineInk);
    return { side, hip, knee, ankle, skins, tip: joint(ankle, 0, -0.02, 0.1) };
  };
  // Facing +Z, the fighter's own right hand is on the -X side.
  const parts = { armR: arm(-1), armL: arm(1), legR: leg(-1), legL: leg(1) };
  const arms = [parts.armR, parts.armL];
  const legs = [parts.legR, parts.legL];
  /** Fitted pieces on both arms or both legs. part: 0 upper, 1 lower. */
  const sleeve = (part, name, lift, color, inside) => arms.forEach((a) => sculpted(a.skins[part], keep(`${id}-arm-${name}`, () => shell(part ? body.foreMesh : body.upperMesh, lift, inside)), color));
  const legging = (part, name, lift, color, inside) => legs.forEach((l) => sculpted(l.skins[part], keep(`${id}-leg-${name}`, () => shell(part ? body.shinMesh : body.thighMesh, lift, inside)), color));

  const faces = Object.fromEntries(MOODS.map((mood) => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 768;
    const pen = canvas.getContext('2d');
    pen.scale(3, 3);
    drawFace(pen, look, mood, { mirror });
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    return [mood, texture];
  }));
  const face = new THREE.Mesh(keep(`${look.build}-face`, () => faceOf(body.headMesh, { left: -0.09, right: 0.09, bottom: 0, top: 0.18 })), new THREE.MeshBasicMaterial({ map: faces.calm, transparent: true, depthWrite: false }));
  face.renderOrder = 2;
  head.add(face);

  // ---------- Hair and cloth ----------
  const cloths = [];
  const loose = (group, options) => cloths.push({ group, ...options });
  /** Hair modelled as big locks, like clay. locks: [from, to, thickness at the root]. */
  const hair = (locks = [], extra = []) => sculpted(head, keep(`${id}-hair`, () => sculpt([
    egg([0, 0.19, -0.026], [0.092, 0.094, 0.104], 0.02),
    egg([0, 0.12, -0.06], [0.078, 0.085, 0.06], 0.03),
    ...both((s) => egg([s * 0.074, 0.165, 0.004], [0.017, 0.055, 0.038], 0.018)),
    ...locks.map(([from, to, thick]) => bar(from, to, thick, 0.0035, 0.008, 0.62)),
    ...extra,
  ], 0.0072, { crease: 0.013, shadow: 0.42 })), look.hair, fineInk);
  /** Locks sweeping from a parting down over the forehead and temples. */
  const fringe = (part = 0, low = 0.165, sides = 0.06) => [-1, 1].flatMap((s) => [
    [[part, 0.275, 0.03], [s * 0.034 + part, low + 0.012, 0.096], 0.02],
    [[part + s * 0.02, 0.272, 0.02], [s * 0.066, low - 0.002, 0.08], 0.022],
    [[part + s * 0.035, 0.265, 0.01], [s * 0.088, low - 0.03, 0.05], 0.022],
    [[s * 0.062, 0.24, 0.0], [s * 0.093, sides, 0.028], 0.02],
  ]);
  /** Long locks down the back that swing for real. */
  const mane = (count, length, { width = 0.034, spread = 0.07, wave = 0.006, wind = 1, tip = 1, color = look.hair, low = 0.13 } = {}) => {
    for (let layer = 0; layer < 2; layer++) for (let i = 0; i < count - layer; i++) {
      const place = count - layer > 1 ? (i / (count - layer - 1)) * 2 - 1 : 0;
      loose('hair', { parent: head, pins: [[place * spread, low + 0.04 * layer - Math.abs(place) * 0.02, -0.085 - layer * 0.018 + Math.abs(place) * 0.05]], rows: 11, length: length * (1 - Math.abs(place) * 0.22 - layer * 0.12), width, wave, wind, taper: tip, drop: [place * 0.25, -1, -0.32], material: paint(color), ink: fineInk });
    }
  };
  /** A sheet of cloth hanging from a line of pins. */
  const sheet = (group, parent, from, to, options, bow = 0) => {
    const cols = options.cols || 6;
    const pins = Array.from({ length: cols }, (_, i) => { const t = i / (cols - 1); return from.map((n, axis) => n + (to[axis] - n) * t + (axis === 2 ? Math.sin(t * Math.PI) * bow : 0)); });
    loose(group, { parent, rows: 9, ...options, pins, material: paint(options.color, { sheet: true }) });
  };
  const cape = (color, length = 1.0) => sheet('back', torso, [-0.19 * w, 0.53 + up, -0.075], [0.19 * w, 0.53 + up, -0.075], { color, length, cols: 8, rows: 11, drop: [0, -1, -0.22], spread: 0.55, wind: 1.5 }, -0.04);
  const panel = (color, length, wide, front = true) => sheet('legs', hips, [-wide, 0.015, front ? 0.112 * w : -0.105 * w], [wide, 0.015, front ? 0.112 * w : -0.105 * w], { color, length, cols: 5, drop: [0, -1, front ? 0.06 : -0.1], spread: 0.35, stiff: 0.05, wind: 0.7 }, front ? 0.012 : -0.012);
  const sash = (color, side = 1) => { for (const [x, long] of [[0.0, 0.5], [0.035, 0.38]]) sheet('legs', hips, [side * (0.09 + x) * w, 0.03, 0.08], [side * (0.13 + x) * w, 0.03, 0.05], { color, length: long, cols: 3, wind: 1.4, spread: 0.5 }); };

  // ---------- Clothes and jewellery ----------
  const belt = (color = look.trim) => {
    wrap('belt', 0.013, color, band(-0.012, 0.046));
    add(torso, turned([[0, 0], [0.034, 0], [0.026, 0.012], [0.012, 0.018], [0, 0.02]]), [1, 1, 1], [0, 0.018, 0.108 * w], color, { tilt: Math.PI / 2 });
    ball(torso, [0.024, 0.024, 0.014], [0, 0.018, 0.129 * w], look.glow, { glow: 1.3 });
  };
  /** The dhoti: cloth wrapped round the thighs, gathered at the knee, with pleats down the front. */
  const dhoti = (color, edge = look.trim) => {
    wrap('dhoti', 0.009, color, (x, y) => 0.035 - y);
    legging(0, 'dhoti', 0.015, color, (x, y) => y + body.thigh + 0.02);
    legging(1, 'dhoti', 0.013, color, (x, y) => y + 0.12);
    legging(1, 'dhoti-hem', 0.017, edge, band(-0.128, -0.106));
    panel(color, 0.62, 0.06);
  };
  const bands = () => {
    sleeve(0, 'band', 0.007, look.trim, band(-0.158, -0.122));
    sleeve(1, 'bracer', 0.007, look.trim, band(-body.fore, -body.fore + 0.085));
    sleeve(1, 'bracer-line', 0.011, look.top, band(-body.fore + 0.032, -body.fore + 0.05));
    legging(1, 'anklet', 0.008, look.trim, band(-body.shin + ANKLE + 0.012, -body.shin + ANKLE + 0.045));
    for (const a of arms) ball(a.shoulder, [0.026, 0.034, 0.022], [a.side * 0.05 * body.bulk, -0.14, 0.012], look.glow, { glow: 0.8 });
  };
  /** Rounds of gold on the chest, following the body. */
  const necklace = (radius, thick, color = look.trim) => wrap(`necklace${radius}`, 0.008, color, (x, y, z) => (z < 0 ? -1 : thick - Math.abs(Math.hypot(x, (y - 0.545 - up) * 0.92) - radius)));
  const earrings = (size = 0.03) => { for (const s of [-1, 1]) { ring(head, [size, size, size * 1.4], [s * 0.088, 0.088 - size * 0.3, -0.006], look.trim, { turn: Math.PI / 2 }); ball(head, [0.013, 0.02, 0.013], [s * 0.088, 0.084 - size * 0.85, -0.006], look.trim); } };
  const blouse = (color, edge = look.trim) => {
    wrap('blouse', 0.006, color, (x, y) => Math.min(y - 0.275 + Math.abs(x) * 0.12, 0.455 - y + Math.abs(x) * 0.38));
    wrap('blouse-hem', 0.01, edge, (x, y) => 0.0085 - Math.abs(y - 0.28 + Math.abs(x) * 0.12));
    wrap('blouse-neck', 0.009, edge, (x, y, z) => (z < 0 ? -1 : 0.006 - Math.abs(0.452 - y + Math.abs(x) * 0.38)));
    sleeve(0, 'cap', 0.007, color, (x, y) => y + 0.085);
    sleeve(0, 'cap-hem', 0.01, edge, band(-0.092, -0.078));
  };
  /** Layered plates over the shoulders. */
  const plates = (color, count = 3) => { for (const a of arms) for (let i = 0; i < count; i++) {
    const size = (0.17 - i * 0.012) * (0.5 + body.bulk * 0.5);
    add(a.shoulder, keep('plate', () => new THREE.SphereGeometry(0.5, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.42)), [size, size * 0.72, size * 1.08], [a.side * (0.012 + i * 0.014), 0.012 - i * 0.034, 0], i % 2 ? look.top : color, { roll: a.side * (-0.35 - i * 0.16) });
  } };
  /** The mukut: a tall crown of stacked, narrowing tiers, with a halo plate and jewels. */
  const crown = (height, tiers) => {
    const profile = [[0.097, 0], [0.104, 0.012], [0.1, 0.034]];
    for (let i = 1; i <= tiers; i++) { const t = i / (tiers + 1), y = 0.034 + t * height, r = 0.094 * (1 - t) ** 0.62; profile.push([r * 0.86, y - 0.008], [r * 1.04, y], [r * 0.92, y + 0.012]); }
    profile.push([0.011, height + 0.05], [0.019, height + 0.065], [0, height + 0.1]);
    add(head, keep(`crown${height}`, () => turned(profile)), [1, 1, 1.1], [0, 0.208, -0.02], look.trim, { tilt: -0.1 });
    for (const [x, tall, wide] of [[0, 0.105, 0.05], [-0.043, 0.075, 0.038], [0.043, 0.075, 0.038]]) spike(head, [wide, tall, 0.018], [x, 0.255 + tall * 0.22, 0.09 - Math.abs(x) * 0.35], look.trim, { tilt: -0.12, turn: x * 7 });
    ball(head, [0.022, 0.03, 0.014], [0, 0.25, 0.104], look.glow, { glow: 1.6 });
    for (const s of [-1, 1]) ball(head, [0.013, 0.017, 0.01], [s * 0.043, 0.248, 0.092], look.glow, { glow: 1.1 });
  };
  const garland = (color, glow = 0) => { for (let i = 0; i <= 18; i++) { const t = (i / 18) * 2 - 1; ball(torso, [0.032, 0.032, 0.032], [t * 0.12 * w, 0.545 + up - (1 - t * t) * 0.235, (woman ? 0.092 : 0.108) * w + (1 - t * t) * 0.03 - t * t * 0.05], color, { glow }); } };
  /** Curved horns. */
  const horns = (color, size) => { for (const s of [-1, 1]) sculpted(head, keep(`${id}-horn${s}`, () => sculpt([
    bar([s * 0.06, 0.235, 0.03], [s * (0.06 + size * 0.4), 0.25 + size * 0.45, 0.01], 0.022, 0.016, 0.01),
    bar([s * (0.06 + size * 0.4), 0.25 + size * 0.45, 0.01], [s * (0.06 + size * 0.42), 0.25 + size * 0.85, 0.03], 0.016, 0.009, 0.01),
    bar([s * (0.06 + size * 0.42), 0.25 + size * 0.85, 0.03], [s * (0.06 + size * 0.2), 0.25 + size * 1.25, 0.07], 0.009, 0.002, 0.01),
  ], 0.0065, { crease: 0.01 })), color, fineInk); };
  const sari = (color, edge) => {
    wrap('sari', 0.008, color, (x, y) => 0.04 - y);
    legging(0, 'sari', 0.01, color, (x, y) => y + body.thigh + 0.02);
    // The skirt goes all the way round and swings freely. The narrow second one is its golden hem.
    const round = (y, wide) => Array.from({ length: 22 }, (_, i) => { const a = (i / 22) * Math.PI * 2; return [Math.sin(a) * 0.122 * wide, y, Math.cos(a) * 0.094 * wide]; });
    loose('legs', { parent: hips, pins: round(0.0, 1.12), rows: 12, length: 0.84, closed: true, spread: 1.5, stiff: 0.06, wind: 0.8, drop: [0, -1, 0], material: paint(color, { sheet: true }), hem: paint(edge, { sheet: true }) });
  };
  /** The end of the sari, over one shoulder and down the back. */
  const pallu = (color, length = 0.95) => {
    wrap('pallu', 0.013, color, (x, y) => (y > 0.5 || y < 0.02 ? -1 : 0.05 - Math.abs(x - (y - 0.02) * 0.36 + 0.055)));
    sheet('back', torso, [0.06, 0.5, -0.06], [0.16, 0.485, -0.05], { color, length, cols: 5, rows: 11, spread: 1.1, drop: [0.1, -1, -0.25], wind: 1.6 });
  };

  const COSTUMES = {
    arjuna() {
      hair(fringe(0.01, 0.175, 0.03)); mane(5, 0.4); crown(0.13, 3); earrings(); bands(); belt(); dhoti(look.legs);
      necklace(0.1, 0.009); necklace(0.145, 0.006); cape(look.top); sash(look.top);
      // A quiver of arrows on his back.
      const quiver = joint(torso, -0.05, 0.4, -0.17);
      quiver.rotation.set(0.12, 0, 0.5);
      tube(quiver, [0.085, 0.42, 0.085], [0, 0, 0], 0x6a2a1c);
      for (const y of [-0.17, 0.0, 0.18]) ring(quiver, [0.1, 0.1, 0.16], [0, y, 0], look.trim, { tilt: Math.PI / 2 });
      for (let i = 0; i < 5; i++) { const a = i * 1.26; tube(quiver, [0.007, 0.2, 0.007], [Math.cos(a) * 0.022, 0.29, Math.sin(a) * 0.022], look.legs); spike(quiver, [0.034, 0.1, 0.012], [Math.cos(a) * 0.022, 0.36, Math.sin(a) * 0.022], i % 2 ? look.legs : look.glow, { turn: a }); }
    },
    bhima() {
      hair(fringe(0, 0.185, 0.02), [egg([0, 0.29, -0.05], [0.05, 0.048, 0.05], 0.012), egg([0, 0.012, 0.055], [0.052, 0.034, 0.036], 0.02), ...both((s) => bar([s * 0.082, 0.1, 0.01], [s * 0.045, 0.012, 0.05], 0.018, 0.02, 0.02))]);
      mane(5, 0.34, { width: 0.04 }); ring(head, [0.1, 0.1, 0.3], [0, 0.262, -0.045], look.trim, { tilt: Math.PI / 2 });
      earrings(0.036); bands(); belt(); dhoti(look.legs); garland(0x7a3a1e); sash(look.top); necklace(0.11, 0.01);
      // His mace, the gada, across his back.
      const mace = joint(torso, 0, 0.36, -0.22);
      mace.rotation.z = 0.72;
      add(mace, turned([[0, -0.52], [0.03, -0.5], [0.018, -0.46], [0.02, 0.3], [0.05, 0.32], [0.05, 0.34], [0.1, 0.38], [0.15, 0.46], [0.158, 0.53], [0.14, 0.6], [0.09, 0.66], [0.05, 0.68], [0.045, 0.72], [0.012, 0.74], [0, 0.82]]), [1, 1, 1], [0, 0, 0], look.trim);
      for (let i = 0; i < 8; i++) { const a = i * 0.785; ball(mace, [0.05, 0.13, 0.05], [Math.sin(a) * 0.14, 0.52, Math.cos(a) * 0.14], 0xc08a36); }
    },
    chitra() {
      hair([...fringe(-0.015, 0.165, 0.05)], [egg([0, 0.262, -0.085], [0.042, 0.042, 0.045], 0.014)]);
      mane(3, 0.78, { spread: 0.022, low: 0.23, width: 0.036 }); earrings(); bands(); belt(); blouse(look.top); plates(look.trim); sari(look.legs, look.trim); sash(look.top);
      wrap('armour', 0.011, look.trim, (x, y, z) => (z < 0 || y < 0.19 || y > 0.3 ? -1 : 0.022 - Math.abs(((x * 0.5 + y) % 0.044) - 0.022) - 0.006));
      necklace(0.09, 0.008);
      add(head, turned([[0.095, 0], [0.1, 0.01], [0.095, 0.022]]), [1, 1, 1.1], [0, 0.212, -0.02], look.trim, { tilt: -0.14 });
      spike(head, [0.045, 0.085, 0.014], [0, 0.262, 0.088], look.trim, { tilt: -0.15 }); ball(head, [0.02, 0.026, 0.012], [0, 0.246, 0.1], look.glow, { glow: 1.4 });
    },
    draupadi() {
      hair(fringe(0, 0.17, 0.0)); earrings(0.036); bands(); belt(); blouse(look.top); sari(look.top, look.trim); pallu(look.legs); necklace(0.088, 0.009); necklace(0.125, 0.006);
      // She swore not to tie her hair until she had justice.
      mane(8, 0.95, { spread: 0.085, width: 0.04, wave: 0.014, wind: 1.7 });
      ball(head, [0.016, 0.022, 0.01], [0, 0.205, 0.088], look.trim);
      for (const s of [-1, 1]) for (let i = 1; i < 6; i++) ball(head, [0.009, 0.009, 0.009], [s * i * 0.013, 0.212 + i * 0.006, 0.087 - i * i * 0.0011], look.trim);
      for (let i = 0; i < 9; i++) { const a = (i / 8 - 0.5) * 2.6; spike(torso, [0.026, 0.085 + (i % 2) * 0.035, 0.018], [Math.sin(a) * 0.135, 0.085, Math.cos(a) * 0.1], look.glow, { glow: 1.1, turn: a }); }
    },
    ulupi() {
      hair(fringe(0.012, 0.168, 0.02)); mane(6, 0.72, { spread: 0.075, wave: 0.02 }); earrings(); bands(); belt(); blouse(look.top); sari(look.legs, look.trim); necklace(0.09, 0.01, look.trim);
      // A hood of five serpents rises behind her, as in temple carvings.
      for (let i = -2; i <= 2; i++) {
        const cobra = joint(torso, i * 0.062, 0.42, -0.12);
        cobra.rotation.set(-0.16, 0, -i * 0.3);
        const tall = 0.56 - Math.abs(i) * 0.07;
        sculpted(cobra, keep(`cobra${Math.abs(i)}`, () => sculpt([
          bar([0, 0, 0], [0, tall * 0.55, -0.03], 0.026, 0.024, 0.02), bar([0, tall * 0.55, -0.03], [0, tall, 0.02], 0.024, 0.02, 0.03),
          egg([0, tall * 0.84, -0.006], [0.062, 0.095, 0.018], 0.03), egg([0, tall + 0.012, 0.035], [0.024, 0.018, 0.036], 0.016),
        ], 0.0085, { crease: 0.012 })), look.top, fineInk);
        for (const s of [-1, 1]) ball(cobra, [0.012, 0.012, 0.01], [s * 0.017, tall + 0.022, 0.054], look.glow, { glow: 2.2 });
      }
      loose('legs', { parent: hips, pins: [[0, -0.02, -0.11]], rows: 14, length: 1.35, width: 0.075, thin: 0.9, stiff: 0.09, drop: [0, -0.62, -1], wind: 0.3, material: paint(look.skin), ink });
    },
    hidimbi() {
      hair([...fringe(-0.02, 0.16, -0.01), [[0.05, 0.27, 0], [0.12, 0.25, 0.02], 0.02], [[-0.05, 0.27, 0], [-0.12, 0.24, 0.02], 0.02]]);
      horns(look.trim, 0.13); mane(8, 0.82, { spread: 0.09, width: 0.044, wave: 0.03, wind: 1.6 }); earrings(0.04); bands(); belt(); blouse(look.top); sari(look.legs, look.trim);
      for (let i = -3; i <= 3; i++) spike(torso, [0.017, 0.062, 0.015], [i * 0.031, 0.475 - (9 - i * i) * 0.0062, 0.088 - i * i * 0.004], look.trim, { tilt: Math.PI - 0.25 });
      for (let i = 0; i < 6; i++) { const a = i * 1.05; ball(head, [0.032, 0.032, 0.018], [0.085 + Math.cos(a) * 0.02, 0.2 + Math.sin(a) * 0.02, 0.035], look.glow, { glow: 0.5 }); }
    },
    amba() {
      hair(fringe(0, 0.15, -0.03)); mane(9, 1.05, { spread: 0.09, width: 0.036, wave: 0.02, wind: 2.2 }); bands(); belt(); blouse(look.top, look.trim); sari(look.legs, look.top); pallu(look.top, 1.15);
      garland(0x6fb4ff, 0.8); // The garland that never fades.
      sheet('hair', head, [-0.085, 0.225, -0.03], [0.085, 0.225, -0.03], { color: look.top, length: 1.15, cols: 8, rows: 12, spread: 1.1, drop: [0, -1, -0.35], wind: 2.4 }, -0.07);
    },
    hidimba() {
      hair([...fringe(0, 0.175, 0.0), ...[-3, -2, -1, 0, 1, 2, 3].map((i) => [[i * 0.02, 0.25, -0.02], [i * 0.058, 0.39 - Math.abs(i) * 0.03, -0.09], 0.034]), ...[-1, 1].flatMap((s) => [[[s * 0.07, 0.16, -0.05], [s * 0.17, 0.2, -0.13], 0.03], [[s * 0.07, 0.11, -0.05], [s * 0.15, 0.09, -0.14], 0.03]])],
        [egg([0, 0.01, 0.058], [0.05, 0.036, 0.034], 0.02), ...both((s) => bar([s * 0.084, 0.11, 0.0], [s * 0.05, 0.01, 0.05], 0.022, 0.024, 0.02)), bar([0, 0.0, 0.068], [0, -0.09, 0.075], 0.026, 0.004, 0.02)]);
      horns(look.trim, 0.2); mane(7, 0.6, { width: 0.05, spread: 0.095, wave: 0.03 }); earrings(0.042); bands(); belt(); dhoti(look.legs, look.hair); sash(look.hair);
      for (let i = -3; i <= 3; i++) spike(torso, [0.03, 0.095, 0.024], [i * 0.047, 0.45 - (9 - i * i) * 0.008, 0.165 - i * i * 0.006], look.trim, { tilt: Math.PI - 0.2 });
      for (const a of arms) for (let i = -1; i <= 1; i++) spike(a.hand, [0.013, 0.06, 0.013], [a.side * 0.02, -0.12, i * 0.024], look.trim, { tilt: Math.PI });
    },
    varga() {
      face.visible = false;
      sculpted(head, keep('crocodile', () => sculpt([
        egg([0, 0.17, 0.0], [0.105, 0.1, 0.115], 0.03), bar([0, 0.135, 0.06], [0, 0.105, 0.33], 0.066, 0.043, 0.03, 0.9), egg([0, 0.125, 0.335], [0.048, 0.034, 0.036], 0.02),
        bar([0, 0.075, 0.05], [0, 0.058, 0.31], 0.055, 0.034, 0.008, 0.9), carve(bar([0, 0.087, 0.1], [0, 0.079, 0.4], 0.006, 0.006, 0.01)),
        ...both((s) => egg([s * 0.062, 0.245, 0.055], [0.034, 0.034, 0.042], 0.016)), ...both((s) => egg([s * 0.02, 0.152, 0.35], [0.013, 0.013, 0.015], 0.008)),
        ...[0, 1, 2, 3].map((i) => egg([0, 0.262 - i * 0.045, -0.055 - i * 0.03], [0.02, 0.03, 0.026], 0.012)),
      ], 0.0085, { crease: 0.014 })), look.skin);
      for (const s of [-1, 1]) { ball(head, [0.034, 0.04, 0.026], [s * 0.074, 0.255, 0.088], look.glow, { glow: 1.8 }); for (let i = 0; i < 8; i++) spike(head, [0.013, 0.03, 0.013], [s * (0.062 - i * 0.0035), 0.083, 0.125 + i * 0.026], 0xfff6e0, { tilt: i % 2 ? 0 : Math.PI }); }
      for (let i = 0; i < 6; i++) spike(torso, [0.065, 0.13 - i * 0.008, 0.08], [0, 0.5 - i * 0.095, -0.135 + Math.abs(i - 1) * 0.008], look.trim, { tilt: -1.1 });
      for (const a of arms) for (let i = 0; i < 3; i++) spike(a.shoulder, [0.045, 0.085, 0.05], [a.side * 0.07, 0.03 - i * 0.045, 0], look.trim, { roll: a.side * (-0.7 - i * 0.35) });
      bands(); belt(); dhoti(look.legs); sash(look.top);
      loose('legs', { parent: hips, pins: [[0, 0.0, -0.13]], rows: 13, length: 1.3, width: 0.13, thin: 0.9, stiff: 0.1, drop: [0, -0.62, -1], wind: 0.2, material: paint(look.skin), ink });
    },
    karna() {
      hair(fringe(-0.01, 0.175, 0.02)); mane(6, 0.46); crown(0.17, 4); bands(); belt(); dhoti(look.legs); cape(0xa31f12, 1.1); sash(look.top);
      // The golden armour and earrings he was born with. The armour is his own body, turned to gold.
      wrap('kavach', 0.008, look.trim, (x, y) => Math.min(y - 0.06, 0.5 + up - y + Math.abs(x) * 0.25));
      wrap('kavach-line', 0.012, look.top, (x, y) => 0.007 - Math.abs(y - 0.075));
      plates(look.trim, 3); necklace(0.1, 0.012, look.top);
      for (const s of [-1, 1]) ring(head, [0.05, 0.05, 0.07], [s * 0.092, 0.072, -0.004], look.glow, { glow: 0.9, turn: Math.PI / 2 });
      // The sun, his father, stands behind him.
      const sun = joint(torso, 0, 0.72, -0.2);
      ring(sun, [0.56, 0.56, 0.24], [0, 0, 0], look.glow, { glow: 1.2 });
      for (let i = 0; i < 20; i++) { const a = (i / 20) * Math.PI * 2; spike(sun, [0.034, i % 2 ? 0.09 : 0.16, 0.012], [Math.sin(a) * (i % 2 ? 0.31 : 0.34), Math.cos(a) * (i % 2 ? 0.31 : 0.34), 0], look.glow, { glow: 1.2, roll: -a }); }
    },
    duryodhana() {
      hair(fringe(0.01, 0.182, 0.01)); mane(6, 0.42, { width: 0.04 }); crown(0.21, 5); earrings(0.04); bands(); belt(); dhoti(look.legs); cape(0x6a1236, 1.12); sash(look.trim);
      plates(look.trim, 4); necklace(0.11, 0.012); necklace(0.16, 0.008); necklace(0.2, 0.005);
      for (const a of arms) spike(a.shoulder, [0.06, 0.17, 0.06], [a.side * 0.075, 0.075, 0], look.trim, { roll: a.side * -0.55 });
      ball(torso, [0.045, 0.055, 0.02], [0, 0.36 + up, 0.155 * w], look.glow, { glow: 1.2 });
    },
  };
  COSTUMES[id]();

  const made = [];
  pieces.forEach((list, parent) => {
    const byMaterial = new Map();
    for (const piece of list) byMaterial.set(piece.material, [...(byMaterial.get(piece.material) || []), piece]);
    byMaterial.forEach((group, material) => {
      const mesh = new THREE.Mesh(merge(group), material);
      mesh.castShadow = true;
      made.push(mesh.geometry);
      parent.add(mesh);
      if (material.userData.rest.intensity < 1) parent.add(new THREE.Mesh(mesh.geometry, fineInk)); // Bright parts glow, so they get no ink.
    });
  });
  // Cloth lives in the world, not on the body, so it can trail behind.
  const world = new THREE.Group();
  const flowing = cloths.map(({ group, ...options }) => ({ group, cloth: createCloth(world, options) }));

  // ---------- Movement ----------
  const pose = { ...REST };
  const speed = Object.fromEntries(Object.keys(REST).map((k) => [k, 0]));
  let flash = 0;
  let turn = null;
  let open = 1; // Which way the chest is turned. Fighters face the default camera, like on a poster.
  let stride = 0;
  let blinkAt = 2;
  const white = new THREE.Color(0xffffff);
  const spot = new THREE.Vector3();
  const place = (part, x, y, z) => { spot.set(x, y, z).applyMatrix4(part.matrixWorld); return [spot.x, spot.y, spot.z]; };

  return {
    root,
    glow: look.glow,
    addTo(scene) { scene.add(root, world); },
    chest: () => torso.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 0.4, 0)),
    /** The attacking hand or foot, and the joint above it. Used to draw the trail behind a hit. */
    trailPoints(state) {
      const part = state === 'kick' ? (open > 0 ? parts.legR : parts.legL) : open > 0 ? parts.armR : parts.armL;
      return [part.tip.getWorldPosition(new THREE.Vector3()), (part.knee || part.elbow).getWorldPosition(new THREE.Vector3())];
    },
    hitFlash() { flash = 1; },
    resetPose() { Object.assign(pose, REST); for (const key in speed) speed[key] = 0; turn = null; flowing.forEach(({ cloth }) => cloth.reset()); },
    update(f, x, y, seconds, time, celebrate = false) {
      root.position.set(x, y, 0);
      open = f.facing;
      const goalTurn = f.facing * (Math.PI / 2 - 0.2);
      turn = turn === null ? goalTurn : THREE.MathUtils.damp(turn, goalTurn, 14, seconds);
      root.rotation.y = turn;
      stride += Math.abs(f.vx) * seconds * 60 * 2.7;

      const goal = poseFor(f, time, stride, celebrate);
      const stiff = celebrate ? 130 : SNAP[f.state] || 190;
      const drag = 2 * Math.sqrt(stiff) * (f.state === 'down' ? 1 : 0.62);
      const small = seconds / 4;
      for (let i = 0; i < 4; i++) for (const key in pose) {
        speed[key] += ((goal[key] ?? REST[key]) - pose[key]) * stiff * small;
        speed[key] /= 1 + drag * small;
        pose[key] += speed[key] * small;
      }

      const mirrored = open < 0;
      const p = mirrored ? { ...pose, twist: -pose.twist, tiltHead: -pose.tiltHead, armR: pose.armL, armL: pose.armR, armRout: pose.armLout, armLout: pose.armRout, elbowR: pose.elbowL, elbowL: pose.elbowR, legR: pose.legL, legL: pose.legR, kneeR: pose.kneeL, kneeL: pose.kneeR } : pose;
      tumble.rotation.x = p.fall;
      tumble.position.y = Math.abs(Math.sin(p.fall)) * 0.13;
      // Bend the legs first, then set the hips at the height where the lower foot touches the ground.
      const reachOf = (hip, knee) => body.thigh * Math.cos(hip) + (body.shin - ANKLE) * Math.cos(hip + knee) + ANKLE;
      hips.position.y = Math.max(reachOf(p.legR, p.kneeR), reachOf(p.legL, p.kneeL)) + 0.05;
      torso.rotation.set(p.lean, p.twist, 0);
      head.rotation.set(p.nod - p.lean * 0.6, -p.twist * 0.8, p.tiltHead);
      for (const [a, side, raise, out, bend] of [[parts.armR, 1, p.armR, p.armRout, p.elbowR], [parts.armL, -1, p.armL, p.armLout, p.elbowL]]) {
        a.shoulder.rotation.set(raise, 0, side * out);
        a.elbow.rotation.x = bend;
      }
      for (const [l, side, hip, knee] of [[parts.legR, -1, p.legR, p.kneeR], [parts.legL, 1, p.legL, p.kneeL]]) {
        l.hip.rotation.set(hip, side * 0.16, side * (0.05 + Math.abs(p.twist) * 0.05));
        l.knee.rotation.x = knee;
        const kicking = f.state === 'kick' && hip < -1;
        l.ankle.rotation.x = kicking ? 0.5 : THREE.MathUtils.clamp(-(hip + knee), -1, 0.5);
      }
      root.updateMatrixWorld(true);

      const chest = [place(torso, 0, 0.36, -0.01), place(torso, 0, 0.18, 0), place(hips, 0, 0, 0)];
      const back = [[...chest[0], 0.135 * w], [...chest[1], 0.115 * w], [...chest[2], 0.13 * w], [...place(torso, 0.1 * w, 0.42, 0), 0.105 * w], [...place(torso, -0.1 * w, 0.42, 0), 0.105 * w]];
      const under = legs.flatMap((l) => [[...place(l.hip, 0, -0.16, 0), 0.105], [...place(l.hip, 0, -0.34, 0.01), 0.112], [...place(l.knee, 0, 0, 0.01), 0.106], [...place(l.knee, 0, -0.17, 0), 0.092]]);
      const balls = { hair: [...back, [...place(head, 0, 0.14, -0.02), 0.098]], back: [...back, ...under.filter((_, i) => i % 4 < 2)], legs: under };
      for (const { group, cloth } of flowing) cloth.update(seconds, time, balls[group]);

      if (time > blinkAt + 0.12) blinkAt = time + 1.5 + Math.random() * 4;
      const mood = f.state === 'hurt' || f.state === 'dizzy' || f.state === 'down' ? 'hurt' : attackPhase(f) ? 'shout' : time > blinkAt ? 'blink' : 'calm';
      if (face.material.map !== faces[mood]) face.material.map = faces[mood];

      flash = Math.max(0, flash - seconds * 7);
      const charge = f.state === 'special' ? 0.35 : f.energy >= 100 ? 0.08 + Math.sin(time * 7) * 0.06 : 0;
      for (const material of materials.values()) {
        const { color, intensity } = material.userData.rest;
        material.emissive.copy(color);
        material.emissiveIntensity = intensity;
        if (charge && !intensity) { material.emissive.set(look.glow); material.emissiveIntensity = charge; }
        if (flash > 0) { material.emissive.lerp(white, flash); material.emissiveIntensity = Math.max(material.emissiveIntensity, flash * 0.9); }
      }
      root.visible = world.visible = !(f.safe > 0 && Math.floor(time * 16) % 2); // Blinks while it can't be hit.
    },
    dispose() {
      materials.forEach((m) => m.dispose());
      made.forEach((g) => g.dispose());
      flowing.forEach(({ cloth }) => cloth.dispose());
      Object.values(faces).forEach((t) => t.dispose());
      face.material.dispose();
      root.removeFromParent();
      world.removeFromParent();
    },
  };
}

// Angles are in radians. Negative lifts an arm or leg forwards, positive bends a knee.
const REST = {
  fall: 0, lean: 0.1, twist: -0.62, nod: 0.04, tiltHead: 0,
  armR: -0.62, armRout: -0.16, elbowR: -2.05, armL: -1.12, armLout: -0.12, elbowL: -1.42,
  legR: 0.42, kneeR: 0.34, legL: -0.52, kneeL: 0.5,
};
// How stiff the joints are. Joints are springs, so fast moves overshoot a little and snap back.
const SNAP = { punch: 4200, kick: 2400, special: 800, hurt: 1100, down: 120, block: 900, jump: 420, walk: 420 };

function poseFor(f, time, stride, celebrate) {
  const breathe = Math.sin(time * 3.2) * 0.04;
  if (celebrate) return { lean: -0.08, twist: 0, armR: -2.9, elbowR: -0.15 + breathe * 3, armL: 0.1, elbowL: -1.9, armLout: -0.6, legR: 0.05, legL: -0.05, kneeR: 0, kneeL: 0, nod: -0.2 };
  const phase = attackPhase(f);
  switch (f.state) {
    case 'walk': {
      const s = Math.sin(stride);
      return { legR: s * 0.65, kneeR: 0.25 + Math.max(0, Math.cos(stride)) * 0.7, legL: -s * 0.65, kneeL: 0.25 + Math.max(0, -Math.cos(stride)) * 0.7, lean: 0.14 };
    }
    case 'jump': return { legR: -0.9, kneeR: 1.6, legL: -0.35, kneeL: 1.1, lean: 0.2, armRout: -0.7, armLout: -0.7 };
    case 'block': return { armR: -1.75, elbowR: -1.75, armRout: 0.35, armL: -1.75, elbowL: -1.75, armLout: 0.35, legR: 0.4, legL: -0.7, kneeR: 0.5, kneeL: 0.75, lean: 0.12, twist: 0 };
    case 'punch':
      if (phase === 'startup') return { twist: -0.8, armR: -0.4, elbowR: -2.1, lean: 0.05 };
      if (phase === 'active' || f.tick < 9) return { twist: 0.85, armR: -1.62, elbowR: 0, armRout: 0, lean: 0.26, legL: -0.8, kneeL: 0.75, legR: 0.72, kneeR: 0.12 };
      return {};
    case 'kick':
      if (phase === 'startup') return { legR: -1.35, kneeR: 1.9, lean: -0.15, twist: 0.1, legL: 0.05, kneeL: 0.12 };
      if (phase === 'active' || f.tick < 19) return { legR: -1.72, kneeR: 0, lean: -0.5, twist: 0.45, legL: 0.12, kneeL: 0.08, armR: 0.2, armRout: -0.6, nod: 0.3 };
      return {};
    case 'special':
      if (phase === 'startup') return { legR: 0.35, kneeR: 0.8, legL: -0.95, kneeL: 1.05, armR: 0.5, elbowR: -1.1, armL: 0.5, elbowL: -1.1, twist: -0.5, lean: 0.25 };
      return { legR: 0.65, kneeR: 0.15, legL: -0.8, kneeL: 0.7, armR: -1.6, elbowR: 0, armL: -1.6, elbowL: 0, armRout: 0.12, armLout: 0.12, twist: 0, lean: 0.25 };
    case 'hurt': return { lean: -0.42, nod: -0.4, twist: -0.3, armR: -0.4, elbowR: -0.7, armL: -0.4, elbowL: -0.7, armRout: -0.7, armLout: -0.7 };
    case 'dizzy': return { lean: 0.2 + Math.sin(time * 5) * 0.12, tiltHead: Math.sin(time * 5) * 0.4, nod: 0.35, armR: 0, elbowR: -0.2, armL: 0, elbowL: -0.2, kneeR: 0.5, kneeL: 0.5, legR: -0.2, legL: -0.2 };
    case 'down': return f.stun > 14 || f.health <= 0
      ? { fall: -1.5, lean: -0.05, twist: 0, armR: -0.2, elbowR: -0.2, armRout: -1.2, armL: -0.2, elbowL: -0.2, armLout: -1.2, legR: -0.15, kneeR: 0.3, legL: -0.4, kneeL: 0.7 }
      : { fall: -0.4, legR: -1.2, kneeR: 1.9, legL: -1.5, kneeL: 1.9, lean: 0.5 };
    default: return { lean: REST.lean + breathe * 0.5, armR: REST.armR + breathe, armL: REST.armL - breathe, kneeL: REST.kneeL + breathe, kneeR: REST.kneeR - breathe };
  }
}
