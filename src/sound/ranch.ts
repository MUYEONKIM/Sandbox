import type { RanchSpecies } from '../art/ranchAnimals';
import { sound } from './engine';

/** 벽 너머의 소리: 여기에 이으면 낮은 소리만 작게 지나간다 */
export function muffle({ ctx, tone }: NonNullable<ReturnType<typeof sound.synth>>, below = 640, level = 0.7): AudioNode {
  const low = ctx.createBiquadFilter();
  low.type = 'lowpass';
  low.frequency.value = below;
  const quiet = ctx.createGain();
  quiet.gain.value = level;
  low.connect(quiet).connect(tone);
  return low;
}

// 짧은 울음의 높낮이를 움직인다. 다른 효과음과 같은 음량·음소거를 따른다.
const calls = {
  hen: [740, 1320, 720, .09], duck: [420, 290, 180, .16], pig: [125, 235, 96, .17],
  sheep: [330, 480, 270, .39], goat: [510, 370, 265, .25], cow: [115, 165, 88, .55],
} as const;

/** wall: 벽 너머로 들린다(낮은 소리만, 작게) */
export function ranchSound(kind: RanchSpecies | 'pour' | 'milk', wall = false) {
  const bus = sound.synth();
  if (!bus) return;
  const { ctx } = bus;
  const tone = wall ? muffle(bus) : bus.tone;
  const start = ctx.currentTime;
  function voice(delay: number, wave: OscillatorType, a: number, b: number, c: number, duration: number, gain: number) {
    const osc = ctx.createOscillator();
    const volume = ctx.createGain();
    const t = start + delay;
    osc.type = wave;
    osc.frequency.setValueAtTime(a, t);
    osc.frequency.exponentialRampToValueAtTime(b, t + duration * .38);
    osc.frequency.exponentialRampToValueAtTime(c, t + duration);
    volume.gain.setValueAtTime(0, t);
    volume.gain.linearRampToValueAtTime(gain, t + .01);
    volume.gain.exponentialRampToValueAtTime(.0001, t + duration);
    osc.connect(volume).connect(tone);
    osc.start(t);
    osc.stop(t + duration);
  }
  if (kind === 'pour') {
    for (let i = 0; i < 36; i++) voice(i * .012, 'triangle', 380 + Math.random() * 1200, 240, 120, .055, .045);
  } else if (kind === 'milk') {
    for (const t of [0, .18, .34]) voice(t, 'sine', 260, 810, 420, .14, .12);
  } else {
    const [a, b, c, d] = calls[kind];
    const repeat = kind === 'cow' ? 1 : kind === 'hen' ? 3 : 2;
    for (let i = 0; i < repeat; i++) {
      const t = i * (d * .75 + .025);
      voice(t, 'triangle', a, b - i * 15, c, d, .14);
      voice(t, 'sine', a * 2.03, b * 2, c * 2, d, .05);
    }
  }
}
