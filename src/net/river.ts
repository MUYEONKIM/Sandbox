import type { Lantern } from '../game/riverSide';
import { supabase } from './supabase';

/**
 * 강변의 놀이가 주고받는 것(2026-12-30). 자전거와 연은 이동 알림과 접속 명단의 play 한 칸에, 돌과 연의 오르내림은 방송 하나('river')에 싣는다.
 * 등불은 서버 표(SQL 20270328100000_big_river.sql)에 사람마다 마지막 하나가 있고, 띄우기와 오늘 밤 것 읽기는 함수로만 한다.
 */
export const RIVER_ACTS = ['bike', 'kite-0', 'kite-1', 'kite-2'] as const;
export type RiverAct = (typeof RIVER_ACTS)[number];
export const isRiverAct = (v: unknown): v is RiverAct => RIVER_ACTS.includes(v as RiverAct);

export type RiverSent =
  /** 물가의 칸에서 돌이 n번 튄다 */
  | { act: 'skip'; x: number; y: number; n: number }
  /** 연: 지금 높이(0~1)와 올리는 중인지 */
  | { act: 'kite'; up: number; rise: boolean }
  | { act: 'lantern' };
export type RiverNote = RiverSent & { id: string };

export const MOST_SKIPS = 12;

/** 다른 사람이 보낸 값은 형식을 확인한다. */
export function parseRiverNote(value: unknown): RiverNote | null {
  const v = value as Record<string, unknown> | null;
  if (!v || typeof v.id !== 'string') return null;
  const { id, x, y, n, up } = v;
  const cell = (c: unknown): c is number => Number.isInteger(c) && (c as number) >= 0 && (c as number) < 128;
  if (v.act === 'skip') return cell(x) && cell(y) && cell(n) && n >= 1 && n <= MOST_SKIPS ? { id, act: 'skip', x, y, n } : null;
  if (v.act === 'kite') return typeof up === 'number' && up >= 0 && up <= 1 ? { id, act: 'kite', up, rise: v.rise === true } : null;
  return v.act === 'lantern' ? { id, act: 'lantern' } : null;
}

function parseLanterns(data: unknown): Lantern[] | null {
  if (!Array.isArray(data)) return null;
  return data.flatMap((raw: Record<string, unknown> | null) => {
    const at = Date.parse(String(raw?.at));
    const tint = Number(raw?.tint);
    return raw && typeof raw.id === 'string' && Number.isFinite(at) && tint >= 0 && tint < 4 && Number.isInteger(tint) ? [{ id: raw.id, tint, at, name: String(raw.name ?? '').slice(0, 12) }] : [];
  });
}

/** 오늘 밤 떠 있는 등불들. 읽지 못했으면 null */
export async function lanternsTonight(): Promise<Lantern[] | null> {
  const { data, error } = await supabase.rpc('river_lanterns_tonight');
  return error ? null : parseLanterns(data);
}

export type LaunchError = 'done' | 'closed' | 'failed';
/** 등불을 띄운다. 띄웠으면 오늘 밤 등불 모두를 돌려준다 */
export async function launchLantern(tint: number): Promise<Lantern[] | LaunchError> {
  const { data, error } = await supabase.rpc('river_lantern_launch', { tint });
  if (error) return error.message.includes('already tonight') ? 'done' : error.message.includes('not now') ? 'closed' : 'failed';
  return parseLanterns(data) ?? 'failed';
}
