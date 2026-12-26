import type Phaser from 'phaser';
import { sprite } from '../art/sprites';
import { keepDepth } from '../iso';
import { snackAt, SNACKS } from './stalls';

/**
 * 음식을 들고 먹는 모습(2026-12-26). 사람(avatar.ts)이 하나씩 갖고, 사람 그림을 옮길 때 함께 옮긴다. 나와 남이 같은 것을 쓴다.
 * 음식(네 단계), 두 손, 뜨거운 음식의 김까지 그림 셋이다. 칸은 바뀔 때만 바꾸고 화면 밖이면 숨기고 아무것도 하지 않는다.
 */
const HELD = 'snack/held';
export const FX = '__snack-fx';
const CELL = 16;
/** 한 입 먹는 때(ms)마다 음식이 한 단계 줄고, 다 먹은 뒤 잠깐 빈 손을 보인다 */
const BITES = [1000, 2300, 3600] as const;
const EAT_MS = 5000;
/** 한 입 앞뒤로 입가에 들고 있는 시간 */
const LIFT_MS = 420;
const LOWER_MS = 260;
export const STEAM_MS = 220;
export const STEAM_FRAMES = 4;
const STEAM_W = 10;
const STEAM_H = 12;
/** 김이 피어오르는 높이(음식 아래에서, 먹는 법마다 음식 키가 다르다)와 얼굴을 비켜 옆으로 나가는 폭 */
const STEAM_UP = { bite: 9, pick: 8, bowl: 8 } as const;
const STEAM_SIDE = 7;

/** 김 네 장(음식 그림의 김과 같은 꺾인 두 줄기)과 두 손을 한 장에 한 번만 그린다. 요리하는 김(cookSteam.ts)도 쓴다 */
export function ensureFx(scene: Phaser.Scene) {
  if (scene.textures.exists(FX)) return;
  const canvas = document.createElement('canvas');
  canvas.width = STEAM_W * STEAM_FRAMES;
  canvas.height = STEAM_H + 4;
  const ctx = canvas.getContext('2d')!;
  for (let f = 0; f < STEAM_FRAMES; f++) {
    for (const [x0, phase] of [[2, 0], [5, 2]] as const) {
      const up = (f + phase) % STEAM_FRAMES;
      for (let y = 0; y < 6; y++) {
        const top = STEAM_H - 6 - up * 2;
        ctx.fillStyle = `rgba(244,247,255,${[0.95, 0.9, 0.7, 0.4][up]})`;
        ctx.fillRect(f * STEAM_W + x0 + [0, 1, 1, 0, 0, 1][y], top + y, 1, 1);
      }
    }
  }
  // 두 손: 살빛을 곱해 쓴다
  for (const x of [0, 7]) {
    ctx.fillStyle = '#5a4450';
    ctx.fillRect(x, STEAM_H, 3, 4);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x, STEAM_H, 3, 3);
  }
  const texture = scene.textures.addCanvas(FX, canvas)!;
  for (let f = 0; f < STEAM_FRAMES; f++) texture.add(`steam${f}`, 0, f * STEAM_W, 0, STEAM_W, STEAM_H);
  texture.add('hands', 0, 0, STEAM_H, 10, 4);
}

export interface HoldSpot {
  /** 음식 아래 가운데(월드 좌표) */
  x: number;
  y: number;
  depth: number;
  /** 등을 돌렸는지(음식은 몸 뒤에 있고 옆으로 조금 보인다) */
  back: boolean;
  /** 화면 오른쪽을 보는지 */
  flip: boolean;
}

export class Eating {
  /** 성능 확인용: 그림 칸을 바꾼 수 */
  static frameSets = 0;
  private readonly food: Phaser.GameObjects.Image;
  private readonly hands: Phaser.GameObjects.Image;
  private readonly steam: Phaser.GameObjects.Image | null;
  private readonly row: number;
  private readonly startedAt: number;
  private stage = 0;
  private steamFrame = -1;
  private bites = 0;

  private constructor(
    private readonly scene: Phaser.Scene,
    id: string,
    skin: number,
    /** 한 입 먹을 때(소리) */
    private readonly onBite: ((how: (typeof SNACKS)[number]['how']) => void) | null,
  ) {
    ensureFx(scene);
    if (!scene.textures.exists(HELD)) {
      const texture = scene.textures.addImage(HELD, sprite(HELD))!;
      for (let i = 0; i < SNACKS.length * 4; i++) texture.add(i, 0, (i % 4) * CELL, Math.floor(i / 4) * CELL, CELL, CELL);
    }
    this.row = snackAt(id);
    this.startedAt = scene.time.now;
    this.food = scene.add.image(0, 0, HELD, this.row * 4).setOrigin(0.5, 1);
    this.hands = scene.add.image(0, 0, FX, 'hands').setOrigin(0.5, 1).setTint(skin);
    this.steam = SNACKS[this.row].hot ? scene.add.image(0, 0, FX, 'steam0').setOrigin(0.5, 1) : null;
  }

  /** 모르는 음식(더 새로운 화면이 보낸 것)이면 null이라 아무것도 그리지 않는다 */
  static start(scene: Phaser.Scene, id: string, skin: number, onBite: ((how: (typeof SNACKS)[number]['how']) => void) | null) {
    return snackAt(id) < 0 ? null : new Eating(scene, id, skin, onBite);
  }

  get parts() {
    return this.steam ? [this.food, this.hands, this.steam] : [this.food, this.hands];
  }

  /** 다 먹었는지. 한 입마다 onBite를 부른다(화면 밖이어도 시간은 간다) */
  step() {
    const t = this.scene.time.now - this.startedAt;
    while (this.bites < BITES.length && t >= BITES[this.bites]) {
      this.bites++;
      this.onBite?.(SNACKS[this.row].how);
    }
    return t >= EAT_MS;
  }

  setTint(tint: number) {
    this.food.setTint(tint);
  }

  /** 사람 그림을 옮긴 뒤 부른다. shown이 false면(화면 밖, 숨김) 감추기만 한다 */
  place(spot: HoldSpot, shown: boolean) {
    if (this.food.visible !== shown) {
      this.food.setVisible(shown);
      this.hands.setVisible(shown);
      this.steam?.setVisible(shown);
    }
    if (!shown) return;
    const t = this.scene.time.now - this.startedAt;
    if (this.stage !== this.bites) {
      this.stage = this.bites;
      this.food.setFrame(this.row * 4 + this.stage);
      Eating.frameSets++;
    }
    // 입가로 들어 올리는 정도(0~1): 한 입 앞에서 올리고 뒤에서 내린다. 도트가 흔들리지 않게 정수로 끊는다.
    let up = 0;
    for (const at of BITES) {
      if (t > at - LIFT_MS && t <= at) up = Math.min(1, (t - at + LIFT_MS) / (LIFT_MS * 0.6));
      else if (t > at && t < at + LOWER_MS) up = 1 - (t - at) / LOWER_MS;
    }
    // 줄어든 만큼 더 올려야 입에 닿는다
    const lift = Math.round(up * (4 + this.stage * 1.5));
    const side = spot.back ? (spot.flip ? 7 : -7) : spot.flip ? 2 : -2;
    const x = Math.round(spot.x + side);
    const y = Math.round(spot.y - lift);
    const near = spot.back ? -0.6 : 0.6;
    keepDepth(this.food.setPosition(x, y), spot.depth + near);
    keepDepth(this.hands.setPosition(x, y + 1), spot.depth + near + 0.01);
    if (!this.steam) return;
    if (this.stage === 3) {
      if (this.steam.visible) this.steam.setVisible(false);
      return;
    }
    const f = Math.floor(t / STEAM_MS) % STEAM_FRAMES;
    if (f !== this.steamFrame) {
      this.steamFrame = f;
      this.steam.setFrame(`steam${f}`);
      Eating.frameSets++;
    }
    keepDepth(this.steam.setPosition(x + (spot.flip ? STEAM_SIDE : -STEAM_SIDE), y - STEAM_UP[SNACKS[this.row].how]), spot.depth + near + 0.02);
  }

  destroy() {
    for (const part of this.parts) part.destroy();
  }
}
