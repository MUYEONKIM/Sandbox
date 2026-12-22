import { hillMap, isHillMap } from '../game/hillMaps';
import { supabase } from './supabase';

/**
 * 언덕 맵에 다녀온 기록(2026-12-22, 사용자 "기억과 게임 소식", SQL 20261222700000_ai_talk_memory.sql).
 * NPC AI 대화에서 "~에 다녀오셨다면서요"처럼 말할 때만 쓴다. 맵마다 처음 들어간 날 한 줄이고, 화면에는 보이지 않는다.
 * 새 언덕 맵은 HILL_MAPS에 넣으면 저절로 적힌다(서버는 map_closed_rows에 있는 맵만 받음).
 */
const noted = new Set<string>();

/** 서버에 내 맵이 저장된 뒤에 부른다. 접속해 있는 동안 맵마다 한 번만 보내고, 실패해도 게임에는 영향이 없다. */
export async function noteMapVisit(mapId: string) {
  if (!isHillMap(mapId) || noted.has(mapId)) return;
  noted.add(mapId);
  const { error } = await supabase.rpc('note_map_visit', { map_name: hillMap(mapId).info.name });
  // 다음에 들어갈 때 다시 보낸다
  if (error) noted.delete(mapId);
}
