import { hillBuildings } from '../game/cityBuildings';
import { citySights, cityStops } from '../game/cityAtlas';
import { TOWN, type Continent, type ContinentSpot } from '../game/continent';
import { hillMap } from '../game/hillMaps';
import { canvasOf, compass, softNoise, type Prepared } from './mapMini';

/**
 * 도시 지도의 밑그림(2026-12-25, worldMap.ts가 부름): 접어 다니는 안내 지도처럼 밝은 종이 위에 옅은 길 격자를 깔고,
 * 다녀온 구역만 그 맵의 작은 그림(mapMini.ts)으로 올린다. 안 가 본 구역 자리에는 종이와 격자만 있다(격자는 종이 전체에 고르게 깔려 자리를 알려 주지 않는다).
 * 구역 위에는 건물 자리, 정류장 점, 대표 건물 작은 그림을 얹고, 두 구역을 모두 다녀왔을 때만 길을 잇는다. 글자는 넣지 않는다.
 */

/** 종이와 먹의 빛깔(제가 정한 것): 크림빛 종이에 흰 길, 구역은 흰 띠를 두른 딱지처럼 올린다. */
const LOOK = {
  paper: '#f1ead9',
  /** 종이 얼룩: 칸 크기(px), 빛깔, 세기, 씨앗 */
  stains: [
    [80, [205, 188, 150], 0.16, 41],
    [26, [255, 255, 252], 0.3, 42],
  ],
  /** 길 격자: 가는 줄과 몇 줄마다 긋는 굵은 줄 */
  lane: 'rgba(255,255,255,0.72)',
  laneWide: 1.5,
  avenue: 'rgba(255,255,255,0.9)',
  avenueWide: 3,
  /** 구역 사이 길: 테두리와 속 */
  roadEdge: 'rgba(176,150,96,0.95)',
  roadFill: '#ffe7a3',
  /** 구역 둘레: 흰 띠 굵기(px), 가는 선, 그림자 */
  ring: 3,
  outline: 'rgba(84,72,54,0.75)',
  shadow: 'rgba(70,58,36,0.28)',
  frame: 'rgba(52,132,126,0.8)',
  inks: { line: 'rgba(52,84,90,0.85)', dark: 'rgba(52,84,90,0.9)', light: 'rgba(250,247,238,0.95)', north: ['#b8402c', '#de5a40'] },
} as const;

/** 길 격자 한 칸(맵 칸)과 굵은 줄의 간격(줄 수). 제가 정한 것 */
const BLOCK = 9;
const AVENUE = 4;
/** 건물 자리의 지붕 빛: 그림 이름에 적힌 색 낱말을 따르고, 없으면 기와빛 */
const ROOFS: readonly (readonly [RegExp, number])[] = [
  [/red|coral/, 0xd07a62],
  [/yellow/, 0xe2bc6c],
  [/teal|mint/, 0x6fb3a4],
  [/blue/, 0x7a9fc8],
];
const ROOF = 0xc98a6a;
/** 건물로 치는 소품 그림(집, 가게, 빌라) */
const HOUSE = /^houses\/|^villa\/house|\/ct-(home|shop)/;
const hex = (c: number) => `#${c.toString(16).padStart(6, '0')}`;
const darker = (c: number, f: number) => (Math.round(((c >> 16) & 255) * f) << 16) | (Math.round(((c >> 8) & 255) * f) << 8) | Math.round((c & 255) * f);
/** 대표 건물 작은 그림: 원본 그림 한 픽셀이 지도에서 차지하는 크기(지도 배율에 곱함) */
const SIGHT_SCALE = 0.075;

export interface CityPaint {
  g: CanvasRenderingContext2D;
  w: number;
  h: number;
  /** 맵 한 칸의 픽셀 */
  k: number;
  small: boolean;
  X(u: number): number;
  Y(v: number): number;
  /** 다녀온 구역과 양 끝을 모두 다녀온 길 */
  spots: readonly ContinentSpot[];
  roads: Continent['roads'];
  prepared(spot: ContinentSpot): Prepared;
  /** 다 읽은 그림만 돌려준다(아직이면 undefined, 읽고 나면 다시 굽는다). */
  picture(name: string): HTMLImageElement | undefined;
  lap(name: string): void;
}

type Box = [number, number, number, number];

/** 그림의 실루엣을 한 빛깔로 칠한 것 */
function silhouette(scratch: HTMLCanvasElement, draw: (c: CanvasRenderingContext2D) => void, w: number, h: number, color: string) {
  scratch.width = Math.max(1, Math.ceil(w));
  scratch.height = Math.max(1, Math.ceil(h));
  const c = scratch.getContext('2d')!;
  c.imageSmoothingEnabled = true;
  draw(c);
  c.globalCompositeOperation = 'source-in';
  c.fillStyle = color;
  c.fillRect(0, 0, scratch.width, scratch.height);
  c.globalCompositeOperation = 'source-over';
}

const RING: readonly (readonly [number, number])[] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [0.7, 0.7],
  [-0.7, 0.7],
  [0.7, -0.7],
  [-0.7, -0.7],
];

/** 도시 지도의 밑그림을 그린다. 돌려주는 것은 이름이 피해야 하는 네모(대표 건물 작은 그림)들 */
export function paintCity(p: CityPaint): Box[] {
  const { g, w, h, k, small, X, Y, spots } = p;
  const look = LOOK;
  const avoid: Box[] = [];

  // 종이
  g.fillStyle = look.paper;
  g.fillRect(0, 0, w, h);
  for (const [cell, rgb, a, seed] of look.stains) {
    const n = softNoise(w, h, cell, rgb, a, seed);
    g.drawImage(n.small, -cell, -cell, n.sw * cell, n.sh * cell);
  }
  // 길 격자: 지도 좌표에 붙여 창 크기가 달라도 같은 자리에 깔린다.
  const step = BLOCK * k;
  const lattice = (major: boolean) => {
    g.beginPath();
    const u0 = Math.floor((0 - X(0)) / step);
    for (let n = u0; X(0) + n * step < w; n++) {
      if ((((n % AVENUE) + AVENUE) % AVENUE === 0) !== major) continue;
      const x = Math.round(X(0) + n * step) + 0.5;
      g.moveTo(x, 0);
      g.lineTo(x, h);
    }
    const v0 = Math.floor((0 - Y(0)) / step);
    for (let n = v0; Y(0) + n * step < h; n++) {
      if ((((n % AVENUE) + AVENUE) % AVENUE === 0) !== major) continue;
      const y = Math.round(Y(0) + n * step) + 0.5;
      g.moveTo(0, y);
      g.lineTo(w, y);
    }
    g.stroke();
  };
  g.strokeStyle = look.lane;
  g.lineWidth = look.laneWide;
  lattice(false);
  g.strokeStyle = look.avenue;
  g.lineWidth = look.avenueWide;
  lattice(true);
  p.lap('paper');

  // 길: 테두리를 두른 굵은 선
  g.save();
  g.lineCap = 'round';
  for (const [color, wide] of [
    [look.roadEdge, small ? 6 : 7.5],
    [look.roadFill, small ? 3.6 : 4.5],
  ] as const) {
    g.strokeStyle = color;
    g.lineWidth = wide;
    for (const road of p.roads) {
      const a = { x: X(road.from.x), y: Y(road.from.y) };
      const b = { x: X(road.to.x), y: Y(road.to.y) };
      const bend = Math.max(8, Math.hypot(b.x - a.x, b.y - a.y) * 0.45);
      g.beginPath();
      // 구역 안쪽으로 두 칸 들어가 구역의 길과 이어져 보이게 한다.
      g.moveTo(a.x - road.out[0] * 2 * k, a.y - road.out[1] * 2 * k);
      g.lineTo(a.x, a.y);
      g.bezierCurveTo(a.x + road.out[0] * bend, a.y + road.out[1] * bend, b.x + road.into[0] * bend, b.y + road.into[1] * bend, b.x, b.y);
      g.lineTo(b.x - road.into[0] * 2 * k, b.y - road.into[1] * 2 * k);
      g.stroke();
    }
  }
  g.restore();
  p.lap('roads');

  // 구역: 그림자 → 흰 띠 → 가는 선 → 작은 그림 → 건물 자리
  const scratch = canvasOf(8, 8);
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = 'high';
  for (const s of spots) {
    const m = p.prepared(s).mini;
    const x = Math.round(X(s.ox));
    const y = Math.round(Y(s.oy));
    const size = m.size * k;
    const pad = look.ring + 2;
    const shape = (color: string, r: number) =>
      silhouette(
        scratch,
        (c) => {
          if (r === 0) c.drawImage(m.art, pad, pad, size, size);
          else for (const [dx, dy] of RING) c.drawImage(m.art, pad + dx * r, pad + dy * r, size, size);
        },
        size + pad * 2,
        size + pad * 2,
        color,
      );
    shape(look.shadow, 0);
    g.drawImage(scratch, x - pad + 2, y - pad + 3);
    shape('#ffffff', look.ring);
    g.drawImage(scratch, x - pad, y - pad);
    shape(look.outline, 1);
    g.drawImage(scratch, x - pad, y - pad);
    g.drawImage(m.art, x, y, size, size);
    if (s.id === TOWN) continue;
    // 건물 자리: 문이 있는 건물과 집 그림 소품을 지붕 빛 네모로(분수, 무대 같은 구조물은 바닥 그림 그대로 둔다)
    for (const b of [...hillBuildings(s.id), ...(hillMap(s.id).props ?? []).filter((prop) => HOUSE.test(prop.sprite))]) {
      if (b.w < 2 || b.d < 2) continue;
      const roof = ROOFS.find(([word]) => word.test(b.sprite))?.[1] ?? ROOF;
      const bx = Math.round(x + b.x * k);
      const by = Math.round(y + b.y * k);
      const bw = Math.max(2, Math.round(b.w * k) - 1);
      const bh = Math.max(2, Math.round(b.d * k) - 1);
      g.fillStyle = hex(darker(roof, 0.72));
      g.fillRect(bx, by, bw, bh);
      g.fillStyle = hex(roof);
      g.fillRect(bx, by, bw - 1, bh - 1);
    }
  }
  p.lap('maps');

  // 정류장 점
  const r = small ? 3.5 : 4;
  for (const s of spots) {
    for (const stop of cityStops(s.id)) {
      const cx = Math.round(X(s.ox + stop.x));
      const cy = Math.round(Y(s.oy + stop.y));
      g.beginPath();
      g.arc(cx, cy, r + 1.5, 0, Math.PI * 2);
      g.fillStyle = '#ffffff';
      g.fill();
      g.beginPath();
      g.arc(cx, cy, r, 0, Math.PI * 2);
      g.fillStyle = '#2f78c8';
      g.fill();
      g.fillStyle = '#ffffff';
      g.fillRect(cx - 2, cy - 1, 4, 2);
    }
  }
  // 대표 건물 작은 그림: 흰 테두리를 두른 딱지
  const scale = k * SIGHT_SCALE;
  for (const s of spots) {
    for (const sight of citySights(s.id)) {
      const img = p.picture(sight.sprite);
      if (!img) continue;
      const iw = Math.round(img.naturalWidth * scale);
      const ih = Math.round(img.naturalHeight * scale);
      const left = Math.round(X(s.ox + sight.x) - iw / 2);
      const top = Math.round(Y(s.oy + sight.y) - ih + 2);
      silhouette(scratch, (c) => { for (const [dx, dy] of RING) c.drawImage(img, 3 + dx * 2, 3 + dy * 2, iw, ih); }, iw + 6, ih + 6, '#ffffff');
      g.drawImage(scratch, left - 3, top - 3);
      silhouette(scratch, (c) => { for (const [dx, dy] of RING) c.drawImage(img, 3 + dx, 3 + dy, iw, ih); }, iw + 6, ih + 6, 'rgba(60,50,40,0.55)');
      g.drawImage(scratch, left - 3, top - 3);
      g.drawImage(img, left, top, iw, ih);
      avoid.push([left - 3, top - 3, left + iw + 3, top + ih + 3]);
    }
  }
  p.lap('marks');

  // 접은 자국: 세로와 가로로 접힌 줄마다 한쪽은 밝고 한쪽은 어둡다(번갈아 산 접기, 골 접기).
  const cols = Math.max(2, Math.round(w / 230));
  const rows = Math.max(2, Math.round(h / 250));
  const crease = (at: number, along: 'x' | 'y', flip: boolean) => {
    const band = 14;
    const grad = along === 'x' ? g.createLinearGradient(at - band, 0, at + band, 0) : g.createLinearGradient(0, at - band, 0, at + band);
    const lightSide = 'rgba(255,255,255,0.34)';
    const darkSide = 'rgba(96,84,60,0.13)';
    grad.addColorStop(0, 'rgba(255,255,255,0)');
    grad.addColorStop(0.499, flip ? darkSide : lightSide);
    grad.addColorStop(0.501, flip ? lightSide : darkSide);
    grad.addColorStop(1, 'rgba(96,84,60,0)');
    g.fillStyle = grad;
    if (along === 'x') g.fillRect(at - band, 0, band * 2, h);
    else g.fillRect(0, at - band, w, band * 2);
    g.fillStyle = 'rgba(110,98,74,0.16)';
    if (along === 'x') g.fillRect(Math.round(at), 0, 1, h);
    else g.fillRect(0, Math.round(at), w, 1);
  };
  for (let n = 1; n < cols; n++) crease((w * n) / cols, 'x', n % 2 === 0);
  for (let n = 1; n < rows; n++) crease((h * n) / rows, 'y', n % 2 === 1);
  // 접힌 줄이 만나는 곳은 닳아서 조금 희다.
  for (let i = 1; i < cols; i++) {
    for (let j = 1; j < rows; j++) {
      const cx = (w * i) / cols;
      const cy = (h * j) / rows;
      const worn = g.createRadialGradient(cx, cy, 0, cx, cy, 9);
      worn.addColorStop(0, 'rgba(255,255,255,0.55)');
      worn.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = worn;
      g.fillRect(cx - 9, cy - 9, 18, 18);
    }
  }

  // 가장자리 그늘과 테두리, 나침반
  const edge = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.4, w / 2, h / 2, Math.hypot(w, h) * 0.6);
  edge.addColorStop(0, 'rgba(110,96,70,0)');
  edge.addColorStop(1, 'rgba(110,96,70,0.16)');
  g.fillStyle = edge;
  g.fillRect(0, 0, w, h);
  g.strokeStyle = look.frame;
  g.lineWidth = 3;
  g.strokeRect(6.5, 6.5, w - 13, h - 13);
  g.lineWidth = 1;
  g.strokeRect(11.5, 11.5, w - 23, h - 23);
  if (small) {
    g.globalAlpha = 0.85;
    compass(g, 32, 34, 14, look.inks);
    g.globalAlpha = 1;
  } else compass(g, 44, h - 46, 22, look.inks);
  p.lap('finish');
  return avoid;
}
