import { propArt } from '../game/interiorTurn';
import type { HillMap } from '../game/hillMaps';
import { hasSprite, spritePixels, type SpriteName } from './sprites';

/**
 * 모래 위에 길게 눕는 달그림자(2026-12-28, Outland.dune): 선 물건의 모습을 월드의 한 방향(MOON)으로 눕혀 땅의 칸 자리에 새겨 둔다.
 * 월드에 새기므로 화면을 돌리면 그림자도 함께 돈다. 바닥과 맵 밖을 구울 때만 읽고, 매 프레임 하는 일은 없다.
 */
/** 그림자가 눕는 쪽(월드 칸, 길이 1)과 높이 1px마다 길어지는 칸 */
export const MOON = { x: 0.96, y: 0.28 } as const;
export const MOON_LONG = 0.055;
/** 한 칸을 나눈 수와 맵 둘레로 셈하는 칸 */
const FINE = 16;
const PAD = 30;

export interface Caster {
  sprite: SpriteName;
  x: number;
  y: number;
  w: number;
  d: number;
}

export class MoonField {
  private readonly span: number;
  private readonly dark: Uint8Array;

  constructor(size: number) {
    this.span = (size + PAD * 2) * FINE;
    this.dark = new Uint8Array(this.span * this.span);
  }

  /** (x, y) 칸 자리가 그림자에 덮인 정도 0~1 */
  read(x: number, y: number) {
    const i = Math.floor((x + PAD) * FINE);
    const j = Math.floor((y + PAD) * FINE);
    return i < 0 || j < 0 || i >= this.span || j >= this.span ? 0 : this.dark[i + j * this.span] / 255;
  }

  private put(x: number, y: number, v: number) {
    const i = Math.round((x + PAD) * FINE);
    const j = Math.round((y + PAD) * FINE);
    if (i < 1 || j < 1 || i >= this.span || j >= this.span) return;
    for (const at of [i + j * this.span, i - 1 + j * this.span, i + (j - 1) * this.span, i - 1 + (j - 1) * this.span]) if (this.dark[at] < v) this.dark[at] = v;
  }

  /** 물건 하나의 그림자를 새긴다. 긴 물건은 긴 쪽을 따라, 네모난 것은 달을 마주 보고 선 것으로 본다. */
  cast({ sprite, x, y, w, d }: Caster) {
    let { name, flip } = propArt(sprite, w, d, hasSprite, 0);
    if (!hasSprite(name)) return false;
    // 앞에 오면 밑동만 남는 것도 그림자는 늘 온 모습이다.
    const other = propArt(sprite, w, d, hasSprite, 2);
    if (hasSprite(other.name) && spritePixels(other.name).height > spritePixels(name).height * 1.3) ({ name, flip } = other);
    const art = spritePixels(name);
    const cx = x + w / 2;
    const cy = y + d / 2;
    // 그림에서 오른쪽으로 1px 가면 땅에서 가는 만큼
    const side = w > d ? { x: 1 / 16, y: 0 } : d > w ? { x: 0, y: -1 / 16 } : { x: MOON.y / 26, y: -MOON.x / 26 };
    const tilt = w > d ? 0.5 : d > w ? -0.5 : 0;
    const base = art.height - (w + d) * 4;
    // 밑동의 뒤쪽은 둥글다: 그림자가 반듯하게 잘려 시작하지 않는다.
    let left = art.width;
    let right = 0;
    for (let j = Math.max(0, Math.floor(base) - 6); j < art.height; j++) {
      for (let i = 0; i < art.width; i++) {
        if (art.data[(i + j * art.width) * 4 + 3] < 128) continue;
        left = Math.min(left, i);
        right = Math.max(right, i);
      }
    }
    const half = Math.max(1, (right - left) / 2);
    for (let i = 0; i < art.width; i++) {
      const dx = i + 0.5 - art.width / 2;
      const col = flip ? art.width - 1 - i : i;
      const foot = base + dx * tilt;
      const at = (col - (left + right) / 2) / half;
      const round = tilt ? 0 : (Math.sqrt(Math.max(0, 1 - at * at)) - 0.7) * (half / 28);
      for (let j = 0; j < art.height; j++) {
        if (art.data[(col + j * art.width) * 4 + 3] < 128) continue;
        const high = Math.max(0, foot - j);
        const long = high * MOON_LONG - round * Math.max(0, 1 - high / 40);
        this.put(cx + side.x * dx + MOON.x * long, cy + side.y * dx + MOON.y * long, 255 - Math.min(120, high * 0.9));
      }
    }
    return true;
  }
}

/** 땅에 납작하게 깔려 그림자가 없는 것 */
const FLAT = /rug|slabs|carpet/;
const made = new WeakMap<HillMap, MoonField>();
/** 맵 자료마다 한 번, 물건 하나씩 끊어 새긴다. 그림을 아직 못 읽은 것이 있으면 기억하지 않는다. */
export function* moonField(data: HillMap, size: number, far: readonly Caster[] = []): Generator<void, MoonField, void> {
  const old = made.get(data);
  if (old) return old;
  const field = new MoonField(size);
  let whole = true;
  if (!data.outland?.dune?.tent) {
    for (const one of [...(data.props ?? []), ...data.trees.map((t) => ({ ...t, w: 1, d: 1 })), ...far]) {
      if (FLAT.test(one.sprite)) continue;
      if (!field.cast(one)) whole = false;
      yield;
    }
  }
  if (whole) made.set(data, field);
  return field;
}
