import type Phaser from 'phaser';
import { goodsLabel, rememberGoods } from '../net/goods';
import { orchardAction, orchardState, stage, type Act, type Args, type OrchardState, type Verb } from '../net/orchard';
import type { GameSession } from '../net/session';
import { orchardSound } from '../sound/orchard';
import { OrchardPanel, orchardWindow } from '../ui/orchard';
import type { Economy } from './economy';
import { moments } from './moments';
import { ORCHARD_PLOTS } from './orchardPlan';
import { OrchardView, type Spot } from './orchardView';
import type { Tile, World } from './world';

const distance = (a: Tile, b: Tile) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
const KST = 9 * 3600000;
const day = (now: number) => new Date(now + KST).toISOString().slice(0, 10);
const nextTick = (now: number) => Math.min(30000, 86400000 - (now + KST) % 86400000);

export class Orchard {
  static includes(id: string) { return id === 'orchard'; }

  private readonly view: OrchardView;
  private readonly panel = new OrchardPanel();
  private state?: OrchardState;
  private busy = false;
  private reading = false;
  private revision = 0;
  private readFailures = 0;
  private pending = false;
  private gone = false;
  private retry = 0;
  private waitForSeat = 0;
  private nextCheck = 0;
  private offset = 0;
  private focus?: Spot;
  private held?: { spot: Spot; since: number };
  private lastX = -1;
  private lastY = -1;
  private lastCan = false;
  private oldDay = '';
  private nextMoment?: { item: string; after: number };
  private dialog?: ReturnType<typeof orchardWindow>;

  constructor(scene: Phaser.Scene, world: World, private readonly session: GameSession,
    private readonly economy: Economy, private readonly toast: (line: string) => void,
    private readonly firstDay: () => Promise<boolean>, private readonly chat: () => void) {
    this.view = new OrchardView(scene, world);
  }

  get water(): Tile | undefined {
    const plot = this.state?.plot;
    return plot ? ORCHARD_PLOTS[plot - 1].water : undefined;
  }

  private now() { return Date.now() + this.offset; }

  private sync(state: OrchardState) {
    this.state = state;
    this.readFailures = 0;
    this.offset = Date.parse(state.now) - Date.now();
    this.oldDay = state.day;
    this.view.sync(state, this.now());
    this.lastX = -1;
    this.nextCheck = performance.now() + nextTick(this.now());
    this.waitForSeat = state.wakeMs ? performance.now() + Math.max(1000, state.wakeMs + 100) : 0;
    if (state.assigned) this.session.sendOrchard();
  }

  private async read() {
    if (this.gone || this.busy || this.reading) return;
    const ids = !this.state?.plot ? this.session.onlineIds() : undefined;
    if (ids === null || ids && !ids.has(this.session.profile.id)) return;
    this.pending = false;
    this.reading = true;
    const revision = this.revision;
    try {
      const state = await orchardState(ids);
      if (this.gone || revision !== this.revision) return;
      if (state) {
        rememberGoods(state.stock);
        this.sync(state);
      } else if (++this.readFailures < 3) this.pending = true;
    } finally {
      this.reading = false;
    }
  }

  presence() {
    if (!this.state?.plot) this.changed();
  }

  changed() {
    if (!this.pending) this.retry = performance.now() + 180;
    this.pending = true;
  }

  private readonly act: Act = async (verb, args) => {
    if (this.busy || this.gone) return '잠시만요.';
    ++this.revision;
    this.busy = true;
    try {
      const state = await orchardAction(this.economy, verb, args);
      if (this.gone) return;
      if (typeof state === 'string') {
        this.changed();
        return state;
      }
      const result = state.result;
      if (result?.drops?.length) {
        this.view.shake(state);
        const item = result.drops[0].item;
        const label = result.drops.every(d => d.item === item) ? goodsLabel(item) : '열매';
        this.toast(label + ' +' + result.drops.reduce((total, d) => total + d.count, 0));
      }
      if (verb === 'water') orchardSound('water');
      if (verb === 'cut') orchardSound('cut');
      if (verb === 'plant' || verb === 'graft') orchardSound('leaves');
      if (result?.honey) { orchardSound('drop'); this.toast('꿀 +' + result.honey); }
      this.sync(state);
      if (verb !== 'starter') this.session.sendOrchard();
      if (result?.fruit) moments.after('fruit', () => ({ item: result.fruit! }), undefined, 1550);
      if (result?.graft) {
        const item = result.graft;
        // 첫 수확이 접붙인 열매라면 첫 장면이 닫힌 뒤 둘째 순간을 알린다.
        if (result.fruit) this.nextMoment = { item, after: performance.now() + 4200 };
        else moments.after('graft', () => ({ item }), undefined, 1550);
      }
    } finally {
      this.busy = false;
    }
  };

  private async do(verb: Verb, args: Args) {
    if (this.busy) return;
    const error = await this.act(verb, args);
    if (error) this.toast(error);
  }

  async talk() {
    if (this.busy || this.gone || this.dialog?.isOpen) return;
    if (!this.state) {
      this.changed();
      this.toast('잠시만요.');
      return;
    }
    if (this.state.starter === 'new' && this.state.plot) {
      this.busy = true;
      try {
        if (!await this.firstDay() || this.gone) return;
      } finally {
        this.busy = false;
      }
      const error = await this.act('starter', {});
      if (this.gone) return;
      if (error) { this.toast(error); return; }
    }
    this.open(this.state.starter === 'given' ? 'plant' : 'home');
  }

  private open(start: 'home' | 'plant' | 'cut', slot?: number) {
    if (this.state && !this.dialog?.isOpen && !this.busy) {
      this.dialog = orchardWindow(this.state, this.now(), this.act, this.chat, start, slot);
    }
  }

  private actions(s: Spot): [string, () => void][] {
    const state = this.state!;
    const own = s.plot.plot === state.plot;
    const actions: [string, () => void][] = [];
    if (s.kind === 'water') {
      if (s.plot.trees.length && (own ? s.plot.watered : state.helped) !== this.oldDay) {
        actions.push(['물 주기', () => void this.do('water', { plot: s.plot.plot, owner: s.plot.owner! })]);
      }
    } else if (own && s.kind === 'hive') {
      if (Date.parse(s.plot.hives[s.index - 12]) <= this.now()) {
        actions.push(['꿀 거두기', () => void this.do('honey', { hive: s.index - 11 })]);
      }
    } else if (own) {
      if (!s.tree) {
        if (state.starter !== 'new') actions.push(['심기', () => this.open('plant', s.index)]);
      } else {
        if (stage(s.tree, this.now()) === 'ripe') actions.push(['흔들기', () => void this.do('shake', { slot: s.index })]);
        if (s.plot.trees.some(t => Date.parse(t.ripe) <= this.now())) actions.push(['모두 흔들기', () => void this.do('all', {})]);
        actions.push(['베기', () => this.open('cut', s.index)]);
      }
    }
    return actions;
  }

  private show(s: Spot) {
    const title = s.kind === 'water' ? '물통' : s.kind === 'hive' ? '벌통 ' + (s.index - 11)
      : s.tree ? goodsLabel(s.fruit ?? s.tree.fruit) + '나무' : (s.index + 1) + '번 자리';
    const name = s.plot.plot === this.state?.plot ? '내 밭' : s.plot.name + '의 밭';
    const care = s.tree ? ' · 정성 ' + s.tree.care : '';
    this.panel.show(name + ' · ' + title + care, this.actions(s));
  }

  private use(s: Spot) {
    if (this.busy) return;
    const actions = this.actions(s);
    if (actions.length && actions[0][0] !== '모두 흔들기' && actions[0][0] !== '베기') actions[0][1]();
    else this.show(s);
  }

  key(since: number | null) {
    const s = this.focus;
    if (!s) return false;
    if (since !== null && s.tree && s.plot.plot === this.state?.plot) this.held = { spot: s, since };
    else this.use(s);
    return true;
  }

  click(me: Tile, wx: number, wy: number) {
    let hit: Spot | undefined;
    for (const s of this.view.spots.values()) {
      if (!s.image?.visible || distance(me, s.tile) > 5 || (hit && hit.depth > s.depth)) continue;
      if (Math.abs(s.x - wx) <= (s.height > 50 ? 30 : 14) && wy >= s.y - s.height && wy <= s.y + 6) hit = s;
    }
    if (!hit) return false;
    this.focus = hit;
    this.show(hit);
    this.use(hit);
    return true;
  }

  update(time: number, me: Tile, can: boolean, since: number | null) {
    const clock = performance.now();
    if (can && this.nextMoment && clock >= this.nextMoment.after) {
      const { item } = this.nextMoment;
      this.nextMoment = undefined;
      moments.after('graft', () => ({ item }));
    }
    if (this.waitForSeat && clock >= this.waitForSeat) {
      this.waitForSeat = 0;
      this.changed();
    }
    if (((!this.state && !this.readFailures) || this.pending) && !this.reading && !this.busy && clock >= this.retry) {
      this.retry = clock + 1200;
      void this.read();
    }
    const state = this.state;
    if (!state) return;
    if (clock >= this.nextCheck) {
      this.nextCheck = clock + nextTick(this.now());
      this.oldDay = day(this.now());
      this.view.sync(state, this.now());
      this.lastX = -1;
    }
    this.view.update(time, me);
    if (me.x !== this.lastX || me.y !== this.lastY || can !== this.lastCan) {
      this.lastX = me.x;
      this.lastY = me.y;
      this.lastCan = can;
      this.focus = undefined;
      let best = 6;
      if (can) for (const s of this.view.spots.values()) {
        const d = distance(me, s.tile);
        if (d >= best) continue;
        this.focus = s;
        best = d;
      }
      if (this.focus) this.show(this.focus);
      else this.panel.hide();
    }
    if (this.held) {
      const h = this.held;
      if (!can || this.focus !== h.spot) this.held = undefined;
      else if (clock - h.since >= 560 && since === h.since) {
        this.held = undefined;
        void this.do('all', {});
      } else if (since !== h.since) {
        this.held = undefined;
        this.use(h.spot);
      }
    }
  }

  destroy() {
    this.gone = true;
    this.dialog?.close();
    this.view.destroy();
    this.panel.destroy();
  }
}
