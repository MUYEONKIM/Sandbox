import { element } from '../ui/dom';
import { TOUCH } from '../ui/touch';
import { sound } from '../sound/engine';
import { beatBests, beatScore } from '../net/playBeat';
import type { PlayContext, PlayWindow } from '../game/plays';
import { playShell, playView } from './shell';
import { COMBO_CAP, LEAD_BEATS, POINTS, SONGS, beatOf, chartOf, degree, leadOf, lengthOf, maxScore, type ChartNote, type Song } from './beatSongs';
import { SongClock, hat, kick, outlet, snare, tick, tone, type Outlet } from './synth';

/**
 * 박자 놀이(2026-12-25, 오락실의 기계): 네 줄에서 음표가 내려오고 누르는 줄에 닿을 때 맞춰 누른다.
 * - 때는 곡의 시계(synth.ts SongClock)로만 잰다. 누른 때는 입력이 생긴 때(event.timeStamp)라, 화면이 느리게 그려져도 판정이 어긋나지 않는다.
 * - 소리는 0.25초 앞까지 미리 걸어 둔다(화면 그리기와 따로 도는 시계로). 화면은 열려 있고 곡이 도는 동안만 그린다.
 * - 끝까지 가면 도장(ctx.done)이고, 내 최고 점수를 곡마다 서버에 하나 남긴다(net/playBeat.ts).
 */
const W = 200;
const H = 300;
const LANES = 4;
const LANE_W = 40;
const LEFT = (W - LANES * LANE_W) / 2;
const HIT_Y = 246;
const COLORS = ['#ff6b8b', '#ffd166', '#6be3a2', '#6bb8ff'] as const;
const DARK = ['#5a2433', '#5c4a20', '#235040', '#243f5e'] as const;
const KEYS = ['KeyD', 'KeyF', 'KeyJ', 'KeyK'] as const;
const KEY_NAMES = ['D', 'F', 'J', 'K'] as const;
/** 맞은 정도의 폭(초): 완벽, 좋아요, 아슬. 그 밖은 놓침 */
const WINDOWS = [0.045, 0.09, 0.14] as const;
const GRADES = ['완벽', '좋아요', '아슬', '놓침'] as const;
const GRADE_TINT = ['#ffe9a3', '#9be8b6', '#9fc4ff', '#c98b8b'] as const;
/** 소리를 미리 걸어 두는 길이(초)와 그 시계의 간격(ms) */
const AHEAD = 0.25;
const PUMP_MS = 25;

interface Live extends ChartNote {
  /** 판정: -1 아직, 0~2 맞음, 3 놓침 */
  hit: number;
}

interface Spark {
  lane: number;
  at: number;
  grade: number;
}

interface Run {
  song: Song;
  notes: Live[];
  clock: SongClock;
  /** 곡이 시작하는 시계의 때(초) */
  startAt: number;
  out: Outlet | null;
  bus: GainNode | null;
  events: { at: number; play: (ctx: AudioContext, out: AudioNode, when: number) => void }[];
  next: number;
  /** 줄마다 아직 판정하지 않은 첫 음표 */
  heads: number[];
  score: number;
  combo: number;
  best: number;
  counts: [number, number, number, number];
  sparks: Spark[];
  held: boolean[];
  pressedAt: number[];
  judgeAt: number;
  judge: number;
  length: number;
  /** 제때보다 늦게 건 소리 수(개발 확인용) */
  late: number;
}

/** 곡 하나의 소리를 때 차례로 늘어놓는다. */
function eventsOf(song: Song): Run['events'] {
  const beat = beatOf(song);
  const events: Run['events'] = [];
  const add = (at: number, play: Run['events'][number]['play']) => events.push({ at, play });
  for (let i = 0; i < LEAD_BEATS; i++) add(i * beat, (ctx, out, when) => tone(ctx, out, { type: 'square', note: i === LEAD_BEATS - 1 ? 91 : 84, at: when, dur: 0.04, gain: 0.07, release: 0.05, lowpass: 3000 }));
  const lead = { 1: { type: 'triangle' as const, gain: 0.2, lowpass: 0 }, 2: { type: 'square' as const, gain: 0.075, lowpass: 2400 }, 3: { type: 'sawtooth' as const, gain: 0.085, lowpass: 3200 } }[song.level];
  for (const l of leadOf(song)) {
    add(l.at, (ctx, out, when) =>
      tone(ctx, out, { type: lead.type, note: l.note, at: when, dur: Math.max(0.09, l.dur * 0.86), gain: lead.gain, attack: 0.008, release: 0.1, lowpass: lead.lowpass || undefined, detune: song.level === 3 ? 9 : undefined }),
    );
    if (song.level === 1) add(l.at, (ctx, out, when) => tone(ctx, out, { type: 'sine', note: l.note + 12, at: when, dur: l.dur * 0.5, gain: 0.05, release: 0.2 }));
  }
  song.bars.forEach(([root], bar) => {
    const t0 = (LEAD_BEATS + bar * 4) * beat;
    const chord = [root, root + 2, root + 4].map((d) => degree(song, d) - (degree(song, root) - song.root >= 7 ? 12 : 0));
    for (const note of chord) add(t0, (ctx, out, when) => tone(ctx, out, { type: 'sawtooth', note, at: when, dur: beat * 4 - 0.05, gain: 0.028, attack: 0.06, release: 0.25, lowpass: 900 }));
    let low = chord[0];
    while (low > 47) low -= 12;
    const last = bar === song.bars.length - 1;
    for (let step = 0; step < 8; step++) {
      const at = t0 + (step * beat) / 2;
      const on = step % 2 === 0;
      // 낮은음: 느린 곡은 두 박에 하나, 보통은 박마다와 뒷박 하나, 빠른 곡은 여덟 번 모두
      const bass = song.level === 1 ? step % 4 === 0 : song.level === 2 ? on || step === 3 || step === 7 : true;
      if (bass && !(last && step > 0)) {
        const note = low + (song.level === 3 && step % 4 === 3 ? 12 : song.level === 2 && (step === 3 || step === 7) ? 7 : 0);
        add(at, (ctx, out, when) => tone(ctx, out, { type: 'triangle', note, at: when, dur: song.level === 1 ? beat * 1.7 : beat * 0.42, gain: 0.26, attack: 0.006, release: 0.08 }));
      }
      if (last && step > 0) continue;
      if (song.level === 1) {
        if (step === 0 || step === 4) add(at, (ctx, out, when) => kick(ctx, out, when, 0.5));
        if (step === 2 || step === 6) add(at, (ctx, out, when) => hat(ctx, out, when, 0.16));
      } else if (song.level === 2) {
        if (step === 0 || step === 3 || step === 4) add(at, (ctx, out, when) => kick(ctx, out, when, 0.7));
        if (step === 2 || step === 6) add(at, (ctx, out, when) => snare(ctx, out, when, 0.3));
        add(at, (ctx, out, when) => hat(ctx, out, when, on ? 0.1 : 0.16));
      } else {
        if (on) add(at, (ctx, out, when) => kick(ctx, out, when, 0.8));
        if (step === 2 || step === 6) add(at, (ctx, out, when) => snare(ctx, out, when, 0.34));
        add(at, (ctx, out, when) => hat(ctx, out, when, on ? 0.08 : 0.2));
      }
    }
  });
  return events.sort((a, b) => a.at - b.at);
}

const comma = (n: number) => n.toLocaleString('ko-KR');

export interface BeatDesk {
  stage: HTMLElement;
  span: number;
  wake?: () => void;
  step(): (Pick<Run, 'song' | 'notes' | 'held' | 'pressedAt' | 'combo'> & { time: number }) | null;
}

export function openBeat(ctx: PlayContext): PlayWindow {
  const shell = playShell(ctx, 'beat', ctx.spot.name);
  const stage = element('beat-stage', shell.body);
  const canvas = element('beat-canvas', stage, 'canvas') as HTMLCanvasElement;
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext('2d')!;
  const top = element('beat-top', stage);
  const songName = element('beat-song', top);
  const scoreText = element('beat-score', top);
  const judgeText = element('beat-judge', stage);
  const comboText = element('beat-combo', stage);
  const pads = element('beat-pads', stage);
  if (!TOUCH) KEY_NAMES.forEach((name, lane) => (element('beat-key', pads).textContent = name, void lane));
  const pick = element('beat-pick', stage);
  const result = element('beat-result', stage);
  result.hidden = true;

  let bests: Record<string, number> = {};
  let run: Run | null = null;
  let frame = 0;
  let pump = 0;
  let closed = false;
  sound.hush(true);

  // ---- 곡 고르기 ----
  const cards = new Map<string, HTMLElement>();
  for (const song of SONGS) {
    const card = element('beat-card', pick, 'button') as HTMLButtonElement;
    card.type = 'button';
    card.style.setProperty('--tint', song.tint);
    element('beat-card-name', card).textContent = song.name;
    element('beat-card-stars', card).textContent = '★'.repeat(song.level) + '☆'.repeat(3 - song.level);
    element('beat-card-bpm', card).textContent = `${song.bpm} BPM`;
    cards.set(song.id, element('beat-card-best', card));
    card.addEventListener('click', () => start(song));
  }
  const showBests = () => {
    for (const song of SONGS) cards.get(song.id)!.textContent = bests[song.id] ? `최고 ${comma(bests[song.id])}` : '';
  };
  void beatBests().then((got) => {
    if (closed || !got) return;
    bests = { ...got, ...Object.fromEntries(Object.entries(bests).filter(([id, v]) => v > (got[id] ?? 0))) };
    showBests();
  });

  // ---- 그리기 ----
  const laneX = (lane: number) => LEFT + lane * LANE_W;
  const drawBack = (t: number, song: Song | null) => {
    const sky = g.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#12122b');
    sky.addColorStop(0.7, '#1d1740');
    sky.addColorStop(1, '#2a1b4d');
    g.fillStyle = sky;
    g.fillRect(0, 0, W, H);
    // 박에 맞춰 숨 쉬는 빛
    const beat = song ? beatOf(song) : 0.6;
    const phase = ((t / beat) % 1 + 1) % 1;
    const pulse = t >= 0 ? (1 - phase) ** 2 : 0;
    for (let lane = 0; lane < LANES; lane++) {
      const x = laneX(lane);
      g.fillStyle = lane % 2 ? 'rgb(255 255 255 / 3%)' : 'rgb(255 255 255 / 6%)';
      g.fillRect(x, 0, LANE_W, H);
      const glow = g.createLinearGradient(0, HIT_Y - 120, 0, HIT_Y);
      glow.addColorStop(0, 'rgb(0 0 0 / 0%)');
      glow.addColorStop(1, COLORS[lane] + (pulse > 0.5 ? '30' : '1c'));
      g.fillStyle = glow;
      g.fillRect(x, HIT_Y - 120, LANE_W, 120);
    }
    g.fillStyle = '#0b0b1c';
    g.fillRect(0, 0, LEFT - 2, H);
    g.fillRect(W - LEFT + 2, 0, LEFT - 2, H);
    // 양옆 전구 줄: 박마다 번갈아 켜진다.
    const lit = Math.floor(t / beat);
    for (let i = 0; i < 12; i++) {
      const on = t >= 0 && (i + lit) % 2 === 0;
      g.fillStyle = on ? COLORS[(i + lit) % 4] : '#2c2c4a';
      g.fillRect(6, 14 + i * 24, 4, 4);
      g.fillRect(W - 10, 14 + i * 24, 4, 4);
    }
    g.fillStyle = '#3b3b66';
    for (let lane = 0; lane <= LANES; lane++) g.fillRect(laneX(lane) - (lane === LANES ? 1 : 0), 0, 1, H);
  };
  const drawPads = (r: Run | null, t: number) => {
    for (let lane = 0; lane < LANES; lane++) {
      const x = laneX(lane);
      const down = r ? r.held[lane] || t - r.pressedAt[lane] < 0.09 : false;
      g.fillStyle = down ? COLORS[lane] : DARK[lane];
      g.fillRect(x + 3, HIT_Y + 8, LANE_W - 6, H - HIT_Y - 14);
      g.fillStyle = down ? '#ffffff' : COLORS[lane];
      g.fillRect(x + 3, HIT_Y + 8, LANE_W - 6, 2);
      // 누르는 줄: 음표가 닿는 자리
      g.fillStyle = down ? '#ffffff' : COLORS[lane];
      g.fillRect(x + 2, HIT_Y - 1, LANE_W - 4, 2);
      g.fillStyle = COLORS[lane] + '55';
      g.fillRect(x + 2, HIT_Y - 6, LANE_W - 4, 5);
      g.fillRect(x + 2, HIT_Y + 1, LANE_W - 4, 4);
    }
  };
  const drawNote = (lane: number, y: number) => {
    const x = laneX(lane) + 4;
    const w = LANE_W - 8;
    g.fillStyle = COLORS[lane] + '44';
    g.fillRect(x - 2, y - 7, w + 4, 14);
    g.fillStyle = COLORS[lane];
    g.fillRect(x + 1, y - 5, w - 2, 10);
    g.fillRect(x, y - 4, w, 8);
    g.fillStyle = '#ffffff';
    g.fillRect(x + 2, y - 4, w - 4, 2);
    g.fillStyle = DARK[lane];
    g.fillRect(x + 2, y + 3, w - 4, 1);
  };
  const draw = (t: number) => {
    const r = run;
    drawBack(t, r?.song ?? null);
    drawPads(r, t);
    if (!r) return;
    const speed = HIT_Y / r.song.fall;
    for (const note of r.notes) {
      if (note.hit >= 0 && note.hit < 3) continue;
      const y = HIT_Y - (note.at - t) * speed;
      if (y < -10) break;
      if (y > H + 10) continue;
      if (note.hit === 3) g.globalAlpha = 0.3;
      drawNote(note.lane, Math.round(y));
      g.globalAlpha = 1;
    }
    r.sparks = r.sparks.filter((s) => t - s.at < 0.3);
    for (const s of r.sparks) {
      const k = (t - s.at) / 0.3;
      const cx = laneX(s.lane) + LANE_W / 2;
      const reach = 6 + k * 18;
      g.globalAlpha = 1 - k;
      g.fillStyle = s.grade === 0 ? '#ffffff' : COLORS[s.lane];
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        g.fillRect(Math.round(cx + Math.cos(a) * reach) - 1, Math.round(HIT_Y + Math.sin(a) * reach * 0.6) - 1, s.grade === 0 ? 3 : 2, s.grade === 0 ? 3 : 2);
      }
      g.fillRect(laneX(s.lane) + 2, HIT_Y - 2 - Math.round(k * 4), LANE_W - 4, 1);
      g.globalAlpha = 1;
    }
    // 곡이 간 만큼
    g.fillStyle = '#2c2c4a';
    g.fillRect(LEFT, 0, LANES * LANE_W, 2);
    g.fillStyle = r.song.tint;
    g.fillRect(LEFT, 0, Math.round(LANES * LANE_W * Math.min(1, Math.max(0, t / (r.length - 1.2)))), 2);
  };

  // ---- 판정 ----
  const showJudge = (r: Run, grade: number, t: number) => {
    r.judge = grade;
    r.judgeAt = t;
    judgeText.textContent = GRADES[grade];
    judgeText.style.color = GRADE_TINT[grade];
    judgeText.classList.remove('pop');
    void judgeText.offsetWidth;
    judgeText.classList.add('pop');
    comboText.textContent = r.combo >= 2 ? `${r.combo}` : '';
    scoreText.textContent = comma(r.score);
  };
  /** 지나간 음표를 놓침으로 넘긴다. */
  const sweep = (r: Run, t: number) => {
    for (let lane = 0; lane < LANES; lane++) {
      for (;;) {
        const note = nextIn(r, lane);
        if (!note || note.at >= t - WINDOWS[2]) break;
        note.hit = 3;
        r.counts[3]++;
        r.combo = 0;
        showJudge(r, 3, t);
      }
    }
  };
  const nextIn = (r: Run, lane: number): Live | undefined => {
    let i = r.heads[lane];
    while (i < r.notes.length && (r.notes[i].lane !== lane || r.notes[i].hit >= 0)) i++;
    r.heads[lane] = i;
    return r.notes[i];
  };
  /** 줄을 눌렀다(t는 곡의 때). 맞았으면 그 정도를 돌려준다. */
  const press = (lane: number, t: number) => {
    const r = run;
    if (!r || lane < 0 || lane >= LANES) return -1;
    r.pressedAt[lane] = t;
    sweep(r, t);
    const note = nextIn(r, lane);
    if (!note) return -1;
    const off = Math.abs(note.at - t);
    if (off > WINDOWS[2]) return -1;
    const grade = off <= WINDOWS[0] ? 0 : off <= WINDOWS[1] ? 1 : 2;
    note.hit = grade;
    r.counts[grade]++;
    r.combo++;
    r.best = Math.max(r.best, r.combo);
    r.score += POINTS[grade] + Math.min(r.combo, COMBO_CAP);
    if (!desk.wake) r.sparks.push({ lane, at: t, grade });
    if (r.out && r.bus) tick(r.out.ctx, r.out.tone, r.out.ctx.currentTime, note.note + 12, grade === 0 ? 0.1 : 0.06);
    // Schedule the sound before restarting the CSS animation forces layout.
    showJudge(r, grade, t);
    return grade;
  };

  // ---- 곡 돌리기 ----
  const now = (r: Run, ms?: number) => r.clock.at(ms) - r.startAt;
  const schedule = (r: Run) => {
    if (!r.out || !r.bus) return;
    const t = now(r);
    while (r.next < r.events.length && r.events[r.next].at < t + AHEAD) {
      const ev = r.events[r.next++];
      // 늦게 깨어났으면(탭이 가려졌다 돌아옴) 지난 소리는 버린다.
      if (ev.at > t - 0.05) ev.play(r.out.ctx, r.bus, r.startAt + Math.max(ev.at, t));
      if (ev.at < t) r.late++;
    }
  };
  const step = () => {
    const r = run;
    if (!r || closed) return null;
    // 소리 걸기는 따로 도는 시계가 맡지만, 그 시계가 밀릴 때를 대비해 그릴 때도 한 번 본다.
    schedule(r);
    const t = now(r);
    sweep(r, t);
    if (t >= r.length) {
      finish(r);
      return null;
    }
    return { time: t, song: r.song, notes: r.notes, held: r.held, pressedAt: r.pressedAt, combo: r.combo };
  };
  const desk: BeatDesk = { stage, span: 0, step };
  const loop = () => {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    const data = step();
    if (!data) return;
    draw(data.time);
    frame = requestAnimationFrame(loop);
  };
  const stopSound = (r: Run) => {
    window.clearInterval(pump);
    pump = 0;
    r.clock.stop();
    if (r.out && r.bus) {
      const bus = r.bus;
      bus.gain.cancelScheduledValues(r.out.ctx.currentTime);
      bus.gain.setTargetAtTime(0, r.out.ctx.currentTime, 0.04);
      window.setTimeout(() => bus.disconnect(), 400);
      r.bus = null;
    }
  };
  function start(song: Song) {
    if (run) return;
    const out = outlet();
    const clock = new SongClock(out?.ctx ?? null);
    let bus: GainNode | null = null;
    if (out) {
      bus = out.ctx.createGain();
      bus.gain.value = 0.8;
      bus.connect(out.music);
    }
    run = {
      song,
      notes: chartOf(song).map((n) => ({ ...n, hit: -1 })),
      clock,
      startAt: clock.at() + 0.25,
      out,
      bus,
      events: eventsOf(song),
      next: 0,
      heads: [0, 0, 0, 0],
      score: 0,
      combo: 0,
      best: 0,
      counts: [0, 0, 0, 0],
      sparks: [],
      held: [false, false, false, false],
      pressedAt: [-9, -9, -9, -9],
      judgeAt: -9,
      judge: 0,
      length: lengthOf(song),
      late: 0,
    };
    const r = run;
    pick.hidden = true;
    result.hidden = true;
    stage.classList.add('playing');
    songName.textContent = song.name;
    scoreText.textContent = '0';
    judgeText.textContent = '';
    comboText.textContent = '';
    schedule(r);
    pump = window.setInterval(() => schedule(r), PUMP_MS);
    if (desk.wake) desk.wake();
    else if (!frame) frame = requestAnimationFrame(loop);
  }
  function finish(r: Run) {
    if (run !== r) return;
    stopSound(r);
    run = null;
    stage.classList.remove('playing');
    judgeText.textContent = '';
    comboText.textContent = '';
    if (!desk.wake) draw(-1);
    const total = r.notes.length;
    const ratio = r.score / maxScore(total);
    const rank = ratio >= 0.95 ? 'S' : ratio >= 0.85 ? 'A' : ratio >= 0.7 ? 'B' : ratio >= 0.5 ? 'C' : 'D';
    const record = r.score > (bests[r.song.id] ?? 0);
    if (record) bests[r.song.id] = r.score;
    showBests();
    result.replaceChildren();
    result.hidden = false;
    result.style.setProperty('--tint', r.song.tint);
    element('beat-result-song', result).textContent = r.song.name;
    element(`beat-rank rank-${rank}`, result).textContent = rank;
    element('beat-result-score', result).textContent = comma(r.score);
    const bestLine = element(record && r.score > 0 ? 'beat-result-best new' : 'beat-result-best', result);
    bestLine.textContent = `최고 ${comma(bests[r.song.id] ?? 0)}`;
    const rows = element('beat-result-rows', result);
    const row = (name: string, value: number, tint: string) => {
      const line = element('beat-result-row', rows);
      const label = element('beat-result-name', line);
      label.textContent = name;
      label.style.color = tint;
      element('beat-result-value', line).textContent = `${value}`;
    };
    GRADES.forEach((name, i) => row(name, r.counts[i], GRADE_TINT[i]));
    row('이어 맞추기', r.best, '#f4ead2');
    const buttons = element('beat-result-buttons', result);
    const button = (text: string, fn: () => void, primary = false) => {
      const b = element(primary ? 'modal-button primary' : 'modal-button', buttons, 'button') as HTMLButtonElement;
      b.type = 'button';
      b.textContent = text;
      b.addEventListener('click', fn);
    };
    button('곡 고르기', () => {
      result.hidden = true;
      pick.hidden = false;
    });
    button('다시', () => start(r.song), true);
    ctx.done();
    if (record && r.score > 0) {
      void beatScore(r.song.id, r.score).then((best) => {
        if (best !== null && best > (bests[r.song.id] ?? 0)) bests[r.song.id] = best;
      });
    }
  }

  // ---- 입력 ----
  shell.keys((code, down, e) => {
    const lane = KEYS.indexOf(code as (typeof KEYS)[number]);
    if (lane < 0 || !run) return;
    run.held[lane] = down;
    if (down) press(lane, now(run, e.timeStamp));
  });
  const laneAt = (e: PointerEvent) => {
    if (desk.wake) return Math.min(LANES - 1, Math.max(0, Math.floor(((e.clientX - innerWidth / 2) / desk.span + .5) * LANES)));
    const box = canvas.getBoundingClientRect();
    const x = ((e.clientX - box.left) / box.width) * W;
    return Math.min(LANES - 1, Math.max(0, Math.floor((x - LEFT) / LANE_W)));
  };
  const touching = new Map<number, number>();
  stage.addEventListener('pointerdown', (e) => {
    if (!run || e.target instanceof HTMLButtonElement) return;
    e.preventDefault();
    const lane = laneAt(e);
    if (e.isTrusted) stage.setPointerCapture(e.pointerId);
    touching.set(e.pointerId, lane);
    run.held[lane] = true;
    press(lane, now(run, e.timeStamp));
  });
  const lift = (e: PointerEvent) => {
    const lane = touching.get(e.pointerId);
    touching.delete(e.pointerId);
    if (lane !== undefined && run && ![...touching.values()].includes(lane)) run.held[lane] = false;
  };
  stage.addEventListener('pointerup', lift);
  stage.addEventListener('pointercancel', lift);
  stage.addEventListener('lostpointercapture', lift);

  shell.onClose(() => {
    closed = true;
    if (frame) cancelAnimationFrame(frame);
    if (run) stopSound(run);
    run = null;
    sound.hush(false);
    if (import.meta.env.DEV) delete (window as unknown as Record<string, unknown>).__beat;
  });
  playView(ctx, shell, 'beat-stage', desk, () => {
    desk.wake = undefined;
    shell.body.append(stage);
    if (run) loop();
    else draw(-1);
  });
  showBests();

  // 개발 확인용: 자동 입력과 프레임 넘기기
  if (import.meta.env.DEV) {
    (window as unknown as Record<string, unknown>).__beat = {
      start: (id: string) => start(SONGS.find((s) => s.id === id)!),
      press,
      time: () => (run ? now(run) : null),
      state: () => (run ? { score: run.score, combo: run.combo, counts: run.counts, notes: run.notes.length, length: run.length, audio: !!run.out, next: run.next, late: run.late, held: [...run.held], drift: run.out ? run.clock.at() - run.out.ctx.currentTime : 0 } : null),
      chart: () => run?.notes.map((n) => [n.at, n.lane, n.hit]),
      frame: () => desk.wake ? desk.wake() : loop(),
      /** 시험에서 곡을 빨리 끝내려고 시작 때를 당긴다. */
      skip: (seconds: number) => run && (run.startAt -= seconds),
      bests: () => bests,
    };
  }
  return shell;
}
