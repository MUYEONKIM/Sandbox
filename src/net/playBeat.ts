import { supabase } from './supabase';

/**
 * 박자 놀이의 내 최고 점수(2026-12-25, SQL 20261230600000_play_beat.sql). 곡마다 하나이고 남의 점수는 받지 않는다.
 * 서버에 표가 아직 없거나 끊겼으면 null을 돌려주고, 놀이는 최고 점수 없이 그대로 돈다.
 */
export async function beatBests(): Promise<Record<string, number> | null> {
  try {
    const { data, error } = await supabase.rpc('play_beat_bests');
    if (error || !data || typeof data !== 'object') return null;
    const out: Record<string, number> = {};
    for (const [song, score] of Object.entries(data as Record<string, unknown>)) if (typeof score === 'number') out[song] = score;
    return out;
  } catch {
    return null;
  }
}

/** 점수를 낸다. 서버에 남은 내 최고 점수를 돌려준다(받지 않았으면 null). */
export async function beatScore(song: string, points: number): Promise<number | null> {
  try {
    const { data, error } = await supabase.rpc('play_beat_score', { which: song, points });
    const best = (data as { best?: unknown } | null)?.best;
    return error || typeof best !== 'number' ? null : best;
  } catch {
    return null;
  }
}
