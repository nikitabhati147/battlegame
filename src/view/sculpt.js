// Sculpts bodies from maths. Every muscle is a simple shape with a known distance to its surface.
// Shapes that touch are blended together, like pressing balls of clay, and the result becomes one smooth mesh.
import * as THREE from 'three';

const { hypot, max, min, sqrt } = Math;

/** An egg shape. at, size and the optional turn round Z are in metres and radians. */
export function egg([x, y, z], [a, b, c], blend = 0.03, roll = 0) {
  const cos = Math.cos(roll), sin = Math.sin(roll);
  return { blend, box: [x, y, z, max(a, b, c)], distance(px, py, pz) {
    const dx = px - x, dy = py - y, dz = pz - z;
    const u = (dx * cos + dy * sin) / a, v = (dy * cos - dx * sin) / b, w = dz / c;
    const k = hypot(u, v, w);
    if (k < 1e-6) return -min(a, b, c);
    return (k * (k - 1)) / hypot(u / a, v / b, w / c);
  } };
}
/** A rounded bar between two points, with its own thickness at each end. flat squashes it front to back. */
export function bar([x1, y1, z1], [x2, y2, z2], r1, r2, blend = 0.03, flat = 1) {
  const bx = x2 - x1, by = y2 - y1, bz = z2 - z1;
  const long = bx * bx + by * by + bz * bz;
  const middle = [(x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2, sqrt(long) / 2 + max(r1, r2)];
  return { blend, box: middle, distance(px, py, pz) {
    const dx = px - x1, dy = py - y1, dz = pz - z1;
    const t = max(0, min(1, (dx * bx + dy * by + dz * bz) / long));
    return (hypot(dx - bx * t, dy - by * t, (dz - bz * t) / flat) - (r1 + (r2 - r1) * t)) * min(1, flat);
  } };
}
/** Copies shapes to the other side of the body. */
export const both = (make) => [make(1), make(-1)];
/** Cuts a groove instead of adding clay. */
export const carve = (shape) => ({ ...shape, cut: true });

const field = (shapes) => (x, y, z) => {
  let d = 1e3;
  for (const s of shapes) {
    const e = s.cut ? -s.distance(x, y, z) : s.distance(x, y, z);
    const k = s.blend;
    if (s.cut) { const h = max(k - Math.abs(d - e), 0) / k; d = max(d, e) + h * h * k * 0.25; } else { const h = max(k - Math.abs(d - e), 0) / k; d = min(d, e) - h * h * k * 0.25; }
  }
  return d;
};

/**
 * Turns shapes into a mesh with "surface nets": put a grid over the shapes, and wherever the surface passes
 * through a cell, place one point on it. Neighbouring points are then joined into triangles.
 * Vertex colours hold the drawn shadow: creases between muscles become dark lines, as if inked by hand.
 */
export function sculpt(shapes, cell = 0.014, { crease = 0.024, shadow = 0.5 } = {}) {
  const low = [1e3, 1e3, 1e3], high = [-1e3, -1e3, -1e3];
  for (const { box, cut } of shapes) if (!cut) for (let i = 0; i < 3; i++) { low[i] = min(low[i], box[i] - box[3]); high[i] = max(high[i], box[i] + box[3]); }
  const count = low.map((l, i) => Math.ceil((high[i] - l) / cell) + 5);
  const [nx, ny, nz] = count;
  const start = low.map((l) => l - cell * 2);
  const at = field(shapes);
  const grid = new Float32Array(nx * ny * nz);
  for (let k = 0, i = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let x = 0; x < nx; x++, i++) grid[i] = at(start[0] + x * cell, start[1] + j * cell, start[2] + k * cell);

  const index = new Int32Array(grid.length).fill(-1);
  const points = [], normals = [], colors = [], faces = [];
  const stride = [1, nx, nx * ny];
  const e = cell * 0.4;
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const here = i + j * nx + k * nx * ny;
    let inside = 0, crossings = 0, sx = 0, sy = 0, sz = 0;
    for (let c = 0; c < 8; c++) if (grid[here + (c & 1) + ((c >> 1) & 1) * nx + ((c >> 2) & 1) * nx * ny] < 0) inside++;
    if (inside === 0 || inside === 8) continue;
    for (let c = 0; c < 8; c++) for (let axis = 0; axis < 3; axis++) {
      if (c & (1 << axis)) continue;
      const o = [c & 1, (c >> 1) & 1, (c >> 2) & 1];
      const a = grid[here + o[0] + o[1] * nx + o[2] * nx * ny];
      const b = grid[here + o[0] + o[1] * nx + o[2] * nx * ny + stride[axis]];
      if (a < 0 === b < 0) continue;
      o[axis] = a / (a - b);
      sx += o[0]; sy += o[1]; sz += o[2]; crossings++;
    }
    const x = start[0] + (i + sx / crossings) * cell, y = start[1] + (j + sy / crossings) * cell, z = start[2] + (k + sz / crossings) * cell;
    let gx = at(x + e, y, z) - at(x - e, y, z), gy = at(x, y + e, z) - at(x, y - e, z), gz = at(x, y, z + e) - at(x, y, z - e);
    const g = hypot(gx, gy, gz) || 1;
    gx /= g; gy /= g; gz /= g;
    // A step away from a flat surface you are a full step away. In a crease, the other side is still close.
    const open = at(x + gx * crease, y + gy * crease, z + gz * crease) / crease;
    const tone = open > 0.86 ? 1 : open > 0.7 ? 1 - ((0.86 - open) / 0.16) * (1 - shadow) : shadow;
    index[here] = points.length / 3;
    points.push(x, y, z);
    normals.push(gx, gy, gz);
    colors.push(tone, tone * (tone < 1 ? 0.9 : 1), tone);
  }
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const here = i + j * nx + k * nx * ny;
    const from = grid[here] < 0;
    for (let axis = 0; axis < 3; axis++) {
      if (from === grid[here + stride[axis]] < 0) continue;
      const u = stride[(axis + 1) % 3], v = stride[(axis + 2) % 3];
      const [a, b, c, d] = [index[here - u - v], index[here - v], index[here], index[here - u]];
      if (from) faces.push(a, b, c, a, c, d); else faces.push(a, c, b, a, d, c);
    }
  }
  const mesh = new THREE.BufferGeometry();
  mesh.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  mesh.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  mesh.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  mesh.setIndex(faces);
  return mesh;
}

/** Cuts the front out of a head and gives it flat picture coordinates, so a face can be drawn on it. */
export function faceOf(head, { left, right, bottom, top, lift = 0.0025, front = 0.12 }) {
  const p = head.attributes.position, n = head.attributes.normal;
  const flat = head.index.array;
  const keep = [];
  for (let i = 0; i < flat.length; i += 3) if ([0, 1, 2].every((o) => n.getZ(flat[i + o]) > front && p.getZ(flat[i + o]) > 0)) keep.push(flat[i], flat[i + 1], flat[i + 2]);
  const positions = [], uv = [];
  for (let i = 0; i < p.count; i++) {
    positions.push(p.getX(i) + n.getX(i) * lift, p.getY(i) + n.getY(i) * lift, p.getZ(i) + n.getZ(i) * lift);
    uv.push((p.getX(i) - left) / (right - left), (p.getY(i) - bottom) / (top - bottom));
  }
  const face = new THREE.BufferGeometry();
  face.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  face.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  face.setIndex(keep);
  return face;
}

/**
 * Fitted clothes and armour: copies part of a body, lifted a little off the skin.
 * keep(x, y, z) is above zero where there should be cloth. Triangles on the edge are cut exactly along it.
 */
export function shell(body, lift, keep) {
  const attributes = ['position', 'normal', 'color'].map((name) => body.attributes[name].array);
  const [p] = attributes;
  const order = body.index.array;
  const out = [[], [], []];
  const value = (i) => keep(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]);
  for (let t = 0; t < order.length; t += 3) {
    const corners = [order[t], order[t + 1], order[t + 2]];
    const values = corners.map(value);
    if (values.every((n) => n <= 0)) continue;
    const shape = [];
    for (let i = 0; i < 3; i++) {
      const j = (i + 1) % 3;
      if (values[i] > 0) shape.push([corners[i], corners[i], 0]);
      if (values[i] > 0 !== values[j] > 0) shape.push([corners[i], corners[j], values[i] / (values[i] - values[j])]);
    }
    for (let i = 1; i < shape.length - 1; i++) for (const [a, b, mix] of [shape[0], shape[i], shape[i + 1]]) {
      attributes.forEach((from, k) => { for (let c = 0; c < 3; c++) out[k].push(from[a * 3 + c] * (1 - mix) + from[b * 3 + c] * mix); });
    }
  }
  const made = new THREE.BufferGeometry();
  for (let i = 0; i < out[0].length; i++) out[0][i] += out[1][i] * lift;
  ['position', 'normal', 'color'].forEach((name, k) => made.setAttribute(name, new THREE.Float32BufferAttribute(out[k], 3)));
  return made;
}
/** A band between two heights, for belts, bracelets and hems. */
export const band = (low, high) => (x, y) => Math.min(y - low, high - y);
