// The anime look: rounded shapes, three flat steps of light, and dark ink outlines.
import * as THREE from 'three';

const cache = new Map();
const cached = (key, make) => { if (!cache.has(key)) cache.set(key, make()); return cache.get(key); };

/** Between a ball and a box. softness 1 is a ball, smaller is boxier. */
function puff(softness, geometry) {
  const at = geometry.attributes.position;
  for (let i = 0; i < at.count; i++) {
    const bend = (n) => Math.sign(n) * Math.abs(n) ** softness * 0.5;
    at.setXYZ(i, bend(at.getX(i)), bend(at.getY(i)), bend(at.getZ(i)));
  }
  geometry.computeVertexNormals();
  return geometry;
}
export const shapes = {
  soft: () => cached('soft', () => puff(0.5, new THREE.SphereGeometry(1, 16, 12))),
  ball: () => cached('ball', () => new THREE.SphereGeometry(0.5, 14, 10)),
  spike: () => cached('spike', () => new THREE.ConeGeometry(0.5, 1, 7)),
  tube: () => cached('tube', () => new THREE.CylinderGeometry(0.5, 0.5, 1, 12)),
  ring: () => cached('ring', () => new THREE.TorusGeometry(0.46, 0.05, 6, 28)),
  /** A limb that gets thinner towards the end. */
  limb: (ratio) => cached(`limb${ratio}`, () => new THREE.CylinderGeometry(0.5, 0.5 * ratio, 1, 12, 1)),
};
const steps = new THREE.DataTexture(new Uint8Array([70, 150, 255]), 3, 1, THREE.RedFormat);
steps.minFilter = steps.magFilter = THREE.NearestFilter;
steps.needsUpdate = true;
export const toon = (options) => new THREE.MeshToonMaterial({ gradientMap: steps, ...options });
/** Toon shading for people: a hard bright edge where the light wraps round, as in painted film cels. */
export function figure(options, edge = 0.3) {
  const material = toon(options);
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      float rim = 1.0 - abs(dot(normal, normalize(vViewPosition)));
      outgoingLight += (diffuseColor.rgb * 0.7 + 0.3) * step(0.66, rim) * step(-0.15, normal.y) * ${edge.toFixed(2)};
      #include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => `figure${edge}`;
  return material;
}

/** Draws the inside of a slightly bigger copy, which looks like an ink line round the shape. */
export function inkMaterial(color = 0x0d0612, width = 0.0075) {
  const material = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      mvPosition.xyz += normalize(normalMatrix * normal) * ${width.toFixed(4)} * clamp(-mvPosition.z * 0.2, 0.5, 2.0);
      gl_Position = projectionMatrix * mvPosition;`);
  };
  material.customProgramCacheKey = () => `ink${width}`;
  return material;
}

/** Joins many small shapes into one, so the graphics card has far less to do. */
export function merge(parts) {
  const pieces = parts.map(({ geometry, matrix }) => {
    const copy = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    return copy.applyMatrix4(matrix);
  });
  const total = pieces.reduce((sum, g) => sum + g.attributes.position.count, 0);
  const result = new THREE.BufferGeometry();
  for (const name of ['position', 'normal']) {
    const data = new Float32Array(total * 3);
    let offset = 0;
    for (const piece of pieces) { data.set(piece.attributes[name].array, offset); offset += piece.attributes[name].array.length; }
    result.setAttribute(name, new THREE.BufferAttribute(data, 3));
  }
  pieces.forEach((g) => g.dispose());
  return result;
}
