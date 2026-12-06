import { XMAS } from './xmasFlag';
import type { SpriteName } from '../art/sprites';

/**
 * 시작마을 화면 회전(2026-12-06 3단계, 공유 노트 code-village-rotate-1206.md): 돌린 바닥 그림 이름, 새 건물 그림의 이름표·굴뚝 자리, 문 표시.
 */

/** 시작마을 바닥 그림(방향 r). 크리스마스 판과 평소 판 가운데 하나다(campfire.ts VILLAGE_FIELD와 같은 규칙). */
export const fieldSprite = (r: number) => `${XMAS ? 'village/ground-field-snow' : 'village/ground-field'}${r ? `-r${r}` : ''}` as SpriteName;
/** 시작마을 바닥 텍스처 이름(방향 r). 회전 0은 예전 이름 그대로다. */
export const fieldKey = (r: number) => (r ? `ground-plains-r${r}` : 'ground-plains');

/**
 * 새 마을 건물 그림(ChatGPT, 노동청 2판 그림체, 네 방향, art-source/village-rotate). 그림 이름 → 그림 왼쪽 위에서 잰 이름표 자리와 굴뚝 연기 자리.
 * 앞 좌우 뒤집기·뒤 뒤집기 그림은 앞·뒤 그림의 정확한 거울이다(mirror_views.py). 이름표는 지붕 위 가운데이고, 성만 예전처럼 문 높이쯤이다(제가 정한 것).
 */
export const VILLAGE_ART: Readonly<Record<string, { sign: { x: number; y: number }; chimney?: { x: number; y: number } }>> = {
  'inn': { sign: { x: 64, y: 6 }, chimney: { x: 87, y: 3 } },
  'inn-x-back': { sign: { x: 64, y: 6 }, chimney: { x: 41, y: 3 } },
  'inn-back': { sign: { x: 64, y: 2 }, chimney: { x: 40, y: 4 } },
  'inn-x': { sign: { x: 64, y: 2 }, chimney: { x: 88, y: 4 } },
  'villa': { sign: { x: 112, y: 16 } },
  'villa-x-back': { sign: { x: 112, y: 16 } },
  'villa-back': { sign: { x: 112, y: 15 } },
  'villa-x': { sign: { x: 112, y: 16 } },
  'tavern': { sign: { x: 64, y: 2 } },
  'tavern-x-back': { sign: { x: 64, y: 2 } },
  'tavern-back': { sign: { x: 64, y: 2 } },
  'tavern-x': { sign: { x: 64, y: 2 } },
  'castle': { sign: { x: 176, y: 254 } },
  'castle-x-back': { sign: { x: 176, y: 254 } },
  'castle-back': { sign: { x: 176, y: 253 } },
  'castle-x': { sign: { x: 176, y: 253 } },
  'cave-x': { sign: { x: 64, y: 2 } },
  'cave': { sign: { x: 64, y: 2 } },
  'cave-x-back': { sign: { x: 64, y: 2 } },
  'cave-back': { sign: { x: 64, y: 2 } },
  'smithy': { sign: { x: 64, y: 15 }, chimney: { x: 88, y: 6 } },
  'smithy-x': { sign: { x: 64, y: 15 }, chimney: { x: 40, y: 6 } },
  'smithy-back': { sign: { x: 64, y: 12 }, chimney: { x: 44, y: 6 } },
  'smithy-x-back': { sign: { x: 64, y: 12 }, chimney: { x: 84, y: 6 } },
  'thatched': { sign: { x: 64, y: 11 } },
  'thatched-x': { sign: { x: 64, y: 11 } },
  'thatched-back': { sign: { x: 64, y: 11 } },
  'thatched-x-back': { sign: { x: 64, y: 11 } },
  'exchange': { sign: { x: 96, y: 5 } },
  'exchange-x': { sign: { x: 96, y: 5 } },
  'exchange-back': { sign: { x: 96, y: 9 } },
  'exchange-x-back': { sign: { x: 96, y: 9 } },
  'villa/house': { sign: { x: 112, y: 6 } },
  'villa/house-x': { sign: { x: 112, y: 5 } },
  'villa/house-back': { sign: { x: 112, y: 10 } },
  'villa/house-x-back': { sign: { x: 112, y: 10 } },
  'clinic': { sign: { x: 64, y: 2 } },
  'clinic-x': { sign: { x: 64, y: 2 } },
  'clinic-back': { sign: { x: 64, y: 2 } },
  'clinic-x-back': { sign: { x: 64, y: 2 } },
};

/** 새 건물 그림인지(크리스마스 지붕 눈은 위 가장자리 규칙으로 얹음, GameScene.snowyTexture) */
export const isVillageArt = (key: string) => Object.hasOwn(VILLAGE_ART, key);

/**
 * 문 표시(그리지 않는 그림, 알파 0): 문 칸과 문 앞 칸 사이 변 위로 24px 선 평행사변형(16 × 32). 휴대폰에서 문을 누를 자리와 블록·소품이 문을 덮는지 볼 자리다.
 * 새 건물 그림의 문은 그림에 그려져 있어 여닫는 그림이 없다(제가 정한 것). 'l'은 오른쪽으로 내려가는 변, 'r'은 오른쪽으로 올라가는 변이다.
 */
export const DOOR_MARK = { key: 'village-door-mark', w: 16, h: 32, lift: 24 } as const;

export function paintDoorMark() {
  const { w, h, lift } = DOOR_MARK;
  const canvas = document.createElement('canvas');
  canvas.width = w * 2;
  canvas.height = h;
  const g = canvas.getContext('2d')!;
  g.fillStyle = '#000';
  // l: 변 (0, lift) → (w, h), 윗변 (0, 0) → (w, h − lift)
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(w, h - lift);
  g.lineTo(w, h);
  g.lineTo(0, lift);
  g.fill();
  // r: 변 (0, h) → (w, lift), 윗변 (0, h − lift) → (w, 0)
  g.beginPath();
  g.moveTo(w, h - lift);
  g.lineTo(w * 2, 0);
  g.lineTo(w * 2, lift);
  g.lineTo(w, h);
  g.fill();
  return canvas;
}
