import { blockArt, outdoorFrame, tileSheet, type BlockId } from '../blocks';
import { TILE_H, TILE_W } from '../config';
import { fieldTileFrame } from '../fieldTiles';
import type { HillMap } from '../game/hillMaps';
import type { HillView, HillViewCell } from '../game/terrain';
import { projectView } from '../iso';
import { parkTileFrame } from '../parkTiles';
import { townTileFrame } from '../townTiles';
import { HILL_LOOKS, type HillLook } from './hillLook';
import { hash2 } from './pixels';
import { sprite, type SpriteName } from './sprites';

/**
 * 언덕 맵의 평평한 바닥 그림에 얹어 굽는 것(2026-12-19 뒷산 협곡): 바닥 타일, 개울의 징검돌, 나무다리.
 * 절벽을 세우기(terrainArt.ts) 전에 칠하므로 높은 단의 타일은 윗면과 같이 올라가고 절벽 그늘도 같이 받는다. 매 프레임 드는 비용은 없다.
 * 타일과 징검돌은 있는 블록 그림이고, 다리는 낚시터 선착장(work-dock) 그림과 같은 색의 널빤지다(개울 폭에 맞춰 끊김 없이 이어야 해서).
 */

/** 징검돌 그림을 물 높이에 맞춰 내리는 만큼(px) */
const STONE_DROP = 3;
/** 다리 옆면 두께와 그 아래 그림자(px) */
const DECK = 4;
const DECK_SHADE = 3;
/** 널 하나의 길이: 한 칸에 넷 */
const BOARDS = 4;
const PLANK = [0xb98a55, 0xae7f4b, 0xc2955f, 0xa97a48];
const GAP = 0x7a4f30;
const RIM = 0x4b2d1e;
const SIDE = [0x7c5132, 0x6b4329];
const LEG = 0x55331f;

function tileFrame(id: BlockId, c: HillViewCell, snow: boolean) {
  const varied = fieldTileFrame(id, c.x, c.y, snow) ?? parkTileFrame(id, c.vx, c.vy, snow) ?? townTileFrame(id, c.vx, c.vy, snow);
  if (varied) return { frame: varied.frame, flip: false };
  const art = blockArt(id);
  return art.kind === 'ftile' ? { frame: art.frame, flip: true } : null;
}

/** 다리 칸 하나(32 × (16 + 옆면 + 그림자)). wet은 앞 왼쪽·앞 오른쪽·뒤 왼쪽·뒤 오른쪽 이웃이 물인지 */
function bridgeCell(c: HillViewCell, alongU: boolean, wet: { fl: boolean; fr: boolean; bl: boolean; br: boolean }, stone?: HillLook['stoneBridge'], log?: HillLook['logBridge'], wood?: HillLook['plank']) {
  if (log) return logCell(c, alongU, wet, log);
  const h = TILE_H + DECK + DECK_SHADE;
  // 돌다리는 널 넷 대신 큰 판돌 둘이고, 다리발 대신 두툼한 옆면이다.
  const boards = stone ? 2 : BOARDS;
  const plank = stone?.slab ?? wood?.boards ?? PLANK;
  const rim = stone?.rim ?? wood?.rim ?? RIM;
  const sides = stone?.side ?? wood?.side ?? SIDE;
  const image = new ImageData(TILE_W, h);
  const px = new Uint32Array(image.data.buffer);
  const put = (x: number, y: number, rgb: number, alpha = 255) => {
    if (y < h) px[x + y * TILE_W] = ((alpha << 24) | ((rgb & 255) << 16) | (rgb & 0xff00) | (rgb >> 16)) >>> 0;
  };
  for (let col = 0; col < TILE_W; col++) {
    const sx = col - 15.5;
    const r0 = Math.floor(Math.abs(sx) / 2 + 0.5);
    for (let row = r0; row < TILE_H - r0; row++) {
      const u = (sx / 16 + (row + 0.5) / 8) / 2;
      const v = ((row + 0.5) / 8 - sx / 16) / 2;
      const along = (alongU ? u : v) * boards;
      const across = alongU ? v : u;
      const board = Math.floor(along) + (alongU ? c.vx : c.vy) * boards;
      const near = alongU ? wet.br : wet.bl;
      const far = alongU ? wet.fl : wet.fr;
      const cut = stone?.blocks ? across + (alongU ? c.vy : c.vx) + (board & 1) * 0.5 : 0;
      let rgb = plank[Math.floor(hash2(board, 17 + Math.floor(cut) * 5) * plank.length)];
      if (along - Math.floor(along) < (stone ? 0.1 : 0.24) || (stone?.blocks && cut - Math.floor(cut) < 0.07)) rgb = stone?.gap ?? wood?.gap ?? GAP;
      else if (hash2(col + c.vx * 32, row + c.vy * 16) > 0.93) rgb = stone ? 0x76875a : (wood?.side[0] ?? 0x94683c);
      if ((near && across < 0.07) || (far && across > 0.93)) rgb = rim;
      put(col, row, rgb);
    }
    const left = sx < 0;
    if (!(left ? wet.fl : wet.fr)) continue;
    const at = TILE_H - r0;
    const along = left ? c.vx * 16 + Math.floor((1 + sx / 16) * 16) : c.vy * 16 + Math.floor((1 - sx / 16) * 16);
    for (let k = 0; k < DECK; k++) put(col, at + k, k === 0 ? rim : sides[left ? 0 : 1]);
    const leg = !stone && (along % 16 === 7 || along % 16 === 8);
    for (let k = DECK; k < DECK + DECK_SHADE; k++) {
      if (leg) put(col, at + k, wood?.leg ?? LEG);
      else put(col, at + k, 0x10222c, 96);
    }
  }
  return image;
}

/** 쓰러진 나무줄기 한 칸(2026-12-22 버섯 숲): 다리 폭 한 칸이 둥근 줄기 하나다. 가운데가 밝고 양옆으로 어두워지며, 길이 방향 껍질 결과 이끼 덩이가 있다. 물 쪽 옆면은 껍질, 다리발은 없다. */
function logCell(c: HillViewCell, alongU: boolean, wet: { fl: boolean; fr: boolean; bl: boolean; br: boolean }, log: NonNullable<HillLook['logBridge']>) {
  const h = TILE_H + DECK + DECK_SHADE;
  const image = new ImageData(TILE_W, h);
  const px = new Uint32Array(image.data.buffer);
  const put = (x: number, y: number, rgb: number, alpha = 255) => {
    if (y < h) px[x + y * TILE_W] = ((alpha << 24) | ((rgb & 255) << 16) | (rgb & 0xff00) | (rgb >> 16)) >>> 0;
  };
  const dim = (rgb: number, f: number) => (Math.min(255, ((rgb >> 16) & 255) * f) << 16) | (Math.min(255, ((rgb >> 8) & 255) * f) << 8) | Math.min(255, (rgb & 255) * f);
  for (let col = 0; col < TILE_W; col++) {
    const sx = col - 15.5;
    const r0 = Math.floor(Math.abs(sx) / 2 + 0.5);
    for (let row = r0; row < TILE_H - r0; row++) {
      const u = (sx / 16 + (row + 0.5) / 8) / 2;
      const v = ((row + 0.5) / 8 - sx / 16) / 2;
      const along = (alongU ? u : v) + (alongU ? c.vx : c.vy);
      const across = alongU ? v : u;
      // 둥근 줄기: 가운데(빛이 오는 왼쪽 위로 조금 치우침)가 밝다.
      const round = Math.sin(Math.PI * Math.min(1, Math.max(0, across * 1.08 - 0.04)));
      const grain = Math.floor(across * 9);
      let rgb = log.bark[Math.floor(hash2(grain, Math.floor(along * 3) + 5) * log.bark.length)];
      if (hash2(grain + 11, Math.floor(along * 6)) > 0.8) rgb = dim(rgb, 0.78);
      const patch = hash2(Math.floor(along * 2.5), Math.floor(across * 3) + 31);
      if (patch > 0.72 && round > 0.55) rgb = log.moss[Math.floor(hash2(col + c.vx * 32, row + c.vy * 16) * log.moss.length)];
      rgb = dim(rgb, 0.48 + 0.66 * round);
      if (across < 0.07 || across > 0.93) rgb = log.rim;
      put(col, row, rgb);
    }
    const left = sx < 0;
    if (!(left ? wet.fl : wet.fr)) continue;
    const at = TILE_H - r0;
    for (let k = 0; k < DECK; k++) put(col, at + k, k === 0 ? log.rim : dim(log.side[left ? 0 : 1], 1 - k * 0.08));
    for (let k = DECK; k < DECK + DECK_SHADE; k++) put(col, at + k, 0x10222c, 96);
  }
  return image;
}

/** ctx: 평평하게 칠한 바닥(왼쪽 끝 = 월드 left) */
export function paintHillFloor(ctx: CanvasRenderingContext2D, left: number, data: HillMap, view: HillView, snow: boolean) {
  for (const [id, areas] of data.tiles ?? []) {
    const image = sprite(tileSheet(id) as SpriteName);
    for (const [x0, y0, x1, y1] of areas) {
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const c = view.cellOf(x, y);
          const art = c && tileFrame(id, c, snow);
          if (!art) continue;
          const [fx, fy, w, h, ax, ay] = art.frame;
          const p = projectView(c.vx, c.vy);
          ctx.save();
          ctx.translate(p.x - left, p.y + TILE_H / 2);
          // 공원·들판·마을 타일 밖의 무늬는 90·270도에서 결이 바뀐다(GameScene dressBlock과 같음).
          if (art.flip && view.r % 2) ctx.scale(-1, 1);
          ctx.drawImage(image, fx, fy, w, h, -ax, -ay, w, h);
          ctx.restore();
        }
      }
    }
  }
  const { hill } = view;
  const cell = document.createElement('canvas');
  cell.width = TILE_W;
  cell.height = TILE_H + DECK + DECK_SHADE;
  const cg = cell.getContext('2d', { willReadFrequently: true })!;
  const stones = sprite('room/outdoor-decor');
  const wetAt = (vx: number, vy: number) => {
    const n = view.at(vx, vy);
    return !n || n.water;
  };
  for (let sum = 0; sum <= (hill.size - 1) * 2; sum++) {
    for (let vx = Math.max(0, sum - hill.size + 1); vx <= Math.min(hill.size - 1, sum); vx++) {
      const c = view.at(vx, sum - vx);
      if (!c) continue;
      const kind = hill.crossingAt(c.x, c.y);
      // 흔들다리·돌다리는 물 위에 떠 있어 절벽과 함께 세운다(terrainArt.ts paintDeck·paintArch).
      if (!kind || kind === 'rope' || kind === 'arch') continue;
      const p = projectView(c.vx, c.vy);
      if (kind === 'stones') {
        const [fx, fy, w, h, ax, ay] = outdoorFrame('stepping_stone', c.x, c.y);
        ctx.drawImage(stones, fx, fy, w, h, p.x - left - ax, p.y + TILE_H / 2 + STONE_DROP - ay, w, h);
        continue;
      }
      const alongU = (hill.crossingAxis(c.x, c.y) === 'x') === (view.r % 2 === 0);
      cg.putImageData(bridgeCell(c, alongU, { fl: wetAt(c.vx, c.vy + 1), fr: wetAt(c.vx + 1, c.vy), bl: wetAt(c.vx - 1, c.vy), br: wetAt(c.vx, c.vy - 1) }, data.look && HILL_LOOKS[data.look].stoneBridge, data.look && HILL_LOOKS[data.look].logBridge, data.look && HILL_LOOKS[data.look].plank), 0, 0);
      ctx.drawImage(cell, p.x - left - TILE_W / 2, p.y);
    }
  }
}
