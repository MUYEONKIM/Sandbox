import type Phaser from 'phaser';
import { spritePixels, spriteUrl, type SpriteName } from '../art/sprites';
import { depthOf, gridToWorld, viewDir } from '../iso';
import { outlet, tone, type Outlet, type Tone } from '../play/synth';
import { sound } from '../sound/engine';
import { propArt, propStrips } from './interiorTurn';
import { FAIR_MIRRORS as MIRRORS } from './rooms/fair';
import type { PlaySpot } from './plays';

/**
 * 놀이공원에서 누르면 그 자리에서 일어나는 일(2026-12-30): 성 안의 왕좌, 케이크, 갑옷, 태엽 인형, 거울, 왕관, 보물과 공원 구역마다 하나씩.
 * 보이기만 하는 일이라 서버에 남기지 않는다. 움직이는 것이 없을 때는 아무것도 그리지 않는다.
 */
export interface FunHost {
  scene: Phaser.Scene;
  texture(name: SpriteName): string;
  lift(x: number, y: number): number;
  keep(image: Phaser.GameObjects.Image): void;
  me(): { tile: { x: number; y: number }; sprite: Phaser.GameObjects.Image; facing: { dx: number; dy: number }; seated: boolean };
  sit(tile: { x: number; y: number }): void;
  above: number;
  scope(): void;
  picture(title: string, url: string): void;
}

type Image = Phaser.GameObjects.Image;
type Graphics = Phaser.GameObjects.Graphics;
const TAU = Math.PI * 2;
const TICK = 40;
const ROOM = 15;

/* ---------- 누르는 자리 ---------- */

let live: FairFun | null = null;
const cells = (x: number, y: number, w: number, d: number) => Array.from({ length: w * d }, (_, i) => [x + (i % w), y + Math.floor(i / w)] as const);
/** 방 안의 것: 좌표는 방 안 칸 */
const inside = (id: string, name: string, hint: string, x: number, y: number, w: number, d: number, stand: readonly [number, number], up: number, arg = 0): PlaySpot => ({
  id: `fair-${id}${arg || ''}`, kind: 'nook', name, hint, up, half: 10 + (w + d) * 6, cells: cells(x + ROOM, y + ROOM, w, d), stand: [stand[0] + ROOM, stand[1] + ROOM],
  run: () => live?.press(id, arg),
});
const outside = (id: string, name: string, hint: string, x: number, y: number, w: number, d: number, stand: readonly [number, number], up: number): PlaySpot => ({
  id: `fair-${id}`, kind: 'nook', name, hint, up, half: 10 + (w + d) * 6, cells: cells(x, y, w, d), stand, run: () => live?.press(id, 0),
});

const ARMORS = [9, 14, 19, 24].flatMap((x) => [[x, 8], [x, 16]] as const);

export const FAIR_FUN: Readonly<Record<string, readonly PlaySpot[]>> = {
  fair_castle: [
    inside('throne', '왕좌', '앉기', 2, 11, 3, 3, [5, 12], 136),
    inside('cake', '케이크', '촛불', 20, 18, 3, 3, [21, 21], 128),
    ...ARMORS.map(([x, y], i) => inside('armor', i ? '' : '갑옷', '경례', x, y, 1, 1, [x, y === 8 ? 9 : 15], 76, i)),
    inside('feast', '연회상', '건배', 9, 18, 8, 2, [17, 18], 92),
  ],
  fair_ball: [
    inside('dolls', '태엽 인형', '태엽 감기', 10, 1, 2, 2, [10, 3], 92),
    inside('light', '조명', '빛 바꾸기', 14, 2, 1, 1, [14, 3], 44),
  ],
  fair_mirror: MIRRORS.map(([x, y], i) => inside('mirror', '', '비추기', x, y, 3, 1, [x + 1, y + 1], 108, i)),
  fair_treasure: [
    inside('crown', '왕관', '써 보기', 8, 8, 1, 1, [8, 9], 74),
    inside('gems', '보석', '두드리기', 1, 4, 3, 1, [2, 5], 58),
    inside('map', '옛 지도', '펼치기', 13, 3, 3, 1, [14, 4], 58),
    inside('chest', '보물 상자', '뒤적이기', 14, 11, 2, 2, [14, 13], 70),
    inside('globe', '별 지구본', '돌리기', 2, 7, 1, 1, [2, 8], 54),
  ],
  fair_tower: [
    inside('scope', '망원경', '공원 보기', 2, 2, 1, 1, [2, 3], 70), inside('scope', '', '공원 보기', 12, 2, 1, 1, [12, 3], 70, 1),
    inside('bell', '성의 종', '울리기', 13, 8, 1, 1, [12, 8], 58),
  ],
  fairgate: [
    outside('balloon', '풍선', '날리기', 58, 72, 2, 1, [58, 73], 74),
    outside('hammer', '힘자랑 종', '치기', 24, 51, 2, 1, [25, 52], 96),
    outside('squirt', '물총 과녁', '쏘기', 76, 35, 2, 2, [77, 37], 84),
    outside('plane', '종이비행기', '날리기', 59, 14, 2, 1, [59, 15], 44),
    outside('bolt', '번개 구슬', '손대기', 74, 81, 2, 2, [74, 83], 92),
    outside('well', '우물', '들여다보기', 22, 77, 2, 2, [23, 79], 74),
    outside('bubble', '비눗방울', '불기', 78, 55, 1, 1, [78, 56], 58),
  ],
};

/** 앉으면 나팔이 울리는 칸(방 안) */
const THRONE = { x: 4 + ROOM, y: 12 + ROOM };

/* ---------- 소리 ---------- */

type Note = readonly [beat: number, note: number, dur?: number];
/** 음을 한 줄로 이어 울린다. 돌려준 것을 부르면 부드럽게 멎는다. */
function ring(notes: readonly Note[], step: number, voice: Partial<Tone>, where: 'tone' | 'music' = 'tone'): (() => void) | undefined {
  const out: Outlet | null = outlet();
  if (!out) return;
  const { ctx } = out, bus = ctx.createGain(), from = ctx.currentTime + 0.04;
  bus.connect(out[where]);
  let end = 0;
  for (const [beat, note, dur = 1] of notes) {
    tone(ctx, bus, { type: 'triangle', gain: 0.1, release: 0.3, ...voice, note, at: from + beat * step, dur: dur * step });
    end = Math.max(end, (beat + dur) * step);
  }
  const free = window.setTimeout(() => bus.disconnect(), (end + 1.5) * 1000);
  return () => {
    window.clearTimeout(free);
    bus.gain.setTargetAtTime(0, ctx.currentTime, 0.12);
    window.setTimeout(() => bus.disconnect(), 900);
  };
}
const chord = (beat: number, dur: number, ...notes: number[]): Note[] => notes.map((n) => [beat, n, dur]);
const FANFARE: Note[] = [[0, 67, 0.6], [1, 67, 0.5], [1.5, 67, 0.5], ...chord(2, 1.6, 60, 67, 72), [4, 71, 0.6], [5, 72, 0.6], ...chord(6, 3.6, 60, 67, 72, 76)];
/** 태엽 인형의 왈츠: 우리가 지은 열여섯 마디 */
const BASS = [53, 58, 48, 53, 50, 55, 48, 53, 58, 53, 55, 48, 53, 58, 48, 53];
const THIRD = [4, 4, 4, 4, 3, 3, 4, 4, 4, 4, 3, 4, 4, 4, 4, 4];
const TUNE = [
  [77, 81, 84], [82, 0, 79], [76, 79, 82], [81, 0, 77], [74, 77, 81], [79, 0, 74], [76, 74, 72], [77, 0, 0],
  [82, 86, 84], [81, 0, 77], [79, 82, 81], [79, 0, 76], [77, 81, 84], [86, 0, 82], [84, 79, 76], [77, 0, 0],
];
const WALTZ: Note[] = TUNE.flatMap((bar, i) => [
  [i * 3, BASS[i], 1.2] as Note,
  ...chord(i * 3 + 1, 0.4, BASS[i] + 12 + THIRD[i], BASS[i] + 19), ...chord(i * 3 + 2, 0.4, BASS[i] + 12 + THIRD[i], BASS[i] + 19),
  ...bar.flatMap((n, j): Note[] => (n ? [[i * 3 + j, n, 0.8]] : [])),
]);
const BEAT = 0.4;
const WALTZ_MS = 48 * BEAT * 1000;

/* ---------- 흩날리는 것 ---------- */

type Kind = 'petal' | 'spark' | 'drop' | 'coin' | 'smoke' | 'bat' | 'dove' | 'bubble' | 'balloon' | 'plane' | 'ring';
interface Bit { kind: Kind; x: number; y: number; vx: number; vy: number; g: number; age: number; life: number; color: number; size: number; n: number }
const PETALS = [0xf6a0b5, 0xffd3dc, 0xe8637f, 0xfff1d0];
const GEMS = [0x65e0ff, 0xff7a9c, 0xffe07a, 0x9affa8, 0xc9a2ff];
const random = (a: number, b: number) => a + Math.random() * (b - a);

/* ---------- 거울 ---------- */

const REFLECT = ['길쭉', '납작', '거꾸로', '여럿', '커다랗게', '물결', '그림자', '조그맣게'] as const;
interface Glass { parts: Image[]; flip: boolean; canvas: HTMLCanvasElement; key: string; mode: number; seen: string; trail: string[] }

// 그림 차례는 시종, 안내인, 손님 둘, 기사, 화가, 악사 셋, 무도회 손님 셋.
// 마지막 수는 춤추는 짝의 왼쪽과 오른쪽. 맵의 사람 목록과 충돌 판정에 넣지 않는다.
type Visitor = readonly [frame: number, x: number, y: number, pair?: number];
const COURT: Record<string, Visitor[]> = {
  fair_castle: [[0, 16, 22], [1, 26, 9], [2, 7, 21], [3, 5, 22], [0, 10, 5], [2, 22, 5], [3, 20, 7]],
  fair_ball: [[6, 2, 8], [7, 1, 10], [8, 2, 12], [9, 19, 6, -1], [10, 19, 6, 1], [9, 19, 14, -1], [11, 19, 14, 1]],
  fair_mirror: [[3, 1.8, 5.6], [2, 15, 13]],
  fair_treasure: [[4, 5, 4], [4, 12, 4]],
  fair_tower: [[5, 8, 1]],
};

export class FairFun {
  private court: { spec: Visitor; body: Image; x: number; y: number }[] = [];
  private courtTick = -1;
  private map = '';
  private g: Graphics | null = null;
  private bits: Bit[] = [];
  private tick = -1;
  private jobs: { until: number; every: number; next: number; run(): void }[] = [];
  private quiet: (() => void)[] = [];
  private timers: number[] = [];
  private arches: Image[] = [];
  private armors: Image[] = [];
  private salute = -1e9;
  private lamps: Image[] = [];
  private flames: Graphics | null = null;
  private lit = true;
  private dolls: Image[] = [];
  private wound = -1e9;
  private spun = false;
  private mood = 0;
  private veil: Graphics | null = null;
  private pools: Graphics | null = null;
  private glasses: Glass[] = [];
  private crown: Image | null = null;
  private worn: Image | null = null;
  private heads = new Map<string, number>();
  private throned = false;
  private discs: Image[] = [];
  private down = 0;
  private swing = 0;
  private score: Phaser.GameObjects.Text | null = null;

  constructor(private readonly host: FunHost) {}

  enter(map: string) {
    this.leave();
    if (!FAIR_FUN[map]) return;
    this.map = map;
    live = this;
    this.court = (COURT[map] ?? []).map((spec) => {
      const body = this.add('city/fc-court');
      const frame = String(spec[0]);
      if (!body.texture.has(frame)) body.texture.add(frame, 0, spec[0] % 6 * 36, Math.floor(spec[0] / 6) * 48, 36, 48);
      body.setFrame(frame);
      return { spec, body, x: 0, y: 0 };
    });
    if (map === 'fair_castle') {
      this.arches = [this.add('city/fc-stars'), this.add('city/fc-ascent')];
      this.armors = ARMORS.map(() => this.add('city/fc-armor'));
      this.lamps = [0, 1].map(() => this.add('city/fc-chandelier'));
      this.flames = this.draw();
    } else if (map === 'fair_ball') {
      this.lamps = [this.add('city/fc-chandelier')];
      this.dolls = Array.from({ length: 16 }, (_, i) => this.add(`city/fc-doll-${'abcd'[(i >> 1) % 2 * 2 + (i % 2)]}` as SpriteName));
    } else if (map === 'fair_mirror') this.glasses = MIRRORS.map((_, i) => this.glass(i));
    else if (map === 'fair_treasure') this.crown = this.add('city/fc-crown');
    else if (map === 'fairgate') this.discs = [0, 1, 2, 3, 4].map(() => this.disc());
    this.relayout();
  }

  leave() {
    if (live === this) live = null;
    for (const stop of this.quiet) stop();
    for (const t of this.timers) window.clearTimeout(t);
    for (const g of [this.g, this.flames, this.veil, this.pools, this.score]) g?.destroy();
    for (const { parts, key } of this.glasses) {
      for (const image of parts) image.destroy();
      this.host.scene.textures.remove(key);
    }
    this.worn?.destroy();
    this.map = '';
    this.g = this.flames = this.veil = this.pools = null;
    this.crown = this.worn = this.score = null;
    this.arches = this.armors = this.lamps = this.dolls = this.discs = [];
    this.court = [];
    this.glasses = [];
    this.bits = [];
    this.jobs = [];
    this.quiet = [];
    this.timers = [];
    this.salute = this.wound = -1e9;
    this.lit = true;
    this.spun = this.throned = false;
    this.mood = this.down = this.swing = 0;
    this.tick = -1;
  }

  private add(name: SpriteName) {
    const image = this.host.scene.add.image(0, 0, this.host.texture(name)).setOrigin(0.5, 1);
    this.host.keep(image);
    return image;
  }

  private draw(depth = this.host.above) {
    return this.host.scene.add.graphics().setDepth(depth);
  }

  /** 발자리 w×d의 앞 꼭짓점에 그림을 세운다(소품과 같은 자리). */
  private place(image: Image, name: SpriteName, x: number, y: number, w = 1, d = 1, off = 1) {
    const art = propArt(name, w, d);
    const p = gridToWorld(x + w / 2, y + d / 2);
    image.setTexture(this.host.texture(art.name)).setFlipX(art.flip)
      .setPosition(Math.round(p.x), Math.round(p.y + (w + d) * 4 - this.host.lift(Math.floor(x), Math.floor(y))))
      .setDepth(depthOf(x + (w - 1) / 2, y + (d - 1) / 2) + off);
    return art;
  }

  /** 화면을 돌렸다: 세워 둔 그림의 자리와 방향을 다시 고른다. */
  relayout() {
    if (!this.map) return;
    this.bits = [];
    this.g?.clear();
    this.courtTick = -1;
    for (const guest of this.court) {
      const { spec: [frame, x, y], body } = guest;
      const at = this.spot(x + 0.5, y + 0.5);
      guest.x = at.x;
      guest.y = at.y;
      const face = this.map === 'fair_mirror' ? viewDir(0, -1) : viewDir(frame === 3 || frame === 1 ? -1 : 1, 0);
      body.setPosition(at.x, at.y).setDepth(depthOf(x + ROOM, y + ROOM) + 1).setFlipX(face.dx > face.dy);
    }
    // 계단 뒤의 아치. 앞쪽으로 돌아와도 고리가 아치 위에 보이게 한다.
    this.arches.forEach((image, i) => {
      const x = 12 + i * 3;
      const at = this.spot(x + 0.5, 0.5);
      const side = viewDir(0, -1);
      image.setFlipX(side.dx !== 0).setPosition(at.x, at.y + image.width / 4)
        .setDepth(Math.min(depthOf(x + ROOM, ROOM), depthOf(x + ROOM, ROOM + 3)) - 1);
    });
    ARMORS.forEach(([x, y], i) => this.armors[i] && this.place(this.armors[i], 'city/fc-armor', x + ROOM, y + ROOM));
    this.lamps.forEach((lamp, i) => {
      const [x, y] = this.map === 'fair_ball' ? [11, 10] : [[9, 16], [16, 16]][i];
      const p = gridToWorld(x + ROOM, y + ROOM);
      lamp.setScale(this.map === 'fair_ball' ? 1 : 0.82).setPosition(p.x, p.y - (this.map === 'fair_ball' ? 104 : 148)).setDepth(this.host.above - 0.1);
    });
    if (this.crown) this.place(this.crown, this.worn ? 'city/fc-plinth' : 'city/fc-crown', 8 + ROOM, 8 + ROOM);
    this.glasses.forEach((glass, i) => {
      const [x, y] = MIRRORS[i];
      const art = this.art('city/fc-mirror', 3, 1), texture = this.host.scene.textures.get(glass.key);
      // 거울 소품과 같은 세로 띠로 나눠야 앞에 선 사람과 앞뒤가 맞는다.
      const strips = art.name.endsWith('-back') ? [] : propStrips({ sprite: 'city/fc-mirror', x: x + ROOM, y: y + ROOM, w: 3, d: 1 }, art);
      for (const image of glass.parts) image.setVisible(false);
      strips.forEach((s, j) => {
        const sx = s.flip ? glass.canvas.width - s.sx - s.width : s.sx, frame = `${sx}-${s.width}`;
        if (!texture.has(frame)) texture.add(frame, 0, sx, 0, s.width, s.height);
        const image = (glass.parts[j] ??= this.host.scene.add.image(0, 0, glass.key).setOrigin(0, 0));
        image.setFrame(frame).setPosition(s.x, s.y).setDepth(s.depth + 0.5).setVisible(true);
      });
      glass.flip = art.flip;
      glass.seen = '';
    });
    this.tick = -1;
    if (this.dolls.length) this.waltz(this.host.scene.time.now);
    this.flame();
    this.targets();
  }

  press(id: string, n: number) {
    const now = this.host.scene.time.now;
    const act: Record<string, () => void> = {
      throne: () => this.host.sit(THRONE),
      cake: () => this.cake(),
      armor: () => {
        this.salute = now;
        this.order = [...ARMORS.keys()].sort((a, b) => this.gap(n, a) - this.gap(n, b));
        ARMORS.forEach((_, i) => this.later(i * 130, () => sound.play('run_halberd')));
      },
      feast: () => {
        ring([[0, 84, 0.3], [0.25, 91, 1.2], [1.2, 88, 0.3], [1.4, 95, 1.4]], 0.3, { type: 'sine', gain: 0.09, release: 0.6 });
        const at = this.spot(13, 19, 48);
        for (let i = 0; i < 26; i++) this.bit('spark', at.x + random(-60, 60), at.y + random(-24, 24), { vy: -20, life: 0.9, color: 0xffeeb0 });
      },
      dolls: () => this.wind(now),
      light: () => {
        this.mood = (this.mood + 1) % MOODS.length;
        ring([[0, 72 + this.mood * 3], [1, 79 + this.mood * 3]], 0.12, { type: 'sine' });
        this.shade();
      },
      mirror: () => {
        const glass = this.glasses[n];
        glass.mode = (glass.mode + 1) % REFLECT.length;
        glass.seen = '';
        sound.play('run_glint');
        const [x, y] = MIRRORS[n], at = this.spot(x + 1.5, y + 0.5, 60);
        for (let i = 0; i < 12; i++) this.bit('spark', at.x + random(-18, 18), at.y + random(-30, 30), { life: 0.5, color: 0xffffff });
      },
      crown: () => this.wear(),
      gems: () => {
        const base = [72, 74, 76, 79, 81][Math.floor(Math.random() * 5)];
        ring([[0, base], [1, base + 7], [2, base + 12], [3, base + 16, 3]], 0.11, { type: 'sine', gain: 0.1, release: 0.9 });
        const at = this.spot(2.5, 4.5, 34);
        for (let i = 0; i < 30; i++) this.bit('spark', at.x + random(-26, 26), at.y + random(-14, 14), { vx: random(-24, 24), vy: random(-50, -10), life: random(0.6, 1.3), color: GEMS[i % 5], size: 2 });
      },
      map: () => {
        sound.play('paper');
        void oldMap().then((url) => this.map && this.host.picture('옛 지도', url));
      },
      chest: () => {
        sound.play('run_coin');
        const at = this.spot(15, 12, 40);
        this.every(900, 60, () => { for (let i = 0; i < 4; i++) this.bit('coin', at.x + random(-10, 10), at.y, { vx: random(-60, 60), vy: random(-190, -110), g: 420, life: 1.15, color: i % 3 ? 0xffd24a : GEMS[Math.floor(Math.random() * 5)] }); });
      },
      globe: () => {
        ring([[0, 76], [1, 83], [2, 80], [3, 88, 2]], 0.16, { type: 'sine', gain: 0.07, release: 0.8 });
        const at = this.spot(2.5, 7.5, 34);
        this.every(1500, 40, () => {
          const a = now + this.host.scene.time.now / 160;
          this.bit('spark', at.x + Math.cos(a) * 24, at.y + Math.sin(a) * 9, { life: 0.7, color: 0xffe9a0, vy: -6 });
        });
      },
      scope: () => this.host.scope(),
      bell: () => {
        sound.play('town_bell');
        const at = this.spot(13.5, 8.5, 40);
        this.every(1300, 420, () => this.bit('ring', at.x, at.y, { life: 1.1, color: 0xffe28a }));
        const from = this.spot(-1, 15, 20);
        this.later(300, () => { for (let i = 0; i < 12; i++) this.bit('dove', from.x + random(-40, 40), from.y + random(-20, 60), { vx: random(90, 150), vy: random(-70, -38), life: 4.5, n: i, color: 0xffffff }); });
      },
      balloon: () => {
        sound.play('run_pop');
        const at = this.at(58, 72, 52);
        for (let i = 0; i < 5; i++) this.bit('balloon', at.x + random(-16, 16), at.y + random(-6, 6), { vx: random(-7, 9), vy: random(-52, -34), life: 7, color: [0xe84d4d, 0xffc93e, 0x49b8d8, 0xf58fb5, 0x7bc86b][i], n: i });
      },
      hammer: () => this.strike(now),
      squirt: () => this.squirt(),
      plane: () => {
        sound.play('paper');
        const at = this.at(59, 14, 26);
        this.bit('plane', at.x, at.y, { vx: random(70, 110), vy: random(-30, -16), g: 11, life: 6, color: 0xffffff, n: Math.random() * 9 });
      },
      bolt: () => {
        sound.play('run_strike');
        this.sparkle = now + 1500;
        this.every(1500, 70, () => {
          const at = this.at(74.5, 81.5, 62);
          this.bit('spark', at.x + random(-40, 40), at.y + random(-34, 30), { life: 0.35, color: 0x9ce8ff });
        });
      },
      well: () => {
        ring([[0, 50], [1, 45, 2]], 0.22, { type: 'sine', gain: 0.13, lowpass: 600 });
        const at = this.at(23, 78, 30);
        this.later(350, () => { for (let i = 0; i < 14; i++) this.bit('bat', at.x + random(-10, 10), at.y + random(-6, 6), { vx: random(-70, 70), vy: random(-95, -40), life: 3.4, color: 0x2a1d3a, n: i }); });
      },
      bubble: () => {
        sound.play('run_bubble');
        const at = this.at(78, 55, 44);
        this.every(4200, 110, () => this.bit('bubble', at.x + random(-6, 6), at.y, { vx: random(-26, 26), vy: random(-34, -14), life: random(2.4, 4), size: random(2, 7), color: 0xd8f6ff, n: Math.random() * 9 }));
      },
    };
    act[id]?.();
  }

  private order: number[] = [];
  private sparkle = 0;
  private gap(a: number, b: number) {
    return Math.abs(ARMORS[a][0] - ARMORS[b][0]) + Math.abs(ARMORS[a][1] - ARMORS[b][1]) / 4;
  }

  /** 방 안 칸 점(소수)의 화면 자리. up은 바닥에서 위로 px */
  private spot(x: number, y: number, up = 0) {
    const p = gridToWorld(x + ROOM, y + ROOM);
    return { x: p.x, y: p.y - up };
  }

  private at(x: number, y: number, up = 0) {
    const p = gridToWorld(x + 0.5, y + 0.5);
    return { x: p.x, y: p.y - up - this.host.lift(Math.floor(x), Math.floor(y)) };
  }

  private bit(kind: Kind, x: number, y: number, o: Partial<Bit>) {
    if (this.bits.length > 260) return;
    this.bits.push({ kind, x, y, vx: 0, vy: 0, g: 0, age: 0, life: 1, color: 0xffffff, size: 2, n: 0, ...o });
  }

  private every(ms: number, every: number, run: () => void) {
    const now = this.host.scene.time.now;
    if (this.jobs.length < 6) this.jobs.push({ until: now + ms, every, next: now, run });
  }

  private later(ms: number, run: () => void) {
    this.timers.push(window.setTimeout(run, ms));
  }

  private play(stop: (() => void) | undefined) {
    if (stop) this.quiet.push(stop);
  }

  /* ---------- 큰 홀 ---------- */

  private fanfare() {
    this.play(ring(FANFARE, 0.17, { type: 'sawtooth', gain: 0.05, lowpass: 2400, attack: 0.02, release: 0.18, detune: 6 }));
    this.salute = this.host.scene.time.now;
    this.order = [...ARMORS.keys()];
    // 홀의 바닥 칸마다 천장 높이에서 내려앉는다. 방 밖에는 날리지 않는다.
    const fall = (from: number) => {
      const at = this.spot(random(1, 29), random(1, 25)), vy = random(30, 52);
      this.bit('petal', at.x, at.y - from, { vx: random(-8, 8), vy, life: from / vy, color: PETALS[Math.floor(Math.random() * 4)], n: Math.random() * 9 });
    };
    // 첫 꽃잎은 홀 곳곳에서 바로 보인다.
    for (let i = 0; i < 70; i++) fall(random(20, 96));
    this.every(9000, 26, () => fall(96));
  }

  private cake() {
    this.lit = !this.lit;
    if (this.lit) ring([[0, 76], [1, 79], [2, 84, 2]], 0.13, { type: 'sine' });
    else {
      sound.play('run_pop');
      const at = this.spot(21.5, 19.5, 0);
      for (const [x, y] of CANDLES) this.bit('smoke', at.x + x, at.y + y, { vx: random(-5, 5), vy: -22, life: 1.4, color: 0xd8d2cc, size: 3 });
      for (let i = 0; i < 40; i++) this.bit('petal', at.x + random(-20, 20), at.y - 120, { vx: random(-90, 90), vy: random(-120, -30), g: 160, life: 1.9, color: [...PETALS, ...GEMS][i % 9], n: i });
    }
    this.flame();
  }

  /** 케이크 촛불: 켜고 끌 때만 다시 그린다. */
  private flame() {
    const g = this.flames?.clear().setDepth(depthOf(21 + ROOM, 19 + ROOM) + 2);
    if (!g || !this.lit) return;
    const at = this.spot(21.5, 19.5, 0);
    for (const [x, y] of CANDLES) {
      const px = Math.round(at.x + x), py = Math.round(at.y + y);
      g.fillStyle(0xfff6e0).fillRect(px - 1, py, 2, 6).fillStyle(0xff9a3c).fillRect(px - 1, py - 4, 2, 4).fillStyle(0xfff2a0).fillRect(px - 1, py - 3, 1, 2);
      g.fillStyle(0xffd070, 0.22).fillCircle(px, py - 2, 6);
    }
  }

  /* ---------- 무도회장 ---------- */

  private wind(now: number) {
    this.quiet.forEach((stop) => stop());
    this.quiet = [];
    this.wound = now;
    this.play(ring(WALTZ, BEAT, { type: 'sine', gain: 0.075, release: 0.5, detune: 4 }, 'tone'));
    const at = this.spot(12.4, 1.6, 44);
    for (let i = 0; i < 10; i++) this.bit('spark', at.x + random(-8, 8), at.y + random(-8, 8), { vy: -16, life: 0.6, color: 0xffe9a0 });
  }

  /** 여덟 쌍: 안쪽 셋, 바깥쪽 다섯. 가운데 원은 비워 둔다. */
  private waltz(now: number) {
    const t = now - this.wound, on = t >= 0 && t < WALTZ_MS;
    // 태엽이 풀리듯 끝에서 느려진다.
    const run = on ? Math.min(t, WALTZ_MS - 2600) / 1000 + Math.max(0, 2.6 - (WALTZ_MS - t) / 1000) * 0.45 : 0;
    const sway = on ? Math.floor(t / (BEAT * 1000)) % 3 : 1;
    for (let i = 0; i < 8; i++) {
      const inner = i < 3, r = inner ? 3.3 : 5.9;
      const a = (inner ? i / 3 : (i - 3) / 5) * TAU + run * (inner ? 0.42 : -0.3);
      const cx = 11 + Math.cos(a) * r, cy = 10 + Math.sin(a) * r;
      const b = i + run * 1.9;
      for (const s of [0, 1]) {
        const sign = s ? -1 : 1;
        const x = cx + Math.cos(b) * 0.52 * sign, y = cy + Math.sin(b) * 0.52 * sign;
        // 서로 마주 본다. 화면 위쪽을 보는 인형은 뒷모습이다.
        const dir = viewDir(-Math.cos(b) * sign, -Math.sin(b) * sign);
        const name = `city/fc-doll-${'abcd'[(i % 2) * 2 + s]}${dir.dx + dir.dy < 0 ? '-back' : ''}` as SpriteName;
        const p = this.spot(x, y, sway === 0 ? 2 : 0), image = this.dolls[i * 2 + s];
        const key = this.host.texture(name);
        if (image.texture.key !== key) image.setTexture(key);
        image.setFlipX(dir.dx > dir.dy).setPosition(Math.round(p.x), Math.round(p.y) + 6).setDepth(depthOf(x + ROOM - 0.5, y + ROOM - 0.5) + 2);
      }
    }
    return on;
  }

  /** 무도회장의 빛: 색 덮개 한 장과 바닥을 도는 빛 여섯 */
  private shade() {
    const { scene } = this.host, mood = MOODS[this.mood];
    this.veil ??= this.draw(this.host.above - 0.05).setScrollFactor(0).setBlendMode(2);
    this.veil.clear();
    if (mood) {
      // 곱하기로 어둡게. 화면 배율과 상관없이 덮는다.
      const { width, height } = scene.scale;
      this.veil.fillStyle(mood.veil).fillRect(-width, -height, width * 3, height * 3);
    }
    this.pools ??= this.draw(this.host.above).setBlendMode(1);
    this.pools.clear();
  }

  private pool(now: number) {
    const mood = MOODS[this.mood], g = this.pools;
    if (!mood || !g) return;
    g.clear();
    for (let i = 0; i < 7; i++) {
      const a = now / 2600 + i * 0.9, r = 3 + (i % 3) * 2.2;
      const p = this.spot(11 + Math.cos(a * (i % 2 ? 1 : -0.8)) * r, 10 + Math.sin(a) * r);
      g.fillStyle(mood.lights[i % mood.lights.length], 0.16).fillEllipse(p.x, p.y, 84, 42).fillEllipse(p.x, p.y, 58, 29);
    }
  }

  /* ---------- 거울의 방 ---------- */

  private glass(i: number): Glass {
    const key = `fair-glass-${i}`;
    const { textures } = this.host.scene;
    if (textures.exists(key)) textures.remove(key);
    const { width, height } = spritePixels('city/fc-mirror');
    const texture = textures.createCanvas(key, width, height)!;
    return { parts: [], flip: false, canvas: texture.canvas, key, mode: i, seen: '', trail: [] };
  }

  private reflect() {
    const { tile, sprite, facing } = this.host.me();
    this.glasses.forEach((glass, i) => {
      if (!glass.parts[0]?.visible) return;
      const [mx, my] = MIRRORS[i];
      const dx = tile.x - ROOM - mx - 1, dy = tile.y - ROOM - my;
      const near = dy >= 1 && dy <= 4 && Math.abs(dx) <= 2;
      // 거울 속은 앞뒤가 뒤집힌다.
      const dir = viewDir(facing.dx, -facing.dy);
      const own = sprite.frame.name, pose = own.replace(/^[bf]-/, dir.dx + dir.dy < 0 ? 'b-' : 'f-');
      const frame = near ? (sprite.texture.has(pose) ? pose : own) : '';
      glass.trail.push(frame);
      if (glass.trail.length > 12) glass.trail.shift();
      const flip = dir.dx > dir.dy, wave = glass.mode === 5 && near ? Math.floor(this.host.scene.time.now / 120) : 0;
      // 손님 앞의 두 거울은 내가 비켜나면 손님을 다시 비춘다.
      const visitor = !near && (i === 0 || i === 5) ? this.court[i === 0 ? 0 : 1].body : null;
      const seen = visitor ? 'guest' : frame && [frame, flip, dx, dy, glass.mode, wave, sprite.texture.key].join();
      if (seen === glass.seen) return;
      glass.seen = seen;
      const c = glass.canvas.getContext('2d')!, { width, height } = glass.canvas;
      c.globalCompositeOperation = 'source-over';
      c.clearRect(0, 0, width, height);
      if (visitor) {
        const f = visitor.frame;
        c.globalAlpha = 0.68;
        c.imageSmoothingEnabled = false;
        c.drawImage(f.source.image as CanvasImageSource, f.cutX, f.cutY, f.cutWidth, f.cutHeight, 14, 29, 32, 43);
        c.globalAlpha = 1;
        c.globalCompositeOperation = 'destination-in';
        c.drawImage(glassMask(glass.flip), 0, 0);
      } else if (frame) {
        const f = sprite.texture.get(frame), w = f.cutWidth, h = f.cutHeight;
        const source = f.source.image as CanvasImageSource;
        c.imageSmoothingEnabled = false;
        // 유리 가운데의 발 자리. 옆으로 비켜 서면 거울 면을 따라 옮겨 간다.
        const foot = { x: 31 + dx * 9, y: 82 + dx * 4.5 - (dy - 1) * 5 };
        const put = (x: number, y: number, sx: number, sy: number) => {
          c.save();
          c.translate(Math.round(x), Math.round(y));
          c.scale(sx * (flip ? -1 : 1), sy);
          c.drawImage(source, f.cutX, f.cutY, w, h, -w / 2, -h + 1, w, h);
          c.restore();
        };
        const { x, y } = foot;
        if (glass.mode === 0) put(x, y, 0.62, 1.5);
        else if (glass.mode === 1) put(x, y, 1.5, 0.52);
        else if (glass.mode === 2) put(x, y - 40, 1, -1);
        else if (glass.mode === 3) for (const [ox, oy, s] of [[-9, -32, 0.6], [9, -26, 0.6], [-11, -12, 0.75], [11, -6, 0.75], [0, 0, 0.95]]) put(x + ox, y + oy, s, s);
        else if (glass.mode === 4) put(x, y + 26, 2.1, 2.1);
        else if (glass.mode === 5) {
          for (let row = 0; row < h; row++) c.drawImage(source, f.cutX, f.cutY + row, w, 1, Math.round(x - w / 2 + Math.sin(row / 3.2 + wave) * 3), Math.round(y - h + 1 + row), w, 1);
        } else if (glass.mode === 6) {
          put(x, y, 1.1, 1.1);
          c.globalCompositeOperation = 'source-atop';
          const shine = c.createLinearGradient(0, 20, 0, 90);
          ['#ff6f91', '#ffd166', '#5fe0a6', '#5aa9ff', '#b07cff'].forEach((color, j) => shine.addColorStop(j / 4, color));
          c.fillStyle = shine;
          c.fillRect(0, 0, width, height);
        } else put(x, y - 10, 0.45, 0.45);
        c.globalCompositeOperation = 'destination-in';
        c.drawImage(glassMask(glass.flip), 0, 0);
      }
      (this.host.scene.textures.get(glass.key) as Phaser.Textures.CanvasTexture).refresh();
    });
  }

  private art(name: SpriteName, w: number, d: number) {
    return propArt(name, w, d);
  }

  /* ---------- 보물의 방 ---------- */

  private wear() {
    if (!this.crown) return;
    sound.play('run_glint');
    if (this.worn) {
      this.worn.destroy();
      this.worn = null;
    } else {
      this.worn = this.host.scene.add.image(0, 0, this.host.texture('city/fc-crown-worn')).setOrigin(0.5, 1);
      ring([[0, 72], [1, 76], [2, 79], [3, 84, 3]], 0.12, { gain: 0.08 });
    }
    this.place(this.crown, this.worn ? 'city/fc-plinth' : 'city/fc-crown', 8 + ROOM, 8 + ROOM);
  }

  /** 지금 그림 칸에서 머리 꼭대기가 위에서 몇 px인지 */
  private headTop(sprite: Image) {
    const f = sprite.frame, key = `${sprite.texture.key}:${f.name}`;
    let top = this.heads.get(key);
    if (top !== undefined) return top;
    const c = document.createElement('canvas');
    c.width = f.cutWidth;
    c.height = f.cutHeight;
    const ctx = c.getContext('2d')!;
    ctx.drawImage(f.source.image as CanvasImageSource, f.cutX, f.cutY, c.width, c.height, 0, 0, c.width, c.height);
    const { data } = ctx.getImageData(0, 0, c.width, c.height);
    const first = data.findIndex((v, i) => i % 4 === 3 && v > 128);
    top = first < 0 ? 0 : Math.floor(first / 4 / c.width);
    this.heads.set(key, top);
    return top;
  }

  /* ---------- 공원 ---------- */

  /** 물총 과녁: 다섯 개가 가게 앞에 떠 있고 맞으면 넘어간다. */
  private targets() {
    this.discs.forEach((disc, i) => {
      const at = this.target(i);
      disc.setPosition(at.x, at.y).setDepth(depthOf(77.5, 36.5) + 2).setVisible(i >= this.down);
    });
  }

  private disc() {
    const { scene } = this.host, key = 'fair-disc';
    if (!scene.textures.exists(key)) {
      const texture = scene.textures.createCanvas(key, 11, 11)!;
      for (const [r, color] of [[5.4, '#5a2a22'], [4.3, '#ffffff'], [2.5, '#e04848'], [0.8, '#ffffff']] as const) {
        texture.context.fillStyle = color;
        for (let y = -5; y <= 5; y++) for (let x = -5; x <= 5; x++) if (Math.hypot(x, y) <= r) texture.context.fillRect(x + 5, y + 5, 1, 1);
      }
      texture.refresh();
    }
    const image = scene.add.image(0, 0, key);
    this.host.keep(image);
    return image;
  }

  private target(i: number) {
    return this.at(76 + i * 0.4 - 0.2, 37, 30);
  }

  private squirt() {
    const i = this.down, to = this.target(i), me = this.host.me().sprite;
    const from = { x: me.x, y: me.y - 18 };
    sound.play('run_squirt');
    for (let k = 0; k < 14; k++) this.later(k * 14, () => {
      const t = 0.32;
      this.bit('drop', from.x, from.y, { vx: (to.x - from.x) / t, vy: (to.y - from.y) / t - 0.5 * 300 * t, g: 300, life: t, color: 0x7fd4ff });
    });
    this.down = (i + 1) % 6;
    this.later(330, () => {
      this.targets();
      for (let k = 0; k < 12; k++) this.bit('drop', to.x, to.y, { vx: random(-50, 50), vy: random(-70, 0), g: 260, life: 0.5, color: 0xc9f0ff });
      sound.play('run_pop');
      if (this.down < 5) return;
      ring([[0, 79], [1, 83], [2, 86], [3, 91, 3]], 0.1, {});
      this.later(900, () => { this.down = 0; this.targets(); });
    });
    if (this.down === 0) this.down = 1;
  }

  /** 처음 누르면 추가 오르내리고, 다시 누르면 그 높이로 친다. */
  private strike(now: number) {
    const at = this.at(25, 51.5, 0);
    if (!this.swing) {
      this.swing = now;
      sound.play('run_glint');
      return;
    }
    const power = this.puck(now);
    this.swing = 0;
    this.g?.clear();
    const score = Math.round(power * 100), y = at.y - 14 - power * 72;
    sound.play(score >= 90 ? 'town_bell' : 'run_gong');
    for (let i = 0; i < (score >= 90 ? 40 : 10); i++) this.bit('spark', at.x + random(-8, 8), y + random(-8, 8), { vx: random(-70, 70), vy: random(-80, 20), g: 120, life: 0.9, color: GEMS[i % 5] });
    this.score?.destroy();
    this.score = this.host.scene.add.text(at.x, at.y - 104, String(score), { fontFamily: 'inherit', fontSize: '18px', color: '#fff4c8', stroke: '#5a2a22', strokeThickness: 4 }).setOrigin(0.5, 1).setDepth(this.host.above);
    this.later(1600, () => { this.score?.destroy(); this.score = null; });
  }

  private puck(now: number) {
    const t = ((now - this.swing) % 1300) / 1300;
    return 1 - Math.abs(2 * t - 1);
  }

  /* ---------- 매 프레임 ---------- */

  private moveCourt(now: number) {
    const tick = Math.floor(now / 100);
    if (tick === this.courtTick) return;
    this.courtTick = tick;
    const view = this.host.scene.cameras.main.worldView;
    for (const { spec: [frame, , row, pair], body, x, y } of this.court) {
      if (x < view.left - 40 || x > view.right + 40 || y < view.top - 12 || y > view.bottom + 60) continue;
      if (pair) {
        const beat = tick * 0.19 + row;
        const dx = Math.round(12 * Math.cos(beat)) * pair;
        body.setPosition(x + dx, y + Math.round(6 * Math.sin(beat)) * pair).setFlipX(dx < 0);
      } else {
        const musician = frame >= 6;
        body.y = y - Number((tick + frame + Math.floor(row)) % (musician ? 6 : 31) < (musician ? 3 : 6));
      }
    }
  }

  update(now: number) {
    if (!this.map) return;
    if (this.court.length) this.moveCourt(now);
    if (this.worn) {
      const { sprite } = this.host.me();
      const top = sprite.y - sprite.displayHeight * sprite.originY + this.headTop(sprite) * Math.abs(sprite.scaleY);
      this.worn.setPosition(sprite.x, top + 7).setDepth(sprite.depth + 0.5).setFlipX(sprite.flipX);
    }
    const tick = Math.floor(now / TICK);
    if (tick === this.tick) return;
    const dt = this.tick < 0 ? TICK / 1000 : Math.min(0.12, ((tick - this.tick) * TICK) / 1000);
    this.tick = tick;
    if (this.map === 'fair_castle') {
      const me = this.host.me(), on = me.seated && me.tile.x === THRONE.x && me.tile.y === THRONE.y;
      if (on && !this.throned) this.fanfare();
      this.throned = on;
    }
    const s = now - this.salute;
    if (s < 1900) this.order.forEach((n, i) => {
      const t = Math.max(0, Math.min(1, (s - i * 130) / 420)), image = this.armors[n];
      const p = this.spot(ARMORS[n][0] + 0.5, ARMORS[n][1] + 0.5);
      image.y = Math.round(p.y + 8 - Math.sin(t * Math.PI) * 9);
      image.setAngle(Math.sin(t * Math.PI * 2) * 4);
    });
    if (this.dolls.length) {
      const on = now - this.wound < WALTZ_MS;
      if (on || this.spun) this.waltz(now);
      this.spun = on;
      this.pool(now);
    }
    if (this.glasses.length && tick % 2 === 0) this.reflect();
    if (this.jobs.length) {
      for (const job of this.jobs) while (job.next <= now && job.next <= job.until) { job.run(); job.next += job.every; }
      this.jobs = this.jobs.filter((job) => job.until > now);
    }
    if (this.swing && now - this.swing > 7800) this.swing = 0;
    if (!this.bits.length && !this.swing && now > this.sparkle) {
      if (this.g?.visible) this.g.clear().setVisible(false);
      return;
    }
    this.paint(now, dt);
  }

  private paint(now: number, dt: number) {
    const g = (this.g ??= this.draw(this.host.above + 0.05)).clear().setVisible(true);
    if (this.swing) {
      const at = this.at(25, 51.5, 0), y = Math.round(at.y - 14 - this.puck(now) * 72);
      g.fillStyle(0x5a2a22).fillRect(at.x - 7, y - 3, 14, 7).fillStyle(0xffd24a).fillRect(at.x - 6, y - 2, 12, 5);
    }
    if (now < this.sparkle) {
      const at = this.at(74.5, 81.5, 62);
      for (let i = 0; i < 6; i++) {
        const a = Math.random() * TAU, r = random(26, 58);
        let x = at.x, y = at.y;
        for (let k = 1; k <= 5; k++) {
          const u = at.x + Math.cos(a) * r * (k / 5) + random(-5, 5), v = at.y + Math.sin(a) * r * 0.8 * (k / 5) + random(-5, 5);
          g.lineStyle(3, 0x5aa9ff, 0.35).lineBetween(x, y, u, v).lineStyle(1, 0xf0fbff, 1).lineBetween(x, y, u, v);
          x = u; y = v;
        }
      }
    }
    this.bits = this.bits.filter((b) => (b.age += dt) < b.life);
    for (const b of this.bits) {
      b.vy += b.g * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      const left = 1 - b.age / b.life, x = Math.round(b.x), y = Math.round(b.y), beat = Math.floor(now / 110 + b.n) % 2;
      if (b.kind === 'petal') {
        const u = Math.round(b.x + Math.sin(b.age * 3 + b.n) * 7);
        g.fillStyle(b.color, Math.min(1, left * 4)).fillRect(u, y, beat ? 5 : 4, beat ? 3 : 4);
      } else if (b.kind === 'spark') {
        g.fillStyle(b.color, left).fillRect(x - 2, y, 5, 1).fillRect(x, y - 2, 1, 5).fillStyle(0xffffff, left).fillRect(x, y, 1, 1);
      } else if (b.kind === 'drop') g.fillStyle(b.color, 0.9).fillRect(x - 1, y - 1, 3, 3);
      else if (b.kind === 'coin') {
        g.fillStyle(0x7a4a14).fillRect(x - 3, y - 3, beat ? 7 : 4, 7).fillStyle(b.color).fillRect(x - 2, y - 2, beat ? 5 : 2, 5);
      } else if (b.kind === 'smoke') g.fillStyle(b.color, left * 0.6).fillCircle(x, y, b.size + b.age * 3);
      else if (b.kind === 'ring') g.lineStyle(2, b.color, left).strokeEllipse(x, y, 20 + b.age * 150, 14 + b.age * 105);
      else if (b.kind === 'bat' || b.kind === 'dove') {
        const px = Math.round(b.x + Math.sin(b.age * 5 + b.n) * (b.kind === 'bat' ? 12 : 3)), up = beat ? -4 : 2;
        g.fillStyle(b.kind === 'dove' ? 0x8c93a8 : 0x0f0a18, Math.min(1, left * 3)).fillTriangle(px - 9, y + up + 1, px, y - 2, px, y + 4).fillTriangle(px + 9, y + up + 1, px, y - 2, px, y + 4);
        g.fillStyle(b.color, Math.min(1, left * 3)).fillTriangle(px - 8, y + up, px, y - 2, px, y + 2).fillTriangle(px + 8, y + up, px, y - 2, px, y + 2).fillRect(px - 2, y - 2, 4, 5);
      } else if (b.kind === 'bubble') {
        const u = Math.round(b.x + Math.sin(b.age * 2 + b.n) * 6), r = b.size * Math.min(1, b.age * 3);
        g.fillStyle(b.color, 0.22).fillCircle(u, y, r).lineStyle(1, b.n > 4 ? 0xffc6ee : 0xb6f0ff, Math.min(0.95, left * 3)).strokeCircle(u, y, r).fillStyle(0xffffff, 0.95).fillRect(u - Math.round(r / 2), y - Math.round(r / 2), 2, 1);
      } else if (b.kind === 'balloon') {
        const u = Math.round(b.x + Math.sin(b.age * 1.4 + b.n) * 5), a = Math.min(1, left * 4);
        g.lineStyle(1, 0xfff4d8, 0.8 * a).lineBetween(u, y + 8, u + Math.sin(b.age * 3) * 2, y + 24);
        g.fillStyle(0x4a2430, a).fillEllipse(u, y, 16, 19).fillStyle(b.color, a).fillEllipse(u, y, 14, 17).fillTriangle(u - 2, y + 10, u + 2, y + 10, u, y + 7).fillStyle(0xffffff, 0.75 * a).fillRect(u - 4, y - 5, 3, 3);
      } else {
        const v = Math.round(b.y + Math.sin(b.age * 2.4 + b.n) * 9), a = Math.min(1, left * 4);
        g.fillStyle(0x6f86a6, a).fillTriangle(x - 12, v - 6, x + 13, v, x - 8, v + 7).fillStyle(0xffffff, a).fillTriangle(x - 11, v - 5, x + 12, v, x - 6, v + 1).fillStyle(0xdbe6f4, a).fillTriangle(x - 6, v + 1, x + 12, v, x - 8, v + 5);
      }
    }
  }
}

/** 케이크 가운데 바닥 점에서 본 촛불 자리(px) */
const CANDLES = [[-24, -62], [-12, -56], [0, -54], [12, -56], [24, -62], [-15, -88], [0, -83], [15, -88]] as const;

/** 무도회장의 빛: 처음은 그대로, 다음부터 장밋빛, 푸른 밤, 금빛, 숲빛 */
const MOODS = [
  null,
  { veil: 0xe0a4bc, lights: [0xff7fa8, 0xffc28a, 0xffe6f0] },
  { veil: 0x8e9ae0, lights: [0x7fb4ff, 0xb894ff, 0xe4f0ff] },
  { veil: 0xe2bd84, lights: [0xffd070, 0xfff0b8, 0xff9f5a] },
  { veil: 0x93ccb6, lights: [0x7dffc4, 0xc8ff8a, 0xeaffd8] },
] as const;

const masks: Partial<Record<'plain' | 'flip', HTMLCanvasElement>> = {};
/** 거울 그림에서 유리만 남긴 판 */
function glassMask(flip: boolean) {
  const key = flip ? 'flip' : 'plain';
  const old = masks[key];
  if (old) return old;
  const { width, height, data } = spritePixels('city/fc-mirror');
  const canvas = (masks[key] = document.createElement('canvas'));
  canvas.width = width;
  canvas.height = height;
  const c = canvas.getContext('2d')!, out = c.createImageData(width, height);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const i = (y * width + x) * 4, o = (y * width + (flip ? width - 1 - x : x)) * 4;
    if (data[i + 3] > 200 && data[i + 2] > 200 && data[i + 2] > data[i] + 12) out.data[o + 3] = 235;
  }
  c.putImageData(out, 0, 0);
  return canvas;
}

let sheet: Promise<string> | undefined;
/** 옛 지도: 공원 바닥을 누렇게 바랜 종이에 옮겨 그린다. */
function oldMap() {
  return (sheet ??= import('./hills/fairgate').then(async ({ FAIRGATE }) => {
    const n = FAIRGATE.rows.length, k = 6, edge = 30, canvas = document.createElement('canvas');
    canvas.width = canvas.height = n * k + edge * 2;
    const c = canvas.getContext('2d')!, w = canvas.width;
    c.fillStyle = '#b98d52';
    c.fillRect(0, 0, w, w);
    c.fillStyle = '#ecd6a2';
    c.fillRect(8, 8, w - 16, w - 16);
    const kinds = new Uint8Array(n * n);
    for (const [x0, y0, x1, y1, v] of FAIRGATE.built ?? []) for (let y = y0; y <= y1; y++) kinds.fill(v >> 4, x0 + y * n, x1 + 1 + y * n);
    const at = (x: number, y: number) => (x < 0 || y < 0 || x >= n || y >= n ? 0 : FAIRGATE.rows[y][x] === '~' ? 99 : kinds[x + y * n]);
    const land = ['#ecd6a2', '#dcc08a', '#c98f62', '#e6cd9b', '#d8c388', '#d9bd85', '#a97c4c', '#c6a067', '#cda873', '#e9d9b4', '#dfa98d', '#9c8a78', '#b7a07e', '#d3b37a'];
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const kind = at(x, y), px = edge + x * k, py = edge + y * k;
      c.fillStyle = kind === 99 ? '#9db8a4' : land[kind] ?? land[1];
      if (kind) c.fillRect(px, py, k, k);
      if (kind === 99 && (x + y * 3) % 7 === 0) { c.fillStyle = '#6f907f'; c.fillRect(px, py + 2, 4, 1); }
      // 물가와 길가에는 먹선을 긋는다.
      c.fillStyle = '#7a5530';
      const rough = (v: number) => (v === 0 ? 0 : v === 99 ? 2 : 1);
      if (rough(kind) !== rough(at(x + 1, y))) c.fillRect(px + k - 1, py, 1, k);
      if (rough(kind) !== rough(at(x, y + 1))) c.fillRect(px, py + k - 1, k, 1);
    }
    const put = (name: SpriteName, x: number, y: number, h: number) => {
      const image = new Image();
      return new Promise<void>((done) => {
        image.onload = () => { c.imageSmoothingEnabled = false; const s = h / image.height; c.drawImage(image, edge + x * k - (image.width * s) / 2, edge + y * k - h, image.width * s, h); done(); };
        image.onerror = () => done();
        image.src = spriteUrl(name);
      });
    };
    await Promise.all(([['city/bf-castle', 50, 47, 130], ['city/fc-w-star', 10, 14, 60], ['city/fc-crown', 90, 97, 70]] as const).map(([name, x, y, h]) => put(name, x, y, h)));
    c.globalCompositeOperation = 'color';
    c.fillStyle = '#b48a52';
    c.globalAlpha = 0.55;
    c.fillRect(0, 0, w, w);
    return canvas.toDataURL();
  }));
}
