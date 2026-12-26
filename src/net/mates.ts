import { supabase } from './supabase';

/**
 * 같이 다니기의 서버 쪽(2026-12-26, SQL 20270106100000_mates.sql). 누구와 다닐 수 있는지(친밀도 단계, 쉬고 있는지, 막았는지)와
 * 장소의 한마디가 하루 한 번인지는 서버가 정한다. 서버에 함수가 아직 없으면 enter가 null이고 단추가 나오지 않는다.
 */

/** 함께 다니는 사람: 이동 알림과 접속 명단에 이 꼴 그대로 싣는다. NPC는 skin과 look을 싣지 않는다. */
export interface MateNote {
  kind: 'npc' | 'player';
  /** NPC는 친밀도 id(talkId, resident_NN), 사람은 계정 id */
  id: string;
  name: string;
  skin?: number | null;
  look?: number | null;
  /** 둘째 사람(평원에서만 둘이 함께 걷는다, 2026-12-27). 첫째 뒤를 따른다 */
  with?: MateNote;
}

/** 한마디가 나오는 장소. rides가 있으면 그 탈것에 함께 탔을 때 나온다. */
export interface MatePlace {
  id: string;
  maps: readonly string[];
  rides: readonly string[];
}

export interface MateRules {
  on: boolean;
  /** 함께 다닐 수 있는 친밀도 단계 */
  stage: number;
  /** 이만큼(ms) 움직이지 않으면 쉬는 사람 */
  idle: number;
  /** 나와 다니는 것을 막았는지 */
  blocked: boolean;
  /** 함께 다닐 수 없게 꺼 둔 NPC */
  off: readonly string[];
  places: readonly MatePlace[];
  /** 내가 없는 동안 나와 다닌 사람 */
  walked: readonly string[];
}

const MAX_NAME = 20;
const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((s): s is string => typeof s === 'string') : []);

/** 다른 화면이 보낸 값은 꼴만 보고, 아는 NPC인지는 그리는 쪽이 본다. */
export function parseMate(value: unknown, deep = true): MateNote | null {
  const m = value as { kind?: unknown; id?: unknown; name?: unknown; skin?: unknown; look?: unknown } | null | undefined;
  if (!m || typeof m !== 'object' || (m.kind !== 'npc' && m.kind !== 'player')) return null;
  if (typeof m.id !== 'string' || !/^[a-z0-9_-]{1,40}$/.test(m.id) || typeof m.name !== 'string' || !m.name.trim()) return null;
  const note: MateNote = { kind: m.kind, id: m.id, name: m.name.slice(0, MAX_NAME) };
  if (m.kind === 'npc') {
    const second = deep ? parseMate((value as { with?: unknown }).with, false) : null;
    return second ? { ...note, with: second } : note;
  }
  const whole = (v: unknown) => (Number.isSafeInteger(v) && (v as number) >= 0 ? (v as number) : null);
  return { ...note, skin: whole(m.skin), look: whole(m.look) || null };
}

/** 접속했다: 지난번 것을 끝내고 규칙을 받는다. */
export async function enterMates(): Promise<MateRules | null> {
  const { data, error } = await supabase.rpc('mate_enter');
  if (error || !data || typeof data !== 'object') return null;
  const d = data as Record<string, unknown>;
  const num = (v: unknown, fallback: number) => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);
  return {
    on: d.on === true,
    stage: num(d.stage, 1),
    idle: num(d.idle, 300_000),
    blocked: d.blocked === true,
    off: strings(d.off),
    places: (Array.isArray(d.places) ? d.places : []).flatMap((p: { id?: unknown; maps?: unknown; rides?: unknown } | null) =>
      p && typeof p.id === 'string' ? [{ id: p.id, maps: strings(p.maps), rides: strings(p.rides) }] : [],
    ),
    walked: strings(d.walked),
  };
}

/** 이 사람과 지금 함께 다닐 수 있는지 */
export async function canMate(player: string) {
  const { data, error } = await supabase.rpc('mate_can', { other: player });
  return !error && data === true;
}

export async function startMate(kind: MateNote['kind'], id: string): Promise<MateNote | null> {
  const { data, error } = await supabase.rpc('mate_start', { kind, who: id });
  if (error || !data || typeof data !== 'object') return null;
  const d = data as Record<string, unknown>;
  return parseMate({ ...d, look: d.ver });
}

export const stopMate = async () => void (await supabase.rpc('mate_stop'));

/** 쉬다가 움직였다. 그동안 나와 다닌 사람의 이름을 받는다. */
export async function backFromRest() {
  const { data, error } = await supabase.rpc('mate_back');
  return error ? [] : strings(data);
}

/** 나와 다니는 것을 막거나 푼다. 바뀐 값을 준다(실패하면 null). */
export async function blockMates(blocked: boolean) {
  const { data, error } = await supabase.rpc('mate_block', { blocked });
  return error || typeof data !== 'boolean' ? null : data;
}

/** 따라오는 NPC에게 말을 걸 때의 첫마디. wish: 여기서 하고 싶은 것을 말했다. 서버에 함수가 없거나 끊겼으면 null */
export async function mateTalkLine(): Promise<{ npc: string; map: string; line: string; wish: boolean } | null> {
  const { data, error } = await supabase.rpc('mate_talk');
  const d = data as { npc?: unknown; map?: unknown; line?: unknown; wish?: unknown } | null;
  if (error || !d || typeof d.npc !== 'string' || typeof d.map !== 'string' || typeof d.line !== 'string') return null;
  return { npc: d.npc, map: d.map, line: d.line, wish: d.wish === true };
}

/** 함께 무엇을 했다(탈것·볼거리 id, 'seat', 'eat', 'fish:<맵>'). 하고 싶다던 것이면 한마디, 아니면 null */
export async function mateDidLine(act: string): Promise<{ npc: string; line: string } | null> {
  const { data, error } = await supabase.rpc('mate_did', { act });
  const d = data as { npc?: unknown; line?: unknown } | null;
  return error || !d || typeof d.npc !== 'string' || typeof d.line !== 'string' ? null : { npc: d.npc, line: d.line };
}

/** 함께 온 장소의 한마디. 오늘 이미 나왔으면 null, 읽지 못했으면 undefined */
export async function matePlaceLine(place: string): Promise<{ npc: string; line: string; gain: number; points: number | null } | null | undefined> {
  const { data, error } = await supabase.rpc('mate_place', { place });
  if (error) return undefined;
  const d = data as { npc?: unknown; line?: unknown; gain?: unknown; points?: unknown } | null;
  if (!d || typeof d.npc !== 'string' || typeof d.line !== 'string') return null;
  return { npc: d.npc, line: d.line, gain: Number(d.gain) || 0, points: typeof d.points === 'number' ? d.points : null };
}
