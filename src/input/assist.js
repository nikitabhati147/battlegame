// Help for body control. A webcam is slower than a keyboard, so if you punch while the enemy is too far away,
// your fighter runs in first and throws the punch on arrival. One real punch is then never wasted.
import { MOVES } from '../engine/fight.js';

const PATIENCE = 75; // ticks

export function createAssist() {
  let wanted = null;
  let ticks = 0;
  const held = {};
  return (input, me, enemy) => {
    for (const attack of ['punch', 'kick']) {
      if (input[attack] && !held[attack]) { wanted = attack; ticks = 0; }
      held[attack] = input[attack];
    }
    const result = { ...input, punch: false, kick: false };
    if (!wanted) return result;
    if (++ticks > PATIENCE) { wanted = null; return result; }
    const gap = Math.abs(enemy.x - me.x);
    if (gap > MOVES[wanted].range * me.reach * 0.95) {
      const right = enemy.x > me.x;
      return { ...result, right, left: !right, block: false };
    }
    // Busy or stunned: keep the punch until it can really start.
    if (me.state === 'idle' || me.state === 'walk' || me.state === 'jump' || me.state === 'block' || (me.state === 'punch' && me.landed)) {
      result[wanted] = true;
      wanted = null;
    }
    return result;
  };
}
