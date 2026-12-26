import { sound } from './engine';

/**
 * 한 입 먹는 소리(2026-12-26). 파일 없이 짧은 잡음을 걸러 만든다: 베어 먹기는 바삭한 두 번, 집어 먹기는 작은 한 번, 그릇은 후루룩.
 * 효과음 크기를 따르고, 소리가 꺼져 있거나 아직 켜지지 않았으면 아무 일도 하지 않는다.
 */
let noise: AudioBuffer | null = null;

export function eatSound(how: 'bite' | 'pick' | 'bowl') {
  const out = sound.synth();
  if (!out) return;
  const { ctx, tone } = out;
  if (noise?.sampleRate !== ctx.sampleRate) {
    noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.5), ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  const puff = (at: number, ms: number, from: number, to: number, q: number, volume: number) => {
    const t = ctx.currentTime + at / 1000;
    const end = t + ms / 1000;
    const source = ctx.createBufferSource();
    source.buffer = noise;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = q;
    filter.frequency.setValueAtTime(from, t);
    filter.frequency.exponentialRampToValueAtTime(to, end);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(volume, t + (ms / 1000) * 0.2);
    gain.gain.exponentialRampToValueAtTime(0.0001, end);
    source.connect(filter).connect(gain).connect(tone);
    source.start(t, Math.random() * 0.1);
    source.stop(end + 0.02);
    source.onended = () => gain.disconnect();
  };
  if (how === 'bowl') {
    puff(0, 330, 700, 2100, 2.2, 0.2);
    return;
  }
  puff(0, 60, 1900, 900, 1.1, how === 'bite' ? 0.3 : 0.2);
  if (how === 'bite') puff(85, 55, 1500, 700, 1.1, 0.2);
  puff(260, 70, 700, 420, 1.4, 0.12);
}
