import { supabase } from '../net/supabase';
import type { QuestScene } from '../net/quests';
import type { RunView } from '../net/run';

type Facts = Record<string, string | number | boolean>;
type Kind = 'run_win' | 'run_back' | 'crop_sold' | 'loot_sold' | 'harvest' | 'fish' | 'mine' | 'work'
  | 'cook' | 'forge' | 'bet' | 'trade' | 'level' | 'adventure' | 'grown' | 'fruit' | 'graft';
export type Moment = { moment: Kind; facts: Facts; since?: number };
export type MomentScene = Omit<QuestScene, 'quest'> & { quest?: string };
type Host = {
  available(): boolean;
  free(): boolean;
  play(scene: MomentScene, valid: () => boolean): Promise<void>;
};

export function homecoming(run?: RunView | null, region?: string): Moment | undefined {
  const since = performance.now();
  if (region) return { since, moment: 'adventure', facts: { region } };
  if (!run || run.status === 'on') return;
  if (run.status === 'won') return { since, moment: 'run_win', facts: { region: run.land } };
  const floor = run.road.find(n => n.id === run.at)?.floor ?? run.path.length;
  return { since, moment: 'run_back', facts: { region: run.land, floor: Math.max(1, floor), wins: run.end?.wins ?? 0 } };
}

class Pile {
  counts = new Map<string, number>();
  add(item: string, count: number) {
    this.counts.set(item, (this.counts.get(item) ?? 0) + count);
  }
  take() {
    let best: { item: string; count: number } | undefined;
    for (const [item, count] of this.counts) if (count > (best?.count ?? 0)) best = { item, count };
    this.counts.clear();
    return best;
  }
}

/** 일이 끝난 뒤 말을 걸기까지(ms, 제가 정한 것, 2026-12-30 빠른 대화): 창을 닫고 숨 돌릴 만큼만 */
const CALM_MS = 250;
/** 이어서 또 할 수 있는 일(거두기, 낚시)은 조금 더 본다 */
const CALM_WORK_MS = 900;
/** 장면을 받는 사이 걷기 시작했으면 멈추기를 기다리는 시간. 서버가 그날 몫을 이미 쓴 장면이라 바로 버리지 않는다 */
const HOLD_MS = 4000;

/** 일하는 동안만 모은다. 대기 중에는 한 차례만 남기고 맵이 바뀌거나 다른 창이 열리면 버린다. */
class Moments {
  host?: Host;
  private serial = 0;
  private timer = 0;
  private pending?: { kind: Kind; take: () => Facts | undefined };
  private goods = new Pile();
  private crops = new Pile();
  private loot = new Pile();
  private day = 0;
  private fishing?: { item: string; count: number; first: boolean };
  private balance = 0;

  reset() {
    ++this.serial;
    clearTimeout(this.timer);
    this.pending = undefined;
    this.goods.counts.clear();
    this.crops.counts.clear();
    this.loot.counts.clear();
    this.fishing = undefined;
    this.balance = 0;
  }

  work(item: string, count: number) {
    const today = Math.floor((Date.now() + 32400000) / 86400000);
    if (this.day !== today) this.loot.counts.clear();
    this.day = today;
    this.loot.add(item, count);
  }

  leaveWork(): Moment | undefined {
    const facts = this.loot.take();
    if (facts && this.day === Math.floor((Date.now() + 32400000) / 86400000)) return { moment: 'work', facts };
  }

  sold(moment: 'crop_sold' | 'loot_sold', rows: { item: string; count: number }[], shop: { isOpen: boolean }) {
    for (const row of rows) this.goods.add(row.item, row.count);
    this.after(moment, () => this.goods.take(), () => shop.isOpen);
  }

  bet(net: number, casino: { isOpen: boolean }) {
    this.balance += net;
    this.after('bet', () => {
      const total = this.balance;
      this.balance = 0;
      return total ? { ok: total > 0 } : undefined;
    }, () => casino.isOpen);
  }

  harvest(item: string, count: number, more: boolean) {
    this.crops.add(item, count);
    if (!more) this.after('harvest', () => this.crops.take(), undefined, CALM_WORK_MS);
  }

  fish(item: string, first: boolean, casting: () => boolean) {
    const old = this.fishing;
    this.fishing = { item: old?.first ? old.item : item, count: (old?.count ?? 0) + 1, first: first || !!old?.first };
    this.after('fish', () => {
      const catchOfDay = this.fishing;
      this.fishing = undefined;
      if (catchOfDay && (catchOfDay.first || catchOfDay.count >= 3)) return catchOfDay;
    }, casting, CALM_WORK_MS);
  }

  arrived(event?: Moment) {
    if (!event) return;
    // 원정·모험은 결과 창을 닫고 마을로 건너오는 시간도 기다린 시간에 넣는다.
    const delay = event.since === undefined ? CALM_MS : Math.max(0, CALM_MS - (performance.now() - event.since));
    this.after(event.moment, () => event.facts, undefined, delay);
  }

  after(moment: Kind, facts: () => Facts | undefined, busy?: () => boolean, delay = CALM_MS) {
    const host = this.host;
    if (this.pending && this.pending.kind !== moment) this.pending.take();
    this.pending = { kind: moment, take: facts };
    const take = () => {
      this.pending = undefined;
      return facts();
    };
    const id = ++this.serial;
    clearTimeout(this.timer);
    if (!host || !host.available()) { take(); return; }
    const valid = () => this.serial === id && host.available() && host.free();
    const ask = async (data: Facts) => {
      const { data: scene } = await supabase.rpc('moment_open', { moment, facts: data });
      if (!scene) return;
      for (const end = performance.now() + HOLD_MS; !valid();) {
        if (this.serial !== id || performance.now() > end) return;
        await new Promise((done) => setTimeout(done, 100));
      }
      await host.play(scene, valid);
    };
    const wait = () => {
      if (id !== this.serial) return;
      if (busy?.()) {
        this.timer = window.setTimeout(wait, 50);
        return;
      }
      const until = performance.now() + delay;
      const check = () => {
        if (moment === 'fish' && busy?.()) {
          wait();
          return;
        }
        if (!valid()) { take(); return; }
        const left = until - performance.now();
        if (left > 0) this.timer = window.setTimeout(check, Math.min(50, left));
        else {
          const data = take();
          if (data) void ask(data).catch(() => undefined);
        }
      };
      check();
    };
    wait();
  }
}

export const moments = new Moments();
