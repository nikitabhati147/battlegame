// An eerie score that writes itself while you play. No audio files: every instrument is built from waves and noise.
// The notes come from raga Todi, a scale with flattened and sharpened notes that never feel settled.
// Fights use rupak tal, a cycle of 7 beats whose first beat is left empty, so the ground always seems to be missing.

// Phrases for the flute: [semitones above the home note, beats]. null is a breath.
const PHRASES = [
  [[7, 3], [8, 1], [7, 2], [6, 2], [3, 4], [1, 2], [0, 5], [null, 3]],
  [[0, 2], [1, 2], [3, 3], [6, 3], [7, 6], [null, 4]],
  [[11, 2], [12, 4], [13, 2], [12, 2], [8, 3], [7, 5], [null, 4]],
  [[3, 2], [1, 1], [3, 1], [1, 4], [0, 6], [null, 5]],
  [[12, 3], [11, 1], [8, 2], [6, 3], [3, 1], [1, 5], [null, 5]],
];
const CHOIR = [[0, 7], [1, 8], [0, 6], [-1, 6], [0, 3], [1, 7]];
const BELLS = [12, 13, 15, 18, 19, 20, 23, 24];
// Home notes in Hz, so each arena has its own colour.
const HOMES = { forest: 103.8, river: 116.5, sabha: 123.5, kurukshetra: 98, night: 92.5, lake: 110 };
const SCENES = {
  menu: { beat: 0.82, drums: false, flute: 1, bells: 0.4 },
  fight: { beat: 0.36, drums: true, flute: 0.55, bells: 0.12 },
};
const STEPS = 14; // 7 beats, each cut in half.

export function createMusic(context, destination, random = Math.random) {
  const rate = context.sampleRate;
  const dry = context.createGain();
  const wet = context.createGain();
  const master = context.createGain();
  master.gain.value = 0;
  dry.connect(master);
  // A huge stone hall: the echo is just noise that fades out slowly.
  const echo = context.createConvolver();
  const hall = context.createBuffer(2, Math.ceil(rate * 4), rate);
  for (let side = 0; side < 2; side++) {
    const data = hall.getChannelData(side);
    let smooth = 0;
    for (let i = 0; i < data.length; i++) {
      const gone = i / data.length;
      smooth += ((random() * 2 - 1) - smooth) * (0.6 - gone * 0.5); // Loses its brightness as it fades.
      data[i] = smooth * (1 - gone) ** 3;
    }
  }
  echo.buffer = hall;
  wet.gain.value = 0.9;
  wet.connect(echo).connect(master);
  master.connect(destination);
  const hiss = context.createBuffer(1, rate, rate);
  hiss.getChannelData(0).forEach((_, i, data) => { data[i] = random() * 2 - 1; });

  let home = 110;
  let scene = null;
  let tension = 0;
  let step = 0;
  let nextAt = 0;
  let phrase = null;
  let fluteAt = 0;
  let lastPitch = null;
  const pitch = (semitones) => home * 2 ** (semitones / 12);

  /** Swells up and dies away, then cleans up after itself. */
  function envelope(start, attack, length, volume, echoes = 0.5) {
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
    gain.connect(dry);
    const send = context.createGain();
    send.gain.value = echoes;
    gain.connect(send).connect(wet);
    return gain;
  }
  function wave(type, frequency, start, length, into) {
    const source = context.createOscillator();
    source.type = type;
    source.frequency.setValueAtTime(frequency, start);
    source.connect(into);
    source.start(start);
    source.stop(start + length);
    return source;
  }
  function filter(type, frequency, q, into) {
    const node = context.createBiquadFilter();
    node.type = type;
    node.frequency.value = frequency;
    node.Q.value = q;
    node.connect(into);
    return node;
  }
  function breath(start, length, frequency, q, volume, echoes) {
    const source = context.createBufferSource();
    source.buffer = hiss;
    source.loop = true;
    source.connect(filter('bandpass', frequency, q, envelope(start, length * 0.3, length, volume, echoes)));
    source.start(start, random() * 0.5);
    source.stop(start + length);
  }

  const play = {
    /** The buzzing drone string that sits under everything. */
    tanpura(at, semitones, volume) {
      const out = envelope(at, 0.03, 4.5, volume, 0.35);
      const shine = filter('lowpass', 300, 5, out);
      shine.frequency.setValueAtTime(260, at);
      shine.frequency.linearRampToValueAtTime(1500, at + 0.7);
      shine.frequency.exponentialRampToValueAtTime(240, at + 4);
      wave('sawtooth', pitch(semitones), at, 4.6, shine);
      wave('sawtooth', pitch(semitones) * 1.003, at, 4.6, shine);
    },
    /** A flute that slides into each note and starts to shake if it is held. */
    flute(at, semitones, length, volume) {
      const goal = pitch(semitones + 12);
      const out = envelope(at, 0.16, length + 0.35, volume, 1);
      const body = wave('sine', lastPitch || goal * 0.94, at, length + 0.4, out);
      const edge = context.createGain();
      edge.gain.value = 0.16;
      edge.connect(out);
      const top = wave('triangle', (lastPitch || goal * 0.94) * 2, at, length + 0.4, edge);
      body.frequency.exponentialRampToValueAtTime(goal, at + 0.2);
      top.frequency.exponentialRampToValueAtTime(goal * 2, at + 0.2);
      const shake = context.createGain();
      shake.gain.setValueAtTime(0, at + 0.25);
      shake.gain.linearRampToValueAtTime(goal * 0.013, at + 0.25 + length * 0.5);
      wave('sine', 5.1, at, length + 0.4, shake);
      shake.connect(body.frequency);
      breath(at, length, goal * 2, 3, volume * 0.35, 1);
      lastPitch = goal;
    },
    /** Voices without words: buzzing waves pushed through the shape of a mouth saying "oo". */
    choir(at, notes, length, volume) {
      for (const note of notes) {
        const out = envelope(at, length * 0.45, length, volume, 1);
        for (const [formant, q] of [[380, 5], [820, 8], [2500, 12]]) {
          const mouth = filter('bandpass', formant, q, out);
          for (const detune of [-9, 0, 8]) wave('sawtooth', pitch(note + 12), at, length, mouth).detune.value = detune;
        }
      }
    },
    bell(at, semitones, volume) {
      const out = envelope(at, 0.004, 3.2, volume, 1);
      const base = pitch(semitones + 12);
      const bend = context.createGain();
      bend.gain.setValueAtTime(base * 2.4, at);
      bend.gain.exponentialRampToValueAtTime(1, at + 1.4);
      wave('sine', base * 3.51, at, 3.2, bend); // Not a whole number, which is what makes metal sound like metal.
      bend.connect(wave('sine', base, at, 3.2, out).frequency);
    },
    drum(at, volume) {
      const skin = wave('sine', 118, at, 0.75, envelope(at, 0.004, 0.75, volume, 0.35));
      skin.frequency.exponentialRampToValueAtTime(36, at + 0.32);
      breath(at, 0.07, 240, 1, volume * 0.6, 0.3);
    },
    slap(at, volume) {
      const skin = wave('triangle', 330, at, 0.16, envelope(at, 0.003, 0.16, volume, 0.5));
      skin.frequency.exponentialRampToValueAtTime(190, at + 0.1);
      breath(at, 0.05, 1900, 1.2, volume * 0.7, 0.5);
    },
    anklet(at, volume) { breath(at, 0.09, 7600, 7, volume, 0.6); },
    pulse(at, semitones, length, volume) {
      const low = filter('lowpass', 330 + tension * 500, 7, envelope(at, 0.01, length, volume, 0.12));
      wave('sawtooth', pitch(semitones - 12), at, length, low);
    },
    /** Bows scraping two notes that are too close together. */
    dread(at, length, volume) {
      const out = envelope(at, length * 0.7, length, volume, 0.9);
      const shiver = context.createGain();
      shiver.gain.value = 0.55;
      shiver.connect(out);
      const depth = context.createGain();
      depth.gain.value = 0.45;
      depth.connect(shiver.gain);
      wave('sine', 11, at, length, depth);
      for (const note of [24, 25]) wave('sawtooth', pitch(note), at, length, filter('bandpass', 1700, 1.5, shiver));
    },
  };

  function schedule(at) {
    const { beat, drums, flute, bells } = scene;
    const half = beat / 2;
    const place = step % STEPS;
    const cycle = Math.floor(step / STEPS);
    if (step % (drums ? 14 : 8) === 0) play.tanpura(at, [-5, 0, 0, -12][Math.floor(step / (drums ? 14 : 8)) % 4], 0.15);
    if (step % (STEPS * 2) === 0) play.choir(at, CHOIR[Math.floor(step / (STEPS * 2)) % CHOIR.length], half * STEPS * 2.3, drums ? 0.075 : 0.11);
    if (step % 2 === 0 && random() < bells) play.bell(at, BELLS[Math.floor(random() * BELLS.length)], 0.045 + random() * 0.03);
    if (drums) {
      // The first beat stays empty. The weight falls on beats 4 and 6.
      if (place === 6 || place === 10) play.drum(at, place === 6 ? 0.62 : 0.5);
      if (place === 9 || place === 13) play.slap(at, 0.12);
      if (place % 2 === 0) play.anklet(at, 0.05);
      if (place && (place % 4 === 2 || tension > 0.45)) play.pulse(at, [0, 0, 1, 0, 0, -1, 1][Math.floor(place / 2)], half * 1.5, 0.13);
      if (tension > 0.45 && [3, 7, 12].includes(place)) play.drum(at, 0.3);
      if (tension > 0.7 && place % 2) play.slap(at, 0.07);
      if (tension > 0.45 && place === 0) play.dread(at, half * STEPS, 0.02 + tension * 0.03);
      if (cycle % 4 === 3 && place > 9) play.slap(at + half / 2, 0.1);
    } else if (place === 0 && cycle % 2) play.drum(at, 0.3); // A far-away heartbeat.
    if (flute && at >= fluteAt - 0.01) {
      if (!phrase?.length) phrase = [...PHRASES[Math.floor(random() * PHRASES.length)]];
      const [note, beats] = phrase.shift();
      const length = beats * (drums ? beat * 1.2 : beat * 0.62);
      if (note === null) lastPitch = null;
      else play.flute(at, note, length, 0.085 * flute);
      fluteAt = at + length;
    }
  }

  return {
    play(name, arena) {
      const wanted = SCENES[name];
      const base = HOMES[arena] || 110;
      if (scene === wanted && home === base) return;
      const now = context.currentTime;
      scene = wanted;
      home = base;
      step = 0;
      phrase = lastPitch = null;
      fluteAt = now + wanted.beat * 5;
      nextAt = now + 0.12;
      tension = 0;
      master.gain.cancelScheduledValues(now);
      master.gain.setValueAtTime(Math.min(master.gain.value, 0.25), now);
      master.gain.linearRampToValueAtTime(0.85, now + 2);
    },
    /** 0 is calm, 1 is almost over. */
    setTension(value) { tension = value; },
    /** Writes the next moments of music. Call this often. */
    update(ahead = 0.35) {
      if (!scene) return;
      const now = context.currentTime;
      if (nextAt < now) nextAt = now + 0.05; // The tab was asleep: carry on from here instead of rushing.
      while (nextAt < now + ahead) { schedule(nextAt); step++; nextAt += scene.beat / 2; }
    },
  };
}
