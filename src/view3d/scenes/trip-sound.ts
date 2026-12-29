import { sound } from '../../sound/engine';

/** 원정 세 장면의 작은 소리들. 받는 파일 없이 그 자리에서 만든다. 소리가 꺼져 있으면 아무 일도 없다 */
export interface Out { ctx: AudioContext; tone: AudioNode }

export function clip({ ctx, tone }: Out, seconds: number, fill: (data: Float32Array, rate: number) => void, level: number, at = 0) {
  const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * seconds), ctx.sampleRate);
  fill(buffer.getChannelData(0), ctx.sampleRate);
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const gain = ctx.createGain();
  gain.gain.value = level;
  source.connect(gain).connect(tone);
  source.start(ctx.currentTime + at);
}

/** 짧은 가락 셋. 음(가온 다에서 센 반음)과 박 */
const TUNES = [
  [[0, 1], [4, 1], [7, 1], [9, 1], [7, 2], [4, 1], [2, 1], [0, 3]],
  [[7, 1], [9, 1], [12, 2], [9, 1], [7, 1], [4, 1], [2, 1], [4, 3]],
  [[-3, 1], [0, 1], [4, 2], [2, 1], [0, 1], [-3, 1], [-5, 1], [-3, 3]],
] as const;
let next = 0;
const BEAT = 0.23;
/** 류트: 줄을 뜯는 소리. 걸리는 시간(초)을 돌려준다 */
export function lute() {
  const tune = TUNES[next++ % TUNES.length];
  const out = sound.synth();
  let at = 0;
  for (const [note, beats] of tune) {
    if (out) {
      const hz = 261.6 * 2 ** (note / 12);
      clip(out, 1.5, (data, rate) => {
        const n = Math.round(rate / hz);
        const line = Float32Array.from({ length: n }, () => Math.random() * 2 - 1);
        for (let i = 1; i < n; i++) line[i] = line[i] * 0.5 + line[i - 1] * 0.5;
        for (let i = 0; i < data.length; i++) {
          const k = i % n;
          data[i] = line[k] * Math.min(1, (data.length - i) / 2000);
          line[k] = (line[k] + line[(k + 1) % n]) * 0.4975;
        }
      }, 0.34, at);
    }
    at += beats * BEAT;
  }
  return at;
}

/** 장작이 떨어져 튀는 소리 */
export function crackle(strong = 1) {
  const out = sound.synth();
  if (!out) return;
  clip(out, 1.6, (data, rate) => {
    let low = 0;
    for (let i = 0; i < data.length; i++) {
      low = low * 0.94 + (Math.random() - 0.5) * 0.2;
      data[i] = low * 0.9 * Math.exp((-i / rate) * 2.4);
    }
    for (let j = 0; j < 34; j++) {
      const at = Math.floor(Math.random() ** 2 * rate * 1.4);
      const power = (0.2 + Math.random() * 0.8) * (1 - at / data.length);
      for (let i = 0; i < 260 && at + i < data.length; i++) data[at + i] += (Math.random() * 2 - 1) * power * Math.exp(-i / 42);
    }
  }, 0.42 * strong);
}

/** 오래된 나무가 삐걱이는 소리. 무거울수록 낮다 */
export function creak(seconds: number, deep = 1) {
  const out = sound.synth();
  if (!out) return;
  clip(out, seconds, (data, rate) => {
    let phase = 0;
    let ring = 0;
    let last = 0;
    const f = (520 / deep) * 2 * Math.PI;
    for (let i = 0; i < data.length; i++) {
      const t = i / data.length;
      phase += (34 / deep) * (1 + 0.6 * Math.sin(t * 9) + 0.3 * Math.sin(t * 23)) / rate;
      const hit = phase >= 1 ? ((phase -= 1), 0.5 + Math.random() * 0.5) : 0;
      // 마찰로 툭툭 끊기는 것이 나무통을 울린다
      const now = 1.985 * ring - 0.99 * last + hit * (f / rate) * 2.4 - ring * (f / rate) ** 2;
      last = ring;
      ring = now;
      data[i] = Math.tanh(now * 0.6) * Math.sin(Math.PI * Math.min(1, t * 1.05)) ** 0.6;
    }
  }, 0.2);
}

/** 빛이 새어 나오는 소리: 맑은 음들이 위로 겹친다 */
export function shine(root = 0) {
  const out = sound.synth();
  if (!out) return;
  [0, 7, 12, 16, 19, 24].forEach((note, i) => clip(out, 2.2, (data, rate) => {
    const w = (2 * Math.PI * 523.25 * 2 ** ((note + root) / 12)) / rate;
    for (let k = 0; k < data.length; k++) data[k] = (Math.sin(w * k) + 0.3 * Math.sin(w * 2.01 * k)) * Math.min(1, k / 500) * Math.exp((-k / rate) * 2.3);
  }, 0.055, i * 0.09));
}

/** 크고 무거운 것이 멈추는 소리 */
export function thud(level = 1) {
  const out = sound.synth();
  if (!out) return;
  clip(out, 0.9, (data, rate) => {
    let low = 0;
    for (let i = 0; i < data.length; i++) {
      const t = i / rate;
      low = low * 0.97 + (Math.random() - 0.5) * 0.12;
      data[i] = (Math.sin(2 * Math.PI * (58 * t + 26 * (1 - Math.exp(-t * 16)) / 16)) * 0.9 + low) * Math.exp(-t * 7);
    }
  }, 0.5 * level);
}

/** 김: 옅은 숨소리 */
export function puff() {
  const out = sound.synth();
  if (!out) return;
  clip(out, 0.8, (data) => {
    let low = 0;
    for (let i = 0; i < data.length; i++) {
      low = low * 0.9 + (Math.random() - 0.5) * 0.3;
      data[i] = low * Math.sin((Math.PI * i) / data.length) ** 2;
    }
  }, 0.16);
}
