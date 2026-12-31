import type Phaser from 'phaser';
import { arrowArt, glowArt } from '../art/guideArt';
import { depthOf, tileCenter, viewTurn } from '../iso';

/**
 * 할 일 표시(2026-12-29): 지금 할 수 있는 일이 있는 물건 위에만 뜨는 도트 말풍선. 목장과 과수원이 함께 쓴다.
 * 그림은 한 장(sprites/ranch/marks.webp, 칸 24×28, 한 줄 여덟)이고 차례는 MARK_ICONS, 처음 한 바퀴의 화살표, 말풍선 없는 작은 그림(BARE), 나중에 더한 말풍선(MORE_ICONS)이다.
 * 화면에 드는 것만 그리고, 받은 것이나 화면 방향이 바뀔 때만 자리를 다시 놓는다. 까딱임은 0.6초에 1px이다.
 */
const MARK_ICONS = [
  'feed', 'water', 'heart', 'star', 'coin', 'flag', 'sprout', 'axe', 'soil', 'egg', 'duck_egg', 'truffle', 'wool', 'goat_milk', 'milk', 'honey',
  'apple', 'tangerine', 'cherry', 'pear', 'peach', 'persimmon', 'star_apple', 'honey_tangerine', 'dew_cherry', 'moon_pear', 'rose_peach', 'dusk_persimmon',
] as const;
/** 말풍선 없이도 그릴 수 있는 것: 동물이 여럿 모여 있으면 말풍선이 서로와 동물을 가린다 */
const BARE: readonly MarkIcon[] = ['heart', 'star', 'egg', 'duck_egg', 'truffle', 'wool', 'goat_milk', 'milk'];
/** 앞의 번호가 밀리지 않게 끝에 더한 말풍선: 돌 위의 열매, 발자국 */
const MORE_ICONS = ['offer', 'paw'] as const;
export type MarkIcon = (typeof MARK_ICONS)[number] | (typeof MORE_ICONS)[number];

export interface TodoMark {
  id: string;
  /** 맵의 칸(소수도 된다) */
  x: number;
  y: number;
  /** 칸 바닥에서 말풍선 꼬리까지의 높이(px). 땅의 높이까지 더해서 준다 */
  lift: number;
  /** 없으면 화살표만 선다(guide와 함께) */
  icon?: MarkIcon;
  /** 처음 한 바퀴의 지금 할 일: 위에 화살표가 선다 */
  guide?: boolean;
  /** 말풍선 없이 작은 그림만(BARE에 든 것) */
  bare?: boolean;
  /** 느낌표(pressMarks.ts): 새것은 금색으로 통통 뛰고, 본 것은 작고 옅게 멈춰 있다. next는 하던 이야기의 다음 자리: 큰 금빛 화살표 */
  bang?: 'new' | 'seen' | 'next';
  /** next와 함께: 바닥의 빛이 깔리는 칸과 그 땅의 높이 */
  glow?: { x: number; y: number; lift: number };
}

/** 그림 한 장: 칸 크기와, 물건 위에 오는 점(꼬리 끝)의 y */
const SHEETS = {
  todo: { key: 'sprites/ranch/marks.webp', w: 24, h: 28, tail: 26 },
  bang: { key: 'sprites/marks/bang.webp', w: 12, h: 20, tail: 19 },
} as const;
const W = 24;
const H = 28;
const TAIL = SHEETS.todo.tail;
const ARROW = MARK_ICONS.length;
/** 느낌표가 1초에 한 번 뛰는 높이(px). TICK_MS마다 한 칸 */
const HOP = [0, 2, 3, 2, 0, 0, 0, 0, 0, 0] as const;
const ICON_FRAMES = new Map<MarkIcon, number>([
  ...MARK_ICONS.map((icon, i) => [icon, i] as const),
  ...MORE_ICONS.map((icon, i) => [icon, ARROW + 1 + BARE.length + i] as const),
]);
/** 이름표(DOM)보다 아래, 맵의 모든 그림보다 위 */
const DEPTH = 90000;
const TICK_MS = 100;
const BOB_MS = 600;
/** 다음 자리의 화살표가 뛰는 높이(px)와 한 번 뛰는 시간(ms) */
const LEAP = 9;
const LEAP_MS = 640;
/** 바닥 그림 위, 선 것들의 아래 */
const FLOOR = 60;
/** 위쪽 한 줄의 아래로 화살표가 들어갈 틈(화면 px)과, 한 줄이 어디 있든 지키는 높이 */
const NEXT_GAP = 44;
const NEXT_TOP = 96;
const NEXT_ARROW = 'story-arrow';
const NEXT_GLOW = 'story-glow';

interface Shown {
  mark: TodoMark;
  bubble?: Phaser.GameObjects.Image;
  arrow?: Phaser.GameObjects.Image;
  glow?: Phaser.GameObjects.Image;
  x: number;
  y: number;
  /** 다음 자리의 화살표가 실제로 선 높이 */
  top?: number;
  on: boolean;
}

export class TodoMarks {
  private readonly shown = new Map<string, Shown>();
  private turn = viewTurn();
  private last = 0;
  private bob = 0;
  private hop = 0;
  private ready = false;
  private gone = false;
  private hidden = false;
  private readonly sheet: (typeof SHEETS)[keyof typeof SHEETS];
  /** 그림을 고친 횟수(성능 확인용) */
  writes = 0;
  /** 다음 자리의 화살표 끝이 이보다 위로 가지 않는다(화면 px) */
  nextTop = NEXT_TOP;

  /** 아래 큰 단추의 화면 네모. 화살표가 겹치면 그 아래로 비켜 선다 */
  block?: { left: number; right: number; top: number; bottom: number };

  /** 다음 자리의 화살표 끝이 설 높이(모두 화면 px). head는 그 위, foot은 바닥 */
  stand(x: number, head: number, foot: number) {
    const top = Math.min(Math.max(head, this.nextTop), foot);
    const b = this.block;
    if (!b || x < b.left - 16 || x > b.right + 16 || top < b.top || top - NEXT_GAP > b.bottom) return top;
    return Math.min(b.bottom + NEXT_GAP, foot);
  }

  /** 위쪽 한 줄의 아래 끝을 알린다: 화살표는 그 아래에 선다 */
  under(line: number) {
    this.nextTop = Math.max(NEXT_TOP, line + NEXT_GAP);
  }

  constructor(private readonly scene: Phaser.Scene, sheet: keyof typeof SHEETS = 'todo') {
    this.sheet = SHEETS[sheet];
    const { key, w, h } = this.sheet;
    if (scene.textures.exists(key)) this.ready = true;
    else {
      const source = new Image();
      source.onload = () => {
        if (this.gone) return;
        if (!scene.textures.exists(key)) scene.textures.addSpriteSheet(key, source, { frameWidth: w, frameHeight: h });
        this.ready = true;
        for (const s of this.shown.values()) this.put(s);
      };
      source.src = import.meta.env.BASE_URL + key;
    }
    scene.events.on('update', this.tick, this);
  }

  set(marks: readonly TodoMark[]) {
    const ids = new Set(marks.map((m) => m.id));
    for (const [id, s] of this.shown) {
      if (ids.has(id)) continue;
      this.drop(s);
      this.shown.delete(id);
    }
    for (const mark of marks) {
      const old = this.shown.get(mark.id);
      const m = old?.mark;
      if (m && m.x === mark.x && m.y === mark.y && m.lift === mark.lift && m.icon === mark.icon && !m.guide === !mark.guide && !m.bare === !mark.bare && m.bang === mark.bang && m.glow?.x === mark.glow?.x && m.glow?.y === mark.glow?.y) continue;
      const s: Shown = old ?? { mark, x: 0, y: 0, on: false };
      s.mark = mark;
      this.shown.set(mark.id, s);
      this.put(s);
    }
  }

  /** 걸어 다니는 것 위의 표시를 따라 옮긴다. 그림은 그대로 두고 자리만 고친다 */
  move(id: string, x: number, y: number) {
    const s = this.shown.get(id);
    if (!s || (s.mark.x === x && s.mark.y === y)) return;
    s.mark = { ...s.mark, x, y };
    const c = tileCenter(x, y);
    const nx = Math.round(c.x);
    const ny = Math.round(c.y - s.mark.lift);
    if (nx === s.x && ny === s.y) return;
    s.x = nx;
    s.y = ny;
    if (s.on) this.place(s);
  }

  /** 인터페이스를 숨기는 동안 그리지도 눌리지도 않는다 */
  show(on: boolean) {
    this.hidden = !on;
    for (const s of this.shown.values()) this.see(s);
  }

  /** 월드 좌표에 있는 표시. 손가락으로도 눌리게 말풍선보다 조금 넓게 본다. reach는 느낌표를 누르는 넓이의 절반(월드 px) */
  at(wx: number, wy: number, reach = 0): string | null {
    let best: string | null = null;
    let near = Infinity;
    for (const [id, s] of this.shown) {
      if (!s.on) continue;
      const { bare, guide, bang } = s.mark;
      const dx = Math.abs(s.x - wx);
      const dy = Math.abs((s.top ?? s.y) - (bang === 'next' ? 14 : bang ? 9 : bare ? 6 : 14) - wy);
      if (bang ? dx > reach || dy > reach : dx > (bare ? 10 : 15) || dy > (guide ? 26 : bare ? 10 : 16)) continue;
      if (dx + dy < near) { near = dx + dy; best = id; }
    }
    return best;
  }

  private put(s: Shown) {
    if (!this.ready) return;
    const { x, y, lift, icon, guide, bare, bang } = s.mark;
    const { key, h, tail } = this.sheet;
    const c = tileCenter(x, y);
    s.x = Math.round(c.x);
    s.y = Math.round(c.y - lift);
    this.writes++;
    if (bang === 'next') {
      this.next(s);
      return;
    }
    if (s.glow) {
      // 다음 자리였던 것이 보통 느낌표로 돌아간다
      s.glow.destroy();
      s.bubble?.destroy();
      s.glow = s.bubble = s.top = undefined;
    }
    if (icon || bang) {
      s.bubble ??= this.scene.add.image(0, 0, key).setOrigin(0.5, tail / h).setDepth(DEPTH);
      s.bubble.setFrame(!icon ? Number(bang === 'seen') : bare && BARE.includes(icon) ? ARROW + 1 + BARE.indexOf(icon) : ICON_FRAMES.get(icon)!);
    } else {
      s.bubble?.destroy();
      s.bubble = undefined;
    }
    if (guide) s.arrow ??= this.scene.add.image(0, 0, key, ARROW).setOrigin(0.5, TAIL / H).setDepth(DEPTH + 1);
    else {
      s.arrow?.destroy();
      s.arrow = undefined;
    }
    this.see(s);
    this.place(s);
  }

  /** 하던 이야기의 다음 자리: 화살표와 바닥의 빛 */
  private next(s: Shown) {
    const { textures, add } = this.scene;
    if (!textures.exists(NEXT_ARROW)) textures.addCanvas(NEXT_ARROW, arrowArt());
    if (!textures.exists(NEXT_GLOW)) textures.addCanvas(NEXT_GLOW, glowArt());
    if (!s.glow) {
      s.bubble?.destroy();
      s.bubble = add.image(0, 0, NEXT_ARROW).setOrigin(0.5, 1).setDepth(DEPTH + 2);
      s.glow = add.image(0, 0, NEXT_GLOW);
    }
    const { x, y, lift } = s.mark.glow ?? { x: s.mark.x, y: s.mark.y, lift: 0 };
    const c = tileCenter(x, y);
    s.glow.setPosition(Math.round(c.x), Math.round(c.y - lift)).setDepth(lift ? depthOf(x, y) + 11 : FLOOR);
    this.see(s);
    this.place(s);
  }

  private place(s: Shown) {
    s.bubble?.setPosition(s.x, s.y - (!s.mark.bang ? this.bob : s.mark.bang === 'new' ? this.hop : 0));
    // 화살표는 말풍선과 엇갈려 움직여 먼저 눈에 든다.
    s.arrow?.setPosition(s.x, s.y - (s.bubble ? (s.mark.bare ? 14 : TAIL) : 0) + (this.bob ? 1 : -1));
  }

  private see(s: Shown) {
    const v = this.scene.cameras.main.worldView;
    s.on = !this.hidden && s.x > v.x - W && s.x < v.right + W && s.y > v.y && s.y < v.bottom + H * 2;
    if (s.bubble && s.bubble.visible !== s.on) s.bubble.setVisible(s.on);
    if (s.arrow && s.arrow.visible !== s.on) s.arrow.setVisible(s.on);
    if (s.glow && s.glow.visible !== s.on) s.glow.setVisible(s.on);
  }

  private tick(time: number) {
    if (!this.shown.size) return;
    for (const s of this.shown.values()) {
      if (s.mark.bang !== 'next' || !s.on || !s.glow) continue;
      const up = Math.abs(Math.sin((time * Math.PI) / LEAP_MS));
      // 키 큰 것의 위가 화면 밖이면 보이는 데까지 내려온다
      const { worldView, zoom } = this.scene.cameras.main;
      s.top = worldView.y + this.stand((s.x - worldView.x) * zoom, (s.y - worldView.y) * zoom, (s.y + s.mark.lift - worldView.y) * zoom) / zoom;
      s.bubble!.y = s.top - up * LEAP;
      s.glow.alpha = 0.95 - up * 0.4;
    }
    if (time - this.last < TICK_MS) return;
    this.last = time;
    if (this.turn !== viewTurn()) {
      this.turn = viewTurn();
      for (const s of this.shown.values()) this.put(s);
      return;
    }
    const bob = Math.floor(time / BOB_MS) % 2;
    const hop = HOP[Math.floor(time / TICK_MS) % HOP.length];
    const moved = bob !== this.bob;
    const hopped = hop !== this.hop;
    this.bob = bob;
    this.hop = hop;
    for (const s of this.shown.values()) {
      const was = s.on;
      this.see(s);
      if (s.on && (!was || (s.mark.bang ? hopped && s.mark.bang === 'new' : moved))) this.place(s);
    }
  }

  private drop(s: Shown) {
    s.glow?.destroy();
    s.bubble?.destroy();
    s.arrow?.destroy();
  }

  destroy() {
    this.gone = true;
    this.scene.events.off('update', this.tick, this);
    for (const s of this.shown.values()) this.drop(s);
    this.shown.clear();
  }
}
