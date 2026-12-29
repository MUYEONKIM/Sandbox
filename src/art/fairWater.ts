import { BLOCK_HEIGHT } from '../config';
import { FAIRGATE } from '../game/hills/fairgate';
import { projectView, turnPoint } from '../iso';
import { plaza } from './fairLook';
import { hash2 } from './pixels';

const RADIUS = 10.88;
const RAIL = RADIUS - 0.14;
const RUN = Math.sqrt(RAIL * RAIL - 9);
const CUT = Math.asin(3 / RAIL);
const UP = BLOCK_HEIGHT;

// 뒤쪽 탑 둘의 모퉁이만 받침돌과 난간을 조금 더 빼서 받친다.
function extension(x: number, y: number, d: number) {
  if (y >= 0 || d < 90) return 0;
  const corner = 4 * x * x * y * y / (d * d);
  return 1.14 * corner ** 5;
}

// 호숫가의 칸을 반경 두 칸 안에서 섞어 작은 만과 모래톱을 만든다.
// 원본 물 칸과 통행 판정은 유지한다.
function lakeField() {
  const field = new Float32Array(10000);
  const kernel = [1, 4, 7, 4, 1];
  for (let y = 2; y <= 36; y++) for (let x = 61; x <= 98; x++) {
    let sum = 0;
    for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) {
      if (x + i >= 63 && FAIRGATE.rows[y + j][x + i] === '~') sum += kernel[i + 2] * kernel[j + 2];
    }
    field[x + y * 100] = sum / 289;
  }
  return (x: number, y: number) => {
    x += 0.34 * Math.sin(y * 1.17 + x * 0.4) - 0.5;
    y += 0.31 * Math.sin(x * 0.95 - y * 0.51) - 0.5;
    const i = Math.floor(x);
    const j = Math.floor(y);
    const k = i + j * 100;
    const u = x - i;
    const v = y - j;
    const a = field[k] * (1 - u) + field[k + 1] * u;
    const b = field[k + 100] * (1 - u) + field[k + 101] * u;
    return a + (b - a) * v;
  };
}

/** 바닥이 구워질 때만 그린다. 시점에 관계없이 풀과 돌은 같은 월드 좌표에 놓인다. */
export function* paintFairBanks(dst: Uint32Array, width: number, left: number, r: number, pack: (color: number) => number) {
  const project = (x: number, y: number) => {
    const p = turnPoint(x, y, r, 100);
    const v = projectView(p.x, p.y);
    return { x: Math.round(v.x - left), y: Math.round(v.y) };
  };
  const put = (x: number, y: number, c: number) => { dst[x + y * width] = pack(c); };
  const side = turnPoint(1, 0, (4 - r) % 4, 0);
  const island = project(50, 39.5);

  // 물 위의 돌단과 다리, 끝의 다섯 계단. 앞쪽 한 픽셀만 세로로 늘여 돌벽을 채운다.
  for (let row = -154; row <= 154; row++) {
    if ((row & 15) === 0) yield;
    for (let col = -301; col <= 301; col++) {
      const a = (row + 0.5) / 16;
      const b = (col + 0.5) / 32;
      const x = (a + b) * side.x - (a - b) * side.y;
      const y = (a + b) * side.y + (a - b) * side.x;
      const d = x * x + y * y;
      const bridge = y > 9 && y < 13.5 && Math.abs(x) < 3;
      if (d > 13 * 13 && !bridge) continue;
      const radius = RADIUS + extension(x, y, d);
      if (d > radius * radius && !bridge) {
        // 원래 물 칸의 직선 포말이 둥근 석축 아래로 비치지 않도록 수면도 다시 잇는다.
        const dist = Math.sqrt(d);
        const fleck = hash2(col, row);
        const edge = Math.min(dist - radius, 12.94 - dist);
        const ripple = (row + Math.floor(2 * Math.sin(col / 13))) % 11 === 0;
        const water = edge < 0 ? 0x9c8a67 : edge < 0.08 + fleck * 0.03 ? 0xd8f2e9
          : ripple && hash2(col >> 3, row >> 2) > 0.6 ? 0xa0dadb
          : edge < 0.31 ? 0x94cecf : edge < 0.6 ? 0x75b9c8 : fleck < 0.07 ? 0x76b5c6 : 0x5aa5bc;
        put(island.x + col, island.y + row, water);
        continue;
      }
      const stair = bridge && y >= 12.5;
      const rise = stair ? Math.round(UP * Math.ceil((13.5 - y) * 5) / 5) : UP;
      const h = hash2(col, row);
      const X = island.x + col;
      const Y = island.y + row;
      const stone = plaza(x + 50, y + 39.5, h);
      const trim = !bridge && d > (radius - 0.34) ** 2;
      const top = stair ? 0xf3dfb6 : trim ? 0xffefc8 : stone;
      if (trim || bridge) {
        for (let k = 0; k < rise; k++) {
          const seam = k % 7 === 1 || (col + 320 + (Math.floor(k / 7) % 2) * 8) % 17 === 0;
          const c = k === 0 ? 0x756549 : k === rise - 1 ? 0xd5aa68 : seam ? 0xb5a17f : col > 0 ? 0xcbbb96 : 0xe0cfac;
          put(X, Y - k, c);
        }
      }
      put(X, Y - rise, top);
    }
  }
  yield;

  // 둥근 손잡이를 다리 입구에서만 열고 양쪽 난간으로 잇는다.
  const rail = (x: number, y: number, post: boolean) => {
    const p = project(50 + x, 39.5 + y);
    const foot = p.y - UP;
    put(p.x, foot, 0x96703c);
    put(p.x, foot - 1, 0xffda82);
    if (post) {
      for (let k = 1; k <= 10; k++) {
        put(p.x - 1, foot - k, 0x885322);
        put(p.x, foot - k, 0xffdb6c);
        put(p.x + 1, foot - k, 0xbd7a29);
      }
      put(p.x, foot - 11, 0xfff2aa);
    }
    put(p.x, foot - 7, 0x8e5a29);
    put(p.x, foot - 8, 0xe0a13e);
    put(p.x, foot - 9, 0xffe181);
  };
  for (let i = 0; i <= 2400; i++) {
    const angle = CUT + i / 2400 * (Math.PI * 2 - 2 * CUT);
    const x = Math.sin(angle);
    const y = Math.cos(angle);
    const radius = RAIL + extension(10 * x, 10 * y, 100);
    rail(x * radius, y * radius, i % 40 === 0);
  }
  for (const side of [-3, 3]) for (let i = 0; i <= 96; i++) {
    rail(side, RUN + (12.5 - RUN) * i / 96, i % 32 === 0);
  }
  yield;

  const lake = project(80, 19);
  const water = lakeField();
  for (let row = -285; row <= 285; row++) {
    if ((row & 15) === 0) yield;
    for (let col = -560; col <= 560; col++) {
      const a = (row + 0.5) / 16;
      const b = (col + 0.5) / 32;
      const x = 80 + (a + b) * side.x - (a - b) * side.y;
      const y = 19 + (a + b) * side.y + (a - b) * side.x;
      if (x < 62 || x >= 98 || y < 4 || y > 34 || x < 65 && y > 29) continue;
      const wet = water(x, y);
      const cell = FAIRGATE.rows[Math.floor(y)][Math.floor(x)] === '~';
      if (wet > 0.93 && cell || wet < 0.26 && !cell) continue;
      const h = hash2(col, row);
      const edge = wet + 0.025 * (h - 0.5);
      const tone = edge < 0.26 ? 0xa1c469 : edge < 0.32 ? 0x8eaf5c
        : edge < 0.39 ? h < 0.2 ? 0xdbc391 : 0xf3dda6
        : edge < 0.43 ? 0xb49c68 : edge < 0.475 ? 0xf4f9dc
        : edge < 0.62 ? 0xb1d9bd : edge < 0.74 ? 0x92ceca : edge < 0.86 ? 0x78bcca : 0x64aebf;
      put(lake.x + col, lake.y + row, tone);
    }
  }
  yield;

  const oval = (x: number, y: number, w: number, h: number, color: number) => {
    for (let j = -h; j <= h; j++) {
      const reach = Math.round(w * Math.sqrt(1 - j * j / ((h + 0.4) ** 2)));
      for (let i = -reach; i <= reach; i++) put(x + i, y + j, color);
    }
  };
  for (let y = 5; y < 34; y++) for (let x = 63; x < 97; x++) {
    if (x >= 72 && x <= 78 && y >= 25 && y <= 29 || x >= 71 && x <= 80 && y <= 16) continue;
    const gx = x + hash2(x, y);
    const gy = y + hash2(y, x);
    const wet = water(gx, gy);
    const seed = hash2(x + 39, y + 27);
    const p = project(gx, gy);
    if (wet > 0.38 && wet < 0.67 && seed < 0.56) {
      oval(p.x, p.y, 7, 2, 0x679b82);
      for (let j = -4; j <= 4; j++) {
        const h = 5 + Math.floor(hash2(x + j, y) * 12);
        for (let k = 0; k < h; k++) put(p.x + j + Math.round(j * k / 12), p.y - k, j % 2 ? 0x627735 : 0x96ad42);
        if (h > 12) for (let k = 0; k < 4; k++) put(p.x + j + Math.round(j * h / 12), p.y - h - k, k ? 0x9d5227 : 0xe6a452);
      }
    } else if (wet > 0.31 && wet < 0.62 && seed > 0.73) {
      for (const dx of [0, 7]) {
        oval(p.x + dx, p.y, dx ? 4 : 6, dx ? 2 : 4, 0x776a57);
        oval(p.x + dx, p.y - 2, dx ? 3 : 5, dx ? 2 : 3, 0xb4a78c);
        oval(p.x + dx - 1, p.y - 3, dx ? 2 : 3, 1, 0xe1d5b9);
      }
    } else if (wet > 0.76 && wet < 0.99 && seed < 0.26) {
      for (const dx of [0, -7, 8]) {
        if (dx && hash2(x + dx, y) < 0.45) continue;
        const py = p.y + (dx ? (seed < 0.14 ? 4 : -3) : 0);
        const size = dx ? 4 : 5;
        oval(p.x + dx, py, size, 2, 0x357963);
        oval(p.x + dx, py - 1, size - 1, 2, dx ? 0x78b551 : 0x93c860);
      }
      if (seed < 0.16) {
        oval(p.x, p.y - 3, 3, 2, seed < 0.11 ? 0xf995a8 : 0xfff2da);
        oval(p.x, p.y - 4, 1, 1, 0xffdb82);
      }
    }
  }
}
