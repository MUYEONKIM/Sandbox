import { maxAffinity, setAffinityScale } from '../game/affinityScale';
import { refreshGoods } from './goods';
import { supabase } from './supabase';

/**
 * NPC 친밀도(2026-12-11 NPC 생활 시스템 3단계, SQL 20261211000000_npc_affinity.sql, 결정 F-03·F-05·F-21·F-22·F-23).
 * 접속할 때 npc_affinity_view로 내 줄을 모두 받아 두고, 대화창을 열 때 그 줄로 이번 점수와 첫 만남을 바로 셈해 보인 뒤 npc_talk로 서버에 알린다.
 * 서버 규칙과 같은 셈: 처음이면 3점, 한국 날짜가 바뀐 뒤 첫 이야기면 +3(최대치까지), 같은 날 다시는 그대로.
 * 최대치(200)와 단계 경계도 npc_affinity_view가 준다(2026-12-20 사용자 "친밀도 200으로 한다.", game/affinityScale.ts).
 * 서버가 바꿀 것이 없으면(같은 날 이미 올랐음) 부르지 않는다. 서버 함수가 없거나 받지 못했으면 점수를 모른다(null, 대화창에 숫자를 띄우지 않음).
 * 대화창에는 오르기 전 점수(before)를 먼저 보이고, 서버 답이 오면 새 점수와 실제로 적용된 값(gain)을 함께 넘겨 오르내림을 보인다(2026-12-20, SQL 20261220400000_affinity_200.sql).
 * 예전 기기 대화 횟수(localStorage npc-talk)는 쓰지 않는다(지우지도 않음, npcs.ts).
 * 선물(2026-12-18, SQL 20261218000000_npc_gift.sql): 접속할 때 npc_gift_menu로 묶음을 받아 두고, 대화창 [선물하기]에서 npc_gift를 부른다.
 * AI 대화(2026-12-18, SQL 20261218100000_ai_talk.sql, net/aiTalk.ts): 선택지로 바뀐 점수를 setPoints로 내 줄에 적는다.
 */
export interface AffinityRow {
  points: number;
  /** 마지막으로 이야기한 한국 날짜 'YYYY-MM-DD' */
  day: string;
  /** 그 날 오른 점수 */
  dayGain: number;
}

export interface TalkStart {
  /** 이번 이야기 뒤 점수(모르면 null). 인사말을 고를 때 쓴다 */
  points: number | null;
  /** 이번 이야기로 오르기 전 점수(처음이면 0, 모르면 null). 창을 열 때 보인다 */
  before: number | null;
  /** 이 계정이 이 NPC와 처음 이야기함 */
  first: boolean;
  /** 오늘(한국 날짜) 이 NPC와 처음 이야기함 */
  firstToday: boolean;
}

const DAY_GAIN = 3;
/** 받지 못했을 때 다시 받기까지(ms, 제가 정한 것) */
const RELOAD_GAP_MS = 30_000;

/** 서버가 실제로 적용한 점수. 예전 서버 함수의 답처럼 없으면 undefined(오르내림을 보이지 않음) */
export const parseGain = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);

const num = (v: unknown, fallback = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);

function parseRow(d: Record<string, unknown>): AffinityRow {
  return { points: num(d.points), day: typeof d.day === 'string' ? d.day : '', dayGain: num(d.day_gain) };
}

/** 한국 날짜 'YYYY-MM-DD' */
export function kstDay(ms: number) {
  return new Date(ms + 9 * 3_600_000).toISOString().slice(0, 10);
}

/** 선물 묶음 하나(서버 content_gift_bundles의 켜진 줄, 2026-12-18 SQL 20261218000000_npc_gift.sql) */
export interface GiftBundle {
  id: string;
  kind: 'stash' | 'crop' | 'potion' | 'treat' | 'souvenir' | 'food' | 'goods';
  item: string;
  count: number;
}

/** 대화창 [선물하기]에 쓰는 것: 받는 쪽(target)과 묶음. 서버에서 선물이 꺼졌으면 받지 않는다(null). */
export interface GiftMenu {
  target: 'resident' | 'job' | 'both';
  bundles: GiftBundle[];
}

/** npc_gift가 받아들였을 때 */
export interface GiftResult {
  /** 선물 뒤 점수 */
  points: number;
  /** 이 선물로 오른 점수(최대치에 닿으면 0) */
  gain?: number;
  /** 그 NPC가 좋아하는 묶음이었나 */
  preferred: boolean;
  /** 고마움 대사 한 줄(켜진 줄이 없으면 null) */
  line: string | null;
  /** 가방에서 뺀 것과 남은 수(편지 선물과 같은 꼴) */
  taken: { kind: GiftBundle['kind']; item: string; grade?: 'normal' | 'praise' | 'blame'; left: number; leftStack?: number };
}

/** npc_gift가 거절한 까닭(서버 오류 글). 그 밖(끊김 등)은 'failed' */
export type GiftError = 'limit' | 'not enough' | 'not here' | 'off' | 'failed';

const GIFT_KINDS: readonly GiftBundle['kind'][] = ['stash', 'crop', 'potion', 'treat', 'souvenir', 'food', 'goods'];

function parseMenu(data: unknown): GiftMenu | null {
  if (!data || typeof data !== 'object') return null;
  const d = data as { target?: unknown; bundles?: unknown };
  if (d.target !== 'resident' && d.target !== 'job' && d.target !== 'both') return null;
  const bundles: GiftBundle[] = [];
  if (Array.isArray(d.bundles)) {
    for (const b of d.bundles as Record<string, unknown>[]) {
      const kind = b.kind as GiftBundle['kind'];
      if (typeof b.id === 'string' && GIFT_KINDS.includes(kind) && typeof b.item === 'string' && typeof b.count === 'number' && b.count > 0) {
        bundles.push({ id: b.id, kind, item: b.item, count: b.count });
      }
    }
  }
  return bundles.length ? { target: d.target, bundles } : null;
}

export class NpcAffinity {
  private readonly rows = new Map<string, AffinityRow>();
  private loaded = false;
  private loading: Promise<void> | null = null;
  private triedAt = -Infinity;
  /** 대화창이 보낸 npc_talk 가운데 아직 답이 없는 것(선물은 이것이 끝난 뒤 보낸다: 처음 만난 날 줄이 생기기 전에 선물하지 않게) */
  private readonly pending = new Map<string, Promise<void>>();
  /** 선물 묶음(접속할 때 한 번 받음, 받지 못했으면 null이라 [선물하기] 단추가 없다) */
  giftMenu: GiftMenu | null = null;
  private menuLoading: Promise<void> | null = null;
  private menuTriedAt = -Infinity;
  /** 서버 시각 − 기기 시각(ms). 받기 전에는 null */
  skew: number | null = null;

  /** 선물 묶음을 받는다(접속할 때 한 번, 실패하면 RELOAD_GAP_MS 뒤 대화창을 열 때 다시). 서버에서 선물을 끄면 다음 접속부터 단추가 없다. */
  loadGiftMenu(): Promise<void> {
    if (this.menuLoading) return this.menuLoading;
    this.menuTriedAt = performance.now();
    this.menuLoading = (async () => {
      const { data, error } = await supabase.rpc('npc_gift_menu');
      if (!error) this.giftMenu = parseMenu(data);
      if (this.giftMenu?.bundles.some((b) => b.kind === 'goods')) await refreshGoods();
    })().finally(() => {
      this.menuLoading = null;
    });
    return this.menuLoading;
  }

  /** 내 줄을 모두 받는다(접속할 때 한 번, 실패하면 RELOAD_GAP_MS 뒤 대화창을 열 때 다시). */
  load(): Promise<void> {
    void this.loadGiftMenu();
    if (this.loading) return this.loading;
    this.triedAt = performance.now();
    this.loading = (async () => {
      const { data, error } = await supabase.rpc('npc_affinity_view');
      if (error || !data || typeof data !== 'object') return;
      const d = data as { now?: unknown; rows?: unknown; max?: unknown; stages?: unknown };
      setAffinityScale(d.max, d.stages);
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

  /** 이야기해 본 사람이 있나(받기 전에는 false) */
  get metAnyone() {
    return this.rows.size > 0;
  }

  /** 서버 시각(ms). 받기 전에는 기기 시각 + fallback */
  now(fallback = 0) {
    return Date.now() + (this.skew ?? fallback);
  }

  /**
   * 대화창을 연다: 이번 점수·첫 만남을 바로 돌려주고, 바뀔 것이 있으면 서버에 알린다. 서버 답이 오면 saved(서버 점수, 이번에 오른 점수)를 부른다.
   * npc는 SQL이 받는 id(직업 NPC는 talkId, 주민은 resident_NN).
   */
  talk(npc: string, saved: (points: number | null, gain?: number) => void): TalkStart {
    if (!this.giftMenu && !this.menuLoading && performance.now() - this.menuTriedAt > RELOAD_GAP_MS) void this.loadGiftMenu();
    if (!this.loaded) {
      if (performance.now() - this.triedAt > RELOAD_GAP_MS) void this.load();
      return { points: null, before: null, first: false, firstToday: false };
    }
    const today = kstDay(this.now());
    const row = this.rows.get(npc);
    let start: TalkStart;
    if (!row) start = { points: DAY_GAIN, before: 0, first: true, firstToday: true };
    else {
      const used = row.day === today ? row.dayGain : 0;
      const gain = Math.max(0, Math.min(DAY_GAIN - used, maxAffinity() - row.points));
      start = { points: row.points + gain, before: row.points, first: false, firstToday: row.day !== today };
    }
    // 같은 날 이미 오른 줄은 서버가 바꿀 것이 없다.
    if (row && !start.firstToday) return start;
    const call = (async () => {
      const { data, error } = await supabase.rpc('npc_talk', { npc });
      // 실패하면(맵이 바뀜, 서버 함수 없음, 끊김) 오르기 전 점수로 되돌린다.
      if (error || !data || typeof data !== 'object') {
        saved(row ? row.points : null);
        return;
      }
      const r = parseRow(data as Record<string, unknown>);
      this.rows.set(npc, r);
      // 오른 것이 없으면(다른 기기에서 먼저 이야기함) 점수만 맞춘다
      saved(r.points, parseGain((data as Record<string, unknown>).gain) || undefined);
    })().finally(() => {
      if (this.pending.get(npc) === call) this.pending.delete(npc);
    });
    this.pending.set(npc, call);
    return start;
  }

  /** 대화창을 열 때 보낸 npc_talk의 답을 기다린다(AI 대화는 처음 만난 날 줄이 생긴 뒤 부탁한다). */
  settled(npc: string): Promise<void> {
    return this.pending.get(npc) ?? Promise.resolve();
  }

  /** 그 NPC와의 지금 점수. 말을 해 본 적이 없거나 아직 받지 못했으면 null(머리 위 하트를 셈할 때 씀, net/heartScene.ts) */
  pointsOf(npc: string): number | null {
    return this.rows.get(npc)?.points ?? null;
  }

  /** AI 대화 선택지로 바뀐 점수(서버 값)를 내 줄에 적는다. 그날 대화로 오른 점수(dayGain)는 그대로다. */
  setPoints(npc: string, points: number) {
    const row = this.rows.get(npc);
    if (row) row.points = points;
    else this.rows.set(npc, { points, day: '', dayGain: 0 });
  }

  /**
   * 선물(2026-12-18): 묶음 id만 보내고 서버가 가방에서 빼고 점수를 올린다(npc_gift). 받아들이면 내 줄의 점수를 서버 값으로 고친다.
   * 그날 대화로 오른 점수(dayGain)는 그대로다(선물 점수는 서버 player_affinity_daily에 따로 센다).
   */
  async gift(npc: string, bundle: string): Promise<GiftResult | GiftError> {
    await this.pending.get(npc);
    const { data, error } = await supabase.rpc('npc_gift', { npc, bundle });
    if (error) {
      const m = error.message;
      if (m === 'limit' || m === 'not enough' || m === 'not here') return m;
      if (m === 'off' || m === 'unknown bundle') return 'off';
      return 'failed';
    }
    if (!data || typeof data !== 'object') return 'failed';
    const d = data as Record<string, unknown>;
    const t = (d.taken ?? {}) as Record<string, unknown>;
    const kind = t.kind as GiftBundle['kind'];
    if (typeof d.points !== 'number' || !GIFT_KINDS.includes(kind) || typeof t.item !== 'string' || typeof t.left !== 'number') return 'failed';
    const row = this.rows.get(npc);
    if (row) row.points = d.points;
    else this.rows.set(npc, { points: d.points, day: '', dayGain: 0 });
    const grade = t.grade === 'normal' || t.grade === 'praise' || t.grade === 'blame' ? t.grade : undefined;
    return {
      points: d.points,
      gain: parseGain(d.gain),
      preferred: d.preferred === true,
      line: typeof d.line === 'string' && d.line ? d.line : null,
      taken: { kind, item: t.item, grade, left: t.left, leftStack: typeof t.left_stack === 'number' ? t.left_stack : undefined },
    };
  }
}
