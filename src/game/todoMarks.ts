import type Phaser from 'phaser';
import { tileCenter, viewTurn } from '../iso';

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
}

const KEY = 'sprites/ranch/marks.webp';
const W = 24;
const H = 28;
/** 꼬리 끝의 y. 이 점이 물건 위에 온다 */
const TAIL = 26;
const ARROW = MARK_ICONS.length;
const ICON_FRAMES = new Map<MarkIcon, number>([
  ...MARK_ICONS.map((icon, i) => [icon, i] as const),
  ...MORE_ICONS.map((icon, i) => [icon, ARROW + 1 + BARE.length + i] as const),
]);
/** 이름표(DOM)보다 아래, 맵의 모든 그림보다 위 */
const DEPTH = 90000;
const TICK_MS = 100;
const BOB_MS = 600;

interface Shown {
  mark: TodoMark;
  bubble?: Phaser.GameObjects.Image;
  arrow?: Phaser.GameObjects.Image;
  x: number;
  y: number;
  on: boolean;
}

export class TodoMarks {
  private readonly shown = new Map<string, Shown>();
  private turn = viewTurn();
  private last = 0;
  private bob = 0;
  private ready = false;
  private gone = false;
  /** 그림을 고친 횟수(성능 확인용) */
  writes = 0;

  constructor(private readonly scene: Phaser.Scene) {
    if (scene.textures.exists(KEY)) this.ready = true;
    else {
      const source = new Image();
      source.onload = () => {
        if (this.gone) return;
        if (!scene.textures.exists(KEY)) scene.textures.addSpriteSheet(KEY, source, { frameWidth: W, frameHeight: H });
        this.ready = true;
        for (const s of this.shown.values()) this.put(s);
      };
      source.src = import.meta.env.BASE_URL + KEY;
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
      if (m && m.x === mark.x && m.y === mark.y && m.lift === mark.lift && m.icon === mark.icon && !m.guide === !mark.guide && !m.bare === !mark.bare) continue;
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

  /** 월드 좌표에 있는 표시. 손가락으로도 눌리게 말풍선보다 조금 넓게 본다 */
  at(wx: number, wy: number): string | null {
    let best: string | null = null;
    let near = Infinity;
    for (const [id, s] of this.shown) {
      if (!s.on) continue;
      const { bare, guide } = s.mark;
      const dx = Math.abs(s.x - wx);
      const dy = Math.abs(s.y - (bare ? 6 : 14) - wy);
      if (dx > (bare ? 10 : 15) || dy > (guide ? 26 : bare ? 10 : 16)) continue;
      if (dx + dy < near) { near = dx + dy; best = id; }
    }
    return best;
  }

  private put(s: Shown) {
    if (!this.ready) return;
    const { x, y, lift, icon, guide, bare } = s.mark;
    const c = tileCenter(x, y);
    s.x = Math.round(c.x);
    s.y = Math.round(c.y - lift);
    this.writes++;
    if (icon) {
      s.bubble ??= this.scene.add.image(0, 0, KEY).setOrigin(0.5, TAIL / H).setDepth(DEPTH);
      s.bubble.setFrame(bare && BARE.includes(icon) ? ARROW + 1 + BARE.indexOf(icon) : ICON_FRAMES.get(icon)!);
    } else {
      s.bubble?.destroy();
      s.bubble = undefined;
    }
    if (guide) s.arrow ??= this.scene.add.image(0, 0, KEY, ARROW).setOrigin(0.5, TAIL / H).setDepth(DEPTH + 1);
    else {
      s.arrow?.destroy();
      s.arrow = undefined;
    }
    this.see(s);
    this.place(s);
  }

  private place(s: Shown) {
    s.bubble?.setPosition(s.x, s.y - this.bob);
    // 화살표는 말풍선과 엇갈려 움직여 먼저 눈에 든다.
    s.arrow?.setPosition(s.x, s.y - (s.bubble ? (s.mark.bare ? 14 : TAIL) : 0) + (this.bob ? 1 : -1));
  }

  private see(s: Shown) {
    const v = this.scene.cameras.main.worldView;
    s.on = s.x > v.x - W && s.x < v.right + W && s.y > v.y && s.y < v.bottom + H * 2;
    if (s.bubble && s.bubble.visible !== s.on) s.bubble.setVisible(s.on);
    if (s.arrow && s.arrow.visible !== s.on) s.arrow.setVisible(s.on);
  }

  private tick(time: number) {
    if (!this.shown.size || time - this.last < TICK_MS) return;
    this.last = time;
    if (this.turn !== viewTurn()) {
      this.turn = viewTurn();
      for (const s of this.shown.values()) this.put(s);
      return;
    }
    const bob = Math.floor(time / BOB_MS) % 2;
    const moved = bob !== this.bob;
    this.bob = bob;
    for (const s of this.shown.values()) {
      const was = s.on;
      this.see(s);
      if (s.on && (moved || !was)) this.place(s);
    }
  }

  private drop(s: Shown) {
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
