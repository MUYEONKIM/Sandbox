import { supabase } from './supabase';

/**
 * 접속하면 가끔 아는 사람이 먼저 말을 건다(2026-12-29 사용자 "가끔식 접속하면 npc가 먼저 말 건 화면이 나오도록한다.", SQL 20270225100000_npc_hello.sql).
 * 누가 무슨 말을 할지, 지금이 그럴 차례인지는 서버가 정한다. 차례가 아니거나 함수가 없거나 끊겼으면 null이다.
 */
export interface NpcHello {
  npc: string;
  name: string;
  lines: string[];
  /** 내 방이나 농장에 들른 사람(그 사람이 늘 있는 맵이 아님) */
  visit: boolean;
}

export async function npcHello(): Promise<NpcHello | null> {
  const { data, error } = await supabase.rpc('npc_hello');
  const d = data as { npc?: unknown; name?: unknown; lines?: unknown; visit?: unknown } | null;
  if (error || !d || typeof d.npc !== 'string' || typeof d.name !== 'string' || !Array.isArray(d.lines)) return null;
  const lines = d.lines.filter((line): line is string => typeof line === 'string');
  return lines.length ? { npc: d.npc, name: d.name, lines, visit: d.visit === true } : null;
}
