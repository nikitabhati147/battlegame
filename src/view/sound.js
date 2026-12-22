// Every sound is made in code with the Web Audio API, so there are no audio files.
import { createMusic } from './music.js';

let context = null;
let output = null;
let music = null;
let wanted = ['menu', 'river'];
let muted = localStorage.getItem('muted') === 'yes';
const LOUDNESS = 0.6;

/** Browsers only allow sound after a click or key press, so this is called from the first one. */
export function wakeSound() {
  if (!context) {
    context = new AudioContext();
    output = context.createGain();
    output.gain.value = muted ? 0 : LOUDNESS;
    // Squeezes loud moments, so many sounds at once never crackle.
    output.connect(context.createDynamicsCompressor()).connect(context.destination);
    music = createMusic(context, output);
    music.play(...wanted);
    setInterval(() => { if (!document.hidden && context.state === 'running') music.update(); }, 90);
  }
  if (context.state === 'suspended') context.resume();
}
export function playMusic(name, arena) {
  wanted = [name, arena];
  music?.play(name, arena);
}
export const setTension = (value) => music?.setTension(value);
export const isMuted = () => muted;
export function toggleMute() {
  muted = !muted;
  localStorage.setItem('muted', muted ? 'yes' : 'no');
  if (output) output.gain.value = muted ? 0 : LOUDNESS;
  return muted;
}

function tone({ from, to = from, length, volume = 0.4, type = 'sine', delay = 0 }) {
  if (!context) return;
  const start = context.currentTime + delay;
  const wave = context.createOscillator();
  const gain = context.createGain();
  wave.type = type;
  wave.frequency.setValueAtTime(from, start);
  wave.frequency.exponentialRampToValueAtTime(Math.max(20, to), start + length);
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.001, start + length);
  wave.connect(gain).connect(output);
  wave.start(start);
  wave.stop(start + length);
}

function noise({ length, volume = 0.4, pitch = 1200, to = pitch, delay = 0 }) {
  if (!context) return;
  const start = context.currentTime + delay;
  const buffer = context.createBuffer(1, Math.ceil(context.sampleRate * length), context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const source = context.createBufferSource();
  const filter = context.createBiquadFilter();
  const gain = context.createGain();
  source.buffer = buffer;
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(pitch, start);
  filter.frequency.exponentialRampToValueAtTime(to, start + length);
  gain.gain.value = volume;
  source.connect(filter).connect(gain).connect(output);
  source.start(start);
}

/** Struck metal. The parts don't line up into a clean note, which is what makes it sound like a temple bell. */
const gong = (base, length, volume, delay = 0) => [1, 2.02, 2.74, 3.76, 5.41].forEach((part, i) => tone({ from: base * part, to: base * part * 0.992, length: length / (1 + i * 0.45), volume: volume / (1 + i * 0.8), delay }));

export const sounds = {
  punch() { noise({ length: 0.1, volume: 1, pitch: 1100, to: 300 }); tone({ from: 170, to: 45, length: 0.15, volume: 0.7 }); },
  kick() { noise({ length: 0.17, volume: 1.1, pitch: 700, to: 160 }); tone({ from: 130, to: 32, length: 0.26, volume: 0.9 }); },
  special() { noise({ length: 0.7, volume: 1.2, pitch: 900, to: 90 }); tone({ from: 85, to: 24, length: 0.9, volume: 1 }); gong(146, 1.6, 0.2); },
  charge() { noise({ length: 0.65, volume: 0.9, pitch: 260, to: 5200 }); tone({ from: 70, to: 210, length: 0.6, volume: 0.35 }); gong(311, 1.2, 0.1); },
  swing() { noise({ length: 0.13, volume: 0.4, pitch: 700, to: 3600 }); },
  block() { gong(620, 0.22, 0.14); noise({ length: 0.05, volume: 0.5, pitch: 3400 }); },
  guardBreak() { gong(208, 0.9, 0.24); noise({ length: 0.4, volume: 0.8, pitch: 4200, to: 700 }); },
  bell() { gong(131, 3.4, 0.24); },
  win() { [196, 208, 247, 294].forEach((f, i) => gong(f, 2.4, 0.12, i * 0.28)); },
  lose() { [185, 156, 139, 131].forEach((f, i) => gong(f, 2.6, 0.13, i * 0.36)); },
  click() { noise({ length: 0.03, volume: 0.5, pitch: 1500, to: 600 }); },
};
