import { midiHz, outlet } from './synth';

/** 오르골과 음악대가 내는 짧은 음 하나(발진기). 피아노의 녹음 소리(pianoSound.ts)는 피아노를 열 때만 받는다. */
export function chime(note: number) {
  const out = outlet();
  if (!out) return;
  const { ctx } = out;
  const now = ctx.currentTime;
  const gain = ctx.createGain();
  const level = Math.max(0.12, 0.3 - (note - 60) * 0.004);
  gain.gain.setValueAtTime(0, now);
  gain.gain.linearRampToValueAtTime(level, now + 0.006);
  gain.gain.exponentialRampToValueAtTime(level * 0.45, now + 0.35);
  gain.gain.exponentialRampToValueAtTime(level * 0.02, now + 2.6);
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(5200, now);
  filter.frequency.exponentialRampToValueAtTime(1500, now + 0.6);
  filter.connect(gain).connect(out.tone);
  for (const [type, ratio, cents, mix] of [['triangle', 1, -4, 1], ['triangle', 1, 5, 0.8], ['sine', 2, 0, 0.3], ['sine', 3, 0, 0.1]] as const) {
    const osc = ctx.createOscillator();
    const part = ctx.createGain();
    osc.type = type;
    osc.frequency.value = midiHz(note) * ratio;
    osc.detune.value = cents;
    part.gain.value = mix;
    osc.connect(part).connect(filter);
    osc.start(now);
    osc.stop(now + 2.7);
  }
}
