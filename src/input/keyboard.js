const KEYS_ONE = { KeyA: 'left', KeyD: 'right', KeyW: 'jump', KeyS: 'block', KeyF: 'punch', KeyG: 'kick', KeyH: 'special' };
const KEYS_ONE_EXTRA = { KeyJ: 'punch', KeyK: 'kick', KeyL: 'special', ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'jump', ArrowDown: 'block' };
const KEYS_TWO = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'jump', ArrowDown: 'block', KeyI: 'punch', KeyO: 'kick', KeyP: 'special' };

const down = new Set();
const isTyping = (e) => e.target.closest?.('input, select, textarea');
addEventListener('keydown', (e) => {
  if (isTyping(e) || e.ctrlKey || e.metaKey || e.altKey) return;
  down.add(e.code);
});
addEventListener('keyup', (e) => down.delete(e.code));
addEventListener('blur', () => down.clear()); // Otherwise a key can get stuck when the window loses focus.

const touch = new Set();
/** Buttons for phones and tablets. */
export function connectTouchButtons(container) {
  for (const button of container.querySelectorAll('[data-key]')) {
    const name = button.dataset.key;
    button.addEventListener('pointerdown', (e) => { e.preventDefault(); button.setPointerCapture(e.pointerId); touch.add(name); });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) button.addEventListener(type, () => touch.delete(name));
    button.addEventListener('contextmenu', (e) => e.preventDefault());
  }
}

const read = (...maps) => {
  const input = {};
  for (const map of maps) for (const code in map) if (down.has(code)) input[map[code]] = true;
  return input;
};
export function readPlayer(player, twoPlayers) {
  if (player === 1) return read(KEYS_TWO);
  const input = twoPlayers ? read(KEYS_ONE) : read(KEYS_ONE, KEYS_ONE_EXTRA);
  touch.forEach((name) => { input[name] = true; });
  return input;
}
/** Left and right follow the screen, so they swap when the camera is on the far side. */
export const mirror = (input, flipped) => (flipped ? { ...input, left: input.right, right: input.left } : input);
