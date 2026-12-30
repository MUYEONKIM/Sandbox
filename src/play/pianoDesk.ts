import { assetUrl } from '../assetUrl';
import { sound } from '../sound/engine';
import { Grand, HIGH, LOW, type Voice } from './pianoSound';
import { outlet } from './synth';

/**
 * 피아노의 셈(2026-12-30): 건반, 페달, 녹음, 저절로 치는 곡, 따라 치기. 3D 화면(view3d/scenes/piano.ts)과 평평한 화면(play/piano.ts)이 함께 쓴다.
 * 화면은 mine, auto(건반마다 눌린 세기), next(따라 칠 음), center(보이는 가운데)를 읽어 그리고, 바뀌면 onChange로 듣는다.
 */
export { HIGH, LOW } from './pianoSound';
const BLACK = new Set([1, 3, 6, 8, 10]);
export const isBlack = (note: number) => BLACK.has(note % 12);
/** 흰 건반의 차례(도 C2가 0). 검은 건반은 두 흰 건반의 사이(x.5 자리의 앞 건반 번호) */
export const whiteOf = (note: number) => Math.floor((note - LOW) / 12) * 7 + [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6][note % 12];
export const WHITES = whiteOf(HIGH) + 1;
export const NOTES = Array.from({ length: HIGH - LOW + 1 }, (_, i) => LOW + i);

/** 자판: 가운데 줄이 흰 건반, 윗줄이 검은 건반. 값은 왼쪽 도에서 몇 반음 위인지 */
const KEY_OF: Record<string, number> = {
  KeyA: 0, KeyW: 1, KeyS: 2, KeyE: 3, KeyD: 4, KeyF: 5, KeyT: 6, KeyG: 7, KeyY: 8, KeyH: 9, KeyU: 10, KeyJ: 11,
  KeyK: 12, KeyO: 13, KeyL: 14, KeyP: 15, Semicolon: 16, Quote: 17, BracketRight: 18,
};
const SIGN: Record<string, string> = { Semicolon: ';', Quote: "'", BracketRight: ']' };
/** [반음, 자판 글자] */
export const LETTERS = Object.entries(KEY_OF).map(([code, up]) => [up, SIGN[code] ?? code.slice(3)] as const);
/** 도장이 찍히는 음 수 */
export const ENOUGH = 11;
/** 흰 건반 하나의 너비(px). 손가락 하나가 옆 건반에 닿지 않게 */
export const keyPx = (w: number) => (w < 600 ? 48 : Math.max(65, w * 0.0595));
/** 건반 뒤쪽은 여리게, 앞쪽은 세게. 녹음과 같은 한 눈금으로 친다. */
export const touchVelocity = (depth: number) => (34 + Math.round(46 * Math.max(0, Math.min(1, depth)))) / 100;

// 첫머리의 가락만 적었다. 출처는 docs/agent/game/arts3d.md의 연습곡의 출처.
export const LESSONS: readonly (readonly [string, readonly number[]])[] = [
  ['작은 별', [60, 60, 67, 67, 69, 69, 67, 65, 65, 64, 64, 62, 62, 60]],
  ['종소리', [65, 60, 65, 69, 70, 67, 69, 65, 65, 60, 60, 65, 69, 70, 67, 69, 65]],
  ['뽕나무 둘레를 돌며', [67, 67, 67, 67, 71, 74, 71, 67, 67, 69, 69, 69, 67, 66, 64, 62]],
  ['양키 두들', [72, 72, 74, 76, 72, 72, 71, 67, 72, 72, 74, 76, 72, 71, 67]],
  ['생쥐 세 마리', [66, 64, 62, 62, 69, 67, 67, 66, 66, 69]],
  ['메리의 어린 양', [69, 69, 69, 69, 71, 69, 68, 66, 64, 64, 66, 66, 69, 74, 73, 73, 71, 69]],
];

/** 한 음: 때, 누르고 있는 길이, 울리는 길이(초), 음, 세기 */
interface Tone {
  t: number;
  hold: number;
  ring: number;
  note: number;
  vel: number;
}

/** 녹음의 한 겹. notes는 [앞 음에서 지난 때(ms), 음, 누른 길이(ms), 세기(0~100)]의 되풀이, pedal은 밟은 때와 뗀 때(ms)의 되풀이 */
interface Layer {
  notes: number[];
  pedal: number[];
  /** 덧입히기 전의 길이. 예전 녹음에는 없다. */
  before?: number;
}
export interface Take {
  name?: string;
  /** 녹음한 때(ms) */
  at: number;
  /** 길이(초) */
  length: number;
  layers: Layer[];
}
interface Store {
  slots: (Take | null)[];
  /** 자리가 없어 아직 넣지 못한 녹음 */
  extra: Take | null;
}
export interface Song {
  title: string;
  length: number;
  notes: string;
  pedal: string;
}

const STORE = 'piano.takes';
const SLOTS = 3;
/** 겹의 한도 */
export const LAYERS = 4;
/** 녹음의 한도(초) */
const LONGEST = 600;
/** 이만큼(초) 앞서 소리를 건다 */
const AHEAD = 0.12;
const TICK_MS = 20;

export const clockText = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
export function takeName(take: Take) {
  if (typeof take.name === 'string' && take.name) return take.name;
  const d = new Date(take.at);
  return `${d.getMonth() + 1}월 ${d.getDate()}일 ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function isLayer(v: unknown): v is Layer {
  const layer = v as Layer | null;
  return Array.isArray(layer?.notes) && Array.isArray(layer.pedal) && [...layer.notes, ...layer.pedal].every(Number.isFinite);
}
function isTake(v: unknown): v is Take {
  const take = v as Take | null;
  return Number.isFinite(take?.at) && Number.isFinite(take?.length) && Array.isArray(take?.layers) && take.layers.length > 0 && take.layers.every(isLayer);
}
function loadStore(): Store {
  let raw: Partial<Store> | null = null;
  try {
    raw = JSON.parse(localStorage.getItem(STORE) ?? 'null') as Partial<Store> | null;
  } catch {
    // 읽지 못하면 빈 자리로 시작한다.
  }
  const slots = Array.isArray(raw?.slots) ? raw.slots : [];
  return { slots: Array.from({ length: SLOTS }, (_, i) => (isTake(slots[i]) ? slots[i] : null)), extra: isTake(raw?.extra) ? raw.extra : null };
}

/** 페달까지 셈한 울리는 길이로 푼다 */
function layerTones({ notes, pedal }: Layer): Tone[] {
  const tones: Tone[] = [];
  let t = 0;
  for (let i = 0; i + 3 < notes.length; i += 4) {
    t += notes[i];
    const end = t + notes[i + 2];
    let ring = end;
    for (let p = 0; p < pedal.length; p += 2) if (pedal[p] <= end && end < (pedal[p + 1] ?? Infinity)) ring = pedal[p + 1] ?? end + 8000;
    if (notes[i + 1] >= LOW && notes[i + 1] <= HIGH) tones.push({ t: t / 1000, hold: notes[i + 2] / 1000, ring: (ring - t) / 1000, note: notes[i + 1], vel: notes[i + 3] / 100 });
  }
  return tones;
}

// 곡의 줄: 글자 하나가 0~90의 수다('#'부터, 역빗금은 건너뛴다). 90은 "0.9초를 더 기다린다".
const digit = (text: string, i: number) => {
  const c = text.charCodeAt(i);
  return c - 35 - (c > 92 ? 1 : 0);
};
/** 화음이 바뀌어 페달을 뗀 뒤 다시 밟기까지(초) */
const REPEDAL = 0.09;

export function songTones(song: Song): Tone[] {
  const tones: Tone[] = [];
  let t = 0;
  for (let i = 0; i < song.notes.length; ) {
    const d = digit(song.notes, i++);
    t += d;
    if (d === 90) continue;
    const hold = digit(song.notes, i + 1) / 20;
    tones.push({ t: t / 100, note: LOW + digit(song.notes, i), hold, ring: hold, vel: digit(song.notes, i + 2) / 80 });
    i += 3;
  }
  const lifts: number[] = [];
  for (let i = 0, p = 0; i < song.pedal.length; i += 2) lifts.push((p += digit(song.pedal, i) * 90 + digit(song.pedal, i + 1)) / 100);
  tones.forEach((a, k) => {
    const up = a.t + a.hold;
    const lift = lifts.find((p) => p > a.t + 0.02 && p + REPEDAL > up);
    let end = lift === undefined ? song.length : Math.max(up, lift);
    // 페달에 남은 음의 바로 옆이나 같은 음을 새로 치면 남은 음을 거둔다. 가락의 이웃음이 뭉치지 않는다.
    for (let j = k + 1; j < tones.length && tones[j].t < end; j++) {
      const gap = Math.abs(tones[j].note - a.note);
      if (gap > 1) continue;
      end = gap ? Math.max(up, tones[j].t) : tones[j].t;
      break;
    }
    a.ring = Math.max(0.05, end - a.t);
  });
  return tones;
}

let songList: Promise<Song[]> | null = null;
export const loadSongs = () =>
  (songList ??= fetch(assetUrl('sound/piano/songs.json'))
    .then((res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.json() as Promise<Song[]>;
    })
    .catch((error: unknown) => {
      songList = null;
      throw error;
    }));

interface Playing {
  kind: 'song' | 'take';
  /** 곡이나 자리의 번호 */
  index: number;
  title: string;
  tones: Tone[];
  length: number;
}

interface Recording {
  /** 얹는 녹음의 자리. 없으면 새 녹음 */
  over: number | null;
  /** 0초의 때(now 기준). 새 녹음은 첫 음을 칠 때 정한다 */
  from: number | null;
  tones: { t: number; note: number; vel: number; hold: number }[];
  pedal: number[];
}

const now = () => performance.now() / 1000;

export class PianoDesk {
  readonly grand = new Grand();
  /** 건반마다 내가 누른 세기와 저절로 눌린 세기(0이면 놓임). 자리는 note - LOW */
  readonly mine = new Float32Array(NOTES.length);
  readonly auto = new Float32Array(NOTES.length);
  /** 건반마다 친 횟수(망치를 움직일 때 본다) */
  readonly struck = new Uint32Array(NOTES.length);
  /** 한 장 사이에 눌렀다 뗀 짧은 음도 화면에는 남긴다. 자동 연주는 음수다. */
  readonly attack = new Float32Array(NOTES.length);
  revision = 0;
  /** 보이는 가운데(흰 건반 수)와 보이는 너비 */
  center = -1;
  private span = 11;
  /** 끝까지 갔을 때 다 보이는 너비(원근 때문에 앞쪽이 좁다) */
  private full = 11;
  readonly store = loadStore();
  /** 저장하지 못했다(기기의 저장 공간이 없음) */
  unsaved = false;
  playing: Playing | null = null;
  recording: Recording | null = null;
  lesson: { song: number; step: number } | null = null;
  /** 마지막으로 손을 댄 때(초) */
  touched = now();
  pedalDown = false;
  private space = false;
  private latched = false;
  get pedalLatched() {
    return this.latched;
  }

  private readonly holders = new Map<string, number>();
  private readonly voices = new Map<number, Voice | null>();
  private readonly sustained: (Voice | null)[] = [];
  private readonly sounding = new Map<number, { t: number; note: number; vel: number; hold: number }>();
  private readonly watchers = new Set<() => void>();
  private played = 0;
  private start = 0;
  private nextTone = 0;
  private nextSeen = 0;
  private active: Tone[] = [];
  private timer = 0;
  private pausedAt: number | null = null;

  constructor(private readonly done: () => void) {
    sound.overlay('quiet');
    document.addEventListener('visibilitychange', this.onHide);
    window.addEventListener('blur', this.letGo);
  }

  onChange(fn: () => void) {
    this.watchers.add(fn);
  }
  private changed() {
    for (const fn of this.watchers) fn();
  }

  // ---- 자리 ----

  /** 화면에 흰 건반이 몇 개 보이는지. 처음에는 가온 도부터 보인다 */
  setSpan(whites: number, full = whites) {
    this.span = Math.min(WHITES, whites);
    this.full = Math.min(WHITES, full);
    this.moveTo(this.center < 0 ? whiteOf(60) + this.reach : this.center);
  }
  /** 자판의 왼쪽 도에서 화면 가운데까지(흰 건반 수) */
  private get reach() {
    return Math.min(5.5, this.full / 2);
  }
  get shown() {
    return this.span;
  }
  moveTo(center: number) {
    const half = this.full / 2;
    const next = Math.min(WHITES - half, Math.max(half, center));
    if (next === this.center) return;
    this.center = next;
    this.changed();
  }
  shift(octaves: number) {
    this.moveTo(this.center + octaves * 7);
  }
  get atLow() {
    return this.center <= this.full / 2 + 0.01;
  }
  get atHigh() {
    return this.center >= WHITES - this.full / 2 - 0.01;
  }
  /** 자판의 왼쪽 도 */
  get base() {
    return LOW + 12 * Math.min(4, Math.max(0, Math.round((this.center - this.reach) / 7)));
  }
  /** 이 음이 보이게 옮긴다 */
  private reveal(note: number) {
    const at = whiteOf(note) + 0.5;
    const room = this.full / 2 - 1;
    if (at < this.center - room) this.moveTo(at + room - 0.5);
    else if (at > this.center + room) this.moveTo(at - room + 0.5);
  }

  // ---- 치기 ----

  /** who(손가락, 자판)가 note를 누른다. 이미 다른 건반을 누르고 있었으면 그것을 놓는다 */
  press(who: string, note: number, vel: number) {
    this.touched = now();
    if (note < LOW || note > HIGH || this.holders.get(who) === note) return;
    this.release(who);
    const held = this.mine[note - LOW] > 0;
    this.holders.set(who, note);
    if (held) return;
    this.mine[note - LOW] = vel;
    this.attack[note - LOW] = vel;
    this.struck[note - LOW]++;
    this.revision++;
    this.voices.set(note, this.grand.strike(note, vel));
    this.write(note, vel);
    if (++this.played === ENOUGH) this.done();
    const { lesson } = this;
    if (lesson && LESSONS[lesson.song][1][lesson.step] === note) {
      if (++lesson.step === LESSONS[lesson.song][1].length) this.lesson = null;
      else this.reveal(LESSONS[lesson.song][1][lesson.step]);
      this.changed();
    }
  }

  release(who: string) {
    const note = this.holders.get(who);
    if (note === undefined) return;
    this.holders.delete(who);
    for (const held of this.holders.values()) if (held === note) return;
    this.mine[note - LOW] = 0;
    this.revision++;
    const voice = this.voices.get(note) ?? null;
    this.voices.delete(note);
    if (this.pedalDown) this.sustained.push(voice);
    else voice?.stop();
    const tone = this.sounding.get(note);
    if (tone) tone.hold = this.recordAt() - tone.t;
    this.sounding.delete(note);
  }

  pedal(down: boolean, space = false) {
    this.touched = now();
    if (space) this.space = down;
    else this.latched = down;
    const on = this.space || this.latched;
    if (this.pedalDown === on) return;
    this.pedalDown = on;
    if (!on) for (const voice of this.sustained.splice(0)) voice?.stop();
    if (this.recording?.from != null) this.recording.pedal.push(this.recordAt());
    this.changed();
  }

  /** 쥐고 있던 것을 모두 놓는다(창이 뒤로 갔을 때) */
  readonly letGo = () => {
    for (const who of [...this.holders.keys()]) this.release(who);
    this.space = false;
    this.pedal(false);
  };

  /** 자판. 쓴 키면 true */
  key(code: string, down: boolean, event?: KeyboardEvent) {
    if (event?.repeat) return code === 'Space' || code === 'KeyZ' || code === 'KeyX' || KEY_OF[code] !== undefined;
    if (code === 'Space') {
      this.pedal(down, true);
      return true;
    }
    if (code === 'KeyZ' || code === 'KeyX') {
      if (down) this.shift(code === 'KeyZ' ? -1 : 1);
      return true;
    }
    const up = KEY_OF[code];
    if (up === undefined) return false;
    if (down) this.press(code, this.base + up, event?.shiftKey ? 0.42 : 0.62);
    else this.release(code);
    return true;
  }

  get nextNote() {
    return this.lesson ? LESSONS[this.lesson.song][1][this.lesson.step] : null;
  }
  learn(song: number) {
    this.stop();
    this.lesson = { song, step: 0 };
    this.reveal(LESSONS[song][1][0]);
    this.changed();
  }

  // ---- 녹음 ----

  private recordAt() {
    return this.recording?.from == null ? 0 : Math.max(0, (this.pausedAt ?? now()) - this.recording.from);
  }
  /** 녹음한 시간(초). 첫 음을 기다리는 동안은 0 */
  get recorded() {
    return this.recordAt();
  }
  get canRecord() {
    return this.recording !== null || !this.playing || (this.playing.kind === 'take' && this.store.slots[this.playing.index]!.layers.length < LAYERS);
  }

  private write(note: number, vel: number) {
    const rec = this.recording;
    if (!rec) return;
    const first = rec.from === null;
    if (first) {
      rec.from = now();
      if (this.pedalDown) rec.pedal.push(0);
      if (rec.over !== null) {
        this.start = rec.from;
        this.tick();
      }
    }
    const tone = { t: first ? 0 : this.recordAt(), note, vel, hold: 0 };
    rec.tones.push(tone);
    this.sounding.set(note, tone);
    if (rec.tones.length === 1) this.changed();
  }

  /** 이미 들으며 겹치는 중에도 첫 음 전에는 바탕을 첫 박으로 되감을 수 있다. */
  rewind() {
    const rec = this.recording;
    if (!rec || rec.over === null || rec.tones.length) return;
    rec.from = null;
    rec.pedal.length = 0;
    this.clearPlayback();
    this.changed();
  }

  record() {
    if (this.recording) return this.endRecord();
    if (!this.canRecord || (!this.playing && this.store.extra)) return;
    this.lesson = null;
    this.recording = { over: this.playing ? this.playing.index : null, from: this.playing ? this.start : null, tones: [], pedal: [] };
    if (this.playing && this.pedalDown) this.recording.pedal.push(this.recordAt());
    this.run();
    this.changed();
  }

  private endRecord() {
    const rec = this.recording!;
    const length = this.recordAt();
    for (const tone of this.sounding.values()) tone.hold = length - tone.t;
    this.sounding.clear();
    if (rec.pedal.length % 2) rec.pedal.push(length);
    this.recording = null;
    if (rec.tones.length) {
      let last = 0;
      const notes = rec.tones.flatMap(({ t, note, vel, hold }) => {
        const at = Math.round(t * 1000);
        const gap = at - last;
        last = at;
        return [gap, note, Math.max(30, Math.round(hold * 1000)), Math.round(vel * 100)];
      });
      const layer: Layer = { notes, pedal: rec.pedal.map((t) => Math.round(t * 1000)) };
      const under = rec.over === null ? null : this.store.slots[rec.over];
      if (under) {
        layer.before = under.length;
        under.layers.push(layer);
        under.length = Math.max(under.length, length);
        this.stop();
      } else {
        const take: Take = { at: Date.now(), length, layers: [layer] };
        const free = this.store.slots.indexOf(null);
        if (free < 0) this.store.extra = take;
        else this.store.slots[free] = take;
      }
      this.save();
    } else if (rec.over !== null && rec.from === null) {
      this.stop();
    }
    this.changed();
  }

  /** 자리가 없던 녹음을 이 자리에 넣는다. null이면 버린다 */
  settle(slot: number | null) {
    if (slot !== null) this.store.slots[slot] = this.store.extra;
    this.store.extra = null;
    this.save();
    this.changed();
  }

  rename(slot: number, name: string) {
    const take = this.store.slots[slot];
    if (!take) return;
    take.name = name.trim();
    this.save();
    this.changed();
  }

  /** 듣고 있는 녹음의 마지막 겹을 걷고 처음부터 다시 들려준다 */
  undo() {
    const slot = this.playing?.kind === 'take' ? this.playing.index : -1;
    const take = this.store.slots[slot];
    if (!take || take.layers.length < 2 || this.recording) return;
    const last = take.layers.pop();
    if (typeof last?.before === 'number' && Number.isFinite(last.before)) take.length = last.before;
    this.save();
    this.listen(slot);
  }

  private save() {
    try {
      localStorage.setItem(STORE, JSON.stringify(this.store));
      this.unsaved = false;
    } catch {
      this.unsaved = true;
    }
  }

  // ---- 저절로 치기 ----

  listen(slot: number) {
    const take = this.store.slots[slot];
    if (!take) return;
    const tones = take.layers.flatMap(layerTones).sort((a, b) => a.t - b.t);
    this.play({ kind: 'take', index: slot, title: takeName(take), tones, length: Math.max(take.length, ...tones.map((n) => n.t + n.hold)) + 0.6 });
  }

  /** 곡을 튼다. 받는 사이에 피아노를 닫았거나 다른 것을 시작했으면 틀지 않는다 */
  async perform(index: number) {
    this.stop();
    const from = this.touched;
    const songs = await loadSongs();
    if (this.closed || this.playing || this.recording || this.touched !== from) return;
    const song = songs[index % songs.length];
    this.play({ kind: 'song', index: index % songs.length, title: song.title, tones: songTones(song), length: song.length });
  }

  private play(playing: Playing) {
    this.stop();
    this.lesson = null;
    this.playing = playing;
    this.start = now() + 0.15;
    this.nextTone = this.nextSeen = 0;
    this.active = [];
    this.run();
    this.changed();
  }

  stop() {
    if (this.recording) this.endRecord();
    if (!this.playing) return;
    this.playing = null;
    this.clearPlayback();
    this.changed();
  }

  private clearPlayback() {
    this.nextTone = this.nextSeen = 0;
    this.active = [];
    this.auto.fill(0);
    this.revision++;
    this.grand.hush();
  }

  /** 지금까지 친 시간(초) */
  get position() {
    if (this.recording?.over != null && this.recording.from === null) return 0;
    return (this.pausedAt ?? now()) - this.start;
  }

  private run() {
    this.timer ||= window.setInterval(this.tick, TICK_MS);
  }

  private readonly tick = () => {
    if (this.pausedAt !== null) return;
    if (this.recording?.over != null && this.recording.from === null) return;
    if (this.recording && this.recordAt() > LONGEST) this.endRecord();
    const { playing } = this;
    if (playing) {
      const pos = this.position;
      const { tones } = playing;
      const ctx = outlet()?.ctx;
      while (this.nextTone < tones.length && tones[this.nextTone].t < pos + AHEAD) {
        const n = tones[this.nextTone++];
        // 창이 잠깐 멈췄다 돌아왔으면 지난 음은 건너뛴다.
        if (!ctx || n.t < pos - 0.1) continue;
        const at = ctx.currentTime + Math.max(0, n.t - pos);
        this.grand.strike(n.note, n.vel, at, true)?.stop(at + n.ring);
      }
      const seen = this.nextSeen;
      const count = this.active.length;
      while (this.nextSeen < tones.length && tones[this.nextSeen].t <= pos) {
        const n = tones[this.nextSeen++];
        this.active.push(n);
        this.attack[n.note - LOW] = -n.vel;
        this.struck[n.note - LOW]++;
      }
      let held = 0;
      for (const n of this.active) if (n.t + n.hold > pos) this.active[held++] = n;
      this.active.length = held;
      if (seen !== this.nextSeen || count !== held) {
        this.auto.fill(0);
        for (const n of this.active) this.auto[n.note - LOW] = n.vel;
        this.revision++;
      }
      // 얹어 녹음하는 동안은 바탕이 끝나도 이어서 적는다.
      if (pos > playing.length && !this.recording) this.stop();
    }
    if (!this.playing && !this.recording) {
      window.clearInterval(this.timer);
      this.timer = 0;
    }
  };

  /** 화면을 숨긴 동안은 곡과 녹음의 때를 세운다 */
  private readonly onHide = () => {
    if (document.visibilityState === 'hidden') {
      this.letGo();
      this.pausedAt = now();
      this.grand.hush();
      // 미리 걸었다가 지금 거둔 음은 돌아왔을 때 다시 건다.
      this.nextTone = this.nextSeen;
    } else if (this.pausedAt !== null) {
      const gone = now() - this.pausedAt;
      this.start += gone;
      if (this.recording?.from != null) this.recording.from += gone;
      this.pausedAt = null;
    }
  };

  private closed = false;
  close() {
    if (this.closed) return;
    this.letGo();
    this.stop();
    if (this.recording) this.endRecord();
    this.closed = true;
    window.clearInterval(this.timer);
    document.removeEventListener('visibilitychange', this.onHide);
    window.removeEventListener('blur', this.letGo);
    this.watchers.clear();
    this.grand.dispose();
    sound.overlay(null);
  }
}
