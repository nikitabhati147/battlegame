// Hair, capes and saris that really hang and swing. Each is a sheet of points joined by threads.
// Every step the points fall, blow in the wind, and are pulled back until the threads are the right length (Verlet integration).
import * as THREE from 'three';

const GRAVITY = 7;
const v = new THREE.Vector3();

/**
 * One sheet or lock.
 * pins: points along the top edge, in the space of the joint `parent`. One pin makes a lock of hair.
 * closed: the pins go all the way round, which makes a skirt.
 * drop: direction it starts out in. width: half-thickness of a lock, shrinking towards the tip.
 */
export function createCloth(scene, { parent, pins, rows = 8, length = 0.6, width = 0.03, thin = 0.45, drop = [0, -1, -0.15], stiff = 0.02, wind = 1, material, hem = null, ink, wave = 0, taper = 1, spread = 0, closed = false }) {
  const cols = pins.length;
  const lock = cols === 1;
  const gap = length / (rows - 1);
  const local = pins.map((p) => new THREE.Vector3(...p));
  const dir = new THREE.Vector3(...drop).normalize();
  const count = cols * rows;
  const now = new Float32Array(count * 3);
  const old = new Float32Array(count * 3);
  const across = lock ? 0 : local[0].distanceTo(local[1]);
  const seed = local[0].x * 37 + local[0].y * 11 + length * 5;
  let ready = false;

  // A lock is a flattened tube. A sheet is a grid seen from both sides.
  const SIDES = 6;
  const total = lock ? rows * SIDES : count;
  const positions = new Float32Array(total * 3);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(total * 3), 3).setUsage(THREE.DynamicDrawUsage));
  const faces = [];
  const ring = lock ? SIDES : cols;
  for (let r = 0; r < rows - 1; r++) for (let c = 0; c < (lock ? SIDES : closed ? cols : cols - 1); c++) {
    const a = r * ring + c, b = r * ring + ((c + 1) % ring), d = a + ring, e = b + ring;
    if (lock) faces.push(a, d, b, b, d, e); else faces.push(a, b, d, b, e, d);
  }
  geometry.setIndex(faces);
  if (hem) { // The last row is drawn in the edge colour.
    const edge = faces.length - ring * 6;
    geometry.addGroup(0, edge, 0);
    geometry.addGroup(edge, ring * 6, 1);
  }
  const mesh = new THREE.Mesh(geometry, hem ? [material, hem] : material);
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  scene.add(mesh);
  const outline = lock ? new THREE.Mesh(geometry, ink) : null;
  if (outline) { outline.frustumCulled = false; scene.add(outline); }

  const place = (c, r, out) => {
    const wider = 1 + (spread * r) / rows;
    out.copy(local[c]).addScaledVector(dir, gap * r);
    out.x *= wider;
    if (closed) out.z *= wider;
    return out;
  };
  const forward = new THREE.Vector3(), side = new THREE.Vector3(), along = new THREE.Vector3(), normal = new THREE.Vector3();

  function simulate(seconds, time, balls) {
    const matrix = parent.matrixWorld;
    if (ready) { // After a jump cut, start again instead of whipping across the arena.
      v.copy(local[0]).applyMatrix4(matrix);
      if (Math.hypot(v.x - now[0], v.y - now[1], v.z - now[2]) > 1) ready = false;
    }
    if (!ready) {
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { place(c, r, v).applyMatrix4(matrix); now.set([v.x, v.y, v.z], (r * cols + c) * 3); }
      old.set(now);
      ready = true;
    }
    const drag = 0.965;
    const fall = GRAVITY * seconds * seconds;
    const gust = (Math.sin(time * 1.3 + seed) + Math.sin(time * 2.9 + seed * 2)) * 0.5;
    for (let i = cols * 3; i < now.length; i += 3) {
      const far = i / now.length;
      const [x, y, z] = [now[i], now[i + 1], now[i + 2]];
      now[i] += (x - old[i]) * drag + (0.55 + gust * 0.8) * wind * far * seconds * seconds;
      now[i + 1] += (y - old[i + 1]) * drag - fall;
      now[i + 2] += (z - old[i + 2]) * drag + Math.sin(time * 1.7 + seed + far * 3) * 0.7 * wind * far * seconds * seconds;
      old[i] = x; old[i + 1] = y; old[i + 2] = z;
    }
    for (let c = 0; c < cols; c++) { v.copy(local[c]).applyMatrix4(matrix); now[c * 3] = v.x; now[c * 3 + 1] = v.y; now[c * 3 + 2] = v.z; }
    const pull = (a, b, rest, first) => {
      const dx = now[b] - now[a], dy = now[b + 1] - now[a + 1], dz = now[b + 2] - now[a + 2];
      const long = Math.hypot(dx, dy, dz) || 1e-6;
      const share = (long - rest) / long;
      const [ka, kb] = first ? [0, 1] : [0.35, 0.65];
      now[a] += dx * share * ka; now[a + 1] += dy * share * ka; now[a + 2] += dz * share * ka;
      now[b] -= dx * share * kb; now[b + 1] -= dy * share * kb; now[b + 2] -= dz * share * kb;
    };
    for (let pass = 0; pass < 3; pass++) {
      for (let r = 1; r < rows; r++) for (let c = 0; c < cols; c++) {
        const b = (r * cols + c) * 3;
        // Keeps a little of its shape: combed hair and pleats remember how they were set.
        place(c, r, v).applyMatrix4(matrix);
        const hold = stiff * (1 - r / rows) ** 2;
        now[b] += (v.x - now[b]) * hold; now[b + 1] += (v.y - now[b + 1]) * hold; now[b + 2] += (v.z - now[b + 2]) * hold;
        pull(b - cols * 3, b, gap, r === 1);
        if (c) pull(b - 3, b, across * (1 + (spread * r) / rows), false);
        else if (closed) pull(b + (cols - 1) * 3, b, across * (1 + (spread * r) / rows), false);
      }
      for (const [bx, by, bz, radius] of balls) for (let i = cols * 3; i < now.length; i += 3) {
        const dx = now[i] - bx, dy = now[i + 1] - by, dz = now[i + 2] - bz;
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 < radius * radius && d2 > 1e-9) { const k = radius / Math.sqrt(d2); now[i] = bx + dx * k; now[i + 1] = by + dy * k; now[i + 2] = bz + dz * k; }
      }
    }
    for (let i = 1; i < now.length; i += 3) if (now[i] < 0.02) now[i] = 0.02;
  }

  function draw(time) {
    if (!lock) {
      positions.set(now);
      geometry.computeVertexNormals();
    } else {
      const normals = geometry.attributes.normal.array;
      side.setFromMatrixColumn(parent.matrixWorld, 0).normalize();
      for (let r = 0; r < rows; r++) {
        const a = Math.max(0, r - 1) * 3, b = Math.min(rows - 1, r + 1) * 3;
        along.set(now[b] - now[a], now[b + 1] - now[a + 1], now[b + 2] - now[a + 2]).normalize();
        forward.crossVectors(side, along).normalize();
        const far = r / (rows - 1);
        const size = width * (0.72 + Math.sin(Math.min(1, far * 1.5) * Math.PI * 0.62) * 0.4) * (1 - far ** 2.2 * 0.97 * taper);
        const bend = wave * Math.sin(far * 9 + seed + time * 0.8) * far;
        for (let s = 0; s < SIDES; s++) {
          const angle = (s / SIDES) * Math.PI * 2;
          const cos = Math.cos(angle), sin = Math.sin(angle);
          normal.set(0, 0, 0).addScaledVector(side, cos * thin).addScaledVector(forward, sin);
          const i = (r * SIDES + s) * 3;
          positions[i] = now[r * 3] + side.x * (cos * size + bend) + forward.x * sin * size * thin;
          positions[i + 1] = now[r * 3 + 1] + side.y * (cos * size + bend) + forward.y * sin * size * thin;
          positions[i + 2] = now[r * 3 + 2] + side.z * (cos * size + bend) + forward.z * sin * size * thin;
          normal.normalize();
          normals[i] = normal.x; normals[i + 1] = normal.y; normals[i + 2] = normal.z;
        }
      }
      geometry.attributes.normal.needsUpdate = true;
    }
    geometry.attributes.position.needsUpdate = true;
  }

  return {
    update(seconds, time, balls) { if (seconds > 0 || !ready) simulate(Math.min(seconds, 1 / 40), time, balls); draw(time); },
    reset() { ready = false; },
    show(visible) { mesh.visible = visible; if (outline) outline.visible = visible; },
    dispose() { geometry.dispose(); mesh.removeFromParent(); outline?.removeFromParent(); },
  };
}
