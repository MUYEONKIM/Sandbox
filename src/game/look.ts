import { assetUrl } from '../assetUrl';
import { TEAM_SIZE } from '../config';
import { LOOK_COLORS, LOOK_LIE_HAIR_DEFAULT, LOOK_LIE_SKIN_DEFAULT, LOOK_OUTLINE, LOOK_SKIN_RAMPS } from '../art/lookPalette';
import { LOOK_PRESETS, type LookPresetData } from './lookPresets';

/**
 * 캐릭터 꾸밈 자료와 합성기(2026-12-06 캐릭터 도트 꾸미기 2단계, 계획서 plan-avatar-1205.md 6.0·6.2절).
 * Phaser를 쓰지 않는다(가입 화면에서도 씀). 틀 지도(public/sprites/avatar/body.png·body.json, 디자인 세션 17)를 처음 한 번 읽어 두고,
 * 사람마다 꾸밈 자료(머리 앞·뒤 판, 몸 앞·뒤 판, 하의 모양)를 그 지도대로 칠해 한 장의 캔버스로 만든다.
 * 합성 규칙은 art-source/avatar/looks.py의 compose_frame과 같다(다른 점은 composeInto 설명).
 */

/** 꾸밈 자료(6.0절). 판은 팔레트 번호(0 투명, 1~48) 한 칸 1바이트다. */
export interface Look {
  v: 1;
  /** 하의 모양: 0 바지, 1 반바지, 2 치마 */
  bottom: 0 | 1 | 2;
  /** 머리 앞·뒤 판 18×20(줄 차례 360바이트). 0 칸은 몸이 보인다. */
  hf: Uint8Array;
  hb: Uint8Array;
  /** 몸 앞·뒤 판(body.json cellsFront·cellsBack 차례). 0이 없다. */
  bf: Uint8Array;
  bb: Uint8Array;
}

/** 서기·걷기 12장(22×40, 발 (11, 39)). 차례가 합성한 그림 위 줄의 칸 차례다. */
export const LOOK_STAND = ['f-idle0', 'f-idle1', 'f-walk0', 'f-walk1', 'f-walk2', 'f-walk3', 'b-idle0', 'b-idle1', 'b-walk0', 'b-walk1', 'b-walk2', 'b-walk3'] as const;
/** 앉기·눕기 6자세. 합성한 그림 아래 줄에 40×40 칸마다 하나씩 놓는다. */
export const LOOK_POSES = ['sit', 'sitBack', 'sitFloor', 'sitFloorBack', 'lieHeadUp', 'lieHeadDown'] as const;
/** 모험 전투 5장(44×46, 오른쪽을 봄). 차례는 HERO_ART.poses와 같다. */
export const LOOK_BATTLE = ['bt-idle0', 'bt-idle1', 'bt-attack', 'bt-hit', 'bt-down'] as const;
export type LookStandFrame = (typeof LOOK_STAND)[number];
export type LookPose = (typeof LOOK_POSES)[number];
export type LookFrameName = LookStandFrame | LookPose | (typeof LOOK_BATTLE)[number];

/** 합성한 그림 크기와 칸 자리(제가 정한 것: 위 줄 24px 간격, 아래 줄 40px 칸) */
export const LOOK_SHEET = { w: 288, h: 80, standStep: 24, poseCell: 40 };
export const LOOK_BATTLE_SHEET = { w: 220, h: 46, cell: 44 };

const HEAD_W = 18;
const HEAD_H = 20;
const HEAD_BYTES = HEAD_W * HEAD_H;
const LOOK_MAX_TEXT = 4096;
const PALETTE_MAX = LOOK_COLORS.length - 1;

/** 틀의 한 장 */
export interface LookFrame {
  /** 줄 안 자리와 크기 */
  x: number;
  y: number;
  w: number;
  h: number;
  /** 기준점(서기·걷기 발, 자세는 앉는 면·눕는 면, 전투 발) */
  ax: number;
  ay: number;
  /** 머리 붙일 곳. 'lie'는 누운 머리(지도가 칠함), null은 머리가 안 보임 */
  head: { board: 'f' | 'b'; x: number; y: number; flip: boolean } | 'lie' | null;
  /** 오른쪽 손 가운데 칸(뒤집지 않은 그림). 무기·횃불이 쥐는 점이고 없으면 null */
  hand: { x: number; y: number } | null;
}

/** 읽어 둔 틀 */
export interface LookBody {
  frames: Record<LookFrameName, LookFrame>;
  /** 하의 모양마다 지도 줄 y */
  rows: readonly number[];
  cellsFront: number;
  cellsBack: number;
  /** 몸 판 칸 i의 서 있는 장(f-idle0·b-idle0) 안 자리. 꾸미기 창이 앞 판을 뒤 판으로 가져올 때 쓴다. */
  spotsFront: readonly (readonly [number, number])[];
  spotsBack: readonly (readonly [number, number])[];
  /** 지도 픽셀(RGBA)과 너비 */
  map: Uint8ClampedArray;
  mapW: number;
}

let body: LookBody | null = null;
let loading: Promise<LookBody> | null = null;

/** 틀(body.png·body.json)을 한 번 읽는다. 실패하면 다음에 다시 읽는다. */
export function loadLookBody(): Promise<LookBody> {
  if (body) return Promise.resolve(body);
  loading ??= Promise.all([
    fetch(assetUrl('sprites/avatar/body.json')).then((r) => {
      if (!r.ok) throw new Error('틀 자료를 읽지 못했습니다');
      return r.json() as Promise<RawBody>;
    }),
    new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('틀 그림을 읽지 못했습니다'));
      image.src = assetUrl('sprites/avatar/body.png');
    }),
  ]).then(([raw, image]) => (body = readBody(raw, image)));
  loading.catch(() => (loading = null));
  return loading;
}

/** 읽어 둔 틀(loadLookBody 뒤에만 부른다) */
export function lookBody(): LookBody {
  if (!body) throw new Error('틀을 아직 읽지 않았습니다');
  return body;
}

interface RawFrame {
  rect: [number, number, number, number];
  anchor: [number, number];
  head: { board: 'f' | 'b'; x: number; y: number; flip?: boolean } | 'lie' | null;
  hand: [number, number] | null;
}
interface RawBody {
  rows: number[];
  frames: Record<string, RawFrame>;
  cellsFront: unknown[];
  cellsBack: unknown[];
}

const spot = (v: unknown): [number, number] => (Array.isArray(v) ? [Number(v[0]) || 0, Number(v[1]) || 0] : [0, 0]);

function readBody(raw: RawBody, image: HTMLImageElement): LookBody {
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  const g = canvas.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(image, 0, 0);
  const frames = {} as Record<LookFrameName, LookFrame>;
  for (const name of [...LOOK_STAND, ...LOOK_POSES, ...LOOK_BATTLE]) {
    const f = raw.frames[name];
    if (!f) throw new Error(`틀에 ${name} 장이 없습니다`);
    const [x, y, w, h] = f.rect;
    const head = f.head && f.head !== 'lie' ? { board: f.head.board, x: f.head.x, y: f.head.y, flip: f.head.flip === true } : f.head;
    frames[name] = { x, y, w, h, ax: f.anchor[0], ay: f.anchor[1], head, hand: f.hand ? { x: f.hand[0], y: f.hand[1] } : null };
  }
  return {
    frames,
    rows: raw.rows,
    cellsFront: raw.cellsFront.length,
    cellsBack: raw.cellsBack.length,
    spotsFront: raw.cellsFront.map(spot),
    spotsBack: raw.cellsBack.map(spot),
    map: g.getImageData(0, 0, image.width, image.height).data,
    mapW: image.width,
  };
}

/** 캐릭터를 고른 적 없는 옛 계정은 id로 정한다. 어느 화면에서 봐도 같은 캐릭터가 나온다. */
export function memberOf(id: string) {
  let sum = 0;
  for (const char of id) sum += char.charCodeAt(0);
  return sum % TEAM_SIZE;
}

/** 꾸민 적 없는 사람의 그림 키: 기본 캐릭터 p0~p6(옛 스킨 번호, 없으면 id로) */
export function presetKey(id: string, skin: number | null | undefined) {
  const n = skin ?? memberOf(id);
  return `p${n >= 0 && n < TEAM_SIZE ? n : 0}`;
}

/** 기본 캐릭터 키(p0~p6)면 그 번호, 아니면 -1 */
export function presetIndex(key: string) {
  const m = /^p(\d)$/.exec(key);
  const n = m ? Number(m[1]) : -1;
  return n < LOOK_PRESETS.length ? n : -1;
}

function decode(text: unknown, length: number, allowZero: boolean): Uint8Array | null {
  if (typeof text !== 'string' || text.length % 4 !== 0 || !/^[A-Za-z0-9+/]*={0,2}$/.test(text)) return null;
  let bin: string;
  try {
    bin = atob(text);
  } catch {
    return null;
  }
  if (bin.length !== length) return null;
  const out = new Uint8Array(length);
  for (let i = 0; i < length; i++) {
    const n = bin.charCodeAt(i);
    if (n > PALETTE_MAX || (n === 0 && !allowZero)) return null;
    out[i] = n;
  }
  return out;
}

/** 꾸밈 자료 객체를 검사해 Look으로 바꾼다. 하나라도 어긋나면 null(통째로 버림). */
export function lookFromData(data: unknown, b: LookBody): Look | null {
  const d = data as Partial<LookPresetData> | null;
  if (!d || typeof d !== 'object' || d.v !== 1) return null;
  if (d.bottom !== 0 && d.bottom !== 1 && d.bottom !== 2) return null;
  const keys = Object.keys(d);
  if (keys.length !== 6) return null;
  const hf = decode(d.hf, HEAD_BYTES, true);
  const hb = decode(d.hb, HEAD_BYTES, true);
  const bf = decode(d.bf, b.cellsFront, false);
  const bb = decode(d.bb, b.cellsBack, false);
  if (!hf || !hb || !bf || !bb) return null;
  return { v: 1, bottom: d.bottom, hf, hb, bf, bb };
}

/** 남이 보낸 꾸밈 글자(JSON 한 줄)를 검사한다(6.0절). 키·길이·base64·번호 1~48·몸 칸 0 없음. 어긋나면 null */
export function parseLook(text: string, b: LookBody): Look | null {
  if (typeof text !== 'string' || text.length > LOOK_MAX_TEXT) return null;
  try {
    return lookFromData(JSON.parse(text), b);
  } catch {
    return null;
  }
}

/** 바이트 판 → base64 */
function encodeBoard(board: Uint8Array) {
  let bin = '';
  for (let i = 0; i < board.length; i++) bin += String.fromCharCode(board[i]);
  return btoa(bin);
}

/** 꾸밈 자료를 저장할 글자(JSON 한 줄, 6.0절 형식)로 바꾼다(3단계 꾸미기 창). */
export function encodeLook(look: Look): string {
  return JSON.stringify({ v: 1, bottom: look.bottom, hf: encodeBoard(look.hf), hb: encodeBoard(look.hb), bf: encodeBoard(look.bf), bb: encodeBoard(look.bb) });
}

/** 판을 새로 떠서 고쳐도 원본이 바뀌지 않는 사본 */
export function copyLook(look: Look): Look {
  return { v: 1, bottom: look.bottom, hf: look.hf.slice(), hb: look.hb.slice(), bf: look.bf.slice(), bb: look.bb.slice() };
}

/** 같은 꾸밈인지(꾸미기 창이 바뀐 것이 있는지 볼 때) */
export function sameLook(a: Look, b: Look) {
  const same = (x: Uint8Array, y: Uint8Array) => x.length === y.length && x.every((v, i) => v === y[i]);
  return a.bottom === b.bottom && same(a.hf, b.hf) && same(a.hb, b.hb) && same(a.bf, b.bf) && same(a.bb, b.bb);
}

const presets: (Look | null)[] = [];

/** 기본 캐릭터 i번(옛 스킨 i번을 닮음)의 꾸밈 자료 */
export function presetLook(i: number, b: LookBody): Look {
  const n = i >= 0 && i < LOOK_PRESETS.length ? i : 0;
  presets[n] ??= lookFromData(LOOK_PRESETS[n].look, b);
  const look = presets[n];
  if (!look) throw new Error(`기본 캐릭터 ${n}번 자료가 틀과 맞지 않습니다`);
  return look;
}

// ---------------------------------------------------------------------------
// 합성(6.0절 합성 규칙)
// ---------------------------------------------------------------------------

const rampOf = (n: number) => ((n - 1) / 3) | 0;

/** 램프 r의 단 s(0~2) 색, s ≥ 3이면 넷째 단(테두리) */
function shade(r: number, s: number) {
  return s >= 3 ? LOOK_OUTLINE[r] : LOOK_COLORS[r * 3 + (s < 0 ? 0 : s > 2 ? 2 : s) + 1];
}

/** 가장 많은 램프(같으면 머리 판에서 먼저 나온 것, looks.py Counter.most_common과 같음) */
function mostRamp(board: Uint8Array, skin: boolean, fallback: number) {
  const count = new Int32Array(LOOK_OUTLINE.length);
  const first = new Int32Array(LOOK_OUTLINE.length).fill(-1);
  for (let i = 0; i < board.length; i++) {
    const v = board[i];
    if (!v) continue;
    const r = rampOf(v);
    if (r < LOOK_SKIN_RAMPS !== skin) continue;
    if (first[r] < 0) first[r] = i;
    count[r]++;
  }
  let best = -1;
  for (let r = 0; r < count.length; r++) {
    if (!count[r]) continue;
    if (best < 0 || count[r] > count[best] || (count[r] === count[best] && first[r] < first[best])) best = r;
  }
  return best < 0 ? fallback : best;
}

/** 한 장의 그리기 표(머리 칸 자리와 칠한 자리). 다시 쓴다. */
const painted = new Uint8Array(64 * 64);
const headAt = new Uint8Array(64 * 64);

function put(out: Uint8ClampedArray, i: number, rgb: number) {
  out[i] = rgb >> 16;
  out[i + 1] = (rgb >> 8) & 255;
  out[i + 2] = rgb & 255;
  out[i + 3] = 255;
}

/**
 * 장 하나를 out(너비 outW)의 (ox, oy)에 칠한다. looks.py compose_frame과 같다. 다른 점(제가 정한 것):
 * 몸 칸 색은 계획서 6.0대로 (칸 색 단 + 명암)을 0~2로 자른다(견본은 3이면 테두리색, 기본 7명에는 그런 칸이 없어 결과가 같음).
 */
function composeInto(look: Look, b: LookBody, f: LookFrame, out: Uint8ClampedArray, outW: number, ox: number, oy: number, hair: number, skin: number) {
  const { map, mapW } = b;
  const y0 = b.rows[look.bottom];
  const { w, h } = f;
  painted.fill(0, 0, w * h);
  for (let y = 0; y < h; y++) {
    let m = ((y0 + f.y + y) * mapW + f.x) * 4;
    let o = ((oy + y) * outW + ox) * 4;
    for (let x = 0; x < w; x++, m += 4, o += 4) {
      if (!map[m + 3]) continue;
      const R = map[m];
      const kind = R >> 2;
      const s = (R & 3) - 1;
      const i = (map[m + 1] << 8) | map[m + 2];
      let c: number;
      if (kind === 1 || kind === 2) {
        const n = (kind === 1 ? look.bf : look.bb)[i] ?? 1;
        c = LOOK_COLORS[rampOf(n) * 3 + Math.max(0, Math.min(2, ((n - 1) % 3) + s)) + 1];
      } else if (kind === 3 || kind === 4) {
        c = LOOK_OUTLINE[rampOf((kind === 3 ? look.bf : look.bb)[i] ?? 1)];
      } else if (kind === 5) c = shade(hair, s < 2 ? 1 + s : 3);
      else if (kind === 6) c = shade(skin, s < 2 ? 1 + s : 3);
      else c = LOOK_COLORS[i] ?? 0;
      put(out, o, c);
      painted[y * w + x] = 1;
    }
  }
  const hd = f.head;
  if (!hd || hd === 'lie') return;
  const board = hd.board === 'f' ? look.hf : look.hb;
  headAt.fill(0, 0, w * h);
  for (let by = 0; by < HEAD_H; by++) {
    for (let bx = 0; bx < HEAD_W; bx++) {
      const v = board[by * HEAD_W + bx];
      if (!v) continue;
      const tx = hd.x + (hd.flip ? HEAD_W - 1 - bx : bx);
      const ty = hd.y + by;
      if (tx < 0 || tx >= w || ty < 0 || ty >= h) continue;
      headAt[ty * w + tx] = v;
      put(out, ((oy + ty) * outW + ox + tx) * 4, LOOK_COLORS[v]);
    }
  }
  // 머리 칸 둘레(4이웃) 가운데 몸이 칠해지지 않은 자리에 이웃 머리 칸 램프의 넷째 단. 견본과 같은 차례로 칠한다(나중 것이 남음).
  for (let by = 0; by < HEAD_H; by++) {
    for (let bx = 0; bx < HEAD_W; bx++) {
      const v = board[by * HEAD_W + bx];
      if (!v) continue;
      const tx = hd.x + (hd.flip ? HEAD_W - 1 - bx : bx);
      const ty = hd.y + by;
      const edge = LOOK_OUTLINE[rampOf(v)];
      for (let k = 0; k < 4; k++) {
        const nx = tx + (k === 0 ? 1 : k === 1 ? -1 : 0);
        const ny = ty + (k === 2 ? 1 : k === 3 ? -1 : 0);
        if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
        const at = ny * w + nx;
        if (headAt[at] || painted[at]) continue;
        put(out, ((oy + ny) * outW + ox + nx) * 4, edge);
      }
    }
  }
}

/** 합성한 그림 안에서 장의 자리(위 줄 서기·걷기, 아래 줄 자세) */
export function sheetSpot(name: LookStandFrame | LookPose) {
  const i = LOOK_STAND.indexOf(name as LookStandFrame);
  if (i >= 0) return { x: i * LOOK_SHEET.standStep, y: 0 };
  return { x: LOOK_POSES.indexOf(name as LookPose) * LOOK_SHEET.poseCell, y: LOOK_SHEET.h - LOOK_SHEET.poseCell };
}

/** 성능 확인용: 합성한 수와 걸린 시간 합(ms) */
export const lookStats = { composed: 0, ms: 0 };

function newCanvas(w: number, h: number) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return canvas;
}

/** 서기·걷기 12장과 자세 6장을 288×80 한 장에 합성한다. */
export function composeLook(look: Look, b: LookBody): HTMLCanvasElement {
  const t0 = performance.now();
  const { w, h } = LOOK_SHEET;
  const out = new ImageData(w, h);
  const hair = mostRamp(look.hf, false, LOOK_LIE_HAIR_DEFAULT);
  const skin = mostRamp(look.hf, true, LOOK_LIE_SKIN_DEFAULT);
  for (const name of [...LOOK_STAND, ...LOOK_POSES]) {
    const spot = sheetSpot(name);
    composeInto(look, b, b.frames[name], out.data, w, spot.x, spot.y, hair, skin);
  }
  const canvas = newCanvas(w, h);
  canvas.getContext('2d')!.putImageData(out, 0, 0);
  lookStats.composed++;
  lookStats.ms += performance.now() - t0;
  return canvas;
}

/**
 * 꾸미기 창의 판(3단계): 장 하나(서기 f-idle0·b-idle0)를 그 크기로 합성하고, 픽셀마다 어느 판 칸에서 왔는지 돌려준다.
 * cell[i]: 몸 판 칸 번호(종류 1·2 픽셀), 아니면 −1. head[i]: 머리 판을 붙인 픽셀이면 1.
 */
export function composeFrameView(look: Look, b: LookBody, name: LookStandFrame) {
  const f = b.frames[name];
  const image = new ImageData(f.w, f.h);
  composeInto(look, b, f, image.data, f.w, 0, 0, mostRamp(look.hf, false, LOOK_LIE_HAIR_DEFAULT), mostRamp(look.hf, true, LOOK_LIE_SKIN_DEFAULT));
  const head = headAt.slice(0, f.w * f.h);
  const cell = new Int16Array(f.w * f.h).fill(-1);
  const y0 = b.rows[look.bottom];
  for (let y = 0; y < f.h; y++) {
    for (let x = 0; x < f.w; x++) {
      const m = ((y0 + f.y + y) * b.mapW + f.x + x) * 4;
      if (!b.map[m + 3]) continue;
      const kind = b.map[m] >> 2;
      if (kind === 1 || kind === 2) cell[y * f.w + x] = (b.map[m + 1] << 8) | b.map[m + 2];
    }
  }
  return { image, cell, head };
}

/** 모험 전투 5장을 220×46 한 장에 합성한다(칸 k = 44 × k). */
export function composeBattle(look: Look, b: LookBody): HTMLCanvasElement {
  const { w, h, cell } = LOOK_BATTLE_SHEET;
  const out = new ImageData(w, h);
  const hair = mostRamp(look.hf, false, LOOK_LIE_HAIR_DEFAULT);
  const skin = mostRamp(look.hf, true, LOOK_LIE_SKIN_DEFAULT);
  LOOK_BATTLE.forEach((name, k) => composeInto(look, b, b.frames[name], out.data, w, k * cell, 0, hair, skin));
  const canvas = newCanvas(w, h);
  canvas.getContext('2d')!.putImageData(out, 0, 0);
  return canvas;
}

/** 전투 장(idle0·idle1·attack·hit·down)의 손 자리(무기 손잡이 칸). 틀을 못 읽었거나 손이 없으면 null */
export function battleHand(pose: string): { x: number; y: number } | null {
  return body?.frames[`bt-${pose}` as LookFrameName]?.hand ?? null;
}

/** 내 꾸밈 자료(모험 전투와 끝 창이 쓴다). GameScene이 들어올 때 정한다. */
let myLook: Look | null = null;
let myBattle: HTMLCanvasElement | null = null;

export function setMyLook(look: Look) {
  if (look === myLook) return;
  myLook = look;
  myBattle = null;
}

/** 내 전투 그림(220×46). 틀을 아직 못 읽었거나 내 꾸밈을 모르면 null */
export function myBattleSheet(): HTMLCanvasElement | null {
  if (!myLook || !body) return null;
  return (myBattle ??= composeBattle(myLook, body));
}
