import { CITY } from './cityLook';
import { ARCADE, AVENUE_HALF, COURT, DOWN, FOUNTAIN, HUB, PUDDLES, RING_R, railAt, trackAt } from './downLook';
import { FAIR } from './fairLook';
import type { FieldPattern } from './fieldPattern';
import { aim, APRICOT, at, boards, cobble, DARK, f, flowers, GREY, gx, gy, IVORY, kerb, MIXED, n, NAVY, PALE, rag, RED, ROSE, round, SLATE, slab, snow, snowed, STONES, TEAL, UMBER, WARM } from './fieldBrush';
import { road, roadLine } from './fieldStreet';
import { GATE, ROAD_ROWS } from './gateLook';
import type { LookPoint, StreetLook } from './hillLook';
import { MARKET } from './marketLook';
import { AXIS, PARK, PATH_SEEN, ROUNDS } from './parkLook';
import { frac, type Color } from './pixels';
import { PLAZA, RIVER, ROAD, SOUTH } from './riverLook';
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

/** 물결 한 줄: 가운데 (cx, cy)에서 span칸마다 퍼지는 둥근 띠. 띠 안이면 0(가장자리)~1(가운데), 밖이면 −1 */
const swell = (cx: number, cy: number, span: number, half: number) => {
  const r = Math.hypot(gx - cx, gy - cy) + Math.sin(Math.atan2(gy - cy, gx - cx) * 9) * 0.16;
  const k = Math.abs(frac(r / span) - 0.5) * span;
  return k < half ? 1 - k / half : -1;
};
/** 다리 앞 마당: 다리 가운데에서 둥글게 번지는 물결 무늬 */
const waves = (): Color => {
  const dx = gx - PLAZA[0];
  const dy = gy - PLAZA[1];
  const r = Math.hypot(dx, dy);
  if (r < 3.2) {
    const side = star(dx, dy, 1.1, 2.7);
    if (side) return cobble(side === 1 ? IVORY : NAVY, side === 1 ? 1 : 0);
    return round(dx, dy, 0.5, (ring) => Math.max(6, ring * 5), (ring) => (ring === 5 ? NAVY : IVORY));
  }
  const w = swell(PLAZA[0], PLAZA[1], 2.6, 0.42);
  if (w >= 0) return slab(0.5, 0.25, NAVY, w > 0.6 ? 1 : 0);
  return slab(0.5, 0.5, frac(r / 5.2) < 0.5 ? IVORY : WARM, 1);
};
/** 다리 윗면과 남북 큰길: 상아빛 큰 판석, 양 가의 남색 띠, 세 칸마다 가로줄. u는 길의 왼쪽 끝에서 잰 칸 */
const causeway = (u: number): Color => {
  const edge = Math.min(u, 4 - u);
  if (edge < 0.3) return slab(0.5, 0.25, NAVY);
  if (edge < 0.5) return slab(0.5, 0.5, IVORY, 1);
  if (Math.abs(frac(gy / 3) - 0.5) > 0.46) return slab(0.5, 0.25, ROSE);
  return slab(1, 0.5, IVORY, 1);
};
/** 산책로: 상아빛 판석, 두 가의 남색 겹줄, 네 칸마다 물결 마름모. v는 산책로 윗변에서 잰 칸(폭 3) */
const promenade = (v: number): Color => {
  const edge = Math.min(v, 3 - v);
  if (edge < 0.14) return slab(1, 0.5, IVORY, 1);
  if (edge < 0.38) return slab(0.5, 0.25, NAVY);
  if (edge > 0.52 && edge < 0.62) return NAVY[0][0][rag > 0 ? 4 : 3];
  const a = Math.abs(frac(gx / 4) * 4 - 2);
  const d = a * 0.62 + Math.abs(v - 1.5);
  if (d < 0.66) return d > 0.5 ? NAVY[0][0][rag > 0.1 ? 4 : 2] : d < 0.2 ? NAVY[0][0][3] : slab(0.5, 0.25, ROSE, 1);
  return slab(1, 0.5, IVORY, 1);
};
/** 옅게 남은 첫눈 */
const firstSnow = (p: LookPoint, more = 0): Color => (p.foot > 0.2 && p.near > 0.3 ? snowed(n + rag * 0.3 - 0.86 + more) : -1);

const river: Painter = (p, type, sub) => {
  if (p.out) {
    const d = away(p);
    if (gy >= SOUTH) {
      // 남쪽 울타리 밖의 시내(townEdge.ts)
      if (Math.abs(gx - ROAD) < 2.6) return causeway(Math.max(0, Math.min(4, gx - ROAD + 2)));
      if (type === DOWN.street) return cobble(SLATE);
      if (type === DOWN.path) return slab(1, 0.5, IVORY, 1);
      return meadow(p);
    }
    if (d < 1.5) return slab(1, 0.5, IVORY, 1);
    if (d < 1.73) return kerb(1.73 - d);
    const s = firstSnow(p);
    return s >= 0 ? s : rough(p);
  }
  switch (type) {
    case RIVER.deck:
      return boards(sub === 1, 4);
    case RIVER.bike: {
      const a = sub + frac(gy);
      const edge = Math.min(a, 2 - a);
      const c = RED[0][0];
      if (edge < 0.08) return c[0];
      if (Math.abs(a - 1) < 0.05 && frac(gx / 1.5) < 0.6 && rag < 0.34) return roadLine;
      if (f.litter[at] >= 0) return f.litter[at];
      return c[rag > 0.4 ? 4 : rag < -0.42 ? 1 : n < -0.1 ? 2 : 3];
    }
    case RIVER.walk:
      return promenade(sub + frac(gy));
    case RIVER.court:
      return waves();
    case RIVER.street: {
      // 가게 거리: 장밋빛 벽돌 헤링본 사이로 상아빛 줄
      const u = Math.abs(frac(gx / 6) * 6 - 3);
      const v = Math.abs(frac(gy / 5) * 5 - 2.5);
      if (u < 0.2 || v < 0.2) return slab(0.5, 0.5, IVORY, 1);
      return (Math.floor(gx * 2) + Math.floor(gy * 2)) & 1 ? slab(0.5, 0.25, ROSE) : slab(0.25, 0.5, ROSE, n > 0.1 ? 1 : 0);
    }
    case RIVER.bridge:
      return causeway(gx - ROAD + 2);
    case RIVER.quay: {
      // 물에 젖은 큰 판석: 물에 가까울수록 짙다
      const wet = p.near + rag * 0.16;
      return wet < 0.34 ? slab(1, 1, SLATE) : wet < 0.62 ? slab(1, 1, GREY) : slab(1, 1, STONES, 1);
    }
    case RIVER.sand: {
      const wet = p.near + rag * 0.3;
      if (wet < 0.3) return wet < 0.1 ? 0x7c7768 : cobble(DARK);
      if (rag > 0.33) return cobble(MIXED, 1);
      return f.soil[at];
    }
    case RIVER.rock:
      return n + rag * 0.6 > 0.05 ? cobble(MIXED) : n + rag < -0.5 ? f.verge[at] : cobble(GREY);
    case RIVER.trail: {
      if (n * 0.7 + rag < -0.62) return f.verge[at];
      const s = firstSnow(p, -0.1);
      return s >= 0 ? s : rag > 0.44 ? 0xb06a34 : f.soil[at];
    }
    case RIVER.leaf: {
      // 떨어진 잎이 덮은 숲 바닥
      const k = n * 0.6 + rag;
      if (k < -0.34) return f.verge[at];
      if (k < 0) return meadow(p);
      return LEAF[Math.min(LEAF.length - 1, Math.floor((frac(k * 7.3 + rag * 3) * 0.75 + (n > 0 ? 0.2 : 0)) * LEAF.length))];
    }
    case RIVER.lawn: {
      // 깎은 결: 두 칸마다 밝기가 번갈아 드는 띠
      const c = f.lawn[at];
      if (p.foot < 0.3 || p.near < 0.3) return meadow(p);
      const s = firstSnow(p, -0.1);
      return s >= 0 ? s : frac((gx + gy) / 4) < 0.5 ? c : (((c >> 16) * 0.93) << 16) | ((((c >> 8) & 255) * 0.95) << 8) | ((c & 255) * 0.9);
    }
    default: {
      const s = firstSnow(p);
      return s >= 0 ? s : rough(p);
    }
  }
};
const LEAF = [0x7a4424, 0x9a552a, 0xb86a2e, 0xc98234, 0xd89a42, 0xa8452c] as const;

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

/** 여덟 갈래 별: 가운데에서 far만큼 떨어진 자리가 별 안이면 밝은 반쪽(1)이나 짙은 반쪽(2), 밖이면 0. from은 갈래의 골, to는 끝 */
const star = (dx: number, dy: number, from: number, to: number) => {
  const a = frac((Math.atan2(dy, dx) / Math.PI) * 4 + 0.5) - 0.5;
  return Math.hypot(dx, dy) < to - (to - from) * Math.abs(a) * 2 ? (a < 0 ? 1 : 2) : 0;
};
/** 전차 길: 짙은 벽돌 사이의 두 가닥 선로 */
const rail = (): Color => {
  const r = railAt(gx, gy);
  if (r < 0.04) return rag > 0.36 ? 0xf4efe6 : 0xcfccc8;
  if (r < 0.095) return 0x3a302e;
  return slab(0.5, 0.25, UMBER);
};
/** 고리 문양: 가운데에서 바깥으로 고리를 깔고 set의 차례로 돌빛을 바꾼다 */
const disc = (dx: number, dy: number, set: (ring: number) => typeof RED) => round(dx, dy, 0.5, (ring) => Math.max(6, ring * 5), set, 1);
/** 여덟 꽃잎: 가운데에서의 자리(칸)와 크기. 꽃이면 그 빛깔, 아니면 −1 */
const bloom = (dx: number, dy: number, size: number): Color => {
  const r = Math.hypot(dx, dy) / size;
  if (r > 1) return -1;
  if (r < 0.2) return ROSE[0][0][rag > 0.2 ? 3 : 2];
  const petal = Math.abs(Math.cos(Math.atan2(dy, dx) * 4));
  if (r > 0.28 + 0.72 * petal || petal < 0.3) return -1;
  return IVORY[0][0][rag > 0.3 || r < 0.45 ? 5 : 4];
};
/** 큰길: 가운데 전차 길, 그 양옆에 상아빛 판석과 꽃을 새긴 장밋빛 벽돌 판. u는 길 가운데에서의 거리, along은 뻗은 쪽의 자리(칸) */
const avenue = (u: number, along: number): Color => {
  if (u < 1) return rail();
  const rim = kerb(AVENUE_HALF - u);
  if (rim >= 0) return rim;
  const a = frac(along / 8) * 8 - 4;
  const v = u - 2.5;
  const edge = Math.min(3.1 - Math.abs(a), 1.12 - Math.abs(v));
  if (edge < 0) return slab(0.5, 0.5, IVORY, 1);
  if (edge > 0.22 && edge < 0.34) return IVORY[0][0][rag > 0 ? 4 : 3];
  const flower = bloom(a, v, 0.72);
  return flower >= 0 ? flower : slab(0.5, 0.25, ROSE);
};
/** 상아빛 판석 위에 여섯 칸마다 장밋빛 띠가 지나고 만나는 자리마다 마름모가 있는 보도 */
const inlaid = (): Color => {
  const u = Math.abs(frac(gx / 6) * 6 - 3);
  const v = Math.abs(frac(gy / 6) * 6 - 3);
  if (u + v < 0.95) return u + v < 0.5 ? IVORY[0][0][rag > 0 ? 5 : 4] : slab(0.5, 0.25, ROSE);
  if (u < 0.25 || v < 0.25) return slab(0.5, 0.5, ROSE, 1);
  return slab(1, 0.5, IVORY, 1);
};
const floor = (type: number, p: LookPoint): Color => {
  const dx = gx - HUB;
  const dy = gy - HUB;
  const ax = Math.abs(dx);
  const ay = Math.abs(dy);
  const u = Math.min(ax, ay);
  const hub = Math.hypot(dx, dy);
  if (hub < RING_R) {
    const d = trackAt(gx, gy);
    if (d < 1) return rail();
    if (d < 1.2) return slab(0.5, 0.5, IVORY, 1);
    const side = star(dx, dy, 4.4, 6.7);
    if (side) return cobble(side === 1 ? IVORY : ROSE, side === 1 ? 1 : 0);
    const rim = u > AVENUE_HALF ? kerb(RING_R - hub) : -1;
    return rim >= 0 ? rim : round(dx, dy, 0.62, (ring) => ring * 4, (ring) => (ring % 3 === 2 ? ROSE : IVORY), 1);
  }
  if (type === DOWN.avenue || type === DOWN.walk) return avenue(u, ax < ay ? gy : gx);
  switch (type) {
    case DOWN.court: {
      const x = gx - COURT[0];
      const y = gy - COURT[1];
      const r = Math.hypot(x, y);
      if (r < 3.4) {
        const side = star(x, y, 0.9, 2.6);
        if (side) return cobble(side === 1 ? IVORY : ROSE, side === 1 ? 1 : 0);
        return disc(x, y, (ring) => (ring >= 5 ? ROSE : IVORY));
      }
      // 백화점 문에서 큰길까지의 붉은 길
      const k = Math.abs(x);
      if (k < 1.6 && gx < 30 && gy < HUB) return k > 1.35 ? slab(0.5, 0.5, IVORY, 1) : slab(0.5, 0.25, ROSE);
      return inlaid();
    }
    case DOWN.plaza: {
      const x = gx - FOUNTAIN[0];
      const y = gy - FOUNTAIN[1];
      const r = Math.hypot(x, y);
      if (r >= FOUNTAIN[2]) return inlaid();
      const rim = kerb(FOUNTAIN[2] - r);
      if (rim >= 0) return rim;
      const side = star(x, y, 3.6, 7.2);
      if (side) return cobble(side === 1 ? IVORY : ROSE, side === 1 ? 1 : 0);
      return round(x, y, 0.62, (ring) => Math.max(6, ring * 4), (ring) => (ring % 5 === 3 ? ROSE : IVORY), 1);
    }
    case DOWN.arcade: {
      const v = Math.min(gy - ARCADE[0], ARCADE[1] - gy);
      if (v < 0.5) return slab(0.5, 0.25, ROSE);
      if (v < 0.75) return slab(0.5, 0.5, IVORY, 1);
      const x = frac(gx / 8) * 8 - 4;
      const y = gy - (ARCADE[0] + ARCADE[1]) / 2;
      if (Math.hypot(x, y) < 1.75) return disc(x, y, (ring) => (ring === 1 || ring === 3 ? ROSE : IVORY));
      return (Math.floor(gx) + Math.floor(gy)) & 1 ? tile(TEAL, 1) : tile(IVORY, 1);
    }
    case DOWN.alley: {
      for (const [x, y, a, b] of PUDDLES) {
        const u = (gx - x) / a;
        const v = (gy - y) / b;
        // 가장자리가 고르지 않은 얕은 물
        const r = Math.hypot(u, v) + n * 0.42 + Math.sin(Math.atan2(v, u) * 3 + x) * 0.1 + rag * 0.04;
        if (r > 1) continue;
        if (r > 0.94) return 0x3a383e;
        // 머리 위의 등 둘이 물결에 끊겨 비친다.
        const near = Math.min(Math.hypot(gx - x - 0.45, gy - y + 0.3), Math.hypot(gx - x + 0.4, gy - y - 0.35));
        if (near < 0.34 && Math.floor(p.sy) % 4 !== 1 && r < 0.86) return near < 0.13 ? 0xffd08a : near < 0.24 ? 0xf47a48 : 0xc24a34;
        return rag > 0.38 ? 0x93a5b2 : r > 0.8 ? 0x4a545e : n + rag * 0.2 > 0.05 ? 0x64727e : 0x57646f;
      }
      // 젖은 돌바닥: 얕게 고인 물에 하늘과 붉은 등이 비친다
      const wet = n + rag * 0.12;
      if (wet > 0.72) return wet < 0.76 ? 0x3b3a3e : rag > 0.36 ? 0x9fb0bb : wet > 0.98 ? 0x74858f : wet > 0.86 ? 0x5f6f79 : 0x525d66;
      return cobble(DARK);
    }
    case DOWN.path:
      return inlaid();
    default:
      return slab(1, 1, IVORY, 1);
  }
};
const down: Painter = (p, type) => {
  if (p.out) {
    // 큰길과 선로는 맵 밖으로 이어진다
    const ax = Math.abs(gx - HUB);
    const ay = Math.abs(gy - HUB);
    const u = Math.min(ax, ay);
    if (u < AVENUE_HALF) return avenue(u, ax < ay ? gy : gx);
    if (u < AVENUE_HALF + 1.6) return slab(1, 0.5, IVORY, 1);
    // 울타리 밖의 길과 보도(townEdge.ts)
    if (type === DOWN.street) return cobble(SLATE);
    if (type === DOWN.path) return slab(1, 0.5, IVORY, 1);
    return u < AVENUE_HALF + 1.83 ? kerb(u - AVENUE_HALF - 1.6) : meadow(p);
  }
  const lawn = type === DOWN.lawn || !type;
  if (!lawn) return floor(type, p);
  // 풀밭에 군데군데 옅게 남은 첫눈
  const s = p.foot > 0.2 ? snowed(n + rag * 0.3 - 0.8) : -1;
  return s >= 0 ? s : meadow(p);
};

const PAINTERS = { river, market, fair, gate, park, down } as const;
export type CityKind = keyof typeof PAINTERS;

/** 저마다 바닥이 있는 맵의 한 픽셀. 맵 안과 맵 밖을 모두 칠한다. */
export function cityGround(kind: CityKind, pattern: FieldPattern, p: LookPoint, cold: boolean, back: number): Color {
  aim(pattern, p, cold, back);
  const value = p.built ?? 0;
  return PAINTERS[kind](p, value >> 4, value & 15);
}

/** 서로 만나는 경계를 뜯어 섞는 자연 바닥(칸 값): 풀, 흙, 자갈, 모래 */
const SOFT: Record<CityKind, readonly number[]> = {
  river: [0, RIVER.lawn * 16, RIVER.sand * 16, RIVER.trail * 16, RIVER.leaf * 16, RIVER.rock * 16],
  market: [0, MARKET.earth * 16, MARKET.moss * 16],
  fair: [0, FAIR.lawn * 16, FAIR.gravel * 16],
  gate: [GATE.grass * 16, GATE.bed * 16],
  park: [0, PARK.sand * 16],
  down: [0, DOWN.lawn * 16],
};
const STREET_SOFT = [CITY.yard * 16, CITY.yard * 16 + 2, SCHOOL.field * 16];
export const softCells = (look: StreetLook): ReadonlySet<number> => new Set(look.kind ? SOFT[look.kind] : look.paved ? STREET_SOFT : [0, ...STREET_SOFT]);
