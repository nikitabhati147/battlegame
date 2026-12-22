// Flat anime drawings on top of the 3D picture: speed lines, and the close-up of the eyes before a special move.
import { LOOKS, drawFace } from './looks.js';

export const CUT_IN = 0.75; // seconds
const css = (n) => `#${n.toString(16).padStart(6, '0')}`;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const portraits = new Map();

/** The eyes, drawn three times bigger than on the model. */
function portrait(id, mirror) {
  const key = `${id}${mirror}`;
  if (portraits.has(key)) return portraits.get(key);
  const look = LOOKS[id];
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 768;
  const ink = canvas.getContext('2d');
  ink.scale(3, 3);
  drawFace(ink, look, 'shout', { mirror });
  if (id !== 'varga') { // Locks of hair falling over the forehead.
    ink.fillStyle = css(look.hair);
    ink.strokeStyle = '#08040c';
    ink.lineWidth = 2;
    for (let i = 0; i < 7; i++) {
      const x = 14 + i * 38;
      const reach = [104, 56, 34, 24, 36, 58, 108][i];
      ink.beginPath();
      ink.moveTo(x - 27, -40);
      ink.quadraticCurveTo(x - 10, reach * 0.6, x + (3 - i) * 4, reach);
      ink.quadraticCurveTo(x + 14, reach * 0.5, x + 27, -40);
      ink.fill();
      ink.stroke();
    }
  }
  ink.globalCompositeOperation = 'destination-over';
  const skin = ink.createLinearGradient(0, 0, 0, 120);
  skin.addColorStop(0, '#140a16'); // The hair throws a hard shadow over the brow.
  skin.addColorStop(0.27, '#140a16');
  skin.addColorStop(0.28, mirror ? '#24387c' : css(look.skin));
  skin.addColorStop(1, mirror ? '#3a55ac' : css(look.skin));
  ink.fillStyle = skin;
  ink.fillRect(0, 0, 256, 256);
  portraits.set(key, canvas);
  return canvas;
}

export function createOverlay(canvas) {
  const ink = canvas.getContext('2d');
  let lines = null;
  let cut = null;
  let dirty = false;

  function speedLines(width, height, strength, color) {
    // Redrawn 14 times a second, like the held drawings in hand-made animation.
    ink.fillStyle = color;
    const far = Math.hypot(width, height) / 2;
    for (let i = 0; i < 70; i++) {
      const angle = Math.random() * Math.PI * 2;
      const thick = 0.004 + Math.random() * 0.016;
      const inner = far * (1 - strength * (0.25 + Math.random() * 0.35));
      ink.beginPath();
      ink.moveTo(width / 2 + Math.cos(angle) * inner, height / 2 + Math.sin(angle) * inner);
      ink.lineTo(width / 2 + Math.cos(angle - thick) * far * 1.1, height / 2 + Math.sin(angle - thick) * far * 1.1);
      ink.lineTo(width / 2 + Math.cos(angle + thick) * far * 1.1, height / 2 + Math.sin(angle + thick) * far * 1.1);
      ink.fill();
    }
  }

  function drawCut(width, height) {
    const look = LOOKS[cut.id];
    const glow = cut.mirror ? '#9fe0ff' : css(look.glow);
    const gone = 1 - cut.life / CUT_IN;
    const open = Math.min(1, gone / 0.14, (1 - gone) / 0.12); // Snaps open, holds, snaps shut.
    const right = cut.side === 1;
    const tall = Math.min(height * 0.34, width * 0.36) * open;
    const middle = height * 0.42;
    const lean = width * 0.035;
    ink.fillStyle = '#05030acc';
    ink.fillRect(0, 0, width, height);
    ink.save();
    const strap = new Path2D();
    strap.moveTo(-9, middle - tall / 2 + lean);
    strap.lineTo(width + 9, middle - tall / 2 - lean);
    strap.lineTo(width + 9, middle + tall / 2 - lean);
    strap.lineTo(-9, middle + tall / 2 + lean);
    strap.closePath();
    ink.fillStyle = '#0a0612';
    ink.fill(strap);
    ink.save();
    ink.clip(strap);
    ink.fillStyle = glow;
    for (let i = 0; i < 26; i++) {
      ink.globalAlpha = 0.15 + Math.random() * 0.5;
      ink.fillRect(Math.random() * width * 1.2 - width * 0.2, middle + (Math.random() - 0.5) * tall * 1.3, width * (0.15 + Math.random() * 0.4), 1 + Math.random() * height * 0.007);
    }
    ink.globalAlpha = 1;
    // Only the strip around the eyes is shown, sliding in from the fighter's own side.
    const wide = Math.min(width * 0.56, height * 0.95);
    const strip = wide * 0.52;
    const slide = (1 - Math.min(1, gone / 0.2)) ** 2 * width * 0.5 - gone * width * 0.02;
    const x = right ? width - wide * 0.98 + slide : -wide * 0.02 - slide;
    ink.beginPath();
    ink.moveTo(x + (right ? wide * 0.1 : 0), middle - strip);
    ink.lineTo(x + wide * (right ? 1.1 : 1), middle - strip);
    ink.lineTo(x + wide * (right ? 1.1 : 0.88), middle + strip);
    ink.lineTo(x + (right ? wide * -0.02 : 0), middle + strip);
    ink.clip();
    ink.drawImage(portrait(cut.id, cut.mirror), 96, 66, 576, 300, x, middle - strip / 2, wide, strip);
    ink.restore();
    ink.lineWidth = Math.max(3, height * 0.008);
    ink.strokeStyle = glow;
    ink.stroke(strap);
    ink.restore();
    if (open === 1) {
      const room = width - wide * 0.98;
      ink.textAlign = 'center';
      ink.textBaseline = 'middle';
      let size = height * 0.12;
      ink.font = `${size}px "Yatra One", serif`;
      size *= Math.min(1, (room * 0.86) / ink.measureText(look.move).width);
      ink.font = `${size}px "Yatra One", serif`;
      const at = right ? room * 0.48 : width - room * 0.48;
      ink.lineJoin = 'round';
      ink.lineWidth = size * 0.16;
      ink.strokeStyle = '#05030a';
      ink.strokeText(look.move, at, middle);
      ink.fillStyle = '#fffaf0';
      ink.fillText(look.move, at, middle);
    }
  }

  let held = 0;
  return {
    lines(strength, seconds, color = '#ffffff') { if (!calm.matches) lines = { strength, life: seconds, full: seconds, color }; },
    cutIn(id, side, mirror = false) { cut = { id, side, mirror, life: CUT_IN }; held = 0; },
    clear() { lines = cut = null; },
    update(seconds) {
      if (cut && (cut.life -= seconds) <= 0) cut = null;
      if (lines && (lines.life -= seconds) <= 0) lines = null;
      if (!cut && !lines) {
        if (dirty) ink.clearRect(0, 0, canvas.width, canvas.height);
        dirty = false;
        return;
      }
      if ((held -= seconds) > 0) return;
      held = cut ? 1 / 24 : 1 / 14;
      const scale = Math.min(1, 1280 / innerWidth);
      const [width, height] = [Math.round(innerWidth * scale), Math.round(innerHeight * scale)];
      if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
      ink.clearRect(0, 0, width, height);
      if (lines) speedLines(width, height, lines.strength * (lines.life / lines.full), lines.color);
      if (cut) drawCut(width, height);
      dirty = true;
    },
  };
}
