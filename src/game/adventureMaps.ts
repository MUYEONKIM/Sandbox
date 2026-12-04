import { AREA_BRIGHT, bake } from '../art/advBright';
import { sprite } from '../art/sprites';
import { assetUrl } from '../assetUrl';
import { MAP_SIZE } from '../config';
import type { Tile } from './world';

/**
 * 모험 맵 열세 장과 맵 위 몬스터 자료(2026-11-18 밤 맵 열세 장·몬스터 한 마리씩, 디자인 세션 공유 노트 adventure-maps13.md, adventure-monsters.md).
 * 게임은 public/sprites/adventure/의 디자인 세션 자료를 그대로 읽는다.
 * - adv-maps.json(version 3, 원본 art-source/adventure/maps/adv-maps.json, 디자인 노트 adventure-maps13.md 8절): 맵 모양, 바닥, 꾸밈, 포탈(도착 칸 at),
 *   몬스터(맵마다 monsters), 돌아오는 자리(back, zoneBack), 보스·중간 보스 칸, 되돌림 칸, 일곱 빛, 별, 지역 여덟(zones). 띠는 없다.
 *   입구 맵 포탈은 평원 1로 가는 하나, 지역 첫 맵에 앞 지역 포탈(prev_zone)(2026-11-18 사용자 "맵은 전체가 다 이어져있는 것이기 떄문에 시작맵에 포탈이 열리는 형식은 맞지않다", "판마다 다시 잡기", 앞 지역 포탈 "둔다 (추천)").
 * - infernus.png, infernus-floor.png, infernus.json: 꾸밈 조각
 * - monsters-z<지역 번호>.json, .webp(2026-12-03 지역 몬스터 그림): 지역마다 그 지역 맵이 쓰는 몬스터 그림만 묶은 한 장(11~17마리, 167~279KB, GPU 1.4~2.3MB). 일반 몬스터는 2026-12-04부터 1.25배(그림 높이 140, 월드 70, 떠 있는 높이 12).
 *   칸, 발밑 점, 역할, 지역, 자리, 내부 이름. 그림은 2배 해상도(scale 0.5). 그 지역 맵에 들어가기 전에만 읽고 지금 지역과 바로 앞 지역 것만 둔다
 *   (loadAdventureMaps(map), 렌더링 성능 먼저). 묶는 스크립트는 본 저장소 art-source/monsters-1203/pack.py(커밋 안 함): 지역 테마 새 그림(PM 검수 지역)은
 *   맵 자료 art를 'z<지역>-<key>'로 바꾸고, 아직 안 바꾼 지역은 예전 monsters.webp·monsters-new.webp(지움, 사본은 art-source)에서 그대로 잘라 온다.
 *   맵 자료를 다시 만들면 pack.py도 다시 돌린다. 서버 adventure_spots.art는 게임이 읽지 않는다(그림은 맵 자료 art만 봄).
 * - 수문장(2026-11-25 맵 v8부터, 평원 adv_1a): 맵 자료 몬스터의 gate 키가 있는 자리. 그림은 평원 그림 묶음에 있다.
 *   수문장은 맵 자료 몬스터의 gate 키('gate:adv_1a')가 있고, 이번 판에 이기면(서버 run_bosses에 그 키) 화면에서 치우고 그 칸의 높은 지역 포탈을 세운다.
 * - deco-<지역>.json, deco-<지역>.png(2026-11-20 디자인 세션 새 바닥·꾸밈, 디자인 노트 adventure-deco.md): 지역마다 아틀라스 하나(열다섯, 256px 폭, GPU 150~383KB).
 *   맵 자료 deco(아틀라스 이름), decoFloor(칸마다 tiles 번호), decoProps(서 있는 조각), decoFloors(바닥 조각). 그 맵에 들어가기 전에만 읽고,
 *   한 번에 하나만 둔다(다른 지역으로 가면 앞 것은 버림, GameScene이 Phaser 텍스처도 지움).
 * - 맵 자료 version 4(2026-11-19, 디자인 노트 adventure-maps-v4.md): 맵 스물다섯 장, 지역 열넷, 맵마다 전투 배경 battleBg, 높은 지역 포탈 jump·gate.
 * - 맵 자료 version 5(2026-11-21, 디자인 노트 adventure-maps-v5.md, B안): 지역마다 맵 넷(들머리, 왼길, 오른길, 보스 마당) 56장 + 입구, 한 변 size(64·46).
 *   포탈은 입구 맵 'zone' 말고 모두 'link' + need(null 늘, 'boss' 이번 판 지역 보스, 'gate' 이번 판 수문장, 서버 adventure_links와 같은 줄).
 *   back·zoneBack·되돌림 칸은 없고 arrivals는 읽지 않는다(포탈 at에 들어 있음). 일곱 빛 lights는 일곱 빛 들판 넷, 별 stars는 별 하늘 넷.
 * - 맵 자료 version 6(2026-11-21, 디자인 노트 adventure-maps-v6.md): 지역마다 다른 길 구조, 한 변 56~84칸. 맵 id·이어짐·몬스터 값은 v5와 같고 몬스터 칸만 바뀜.
 *   theme은 읽지 않는다(용의 둥지 4만 'lair').
 * - 맵 자료 version 7(2026-11-21, 디자인 노트 adventure-maps-v7.md, 기획 planning-monster-levels-1121.md B안): 길 맵에 넓은 터를 섞음, 한 변 56~84칸.
 *   몬스터는 들머리·왼길·오른길 10, 보스 마당 6(모두 543), 레벨·그림은 기획 B-10 표. 보스·중간 보스 줄에 key(서버 run_bosses 키)가 있다
 *   (디자인 자료에 코드 세션 도구 make-v7.cjs가 붙임, 지역 zones의 first·boss도 새 값으로). 이번 판에 이긴 보스·중간 보스·수문장은 화면에서 치운다(FieldMonster.once).
 * 서버 몬스터 표(adventure_spots)와 맵 → 지역 표(adventure_maps)는 monster-spots.json(version 2)과 이 자료로 만든다
 * (공유 노트 code-adventure-tools/monster-rows.cjs). 맵·몬스터를 바꾸면 SQL 행도 다시 만든다.
 * 모험 창에서 들어가거나 모험 맵에서 새로고침할 때 한 번 읽는다(게임 시작 때는 모험 맵에 있을 때만). 맵을 만들기 전에 읽혀 있어야 한다.
 */

export interface AdvSpot extends Tile {
  level: number;
  band?: number;
}
export interface AdvMidSpot extends AdvSpot {
  name: string;
  room: string;
}
export interface AdvBossSpot extends AdvSpot {
  /** 별 하늘 보스방 둘: 'left' / 'right' */
  side?: string;
}
export interface AdvPortalSpot extends Tile {
  /**
   * v5(2026-11-21): 입구 맵의 'zone'(평원 1로 하나) 말고는 모두 'link'다. 열리는 조건은 need: null 늘, 'boss' 이번 판에 이 맵 지역 보스를 잡음,
   * 'gate' 이번 판에 이 맵 수문장을 이김(서버 adventure_links와 같음). 예전 v4 종류(next, next_map, prev_map, prev_zone, jump, gate)는 자료에 없다.
   */
  kind: 'zone' | 'link' | 'next' | 'next_map' | 'prev_map' | 'prev_zone' | 'jump' | 'gate';
  need?: 'boss' | 'gate' | null;
  /** 입구 맵 지역 포탈의 지역 번호(1~8) */
  zone?: number;
  to: string;
  /** 타고 가면 서는 칸(상대 맵에서 돌아가는 포탈 옆, v5) */
  at: Tile;
  /** 'either': 보스 둘 가운데 하나만 잡아도 열린다(별 하늘) */
  opensBy?: 'either';
}
export interface AdvLights {
  origin: number;
  size: number;
  n: number;
  /** n줄, 줄마다 n글자(빛 번호) */
  rows: string[];
  /**
   * hud: 화면 위 짧은 글("exp x 2" 등, 디자인 세션 자료). key·bonus·hud가 없는 빛은 바닥 색만 있고 보너스와 글이 없다
   * (노랑, 2026-11-25 사용자 "7색의 땅인가 거기서 exp 3배는 없애라", 서버 20261125000000_adventure_rainbow_no_exp3.sql).
   */
  legend: { name: string; color: string; bonus?: string; key?: string; hud?: string }[];
}
/** 맵 위 몬스터 한 마리(맵 자료 monsters, 서버 몬스터 표 한 줄과 같은 칸) */
export interface AdvMonsterSpot extends Tile {
  role: MonsterRole;
  level: number;
  /** 'normal' / 중간 보스 방 이름 / 'boss' 등 */
  slot: string;
  /** 지역 몬스터 그림(monsters-z<지역>.json) 프레임 id */
  art: string;
  /** 수문장: 이번 판에 이기면 서버 run_bosses에 붙는 키('gate:adv_1a') */
  gate?: string;
  /** 보스·중간 보스: 이번 판에 이기면 서버 run_bosses에 붙는 키(보스 'adv_N', 중간 보스 'adv_N#idx', v7) */
  key?: string;
  name: string | null;
  /** 일곱 빛 들판 빛 번호(lights.legend) */
  light?: number | null;
  /** 경험치 배수(경험치 방 3) */
  exp?: number;
}
export interface AdvMapData {
  id: string;
  name: string;
  /** 지역 번호(입구 맵은 없음) */
  zone?: number;
  /** 지역 이름(입구 맵은 없음). 높은 지역 포탈 이름표 "→ 화산 폭풍"에 쓴다. */
  zoneName?: string;
  /** 이 맵 전투 배경 이름(public/sprites/adventure/adv-bg-<이름>.webp). 입구 맵은 없음 */
  battleBg?: string;
  /** 지역 안 몇째 맵 / 몇 장(v5: 들머리 1, 왼길 2, 오른길 3, 보스 마당 4) */
  part?: number;
  parts?: number;
  /** 한 변 칸 수(v5: 들머리·왼길·오른길 64, 보스 마당·입구 46). 없으면 MAP_SIZE */
  size?: number;
  /** 앞 맵 포탈로 이 맵에 돌아올 때 서는 칸 */
  back?: Tile;
  /** 지역 마지막 맵: 다음 지역의 앞 지역 포탈로 돌아올 때 서는 칸(보스방 옆). 그 포탈의 at과 같다. */
  zoneBack?: Tile;
  monsters: AdvMonsterSpot[];
  background: string;
  /** size줄 × size글자: '.' 땅, '~' 물, ' ' 빈 땅 */
  rows: string[];
  /** 칸마다 tiles.png 번호(36진수 두 글자, '--'는 바닥 없음) */
  floor: string[];
  entry: Tile;
  bosses: AdvBossSpot[];
  mids: AdvMidSpot[];
  portals: AdvPortalSpot[];
  resets: Tile[];
  walls: { x: number; y: number; id: string }[];
  trees: { sprite: string; x: number; y: number }[];
  tileProps: { tile: number; x: number; y: number }[];
  props: { id: string; x: number; y: number }[];
  floors: { id: string; x: number; y: number; clip?: boolean }[];
  lights?: AdvLights;
  stars?: { x: number; y: number; s: number; a: number }[];
  /** 새 바닥·꾸밈 아틀라스 이름(deco-<이름>.png/.json, 2026-11-20) */
  deco?: string;
  /** size줄, 칸마다 아틀라스 tiles 차례 번호(36진수 두 글자, '--'는 물·빈 땅) */
  decoFloor?: string[];
  /** 서 있는 조각(아틀라스 props[id]). (x, y)가 맨 앞 칸이고 fp × fp 칸을 막는다(fp 0은 막지 않음) */
  decoProps?: { id: string; x: number; y: number }[];
  /** 바닥에 납작한 조각(아틀라스 floors[id]). 칸 가운데에 그림 가운데를 맞춘다(물 칸 포함) */
  decoFloors?: { id: string; x: number; y: number }[];
}
/** 새 바닥·꾸밈 아틀라스 한 칸(그림 픽셀). 타일은 tiles.png와 같은 32 × 32 칸 모양 */
export interface DecoRect {
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface DecoPiece extends DecoRect {
  ax: number;
  ay: number;
  fp: number;
  role?: string;
}
export interface DecoMeta {
  area: string;
  image?: string;
  tiles: DecoRect[];
  props: Record<string, DecoPiece>;
  floors: Record<string, DecoRect>;
}
/**
 * 읽어 둔 아틀라스(이름, 자료, 그림, Phaser 텍스처 키). image는 지역 밝기(advBright.ts AREA_BRIGHT)를 구운 canvas이고, 그 지역 숫자가 없으면 원본 그림이다.
 * water는 그 지역 물 밝기를 구운 tiles.png 사본(물 칸이 있는 평원·심연·유령 늪만).
 */
export interface DecoArt {
  name: string;
  meta: DecoMeta;
  image: HTMLImageElement | HTMLCanvasElement;
  water?: HTMLCanvasElement;
  key: string;
}
export interface InfernusPiece {
  x: number;
  y: number;
  w: number;
  h: number;
  /** 칸 가운데에 맞출 그림 안 점 */
  ax: number;
  ay: number;
  /** 막는 칸(fp × fp, 앞 칸이 기준). 0이면 막지 않음 */
  fp: number;
}
export interface InfernusMeta {
  credit: string;
  props: Record<string, InfernusPiece>;
  floors: Record<string, { x: number; y: number; w: number; h: number }>;
}

export type MonsterRole = 'normal' | 'mid' | 'boss';
export interface MonsterFrame {
  x: number;
  y: number;
  w: number;
  h: number;
  /** 발밑 점(그림 아래 가운데) */
  ax: number;
  ay: number;
  role: MonsterRole;
  zone: string;
  /** 'normal' / 중간 보스 방 이름 / 'boss' / 별 하늘 'left'·'right' */
  slot: string;
  /** 임시 이름 */
  name: string;
}
export interface MonsterMeta {
  /** 몬스터 그림 파일 이름(같은 폴더) */
  image?: string;
  /** 그림 해상도 배율: 그림 1px이 월드 몇 px인지(고해상도 그림이면 0.5처럼). 없으면 1. 월드 크기 = 칸 크기 × scale */
  scale?: number;
  /** 역할마다 높이·뜬 높이·흔들림 폭(월드 px) */
  roles: Record<MonsterRole, { h: number; lift: number; bob: number }>;
  frames: Record<string, MonsterFrame>;
}

/** 맵 위에 뜬 몬스터 하나. 서버 adventure_spots의 한 줄과 같은 칸이다. */
export interface FieldMonster extends Tile {
  /** 지역 몬스터 그림 프레임 id */
  art: string;
  kind: 'normal' | 'mini' | 'boss';
  /** 몬스터 레벨(자료에 몬스터마다 있음, 기획 19장 '몬스터 한 마리씩'). 서버 몬스터 표(adventure_spots)의 레벨과 같다. */
  level: number;
  /** 중간 보스 방 이름(서버 adventure_minis.name과 같음). 아니면 '' */
  slot: string;
  /** 이 자리 전투에 붙는 구역 보너스 키(일곱 빛, 경험치 방 'exp3') */
  bonus: string | null;
  /** 수문장이면 그 키('gate:adv_1a'), 아니면 null */
  gate: string | null;
  /**
   * 판마다 한 번 이기는 몬스터의 서버 run_bosses 키(수문장 'gate:adv_1a', 보스 'adv_N', 중간 보스 'adv_N#idx'), 일반 몬스터는 null.
   * 이번 판에 이기면 화면에서 치우고 칸을 연다(2026-11-21 사용자 "중간보스, 보스 는 게임 한판 당 한번씩만 잡을수있게"). 새 판이면 다시 선다.
   */
  once: string | null;
}

interface Loaded {
  maps: Record<string, AdvMapData>;
  meta: InfernusMeta;
  pieces: HTMLImageElement;
  floorPieces: HTMLImageElement;
}

/** 몬스터 그림 한 장(프레임 자료와 그림, Phaser 텍스처 키) */
export interface MonsterSheet {
  meta: MonsterMeta;
  image: HTMLImageElement;
  key: string;
}

/** 모험 맵 등불 한 종류의 그림 자리(시트 안 x, y, w, h), 발 기준점(ax, ay), 빛무리·웅덩이 자리(칸 가운데에서, 뒤집으면 x 부호를 바꿈), 막는 칸(fp 1) */
export interface AdvLampFrame {
  x: number;
  y: number;
  w: number;
  h: number;
  ax: number;
  ay: number;
  hx: number;
  hy: number;
  px: number;
  py: number;
  fp: number;
}

/** 등불 빛 값: 색, 웅덩이 가로 반지름, 빛무리 반지름, 깜빡임 깊이, 불인지, 늘 같은 진하기(시간대를 따르지 않음) */
export interface AdvLampLook {
  color: number;
  pool: number;
  halo: number;
  flicker: number;
  fire: boolean;
  strength: number;
}

/**
 * 모험 맵 등불 자료(2026-11-24 사용자 "모험맵에도 디자인적인 요소를 위해 가로등을 통해서 맵 분위기 있게 밝히는 것도 좋다", 디자인 세션 4
 * 공유 노트 adv-lights.md, 원본 art-source/adv-lights/out/game): 지역 아틀라스 이름 → 등불 종류, 맵 → 칸 [x, y, 뒤집기]. 서버는 이 칸을 보지 않는다.
 */
interface AdvLampsData {
  image: string;
  frames: Record<string, AdvLampFrame>;
  looks: Record<string, AdvLampLook>;
  zones: Record<string, string>;
  maps: Record<string, [number, number, number][]>;
}

let loaded: Loaded | null = null;
/** 등불 자료와 그림(맵 자료와 함께 한 번 읽음, 약 21KB). 못 읽으면 등불 없이 간다. */
let lamps: { data: AdvLampsData; image: HTMLImageElement } | null = null;
let loading: Promise<Loaded> | null = null;
/** 읽어 둔 지역 몬스터 그림(지역 번호 → 그림). 넣은 차례가 쓴 차례라 맨 뒤가 가장 최근에 쓴 것이다. */
const zoneSheets = new Map<number, MonsterSheet>();
const zoneSheetLoading = new Map<number, Promise<MonsterSheet>>();
/** 새 바닥·꾸밈 아틀라스: 한 번에 하나(지금 맵 지역 것) */
let deco: DecoArt | null = null;
let decoLoading: { name: string; promise: Promise<DecoArt> } | null = null;

function imageFile(name: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`이미지를 읽지 못했습니다: ${name}`));
    img.src = assetUrl(`sprites/adventure/${name}`);
  });
}

async function json<T>(name: string): Promise<T> {
  const res = await fetch(assetUrl(`sprites/adventure/${name}`));
  if (!res.ok) throw new Error(`자료를 읽지 못했습니다: ${name}`);
  return (await res.json()) as T;
}

/**
 * 맵 자료(몬스터 포함)와 Infernus 그림을 한 번 읽는다(처음 한 번).
 * map을 주면 그 맵 지역의 몬스터 그림과 바닥·꾸밈 아틀라스도 기다린다(맵을 올리기 전에, 바닥 그림의 몬스터 그림자도 몬스터 그림을 씀).
 */
export async function loadAdventureMaps(map?: string) {
  const base = await loadBaseMaps();
  const area = map ? base.maps[map]?.deco : undefined;
  const zone = map ? sheetZone(map) : null;
  await Promise.all([zone !== null ? loadZoneSheet(zone) : null, area ? loadDeco(area) : null]);
  return base;
}

/**
 * 지역 아틀라스 하나를 읽는다. 같은 이름이면 다시 읽지 않고, 다른 이름이면 앞 것을 버린다(한 번에 하나).
 * 읽은 뒤 그 지역 밝기를 한 번 굽는다(2026-11-22, 아틀라스 약 0.4~0.9ms, 물 tiles.png 약 1.3ms). 지역을 옮길 때만 하고, 같은 지역 맵 사이에서는 다시 하지 않는다.
 */
function loadDeco(name: string): Promise<DecoArt> {
  if (deco?.name === name) return Promise.resolve(deco);
  if (decoLoading?.name === name) return decoLoading.promise;
  const promise = json<DecoMeta>(`deco-${name}.json`).then(async (meta) => {
    const file = await imageFile(meta.image ?? `deco-${name}.png`);
    const bright = AREA_BRIGHT[name];
    const image = bake(file, bright?.ground);
    const water = bright?.water ? (bake(sprite('tiles'), bright.water) as HTMLCanvasElement) : undefined;
    deco = { name, meta, image, water, key: `deco-${name}` };
    return deco;
  });
  decoLoading = { name, promise };
  promise.then(
    () => {
      if (decoLoading?.promise === promise) decoLoading = null;
    },
    () => {
      if (decoLoading?.promise === promise) decoLoading = null;
    },
  );
  return promise;
}

/** 이 맵의 아틀라스(읽었으면). 맵 자료에 deco가 없거나 아직 못 읽었으면 null */
export function decoArt(map: string): DecoArt | null {
  const name = loaded?.maps[map]?.deco;
  return name && deco?.name === name ? deco : null;
}

/** 이 맵이 쓰는 지역 몬스터 그림의 지역 번호. 몬스터가 없는 맵(입구)이나 맵 자료를 읽기 전이면 null */
function sheetZone(map: string) {
  const data = loaded?.maps[map];
  return data?.zone && data.monsters?.length ? data.zone : null;
}

/**
 * 지역 몬스터 그림 하나를 읽는다(자료와 그림을 함께 받음). 이미 있으면 쓴 차례만 맨 뒤로 옮긴다.
 * 버리는 것은 맵을 올릴 때 한다(trimMonsterSheets): 포탈 이동이 실패해 지금 맵에 남아도 지금 지역 그림은 남는다.
 */
function loadZoneSheet(zone: number): Promise<MonsterSheet> {
  const have = zoneSheets.get(zone);
  if (have) {
    zoneSheets.delete(zone);
    zoneSheets.set(zone, have);
    return Promise.resolve(have);
  }
  const pending = zoneSheetLoading.get(zone);
  if (pending) return pending;
  const name = `monsters-z${zone}`;
  const promise = Promise.all([json<MonsterMeta>(`${name}.json`), imageFile(`${name}.webp`)]).then(([meta, image]) => {
    const sheet: MonsterSheet = { meta, image, key: `adv-${name}` };
    zoneSheets.set(zone, sheet);
    return sheet;
  });
  zoneSheetLoading.set(zone, promise);
  const done = () => {
    if (zoneSheetLoading.get(zone) === promise) zoneSheetLoading.delete(zone);
  };
  promise.then(done, done);
  return promise;
}

/**
 * 맵을 올릴 때(GameScene showDecoPieces): 지역 몬스터 그림을 이 맵 지역 것과 가장 최근에 쓴 다른 지역 것 하나만 남기고 버린다(제가 정한 것).
 * 남긴 그림의 Phaser 텍스처 키를 돌려준다(나머지 'adv-monsters-' 텍스처는 지워도 됨). 모험 맵이 아니면 가장 최근 둘을 남긴다.
 */
export function trimMonsterSheets(map: string) {
  const here = sheetZone(map);
  let other = here === null ? 2 : 1;
  for (const zone of [...zoneSheets.keys()].reverse()) {
    if (zone === here) continue;
    if (other > 0) other--;
    else zoneSheets.delete(zone);
  }
  return new Set([...zoneSheets.values()].map((s) => s.key));
}

function loadBaseMaps() {
  loading ??= Promise.all([
    json<{ maps: Record<string, AdvMapData> }>('adv-maps.json'),
    json<InfernusMeta>('infernus.json'),
    imageFile('infernus.png'),
    imageFile('infernus-floor.png'),
    json<AdvLampsData>('adv-lights.json')
      .then(async (data) => ({ data, image: await imageFile(data.image) }))
      .catch(() => null),
  ]).then(([data, meta, pieces, floorPieces, lampData]) => {
    loaded = { maps: data.maps, meta, pieces, floorPieces };
    lamps = lampData;
    monsterCache.clear();
    return loaded;
  });
  loading.catch(() => (loading = null));
  return loading;
}

/** 맵 자료를 읽었는지. map을 주면 그 맵이 쓰는 몬스터 그림까지 읽었는지 */
export const adventureMapsReady = (map?: string) =>
  loaded !== null && (!map || ((sheetZone(map) === null || zoneSheets.has(sheetZone(map)!)) && (!loaded.maps[map]?.deco || decoArt(map) !== null)));

/**
 * 몬스터 그림 키로 그 몬스터의 프레임과 그림을 찾는다. 가장 최근에 쓴 지역 그림부터 본다
 * (예전 그림 id는 여러 지역 묶음에 같은 그림으로 들어 있을 수 있음). 아직 못 읽었으면 null
 */
export function monsterArt(art: string): (MonsterSheet & { frame: MonsterFrame }) | null {
  const sheets = [...zoneSheets.values()];
  for (let i = sheets.length - 1; i >= 0; i--) {
    const frame = sheets[i].meta.frames[art];
    if (frame) return { ...sheets[i], frame };
  }
  return null;
}

/** 이 맵의 등불: 지역 등불 종류(id, 그림 자리, 빛 값)와 칸 [x, y, 뒤집기 0|1]. 자료를 못 읽었거나 등불이 없는 맵이면 null */
export function advLamps(map: string) {
  const area = loaded?.maps[map]?.deco;
  const data = lamps?.data;
  if (!area || !data) return null;
  const id = data.zones[area];
  const spots = data.maps[map];
  const frame = id ? data.frames[id] : undefined;
  const look = id ? data.looks[id] : undefined;
  if (!id || !frame || !look || !spots?.length) return null;
  return { id, frame, look, spots, image: lamps!.image };
}

/** 등불 시트 프레임 전부(텍스처를 한 번 만들 때) */
export function advLampFrames() {
  return lamps ? { frames: lamps.data.frames, image: lamps.image } : null;
}

/** 맵 자료. 아직 읽지 않았으면 undefined(맵을 올리기 전에 loadAdventureMaps를 기다린다). */
export function advMap(id: string): AdvMapData | undefined {
  return loaded?.maps[id];
}

export function infernus() {
  return loaded;
}

/** 맵 한 변 칸 수(v5 맵 자료 size, 2026-11-21). 자료가 없으면 MAP_SIZE */
export function advSize(id: string) {
  return advMap(id)?.size ?? MAP_SIZE;
}

/** 입구 칸. 자료가 없으면 맵 가운데. */
export function advEntry(id: string): Tile {
  const e = advMap(id)?.entry;
  const half = Math.floor(advSize(id) / 2);
  return e ? { x: e.x, y: e.y } : { x: half, y: half };
}

/** from 맵에서 to 맵으로 가는 포탈의 도착 칸(앞 맵 포탈이면 to 맵의 돌아오는 자리). 없으면 undefined */
export function advArrival(from: string, to: string): Tile | undefined {
  const at = advMap(from)?.portals.find((p) => p.to === to)?.at;
  return at ? { x: at.x, y: at.y } : undefined;
}

const monsterCache = new Map<string, FieldMonster[]>();

/**
 * 맵 위 몬스터: 맵 자료 monsters 그대로(몬스터 한 마리씩, 그림·레벨·빛·경험치 배수가 자료에 있음). 맵마다 한 번 만든다.
 * 보너스 키: 일곱 빛은 lights.legend[light].key, 경험치 방(exp 3)은 'exp3'. 서버 몬스터 줄의 bonus와 같다.
 */
export function monstersOf(id: string): FieldMonster[] {
  const cached = monsterCache.get(id);
  if (cached) return cached;
  const data = advMap(id);
  if (!loaded || !data?.zone) return [];
  // 지역 몬스터 그림을 아직 못 읽었으면 그 몬스터는 빼고, 다음에 다시 만든다(남기지 않음).
  const missing = (data.monsters ?? []).some((m) => !monsterArt(m.art));
  const legend = data.lights?.legend ?? [];
  const out = (data.monsters ?? [])
    .filter((m) => monsterArt(m.art))
    .map((m): FieldMonster => {
      const bonus = m.light !== undefined && m.light !== null ? (legend[m.light]?.key ?? null) : m.exp === 3 ? 'exp3' : null;
      return { x: m.x, y: m.y, art: m.art, kind: m.role === 'mid' ? 'mini' : m.role, level: m.level, slot: m.role === 'mid' ? m.slot : '', bonus, gate: m.gate ?? null, once: m.gate ?? m.key ?? null };
    });
  if (!missing) monsterCache.set(id, out);
  return out;
}

/** 일곱 빛 들판: 칸의 구역 빛(legend 번호). 구역 밖이면 −1 */
export function lightAt(lights: AdvLights | undefined, x: number, y: number) {
  if (!lights) return -1;
  const cx = Math.floor((x - lights.origin) / lights.size);
  const cy = Math.floor((y - lights.origin) / lights.size);
  if (cx < 0 || cy < 0 || cx >= lights.n || cy >= lights.n) return -1;
  return Number(lights.rows[cy][cx]);
}

/**
 * 지역 전체지도 배치(2026-11-25 디자인 세션 6 minimap-v8.md, art-source/adventure-v8/minimap/layout.mjs가 만든 chapter-layout.json).
 * 칸 단위다. 맵 m의 칸 (x, y)는 (ox + (x − y), oy + (x + y) / 2)에 놓고 box는 그 맵 마름모의 [왼, 위, 오른, 아래]. wide는 PC, tall은 휴대폰.
 */
export interface ChapterPlace {
  ox: number;
  oy: number;
  box: [number, number, number, number];
  /**
   * 맵 이름 자리(v9 배치표, box와 같은 틀, 그 맵의 ox·oy를 더해 그림 좌표로). 'above'면 글 아래끝을 그 점에서 5px 위,
   * 'below'면 글 위끝을 그 점에서 5px 아래. 가로는 가운데. 없으면 상자 위 가운데.
   */
  label?: { x: number; y: number; side: 'above' | 'below' };
}
export interface ChapterLayout {
  maps: Record<string, ChapterPlace>;
  size: [number, number];
}
type ChapterZones = Record<string, { wide: ChapterLayout; tall: ChapterLayout }>;
let chapterLayout: Promise<ChapterZones> | null = null;

/** 배치표를 처음 쓸 때 한 번 읽는다(약 17KB). 키는 지역 번호('1'~'14'). 못 읽으면 다음에 다시 읽는다. */
export function loadChapterLayout() {
  chapterLayout ??= json<{ zones: ChapterZones }>('chapter-layout.json').then((data) => data.zones);
  chapterLayout.catch(() => (chapterLayout = null));
  return chapterLayout;
}
