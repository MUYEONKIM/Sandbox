import { quests } from './quests';
import { supabase } from './supabase';

/**
 * 광산(2026-12-25, SQL 20270102100000_mine.sql): 층은 서버가 짜고 화면은 받은 대로 그린다.
 * 치기는 서버가 준 번호로만 보내고, 광석 개수와 값, 내려가도 되는지, 쓰러졌는지는 서버가 정한다.
 */
export type MineOre = string;

/** 칠 수 있는 것: 무른 바위, 단단한 바위, 광맥 */
export interface MineNode {
  n: number;
  k: 'soft' | 'hard' | 'vein';
  x: number;
  y: number;
  hp: number;
  max: number;
  ore: MineOre | null;
}

export interface MineMob {
  n: number;
  kind: string;
  x: number;
  y: number;
  dead: boolean;
  name: string;
  art: 'orc' | 'soldier' | 'demon' | 'blood';
  tint: number;
  hp: number;
  damage: number;
  speed: number;
  attackMs: number;
  reach: number;
  sight: number;
}

export interface MineLayout {
  w: number;
  h: number;
  /** 줄마다 '#' 벽과 '.' 바닥 */
  rows: string[];
  rest: boolean;
  /** brown 갈색 굴, red 붉은 굴, blue 푸른 굴 */
  tone: string;
  /** '' 보통, rich 광맥 두 배, dark 등 없음, rocky 바위 빽빽 */
  variant: string;
  start: [number, number];
  /** 내려가는 칸. 맨 아래층이면 null */
  shaft: [number, number] | null;
  fire: [number, number] | null;
  lift: [number, number] | null;
}

export interface MineMeal {
  id: string;
  name: string;
  stat: 'hp' | 'atk' | 'def' | 'agi' | 'luc' | 'all';
  pct: number;
}

/** 지금 판(한 층) */
export interface MineRun {
  floor: number;
  top: number;
  layout: MineLayout;
  nodes: MineNode[];
  mobs: MineMob[];
  /** 아직 내 것이 아닌 가방 */
  bag: Record<MineOre, number>;
  /** 내려갈 수 있을 때까지 남은 시간(ms) */
  wait: number;
  fireUsed: boolean;
  shield: number;
  meal: MineMeal | null;
  pick: { level: number; name: string; power: number };
  /** 서버가 치기를 받는 가장 짧은 간격(ms) */
  gap: number;
}

export interface MineOreRow {
  id: MineOre;
  name: string;
  price: number;
  count: number;
}

export interface MineCraft {
  id: string;
  kind: 'pick' | 'rod' | 'gear';
  level: number | null;
  gear: string | null;
  name: string;
  ore: MineOre;
  count: number;
  gold: number;
  have: boolean;
}

export interface MineState {
  run: MineRun | null;
  pick: number;
  /** 닿은 가장 깊은 쉬는 곳(승강기). 0이면 없음 */
  lifts: number;
  deepest: number;
  top: number;
  rests: number[];
  ores: MineOreRow[];
  picks: { level: number; name: string; power: number }[];
  crafts: MineCraft[];
}

export interface MineHit {
  node: number;
  hp: number;
  dealt: number;
  got: Record<MineOre, number>;
  bag: Record<MineOre, number>;
}

type Row = Record<string, unknown>;
const int = (v: unknown) => Math.trunc(Number(v)) || 0;
const pair = (v: unknown): [number, number] | null => (Array.isArray(v) && v.length === 2 ? [int(v[0]), int(v[1])] : null);
const counts = (v: unknown) => {
  const out: Record<string, number> = {};
  if (v && typeof v === 'object') for (const [k, n] of Object.entries(v as Row)) if (int(n) > 0) out[k] = int(n);
  return out;
};

function parseRun(data: unknown): MineRun | null {
  if (!data || typeof data !== 'object') return null;
  const d = data as Row;
  const l = d.layout as Row | undefined;
  const start = pair(l?.start);
  if (!l || !Array.isArray(l.rows) || !start) return null;
  const pick = (d.pick ?? {}) as Row;
  const meal = d.meal as Row | null;
  return {
    floor: int(d.floor),
    top: int(d.top),
    layout: {
      w: int(l.w),
      h: int(l.h),
      rows: (l.rows as unknown[]).map(String),
      rest: l.rest === true,
      tone: String(l.tone ?? 'brown'),
      variant: String(l.variant ?? ''),
      start,
      shaft: pair(l.shaft),
      fire: pair(l.fire),
      lift: pair(l.lift),
    },
    nodes: (Array.isArray(d.nodes) ? (d.nodes as Row[]) : []).map((n) => ({
      n: int(n.n),
      k: n.k === 'vein' ? 'vein' : n.k === 'hard' ? 'hard' : 'soft',
      x: int(n.x),
      y: int(n.y),
      hp: int(n.hp),
      max: Math.max(1, int(n.max)),
      ore: typeof n.ore === 'string' ? n.ore : null,
    })),
    mobs: (Array.isArray(d.mobs) ? (d.mobs as Row[]) : []).map((m) => ({
      n: int(m.n),
      kind: String(m.kind),
      x: int(m.x),
      y: int(m.y),
      dead: m.dead === true,
      name: String(m.name ?? ''),
      art: m.art === 'soldier' || m.art === 'demon' || m.art === 'blood' ? m.art : 'orc',
      tint: int(m.tint),
      hp: Math.max(1, int(m.hp)),
      damage: int(m.damage),
      speed: Number(m.speed) || 1.5,
      attackMs: Math.max(200, int(m.attack_ms)),
      reach: Number(m.reach) || 1,
      sight: Number(m.sight) || 6,
    })),
    bag: counts(d.bag),
    wait: Math.max(0, int(d.wait)),
    fireUsed: d.fire_used === true,
    shield: int(d.shield),
    meal: meal && typeof meal === 'object' ? { id: String(meal.id), name: String(meal.name ?? ''), stat: String(meal.stat) as MineMeal['stat'], pct: Number(meal.pct) || 0 } : null,
    pick: { level: Math.max(1, int(pick.level)), name: String(pick.name ?? ''), power: Math.max(1, int(pick.power)) },
    gap: Math.max(100, int(d.gap) || 400),
  };
}

function parseState(data: unknown): MineState | null {
  if (!data || typeof data !== 'object') return null;
  const d = data as Row;
  const list = (v: unknown) => (Array.isArray(v) ? (v as Row[]) : []);
  return {
    run: parseRun(d.run),
    pick: Math.max(1, int(d.pick)),
    lifts: int(d.lifts),
    deepest: int(d.deepest),
    top: int(d.top) || 15,
    rests: list(d.rests).map(int),
    ores: list(d.ores).map((o) => ({ id: String(o.id), name: String(o.name), price: int(o.price), count: int(o.count) })),
    picks: list(d.picks).map((p) => ({ level: int(p.level), name: String(p.name), power: int(p.power) })),
    crafts: list(d.crafts).map((c) => ({
      id: String(c.id),
      kind: c.kind === 'rod' ? 'rod' : c.kind === 'gear' ? 'gear' : 'pick',
      level: c.level == null ? null : int(c.level),
      gear: typeof c.gear === 'string' ? c.gear : null,
      name: String(c.name),
      ore: String(c.ore),
      count: int(c.count),
      gold: int(c.gold),
      have: c.have === true,
    })),
  };
}

/** 서버가 거절한 까닭(예: 'too fast', 'blocked'). 연결 문제면 'failed' */
export type MineFail = { ok: false; reason: string };
const fail = (error: { message?: string } | null): MineFail => ({ ok: false, reason: error?.message || 'failed' });

export async function mineState(): Promise<MineState | null> {
  const { data, error } = await supabase.rpc('mine_state');
  return error ? null : parseState(data);
}

export async function mineEnter(floor: number): Promise<{ ok: true; run: MineRun } | MineFail> {
  const { data, error } = await supabase.rpc('mine_enter', { at_floor: floor });
  if (!error) quests.changed('work');
  const run = error ? null : parseRun(data);
  return run ? { ok: true, run } : fail(error);
}

export async function mineHit(node: number, timed: boolean): Promise<{ ok: true; hit: MineHit } | MineFail> {
  const { data, error } = await supabase.rpc('mine_hit', { node, timed });
  if (error || !data || typeof data !== 'object') return fail(error);
  const d = data as Row;
  return { ok: true, hit: { node: int(d.node), hp: int(d.hp), dealt: int(d.dealt), got: counts(d.got), bag: counts(d.bag) } };
}

export async function mineDescend(): Promise<{ ok: true; run: MineRun } | MineFail> {
  const { data, error } = await supabase.rpc('mine_descend');
  const run = error ? null : parseRun(data);
  return run ? { ok: true, run } : fail(error);
}

export async function mineLeave(): Promise<MineState | null> {
  const { data, error } = await supabase.rpc('mine_leave');
  return error ? null : parseState(data);
}

export async function mineFire(): Promise<{ hp: number; max: number } | null> {
  const { data, error } = await supabase.rpc('mine_fire');
  if (error || !data || typeof data !== 'object') return null;
  return { hp: int((data as Row).hp), max: int((data as Row).max) };
}

/** 몬스터에게 맞았다. 판이 없거나 그 몬스터가 없으면 null */
export async function mineMobHit(mob: number): Promise<{ hp: number; shield: number; down: boolean } | null> {
  const { data, error } = await supabase.rpc('mine_mob_hit', { mob });
  if (error || !data || typeof data !== 'object') return null;
  const d = data as Row;
  return { hp: int(d.hp), shield: int(d.shield), down: d.down === true };
}

export async function mineMobKill(mob: number): Promise<{ level: string; exp: unknown; gained: number } | null> {
  const { data, error } = await supabase.rpc('mine_mob_kill', { mob });
  if (error || !data || typeof data !== 'object') return null;
  const d = data as Row;
  return { level: String(d.level), exp: d.exp, gained: int(d.gained_exp) };
}

export async function sellOre(ore: MineOre, amount: number): Promise<{ gold: string; earned: string; state: MineState } | MineFail> {
  const { data, error } = await supabase.rpc('sell_ore', { ore, amount });
  const state = error || !data ? null : parseState((data as Row).state);
  return state ? { gold: String((data as Row).gold), earned: String((data as Row).earned), state } : fail(error);
}

export async function mineCraft(what: string): Promise<{ gold: string; state: MineState } | MineFail> {
  const { data, error } = await supabase.rpc('mine_craft', { what });
  const state = error || !data ? null : parseState((data as Row).state);
  return state ? { gold: String((data as Row).gold), state } : fail(error);
}
