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
 * 성은 2026-12-07 A안(파란 유리 벽, art-source/village-follow/castle_a.py): 탑 층을 하나 빼 높이 359(앞)·350(뒤)px이고,
 * 앞 거울(castle-x-back)은 ITS 글자를 오른쪽 면 기울기로 다시 붙여 바로 읽힌다. 이름표는 땅에서 같은 높이(그림 아래에서 116px)다.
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
  'castle': { sign: { x: 176, y: 243 } },
  'castle-x-back': { sign: { x: 176, y: 243 } },
  'castle-back': { sign: { x: 176, y: 234 } },
  'castle-x': { sign: { x: 176, y: 234 } },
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
  'villa/house': { sign: { x: 112, y: 7 } },
  'villa/house-x': { sign: { x: 112, y: 6 } },
  'villa/house-back': { sign: { x: 113, y: 12 } },
  'villa/house-x-back': { sign: { x: 111, y: 12 } },
  'clinic': { sign: { x: 64, y: 2 } },
  'clinic-x': { sign: { x: 64, y: 2 } },
  'clinic-back': { sign: { x: 64, y: 2 } },
  'clinic-x-back': { sign: { x: 64, y: 2 } },
  // 큰 축사: 풍향계 옆 용마루 위
  'ranch/place/barn': { sign: { x: 99, y: 8 } },
  'ranch/place/barn-x': { sign: { x: 99, y: 8 } },
  'ranch/place/barn-back': { sign: { x: 99, y: 8 } },
  'ranch/place/barn-x-back': { sign: { x: 99, y: 8 } },
  // 주방(2026-12-24 다시 그림, ChatGPT 네 방향 그림에서 잰 굴뚝 끝). 문이 x면이라 -x가 회전 0이다. 이름표는 용마루 위(제가 정한 것).
  'kitchen/house-x': { sign: { x: 68, y: 7 }, chimney: { x: 25, y: 6 } },
  'kitchen/house': { sign: { x: 61, y: 10 }, chimney: { x: 42, y: 10 } },
  'kitchen/house-x-back': { sign: { x: 60, y: 6 }, chimney: { x: 86, y: 7 } },
  'kitchen/house-back': { sign: { x: 68, y: 7 }, chimney: { x: 96, y: 9 } },
};

/** 소품 뒷모습(2026-12-07 시작마을 후속, ChatGPT 그림). 눈 덮인 최종 그림이 없어 새 건물처럼 위 가장자리 규칙으로 눈을 얹는다. 우체통(xmas/)은 눈을 얹지 않는다. */
const PROP_BACKS = new Set(['board-back', 'villa/bench-out-back', 'camp/arch-y-back']);

/** 새 건물 그림이나 소품 뒷모습인지(크리스마스 지붕 눈은 위 가장자리 규칙으로 얹음, GameScene.snowyTexture) */
export const isVillageArt = (key: string) => Object.hasOwn(VILLAGE_ART, key) || PROP_BACKS.has(key);

/**
 * 문 표시(그리지 않는 그림, 알파 0): 문 칸과 문 앞 칸 사이 변 위로 24px 선 평행사변형(16 × 32). 휴대폰에서 문을 누를 자리와 블록·소품이 문을 덮는지 볼 자리다.
 * 여닫는 그림은 2026-12-07부터 따로 얹는다(maps.ts VILLAGE_DOORS, GameScene.showVillageBuilding). 'l'은 오른쪽으로 내려가는 변, 'r'은 오른쪽으로 올라가는 변이다.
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
