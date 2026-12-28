import Phaser from 'phaser';
import { ashLight, PART } from '../art/ashField';
import { hash2 } from '../art/pixels';
import { gridToWorld, viewTurn, worldToGrid } from '../iso';
import { sound } from '../sound/engine';
import type { HillMap } from './hillMaps';
import type { Outland } from './outland';
import type { Hill } from './terrain';

/**
 * 재가 앉은 땅(Outland.still.ash)의 움직임(2026-12-28): 잿빛 재가 느리고 드물게 내리고, 용암의 금이 아주 느리게 밝아졌다 어두워지고, 열두 초쯤에 한 번 먼 구름 속이 희어진 뒤 늦게 울린다.
 * 불빛과 번쩍임은 바깥 그림을 구울 때 함께 구운 작은 그림의 진하기만 바꾼다. 바닥을 기는 덩굴 줄기도 방향마다 한 번 그려 둔다.
 * 움직임을 줄인 기기에서는 재와 번쩍임이 없고 불빛이 멈춰 있다.
 */
const ASH = 'ash-fall';
const ASH_COUNT = 22;
const TICK_MS = 50;
const EMBER = 'ash-ember';
const FLASH = 'ash-flash';
const VINE = 'ash-vine';
/** 용암의 불빛이 한 번 밝아졌다 어두워지는 동안(ms) */
const BREATH_MS = 6800;
/** 번쩍임의 사이(ms)와 그 뒤 울림까지(ms) */
const FLASH_EVERY = 12_000;
const RUMBLE_AFTER = 1400;
/** 사람과 물건 위, 이름표와 말풍선 아래 */
const DEPTH_ASH = 49_000;
/** 바깥 그림(-1) 위, 바닥(0) 아래 */
const DEPTH_FAR = -0.9;
/** 바닥 바로 위(바닥의 표시보다 아래) */
const DEPTH_VINE = 0.3;
const calm = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;

/** 재 세 가지: 넓은 조각, 작은 조각, 점 */
function ashArt() {
  const c = document.createElement('canvas');
  c.width = 9;
  c.height = 2;
  const g = c.getContext('2d')!;
  g.fillStyle = '#b4b0ab';
  g.fillRect(0, 0, 2, 1);
  g.fillRect(4, 0, 1, 1);
  g.fillRect(7, 0, 1, 1);
  g.fillStyle = '#86827e';
  g.fillRect(1, 1, 2, 1);
  g.fillRect(4, 1, 1, 1);
  return c;
}

/** 덩굴 줄기 하나를 지금 보는 방향으로 그린다. 두꺼운 마른 줄기에 짧은 가시와 껍질 밑의 불씨가 있다. */
export function vinePoints(cells: readonly (readonly [number, number])[]) {
  const at = cells.map(([x, y], i) => {
    const w = gridToWorld(x + 0.5, y + 0.5);
    // 곧은 줄이 되지 않게 가운데 칸들은 조금씩 비켜 간다.
    const off = i && i < cells.length - 1 ? hash2(x * 7, y * 5) - 0.5 : 0;
    return { x: w.x + off * 9, y: w.y + off * 6 };
  });
  const out: { x: number; y: number }[] = [];
  for (let i = 0; i < at.length - 1; i++) {
    const [a, b, c, d] = [at[Math.max(0, i - 1)], at[i], at[i + 1], at[Math.min(at.length - 1, i + 2)]];
    for (let k = 0; k < 28; k++) {
      const t = k / 28;
      const f = (p: number, q: number, r: number, s: number) => 0.5 * (2 * q + (r - p) * t + (2 * p - 5 * q + 4 * r - s) * t * t + (3 * q - p - 3 * r + s) * t * t * t);
      out.push({ x: f(a.x, b.x, c.x, d.x) + Math.sin((i + t) * 5.1) * 1.8, y: f(a.y, b.y, c.y, d.y) + Math.cos((i + t) * 4.3) * 1.2 });
    }
  }
  return out;
}

/** hot이면 마디마다 불씨를 머금은 줄기(기믹이 따라가는 것), 아니면 마른 줄기 */
function vineArt(points: readonly { x: number; y: number }[], hot: boolean) {
  const pad = 9;
  const left = Math.floor(Math.min(...points.map((p) => p.x))) - pad;
  const top = Math.floor(Math.min(...points.map((p) => p.y))) - pad;
  const c = document.createElement('canvas');
  c.width = Math.ceil(Math.max(...points.map((p) => p.x))) + pad - left;
  c.height = Math.ceil(Math.max(...points.map((p) => p.y))) + pad - top;
  const g = c.getContext('2d')!;
  const dot = (x: number, y: number, w: number, h: number, color: string) => {
    g.fillStyle = color;
    g.fillRect(Math.round(x - left - w / 2), Math.round(y - top - h / 2), w, h);
  };
  for (const { x, y } of points) dot(x + 1, y + 3, 7, 3, 'rgba(16,14,15,0.4)');
  // 줄기에서 갈라진 가는 덩굴손
  points.forEach(({ x, y }, i) => {
    if (i % 23 !== 11) return;
    const way = (i / 23) & 1 ? 1 : -1;
    for (let k = 0; k < 9; k++) dot(x + k * 0.9 * way, y - Math.sin(k * 0.5) * 3 + k * 0.45 * way, 2, 2, k > 6 ? '#8a4a32' : '#4a2620');
  });
  for (const { x, y } of points) dot(x, y, 6, 5, '#21130f');
  for (const { x, y } of points) dot(x, y, 4, 3, hot ? '#8a4a36' : '#6b3a32');
  points.forEach(({ x, y }, i) => {
    dot(x - 0.6, y - 1, 2, 1, hot ? (i % 9 < 5 ? '#b87558' : '#985a44') : i % 9 < 5 ? '#9a5a4a' : '#7c463a');
    if (i % 13 === 4) dot(x + (i % 2 ? 3 : -3), y - 2, 1, 3, '#3a1f19');
  });
  // 마디마다 머금은 불씨
  points.forEach(({ x, y }, i) => {
    if (!hot || i % 28 !== 14) return;
    dot(x, y, 14, 8, 'rgba(232,100,30,0.16)');
    dot(x, y, 10, 6, 'rgba(232,100,30,0.26)');
    dot(x, y, 6, 5, '#7a2f12');
    dot(x, y, 5, 3, '#f0923a');
    dot(x - 0.5, y - 0.5, 2, 2, '#ffd794');
  });
  return { canvas: c, left, top };
}

interface Flake {
  image: Phaser.GameObjects.Image;
  x: number;
  y: number;
  fall: number;
  late: number;
}

export class AshAir {
  private out: Outland | null = null;
  private flakes: Flake[] = [];
  private ember: Phaser.GameObjects.Image | null = null;
  private flash: Phaser.GameObjects.Image | null = null;
  private vines: { image: Phaser.GameObjects.Image; key: string; cells: readonly (readonly [number, number])[] }[] = [];
  /** 지금 깔린 불빛 그림의 방향(-1이면 아직 없음) */
  private lit = -1;
  private at = 0;
  private bolt = 0;
  private rumble = 0;

  constructor(private readonly scene: Phaser.Scene) {}

  /** keep에 넘긴 그림은 맵을 떠날 때 부르는 쪽이 지운다. */
  enter(data: HillMap, _hill: Hill, keep: (image: Phaser.GameObjects.Image) => void) {
    this.leave();
    const ash = data.outland?.still?.ash;
    if (!ash) return;
    this.out = data.outland!;
    const { textures, add } = this.scene;
    if (!textures.exists(ASH)) {
      const made = textures.addCanvas(ASH, ashArt())!;
      made.add(0, 0, 0, 0, 3, 2);
      made.add(1, 0, 4, 0, 2, 2);
      made.add(2, 0, 7, 0, 1, 1);
    }
    this.ember = add.image(0, 0, '__DEFAULT').setOrigin(0, 0).setScale(PART).setDepth(DEPTH_FAR).setBlendMode(Phaser.BlendModes.ADD).setVisible(false);
    this.flash = add.image(0, 0, '__DEFAULT').setOrigin(0, 0).setScale(PART).setDepth(DEPTH_FAR).setBlendMode(Phaser.BlendModes.ADD).setVisible(false);
    keep(this.ember);
    keep(this.flash);
    (ash.vines ?? []).forEach((cells, i) => {
      const image = add.image(0, 0, '__DEFAULT').setOrigin(0, 0).setDepth(DEPTH_VINE);
      this.vines.push({ image, key: `${VINE}${i}`, cells });
      keep(image);
    });
    this.relayout();
    this.bolt = performance.now() + FLASH_EVERY * 0.6;
    this.rumble = 0;
    if (calm?.matches) return;
    for (let i = 0; i < ASH_COUNT; i++) {
      const image = add.image(0, 0, ASH, i % 3).setDepth(DEPTH_ASH).setAlpha(0.4 + (i % 4) * 0.11);
      this.flakes.push({ image, x: hash2(i, 3) * 700, y: hash2(i, 9) * 700, fall: 7 + (i % 5) * 2.4, late: i * 1.9 });
      keep(image);
    }
  }

  leave() {
    const { textures } = this.scene;
    this.ember?.setTexture('__DEFAULT');
    this.flash?.setTexture('__DEFAULT');
    for (const { image, key } of this.vines) {
      image.setTexture('__DEFAULT');
      if (textures.exists(key)) textures.remove(key);
    }
    for (const key of [EMBER, FLASH]) if (textures.exists(key)) textures.remove(key);
    this.out = null;
    this.ember = this.flash = null;
    this.flakes = [];
    this.vines = [];
    this.lit = -1;
  }

  /** 화면을 돌린 뒤: 덩굴을 새 방향으로 다시 그리고, 불빛은 바깥 그림이 깔릴 때 갈아 끼운다. */
  relayout() {
    this.lit = -1;
    this.ember?.setVisible(false);
    this.flash?.setVisible(false);
    const { textures } = this.scene;
    for (const { image, key, cells } of this.vines) {
      const { canvas, left, top } = vineArt(vinePoints(cells), key === `${VINE}0`);
      image.setTexture('__DEFAULT');
      if (textures.exists(key)) textures.remove(key);
      textures.addCanvas(key, canvas);
      image.setTexture(key).setPosition(left, top);
    }
  }

  /** 바깥 그림이 구워졌으면 딸린 불빛을 깐다. */
  private light() {
    const r = viewTurn();
    const made = this.out && ashLight(this.out, r);
    if (!made || !this.ember || !this.flash) return;
    const { textures } = this.scene;
    for (const [image, key, canvas] of [[this.ember, EMBER, made.ember], [this.flash, FLASH, made.flash]] as const) {
      image.setTexture('__DEFAULT');
      if (textures.exists(key)) textures.remove(key);
      textures.addCanvas(key, canvas)!.setFilter(Phaser.Textures.FilterMode.LINEAR);
      image.setTexture(key).setPosition(made.left, made.top);
    }
    this.ember.setVisible(true).setAlpha(0.7);
    this.lit = r;
  }

  update(time: number) {
    if (!this.out || time < this.at) return;
    const passed = Math.min(200, time - this.at + TICK_MS);
    this.at = time + TICK_MS;
    if (this.lit < 0) this.light();
    if (calm?.matches) return;
    if (this.ember?.visible) this.ember.setAlpha(Math.round((0.66 + 0.34 * Math.sin((time / BREATH_MS) * Math.PI * 2)) * 40) / 40);
    const now = performance.now();
    if (now > this.bolt) {
      this.bolt = now + FLASH_EVERY * (0.85 + Math.random() * 0.4);
      this.rumble = now + RUMBLE_AFTER;
      if (this.flash && this.lit >= 0) {
        this.flash.setVisible(true).setAlpha(0);
        this.scene.tweens.add({ targets: this.flash, alpha: { from: 0, to: 0.34 }, duration: 90, yoyo: true, hold: 60, repeat: 1, repeatDelay: 120, onComplete: () => this.flash?.setVisible(false) });
      }
    }
    if (this.rumble && now > this.rumble) {
      this.rumble = 0;
      sound.play('run_rumble');
    }
    const view = this.scene.cameras.main.worldView;
    if (!view.width) return;
    const roof = this.out.still!.ash!.roof;
    // 재는 땅에 붙어 있는 것처럼 보이게 월드 자리로 두고, 화면을 벗어나면 반대쪽에서 다시 든다.
    for (const flake of this.flakes) {
      flake.y += (flake.fall * passed) / 1000;
      flake.x += ((3 + Math.sin(time / 2100 + flake.late) * 6) * passed) / 1000;
      const x = Math.round(view.x + ((((flake.x - view.x) % view.width) + view.width) % view.width));
      const y = Math.round(view.y + ((((flake.y - view.y) % view.height) + view.height) % view.height));
      flake.image.setPosition(x, y);
      if (!roof) continue;
      const { gx, gy } = worldToGrid(x, y + 14);
      flake.image.setVisible(!(gx > roof[0] - 0.4 && gy > roof[1] - 0.4 && gx < roof[2] + 1.4 && gy < roof[3] + 1.4));
    }
  }
}
