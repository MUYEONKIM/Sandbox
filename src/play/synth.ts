import { sound } from '../sound/engine';

/**
 * 브라우저에서 만들어 내는 소리(2026-12-25): 박자 놀이의 곡과 피아노가 쓴다. 파일을 받지 않는다.
 * 출구는 소리 장치의 것(sound.synth)이라 소리 창의 크기와 끄기를 그대로 따른다.
 */
export const midiHz = (note: number) => 440 * 2 ** ((note - 69) / 12);

export interface Tone {
  type: OscillatorType;
  note: number;
  /** 오디오 시각(초) */
  at: number;
  /** 길이(초) */
  dur: number;
  gain: number;
  attack?: number;
  release?: number;
  /** 낮은 소리만 남기는 거름(Hz) */
  lowpass?: number;
  /** 어긋나게 하나 더 겹친다(센트) */
  detune?: number;
}

/** 한 번 울리고 사라지는 음 */
export function tone(ctx: AudioContext, out: AudioNode, t: Tone) {
  const gain = ctx.createGain();
  const attack = t.attack ?? 0.005;
  const release = t.release ?? 0.08;
  const end = t.at + t.dur;
  gain.gain.setValueAtTime(0, t.at);
  gain.gain.linearRampToValueAtTime(t.gain, t.at + attack);
  gain.gain.setValueAtTime(t.gain, Math.max(t.at + attack, end - release * 0.4));
  gain.gain.exponentialRampToValueAtTime(0.0001, end + release);
  let into: AudioNode = gain;
  if (t.lowpass) {
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = t.lowpass;
    filter.connect(gain);
    into = filter;
  }
  gain.connect(out);
  for (const cents of t.detune ? [0, t.detune] : [0]) {
    const osc = ctx.createOscillator();
    osc.type = t.type;
    osc.frequency.value = midiHz(t.note);
    osc.detune.value = cents;
    osc.connect(into);
    osc.start(t.at);
    osc.stop(end + release + 0.05);
  }
}

let noise: AudioBuffer | null = null;
function noiseOf(ctx: AudioContext) {
  if (noise && noise.sampleRate === ctx.sampleRate) return noise;
  noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.5), ctx.sampleRate);
  const data = noise.getChannelData(0);
  // 늘 같은 소리가 나게 정해진 수열로 채운다.
  let seed = 22222;
  for (let i = 0; i < data.length; i++) {
    seed = (seed * 16807) % 2147483647;
    data[i] = (seed / 2147483647) * 2 - 1;
  }
  return noise;
}

export function kick(ctx: AudioContext, out: AudioNode, at: number, level = 0.9) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(150, at);
  osc.frequency.exponentialRampToValueAtTime(46, at + 0.11);
  gain.gain.setValueAtTime(level, at);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.2);
  osc.connect(gain).connect(out);
  osc.start(at);
  osc.stop(at + 0.22);
}

function burst(ctx: AudioContext, out: AudioNode, at: number, dur: number, level: number, type: BiquadFilterType, hz: number) {
  const src = ctx.createBufferSource();
  src.buffer = noiseOf(ctx);
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = hz;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(level, at);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  src.connect(filter).connect(gain).connect(out);
  src.start(at, 0, dur + 0.02);
}

export function snare(ctx: AudioContext, out: AudioNode, at: number, level = 0.5) {
  burst(ctx, out, at, 0.14, level, 'bandpass', 1900);
  tone(ctx, out, { type: 'triangle', note: 55, at, dur: 0.05, gain: level * 0.5, release: 0.05 });
}

export function hat(ctx: AudioContext, out: AudioNode, at: number, level = 0.2) {
  burst(ctx, out, at, 0.045, level, 'highpass', 7000);
}

/** 맞췄을 때의 짧은 소리 */
export function tick(ctx: AudioContext, out: AudioNode, at: number, note: number, level = 0.12) {
  tone(ctx, out, { type: 'sine', note, at, dur: 0.03, gain: level, release: 0.06 });
}

export interface Outlet {
  ctx: AudioContext;
  music: GainNode;
  tone: GainNode;
}

/** 지금 소리를 낼 수 있으면 출구를, 아니면 null */
export const outlet = (): Outlet | null => sound.synth();

/**
 * 곡의 시계: 소리가 나면 소리 시계(AudioContext.currentTime)를 따르고, 소리를 껐으면 브라우저 시계를 따른다.
 * 소리 시계는 뭉텅뭉텅 가므로 브라우저 시계로 사이를 메운다. 누른 때(event.timeStamp)도 같은 식으로 곡의 때로 바꾼다.
 */
export class SongClock {
  private off: number;
  private pausedAt: number | null = null;
  private shift = 0;

  constructor(private readonly ctx: AudioContext | null) {
    this.off = ctx ? ctx.currentTime - performance.now() / 1000 : 0;
    if (!ctx) document.addEventListener('visibilitychange', this.onHide);
  }

  /** 소리가 없을 때: 탭을 숨긴 동안은 시계를 세운다(소리 시계는 스스로 선다). */
  private readonly onHide = () => {
    const now = performance.now() / 1000;
    if (document.visibilityState === 'hidden') this.pausedAt = now;
    else if (this.pausedAt !== null) {
      this.shift += now - this.pausedAt;
      this.pausedAt = null;
    }
  };

  /** 브라우저 시각(ms, performance.now나 event.timeStamp)을 곡이 쓰는 시각(초)으로 */
  at(ms = performance.now()) {
    const perf = ms / 1000;
    if (!this.ctx) return (this.pausedAt ?? perf) - this.shift;
    const raw = this.ctx.currentTime - performance.now() / 1000;
    this.off = Math.abs(raw - this.off) > 0.06 ? raw : this.off + (raw - this.off) * 0.05;
    return perf + this.off;
  }

  stop() {
    document.removeEventListener('visibilitychange', this.onHide);
  }
}
