// How everyone looks: colours, hair and face. Costumes are in fighterModel.js.
export const LOOKS = {
  arjuna: { build: 'hero', skin: 0xc48a5e, top: 0x2b5fae, legs: 0xf3e6cc, trim: 0xf2bd3c, hair: 0x1b1a2e, glow: 0x62c4ff, move: 'Gandiva Storm', tilak: '#d42a2a' },
  bhima: { build: 'giant', skin: 0xbd7d52, top: 0x8a2632, legs: 0xc98f33, trim: 0xe6bd72, hair: 0x20120f, glow: 0xff6a4a, wide: 1.3, move: 'Mountain Breaker', tilak: '#d42a2a', moustache: true },
  chitra: { build: 'heroine', skin: 0xd39a6c, top: 0x12806f, legs: 0x8f2244, trim: 0xecd9a2, hair: 0x16101f, glow: 0x4fffd0, woman: true, move: 'Manipura Tempest', bindi: '#d42a2a' },
  draupadi: { build: 'heroine', skin: 0xb0714e, top: 0xb3162b, legs: 0x7a0f26, trim: 0xffc04a, hair: 0x140b12, glow: 0xff4a2a, woman: true, move: 'Fireborn Fury', bindi: '#ffcf4a' },
  ulupi: { build: 'heroine', skin: 0x86bfae, top: 0x16405c, legs: 0x0f2c45, trim: 0xa9e8d2, hair: 0x0f2a3c, glow: 0x3dffc0, woman: true, slit: true, move: 'Serpent Coil', bindi: '#3dffc0' },
  hidimbi: { build: 'heroine', skin: 0xa294cc, top: 0x4a2036, legs: 0x2c1830, trim: 0xe8dcc2, hair: 0x2a0f24, glow: 0xff5fa8, woman: true, fangs: true, slit: true, move: 'Moonless Dance', bindi: '#ff5fa8' },
  amba: { build: 'heroine', skin: 0xd8cdd6, top: 0x6d6a78, legs: 0x4b4856, trim: 0xb8b2c4, hair: 0xd9d4e2, glow: 0xb8f0ff, woman: true, hollow: true, move: 'Vow of Ash', bindi: '#5a0f1f' },
  hidimba: { build: 'giant', skin: 0x7384ad, top: 0x2f3550, legs: 0x5f3a22, trim: 0xe5dcc3, hair: 0x4a130f, glow: 0xa6ff5a, wide: 1.16, fangs: true, slit: true, move: 'Night Hunger' },
  varga: { build: 'giant', skin: 0x4d9468, top: 0x234a3c, legs: 0x4a3220, trim: 0xcfae5c, hair: 0x1d4535, glow: 0x3fe6cf, wide: 1.18, slit: true, move: 'River\'s Grip' },
  karna: { build: 'hero', skin: 0xcc8a50, top: 0xe8961f, legs: 0xa82c17, trim: 0xffd766, hair: 0x2a1512, glow: 0xffa01f, wide: 1.05, move: 'Sunfall', tilak: '#fff4d0' },
  duryodhana: { build: 'giant', skin: 0xbe8258, top: 0x40206e, legs: 0x211233, trim: 0xd9a532, hair: 0x120a18, glow: 0xc95aff, wide: 1.16, move: 'Crown of Iron', tilak: '#d42a2a', moustache: true },
};

const css = (n) => `#${n.toString(16).padStart(6, '0')}`;
export const EYE_LINE = 74;

/** Draws a face on a 256 x 256 canvas, in the long-eyed style of classic anime epics. mood: calm, shout, hurt or blink. */
export function drawFace(ink, look, mood = 'calm', { mirror = false } = {}) {
  const glow = mirror ? '#bfeaff' : css(look.glow);
  const dark = '#150a12';
  ink.clearRect(0, 0, 256, 256);
  ink.lineCap = ink.lineJoin = 'round';
  const line = (width, color, draw) => { ink.lineWidth = width; ink.strokeStyle = color; ink.beginPath(); draw(); ink.stroke(); };
  const fill = (color, draw) => { ink.fillStyle = color; ink.beginPath(); draw(); ink.fill(); };
  const y = EYE_LINE;
  const woman = look.woman;
  for (const side of [-1, 1]) {
    const x = 128 + side * 45;
    const at = (dx) => x + side * dx; // dx grows towards the ear.
    // The hollow of the eye, under the brow.
    fill(look.hollow ? '#3b2b4466' : '#2a0c1833', () => { ink.moveTo(at(-27), y - 4); ink.quadraticCurveTo(at(0), y - 32, at(32), y - 14); ink.quadraticCurveTo(at(6), y - 8, at(-27), y + 4); });
    if (mood === 'hurt') {
      line(6, dark, () => { ink.moveTo(at(26), y - 10); ink.lineTo(at(-18), y + 3); ink.lineTo(at(24), y + 11); });
    } else if (mood === 'blink') {
      line(6, dark, () => { ink.moveTo(at(-25), y + 4); ink.quadraticCurveTo(x, y + 13, at(30), y - 3); });
    } else {
      const tall = woman ? 17 : 12;
      const upper = () => { ink.moveTo(at(-27), y + 6); ink.quadraticCurveTo(at(-10), y - tall - 3, at(8), y - tall + 1); ink.quadraticCurveTo(at(22), y - tall + 5, at(31), y - 7); };
      ink.save();
      ink.beginPath();
      upper();
      ink.quadraticCurveTo(at(22), y + tall - 1, at(4), y + tall - 2);
      ink.quadraticCurveTo(at(-14), y + tall - 2, at(-27), y + 6);
      ink.fillStyle = look.slit || mirror ? '#1c1024' : '#fdf6ee';
      ink.fill();
      ink.clip();
      const iris = ink.createLinearGradient(0, y - tall, 0, y + tall);
      iris.addColorStop(0, '#10060f');
      iris.addColorStop(0.45, glow);
      iris.addColorStop(1, '#fff6e0');
      const wide = look.hollow ? 7 : woman ? 12.5 : 10.5;
      fill(iris, () => ink.ellipse(at(3), y - 1, wide, look.hollow ? 7 : tall + 1, 0, 0, 7));
      if (!look.hollow) {
        fill('#10060f', () => ink.ellipse(at(3), y - 1, look.slit ? 2.4 : 5, look.slit ? 13 : 7, 0, 0, 7));
        fill('#ffffff', () => ink.ellipse(at(3) - 5, y - 7, 3.6, 4.4, 0, 0, 7));
        fill('#ffffffaa', () => ink.ellipse(at(3) + 5, y + 6, 2, 2.4, 0, 0, 7));
      }
      fill('#2a0c1877', () => ink.rect(x - 40, y - 30, 80, 30 - tall + 5)); // The lid throws a shadow.
      ink.restore();
      line(woman ? 7 : 6, dark, upper);
      fill(dark, () => { ink.moveTo(at(20), y - tall + 1); ink.lineTo(at(woman ? 46 : 38), y - (woman ? 19 : 13)); ink.quadraticCurveTo(at(36), y - 4, at(28), y - 3); });
      if (woman) for (const [a, b, c] of [[26, 41, -26], [17, 27, -28]]) line(3, dark, () => { ink.moveTo(at(a), y - 13); ink.lineTo(at(b), y + c + 2); });
      line(2.4, dark, () => { ink.moveTo(at(27), y + 2); ink.quadraticCurveTo(at(16), y + tall, at(-6), y + tall - 1); });
      line(2, '#3a141f99', () => { ink.moveTo(at(-18), y - tall - 2); ink.quadraticCurveTo(at(6), y - tall - 12, at(30), y - tall - 2); });
    }
    const anger = mood === 'shout' ? 9 : mood === 'hurt' ? -8 : look.hollow ? -6 : 4;
    const thick = woman ? 5 : look.wide ? 12 : 9.5;
    // A brow that starts thick and ends in a point.
    fill(look.hollow ? '#a39cb0' : css(look.brow || 0x150a12), () => {
      ink.moveTo(at(-27), y - 30 + anger);
      ink.quadraticCurveTo(at(8), y - 47, at(43), y - 33 - anger * 0.5);
      ink.quadraticCurveTo(at(8), y - 47 + thick, at(-25), y - 30 + anger + thick);
    });
    if (look.hollow) {
      line(4, '#2b1c2ecc', () => { ink.moveTo(at(0), y + 17); ink.quadraticCurveTo(at(6), y + 60, at(1), y + 104); });
      line(2.4, '#2b1c2e99', () => { ink.moveTo(at(12), y + 15); ink.lineTo(at(15), y + 56); });
    }
    if (look.slit && woman) line(3, `${glow}bb`, () => { ink.moveTo(at(8), y + 32); ink.lineTo(at(34), y + 23); ink.moveTo(at(12), y + 41); ink.lineTo(at(32), y + 34); });
    if (!woman) line(2.4, '#3a141f66', () => { ink.moveTo(at(24), y + 48); ink.quadraticCurveTo(at(12), y + 74, at(2), y + 88); }); // Cheekbone.
    fill('#2a0c1899', () => ink.ellipse(128 + side * 8, 124, 3.6, 2, side * 0.4, 0, 7));
  }
  line(2.4, '#3a141f88', () => { ink.moveTo(136, 84); ink.quadraticCurveTo(140, 106, 145, 118); });
  const mouth = 172;
  const lip = look.hollow ? '#5a4658' : woman ? '#a8283c' : '#7a3a34';
  if (mood === 'shout' || mood === 'hurt') {
    const [w, h] = mood === 'shout' ? [25, 15] : [18, 8];
    fill('#3a0912', () => { ink.moveTo(128 - w, mouth - 5); ink.quadraticCurveTo(128, mouth - h, 128 + w, mouth - 5); ink.quadraticCurveTo(128, mouth + h * 1.7, 128 - w, mouth - 5); });
    fill('#fffaf2', () => ink.rect(128 - w * 0.66, mouth - 7, w * 1.32, 5));
    line(3.4, dark, () => { ink.moveTo(128 - w, mouth - 5); ink.quadraticCurveTo(128, mouth - h, 128 + w, mouth - 5); ink.quadraticCurveTo(128, mouth + h * 1.7, 128 - w, mouth - 5); });
  } else {
    if (woman) fill(lip, () => { ink.moveTo(108, mouth); ink.quadraticCurveTo(121, mouth - 9, 128, mouth - 5); ink.quadraticCurveTo(135, mouth - 9, 148, mouth); ink.quadraticCurveTo(128, mouth + 14, 108, mouth); });
    else line(3, `${lip}aa`, () => { ink.moveTo(116, mouth + 11); ink.quadraticCurveTo(128, mouth + 14, 140, mouth + 11); });
    line(woman ? 2.4 : 3.6, dark, () => { ink.moveTo(woman ? 108 : 104, mouth); ink.quadraticCurveTo(128, mouth + 3, woman ? 148 : 152, mouth - 1); });
  }
  if (look.fangs) for (const side of [-1, 1]) fill('#ffffff', () => { ink.moveTo(128 + side * 9, mouth); ink.lineTo(128 + side * 17, mouth); ink.lineTo(128 + side * 13, mouth + 14); });
  if (look.moustache) for (const side of [-1, 1]) fill('#170c0e', () => { ink.moveTo(128, 146); ink.quadraticCurveTo(128 + side * 26, 146, 128 + side * 50, 164); ink.quadraticCurveTo(128 + side * 58, 158, 128 + side * 60, 148); ink.quadraticCurveTo(128 + side * 58, 176, 128 + side * 36, 170); ink.quadraticCurveTo(128 + side * 14, 162, 128, 159); });
  if (look.tilak) { line(7, look.tilak, () => { ink.moveTo(128, 14); ink.lineTo(128, 44); }); for (const side of [-1, 1]) line(3, '#fff4d0', () => { ink.moveTo(128 + side * 9, 12); ink.quadraticCurveTo(128 + side * 8, 44, 128, 52); }); }
  if (look.bindi) fill(look.bindi, () => { ink.moveTo(128, 22); ink.quadraticCurveTo(137, 37, 128, 44); ink.quadraticCurveTo(119, 37, 128, 22); });
}
