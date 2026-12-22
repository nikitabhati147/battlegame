// The anatomy. Three builds, sculpted once and shared: hero, giant and heroine.
// Proportions follow heroic figure drawing: about eight heads tall, wide shoulders, long legs.
import { egg, bar, both, carve, sculpt } from './sculpt.js';

// Where the joints are, in metres. y is measured from the joint above.
export const BUILDS = {
  hero: { hip: 1.05, hipOut: 0.098, thigh: 0.5, shin: 0.5, shoulder: [0.232, 0.475], upper: 0.3, fore: 0.27, neck: 0.6, bulk: 1 },
  giant: { hip: 1.07, hipOut: 0.122, thigh: 0.5, shin: 0.52, shoulder: [0.3, 0.5], upper: 0.325, fore: 0.29, neck: 0.63, bulk: 1.3 },
  heroine: { hip: 1.07, hipOut: 0.09, thigh: 0.52, shin: 0.5, shoulder: [0.172, 0.455], upper: 0.28, fore: 0.255, neck: 0.575, bulk: 0.74 },
};

function manTorso(b) {
  const w = b.shoulder[0] / 0.232, k = b.bulk, y = b.shoulder[1] - 0.475;
  return [
    egg([0, 0.02, 0], [0.128 * w, 0.1, 0.092 * w], 0.05),
    egg([0, 0.15, 0], [0.118 * w, 0.15, 0.085 * w], 0.06),
    egg([0, 0.36 + y, -0.012], [0.172 * w, 0.165, 0.11 * w], 0.05), // Ribs.
    ...both((s) => egg([s * 0.145 * w, 0.32 + y, -0.045], [0.062 * k, 0.15, 0.07 * k], 0.045, s * -0.28)), // Lats make the V shape.
    ...both((s) => egg([s * 0.083 * w, 0.405 + y, 0.078 * w], [0.096 * w, 0.07, 0.046 * k], 0.012, s * 0.18)), // Pectorals.
    ...both((s) => bar([s * 0.035, 0.575 + y, -0.02], [s * 0.2 * w, 0.5 + y, -0.015], 0.05 * k, 0.045 * k, 0.05)), // Trapezius.
    ...both((s) => egg([s * 0.075 * w, 0.39 + y, -0.095 * w], [0.08 * w, 0.1, 0.035 * k], 0.02, s * 0.35)),
    ...[0.265, 0.192, 0.118].flatMap((up, i) => both((s) => egg([s * 0.037 * w, up + y * 0.6, 0.074 * w + (i === 0 ? 0.004 : 0)], [0.036 * w, 0.034, 0.026], 0.007))), // Abdominals.
    ...both((s) => egg([s * 0.036 * w, 0.03, 0.066 * w], [0.036 * w, 0.055, 0.03], 0.012)),
    ...[0, 1, 2].flatMap((i) => both((s) => egg([s * (0.112 - i * 0.004) * w, 0.285 - i * 0.05 + y * 0.6, 0.052 * w], [0.026, 0.017, 0.036], 0.008, s * 0.7))), // Side muscles over the ribs.
    ...both((s) => egg([s * 0.108 * w, 0.1, 0.02], [0.034, 0.085, 0.065], 0.02, s * 0.12)),
    carve(bar([0, 0.13, 0.115 * w], [0, 0.46 + y, 0.14 * w], 0.006, 0.01, 0.02)),
    bar([0, 0.5 + y, -0.02], [0, b.neck + 0.06, 0.006], 0.062 * sqrtBulk(k), 0.056 * sqrtBulk(k), 0.045),
    ...both((s) => bar([s * 0.052, b.neck + 0.05, -0.015], [s * 0.014, 0.505 + y, 0.062], 0.015, 0.012, 0.012)), // Neck cords.
    ...both((s) => bar([s * 0.02, 0.505 + y, 0.072 * w], [s * 0.17 * w, 0.53 + y, 0.035], 0.012, 0.012, 0.015)), // Collarbones.
  ];
}
const sqrtBulk = (k) => Math.sqrt(k);

function womanTorso(b) {
  return [
    egg([0, 0.0, 0], [0.128, 0.1, 0.092], 0.05),
    egg([0, 0.15, 0], [0.09, 0.14, 0.07], 0.07),
    egg([0, 0.35, -0.008], [0.122, 0.14, 0.088], 0.05),
    egg([0, 0.375, 0.055], [0.112, 0.062, 0.052], 0.05), // A fitted breastplate, one smooth shape.
    ...both((s) => bar([s * 0.03, 0.55, -0.018], [s * 0.145, 0.475, -0.012], 0.032, 0.032, 0.045)),
    ...both((s) => egg([s * 0.05, 0.36, -0.07], [0.055, 0.09, 0.026], 0.025, s * 0.3)),
    ...both((s) => egg([s * 0.026, 0.19, 0.06], [0.022, 0.07, 0.016], 0.016)),
    bar([0, 0.47, -0.016], [0, b.neck + 0.06, 0.006], 0.04, 0.037, 0.04),
    ...both((s) => bar([s * 0.034, b.neck + 0.05, -0.01], [s * 0.01, 0.485, 0.045], 0.009, 0.007, 0.012)),
    ...both((s) => bar([s * 0.014, 0.487, 0.052], [s * 0.125, 0.5, 0.022], 0.008, 0.008, 0.012)),
  ];
}

// Limbs are made for the left side (+X is outwards) and hang down from the joint.
function upperArm(b) {
  const k = b.bulk, L = b.upper;
  return [
    egg([0.012 * k, -0.02, 0], [0.066 * k, 0.082, 0.07 * k], 0.02, 0.15), // Shoulder cap.
    egg([-0.004, -0.02, 0.034 * k], [0.044 * k, 0.07, 0.04 * k], 0.012),
    egg([-0.004, -0.02, -0.034 * k], [0.044 * k, 0.07, 0.04 * k], 0.012),
    bar([0, -0.05, 0], [0, -L, 0], 0.042 * k, 0.034 * k, 0.03),
    egg([-0.004, -L * 0.55, 0.024 * k], [0.037 * k, L * 0.3, 0.034 * k], 0.012), // Biceps.
    egg([0.008, -L * 0.5, -0.026 * k], [0.036 * k, L * 0.33, 0.034 * k], 0.012), // Triceps.
  ];
}
function foreArm(b) {
  const k = b.bulk, L = b.fore;
  return [
    egg([0, 0, 0], [0.036 * k, 0.04, 0.036 * k], 0.03),
    bar([0, 0, 0], [0, -L, 0], 0.034 * k, 0.023 * k, 0.03),
    egg([0.014 * k, -L * 0.28, 0.006], [0.031 * k, L * 0.34, 0.035 * k], 0.014),
    egg([-0.013 * k, -L * 0.3, 0.004], [0.027 * k, L * 0.34, 0.032 * k], 0.014),
  ];
}
function fist(b) {
  const k = 0.55 + b.bulk * 0.45;
  return [
    egg([0, -0.045 * k, 0], [0.03 * k, 0.045 * k, 0.041 * k], 0.02),
    ...[-1.5, -0.5, 0.5, 1.5].map((i) => egg([0.012 * k, -0.082 * k, i * 0.0185 * k], [0.026 * k, 0.018 * k, 0.0105 * k], 0.005)),
    ...[-1.5, -0.5, 0.5, 1.5].map((i) => egg([-0.022 * k, -0.062 * k, i * 0.0175 * k], [0.016 * k, 0.022 * k, 0.01 * k], 0.005)),
    bar([-0.006, -0.03 * k, 0.04 * k], [-0.032 * k, -0.062 * k, 0.026 * k], 0.0135 * k, 0.0125 * k, 0.008),
  ];
}
function thigh(b, woman) {
  const k = woman ? 0.96 : 0.72 + b.bulk * 0.3, L = b.thigh;
  return [
    egg([0.01, -0.02, -0.01], [0.09 * k, 0.1, 0.092 * k], 0.04),
    bar([0, -0.03, 0], [0, -L, 0.004], 0.082 * k, 0.045 * k, 0.03),
    egg([0.03 * k, -L * 0.46, 0.034 * k], [0.05 * k, L * 0.36, 0.048 * k], woman ? 0.04 : 0.014), // Front of the thigh.
    egg([-0.03 * k, -L * 0.6, 0.032 * k], [0.04 * k, L * 0.27, 0.042 * k], woman ? 0.04 : 0.014),
    egg([0, -L * 0.45, -0.04 * k], [0.056 * k, L * 0.36, 0.042 * k], 0.03),
    egg([0, -L, 0.026 * k], [0.032 * k, 0.04, 0.026 * k], 0.02),
  ];
}
function shin(b, woman) {
  const k = woman ? 0.86 : 0.74 + b.bulk * 0.28, L = b.shin;
  return [
    egg([0, 0, 0.004], [0.046 * k, 0.05, 0.046 * k], 0.03),
    bar([0, 0, 0], [0, -L + 0.06, -0.004], 0.044 * k, 0.027 * k, 0.03),
    egg([0.018 * k, -L * 0.27, -0.032 * k], [0.036 * k, L * 0.24, 0.04 * k], 0.014), // Calves.
    egg([-0.018 * k, -L * 0.3, -0.03 * k], [0.034 * k, L * 0.25, 0.038 * k], 0.014),
    bar([0, -0.05, 0.03 * k], [0, -L * 0.82, 0.014 * k], 0.021 * k, 0.014 * k, 0.02),
  ];
}
export const ANKLE = 0.06; // Height of the ankle above the ground.
function foot(b, woman) {
  const k = woman ? 0.88 : 0.8 + b.bulk * 0.22;
  return [
    egg([0, 0.0, 0], [0.03 * k, 0.045, 0.036 * k], 0.02),
    egg([0, -0.03, -0.03 * k], [0.031 * k, 0.03, 0.036 * k], 0.025),
    bar([0, -0.012, 0.01], [0.006, -0.04, 0.125 * k], 0.031 * k, 0.02, 0.03),
    ...[0, 1, 2, 3, 4].map((i) => egg([(-0.026 + i * 0.015) * k, -0.046, (0.157 - i * 0.008) * k], [(i ? 0.0085 : 0.013) * k, 0.012, 0.024 * k], 0.005)),
  ];
}
function head(kind) {
  const woman = kind === 'heroine', wide = kind === 'giant' ? 1.1 : 1;
  const jaw = woman ? 0.8 : wide;
  return [
    egg([0, 0.175, -0.014], [0.082 * (woman ? 0.96 : 1), 0.096, 0.1], 0.03),
    egg([0, 0.115, 0.022], [0.07 * jaw, 0.082, 0.07], 0.035),
    ...both((s) => bar([s * 0.058 * jaw, 0.085, 0.0], [s * 0.016 * jaw, 0.022, 0.072], 0.02, 0.017, 0.028)), // Jaw line.
    egg([0, 0.02, 0.078], [0.019 * jaw, 0.016, 0.015], 0.024), // Chin.
    bar([0, 0.132, 0.092], [0, 0.092, woman ? 0.108 : 0.116], 0.006, woman ? 0.0085 : 0.0115, 0.02), // Nose.
    egg([0, 0.056, 0.089], [woman ? 0.019 : 0.021, 0.009, 0.009], 0.014),
    ...(woman ? [] : [egg([0, 0.158, 0.084], [0.056 * wide, 0.011, 0.012], 0.024)]), // Brow.
    ...both((s) => egg([s * 0.08, 0.122, -0.012], [0.011, 0.03, 0.019], 0.008)), // Ears.
  ];
}

const made = new Map();
/** The sculpted parts of a build. Each is made the first time it is needed, then reused. */
export function bodyOf(kind) {
  if (!made.has(kind)) {
    const b = BUILDS[kind];
    const woman = kind === 'heroine';
    made.set(kind, {
      ...b,
      torsoMesh: sculpt(woman ? womanTorso(b) : manTorso(b), 0.0132),
      upperMesh: sculpt(upperArm(b), 0.0112),
      foreMesh: sculpt(foreArm(b), 0.0112),
      fistMesh: sculpt(fist(b), 0.0072, { crease: 0.009 }),
      thighMesh: sculpt(thigh(b, woman), 0.0165),
      shinMesh: sculpt(shin(b, woman), 0.014),
      footMesh: sculpt(foot(b, woman), 0.0088, { crease: 0.01 }),
      headMesh: sculpt(head(kind), 0.0074, { crease: 0.012, shadow: 0.72 }),
    });
  }
  return made.get(kind);
}
