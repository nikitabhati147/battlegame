// Turns body landmarks from the camera into game buttons. No camera code here, so it can be tested on its own.
// A landmark is a point on the body: x goes from 0 (left of the picture) to 1, y from 0 (top) to 1.
const NOSE = 0, EYE = [3, 6], SHOULDER = [11, 12], ELBOW = [13, 14], WRIST = [15, 16], HIP = [23, 24], KNEE = [25, 26];
const CALIBRATE_MS = 1500;
const PRESS_MS = 90;
const MOVES = ['punch', 'kick', 'special', 'jump'];

const middle = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const seen = (point, enough = 0.5) => (point.visibility ?? 1) > enough;
const FAST = 0.2; // A fast hand is blurry, so the tracker is less sure about it. Trust it anyway.

const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

/** How stretched an arm is: 1 is straight, about 0.5 is a fist held at the chest. Uses 3D points. */
export function armReach(shoulder, elbow, wrist) {
  const arm = far(shoulder, elbow) + far(elbow, wrist);
  return arm ? far(shoulder, wrist) / arm : 1;
}

const OUT = 0.13; // How much an arm must stretch to count as a punch, and
const IN = 0.08; // how much it must come back before the next one. Small, so quick jabs count.
/** Watches one arm. It looks for the change from bent to stretched, not for a perfectly straight arm. */
function createArm() {
  let out = true;
  let turn = 1; // The reach where the arm last changed direction.
  let startY = 0;
  return (reach, y, size) => {
    if (out) {
      turn = Math.max(turn, reach);
      if (reach < turn - IN) { out = false; turn = reach; startY = y; }
      return false;
    }
    if (reach <= turn) { turn = reach; startY = y; return false; }
    if (reach < turn + OUT) return false;
    out = true;
    turn = reach;
    return y - startY < size * 0.12; // Dropping your hands also straightens the arms, but downwards.
  };
}

export function createGestureReader() {
  let still = [];
  let rest = null; // Where the player stands and how tall they look, measured at the start.
  const arms = [createArm(), createArm()];
  const again = {};
  const ready = { kick: true, special: true, jump: true };
  const pressedUntil = Object.fromEntries(MOVES.map((m) => [m, 0]));
  let moving = 0;

  // Two quick punches must be two presses, so the button has to come up in between.
  const press = (name, now) => {
    if (now < pressedUntil[name]) { again[name] = true; pressedUntil[name] = 0; } else pressedUntil[name] = now + PRESS_MS;
  };
  /** How far the head leans to a side, in degrees. Positive is to the right in the mirrored picture. */
  const headTilt = (points) => {
    const [l, r] = EYE.map((i) => points[i]);
    return seen(l) && seen(r) ? (Math.atan2((r.y - l.y) * 0.75, Math.abs(l.x - r.x)) * 180) / Math.PI : null;
  };

  return {
    recalibrate() { still = []; rest = null; },
    /** points: positions in the picture. world: the same points in metres. now: time in ms. */
    update(points, world, now) {
      const blank = (message, progress = 0) => ({ ready: false, message, progress, input: {}, label: '' });
      if (!points || ![...SHOULDER, ...HIP].every((i) => seen(points[i]))) return blank(rest ? 'Step back into view' : 'Step back until your head, arms and hips are visible');

      const shoulders = middle(points[SHOULDER[0]], points[SHOULDER[1]]);
      const hips = middle(points[HIP[0]], points[HIP[1]]);
      const torso = Math.hypot(shoulders.x - hips.x, shoulders.y - hips.y);
      const spot = { x: 1 - (shoulders.x + hips.x) / 2, y: (shoulders.y + hips.y) / 2 }; // Mirrored, like a mirror.

      if (!rest) {
        still.push({ ...spot, torso, now, tilt: headTilt(points) ?? 0 });
        const first = still[0];
        if (Math.hypot(spot.x - first.x, spot.y - first.y) > torso * 0.15) { still = []; return blank('Stand still for a moment'); }
        if (now - first.now < CALIBRATE_MS) return blank('Stand still for a moment', (now - first.now) / CALIBRATE_MS);
        const average = (key) => still.reduce((sum, s) => sum + s[key], 0) / still.length;
        rest = { x: average('x'), y: average('y'), torso: average('torso'), tilt: average('tilt') };
      }

      const size = rest.torso;
      const [wristL, wristR] = WRIST.map((i) => points[i]);
      const nose = points[NOSE];
      const handsSeen = seen(wristL, FAST) && seen(wristR, FAST);

      for (const name of MOVES) if (again[name]) { again[name] = false; press(name, now); }

      // Tilt your head, or lean or step to a side, to walk. Starting takes more than keeping going, so it doesn't flicker.
      const lean = (spot.x - rest.x) / size;
      const tilt = (headTilt(points) ?? rest.tilt) - rest.tilt;
      if (Math.abs(tilt) > 13) moving = Math.sign(tilt);
      else if (Math.abs(lean) > 0.26) moving = Math.sign(lean);
      else if (Math.abs(lean) < 0.15 && Math.abs(tilt) < 7) moving = 0;

      const rise = (rest.y - spot.y) / size;
      if (rise > 0.2 && ready.jump) { press('jump', now); ready.jump = false; }
      if (rise < 0.08) ready.jump = true;

      const handsUp = handsSeen && wristL.y < nose.y - size * 0.35 && wristR.y < nose.y - size * 0.35;
      if (handsUp && ready.special) { press('special', now); ready.special = false; }
      if (handsSeen && wristL.y > nose.y && wristR.y > nose.y) ready.special = true;

      // Block: both fists close to the face.
      const nearFace = (w) => Math.abs(w.x - nose.x) < size * 0.45 && w.y > nose.y - size * 0.3 && w.y < shoulders.y + size * 0.05;
      const block = handsSeen && nearFace(wristL) && nearFace(wristR);

      // Punch: an arm stretches out, anywhere from the belly up to the head.
      arms.forEach((arm, i) => {
        if (!seen(points[WRIST[i]], FAST) || !seen(points[ELBOW[i]], FAST)) return;
        const y = points[WRIST[i]].y;
        const punched = arm(armReach(world[SHOULDER[i]], world[ELBOW[i]], world[WRIST[i]]), y, size);
        if (punched && y < shoulders.y + size * 0.7 && !handsUp) press('punch', now);
      });

      // Kick: a knee lifted towards the hip.
      const knees = KNEE.filter((i) => seen(points[i])).map((i) => (points[i].y - hips.y) / size);
      if (knees.length && Math.min(...knees) < 0.55 && ready.kick) { press('kick', now); ready.kick = false; }
      if (knees.length && Math.min(...knees) > 0.72) ready.kick = true;

      const input = { block, left: !block && moving < 0, right: !block && moving > 0 };
      for (const name of MOVES) input[name] = now < pressedUntil[name];
      const label = MOVES.find((m) => input[m]) || (block ? 'block' : moving ? (moving < 0 ? 'left' : 'right') : '');
      return { ready: true, message: '', progress: 1, input, label };
    },
  };
}
