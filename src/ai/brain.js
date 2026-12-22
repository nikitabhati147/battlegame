// The AI fighter's brain: a small neural network. It sees numbers about the fight and picks one action.
import { ARENA_HALF, ROUND_TICKS, MAX_ENERGY, MAX_GUARD, attackPhase, isHelpless } from '../engine/fight.js';

export const ACTIONS = ['wait', 'forward', 'back', 'jump', 'jumpForward', 'block', 'punch', 'kick', 'special'];
export const INPUTS = 27;
export const HIDDEN = 24;
export const WEIGHTS = (INPUTS + 1) * HIDDEN + (HIDDEN + 1) * ACTIONS.length;
export const DECISION_TICKS = 6; // It picks a new action ten times a second.
export const HUMAN_DELAY = 12; // It sees the fight 0.2 seconds late, about as fast as a person reacts.

/** What the fight looks like to one fighter. Everything is relative, so it plays the same on either side. */
export function observe(fight, me) {
  const a = fight.fighters[me];
  const b = fight.fighters[1 - me];
  const side = b.x >= a.x ? 1 : -1;
  const phaseA = attackPhase(a);
  const phaseB = attackPhase(b);
  const yes = (value) => (value ? 1 : 0);
  return [
    Math.abs(b.x - a.x) / 4, a.y, b.y, a.vy * 5, b.vy * 5, b.vx * -side * 10,
    a.health / a.maxHealth, b.health / b.maxHealth, a.energy / MAX_ENERGY, b.energy / MAX_ENERGY,
    a.guard / MAX_GUARD, b.guard / MAX_GUARD,
    (ARENA_HALF + a.x * side) / 7, (ARENA_HALF - b.x * side) / 7,
    yes(phaseA), yes(a.landed && phaseA), yes(isHelpless(a)),
    yes(b.state === 'punch'), yes(b.state === 'kick'), yes(b.state === 'special'),
    yes(phaseB === 'startup'), yes(phaseB === 'recovery'), yes(isHelpless(b)), yes(b.state === 'block'),
    yes(b.safe > 0 || b.state === 'down'), fight.tick / ROUND_TICKS, Math.min(a.repeats, 3) / 3,
  ];
}

/** Each layer multiplies, adds up, and squashes. The highest score at the end is the chosen action. */
export function think(weights, seen) {
  const hidden = new Array(HIDDEN);
  let w = 0;
  for (let h = 0; h < HIDDEN; h++) {
    let sum = weights[w++];
    for (let i = 0; i < INPUTS; i++) sum += weights[w++] * seen[i];
    hidden[h] = Math.tanh(sum);
  }
  const scores = new Array(ACTIONS.length);
  for (let o = 0; o < ACTIONS.length; o++) {
    let sum = weights[w++];
    for (let h = 0; h < HIDDEN; h++) sum += weights[w++] * hidden[h];
    scores[o] = sum;
  }
  return scores;
}

function buttonsFor(action, facingRight, firstTick) {
  const forward = facingRight ? 'right' : 'left';
  const back = facingRight ? 'left' : 'right';
  switch (action) {
    case 'forward': return { [forward]: true };
    case 'back': return { [back]: true };
    case 'jump': return { jump: firstTick };
    case 'jumpForward': return { jump: firstTick, [forward]: true };
    case 'block': return { block: true };
    case 'punch': case 'kick': case 'special': return { [action]: firstTick };
    default: return {};
  }
}
// Every possible answer is made once and reused, because training asks for it millions of times.
const BUTTONS = new Map(ACTIONS.map((action) => [action,
  [0, 1, 2, 3].map((i) => Object.freeze(buttonsFor(action, !!(i & 1), !!(i & 2))))]));
export const actionToInput = (action, facingRight, firstTick) => BUTTONS.get(action)[(facingRight ? 1 : 0) + (firstTick ? 2 : 0)];

/**
 * Turns "pick an action" into button presses. choose(seen, fight) returns an action name.
 * Easier levels do something random (mistakes) or nothing at all (pauses) some of the time.
 * showOff is the one habit it did not learn: training found specials not worth the risk, but they are fun to face.
 */
export function createController(choose, me, { delay = HUMAN_DELAY, mistakes = 0, pauses = 0, showOff = 0, random = Math.random } = {}) {
  const memory = [];
  let action = 'wait';
  let tick = 0;
  return (fight) => {
    const firstTick = tick % DECISION_TICKS === 0;
    // Only look at the moments a later decision will use. This makes training several times faster.
    if (tick === 0 || (tick + delay) % DECISION_TICKS === 0) memory.push({ tick, seen: observe(fight, me) });
    if (firstTick) {
      while (memory.length > 1 && memory[1].tick <= tick - delay) memory.shift();
      const { energy } = fight.fighters[me];
      if (showOff && energy >= MAX_ENERGY && Math.abs(fight.fighters[0].x - fight.fighters[1].x) < 2.8 && random() < showOff) action = 'special';
      else if (pauses && random() < pauses) action = 'wait';
      else action = random() < mistakes ? ACTIONS[Math.floor(random() * ACTIONS.length)] : choose(memory[0].seen, random);
    }
    tick++;
    const mine = fight.fighters[me];
    return actionToInput(action, fight.fighters[1 - me].x >= mine.x, firstTick);
  };
}

export function chooseWith(weights) {
  return (seen) => {
    const scores = think(weights, seen);
    let best = 0;
    for (let i = 1; i < scores.length; i++) if (scores[i] > scores[best]) best = i;
    return ACTIONS[best];
  };
}
