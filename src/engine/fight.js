// The rules of a fight, and nothing else: no graphics, no timers, no randomness.
// The browser and the AI training both run this same file, so what the AI learns works in the real game.
// One call to step() is 1/60 of a second.
import { FIGHTERS } from './fighters.js';

export const TICKS_PER_SECOND = 60;
export const ROUND_TICKS = 60 * TICKS_PER_SECOND;
export const ARENA_HALF = 7;
export const MAX_ENERGY = 100;
export const MAX_GUARD = 100;

// startup: wind-up before it can hit. active: ticks when it can hit. recovery: ticks stuck afterwards.
export const MOVES = {
  punch: { startup: 3, active: 3, recovery: 7, range: 1.6, damage: 5, stun: 17, push: 0.07, guard: 14 },
  kick: { startup: 10, active: 4, recovery: 20, range: 2.05, damage: 9, stun: 22, push: 0.15, guard: 34 },
  special: { startup: 20, active: 8, recovery: 24, range: 3.1, damage: 20, stun: 34, push: 0.24, guard: 60 },
};
const WALK = 0.062;
const JUMP = 0.205;
const GRAVITY = 0.0115;
const BODY_GAP = 0.95;
const BUFFER = 8; // A press this many ticks early still counts, so controls feel forgiving.
const MAX_COMBO = 4;
const LUNGE = { punch: 0.06, kick: 0.05, special: 0.03 };
const BLOCK_COST = 0.6;
const STALE = [1, 1, 0.7, 0.45]; // The same attack again and again gets weaker, so mixing moves pays off.

export const NO_INPUT = Object.freeze({});

function createFighter(id, x, boosts = {}) {
  const base = FIGHTERS[id];
  const maxHealth = base.health + (boosts.health || 0);
  return {
    id, x, y: 0, vx: 0, vy: 0, facing: x < 0 ? 1 : -1,
    maxHealth, health: maxHealth, energy: 0, guard: MAX_GUARD,
    speed: base.speed, power: base.power * (boosts.power || 1), reach: base.reach, energyGain: boosts.energy || 1,
    state: 'idle', // idle, walk, jump, block, punch, kick, special, hurt, dizzy, down
    tick: 0, stun: 0, safe: 0, landed: false,
    last: null, repeats: 0, // The latest attack, and how many times in a row it was used before that.
    combo: 0, // Hits taken in a row without recovering.
    held: {}, buffer: { punch: 0, kick: 0, special: 0, jump: 0 },
  };
}

export function createFight(idA, idB, { boostsA, boostsB } = {}) {
  return { fighters: [createFighter(idA, -2.5, boostsA), createFighter(idB, 2.5, boostsB)], tick: 0, over: false, winner: null, events: [] };
}

export const isAttacking = (f) => f.state in MOVES;
export const isHelpless = (f) => f.state === 'hurt' || f.state === 'dizzy' || f.state === 'down';

/** Which part of an attack a fighter is in: startup, active, recovery, or null. */
export function attackPhase(f) {
  const move = MOVES[f.state];
  if (!move) return null;
  if (f.tick < move.startup) return 'startup';
  return f.tick < move.startup + move.active ? 'active' : 'recovery';
}

function setState(f, state) {
  if (f.state === state) return;
  f.state = state;
  f.tick = 0;
}

function control(f, input, events, index) {
  for (const key of ['punch', 'kick', 'special', 'jump']) {
    f.buffer[key] = input[key] && !f.held[key] ? BUFFER : Math.max(0, f.buffer[key] - 1);
    f.held[key] = !!input[key];
  }
  const grounded = f.y === 0;

  if (isHelpless(f)) {
    if (--f.stun > 0) return;
    if (f.state === 'down') f.safe = 30;
    f.combo = 0;
    setState(f, 'idle');
  }

  const move = MOVES[f.state];
  if (move) {
    // A punch that lands can flow straight into another attack. That is what makes combos possible.
    const canChain = f.state === 'punch' && f.landed && f.tick >= move.startup + 2;
    if (f.tick >= move.startup + move.active + move.recovery) setState(f, grounded ? 'idle' : 'jump');
    else if (!canChain || !(f.buffer.punch || f.buffer.kick || f.buffer.special)) return;
  }

  for (const attack of ['special', 'kick', 'punch']) {
    if (!f.buffer[attack] || (attack === 'special' && f.energy < MAX_ENERGY)) continue;
    f.buffer[attack] = 0;
    f.state = attack;
    f.tick = 0;
    f.landed = false;
    f.repeats = f.last === attack ? f.repeats + 1 : 0;
    f.last = attack;
    if (attack === 'special') f.energy = 0;
    if (grounded) f.vx = LUNGE[attack] * f.facing; // Every attack steps in a little.
    events.push({ type: 'swing', attack, by: index });
    return;
  }

  if (!grounded) return setState(f, 'jump');
  const direction = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  if (f.buffer.jump) {
    f.buffer.jump = 0;
    f.vy = JUMP;
    f.vx = direction * WALK * 1.35 * f.speed;
    setState(f, 'jump');
    events.push({ type: 'jump', by: index });
  } else if (input.block) {
    f.vx = 0;
    setState(f, 'block');
  } else {
    f.vx = direction * WALK * f.speed;
    setState(f, direction ? 'walk' : 'idle');
  }
}

function findHit(attacker, defender) {
  if (attackPhase(attacker) !== 'active' || attacker.landed || defender.safe > 0 || defender.state === 'down') return null;
  const gap = (defender.x - attacker.x) * attacker.facing;
  const move = MOVES[attacker.state];
  if (gap < -0.3 || gap > move.range * attacker.reach || Math.abs(attacker.y - defender.y) > 1.35) return null;
  return { move, name: attacker.state, blocked: defender.state === 'block' && defender.facing === -attacker.facing };
}

function breakGuard(f) {
  f.guard = MAX_GUARD;
  f.stun = 55;
  setState(f, 'dizzy');
}

function applyHit(hit, attacker, defender, by, events) {
  const { move } = hit;
  const fresh = STALE[Math.min(attacker.repeats, STALE.length - 1)];
  attacker.landed = true;
  const gain = (amount) => Math.min(MAX_ENERGY, amount);
  if (hit.blocked) {
    defender.health = Math.max(0, defender.health - move.damage * attacker.power * 0.12);
    defender.guard -= move.guard;
    defender.vx = attacker.facing * move.push * 0.7;
    if (hit.name !== 'special') attacker.energy = gain(attacker.energy + move.damage * 0.6 * attacker.energyGain);
    defender.energy = gain(defender.energy + move.damage * defender.energyGain);
    const broken = defender.guard <= 0;
    if (broken) breakGuard(defender);
    events.push({ type: broken ? 'guardBreak' : 'block', attack: hit.name, by });
    return;
  }
  defender.combo++;
  // Later hits in a combo do less, and the last one knocks down, so nobody can be juggled forever.
  const damage = move.damage * fresh * attacker.power * Math.max(0.55, 1 - (defender.combo - 1) * 0.15);
  defender.health = Math.max(0, defender.health - damage);
  if (hit.name !== 'special') attacker.energy = gain(attacker.energy + move.damage * 1.7 * fresh * attacker.energyGain);
  defender.energy = gain(defender.energy + damage * 0.8 * defender.energyGain);
  const down = hit.name === 'special' || defender.combo >= MAX_COMBO || defender.health === 0;
  defender.state = down ? 'down' : 'hurt';
  defender.tick = 0;
  defender.stun = down ? 60 : move.stun;
  defender.vx = attacker.facing * move.push * (down ? 0.5 : 1); // Someone knocked off their feet slides further by themselves.
  if (down) defender.vy = 0.1;
  events.push({ type: 'hit', attack: hit.name, by, damage, combo: defender.combo, down });
}

function move(f) {
  f.tick++;
  if (f.safe > 0) f.safe--;
  if (f.state !== 'block') f.guard = Math.min(MAX_GUARD, f.guard + 0.35);
  else if ((f.guard -= BLOCK_COST) <= 0) breakGuard(f); // Holding a block is tiring, so nobody can hide behind it.
  f.x += f.vx;
  if (f.y > 0 || f.vy > 0) {
    f.y += f.vy;
    f.vy -= GRAVITY;
    if (f.y <= 0) {
      f.y = 0;
      f.vy = 0;
      if (f.state === 'jump') f.vx = 0;
    }
  }
  if (isHelpless(f) || f.state === 'block' || isAttacking(f)) f.vx *= f.y > 0 ? 0.99 : 0.86;
  f.x = Math.max(-ARENA_HALF, Math.min(ARENA_HALF, f.x));
}

export function step(fight, inputA = NO_INPUT, inputB = NO_INPUT) {
  fight.events = [];
  if (fight.over) return fight;
  const [a, b] = fight.fighters;
  control(a, inputA, fight.events, 0);
  control(b, inputB, fight.events, 1);

  // Work out both hits before applying either, so two hits at the same moment trade fairly.
  const hitA = findHit(a, b);
  const hitB = findHit(b, a);
  if (hitA) applyHit(hitA, a, b, 0, fight.events);
  if (hitB) applyHit(hitB, b, a, 1, fight.events);

  move(a);
  move(b);

  // Keep the fighters apart. If one is against the edge, the other takes the whole push.
  const gap = b.x - a.x;
  if (Math.abs(gap) < BODY_GAP && Math.abs(a.y - b.y) < 1.2) {
    const [left, right] = gap >= 0 ? [a, b] : [b, a];
    const middle = Math.max(-ARENA_HALF + BODY_GAP / 2, Math.min(ARENA_HALF - BODY_GAP / 2, (a.x + b.x) / 2));
    left.x = middle - BODY_GAP / 2;
    right.x = middle + BODY_GAP / 2;
  }
  for (const [me, other] of [[a, b], [b, a]]) {
    if (me.y === 0 && !isAttacking(me) && !isHelpless(me) && other.x !== me.x) me.facing = other.x > me.x ? 1 : -1;
  }

  fight.tick++;
  if (a.health <= 0 || b.health <= 0 || fight.tick >= ROUND_TICKS) {
    fight.over = true;
    const healthA = a.health / a.maxHealth;
    const healthB = b.health / b.maxHealth;
    fight.winner = Math.abs(healthA - healthB) < 1e-9 ? null : healthA > healthB ? 0 : 1;
    fight.events.push({ type: 'over', winner: fight.winner });
  }
  return fight;
}

/** After the round ends, let bodies finish falling without taking any more input. */
export function settle(fight) {
  for (const f of fight.fighters) {
    if (!isHelpless(f) && f.y === 0) f.vx = 0;
    move(f);
  }
}
