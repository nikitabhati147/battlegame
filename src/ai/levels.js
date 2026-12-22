import { BRAINS } from './brains.js';

const BEST = BRAINS.at(-1).weights;
// Every level uses the trained brain. Easier ones react later, hesitate, press the wrong button more often, and hit softer.
// delay is in ticks of 1/60 second. mistakes and pauses are shares of its choices.
export const LEVELS = [
  { name: 'Easy', weights: BEST, options: { delay: 36, mistakes: 0.5, pauses: 0.55, showOff: 0.08 }, power: 0.6 },
  { name: 'Medium', weights: BEST, options: { delay: 26, mistakes: 0.4, pauses: 0.35, showOff: 0.08 }, power: 0.75 },
  { name: 'Hard', weights: BEST, options: { delay: 18, mistakes: 0.25, pauses: 0.12, showOff: 0.08 }, power: 0.9 },
  { name: 'Maharathi', weights: BEST, options: { delay: 12, mistakes: 0.02, showOff: 0.08 }, power: 1 },
];
