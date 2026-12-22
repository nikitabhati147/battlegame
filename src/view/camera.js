// A camera that follows the fight and can be dragged to any side.
import * as THREE from 'three';

// turn: 0 is the classic side view. tilt: 0 is level with the floor.
export const VIEWS = [
  { name: 'Side', turn: 0, tilt: 0.16, zoom: 1 },
  { name: 'Corner', turn: 0.75, tilt: 0.3, zoom: 1.05 },
  { name: 'Behind you', turn: -1.3, tilt: 0.28, zoom: 0.95 },
  { name: 'Above', turn: 0, tilt: 1.15, zoom: 1.25 },
  { name: 'Low', turn: -0.4, tilt: 0.03, zoom: 0.85 },
];

const LENS = 45 * THREE.MathUtils.DEG2RAD;
const MAX_REACH = 9.5;

export function createCameraRig(camera, surface) {
  const goal = { ...VIEWS[0] };
  const now = { ...VIEWS[0], x: 0, y: 1.2, distance: 8 };
  const pointers = new Map();
  let pinch = 0;
  let shake = 0;
  let view = 0;
  let flipped = false;

  surface.addEventListener('pointerdown', (e) => {
    pointers.set(e.pointerId, e);
    surface.setPointerCapture(e.pointerId);
  });
  surface.addEventListener('pointermove', (e) => {
    const before = pointers.get(e.pointerId);
    if (!before) return;
    if (pointers.size === 1) {
      goal.turn -= (e.clientX - before.clientX) * 0.008;
      goal.tilt = THREE.MathUtils.clamp(goal.tilt + (e.clientY - before.clientY) * 0.006, 0.02, 1.45);
    }
    pointers.set(e.pointerId, e);
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const spread = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
      if (pinch) goal.zoom = THREE.MathUtils.clamp((goal.zoom * pinch) / spread, 0.55, 2.4);
      pinch = spread;
    }
  });
  const release = (e) => { pointers.delete(e.pointerId); pinch = 0; };
  surface.addEventListener('pointerup', release);
  surface.addEventListener('pointercancel', release);
  surface.addEventListener('wheel', (e) => {
    e.preventDefault();
    goal.zoom = THREE.MathUtils.clamp(goal.zoom * Math.exp(e.deltaY * 0.001), 0.55, 2.4);
  }, { passive: false });

  return {
    shake(amount) { shake = Math.max(shake, amount); },
    nextView() {
      view = (view + 1) % VIEWS.length;
      Object.assign(goal, VIEWS[view]);
      return VIEWS[view].name;
    },
    setView(settings) { Object.assign(goal, settings); },
    /** True when the camera is on the far side, where left and right swap on screen. */
    isFlipped() {
      const side = Math.cos(now.turn);
      if (side > 0.15) flipped = false;
      else if (side < -0.15) flipped = true;
      return flipped;
    },
    update(seconds, a, b, { spin = 0, close = 1 } = {}) {
      goal.turn += spin * seconds;
      for (const key of ['turn', 'tilt', 'zoom']) now[key] = THREE.MathUtils.damp(now[key], goal[key], 9, seconds);
      const apart = Math.abs(a.x - b.x);
      const narrow = Math.max(1, 1.45 / camera.aspect); // Step back on tall phone screens.
      const distance = (4.6 + apart * 0.62) * now.zoom * narrow * close;
      now.x = THREE.MathUtils.damp(now.x, (a.x + b.x) / 2, 6, seconds);
      now.y = THREE.MathUtils.damp(now.y, 1.15 + Math.max(a.y, b.y) * 0.3, 6, seconds);
      now.distance = THREE.MathUtils.damp(now.distance, distance, 5, seconds);
      let x = now.x + Math.sin(now.turn) * Math.cos(now.tilt) * now.distance;
      let y = now.y + Math.sin(now.tilt) * now.distance;
      let z = Math.cos(now.turn) * Math.cos(now.tilt) * now.distance;
      // Pillars and trees stand around the stage. Stay inside them, and widen the lens to still see everything.
      const reach = Math.hypot(x, z);
      const pull = reach > MAX_REACH ? (MAX_REACH - Math.abs(now.x)) / (reach - Math.abs(now.x)) : 1;
      x = now.x + (x - now.x) * pull;
      y = now.y + (y - now.y) * pull;
      z *= pull;
      camera.fov = Math.min(88, 2 * THREE.MathUtils.RAD2DEG * Math.atan(Math.tan(LENS / 2) / pull));
      camera.updateProjectionMatrix();
      camera.position.set(x, y, z);
      camera.position.y = Math.max(0.35, camera.position.y);
      shake = Math.max(0, shake - seconds * 1.6);
      camera.position.x += (Math.random() - 0.5) * shake * 0.35;
      camera.position.y += (Math.random() - 0.5) * shake * 0.35;
      camera.lookAt(now.x, now.y, 0);
    },
  };
}
