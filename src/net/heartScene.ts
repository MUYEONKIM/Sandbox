import type { HeroGrade } from './run';
import { supabase } from './supabase';

/**
 * 하트 이벤트(2026-12-24, SQL 20261227200000_heart_scenes.sql). NPC마다 친밀도 단계에서 한 번씩 열리는 장면이다.
 * 접속할 때 heart_scenes로 NPC마다 다음에 볼 장면(필요한 점수와 때), 본 장면, 결말로 받은 장식품을 받아 둔다.
 * 머리 위 하트(markOf)는 이 목록과 친밀도 점수, 서버 시각의 때로 화면이 셈하고, 장면을 열 때는 서버가 단계·때·앞 장면·있는 맵을 다시 본다(heart_scene_ready).
 * 끝까지 보면 heart_scene_done이 적는다. 점수는 오르지 않는다. 본 장면은 도감 '추억'에서 다시 본다(다시 보기는 아무것도 바꾸지 않음).
 * 서버 함수가 없거나 받지 못했으면 아무 장면도 없는 것으로 친다(하트 없음, 평소 대화 그대로).
 */

/** 때: 낚시와 같은 구간(06~10 아침, 10~17 낮, 17~20 저녁, 그 밖은 밤). any는 아무 때 */
export type HeartSlot = 'any' | 'morning' | 'day' | 'dusk' | 'night';

/** 대본의 말 한 줄. 한글 칸 이름은 DB 대본 그대로다 */
export interface HeartLine {
  글?: string;
  이름표?: string;
  지문?: string;
  /** 대사를 기다리지 않고 이 지문부터 그림을 보일 사람 */
  세움?: string;
  표정?: string;
  누가?: string;
  말투별?: Record<string, string>;
  사람별?: Record<string, string>;
  이름앎?: string;
  지어부르기?: string;
  조건?: string;
  기억?: string;
  고르기?: HeartOption[];
  여기?: string;
  다음?: string;
  배경?: string;
  /** 둘이 함께 쓰는 필살기의 id: 두 사람이 나란히 서는 장면이고, 이 줄에서 둘이 함께 그려진 그림이 뜬다(ui/vnDuo.ts) */
  짝그림?: string;
  /** 새로 함께하게 된 사람의 id: 그 사람의 큰 그림과 이름이 뜬다(ui/joinArt.ts) */
  합류그림?: string;
}

export interface HeartOption {
  글: string;
  답?: HeartLine[];
  다음?: string;
  적기?: string;
  조건?: string;
}

export interface HeartScene {
  companion?: string;
  reveal?: string;
  call?: string;
  npc: string;
  seq: number;
  title: string;
  /** 장면의 때(배경 색) */
  slot: HeartSlot;
  backdrop: string | null;
  script: HeartLine[];
  ending: boolean;
  again: boolean;
  flags: Record<string, boolean>;
  memory: Record<string, string>;
  /** 나오는 사람의 id → 이름 */
  cast: Record<string, string>;
  /** 이 장면으로 함께하게 되는 사람 */
  join?: { id: string; name: string; level: number; grade: HeroGrade };
}

export type StoryMoment = 'begin' | 'rest' | 'boss' | 'won' | 'town' | 'between';

export interface HeartSeen {
  npc: string;
  name: string;
  seq: number;
  title: string;
  ending: boolean;
}

interface Next {
  seq: number;
  need: number;
  slot: HeartSlot;
}

const SLOTS: readonly string[] = ['any', 'morning', 'day', 'dusk', 'night'];
/** 받지 못했을 때 다시 받기까지(ms, 제가 정한 것) */
const RELOAD_GAP_MS = 30_000;

/** 서버 시각(ms)의 때 */
export function heartSlot(ms: number): Exclude<HeartSlot, 'any'> {
  const hour = new Date(ms + 9 * 3_600_000).getUTCHours();
  return hour >= 6 && hour < 10 ? 'morning' : hour >= 10 && hour < 17 ? 'day' : hour >= 17 && hour < 20 ? 'dusk' : 'night';
}

export class HeartBook {
  private readonly next = new Map<string, Next>();
  private readonly listeners: (() => void)[] = [];
  private loading: Promise<void> | null = null;
  private triedAt = -Infinity;
  loaded = false;
  /** 옛 서버의 응답에는 꺼짐을 뜻하는 false조차 없다. */
  hasStoryApi = false;
  private story = false;
  get storyEnabled() { return this.story; }
  seen: HeartSeen[] = [];
  private decor = new Set<string>();
  /** 서버 시각 − 기기 시각(ms) */
  private skew = 0;

  /** 접속할 때 한 번. 받지 못했으면 RELOAD_GAP_MS 뒤에 부를 때 다시 받는다 */
  load(force = false): Promise<void> {
    if (this.loading) return this.loading;
    if (!force && (this.loaded || performance.now() - this.triedAt < RELOAD_GAP_MS)) return Promise.resolve();
    this.triedAt = performance.now();
    this.loading = (async () => {
      const { data, error } = await supabase.rpc('heart_scenes');
      if (error || !data || typeof data !== 'object') return;
      const d = data as Record<string, unknown>;
      this.hasStoryApi = typeof d.story === 'boolean';
      this.story = d.story === true;
      if (typeof d.now === 'number') this.skew = d.now - Date.now();
      this.next.clear();
      if (Array.isArray(d.next)) {
        for (const r of d.next as Record<string, unknown>[]) {
          if (typeof r.npc !== 'string' || typeof r.seq !== 'number' || typeof r.need !== 'number' || !SLOTS.includes(r.slot as string)) continue;
          this.next.set(r.npc, { seq: r.seq, need: r.need, slot: r.slot as HeartSlot });
        }
      }
      this.seen = Array.isArray(d.seen)
        ? (d.seen as Record<string, unknown>[]).flatMap((r) =>
            typeof r.npc === 'string' && typeof r.seq === 'number' && typeof r.title === 'string'
              ? [{ npc: r.npc, name: typeof r.name === 'string' ? r.name : '', seq: r.seq, title: r.title, ending: r.ending === true }]
              : [],
          )
        : [];
      this.decor = new Set(Array.isArray(d.decor) ? (d.decor as unknown[]).filter((v): v is string => typeof v === 'string') : []);
      this.loaded = true;
      this.changed();
    })().finally(() => {
      this.loading = null;
    });
    return this.loading;
  }

  onChange(listener: () => void) {
    this.listeners.push(listener);
  }

  private changed() {
    for (const listener of this.listeners) listener();
  }

  /** 결말로 받은 장식품인가(인벤토리 장식품 탭) */
  hasDecor(id: string) {
    return this.decor.has(id);
  }

  /** 지금의 때(머리 위 하트가 바뀌는 때를 알려고 GameScene이 가끔 봄) */
  slotNow() {
    return heartSlot(Date.now() + this.skew);
  }

  /** 머리 위 하트: 볼 장면이 있고 점수가 닿았으면 'heart', 때만 아니면 'wait'(흐림), 그 밖은 null */
  markOf(npc: string, points: number | null): 'heart' | 'wait' | null {
    const next = this.next.get(npc);
    if (!next || points === null || points < next.need) return null;
    return next.slot === 'any' || next.slot === this.slotNow() ? 'heart' : 'wait';
  }

  /** 다음 장면을 받는다(서버가 단계, 때, 있는 맵을 봄). 볼 수 없거나 받지 못하면 null */
  async ready(npc: string): Promise<HeartScene | null> {
    return this.fetch(npc, null);
  }

  /** 본 장면을 다시 받는다 */
  async again(npc: string, seq: number): Promise<HeartScene | null> {
    return this.fetch(npc, seq);
  }

  /** 해당 시점에 한 번만 묻는다. 바로 이어지는 장면은 저장 응답에 함께 온다. */
  async storyAt(moment: StoryMoment, voyage: string | null, show: (s: HeartScene) => Promise<Record<string, string> | null>,
    savedPicks?: (picks: Record<string, string>) => void) {
    await this.load();
    if (!this.story) return;
    const first = await supabase.rpc('story_ready', { moment, voyage });
    let scene = first.data as (HeartScene & { id: string }) | null;
    let refresh = false;
    try {
      while (scene?.id && Array.isArray(scene.script)) {
        const picks = await show(scene);
        if (!picks) break;
        const args = { scene: scene.id, picks };
        let saved = await supabase.rpc('story_done', args);
        if (saved.error && !saved.status) saved = await supabase.rpc('story_done', args);
        if (saved.error) break;
        savedPicks?.(picks);
        refresh ||= scene.id === 'home.2' || !!scene.reveal;
        scene = saved.data;
      }
    } finally {
      if (refresh) void this.load(true);
    }
  }

  private async fetch(npc: string, seq: number | null): Promise<HeartScene | null> {
    const { data, error } = await supabase.rpc('heart_scene_ready', seq === null ? { npc } : { npc, seq });
    if (error || !data || typeof data !== 'object') {
      // 목록이 낡았을 수 있다(다른 기기에서 봄, 장면이 꺼짐)
      if (error && seq === null) void this.load(true);
      return null;
    }
    const d = data as Record<string, unknown>;
    if (typeof d.npc !== 'string' || typeof d.seq !== 'number' || !Array.isArray(d.script)) return null;
    return {
      npc: d.npc,
      call: typeof d.call === 'string' ? d.call : undefined,
      seq: d.seq,
      title: typeof d.title === 'string' ? d.title : '',
      slot: SLOTS.includes(d.slot as string) ? (d.slot as HeartSlot) : 'any',
      backdrop: typeof d.backdrop === 'string' && d.backdrop ? d.backdrop : null,
      script: d.script as HeartLine[],
      ending: d.ending === true,
      again: d.again === true,
      flags: (d.flags && typeof d.flags === 'object' ? d.flags : {}) as Record<string, boolean>,
      memory: (d.memory && typeof d.memory === 'object' ? d.memory : {}) as Record<string, string>,
      join: d.join && typeof d.join === 'object' ? (d.join as HeartScene['join']) : undefined,
      cast: (d.cast && typeof d.cast === 'object' ? d.cast : {}) as Record<string, string>,
    };
  }

  /**
   * 끝까지 봤다. 적어 둘 고른 말(picks)을 보낸다. 새로 적혔으면 결말로 받은 장식품 id(없으면 빈 글), 적지 못했거나 다시 보기면 null.
   * 끊겨서 실패하면 한 번 더 보낸다(서버는 한 번만 적음).
   */
  async done(scene: HeartScene, picks: Record<string, string>): Promise<string | null> {
    if (scene.again) return null;
    let decor: string | null = null;
    for (let attempt = 0; attempt < 2; attempt++) {
      const { data, error } = await supabase.rpc('heart_scene_done', { npc: scene.npc, seq: scene.seq, picks });
      if (!error) {
        const d = (data ?? {}) as Record<string, unknown>;
        decor = d.again === true ? null : typeof d.decor === 'string' ? d.decor : '';
        break;
      }
      // 서버가 거절한 것(not ready 등)은 다시 보내지 않는다
      if (/not |bad /.test(error.message ?? '')) break;
    }
    await this.load(true);
    return decor;
  }
}

export const heartBook = new HeartBook();
