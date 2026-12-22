// Plays practice matches on its own CPU core and reports the scores.
import { parentPort } from 'node:worker_threads';
import { score } from './score.js';

parentPort.on('message', ({ id, brains, opponents, seed }) => {
  parentPort.postMessage({ id, scores: brains.map((weights) => score(weights, opponents, seed)) });
});
