import { supabase } from './supabase';

/**
 * NPC 친밀도(2026-12-11 NPC 생활 시스템 3단계, SQL 20261211000000_npc_affinity.sql, 결정 F-03·F-05·F-21·F-22·F-23).
 * 접속할 때 npc_affinity_view로 내 줄을 모두 받아 두고, 대화창을 열 때 그 줄로 이번 점수와 첫 만남을 바로 셈해 보인 뒤 npc_talk로 서버에 알린다.
 * 서버 규칙과 같은 셈: 처음이면 3점, 한국 날짜가 바뀐 뒤 첫 이야기면 +3(100까지), 같은 날 다시는 그대로.
 * 서버가 바꿀 것이 없으면(같은 날 이미 올랐음) 부르지 않는다. 서버 함수가 없거나 받지 못했으면 점수를 모른다(null, 대화창에 숫자를 띄우지 않음).
 * 예전 기기 대화 횟수(localStorage npc-talk)는 쓰지 않는다(지우지도 않음, npcs.ts).
 */
export interface AffinityRow {
  points: number;
  /** 마지막으로 이야기한 한국 날짜 'YYYY-MM-DD' */
  day: string;
  /** 그 날 오른 점수 */
  dayGain: number;
}

export interface TalkStart {
  /** 이번 이야기 뒤 점수(모르면 null) */
  points: number | null;
  /** 이 계정이 이 NPC와 처음 이야기함 */
  first: boolean;
  /** 오늘(한국 날짜) 이 NPC와 처음 이야기함 */
  firstToday: boolean;
}

const DAY_GAIN = 3;
const MAX_POINTS = 100;

/**
 * 대화창 이름 옆 하트(2026-12-12 사용자 "친밀도 xx 숫자를 이름 밑에가 아닌 이름 옆에 '하트' 아이콘단계로 빈하트, 꽉찬하트").
 * 단계는 PM이 정한 것: 하트 5개, 20점마다 하나씩 꽉 참(할인 단계 20·40·60·80과 맞춤). 나중에 DB 표로 옮길 수 있게 여기 한 곳에 둔다.
 */
export const AFFINITY_HEARTS = { count: 5, step: 20 } as const;

/** 꽉 찬 하트 수: floor(점수 / 20), 0~5 */
export function fullHearts(points: number) {
  return Math.max(0, Math.min(AFFINITY_HEARTS.count, Math.floor(points / AFFINITY_HEARTS.step)));
}
/** 받지 못했을 때 다시 받기까지(ms, 제가 정한 것) */
const RELOAD_GAP_MS = 30_000;

const num = (v: unknown, fallback = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);

function parseRow(d: Record<string, unknown>): AffinityRow {
  return { points: num(d.points), day: typeof d.day === 'string' ? d.day : '', dayGain: num(d.day_gain) };
}

/** 한국 날짜 'YYYY-MM-DD' */
export function kstDay(ms: number) {
  return new Date(ms + 9 * 3_600_000).toISOString().slice(0, 10);
}

export class NpcAffinity {
  private readonly rows = new Map<string, AffinityRow>();
  private loaded = false;
  private loading: Promise<void> | null = null;
  private triedAt = -Infinity;
  /** 서버 시각 − 기기 시각(ms). 받기 전에는 null */
  skew: number | null = null;

  /** 내 줄을 모두 받는다(접속할 때 한 번, 실패하면 RELOAD_GAP_MS 뒤 대화창을 열 때 다시). */
  load(): Promise<void> {
    if (this.loading) return this.loading;
    this.triedAt = performance.now();
    this.loading = (async () => {
      const { data, error } = await supabase.rpc('npc_affinity_view');
      if (error || !data || typeof data !== 'object') return;
      const d = data as { now?: unknown; rows?: unknown };
      if (typeof d.now === 'number') this.skew = d.now - Date.now();
      this.rows.clear();
      if (Array.isArray(d.rows)) {
        for (const r of d.rows as Record<string, unknown>[]) if (typeof r.npc === 'string') this.rows.set(r.npc, parseRow(r));
      }
      this.loaded = true;
    })().finally(() => {
      this.loading = null;
    });
    return this.loading;
  }

  /** 서버 시각(ms). 받기 전에는 기기 시각 + fallback */
  now(fallback = 0) {
    return Date.now() + (this.skew ?? fallback);
  }

  /**
   * 대화창을 연다: 이번 점수·첫 만남을 바로 돌려주고, 바뀔 것이 있으면 서버에 알린다. 서버 답이 오면 saved(서버 점수)를 부른다.
   * npc는 SQL이 받는 id(직업 NPC는 talkId, 주민은 resident_NN).
   */
  talk(npc: string, saved: (points: number | null) => void): TalkStart {
    if (!this.loaded) {
      if (performance.now() - this.triedAt > RELOAD_GAP_MS) void this.load();
      return { points: null, first: false, firstToday: false };
    }
    const today = kstDay(this.now());
    const row = this.rows.get(npc);
    let start: TalkStart;
    if (!row) start = { points: DAY_GAIN, first: true, firstToday: true };
    else {
      const used = row.day === today ? row.dayGain : 0;
      const gain = Math.max(0, Math.min(DAY_GAIN - used, MAX_POINTS - row.points));
      start = { points: row.points + gain, first: false, firstToday: row.day !== today };
    }
    // 같은 날 이미 오른 줄은 서버가 바꿀 것이 없다.
    if (row && !start.firstToday) return start;
    void (async () => {
      const { data, error } = await supabase.rpc('npc_talk', { npc });
      // 실패하면(맵이 바뀜, 서버 함수 없음, 끊김) 오르기 전 점수로 되돌린다.
      if (error || !data || typeof data !== 'object') {
        saved(row ? row.points : null);
        return;
      }
      const r = parseRow(data as Record<string, unknown>);
      this.rows.set(npc, r);
      saved(r.points);
    })();
    return start;
  }
}
