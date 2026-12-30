import { RoofView } from './roofView';
import { campus } from './schoolRoof';
import type { DayPhase } from './daylight';
import { SNOW } from './season';
import { ensureSprites } from '../art/sprites';
import { SchoolLife, hasVisitors } from './schoolLife';
import type Phaser from 'phaser';
import type { SpriteName } from '../art/sprites';
import { depthOf, gridToWorld, viewDir } from '../iso';
import { kick, tone } from '../play/synth';
import { boardLines, openBoard, openLunch, openPotions, paintBoard, BOARD_H } from '../play/school';
import { sound } from '../sound/engine';
import { lookAround } from '../view3d/look';
import type { BgmKey } from '../sound/catalog';
import type { Avatar } from './avatar';
import { openPickList } from './cityTransit';
import { CITY_ROOMS, ROOM_AT } from './cityRooms';
import { experience } from './experience';
import type { PlaySpot } from './plays';

/**
 * 학교에서 해 보는 것(2026-12-30): 종, 방송, 칠판, 물약, 뼈대, 농구, 수영, 급식, 침대, 무대, 별 비추는 기계, 하늘 보기.
 * 자리는 PlaySpot(plays.ts)이라 느낌표와 큰 단추가 다른 놀이와 같다. 학교 맵에 처음 들어올 때 이 파일을 받는다.
 * 행인은 schoolLife.ts에서, 놀이의 움직임은 누른 뒤 잠깐만 처리한다.
 */
export interface SchoolHost {
  scene: Phaser.Scene;
  me(): Avatar;
  snowman(stage: number): void;
  guestAtlas(): string;
  lunch(food: string): void;
  lift(x: number, y: number): number;
  texture(name: SpriteName): string;
  /** 맵을 떠날 때 함께 치우는 그림 */
  keep(image: Phaser.GameObjects.GameObject): void;
  /** 그 칸에 놓인 소품의 그림 조각들 */
  art(x: number, y: number): readonly Phaser.GameObjects.Image[];
  lie(x: number, y: number): void;
  say(line: string): void;
  phase(): DayPhase;
  now(): number;
  /** 화면을 다 덮는 것이 열려 있는 동안 게임 화면을 그리지 않는다 */
  cover(on: boolean): void;
  /** 밤 색보다 위의 깊이 */
  above: number;
}

type Tile = { x: number; y: number };
type Wall = 'left' | 'right';

/** 학교 맵들: 방송은 이 안에서만 들린다 */
export const isSchoolMap = (map: string) => map === 'schoolyard' || (map.startsWith('school_') && map !== 'school_shop' && map !== 'school_snack');

const SONGS: readonly (readonly [BgmKey | null, string])[] = [
  [null, '방송 끄기'],
  ['village_day', '시작마을의 낮'],
  ['fields', '들판'],
  ['trip_plain', '원정 평원'],
  ['trip_cloud', '원정 구름'],
  ['trip_star', '원정 별바다'],
  ['village_night', '시작마을의 밤'],
];

/** 방의 칠판: 벽, 시작 칸, 칸 수(rooms의 chalk 장식과 같은 자리) */
const BOARDS: Readonly<Record<string, readonly [Wall, number, number]>> = { school_class1: ['left', 4, 6], school_class3: ['left', 4, 5], school_lab: ['left', 4, 6] };

const cells = (x: number, y: number, w: number, d: number) => Array.from({ length: w * d }, (_, i) => [x + (i % w), y + Math.floor(i / w)] as const);

/** 여러 모를 채운다 */
function poly(g: Phaser.GameObjects.Graphics, at: readonly number[]) {
  g.beginPath().moveTo(at[0], at[1]);
  for (let i = 2; i < at.length; i += 2) g.lineTo(at[i], at[i + 1]);
  return g.closePath().fillPath();
}

/** 만국기를 거는 옥상의 줄: 기둥 칸 둘씩 */
const FLAG_LINES = [[8, 1, 18, 1], [18, 1, 29, 1], [8, 12, 18, 12], [18, 12, 29, 12], [8, 1, 8, 12], [18, 1, 18, 12], [29, 1, 29, 12]] as const;
const FLAG_COLORS = [0xd9553f, 0xf0c24a, 0x4f8fc4, 0xf4f0e6, 0x5aa06a];

/** 종 둘레의 비둘기 자리(종에서 떨어진 칸) */
const PERCH = [[-3, 1], [-2.4, 2.2], [-1, 3], [0.6, 3.4], [2, 2.8], [3.4, 1.6], [-3.6, -0.6], [3.8, 0], [1.2, 4.2]] as const;
const BALL = 'school-ball';
const HOOP_UP = 44;
const SWIM_CELL_MS = 210;

export class SchoolPlays {
  private map = '';
  private song: BgmKey | null = null;
  private walls: { image: Phaser.GameObjects.Image; draw(): void }[] = [];
  private birds: Phaser.GameObjects.Image[] = [];
  private flags?: Phaser.GameObjects.Graphics;
  private stopNow: (() => void) | null = null;
  private stars?: Phaser.GameObjects.Container;
  private veil?: Phaser.GameObjects.Graphics;
  private curtain = 0;
  private shot: { gauge: Phaser.GameObjects.Graphics; tick: () => void; from: number; at: Tile; hoop: readonly [number, number, number, number] } | null = null;
  private goals = 0;
  private swimming = false;
  private timers: Phaser.Time.TimerEvent[] = [];

  private crest?: Phaser.GameObjects.Image;
  private snow?: Phaser.GameObjects.Image;
  private snowStage = 0;
  private readonly life: SchoolLife;
  private readonly roof: RoofView;

  constructor(private readonly host: SchoolHost) {
    this.life = new SchoolLife(host);
    this.roof = new RoofView({ scene: host.scene, phase: host.phase, depth: -1, district: campus });
  }

  /** 어느 맵이든 들어올 때 부른다: 학교를 벗어나면 방송이 그친다 */
  enter(map: string) {
    this.leave();
    this.map = map;
    if (!isSchoolMap(map)) {
      if (this.song) sound.overlay(null);
      this.song = null;
      return;
    }
    if (this.song) sound.overlay(this.song, 1.2);
    if (map === 'school_f3') void campus.load().catch(() => undefined);
    if (map === 'school_roof') this.roof.enter(ROOM_AT, ROOM_AT, ...CITY_ROOMS[map].size);
    if (hasVisitors(map)) {
      const token = this.timers;
      void ensureSprites(['city/sg-tools']).then(() => {
        if (token === this.timers) this.life.enter(map);
      });
    }
    if (map === 'schoolyard' || map === 'school_hall' || map === 'school_roof') sound.needTown();
    const board = BOARDS[map];
    if (board) this.hang('school-board', board, 28, BOARD_H, (g, w) => boardLines(map) && paintBoard(g, w, map), true);
    if (map === 'school_gym') {
      this.curtain = 0;
      this.hang('school-curtain', ['right', 2, 17], 15, 52, (g, w, h) => this.paintStage(g, w, h), false);
    }
    this.relayout();
  }

  leave() {
    this.roof.leave();
    this.life.leave();
    this.snow = this.crest = undefined;
    this.snowStage = 0;
    this.stopNow?.();
    this.stopNow = null;
    this.endShot();
    for (const t of this.timers) t.remove();
    this.timers = [];
    this.walls = [];
    this.birds = [];
    this.flags = undefined;
    this.stars = undefined;
    this.veil = undefined;
    this.map = '';
  }

  dusk() {
    if (this.map === 'school_roof') this.roof.refresh();
  }

  /** 방향이 바뀌었을 때 */
  relayout() {
    this.life.relayout();
    for (const w of this.walls) w.draw();
    if (this.map === 'schoolyard') {
      this.perch();
      this.forecourt();
    }
    if (this.map === 'school_roof') {
      this.roof.refresh();
      this.hangFlags();
    }
  }

  spots(map: string): PlaySpot[] {
    const room = (id: string, at: readonly (readonly [number, number])[], stand: readonly [number, number], hint: string | (() => string), run: () => void, more: Partial<PlaySpot> = {}): PlaySpot => ({
      id, kind: 'nook', name: '', tried: true, stand: [stand[0] + ROOM_AT, stand[1] + ROOM_AT], cells: at.map(([x, y]) => [x + ROOM_AT, y + ROOM_AT] as const), run, ...more,
      ...(typeof hint === 'string' ? { hint } : {}),
      ...(typeof hint === 'function' ? Object.defineProperty({}, 'hint', { get: hint, enumerable: true }) : {}),
    });
    const live = (spot: PlaySpot, hint: () => string) => Object.defineProperty(spot, 'hint', { get: hint, enumerable: true });
    const bones = (x: number, y: number) => room('school-bones', [[x, y]], [x, y + 1], '뼈대 흔들기', () => this.rattle(x + ROOM_AT, y + ROOM_AT), { up: 40 });
    const sky = (x: number, y: number, w: number, d: number, stand: readonly [number, number]) => room('school-sky', cells(x, y, w, d), stand, '하늘 보기', () => {
      experience('school-sky');
      lookAround('telescope', { cover: this.host.cover, seen: () => undefined, closed: () => undefined, flat: () => undefined });
    });
    const board = (at: readonly (readonly [number, number])[]) => room('school-board', at, [1, 5], '칠판에 그리기', () => this.board());
    const bell = (x: number, y: number, stand: readonly [number, number]) => room('school-bell', cells(x, y, 2, 2), stand, '종 치기', () => this.ring(x + ROOM_AT, y + ROOM_AT));
    switch (map) {
      case 'schoolyard': {
        const hoop = (x: number, dx: number): PlaySpot => live(
          { id: 'school-hoop', kind: 'nook', name: '', tried: true, up: 48, arg: x, cells: [[x, 58]], stand: [x + dx * 3, 58], front: cells(dx > 0 ? x + 1 : x - 5, 56, 5, 5), run: () => this.shoot([x, 58, dx, 0]) }, () => this.shotHint());
        return [
          { id: 'school-bell', kind: 'nook', name: '', tried: true, hint: '종 치기', cells: cells(YARD_BELL[0], YARD_BELL[1], 2, 2), stand: [YARD_BELL[0] + 1, YARD_BELL[1] + 2], run: () => this.ring(...YARD_BELL) },
          hoop(54, 1), hoop(68, -1),
          ...(SNOW ? [{
            id: 'school-snow', kind: 'nook', name: '', tried: true, hint: '눈 굴리기',
            cells: [[39, 46]], stand: [39, 47], up: 42,
            run: () => {
              const stage = this.snowStage % 3 + 1;
              this.snowman(stage);
              this.host.snowman(stage);
            },
          } satisfies PlaySpot] : []),
        ];
      }
      case 'school_hall': return [
        room('school-fish', cells(9, 8, 2, 1), [9, 7], '먹이 주기', () => this.bubbles(9.5, 8)),
        bell(28, 9, [28, 8]),
        room('school-cups', cells(39, 0, 3, 1), [40, 1], '축하하기', () => this.celebrate(40, 1)),
      ];
      case 'school_f2': return [
        room('school-fish', cells(16, 10, 2, 1), [16, 9], '먹이 주기', () => this.bubbles(16.5, 10)),
        room('school-paint', cells(28, 10, 2, 1), [28, 9], '그림 그리기', () => openBoard(this.root(), map, 96, () => undefined)),
        room('school-music', cells(34, 0, 2, 1), [34, 1], '악기 울리기', () => {
          this.puffs(ROOM_AT + 34, ROOM_AT, 26);
          this.notes([[60, 0, 0.45], [64, 0, 0.45], [67, 0, 0.45]]);
        }),
      ];
      case 'school_f3': return [
        bones(2, 0),
        room('school-ship', cells(28, 0, 2, 1), [28, 1], '배 띄우기', () => {
          this.swing(this.host.art(ROOM_AT + 28, ROOM_AT), 4, 8);
          this.bubbles(28.5, 0);
        }),
        sky(41, 1, 2, 2, [41, 3]),
      ];
      case 'school_roof': return [
        bell(32, 9, [32, 11]), sky(31, 4, 3, 2, [31, 6]),
        room('school-rooftop-stage', cells(20, 2, 5, 3), [22, 5], '박수 치기', () => this.celebrate(22, 4)),
      ];
      case 'school_radio': return [room('school-air', cells(3, 4, 3, 1), [5, 5], '방송하기', () => this.air())];
      case 'school_class1': return [board([[0, 4], [0, 5], [0, 6], [0, 7]])];
      case 'school_class3': return [board([[0, 4], [0, 5], [0, 6]])];
      case 'school_lab': return [board([[0, 5], [0, 6]]), bones(18, 0), room('school-potion', cells(9, 9, 3, 1), [11, 10], '물약 섞기', () => openPotions(this.root(), () => experience('school-potion')))];
      case 'school_nurse': return [
        ...[2, 6, 10].map((y, n) => room('school-bed', cells(0, y, 2, 2), [2, y + 1], '눕기', () => {
          experience('school-bed');
          this.host.lie(ROOM_AT + 1, ROOM_AT + y + 1);
        }, { arg: n })),
        bones(1, 0),
      ];
      case 'school_dome': return [room('school-stars', cells(8, 7, 3, 3), [9, 10], '별 비추기', () => this.project()), sky(14, 1, 3, 3, [15, 4]), bones(9, 0)];
      case 'school_star': return [sky(7, 5, 3, 3, [7, 8])];
      case 'school_canteen': return [room('school-lunch', cells(2, 4, 15, 1), [8, 5], '급식 받기', () => openLunch(this.root(), this.host.now(), (food) => {
        experience('school-lunch');
        this.host.lunch(food);
      }))];
      case 'school_gym': return [
        room('school-stage', [[10, 4]], [10, 3], '무대에 서기', () => this.stage()),
        live(room('school-hoop', [[25, 0], [26, 0], [27, 0]], [26, 4], '', () => this.shoot([ROOM_AT + 26, ROOM_AT, 0, 1]), { up: 48, front: cells(ROOM_AT + 23, ROOM_AT + 1, 8, 5) }), () => this.shotHint()),
      ];
      case 'school_pool': return [live(room('school-swim', [[25, 8], [25, 9]], [26, 8], '', () => this.swim()), () => (this.swimming ? '나오기' : '수영하기'))];
      default: return [];
    }
  }

  private root() {
    return document.getElementById('hud')!;
  }

  /** 잠깐 뒤에 한 번. 맵을 떠나면 하지 않는다 */
  private later(ms: number, run: () => void) {
    this.timers = this.timers.filter((t) => t.getRemaining() > 0);
    this.timers.push(this.host.scene.time.delayedCall(ms, run));
  }

  private notes(list: readonly (readonly [note: number, at: number, dur: number])[], type: OscillatorType = 'triangle', gain = 0.12) {
    const out = sound.synth();
    if (!out) return;
    for (const [note, at, dur] of list) tone(out.ctx, out.tone, { type, note, at: out.ctx.currentTime + at, dur, gain, release: 0.12 });
  }

  // ───────── 벽에 거는 그림 ─────────
  /** 방의 뒤 벽(x = 0 또는 y = 0)에 붙는 그림. 그 벽이 안쪽을 보이지 않는 방향에서는 숨는다. once면 처음부터 그릴 것이 없을 때 숨는다 */
  private hang(key: string, [wall, at, n]: readonly [Wall, number, number], v0: number, h: number, paint: (g: CanvasRenderingContext2D, w: number, h: number) => unknown, once: boolean) {
    const { scene } = this.host;
    const w = n * 16;
    const tall = h + w / 2;
    if (scene.textures.exists(key)) scene.textures.remove(key);
    const texture = scene.textures.createCanvas(key, w, tall)!;
    const flat = document.createElement('canvas');
    flat.width = w;
    flat.height = h;
    const fg = flat.getContext('2d')!;
    const image = scene.add.image(0, 0, key).setOrigin(0, 0);
    this.host.keep(image);
    const draw = () => {
      const inward = wall === 'left' ? viewDir(1, 0) : viewDir(0, 1);
      fg.clearRect(0, 0, w, h);
      const shown = inward.dx + inward.dy > 0 && (paint(fg, w, h) || !once);
      image.setVisible(!!shown);
      if (!shown) return;
      const a = wall === 'left' ? gridToWorld(ROOM_AT, ROOM_AT + at) : gridToWorld(ROOM_AT + at, ROOM_AT);
      const b = wall === 'left' ? gridToWorld(ROOM_AT, ROOM_AT + at + n) : gridToWorld(ROOM_AT + at + n, ROOM_AT);
      const [left, right] = a.x < b.x ? [a, b] : [b, a];
      const g = texture.getContext();
      g.clearRect(0, 0, w, tall);
      const down = right.y > left.y;
      for (let i = 0; i < w; i++) g.drawImage(flat, i, 0, 1, h, i, Math.floor(down ? i / 2 : (w - 1 - i) / 2), 1, h);
      texture.refresh();
      image.setPosition(Math.round(left.x), Math.round(Math.min(left.y, right.y)) - v0 - h).setDepth(depthOf(ROOM_AT, ROOM_AT) - 2);
    };
    this.walls.push({ image, draw });
  }

  private board() {
    const at = BOARDS[this.map];
    if (!at) return;
    openBoard(this.root(), this.map, at[2] * 16, () => this.walls[0]?.draw());
    experience('school-board');
  }

  // ───────── 종과 비둘기 ─────────
  private ring(x: number, y: number) {
    experience('school-bell');
    sound.play('town_bell', { at: { x, y } });
    const { scene } = this.host;
    this.swing(this.host.art(x, y), 2.4, 6);
    this.later(1500, () => sound.play('town_bell', { at: { x, y } }));
    if (!this.birds.length) return;
    this.birds.forEach((bird, i) => {
      if (scene.tweens.isTweening(bird)) return;
      const home = { x: bird.x, y: bird.y, depth: bird.depth };
      const side = i % 2 ? 1 : -1;
      const wide = 90 + (i % 4) * 34;
      const high = 120 + (i % 3) * 26;
      bird.setTexture(this.host.texture('city/dt-pigeon-fly')).setDepth(this.host.above - 1);
      const s = { t: 0 };
      scene.tweens.add({
        targets: [s], t: 1, delay: i * 90, duration: 7200 + (i % 3) * 500, ease: 'Sine.easeInOut',
        onUpdate: () => {
          if (!bird.active) return;
          const a = s.t * Math.PI * 2;
          const nx = home.x + side * Math.sin(a * 2) * wide;
          bird.setFlipX(nx > bird.x).setPosition(nx, home.y - Math.sin(Math.PI * s.t) * high - Math.sin(a * 2) * 14).setScale(1, 0.72 + 0.28 * Math.abs(Math.sin(scene.time.now / 70 + i)));
        },
        onComplete: () => bird.active && bird.setTexture(this.host.texture('city/dt-pigeon-stand')).setScale(1).setPosition(home.x, home.y).setDepth(home.depth),
      });
    });
  }

  private forecourt() {
    if (!this.crest) {
      this.crest = this.host.scene.add.image(0, 0, this.host.texture('city/sg-crest')).setDepth(0.4).setAlpha(0.82);
      this.host.keep(this.crest);
    }
    const p = gridToWorld(44, 46);
    this.crest.setPosition(p.x, p.y);
    if (!SNOW) return;
    if (!this.snow) {
      this.snow = this.host.scene.add.image(0, 0, this.host.texture('xmas/snowman')).setOrigin(0.5, 35 / 43);
      this.host.keep(this.snow);
    }
    this.snowman(this.snowStage, false);
  }

  snowman(stage: number, roll = true) {
    const image = this.snow;
    if (!image) return;
    this.snowStage = stage;
    const { scene } = this.host;
    scene.tweens.killTweensOf(image);
    const p = gridToWorld(39.5, 46.5);
    const scale = [0.6, 1, 1.4, 1.5][stage];
    image.setPosition(p.x, p.y + 3).setDepth(depthOf(39, 46) + 2).setScale(scale).setAngle(0);
    if (stage === 3) image.setCrop();
    else image.setCrop(0, 22, 32, 15);
    if (roll) {
      const start = gridToWorld(39.5, 47.3);
      image.setPosition(start.x, start.y).setScale(0.7 * scale).setAngle(-25);
      scene.tweens.add({ targets: image, x: p.x, y: p.y + 3, angle: 0, scaleX: scale, scaleY: scale,
        duration: 380, ease: 'Sine.Out' });
    }
  }

  private perch() {
    const { scene } = this.host;
    if (!this.birds.length) {
      for (const name of ['city/dt-pigeon-stand', 'city/dt-pigeon-fly'] as const) this.host.texture(name);
      this.birds = PERCH.map(() => {
        const image = scene.add.image(0, 0, this.host.texture('city/dt-pigeon-stand')).setOrigin(0.5, 1);
        this.host.keep(image);
        return image;
      });
    }
    this.birds.forEach((image, i) => {
      scene.tweens.killTweensOf(image);
      const [x, y] = [YARD_BELL[0] + 1 + PERCH[i][0], YARD_BELL[1] + 1 + PERCH[i][1]];
      const p = gridToWorld(x, y);
      image.setTexture(this.host.texture('city/dt-pigeon-stand')).setScale(1).setFlipX(i % 3 === 1).setPosition(Math.round(p.x), Math.round(p.y) + 1).setDepth(depthOf(x - 0.5, y - 0.5) + 0.3);
    });
  }

  /** 소품을 좌우로 흔들고 제자리에 둔다 */
  private swing(strips: readonly Phaser.GameObjects.Image[], px: number, times: number) {
    const { scene } = this.host;
    const rest = strips.map((s) => s.x);
    const s = { t: 0 };
    if (!strips.length || strips[0].getData('swing')) return;
    strips[0].setData('swing', true);
    const put = (dx: number) => strips.forEach((strip, i) => strip.active && strip.setX(rest[i] + dx));
    scene.tweens.add({ targets: s, t: 1, duration: times * 190, onUpdate: () => put(Math.round(Math.sin(s.t * Math.PI * times) * px * (1 - s.t))), onComplete: () => {
      put(0);
      if (strips[0].active) strips[0].setData('swing', false);
    } });
  }

  private celebrate(x: number, y: number) {
    const p = gridToWorld(ROOM_AT + x + 0.5, ROOM_AT + y + 0.5);
    this.confetti(p.x, p.y - 32);
    this.clap();
  }

  private bubbles(x: number, y: number) {
    const { scene } = this.host;
    const p = gridToWorld(ROOM_AT + x + 0.5, ROOM_AT + y + 0.5);
    for (let i = 0; i < 11; i++) {
      const bubble = scene.add.circle(p.x + i * 11 % 26 - 13, p.y - 14, 1 + i % 3, 0xa6efff, 0.72)
        .setStrokeStyle(1, 0xe8ffff).setDepth(depthOf(ROOM_AT + x, ROOM_AT + y) + 25).setAlpha(0);
      scene.tweens.add({ targets: bubble, y: p.y - 45, alpha: { from: 1, to: 0 }, delay: i * 74,
        duration: 750, onComplete: () => bubble.destroy() });
    }
  }

  private rattle(x: number, y: number) {
    experience('school-bones');
    this.swing(this.host.art(x, y), 3.4, 9);
    this.notes(Array.from({ length: 11 }, (_, i) => [84 + ((i * 5) % 9), i * 0.075 + (i % 3) * 0.02, 0.025] as const), 'square', 0.05);
  }

  // ───────── 방송 ─────────
  private air() {
    openPickList(this.root(), '방송실', SONGS.map(([key, label]) => ({ label, here: key === this.song })), (i) => {
      this.notes([[72, 0, 0.18], [76, 0.2, 0.18], [79, 0.4, 0.18], [84, 0.6, 0.4]], 'sine', 0.13);
      this.song = SONGS[i][0];
      this.later(900, () => sound.overlay(this.song, 1.2));
      if (!this.song) return;
      experience('school-air');
      this.puffs(ROOM_AT + 4.5, ROOM_AT + 4.5, 40);
    });
  }

  /** 음표가 떠오른다 */
  private puffs(x: number, y: number, up: number) {
    const { scene } = this.host;
    const p = gridToWorld(x, y);
    for (let i = 0; i < 9; i++) {
      const note = scene.add.text(p.x + ((i * 17) % 40) - 20, p.y - up, i % 2 ? '♪' : '♫', { fontSize: '14px', color: ['#ffd98a', '#a8dcff', '#ffb7c4'][i % 3], stroke: '#3a2c3c', strokeThickness: 3 }).setOrigin(0.5).setDepth(this.host.above).setAlpha(0);
      this.host.keep(note);
      scene.tweens.add({ targets: note, delay: 900 + i * 260, duration: 1700, y: p.y - up - 46, x: note.x + (i % 2 ? 9 : -9), alpha: { from: 1, to: 0 }, onComplete: () => note.destroy() });
    }
  }

  // ───────── 농구 ─────────
  private shotHint() {
    return this.shot ? '던지기' : '공 잡기';
  }

  private shoot(hoop: readonly [number, number, number, number]) {
    const { scene } = this.host;
    const me = this.host.me();
    if (this.shot) return this.release();
    const gauge = scene.add.graphics().setDepth(this.host.above);
    this.host.keep(gauge);
    me.face(hoop[0] - me.tile.x, hoop[1] - me.tile.y);
    const from = scene.time.now;
    const at = { ...me.tile };
    const tick = () => {
      if (me.tile.x !== at.x || me.tile.y !== at.y) return this.endShot();
      const p = gridToWorld(at.x + 0.5, at.y + 0.5);
      const s = this.aim(from);
      gauge.clear().fillStyle(0x2b2430, 0.9).fillRect(p.x - 21, p.y - 68, 42, 8).fillStyle(0x6aa36f, 1).fillRect(p.x - 6, p.y - 66, 12, 4).fillStyle(0xffe9a8, 1).fillRect(Math.round(p.x + s * 18) - 1, p.y - 67, 3, 6);
    };
    scene.events.on('update', tick);
    this.shot = { gauge, tick, from, at, hoop };
    this.notes([[45, 0, 0.06], [45, 0.22, 0.05]], 'sine', 0.3);
  }

  /** 왔다 갔다 하는 바늘(-1~1) */
  private aim(from: number) {
    return Math.sin((this.host.scene.time.now - from) / 330 - Math.PI / 2);
  }

  private endShot() {
    if (!this.shot) return;
    this.host.scene.events.off('update', this.shot.tick);
    this.shot.gauge.destroy();
    this.shot = null;
  }

  private release() {
    const { scene } = this.host;
    const { from, at, hoop: [hx, hy, dx, dy] } = this.shot!;
    const miss = this.aim(from);
    const good = Math.abs(miss) < 0.36;
    this.endShot();
    if (!scene.textures.exists(BALL)) {
      const t = scene.textures.createCanvas(BALL, 11, 11)!;
      const g = t.getContext();
      for (let y = 0; y < 11; y++) for (let x = 0; x < 11; x++) {
        const r = Math.hypot(x - 5, y - 5);
        if (r > 5.3) continue;
        g.fillStyle = r > 4.4 ? '#5a2c1c' : x === 5 || y === 5 ? '#7a3a20' : x + y < 8 ? '#f2a15c' : '#db7a35';
        g.fillRect(x, y, 1, 1);
      }
      t.refresh();
    }
    const a = gridToWorld(at.x + 0.5, at.y + 0.5);
    const rim = gridToWorld(hx + 0.5 + dx * 0.62, hy + 0.5 + dy * 0.62);
    const to = { x: rim.x + (good ? 0 : miss * 15), y: rim.y - HOOP_UP - (good ? 0 : 5) };
    const start = { x: a.x, y: a.y - 40 };
    const ball = scene.add.image(start.x, start.y, BALL).setDepth(this.host.above - 1);
    this.host.keep(ball);
    const s = { t: 0 };
    const far = Math.hypot(to.x - start.x, to.y - start.y);
    this.goals = good ? this.goals + 1 : 0;
    const score = this.goals;
    scene.tweens.add({
      targets: s, t: 1, duration: 520 + far * 1.6,
      onUpdate: () => ball.active && ball.setPosition(start.x + (to.x - start.x) * s.t, start.y + (to.y - start.y) * s.t - Math.sin(Math.PI * s.t) * (38 + far * 0.18)).setRotation(s.t * 7),
      onComplete: () => {
        if (!ball.active) return;
        if (good) {
          this.swish();
          experience('school-hoop');
          if (score > 1) this.host.say(`${score}번 이어서 들어갔다`);
        } else this.notes([[52, 0, 0.05], [59, 0.01, 0.12]], 'square', 0.08);
        const ground = { x: good ? rim.x : a.x + (rim.x - a.x) * 0.45, y: good ? rim.y + 3 : a.y + (rim.y - a.y) * 0.45 };
        scene.tweens.add({ targets: ball, x: ground.x, duration: 900 });
        scene.tweens.add({ targets: ball, y: ground.y, duration: 900, ease: 'Bounce.easeOut', onComplete: () => scene.tweens.add({ targets: ball, alpha: 0, delay: 500, duration: 300, onComplete: () => ball.destroy() }) });
        const out = sound.synth();
        if (out) for (const [t, v] of [[0.33, 0.5], [0.66, 0.3], [0.83, 0.16]]) kick(out.ctx, out.tone, out.ctx.currentTime + t, v);
      },
    });
  }

  /** 그물을 스치는 소리 */
  private swish() {
    this.notes([[96, 0, 0.03], [91, 0.03, 0.04], [86, 0.07, 0.05]], 'sine', 0.05);
    this.notes([[76, 0.1, 0.09], [81, 0.2, 0.16]], 'triangle', 0.1);
  }

  // ───────── 수영 ─────────
  private swim() {
    if (this.swimming) return this.stopNow?.();
    const { scene } = this.host;
    const me = this.host.me();
    const at = { ...me.tile };
    const water = scene.add.graphics();
    this.host.keep(water);
    this.swimming = true;
    experience('school-swim');
    // 화면은 헤엄치는 사람을 따라간다
    const cam = scene.cameras.main;
    const aside = { x: cam.followOffset.x, y: cam.followOffset.y };
    const from = scene.time.now;
    // 물길 스무 칸을 갔다가 돌아온다
    const y = 8.0;
    const total = 38 * SWIM_CELL_MS;
    let stroke = -1;
    const tick = () => {
      const past = scene.time.now - from;
      if (me.tile.x !== at.x || me.tile.y !== at.y || past > total) return end();
      const run = past / SWIM_CELL_MS;
      const gx = ROOM_AT + (run < 19 ? 25 - run : 6 + run - 19) + 0.2;
      const gy = ROOM_AT + (run < 19 ? y : y + Math.min(1.4, (run - 19) * 0.7)) + 0.4;
      const home = gridToWorld(at.x + 0.5, at.y + 0.5);
      const p = gridToWorld(gx, gy);
      const bob = Math.sin(past / 210) * 2;
      me.face(run < 19 ? -1 : 1, 0);
      me.pose(Math.round(p.x - home.x), Math.round(p.y - home.y + 17 + bob), 0);
      cam.setFollowOffset(aside.x - (p.x - home.x), aside.y - (p.y - home.y));
      water.setDepth((me.sprite?.depth ?? depthOf(gx, gy)) + 0.5).clear();
      // 가슴 아래를 덮는 물과, 몸 앞으로 도는 물결 반쪽
      const line = p.y + 1 + bob / 2;
      water.fillStyle(0x46a5c9, 0.88).fillEllipse(p.x, line + 3, 30, 9).fillRect(p.x - 13, line + 3, 26, 22);
      water.fillStyle(0x46a5c9, 0.5).fillEllipse(p.x, line + 25, 26, 8);
      const wave = 8 + ((past / 60) % 12);
      const ring = (rx: number, ry: number, color: number, alpha: number) => {
        water.lineStyle(1, color, alpha).beginPath();
        for (let k = 0; k <= 16; k++) {
          const a = (k / 16) * Math.PI;
          water[k ? 'lineTo' : 'moveTo'](p.x + Math.cos(a) * rx, line + Math.sin(a) * ry);
        }
        water.strokePath();
      };
      ring(13 + wave / 2, 5 + wave / 6, 0xd8f3f8, 0.9);
      ring(19 + wave / 2, 8 + wave / 6, 0xffffff, 0.5);
      const beat = Math.floor(past / 620);
      if (beat !== stroke) {
        stroke = beat;
        this.splash(beat ? 0.08 : 0.24);
      }
    };
    const end = () => {
      scene.events.off('postupdate', tick);
      scene.events.off('update', tick);
      this.swimming = false;
      this.stopNow = null;
      me.pose(0, 0, 0);
      cam.setFollowOffset(aside.x, aside.y);
      water.destroy();
      this.splash(0.14);
    };
    this.stopNow = end;
    scene.events.on('update', tick);
  }

  private splash(level: number) {
    const out = sound.synth();
    if (!out) return;
    const { ctx } = out;
    const n = Math.floor(ctx.sampleRate * 0.28);
    const buffer = ctx.createBuffer(1, n, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < n; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const low = ctx.createBiquadFilter();
    low.type = 'bandpass';
    low.frequency.value = 900;
    const gain = ctx.createGain();
    gain.gain.value = level * 2;
    src.connect(low).connect(gain).connect(out.tone);
    src.start();
  }

  // ───────── 무대 ─────────
  /** 막 뒤의 그림(밤 언덕과 달)과 두 쪽으로 걷히는 막 */
  private paintStage(g: CanvasRenderingContext2D, w: number, h: number) {
    if (this.curtain > 0) {
      for (let y = 0; y < h; y++) {
        const k = y / h;
        g.fillStyle = `rgb(${Math.round(34 + k * 70)},${Math.round(40 + k * 62)},${Math.round(86 + k * 50)})`;
        g.fillRect(0, y, w, 1);
      }
      g.fillStyle = '#fff6cf';
      for (let i = 0; i < 46; i++) g.fillRect((i * 67) % w, (i * 29) % 30, i % 7 ? 1 : 2, i % 7 ? 1 : 2);
      g.beginPath();
      g.arc(w * 0.72, 15, 9, 0, 7);
      g.fill();
      for (const [c, base, amp, step] of [['#46568a', 32, 8, 31], ['#35466f', 39, 6, 19], ['#26345a', 45, 4, 13]] as const) {
        g.fillStyle = c;
        for (let x = 0; x < w; x++) {
          const y = Math.round(base + Math.sin(x / step) * amp * 0.6 + Math.sin(x / (step * 0.37)) * amp * 0.25);
          g.fillRect(x, y, 1, h - y);
        }
      }
    }
    const half = Math.round((w / 2) * (1 - this.curtain * 0.86));
    for (let i = 0; i < half; i++) {
      const fold = (i * (1 + this.curtain * 2.4)) % 12;
      g.fillStyle = fold < 2 ? '#7c2620' : fold < 5 ? '#a8372e' : fold < 8 ? '#bd463a' : '#97302a';
      g.fillRect(i, 0, 1, h - 1);
      g.fillRect(w - 1 - i, 0, 1, h - 1);
    }
    g.fillStyle = '#d9a84a';
    g.fillRect(0, h - 3, half, 2);
    g.fillRect(w - half, h - 3, half, 2);
    return true;
  }

  private stage() {
    const { scene } = this.host;
    if (scene.tweens.isTweening(this) || this.curtain > 0) return;
    experience('school-stage');
    const me = this.host.me();
    const p = gridToWorld(me.tile.x + 0.5, me.tile.y + 0.5);
    const light = scene.add.graphics().setDepth(depthOf(me.tile.x, me.tile.y) + 0.6).setBlendMode('ADD').setAlpha(0);
    poly(light.fillStyle(0xffe6a4, 0.2), [p.x - 7, p.y - 150, p.x + 7, p.y - 150, p.x + 34, p.y, p.x - 34, p.y]).fillStyle(0xfff0c4, 0.34).fillEllipse(p.x, p.y, 70, 32);
    this.host.keep(light);
    let shown = -1;
    const move = (to: number, done?: () => void) => scene.tweens.add({
      targets: this, curtain: to, duration: 1500, ease: 'Sine.easeInOut',
      onUpdate: () => {
        // 막은 열여섯 걸음으로 나눠 그린다
        const step = Math.round(this.curtain * 16);
        if (step === shown) return;
        shown = step;
        this.walls[0]?.draw();
      },
      onComplete: () => {
        this.walls[0]?.draw();
        done?.();
      },
    });
    sound.play('curtain');
    move(1);
    scene.tweens.add({ targets: light, alpha: 1, delay: 700, duration: 500 });
    this.notes([[67, 0.9, 0.2], [72, 1.1, 0.2], [76, 1.3, 0.2], [79, 1.5, 0.5]], 'triangle', 0.13);
    this.later(1900, () => this.clap());
    this.later(1900, () => this.confetti(p.x, p.y));
    this.later(12_000, () => {
      scene.tweens.add({ targets: light, alpha: 0, duration: 600, onComplete: () => light.destroy() });
      sound.play('curtain');
      move(0);
    });
  }

  private clap() {
    const out = sound.synth();
    if (!out) return;
    const { ctx } = out;
    const n = Math.floor(ctx.sampleRate * 2.6);
    const buffer = ctx.createBuffer(1, n, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    // 손뼉 이백 번: 짧은 잡음을 흩뿌린다
    for (let k = 0; k < 200; k++) {
      const at = Math.floor(Math.random() ** 0.8 * (n - 900));
      const level = 0.25 + Math.random() * 0.4;
      for (let i = 0; i < 700; i++) data[at + i] += (Math.random() * 2 - 1) * level * Math.exp(-i / 120) * (1 - at / n);
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 1500;
    band.Q.value = 0.7;
    const gain = ctx.createGain();
    gain.gain.value = 0.35;
    src.connect(band).connect(gain).connect(out.tone);
    src.start();
  }

  private confetti(x: number, y: number) {
    const { scene } = this.host;
    const bits = Array.from({ length: 40 }, (_, i) => ({ x: x + ((i * 53) % 150) - 75, y: y - 120 - ((i * 31) % 50), c: FLAG_COLORS[i % 5], s: 0.6 + ((i * 7) % 10) / 14 }));
    const g = scene.add.graphics().setDepth(this.host.above);
    this.host.keep(g);
    const s = { t: 0 };
    scene.tweens.add({ targets: s, t: 1, duration: 3200, onUpdate: () => {
      if (!g.active) return;
      g.clear().setAlpha(Math.min(1, (1 - s.t) * 3));
      bits.forEach((b, i) => g.fillStyle(b.c, 1).fillRect(Math.round(b.x + Math.sin(s.t * 14 + i) * 6), Math.round(b.y + s.t * 170 * b.s), 3, 1 + ((Math.floor(s.t * 30) + i) % 3)));
    }, onComplete: () => g.destroy() });
  }

  // ───────── 별 비추는 기계 ─────────
  private project() {
    const { scene } = this.host;
    if (this.stars) return this.dim();
    experience('school-stars');
    const key = 'school-stars-sky';
    if (!scene.textures.exists(key)) {
      const size = 512;
      const texture = scene.textures.createCanvas(key, size, size)!;
      const g = texture.getContext();
      let seed = 7;
      const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      const at = () => {
        const a = rand() * Math.PI * 2;
        const r = Math.sqrt(rand()) * 250;
        return [256 + Math.cos(a) * r, 256 + Math.sin(a) * r] as const;
      };
      for (let i = 0; i < 330; i++) {
        const [x, y] = at();
        g.fillStyle = ['#ffffff', '#bfe2ff', '#ffe9b0'][i % 3];
        const big = i % 11 === 0 ? 3 : i % 4 === 0 ? 2 : 1;
        g.fillRect(Math.round(x), Math.round(y), big, big);
      }
      g.strokeStyle = '#9fd0ff';
      g.fillStyle = '#fff3c9';
      g.lineWidth = 1;
      for (let k = 0; k < 9; k++) {
        const [cx, cy] = [256 + Math.cos(k * 0.7) * (70 + (k % 3) * 62), 256 + Math.sin(k * 0.7) * (70 + (k % 3) * 62)];
        const line = Array.from({ length: 5 }, () => [cx + (rand() - 0.5) * 82, cy + (rand() - 0.5) * 82] as const).sort((p, q) => p[0] - q[0]);
        g.beginPath();
        line.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
        g.stroke();
        for (const [x, y] of line) g.fillRect(Math.round(x) - 2, Math.round(y) - 2, 4, 4);
      }
      texture.refresh();
    }
    const p = gridToWorld(ROOM_AT + 9.5, ROOM_AT + 8.5);
    const veil = scene.add.graphics().setDepth(this.host.above - 0.2).setAlpha(0);
    const corners = [[0, 0], [20, 0], [20, 18], [0, 18]].map(([x, y]) => gridToWorld(ROOM_AT + x, ROOM_AT + y));
    const far = (way: (c: { x: number; y: number }) => number) => corners.reduce((best, c) => (way(c) > way(best) ? c : best));
    const [w, n, e, s] = [far((c) => -c.x), far((c) => -c.y), far((c) => c.x), far((c) => c.y)];
    poly(veil.fillStyle(0x070b24, 0.62), [w.x, w.y - 76, n.x, n.y - 76, e.x, e.y - 76, e.x, e.y, s.x, s.y, w.x, w.y]);
    const sky = scene.add.image(0, 0, key).setBlendMode('ADD');
    const stars = scene.add.container(p.x, p.y - 20, [sky]).setScale(1.05, 0.55).setDepth(this.host.above - 0.1).setAlpha(0);
    this.host.keep(veil);
    this.host.keep(stars);
    this.veil = veil;
    this.stars = stars;
    scene.tweens.add({ targets: [veil, stars], alpha: 1, duration: 900 });
    scene.tweens.add({ targets: sky, rotation: 1.6, duration: 26_000 });
    this.notes([[76, 0, 0.5], [83, 0.4, 0.5], [88, 0.8, 0.9], [95, 1.3, 1.2]], 'sine', 0.08);
    this.later(25_000, () => this.stars === stars && this.dim());
  }

  private dim() {
    const [stars, veil] = [this.stars, this.veil];
    this.stars = this.veil = undefined;
    this.host.scene.tweens.add({ targets: [stars, veil], alpha: 0, duration: 700, onComplete: () => {
      stars?.destroy();
      veil?.destroy();
    } });
  }

  // ───────── 옥상의 깃발 ─────────
  private hangFlags() {
    const { scene } = this.host;
    if (!this.flags) {
      this.flags = scene.add.graphics();
      this.host.keep(this.flags);
    }
    const g = this.flags.clear().setDepth(this.host.above - 2);
    for (const [ax, ay, bx, by] of FLAG_LINES) {
      const a = gridToWorld(ROOM_AT + ax + 0.5, ROOM_AT + ay + 0.5);
      const b = gridToWorld(ROOM_AT + bx + 0.5, ROOM_AT + by + 0.5);
      const n = Math.round(Math.hypot(b.x - a.x, b.y - a.y) / 13);
      const at = (t: number) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t - 54 + Math.sin(Math.PI * t) * 13 });
      g.lineStyle(1, 0x4d4038, 0.9).beginPath().moveTo(a.x, a.y - 54);
      for (let i = 1; i <= n; i++) g.lineTo(at(i / n).x, at(i / n).y);
      g.strokePath();
      for (let i = 0; i < n; i++) {
        const p = at((i + 0.25) / n);
        const q = at((i + 0.85) / n);
        g.fillStyle(FLAG_COLORS[(i + ax) % 5], 1).fillTriangle(Math.round(p.x), Math.round(p.y), Math.round(q.x), Math.round(q.y), Math.round((p.x + q.x) / 2), Math.round((p.y + q.y) / 2) + 9);
      }
    }
  }
}

/** 교정의 종(hills/schoolyard.ts의 city/dt-r-bell 자리) */
const YARD_BELL = [55, 43] as const;
