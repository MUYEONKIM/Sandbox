import { assetUrl } from '../assetUrl';
import { midiHz, outlet, type Outlet } from './synth';

/**
 * 피아노의 소리(2026-12-30). 녹음한 그랜드 피아노 열여섯 음을 두 세기로 담은 파일 하나를 피아노를 열 때만 받는다(public/licenses/piano-sound.md).
 * 다 받기 전에는 발진기로 만든 소리로 친다. 출구는 소리 창의 크기와 끄기를 따르고(sound.synth), 짧은 울림이 옅게 붙는다.
 */
export const LOW = 36;
export const HIGH = 96;
/** 함께 울리는 음의 한도. 넘으면 가장 오래된 것을 줄인다 */
const MOST = 32;
/** 담긴 음은 도(C2)부터 네 반음마다 하나 */
const STEP = 4;
const TAKES = 16;
/** 이 세기부터 센 녹음을 쓴다 */
const STRONG = 0.5;
/** 파일은 두 배 빠르게 담겨 있다(24kHz를 48kHz로). 절반 빠르기로 튼다 */
const PACKED = 0.5;
/** 음마다 [시작, 길이](초, 두 배로 늘린 뒤의 시각). 앞 열여섯이 여린 것, 뒤 열여섯이 센 것 */
const PIECES: readonly (readonly [number, number])[] = [
  [0.12, 5.888], [6.128, 5.704], [11.952, 5.428], [17.5, 5.06],
  [22.68, 4.692], [27.492, 4.324], [31.936, 3.956], [36.012, 3.588],
  [39.72, 3.036], [42.876, 2.576], [45.572, 2.162], [47.854, 1.794],
  [49.768, 1.472], [51.36, 1.196], [52.676, 1.012], [53.808, 0.874],
  [54.802, 5.888], [60.81, 5.704], [66.634, 5.428], [72.182, 5.06],
  [77.362, 4.692], [82.174, 4.324], [86.618, 3.956], [90.694, 3.588],
  [94.402, 3.036], [97.558, 2.576], [100.254, 2.162], [102.536, 1.794],
  [104.45, 1.472], [106.042, 1.196], [107.358, 1.012], [108.49, 0.874],
];

export interface Voice {
  /** at(오디오 시각)에 건반을 놓는다. 없으면 지금 */
  stop(at?: number): void;
}

interface Live extends Voice {
  note: number;
  at: number;
  auto: boolean;
  cut(at: number, tau: number): void;
}

interface Room {
  ctx: AudioContext;
  /** 낮은 음, 가운데, 높은 음이 들어가는 곳(왼쪽에서 오른쪽) */
  into: AudioNode[];
  nodes: AudioNode[];
  prepare: number;
}

/** 방의 울림: 정해진 수열로 만든 1.5초의 잦아드는 소리 */
function echo(ctx: AudioContext) {
  const sr = ctx.sampleRate;
  const n = Math.floor(sr * 1.5);
  const buffer = ctx.createBuffer(2, n, sr);
  let seed = 22222;
  for (let c = 0; c < 2; c++) {
    const data = buffer.getChannelData(c);
    let low = 0;
    let sum = 0;
    for (let i = 0; i < n; i++) {
      seed = (seed * 16807) % 2147483647;
      low += ((seed / 2147483647) * 2 - 1 - low) * 0.3;
      data[i] = low * Math.exp((-i / sr) * 4.6) * Math.min(1, i / (sr * 0.012));
      sum += data[i] * data[i];
    }
    const scale = 1 / Math.sqrt(sum);
    for (let i = 0; i < n; i++) data[i] *= scale;
  }
  return buffer;
}

function build({ ctx, tone }: Outlet): Room {
  const wet = ctx.createGain();
  wet.gain.value = 0.2;
  const hall = ctx.createConvolver();
  hall.normalize = false;
  hall.connect(wet).connect(tone);
  const into = [-0.22, 0, 0.22].map((pan) => {
    const node = ctx.createStereoPanner();
    node.pan.value = pan;
    node.connect(tone);
    node.connect(hall);
    return node;
  });
  // 첫 음에서는 직접음만으로도 바로 시작할 수 있게 잔향 계산을 분리한다.
  const prepare = window.setTimeout(() => { hall.buffer = echo(ctx); }, 0);
  return { ctx, into, nodes: [...into, hall, wet], prepare };
}

export class Grand {
  private voices: Live[] = [];
  private room: Room | null = null;
  private buffer: AudioBuffer | null = null;
  /** 풀어 낸 파일이 밀린 만큼(초). 브라우저마다 앞에 붙는 빈 소리가 다르다 */
  private lag = 0;
  private gone = false;

  constructor() {
    const out = outlet();
    if (out) this.room = build(out);
    void this.load();
  }

  private async load() {
    try {
      const res = await fetch(assetUrl('sound/piano/grand.m4a'));
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.arrayBuffer();
      if (this.gone) return;
      const buffer = await new OfflineAudioContext(1, 1, 48000).decodeAudioData(data);
      if (this.gone) return;
      this.lag = lagOf(buffer);
      this.buffer = buffer;
    } catch (error) {
      console.warn('[피아노 소리를 읽지 못함]', error);
    }
  }

  get sampled() {
    return this.buffer !== null;
  }

  /** note를 vel(0~1)의 세기로 친다. at은 오디오 시각(없으면 바로) */
  strike(note: number, vel: number, at = 0, auto = false): Voice | null {
    const out = outlet();
    if (!out || this.gone) return null;
    if (this.room?.ctx !== out.ctx) {
      if (this.room) window.clearTimeout(this.room.prepare);
      this.room = build(out);
    }
    const { ctx, into } = this.room;
    const from = Math.max(at, ctx.currentTime);
    const again = this.voices.find((v) => v.note === note && v.at <= from);
    again?.cut(from, 0.05);
    while (this.voices.length >= MOST) this.voices[0].cut(ctx.currentTime, 0.03);
    const gain = ctx.createGain();
    gain.connect(into[note < 55 ? 0 : note < 76 ? 1 : 2]);
    const sources = this.buffer ? [this.sample(ctx, gain, note, vel, from)] : reeds(ctx, gain, note, vel, from);
    const tau = note < 55 ? 0.16 : 0.1;
    const drop = () => {
      this.voices = this.voices.filter((v) => v !== voice);
    };
    const release = (t: number, fall: number) => {
      const when = Math.max(t, ctx.currentTime);
      if (gain.gain.cancelAndHoldAtTime) gain.gain.cancelAndHoldAtTime(when);
      else gain.gain.cancelScheduledValues(when);
      gain.gain.setTargetAtTime(0, when, fall);
      for (const s of sources) s.stop(when + fall * 7);
    };
    const voice: Live = {
      note,
      at: from,
      auto,
      stop: (t = 0) => release(t, tau),
      cut: (t, fall) => {
        release(t, fall);
        drop();
      },
    };
    sources[0].onended = () => {
      drop();
      for (const s of sources) s.disconnect();
      gain.disconnect();
    };
    this.voices.push(voice);
    return voice;
  }

  private sample(ctx: AudioContext, gain: GainNode, note: number, vel: number, at: number) {
    const k = Math.min(TAKES - 1, Math.max(0, Math.round((note - LOW) / STEP)));
    const [start, length] = PIECES[k + (vel >= STRONG ? TAKES : 0)];
    const source = ctx.createBufferSource();
    source.buffer = this.buffer;
    source.playbackRate.value = PACKED * 2 ** ((note - LOW - k * STEP) / 12);
    gain.gain.value = 1.2 * vel ** 1.5;
    source.connect(gain);
    source.start(at, start * PACKED + this.lag, length * PACKED);
    return source;
  }

  /** 저절로 치던 소리를 거둔다. all이면 내가 친 것도 */
  hush(all = false) {
    for (const v of [...this.voices]) if (all || v.auto) v.cut(0, 0.12);
  }

  /** 개발 확인용 */
  debug() {
    return { voices: this.voices.length, sampled: this.sampled, lag: this.lag, room: this.room?.nodes.length ?? 0 };
  }

  dispose() {
    this.gone = true;
    this.hush(true);
    this.buffer = null;
    const room = this.room;
    this.room = null;
    // 남은 울림이 잦아든 뒤에 뗀다.
    if (room) {
      window.clearTimeout(room.prepare);
      window.setTimeout(() => room.nodes.forEach((n) => n.disconnect()), 1800);
    }
  }
}

/** 센 음 열여섯의 첫소리를 찾아 적힌 자리보다 얼마나 늦는지 가운데 값을 잡는다 */
function lagOf(buffer: AudioBuffer) {
  const data = buffer.getChannelData(0);
  const sr = buffer.sampleRate;
  const lags: number[] = [];
  for (const [start] of PIECES.slice(TAKES)) {
    const at = Math.round(start * PACKED * sr);
    const from = Math.max(0, at - Math.round(sr * 0.045));
    const to = Math.min(data.length, at + Math.round(sr * 0.075));
    let peak = 0;
    for (let i = from; i < to; i++) peak = Math.max(peak, Math.abs(data[i]));
    let i = from;
    while (i < to && Math.abs(data[i]) < peak * 0.04) i++;
    lags.push((i - at) / sr);
  }
  lags.sort((a, b) => a - b);
  // 녹음은 첫소리 1ms 앞에서 잘라 두었다.
  return Math.max(-0.045, lags[TAKES / 2] - 0.0005);
}

/** 녹음을 받기 전의 소리 */
function reeds(ctx: AudioContext, gain: GainNode, note: number, vel: number, at: number) {
  const level = (0.3 - (note - 60) * 0.004) * (0.4 + vel);
  gain.gain.setValueAtTime(0, at);
  gain.gain.linearRampToValueAtTime(level, at + 0.006);
  gain.gain.exponentialRampToValueAtTime(level * 0.45, at + 0.35);
  gain.gain.exponentialRampToValueAtTime(level * 0.12, at + 2.6);
  return ([['triangle', 1, -4, 0.8], ['triangle', 1, 5, 0.6], ['sine', 2, 0, 0.25]] as const).map(([type, ratio, cents, mix]) => {
    const osc = ctx.createOscillator();
    const part = ctx.createGain();
    osc.type = type;
    osc.frequency.value = midiHz(note) * ratio;
    osc.detune.value = cents;
    part.gain.value = mix;
    osc.connect(part).connect(gain);
    osc.start(at);
    return osc;
  });
}
