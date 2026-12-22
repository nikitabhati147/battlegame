// Simple hand-written opponents. The AI practises against some of them and is measured against all of them.
const pick = (random, options) => options[Math.floor(random() * options.length)];
const DISTANCE = 0, ENERGY = 8, ENEMY_PUNCH = 17, ENEMY_KICK = 18, ENEMY_SPECIAL = 19, ENEMY_RECOVERY = 21;
const distance = (seen) => seen[DISTANCE] * 4;
const enemyAttacks = (seen) => seen[ENEMY_PUNCH] || seen[ENEMY_KICK] || seen[ENEMY_SPECIAL];

export const BOTS = {
  /** Presses anything. */
  random: (seen, random) => pick(random, ['wait', 'forward', 'back', 'jump', 'block', 'punch', 'kick', 'special']),
  /** Runs in and keeps hitting. */
  rusher: (seen, random) => {
    if (distance(seen) > 1.6) return random() < 0.15 ? 'jumpForward' : 'forward';
    if (seen[ENERGY] >= 1) return 'special';
    return pick(random, ['punch', 'punch', 'punch', 'kick']);
  },
  /** Waits behind a block and hits back. */
  blocker: (seen, random) => {
    if (enemyAttacks(seen) && !seen[ENEMY_RECOVERY]) return 'block';
    if (distance(seen) > 2) return random() < 0.6 ? 'forward' : 'block';
    if (seen[ENERGY] >= 1) return 'special';
    return pick(random, ['block', 'block', 'kick', 'punch']);
  },
  /** Stays at kick distance. Never used in training, so it shows whether the AI learned or just memorised. */
  kicker: (seen, random) => {
    const gap = distance(seen);
    if (seen[ENERGY] >= 1 && gap < 2.9) return 'special';
    if (gap > 2.05) return 'forward';
    if (gap < 1.3) return random() < 0.5 ? 'back' : 'punch';
    return random() < 0.7 ? 'kick' : 'block';
  },
};
// These two teach the AI to go and start the fight itself.
const LAZY = {
  still: () => 'wait',
  retreater: (seen, random) => (distance(seen) < 3 ? pick(random, ['back', 'back', 'jump', 'punch']) : 'wait'),
};
export const TRAINING_BOTS = ['random', 'rusher', 'blocker', 'still', 'retreater'];
export const ALL_BOTS = { ...BOTS, ...LAZY };
