import type Phaser from 'phaser';
import { assetUrl } from '../assetUrl';
import { TILE_W } from '../config';
import { ORCHARD_FRUITS, type OrchardFruit } from './orchardTrees';

/**
 * 밤손님의 도트(2026-12-30). 손님마다 한 장(sprites/night/<id>.webp, 칸 72×64)이고 앞모습 한 줄, 뒷모습 한 줄이다.
 * 몸은 꽃과 열매가 없는 채로 그려 두고, 먹은 열매에 따라 도장(sprites/night/stamps.webp)을 찍어 텍스처를 만든다.
 * 찍을 자리는 그림 안에 점 하나로 들어 있다: 빨강 1, 파랑 254인 점이고 초록 값이 도장의 줄이다(STAMP_ROWS).
 * 초록 값에 STAMP_ROWS를 더한 점의 도장은 몸 뒤에 놓인다.
 * 빨강, 초록, 파랑이 똑같은 회색 점은 별빛이라 열매의 빛깔로 물들인다. 그림을 고칠 때 이 두 약속을 지킨다.
 */
export type GuestId = 'deer' | 'fox' | 'bear' | 'owl' | 'otter' | 'turtle' | 'tapir' | 'bird';
export type GuestMotion = 'idle' | 'walk' | 'eat' | 'lie';

const GUESTS: readonly GuestId[] = ['deer', 'fox', 'bear', 'owl', 'otter', 'turtle', 'tapir', 'bird'];
export const GUEST_FRAME = { width: 72, height: 64, footX: 36, footY: 60 } as const;
const COLUMNS = 10;
/** 한 줄의 차례: 첫 칸, 장 수, 한 장의 시간(ms). 걷기의 시간은 LOOKS에 손님마다 있다 */
const MOTIONS = { idle: [0, 2, 900], walk: [2, 4, 0], eat: [6, 2, 420], lie: [8, 2, 1200] } as const;

/** 도장 한 칸의 크기와 줄: 꽃, 봉오리나 잎, 작은 열매, 큰 열매, 물방울에 든 열매 */
const STAMP = 17;
const STAMP_ROWS = 5;

interface Look {
  height: number;
  shadowW: number;
  shadowH: number;
  /** 걷기 한 장의 시간(ms) */
  step: number;
  /** 그 한 장에 딛은 발이 몸 밑으로 밀리는 거리(px). 이만큼 나아가야 발이 미끄러지지 않는다 */
  stride: number;
  /** 제 빛. 없으면 먹은 열매의 빛이 난다 */
  glow?: number;
  radius: number;
}
const LOOKS: Record<GuestId, Look> = {
  deer: { height: 54, shadowW: 36, shadowH: 13, step: 260, stride: 13, glow: 0xcfdcff, radius: 46 },
  fox: { height: 36, shadowW: 32, shadowH: 11, step: 140, stride: 5.5, radius: 44 },
  bear: { height: 50, shadowW: 44, shadowH: 17, step: 220, stride: 6, glow: 0xc6e58a, radius: 46 },
  owl: { height: 34, shadowW: 22, shadowH: 10, step: 170, stride: 5, glow: 0x9db4ff, radius: 38 },
  otter: { height: 30, shadowW: 22, shadowH: 9, step: 130, stride: 3.5, glow: 0x7ff0ea, radius: 38 },
  turtle: { height: 46, shadowW: 42, shadowH: 17, step: 330, stride: 6, glow: 0xffe08a, radius: 46 },
  tapir: { height: 29, shadowW: 38, shadowH: 14, step: 200, stride: 4.5, radius: 48 },
  bird: { height: 44, shadowW: 34, shadowH: 13, step: 200, stride: 7, glow: 0xffa58c, radius: 46 },
};

/** 열매의 빛깔: 등불, 별빛 */
const LIGHT: Record<OrchardFruit, number> = {
  apple: 0xff8a78, tangerine: 0xffb04a, cherry: 0xff86c0, pear: 0xd8ee6a, peach: 0xffa6a0, persimmon: 0xff8436,
  star_apple: 0xffe06a, honey_tangerine: 0xffc83c, dew_cherry: 0x7ff0ec, moon_pear: 0xb4ccff, rose_peach: 0xff6f9c, dusk_persimmon: 0xb880ff,
};

export function guestFrame(guest: GuestId, motion: GuestMotion, screenFacing: number, elapsedMs: number): number {
  const [first, count, ms] = MOTIONS[motion];
  return (screenFacing >= 2 ? COLUMNS : 0) + first + Math.floor(elapsedMs / (ms || LOOKS[guest].step)) % count;
}

/** 한 칸을 걷는 시간(ms). 이 빠르기로 옮기면 발이 바닥에 붙는다 */
export function guestPace(guest: GuestId): number {
  const { step, stride } = LOOKS[guest];
  return Math.round((step * TILE_W) / 2 / stride);
}

export function guestSize(guest: GuestId): { height: number; shadowW: number; shadowH: number } {
  return LOOKS[guest];
}

export function guestGlow(guest: GuestId, fruit: OrchardFruit): { color: number; radius: number } {
  const { glow, radius } = LOOKS[guest];
  return { color: glow ?? LIGHT[fruit], radius };
}

const images = new Map<string, Promise<HTMLImageElement>>();
function load(url: string) {
  let wait = images.get(url);
  if (!wait) {
    wait = new Promise((done, fail) => {
      const image = new Image();
      image.onload = () => done(image);
      image.onerror = () => {
        images.delete(url);
        fail(new Error(url));
      };
      image.src = import.meta.env.BASE_URL + url;
    });
    images.set(url, wait);
  }
  return wait;
}

/** 왼쪽 위부터 그 크기만큼 칠한다: 시트 한 장이거나 첫 칸(앞을 보고 선 모습) */
async function paint(guest: GuestId, fruit: OrchardFruit, width: number, height: number) {
  const [sheet, stamps] = await Promise.all([load(`sprites/night/${guest}.webp`), load('sprites/night/stamps.webp')]);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(sheet, 0, 0);
  const pixels = ctx.getImageData(0, 0, width, height);
  const { data } = pixels;
  const spots: [row: number, x: number, y: number][] = [];
  const light = LIGHT[fruit];
  for (let i = 0; i < data.length; i += 4) {
    if (!data[i + 3]) continue;
    const g = data[i + 1];
    if (data[i] === 1 && data[i + 2] === 254 && g < STAMP_ROWS * 2) {
      data[i + 3] = 0;
      spots.push([g, (i / 4) % width, Math.floor(i / 4 / width)]);
    } else if (data[i] === g && g === data[i + 2]) {
      // 밝은 별일수록 흰빛에 가깝게
      const white = Math.max(0, (g - 200) / 80);
      for (let c = 0; c < 3; c++) {
        const tint = (light >> (16 - c * 8)) & 255;
        data[i + c] = Math.round((tint + (255 - tint) * white) * Math.min(1, g / 210));
      }
    }
  }
  ctx.putImageData(pixels, 0, 0);
  // 꽃을 먼저, 열매를 그 위에
  spots.sort((a, b) => a[0] - b[0]);
  const column = ORCHARD_FRUITS.indexOf(fruit) * STAMP;
  for (const [row, x, y] of spots) {
    ctx.globalCompositeOperation = row < STAMP_ROWS ? 'source-over' : 'destination-over';
    ctx.drawImage(stamps, column, (row % STAMP_ROWS) * STAMP, STAMP, STAMP, x - 8, y - 8, STAMP, STAMP);
  }
  return canvas;
}

/** 그 열매를 먹은 모습의 텍스처 이름. 처음 부를 때 만들고 다음부터는 있는 것을 준다 */
export async function guestTexture(scene: Phaser.Scene, guest: GuestId, fruit: OrchardFruit): Promise<string> {
  const key = `night-${guest}-${fruit}`;
  const { textures } = scene;
  if (textures.exists(key)) return key;
  const { width, height } = GUEST_FRAME;
  const canvas = await paint(guest, fruit, width * COLUMNS, height * 2);
  // 기다리는 사이에 다른 곳에서 만들었을 수 있다
  if (textures.exists(key)) return key;
  const texture = textures.addCanvas(key, canvas)!;
  for (let i = 0; i < COLUMNS * 2; i++) texture.add(i, 0, (i % COLUMNS) * width, i < COLUMNS ? 0 : height, width, height);
  return key;
}

/** 창에서 움직이는 그림에 쓰는 시트 한 장(열 칸, 앞모습과 뒷모습) */
export function guestSheet(guest: GuestId, fruit: OrchardFruit): Promise<HTMLCanvasElement> {
  return paint(guest, fruit, GUEST_FRAME.width * COLUMNS, GUEST_FRAME.height * 2);
}
/** 크게 그린 그림: 곁에 누운 모습(near), 카드(card), 열매마다의 얼굴(looks, 3×4칸이고 ORCHARD_FRUITS의 차례) */
export const nightArt = (kind: 'near' | 'card' | 'looks', guest: string) => assetUrl(`${import.meta.env.BASE_URL}sprites/night/${kind}/${guest}.webp`);

/** 도감의 작은 그림: 앞을 보고 선 한 장 */
export function guestPicture(guest: GuestId, fruit: OrchardFruit): Promise<HTMLCanvasElement> {
  return paint(guest, fruit, GUEST_FRAME.width, GUEST_FRAME.height);
}

/** 작은 것들: 줄마다 손님 하나, 칸은 발자국, 떨어뜨린 것, 뜬 눈, 감은 눈 */
export const NIGHT_BITS = { url: 'sprites/night/bits.webp', width: 16, height: 12 } as const;
const BITS = ['print', 'drop', 'eyes', 'eyesShut'] as const;
export function nightBit(kind: (typeof BITS)[number], guest: GuestId): number {
  return GUESTS.indexOf(guest) * BITS.length + BITS.indexOf(kind);
}

/** 이끼 돌: 0 맨 돌, 1 눈 앉은 돌. topY는 열매의 밑이 놓이는 줄 */
export const NIGHT_STONE = { url: 'sprites/night/stone.webp', width: 32, height: 24, footY: 21, topY: 8 } as const;
