import { supabase } from './supabase';

/**
 * 시작마을 지운 장식(2026-12-13, SQL 20261213100000_town_decor_removed.sql). 로그인한 사람은 모두 읽고, 자기 이름으로 넣기만 한다.
 * 한 줄이 지운 장식 하나(장식 왼쪽 위 칸 x, y)다. 되살리기는 운영 SQL로 줄을 지운다.
 */

/** 표 한 줄 → "x,y"(맞지 않으면 null) */
export function decorRowKey(row: unknown): string | null {
  if (!row || typeof row !== 'object') return null;
  const { map, x, y } = row as Record<string, unknown>;
  if (map !== undefined && map !== 'plains') return null;
  if (!Number.isInteger(x) || !Number.isInteger(y) || (x as number) < 0 || (y as number) < 0 || (x as number) > 63 || (y as number) > 63) return null;
  return `${x},${y}`;
}

/** 시작마을에서 지운 장식 모두("x,y"). 장식은 450개 남짓이라 한 번에 읽는다(Supabase 1,000줄 상한 안). 실패하면 null */
export async function readTownDecor(): Promise<string[] | null> {
  const { data, error } = await supabase.from('town_decor_removed').select('x, y').eq('map', 'plains').limit(1000);
  if (error || !Array.isArray(data)) return null;
  return data.flatMap((row) => decorRowKey(row) ?? []);
}

/** 장식 하나를 지운다. 이미 누가 지운 자리(기본 키 겹침)도 지워진 것이라 true, 그 밖의 실패는 false */
export async function removeTownDecor(x: number, y: number): Promise<boolean> {
  const { error } = await supabase.from('town_decor_removed').insert({ map: 'plains', x, y });
  return !error || error.code === '23505';
}

/** 시작마을에서 지운 바닥 모두("x,y"). 2,157칸까지라 1,000줄씩 나눠 읽는다(Supabase 한 번 상한). 실패하면 null */
export async function readTownFloor(): Promise<string[] | null> {
  const out: string[] = [];
  for (let from = 0; from < 5000; from += 1000) {
    const { data, error } = await supabase.from('town_floor_removed').select('x, y').eq('map', 'plains').order('y').order('x').range(from, from + 999);
    if (error || !Array.isArray(data)) return null;
    for (const row of data) {
      const key = decorRowKey(row);
      if (key) out.push(key);
    }
    if (data.length < 1000) break;
  }
  return out;
}

/** 바닥 한 칸을 지운다(2026-12-13 PM 덧붙임, 표 town_floor_removed, 줄 모양은 장식과 같음). 이미 누가 지운 칸도 true, 그 밖의 실패는 false */
export async function removeTownFloor(x: number, y: number): Promise<boolean> {
  const { error } = await supabase.from('town_floor_removed').insert({ map: 'plains', x, y });
  return !error || error.code === '23505';
}
