import { ORNAMENTS_SHOWN, type Ornament } from '../game/xmas';
import { supabase } from './supabase';

/** 시작마을 큰 트리 장식(2026-12-04, SQL 20261204100000_tree_ornaments.sql). 누구나 읽고, 쓰기는 함수만(내가 단 것만 옮기고 뗌). */

export function readOrnament(row: unknown): Ornament | null {
  if (!row || typeof row !== 'object') return null;
  const r = row as Record<string, unknown>;
  const id = Number(r.id);
  const x = Number(r.x);
  const y = Number(r.y);
  const createdAt = typeof r.created_at === 'string' ? Date.parse(r.created_at) : NaN;
  if (!Number.isSafeInteger(id) || typeof r.owner !== 'string' || typeof r.kind !== 'string' || !Number.isFinite(x) || !Number.isFinite(y)) return null;
  return { id, owner: r.owner, kind: r.kind, x, y, createdAt: Number.isFinite(createdAt) ? createdAt : Date.now() };
}

/** 최근 장식(트리에 그리는 만큼) */
export async function loadOrnaments(): Promise<Ornament[] | null> {
  const { data, error } = await supabase
    .from('tree_ornaments')
    .select('id, owner, kind, x, y, created_at')
    .order('created_at', { ascending: false })
    .limit(ORNAMENTS_SHOWN);
  if (error || !Array.isArray(data)) return null;
  return data.flatMap((row) => readOrnament(row) ?? []);
}

export async function addOrnament(kind: string, x: number, y: number): Promise<Ornament | 'too fast' | null> {
  const { data, error } = await supabase.rpc('add_ornament', { kind, x: Math.round(x), y: Math.round(y) });
  if (error) return error.message === 'too fast' ? 'too fast' : null;
  return readOrnament(data);
}

export async function moveOrnament(id: number, x: number, y: number): Promise<boolean> {
  const { data, error } = await supabase.rpc('move_ornament', { ornament: id, x: Math.round(x), y: Math.round(y) });
  return !error && data === true;
}

export async function removeOrnament(id: number): Promise<boolean> {
  const { data, error } = await supabase.rpc('remove_ornament', { ornament: id });
  return !error && data === true;
}
