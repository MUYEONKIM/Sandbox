import { ensureSprites, hasSprite, sprite, type SpriteName } from '../art/sprites';
import { guestKind } from '../net/landmarkGuests';
import { FOLK_BACKS, FOLK_NPCS } from './folkNpcs';
import { HILL_NPCS } from './hillNpcs';
import { LOOK_POSES, LOOK_SHEET, LOOK_STAND, lookBody, presetLook, sheetSpot, type LookBody, type LookFrame } from './look';
import { talkId } from './npcLines';
import { NPCS, type NpcSpec } from './npcs';

/**
 * 직업 NPC와 도시 사람이 걷고, 뒤돌고, 앉는 그림(2026-12-26 같이 다니기, mates.ts).
 * NPC 그림은 서 있는 앞모습뿐이지만 모두 플레이어와 같은 몸 틀(body.json)로 그려져 있다. 서 있는 장에서 칸마다 색을 읽어 틀 지도대로 다시 칠하면
 * 사람 그림(look-<키>)과 같은 장이 모두 나온다. 새 그림 파일은 없고, 같이 다닐 때 한 번 만든다.
 * - 앞모습: 몸 칸은 읽은 색 그대로, 머리(모자와 긴 머리, 든 물건 포함)는 통째로 옮긴다.
 * - 뒷모습: 옷은 소매, 바지, 신발에서 뽑은 세 단 색으로 칠하고, 머리는 얼굴 자리를 머리카락으로 채운다.
 */

type Rgb = readonly [number, number, number];
type Ramp = readonly [Rgb, Rgb, Rgb];

const W = 22;
const H = 40;
/** 머리 판이 덮는 줄(이 아래의 몸 밖 픽셀은 든 물건이나 긴 머리) */
const HEAD_ROWS = 20;
/** 몸 판을 빌려 온 기본 캐릭터: 윗옷 5, 바지 13, 신발 6번 램프(residents.ts BASE_PRESET과 같다) */
const BASE = 3;
const TOP = 5;
const BOTTOM = 13;
const SHOES = 6;

/** 몸 틀의 테두리와 살 그늘 색(모든 NPC 그림에 똑같이 들어 있다). 옷과 머리 색을 고를 때 뺀다. */
const LINES = new Set(['34,32,52', '128,104,168', '72,40,56', '104,80,104', '128,120,160', '216,144,128', '68,68,91']);
const isLine = (c: Rgb) => LINES.has(c.join());

const zoneOf = (n: number) => ((n - 1) / 3) | 0;
const luma = ([r, g, b]: Rgb) => r * 0.3 + g * 0.59 + b * 0.11;
const near = (a: Rgb, b: Rgb, far: number) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) <= far;
const scale = ([r, g, b]: Rgb, k: number): Rgb => [Math.min(255, r * k), Math.min(255, g * k), Math.min(255, b * k)];

/** 가장 많이 쓴 색(살빛과 테두리는 빼고)에서 밝음, 중간, 그늘 세 단을 만든다. */
function rampOf(colors: Rgb[], skip: (c: Rgb) => boolean, fallback: Ramp, least = 1): Ramp {
  const count = new Map<string, { c: Rgb; n: number }>();
  for (const c of colors) {
    if (skip(c)) continue;
    const key = c.join();
    const seen = count.get(key);
    if (seen) seen.n++;
    else count.set(key, { c, n: 1 });
  }
  const best = [...count.values()].sort((a, b) => b.n - a.n || luma(b.c) - luma(a.c))[0];
  return best && best.n >= least ? [scale(best.c, 1.1), best.c, scale(best.c, 0.8)] : fallback;
}

/** 이 NPC(친밀도 id)의 자리 자료. 여러 맵에 서면 처음 것 */
export function npcSpecOf(id: string): NpcSpec | undefined {
  for (const list of [...Object.values(NPCS), ...Object.values(HILL_NPCS), FOLK_NPCS]) {
    const spec = list.find((npc) => talkId(npc.id) === id);
    if (spec) return spec;
  }
  return undefined;
}

const bodyOf = (id: string) => guestKind(id) ? { sheet: ('npc/' + id) as SpriteName, row: 0 } : npcSpecOf(id);
const sheetOf = (spec: Pick<NpcSpec, 'sheet'>): SpriteName => spec.sheet ?? 'npcs';

/** 걷는 그림을 만들 원본을 읽어 둔다(그 NPC의 맵에 가 본 적이 없으면 아직 없다). 모르는 NPC거나 읽지 못했으면 false */
export async function readyNpcBody(id: string) {
  const spec = bodyOf(id);
  if (!spec) return false;
  if (!hasSprite(sheetOf(spec))) await ensureSprites([sheetOf(spec)]);
  return hasSprite(sheetOf(spec));
}

/** NPC의 사람 그림 한 장(composeLook과 같은 꼴, 288×80). 원본을 아직 읽지 않았으면 null */
export function npcBodySheet(id: string): HTMLCanvasElement | null {
  const spec = bodyOf(id);
  if (!spec || !hasSprite(sheetOf(spec))) return null;
  const stand = document.createElement('canvas');
  stand.width = W;
  stand.height = H;
  const g = stand.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(sprite(sheetOf(spec)), 0, spec.row * H, W, H, 0, 0, W, H);
  return compose(g.getImageData(0, 0, W, H).data, lookBody(), FOLK_BACKS[id]);
}

/** coat: 뒷모습의 윗옷 색을 따로 적은 사람 */
function compose(px: Uint8ClampedArray, b: LookBody, coat?: Rgb): HTMLCanvasElement {
  // 앉은 모습으로 그린 사람(벤치의 두 사람)은 머리가 그만큼 아래에 있다. 선 키로 올려 읽는다.
  let drop = 0;
  while (drop < 12 && ![...Array(W).keys()].some((x) => px[(drop * W + x) * 4 + 3] > 128)) drop++;
  if (drop < 4) drop = 0;
  const read = (x: number, y: number): Rgb | null => {
    const i = (Math.min(H - 1, y + drop) * W + x) * 4;
    return x >= 0 && x < W && y >= 0 && px[i + 3] > 128 ? [px[i], px[i + 1], px[i + 2]] : null;
  };

  const base = presetLook(BASE, b);
  const front = b.frames['f-idle0'];
  const y0 = b.rows[base.bottom];
  /** 서 있는 앞 장에서 몸이 칠하는 칸 */
  const onBody = (x: number, y: number) => x >= 0 && x < front.w && y >= 0 && y < front.h && b.map[((y0 + front.y + y) * b.mapW + front.x + x) * 4 + 3] > 0;

  // 몸 칸의 색. 머리에 덮인 칸은 같은 줄기의 아래 칸에서 읽는다.
  const cell = b.spotsFront.map(([x, y]): Rgb => {
    for (let yy = Math.max(y, HEAD_ROWS - 1); yy < H; yy++) {
      const c = read(x, y >= HEAD_ROWS - 1 ? y : yy);
      if (c) return c;
    }
    return [60, 60, 70];
  });
  const zone = (ramp: number, side: (x: number) => boolean) => {
    const out: Rgb[] = [];
    b.spotsFront.forEach(([x, y], i) => {
      if (y >= HEAD_ROWS && side(x) && zoneOf(base.bf[i]) === ramp) out.push(cell[i]);
    });
    return out;
  };
  // 얼굴 살빛: 얼굴 자리에서 가장 밝은 칸
  const face: Rgb[] = [];
  for (let y = 11; y <= 15; y++) for (let x = 4; x <= 9; x++) {
    const c = read(x, y);
    if (c && c[0] > c[2] + 25 && c[0] > 150) face.push(c);
  }
  const skin = rampOf(face, () => false, [[244, 204, 170], [230, 180, 146], [190, 134, 110]]);
  const isSkin = (c: Rgb) => skin.some((s) => near(c, s, 40));
  const notCloth = (c: Rgb) => isSkin(c) || isLine(c);

  const gray: Ramp = [[120, 120, 130], [90, 90, 100], [60, 60, 70]];
  const sleeve = zone(TOP, (x) => x >= 13).concat(b.spotsFront.flatMap(([x, y], i) => (x >= 13 && y >= HEAD_ROWS && y <= 24 ? [cell[i]] : [])));
  // 짧은 소매는 겨드랑이 그늘(검정)이 더 많다. 밝은 옷 색이 조금이라도 있으면 그것으로 친다.
  const dark = (c: Rgb) => notCloth(c) || luma(c) < 52;
  const top: Ramp = coat ? [scale(coat, 1.1), coat, scale(coat, 0.8)] : rampOf(sleeve, dark, rampOf(zone(TOP, () => true), notCloth, gray), 3);
  const bottom = rampOf(zone(BOTTOM, (x) => x >= 11), notCloth, rampOf(zone(BOTTOM, () => true), notCloth, gray));
  const shoes = rampOf(zone(SHOES, () => true), notCloth, gray);

  // 머리와 든 물건: 몸 밖의 픽셀과 머리 줄의 픽셀
  const head: { x: number; y: number; c: Rgb }[] = [];
  for (let y = 0; y < H - drop; y++) for (let x = 0; x < W; x++) {
    const c = read(x, y);
    if (c && (y < HEAD_ROWS - 1 || !onBody(x, y))) head.push({ x, y, c });
  }

  // 뒷머리: 얼굴 칸들을 같은 줄 오른쪽의 머리카락으로 채운다.
  const back = new Map<number, Rgb>();
  const hair = rampOf(head.filter(({ x, y }) => x >= 10 && y >= 8 && y < 16).map(({ c }) => c), notCloth, skin, 6);
  const hairAt = (x: number, y: number) => {
    for (const dy of [0, -1, 1, -2, 2, -3, 3, -4, 4]) {
      for (const xx of [x + 7, x + 6, x + 8, x + 5, x + 9]) {
        const c = read(xx, y + dy);
        if (c && y + dy < HEAD_ROWS - 1 && !isLine(c) && near(c, hair[1], 130)) return c;
      }
    }
    return hair[1];
  };
  for (const { x, y, c } of head) {
    if (y >= HEAD_ROWS + 6 && x < 15) continue;
    const inFace = y >= 9 && y < HEAD_ROWS && x >= 4 && x <= 11 && !(isLine(c) && x === 4);
    back.set(y * W + x, inFace ? hairAt(x, y) : c);
  }

  const { w, h } = LOOK_SHEET;
  const out = new ImageData(w, h);
  const put = (x: number, y: number, [r, gg, bb]: Rgb) => {
    const i = (y * w + x) * 4;
    out.data[i] = r;
    out.data[i + 1] = gg;
    out.data[i + 2] = bb;
    out.data[i + 3] = 255;
  };

  const draw = (f: LookFrame, ox: number, oy: number) => {
    const backSide = f.head !== null && f.head !== 'lie' && f.head.board === 'b';
    for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) {
      const m = ((y0 + f.y + y) * b.mapW + f.x + x) * 4;
      if (!b.map[m + 3]) continue;
      const kind = b.map[m] >> 2;
      const s = (b.map[m] & 3) - 1;
      const i = (b.map[m + 1] << 8) | b.map[m + 2];
      let c: Rgb;
      if (kind === 1 || kind === 3) c = cell[i] ?? top[1];
      else if (kind === 2 || kind === 4) {
        const n = base.bb[i] ?? 1;
        const z = zoneOf(n);
        c = (z === TOP ? top : z === BOTTOM ? bottom : z === SHOES ? shoes : skin)[(n - 1) % 3];
      } else c = kind === 5 ? hair[1] : skin[1];
      if (kind === 3 || kind === 4) c = scale(c, 0.42);
      else if (s) c = scale(c, s > 0 ? 0.82 ** s : 1.12);
      put(ox + x, oy + y, c);
    }
    if (!f.head || f.head === 'lie') return;
    const from = (backSide ? b.frames['b-idle0'] : front).head as { x: number; y: number };
    const dx = f.head.x - from.x;
    const dy = f.head.y - from.y;
    const place = (x: number, y: number, c: Rgb) => {
      const tx = x + dx;
      const ty = y + dy;
      if (tx >= 0 && tx < f.w && ty >= 0 && ty < f.h) put(ox + tx, oy + ty, c);
    };
    if (backSide) for (const [i, c] of back) place(i % W, Math.floor(i / W), c);
    else for (const { x, y, c } of head) place(x, y, c);
  };
  for (const name of [...LOOK_STAND, ...LOOK_POSES]) {
    const at = sheetSpot(name);
    draw(b.frames[name], at.x, at.y);
  }
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  canvas.getContext('2d')!.putImageData(out, 0, 0);
  return canvas;
}
