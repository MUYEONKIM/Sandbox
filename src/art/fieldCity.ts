import { CITY } from './cityLook';
import { FAIR } from './fairLook';
import type { FieldPattern } from './fieldPattern';
import { aim, APRICOT, at, boards, cobble, f, flowers, GREY, gx, gy, kerb, MIXED, n, PALE, rag, RED, round, SLATE, slab, snow, snowed, STONES, TEAL, WARM } from './fieldBrush';
import { road, roadLine } from './fieldStreet';
import { GATE, ROAD_ROWS } from './gateLook';
import type { LookPoint, StreetLook } from './hillLook';
import { MARKET } from './marketLook';
import { AXIS, PARK, PATH_SEEN, ROUNDS } from './parkLook';
import { frac, type Color } from './pixels';
import { RIVER } from './riverLook';
import { SCHOOL } from './schoolLook';
import { TOWN_TONES } from './townPalette';

/**
 * 저마다 바닥이 있는 도시 맵을 시작마을과 같은 색과 도트로 칠한다(2026-12-29). 칸의 종류는 그 맵의 겉모습(riverLook.ts 등)과 같다.
 * 데크, 조약돌, 색 타일처럼 그 맵만의 바닥은 재료를 그대로 두고 색표와 돌의 변만 맞춘다.
 */
const { rocks, snowRocks } = TOWN_TONES;
type Painter = (p: LookPoint, type: number, sub: number) => Color;
/** 맵 밖으로 나가는 길의 가운데에서 떨어진 거리(칸). 맵들의 pathHalf가 3.6이다. */
const away = (p: LookPoint) => 3.6 - p.path;
/** 풀밭: 벼랑 밑과 물가는 흙과 빽빽한 풀 */
const meadow = (p: LookPoint): Color => {
  if (p.near < 0.3) return p.near < 0.14 ? f.soil[at] : f.verge[at];
  return p.foot < 0.3 + rag * 0.3 ? f.verge[at] : f.lawn[at];
};
/** 억새가 섞인 거친 풀밭 */
const rough = (p: LookPoint): Color => (n + rag < -0.42 ? f.verge[at] : meadow(p));

const river: Painter = (p, type, sub) => {
  if (p.out) {
    const d = away(p);
    return d < 1.5 ? slab(1, 0.5, WARM, 1) : d < 1.73 ? kerb(1.73 - d) : rough(p);
  }
  switch (type) {
    case RIVER.deck:
      return boards(sub === 1, 4);
    case RIVER.bike: {
      const a = sub + frac(gy);
      const edge = Math.min(a, 2 - a);
      if (snow) {
        const s = snowed(n * 0.8 + rag * 0.25 - 0.55 + Math.max(0, 0.6 - edge) * 0.8);
        if (s >= 0) return s;
      }
      const c = (snow ? RED[1] : RED[0])[0];
      if (edge < 0.08) return c[0];
      if (Math.abs(a - 1) < 0.05 && frac(gx / 1.5) < 0.6 && rag < 0.34) return roadLine;
      if (f.litter[at] >= 0) return f.litter[at];
      return c[rag > 0.4 ? 4 : rag < -0.42 ? 1 : n < -0.1 ? 2 : 3];
    }
    case RIVER.walk:
      return slab(1, 0.5, WARM, 1);
    case RIVER.quay:
      return slab(1, 1, STONES, 1);
    case RIVER.shade:
      return slab(1, 1, GREY);
    case RIVER.sand:
      return f.soil[at];
    case RIVER.lawn:
      return meadow(p);
    default:
      return rough(p);
  }
};

const market: Painter = (p, type, sub) => {
  // 잡풀이 섞인 흙바닥
  const earth = () => {
    if (snow && n + rag * 0.3 > 0.02) return f.lawn[at];
    return n * 0.7 + rag < -0.5 || p.foot < 0.25 + rag * 0.3 ? f.verge[at] : f.track[at];
  };
  if (p.out) return away(p) < 1.25 ? cobble(STONES) : earth();
  switch (type) {
    case MARKET.lane:
      return sub === 1 ? cobble(SLATE) : cobble(STONES);
    case MARKET.tent:
      return boards(sub === 1, 3, -1);
    case MARKET.brick:
      return slab(0.75, 0.375, RED);
    case MARKET.slab:
      return slab(1, 1, MIXED, 1);
    case MARKET.earth:
      return snow && n + rag * 0.3 > 0.25 ? f.lawn[at] : f.track[at];
    case MARKET.moss:
      return f.verge[at];
    default:
      return earth();
  }
};

const fair: Painter = (p, type) => {
  if (p.out) return away(p) < 1.6 ? slab(1, 0.5, RED) : meadow(p);
  switch (type) {
    case FAIR.plaza: {
      const u = Math.abs(frac(gx / 4) * 4 - 2);
      const v = Math.abs(frac(gy / 4) * 4 - 2);
      if (u + v < 0.5) {
        const c = (snow ? RED[1] : RED[0])[0];
        const s = snow ? snowed(n - 0.4) : -1;
        return s >= 0 ? s : u + v > 0.42 ? c[0] : c[rag > 0.2 ? 4 : 3];
      }
      return slab(0.5, 0.5, PALE, 1);
    }
    case FAIR.brick:
      return slab(1, 0.5, RED);
    case FAIR.check:
      return (Math.floor(gx) + Math.floor(gy)) & 1 ? tile(TEAL, 0) : tile(PALE, 1);
    case FAIR.gravel:
      return f.soil[at];
    default:
      return meadow(p);
  }
};
/** 칸마다 한 장인 타일 */
const tile = (set: typeof TEAL, lift: number) => slab(1, 1, set, lift);

const BANDS = [STONES, GREY, APRICOT, SLATE] as const;
const gate: Painter = (p, type, sub) => {
  if (p.out) {
    const d = away(p);
    if (d < 1.5) return gy >= ROAD_ROWS[0] && gy < ROAD_ROWS[1] + 1 ? road(1.5 - d, p.sx, p.sy) : slab(1, 1, STONES, 1);
    return d < 1.73 ? kerb(1.73 - d) : meadow(p);
  }
  switch (type) {
    case GATE.road: {
      const c = road(9, p.sx, p.sy);
      return sub === 1 && Math.abs(frac(gy) - 0.5) < 0.09 && frac(gx / 2) < 0.6 && rag < 0.3 && !(snow && n > 0.5) ? roadLine : c;
    }
    case GATE.deck:
      if (sub === 1 && frac(gy) > 0.8) return snow && n > 0.4 ? snowed(n - 0.4) : frac(gy) < 0.86 ? 0xf0cb6a : rag > 0.2 ? 0xc08a30 : 0xe0b04a;
      return slab(1, 0.5, GREY);
    case GATE.grass:
      return f.lawn[at];
    case GATE.bed:
      return f.verge[at];
    case GATE.lane:
      return cobble(STONES);
    default: {
      const tone = type === GATE.plaza ? Math.min(sub, 3) : 0;
      return tone ? slab(0.5, 0.5, BANDS[tone], tone === 1 ? 1 : 0) : slab(1, 1, STONES, 1);
    }
  }
};

/** 꽃밭 여섯 가지의 두 꽃 빛깔(fieldBrush.ts PETALS의 번호: 빨강, 노랑, 하양, 파랑, 주황, 분홍) */
const BEDS = [[0, 1], [2, 3], [4, 1], [5, 2], [1, 2], [0, 5]] as const;
const park: Painter = (p, type, sub) => {
  const inn = p.path - PATH_SEEN;
  const trail = () => {
    const c = snow ? snowRocks[2] : rocks[2];
    return inn < 0.1 ? (rag > 0.2 ? f.verge[at] : c[inn < 0.04 ? 1 : 5]) : f.soil[at];
  };
  if (p.out) return inn > 0 ? trail() : meadow(p);
  if (type === PARK.deck) return slab(1, 0.5, PALE, 1);
  for (const [cx, cy, r] of ROUNDS) {
    const d = Math.hypot(gx - cx, gy - cy);
    if (d >= r) continue;
    const rim = kerb(r - d);
    // 세 띠마다 붉은 벽돌 띠가 한 줄
    return rim >= 0 ? rim : round(gx - cx, gy - cy, 0.62, (ring) => Math.max(6, ring * 4), (ring) => (ring % 3 === 2 ? RED : PALE), 1);
  }
  if (gy >= AXIS.from && Math.abs(gx - AXIS.x) < AXIS.half) {
    const rim = kerb(AXIS.half - Math.abs(gx - AXIS.x));
    return rim >= 0 ? rim : slab(1, 0.5, PALE, 1);
  }
  if (type === PARK.tile) return sub === 1 ? slab(1, 1, MIXED, 1) : slab(1, 0.5, PALE, 1);
  if (type === PARK.sand) return f.soil[at];
  if (inn > 0) return trail();
  if (type >= PARK.bed && type < PARK.bed + BEDS.length) return flowers(sub, BEDS[type - PARK.bed][0], BEDS[type - PARK.bed][1]);
  return meadow(p);
};

const PAINTERS = { river, market, fair, gate, park } as const;
export type CityKind = keyof typeof PAINTERS;

/** 저마다 바닥이 있는 맵의 한 픽셀. 맵 안과 맵 밖을 모두 칠한다. */
export function cityGround(kind: CityKind, pattern: FieldPattern, p: LookPoint, cold: boolean, back: number): Color {
  aim(pattern, p, cold, back);
  const value = p.built ?? 0;
  return PAINTERS[kind](p, value >> 4, value & 15);
}

/** 서로 만나는 경계를 뜯어 섞는 자연 바닥(칸 값): 풀, 흙, 자갈, 모래 */
const SOFT: Record<CityKind, readonly number[]> = {
  river: [0, RIVER.lawn * 16, RIVER.sand * 16],
  market: [0, MARKET.earth * 16, MARKET.moss * 16],
  fair: [0, FAIR.lawn * 16, FAIR.gravel * 16],
  gate: [GATE.grass * 16, GATE.bed * 16],
  park: [0, PARK.sand * 16],
};
const STREET_SOFT = [CITY.yard * 16, CITY.yard * 16 + 2, SCHOOL.field * 16];
export const softCells = (look: StreetLook): ReadonlySet<number> => new Set(look.kind ? SOFT[look.kind] : look.paved ? STREET_SOFT : [0, ...STREET_SOFT]);
