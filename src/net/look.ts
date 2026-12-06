import { supabase } from './supabase';

/**
 * 캐릭터 꾸밈 저장과 받기(2026-12-06 캐릭터 도트 꾸미기 3단계, 계획서 plan-avatar-1205.md 6.3절, SQL 20261206000000_avatar_looks.sql).
 * 저장은 서버 save_look이 형식을 다시 검사하고 1분에 한 번만 받는다. 남의 꾸밈은 avatar_looks 표를 id로 읽는다.
 * 받은 글자는 믿지 않는다. 그리는 쪽(look.ts parseLook)이 다시 검사한다.
 */

/** 서버가 거절한 까닭: 'too fast' 저장한 지 1분 안, 'bad look' 형식이 틀림, 'failed' 그 밖(연결 등) */
export type SaveLookFail = 'too fast' | 'bad look' | 'failed';

/** 내 꾸밈을 저장하고 새 버전을 돌려준다. */
export async function saveLook(text: string): Promise<number | SaveLookFail> {
  const { data, error } = await supabase.rpc('save_look', { look: text });
  if (error) return error.message === 'too fast' || error.message === 'bad look' ? error.message : 'failed';
  const ver = Number(data);
  return Number.isSafeInteger(ver) && ver > 0 ? ver : 'failed';
}

export interface LookRow {
  id: string;
  ver: number;
  look: string;
}

const readRow = (row: Record<string, unknown>): LookRow[] => {
  const ver = Number(row.ver);
  return typeof row.id === 'string' && typeof row.look === 'string' && Number.isSafeInteger(ver) && ver > 0 ? [{ id: row.id, ver, look: row.look }] : [];
};

/** 여러 사람의 꾸밈(꾸미지 않은 사람은 줄이 없다). 실패하면 null */
export async function fetchLooks(ids: readonly string[]): Promise<LookRow[] | null> {
  if (!ids.length) return [];
  const { data, error } = await supabase.from('avatar_looks').select('id, ver, look').in('id', ids);
  if (error || !Array.isArray(data)) return null;
  return (data as Record<string, unknown>[]).flatMap(readRow);
}

/** 내 꾸밈(접속할 때 한 번). 꾸미지 않았으면 null, 실패하면 undefined */
export async function myLook(id: string): Promise<LookRow | null | undefined> {
  const { data, error } = await supabase.from('avatar_looks').select('id, ver, look').eq('id', id).maybeSingle();
  if (error) return undefined;
  return data ? (readRow(data as Record<string, unknown>)[0] ?? null) : null;
}
