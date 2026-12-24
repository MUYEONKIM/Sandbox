import { frac, hash2, shade, type Color } from './pixels';

/**
 * 자료로 더하는 건물 안 방(game/cityRooms.ts)의 겉모습: 바닥 무늬와 뒤 두 벽.
 * 방마다 그림을 따로 그리지 않고 겉모습 이름 하나를 고른다. 색은 방끼리 한 벌로 맞도록 겉모습마다 여섯 가지 안쪽으로 둔다.
 * 새 겉모습은 ROOM_LOOKS에 한 줄 더하면 된다(바닥 꼴 다섯 가지 가운데 하나, 벽 색, 창을 낼지).
 */
export interface RoomLook {
  /** plank 긴 나무 널, tile 반 칸 타일, check 두 색 체크, stone 한 칸 돌판, carpet 결이 있는 카펫 */
  floor: 'plank' | 'tile' | 'check' | 'stone' | 'carpet';
  /** 바닥 색(둘 이상)과 줄눈 */
  tones: readonly Color[];
  grout: Color;
  /** 칠한 벽, 아래 판(없으면 벽 색 그대로), 걸레받이, 천장 테 */
  wall: Color;
  panel?: Color;
  base: Color;
  trim: Color;
  /** 뒤 두 벽에 네 칸마다 창을 낸다 */
  windows?: true;
  /** 바닥 앞 턱의 왼쪽·오른쪽 색 */
  edge: readonly [Color, Color];
}

export const ROOM_LOOKS = {
  // 살림집 거실: 따뜻한 참나무 널과 크림색 벽
  home: { floor: 'plank', tones: [0xc79a64, 0xbd8f5a, 0xd2a670], grout: 0x8a6238, wall: 0xf3ead8, panel: 0xe2d3b8, base: 0x7a5a3c, trim: 0xfaf5ea, windows: true, edge: [0x6e4f33, 0x5c4129] },
  // 가게: 밝은 타일과 흰 벽
  shop: { floor: 'tile', tones: [0xece8de, 0xe4dfd3, 0xf2efe7], grout: 0xc9c2b4, wall: 0xf4f1ea, panel: 0xd9e3df, base: 0x5f7570, trim: 0xffffff, windows: true, edge: [0x7f8a86, 0x6c7672] },
  // 공부방: 나무 널과 연두색 아래 판
  study: { floor: 'plank', tones: [0xd3b07c, 0xc9a570, 0xdcbb88], grout: 0x9a7a4c, wall: 0xf2efe2, panel: 0xbfd3b0, base: 0x5c7350, trim: 0xfbf9f0, windows: true, edge: [0x7c6440, 0x675334] },
  // 복도와 로비: 두 색 체크 돌바닥
  hall: { floor: 'check', tones: [0xe6e0d2, 0xcfc8b8], grout: 0xb5ad9c, wall: 0xeee9dd, panel: 0xcdbfa6, base: 0x6f6452, trim: 0xf8f5ee, edge: [0x857b68, 0x716856] },
  // 사무실: 회청색 카펫
  office: { floor: 'carpet', tones: [0x66708a, 0x6c7691], grout: 0x596279, wall: 0xedf0f4, panel: 0xcfd6e0, base: 0x4a5266, trim: 0xffffff, windows: true, edge: [0x4d556a, 0x40475a] },
  // 창고와 지하: 돌판
  stone: { floor: 'stone', tones: [0xb9b4a8, 0xaea99d, 0xc2beb3], grout: 0x8d887d, wall: 0xd9d4c8, base: 0x6b665c, trim: 0xe9e5db, edge: [0x77726a, 0x66615a] },
} as const satisfies Record<string, RoomLook>;

export type RoomLookId = keyof typeof ROOM_LOOKS;

/** 바닥 한 점의 색. (gx, gy)는 방 안쪽 칸 좌표, (sx, sy)는 그림 px다. */
export function roomFloor(look: RoomLook): (gx: number, gy: number, sx: number, sy: number) => Color {
  const { tones, grout } = look;
  const pick = (a: number, b: number) => tones[Math.floor(hash2(a, b) * tones.length)];
  if (look.floor === 'plank') {
    // 널 한 줄은 반 칸 폭, 길이는 두 칸 반이고 줄마다 어긋난다.
    return (gx, gy, sx, sy) => {
      const row = Math.floor(gy * 2);
      const along = gx / 2.5 + hash2(row, 7) * 2.5;
      if (frac(gy * 2) < 0.07 || frac(along) < 0.02) return grout;
      const c = pick(Math.floor(along), row);
      return (sx + row * 3) % 9 === 0 ? shade(c, 0.95) : hash2(sx, sy) > 0.995 ? shade(c, 0.88) : c;
    };
  }
  if (look.floor === 'tile') {
    return (gx, gy, sx, sy) => {
      if (frac(gx * 2) < 0.05 || frac(gy * 2) < 0.05) return grout;
      const c = pick(Math.floor(gx * 2), Math.floor(gy * 2));
      return hash2(sx, sy) > 0.993 ? shade(c, 0.95) : c;
    };
  }
  if (look.floor === 'check') {
    return (gx, gy) => {
      if (frac(gx) < 0.04 || frac(gy) < 0.04) return grout;
      return tones[(Math.floor(gx) + Math.floor(gy)) & 1];
    };
  }
  if (look.floor === 'carpet') {
    return (gx, gy, sx, sy) => {
      const c = tones[(Math.floor(gx * 2) + Math.floor(gy * 2)) & 1];
      const n = hash2(sx, sy);
      return n > 0.9 ? shade(c, 1.06) : n < 0.1 ? shade(c, 0.94) : c;
    };
  }
  return (gx, gy) => (frac(gx) < 0.04 || frac(gy) < 0.04 ? grout : pick(Math.floor(gx), Math.floor(gy)));
}

/** 창 한 짝의 자리: 64px(네 칸)마다 폭 26px, 바닥에서 30~60px */
const WINDOW_EVERY = 64;
const WINDOW = { u0: 19, u1: 45, v0: 30, v1: 60 };
const GLASS = [0x9fd3ee, 0xbfe4f6, 0xdff3fb];
const FRAME = 0x6b5a48;

/** 벽 한 점의 색. u는 벽을 따라 잰 px, v는 바닥에서 위로 잰 px, height는 벽 높이, length는 벽 길이다. */
export function roomWall(look: RoomLook, height: number, length: number): (u: number, v: number) => Color {
  const { wall, base, trim } = look;
  const panel = look.panel;
  return (u, v) => {
    if (v < 5) return v === 4 ? shade(base, 1.25) : base;
    if (v >= height - 3) return trim;
    if (v === height - 4) return shade(wall, 0.9);
    if (panel !== undefined && v < 26) {
      if (v === 25) return shade(panel, 0.8);
      return u % 16 === 0 ? shade(panel, 0.9) : panel;
    }
    // 창은 벽 양끝 한 칸 안쪽에만 낸다(모서리에 걸치지 않게).
    const w = u % WINDOW_EVERY;
    const whole = u - w + WINDOW_EVERY <= length - 8 && u - w >= 8;
    if (look.windows && whole && w >= WINDOW.u0 && w < WINDOW.u1 && v >= WINDOW.v0 && v < WINDOW.v1) {
      const edge = w === WINDOW.u0 || w === WINDOW.u1 - 1 || v === WINDOW.v0 || v === WINDOW.v1 - 1;
      const bar = w === (WINDOW.u0 + WINDOW.u1) >> 1 || v === (WINDOW.v0 + WINDOW.v1) >> 1;
      if (edge || bar) return FRAME;
      return GLASS[Math.min(2, Math.floor(((v - WINDOW.v0) / (WINDOW.v1 - WINDOW.v0)) * 3))];
    }
    return wall;
  };
}
