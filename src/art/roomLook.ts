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
  /** 벽이 통유리이고 밖으로 먼 풍경이 보인다(높은 층). 벽마다 다른 쪽 풍경이고 밤에는 밤 풍경이다(setRoomNight). */
  view?: true;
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
  // 대합실: 크림색과 붉은 돌의 체크 바닥, 짙은 초록 아래 판
  station: { floor: 'check', tones: [0xe9dfc8, 0xc98e6c], grout: 0xa98a6a, wall: 0xf1e9d6, panel: 0x5f7f6a, base: 0x3f5648, trim: 0xfaf5e8, windows: true, edge: [0x7a6a52, 0x665842] },
  // 큰 로비: 크림색과 쑥색 돌의 체크 바닥, 호두나무 아래 판
  foyer: { floor: 'check', tones: [0xefe7d4, 0x9db09a], grout: 0xa9a48c, wall: 0xf3ecdb, panel: 0x8a5e3c, base: 0x4e3322, trim: 0xfaf5e8, windows: true, edge: [0x7a6a52, 0x665842] },
  // 높은 층 전망실: 꿀빛 나무 널과 통유리
  lookout: { floor: 'plank', tones: [0xd8b47c, 0xcea970, 0xe0bf8a], grout: 0x9c7a48, wall: 0xe9e2d2, base: 0x6b5a48, trim: 0xf6f1e4, view: true, edge: [0x7c6440, 0x675334] },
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

let night = false;
/** 통유리 벽(view)의 풍경을 밤 것으로 칠할지. 값이 바뀌면 true를 돌려준다(부른 쪽이 그 방의 그림을 다시 굽는다). */
export function setRoomNight(value: boolean) {
  if (night === value) return false;
  night = value;
  return true;
}

const mix = (a: Color, b: Color, t: number): Color =>
  (Math.round(((a >> 16) & 255) + ((((b >> 16) & 255) - ((a >> 16) & 255)) * t)) << 16) |
  (Math.round(((a >> 8) & 255) + ((((b >> 8) & 255) - ((a >> 8) & 255)) * t)) << 8) |
  Math.round((a & 255) + ((b & 255) - (a & 255)) * t);

/**
 * 통유리 밖의 먼 풍경 한 점. 아래에서 위로 숲, 집들, 강이나 못(쪽마다 다름), 먼 산, 하늘이다. side는 벽마다 다른 수(0~3)다.
 * u는 벽을 따라 잰 px, t는 유리 안에서 아래 0 ~ 위 1이다.
 */
function farView(side: number, u: number, t: number, dark: boolean): Color {
  const x = u + side * 977;
  // 하늘
  if (t > 0.6) {
    const k = (t - 0.6) / 0.4;
    if (dark) return hash2(x, Math.floor(t * 90)) > 0.988 ? 0xfff3c4 : mix(0x2a3558, 0x141a36, k);
    const cloud = Math.sin(x / 27 + side) + Math.sin(x / 11 + side * 2) * 0.4 - Math.abs(t - 0.8) * 16;
    return cloud > 0.55 ? 0xf6fbff : mix(0xd4ecf7, 0x8fc6ea, k);
  }
  // 먼 산 두 겹
  const far = 0.52 + Math.sin(x / 47 + side * 1.7) * 0.04 + Math.sin(x / 19 + side) * 0.02;
  if (t > far) return dark ? 0x222b4a : 0xa9c3d8;
  const near = 0.46 + Math.sin(x / 31 + side * 2.3) * 0.035;
  if (t > near) return dark ? 0x1d2742 : 0x86a9b4;
  // 물: 북쪽과 서쪽은 강, 동쪽은 못
  const water = side === 0 || side === 3 ? t > 0.37 && t < 0.43 + Math.sin(x / 60) * 0.015 : side === 1 && Math.hypot((frac(x / 260) - 0.5) * 6, (t - 0.38) * 14) < 1;
  if (water) {
    const glint = hash2(Math.floor(x / 3), Math.floor(t * 50)) > 0.9;
    if (dark) return glint ? 0xf2c26a : 0x1c2a4a;
    return glint ? 0xdff0f8 : 0x7fb6d6;
  }
  // 집들: 폭 8px의 터마다 한 채(셋에 하나는 빈터), 남쪽은 더 높다. 멀수록 낮고 흐리다.
  if (t > 0.14) {
    const row = Math.floor((t - 0.14) / 0.11);
    const lot = Math.floor((x + row * 3) / 8);
    const inLot = (x + row * 3) % 8;
    const base = 0.14 + row * 0.11;
    const tall = (0.05 + hash2(lot, side + row * 7) * (side === 2 ? 0.1 : 0.05)) * (1 - row * 0.2);
    const roof = hash2(lot, side + 9 + row);
    if (hash2(lot, 17 + side + row * 3) > 0.36 && inLot > 0 && inLot < 7 && t < base + tall + 0.025) {
      if (t > base + tall) return dark ? 0x2c2a3c : roof > 0.6 ? 0xb5604a : roof > 0.3 ? 0x74808f : 0xc9825c;
      const lit = inLot % 3 === 1 && Math.floor(t * 46) % 2 === 0 && hash2(lot * 7 + inLot, Math.floor(t * 46)) > (dark ? 0.45 : 0.6);
      if (dark) return lit ? 0xffd27a : 0x34324a;
      return lit ? 0x9a8a78 : roof > 0.5 ? 0xe8dcc6 : 0xdccab0;
    }
    // 집 사이의 나무와 길
    if (dark) return 0x1c2932;
    const g = hash2(Math.floor(x / 4), Math.floor(t * 30) + side);
    return g > 0.93 ? 0xd9903e : g > 0.5 ? 0x5c8c4c : 0x527f46;
  }
  // 발아래 숲: 둥근 나무 머리
  const bump = hash2(Math.floor(x / 5), Math.floor(t * 34) + side * 5);
  if (dark) return bump > 0.5 ? 0x1a2a2c : 0x162326;
  return bump > 0.9 ? 0xdc7a2a : bump > 0.82 ? 0xe6b545 : bump > 0.4 ? 0x3f7a4a : 0x346b42;
}

const VIEW = { v0: 13, v1: 67, every: 32 };
const VIEW_FRAME = 0x6a5236;

/** 벽 한 점의 색. u는 벽을 따라 잰 px, v는 바닥에서 위로 잰 px, height는 벽 높이, length는 벽 길이, side는 벽마다 다른 수(통유리 풍경의 쪽)다. */
export function roomWall(look: RoomLook, height: number, length: number, side = 0): (u: number, v: number) => Color {
  const { wall, base, trim } = look;
  if (look.view) {
    const dark = night;
    return (u, v) => {
      if (v < 5) return v === 4 ? shade(base, 1.25) : base;
      if (v >= height - 3) return trim;
      if (v < VIEW.v0 - 2 || v >= VIEW.v1 + 2) return v === VIEW.v0 - 3 ? shade(wall, 0.88) : wall;
      const edge = v < VIEW.v0 || v >= VIEW.v1 || u % VIEW.every < 2 || u < 3 || u >= length - 3;
      if (edge) return VIEW_FRAME;
      const c = farView(side, u, (v - VIEW.v0) / (VIEW.v1 - VIEW.v0), dark);
      // 유리에 비친 빛 줄
      return (u + v) % 64 < 3 && !dark ? mix(c, 0xffffff, 0.35) : c;
    };
  }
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
