import type Phaser from 'phaser';
import type { OrchardFruit } from '../art/orchardTrees';
import { tileCenter, viewTurn } from '../iso';
import { goodsLabel } from '../net/goods';
import { nightLay, nightSee, type Seen } from '../net/night';
import { orchardDo, orchardGrove, type Args, type Grove, type Tree, type Verb } from '../net/orchard';
import type { GameSession } from '../net/session';
import { sound } from '../sound/engine';
import { orchardSound } from '../sound/orchard';
import type { NameTags } from '../ui/nametags';
import { pickFruit } from '../ui/fruitWindow';
import { SaplingPanel } from '../ui/orchard';
import { YardPanel, type YardAction } from '../ui/yardPanel';
import { yardShop, type ShopTab, type YardShop } from '../ui/yardShop';
import type { Economy } from './economy';
import { goldText, toGold } from './gold';
import { moments } from './moments';
import { NightYard } from './nightYard';
import { LOT_TREES, lotAt, ORCHARD_STALL, ORCHARDIST } from './orchardPlan';
import { onStall, OrchardView, PICKS, treeStage, type LotView, type Spot } from './orchardView';
import { josa } from './pets';
import { TodoMarks, type MarkIcon, type TodoMark } from './todoMarks';
import type { Tile, World } from './world';
import { orchardGuide, showYardStep } from './yardGuide';

/** 밖에서 하나만 띄울 때의 차례: 손님, 거두기, 베기, 물, 거름, 심기, 돌에 올리기 */
const RIPE = 9;
const urgency = (what: MarkIcon) => (what === 'paw' ? 10 : ['offer', 'sprout', 'soil', 'water', 'axe'].indexOf(what) + 1 || RIPE);
const WITHERED = '꼭대기에 열매가 하나 남았다. 나무를 베면 떨어질지도..?';
/** 다래의 밤 이야기가 저절로 열린 적이 있는지(접속마다 한 번) */
let told = false;
const TALE_MS = 2300;
/** 거둔 열매가 바구니에 모이고 개수가 뜬 뒤 말을 걸기까지(ms) */
const FRUIT_MS = 1700;
const HOUR = 3600000;
const CHECK_MS = 30000;
const GOODS_ROOT = import.meta.env.BASE_URL + 'sprites/orchard/goods/';
const sapling = (kind: string) => `${GOODS_ROOT}${kind}_sapling.webp`;
const special = (kind: string) => kind.includes('_');
const gap = (a: Tile, b: Tile) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
const after = (at: string, now: number) => Date.parse(at) > now;

/** 남은 시간: 3시간 뒤, 12분 뒤 */
function later(ms: number) {
  const minutes = Math.max(1, Math.ceil(ms / 60000));
  if (minutes < 60) return `${minutes}분 뒤`;
  return minutes < 48 * 60 ? `${Math.round(minutes / 60)}시간 뒤` : `${Math.round(minutes / 1440)}일 뒤`;
}

/** 눌러서 고른 것과 되묻는 것. 걸음을 옮기면 사라진다. */
type Pick = { lot: LotView; tree?: Spot; ask?: 'buy' | 'resell' | 'cut' };

/** 묘목 고르기 창이 열린 채로 있는, 땅 가운데에서의 거리(칸) */
const SOW_REACH = 9;

/** 다 자란 나무의 할 일 표시는 잎 가운데쯤에 뜬다. 땅 한가운데에 서면 낮은 화면에서도 뒤쪽 나무의 표시가 보인다. */
const CROWN = 60;

/**
 * 과수원의 하는 일(2026-12-29 다시 만듦): 사고파는 것은 다래의 가판대에서, 나머지는 모두 땅에서 한다.
 * 할 일 표시, 곁 안내 창, F, 그림 누르기가 같은 일을 한다. 규칙은 서버(orchard_do)가 정하고 여기는 상태를 보여 주기만 한다.
 */
export class Orchard {
  static includes(id: string) { return id === 'orchard'; }

  private readonly view: OrchardView;
  private readonly night: NightYard;
  private readonly marks: TodoMarks;
  private markList?: TodoMark[];
  private markPosition?: { tile: Tile; turn: number; zoom: number };
  private readonly panel = new YardPanel();
  private state?: Grove;
  private store?: YardShop;
  private window?: { close(): void };
  /** 열린 묘목 고르기 창과, 그 땅, 다음에 심길 흙 자리 */
  private sowing?: { panel: SaplingPanel; lot: LotView; spot: Spot };
  private busy = false;
  private reading = false;
  private pending = true;
  private gone = false;
  private failures = 0;
  private retry = 0;
  private revision = 0;
  private nextCheck = 0;
  private offset = 0;
  private me: Tile = { x: -1, y: -1 };
  private can = false;
  private stale = true;
  private pick?: Pick;
  private nightSeen = 0;
  private sold: { item: string; count: number }[] = [];

  constructor(private readonly scene: Phaser.Scene, private readonly world: World, private readonly tags: NameTags, private readonly session: GameSession, private readonly economy: Economy,
    private readonly toast: (line: string) => void, private readonly firstDay: () => Promise<{ finished: boolean; shown: boolean }>,
    /** 넷째와 다섯째 걸음의 큰 그림과 글. 닫으면 풀린다 */
    private readonly story: (seen: Seen) => Promise<void>,
    private readonly screen: (x: number, y: number) => { x: number; y: number },
    /** 걸어가기, 걷고 있는지, 나무를 잡는 몸짓 */
    private readonly legs: { walk(to: Tile): void; walking(): boolean; grip(wx: number, wy: number): void }) {
    this.view = new OrchardView(scene, world, tags);
    this.marks = new TodoMarks(scene);
    this.night = new NightYard(scene, world, this.view, {
      fruits: (last) => this.offerings(last).length > 0,
      offer: (lot) => this.offer(lot),
      see: (lot) => this.see(lot),
      say: (line) => tags.say(session.profile.id, line),
    });
  }

  /** 다래의 첫 이야기를 아직 보지 않았는지 */
  get first() { return !this.state?.me.started; }

  /** 작은 지도에 칠할 땅들 */
  get yards() {
    return this.view.lots.map(({ lot, look }) => ({ x: lot.x + 0.5 - lot.rx, y: lot.y + 0.5 - lot.ry, w: lot.rx * 2, h: lot.ry * 2, look, round: true }));
  }

  /** 땅의 주인이 바뀔 때마다 하나 는다(작은 지도) */
  epoch = 0;

  private now() { return Date.now() + this.offset; }

  private kind(id: string) { return this.state!.shop.kinds.find((k) => k.id === id); }

  private stage(t: Tree) { return treeStage(t, this.now(), this.kind(t.kind)?.hours ?? 12); }

  /** 내 나무 자리들(내 땅 전부) */
  private own() { return this.view.spots.filter((s) => s.lot.look === 'mine'); }

  private sync(state: Grove) {
    const old = this.state;
    this.state = state;
    this.failures = 0;
    this.offset = Date.parse(state.now) - Date.now();
    const lots = (s?: Grove) => s?.lots.map((l) => `${l.no}${l.mine}`).join();
    if (lots(old) !== lots(state)) this.epoch++;
    this.view.sync(state, this.now());
    this.night.sync(state.night, !old);
    if (old) this.compare(old);
    this.stale = true;
    this.nextCheck = 0;
    this.store?.refresh();
    const { again } = this;
    this.again = undefined;
    if (!again) return;
    const next = state.me.nextPrice;
    if (next !== null && next !== again.price && again.lot.look === 'empty') {
      this.toast('값이 바뀌었습니다');
      this.ask('buy', { lot: again.lot });
    } else this.toast(again.error);
  }

  /** 지난 상태와 달라진 만큼 움직임을 보인다. 이웃이 내 나무에 물을 준 것도 여기서 보인다. */
  private compare(old: Grove) {
    const now = this.now();
    let n = 0;
    for (const s of this.view.spots) {
      const t = s.tree;
      const was = old.lots.find((l) => l.no === s.lot.lot.no)?.trees.find((o) => o.slot === t?.slot && o.planted === t.planted);
      if (!t || !was) continue;
      const delay = Math.min(n, 12) * 60;
      if (t.waterAt !== was.waterAt && after(t.waterAt, now)) this.view.pour(s, delay);
      if (t.soilAt !== was.soilAt && after(t.soilAt, now)) this.view.feed(s, delay);
      if (t.bonus > was.bonus) { this.view.rise(s, t.bonus - was.bonus, delay + 260); n++; }
      // 눈앞에서 다 자란 나무: 첫 묘목은 물과 거름을 받는 순간 열매가 달린다.
      if (Date.parse(was.grown) - Date.parse(t.grown) > HOUR && !after(t.grown, now)) this.view.grow(s);
    }
  }

  private async read() {
    this.pending = false;
    this.reading = true;
    const { revision } = this;
    try {
      const state = await orchardGrove();
      if (this.gone || revision !== this.revision) return;
      if (state) this.sync(state);
      else {
        // 못 읽으면 4초, 8초, … 길어도 60초마다 다시 읽는다. 읽히면 sync가 처음으로 되돌린다.
        this.pending = true;
        this.retry = performance.now() + Math.min(60000, 4000 * 2 ** this.failures++);
        if (this.again) this.toast(this.again.error);
        this.again = undefined;
      }
    } finally {
      this.reading = false;
    }
  }

  /** 같은 맵의 누가 땅이나 나무를 바꿨다. */
  changed() {
    if (!this.pending) this.retry = performance.now() + 180;
    this.pending = true;
  }

  private act(verb: Verb, args: Args = {}) {
    return this.send(() => orchardDo(this.economy, verb, args), (state) => this.done(verb, args, state), !['start', 'shop', 'sell'].includes(verb));
  }

  /** 서버에 한 가지를 맡긴다. 되면 undefined, 안 되면 보일 문구. tell이면 같은 맵의 사람에게 알린다. */
  private async send(ask: () => Promise<Grove | string>, done: (state: Grove) => void, tell: boolean): Promise<string | undefined> {
    if (this.busy || this.gone) return '잠시만요.';
    this.busy = true;
    ++this.revision;
    try {
      const state = await ask();
      if (this.gone) return undefined;
      if (typeof state === 'string') {
        this.changed();
        return state;
      }
      done(state);
      if (tell) this.session.sendOrchard();
      return undefined;
    } finally {
      this.busy = false;
    }
  }

  /** 하고 난 뒤의 소리, 토스트, 움직임. 베기와 거두기는 새 상태로 바꾸기 전의 그림으로 움직인다. */
  private done(verb: Verb, args: Args, state: Grove) {
    const { result = {} } = state;
    const stock = this.state?.stock.goods ?? [];
    const spots = (result.slots ?? []).flatMap((slot) => this.view.mine(slot) ?? []);
    if (verb === 'cut') {
      spots.forEach((s, i) => this.view.fell(s, i * 90));
      orchardSound('cut');
      const last = (result.last ?? []).map(({ item }) => item);
      if (last.length) this.scene.time.delayedCall(700, () => this.toast([...new Set(last)].map((item) => `${goodsLabel(item)} +${last.filter((o) => o === item).length}`).join(', ')));
    }
    if (verb === 'pick' && result.drops?.length) this.view.shake(result.drops, result.withered);
    this.sync(state);
    switch (verb) {
      case 'start':
        this.toast('사과나무 묘목 +1');
        break;
      case 'buy':
        sound.play('buy');
        break;
      case 'resell':
      case 'sell':
        sound.play('buy');
        if (result.earned) this.toast('+' + goldText(result.earned));
        if (verb === 'sell') this.sold.push(...stock.filter((g) => !args.item || g.item === args.item).map(({ item, count }) => ({ item, count })));
        break;
      case 'shop':
        sound.play('buy');
        break;
      case 'plant':
        orchardSound('leaves');
        spots.forEach((s, i) => this.view.planted(s, i * 60));
        break;
      case 'water':
        orchardSound('water');
        break;
      case 'soil':
        orchardSound('leaves');
        break;
      case 'pick': {
        const drops = result.drops ?? [];
        const sums = new Map<OrchardFruit, number>();
        for (const d of drops) sums.set(d.item, (sums.get(d.item) ?? 0) + d.count);
        const rows = [...sums];
        if (rows.length) this.toast(rows.length < 3 ? rows.map(([item, n]) => `${goodsLabel(item)} +${n}`).join(', ') : `열매 +${rows.reduce((all, [, n]) => all + n, 0)}`);
        if (result.withered?.length) this.toast('나무가 시들었습니다');
        const item = rows.find(([id]) => special(id))?.[0] ?? rows[0]?.[0];
        if (state.night?.tale && !told) this.scene.time.delayedCall(TALE_MS, () => { if (this.can) void this.tell(true); });
        else if (item) moments.after(special(item) ? 'graft' : 'fruit', () => ({ item }), undefined, FRUIT_MS);
      }
    }
  }

  /** 거절된 땅 사기: 상태를 다시 읽은 뒤 값이 달라졌으면 새 값으로 다시 묻는다. */
  private again?: { lot: LotView; price: number; error: string };

  /** 땅을 산다. 화면이 보여 준 값을 함께 보내, 그사이 값이 달라졌으면 서버가 거절한다. */
  private async buy(lot: LotView) {
    const price = this.state?.me.nextPrice ?? null;
    if (this.busy || price === null) return;
    this.pick = undefined;
    const error = await this.act('buy', { lot: lot.lot.no, price });
    if (error) this.again = { lot, price, error };
    this.stale = true;
  }

  private async do(verb: Verb, args: Args = {}) {
    if (this.busy) return;
    this.pick = undefined;
    const error = await this.act(verb, args);
    if (error) this.toast(error);
    this.stale = true;
  }

  /** 다래의 첫 이야기. 끝까지 보면 첫 묘목과 거름을 받는다. */
  async meet() {
    if (this.busy || this.gone) return;
    if (!this.state) {
      this.changed();
      this.toast('잠시만요.');
      return;
    }
    this.busy = true;
    try {
      if (!(await this.firstDay()).finished || this.gone) return;
    } finally {
      this.busy = false;
    }
    await this.do('start');
  }

  /** 다래의 밤 이야기가 남았는지 */
  get tale() { return !!this.state?.night?.tale; }

  /** 다래의 밤 이야기를 연다. 이야기가 없어 열리지 않았으면 false */
  async tell(auto = false) {
    if (this.gone || !this.tale || (auto && told)) return true;
    told = true;
    const { finished, shown } = await this.firstDay();
    if (finished) this.changed();
    return shown || !finished;
  }

  // ───────── 밤손님(nightYard.ts) ─────────

  /** 가방에서 돌에 올릴 수 있는 열매들. last면 마지막 열매만 */
  private offerings(last = false) {
    const { shop, stock } = this.state!;
    return stock.goods.filter((g) => g.count > 0 && (g.item.startsWith('last_') || (!last && shop.kinds.some((k) => k.id === g.item))));
  }

  private offer(lot: number) {
    this.sown();
    this.window = pickFruit('열매 올리기', this.offerings(), (item) => {
      void this.send(() => nightLay(this.economy, lot, item), (state) => {
        orchardSound('drop');
        this.sync(state);
      }, true).then((error) => { if (error) this.toast(error); });
    });
  }

  private async see(lot: number) {
    let seen: Seen | undefined;
    const error = await this.send(() => nightSee(this.economy, lot), (state) => {
      seen = state.result as Seen;
      this.sync(state);
    }, true);
    if (error || !seen || this.gone) return false;
    if (seen.step === 4 || seen.step === 5) {
      this.sown();
      await this.story(seen);
    }
    this.stale = true;
    return !this.gone;
  }

  /** 돌이나 손님에게 가서 첫 단추의 일을 한다. 표시가 아니라 돌을 눌렀고(choose) 할 일이 여럿이면 곁의 단추에서 고르게 둔다. */
  private visit({ lot, tile }: { lot: LotView; tile: Tile }, choose = false) {
    const go = () => {
      const actions = this.night.beside(this.me)?.actions ?? [];
      if (!choose || actions.length === 1) actions[0]?.[1]();
    };
    if (gap(this.me, tile) <= 1 && lotAt(this.me.x, this.me.y) === lot.lot) go();
    else {
      this.reach = { tile, go };
      this.legs.walk(tile);
    }
    return true;
  }

  /** 다래의 가게. 팔 것이 있으면 파는 쪽부터 연다. */
  shop(tab?: ShopTab) {
    if (!this.state || this.store?.isOpen) return;
    if (this.first) { void this.meet(); return; }
    this.sold = [];
    const store = yardShop({
      title: '다래의 가판대',
      help: 'orchard',
      view: () => {
        const { shop, stock, gold } = this.state!;
        const each = [1, LOT_TREES];
        return {
          gold: toGold(gold),
          goods: stock.goods.filter((g) => stock.catalog.find((c) => c.id === g.item)?.kind === 'orchard'),
          rows: [
            ...shop.kinds.map((k) => ({
              id: k.id, name: `${k.label}나무 묘목`, icon: sapling(k.id), price: k.price, counts: each,
              line: [`자라는 데 ${k.grow}시간`, `${k.hours}시간마다 ${k.amount}개`, `하나 ${goldText(k.worth)}`].map((part) => part.replaceAll(' ', '\u00a0')).join('\u00a0· '),
            })),
            { id: 'soil', name: '거름', icon: GOODS_ROOT + 'soil.webp', price: shop.soil, counts: [10, 40], line: `가방에 ${this.state!.me.soil}개` },
            { id: 'honey', name: '꿀', icon: GOODS_ROOT + 'honey.webp', price: shop.honey },
          ],
        };
      },
      buy: (item, count) => this.act('shop', { item, count }),
      sell: (item) => this.act('sell', item ? { item } : {}),
      closed: () => {
        if (this.sold.length) moments.sold('crop_sold', this.sold, { isOpen: false });
        this.sold = [];
        this.stale = true;
      },
    }, tab ?? (this.wares() ? 'sell' : 'buy'));
    this.store = store;
  }

  /** 가방에 다래에게 팔 것이 있는지 */
  private wares() {
    const { goods, catalog } = this.state!.stock;
    return goods.some((g) => g.count > 0 && catalog.find((c) => c.id === g.item)?.kind === 'orchard');
  }

  /**
   * 가방의 묘목을 심는다. 고른 자리(spot)가 있으면 묘목이 한 가지일 때 바로 심고, 없으면 빈자리가 하나일 때만 바로 심는다. 그 밖에는 고르는 창을 연다.
   * 창이 열려 있을 때 다른 자리를 고르면 고리만 그리로 옮긴다.
   */
  private plant(lot: LotView, spot?: Spot) {
    const bag = this.saplings();
    const at = spot ?? this.bare(lot);
    if (!bag.length || !at) return;
    if (this.sowing) {
      this.sowing.lot = lot;
      this.sowing.spot = at;
    } else if (bag.length === 1 && (spot || this.view.spots.filter((s) => s.lot === lot && !s.tree).length === 1)) {
      void this.do('plant', { slot: at.slot, kind: bag[0].id });
      return;
    } else {
      const go = (kind: string, all: boolean) => {
        const { sowing } = this;
        if (sowing) void this.do('plant', all ? { lot: sowing.lot.lot.no, kind } : { slot: sowing.spot.slot, kind });
      };
      this.sowing = { panel: new SaplingPanel(go, () => this.sown()), lot, spot: at };
      this.panel.hide();
    }
    this.sow();
  }

  /** 이 땅에서 나에게 가장 가까운 빈자리 */
  private bare(lot: LotView) { return this.near((s) => s.lot === lot && !s.tree, Infinity); }

  /** 열린 고르기 창을 지금에 맞춘다: 심은 자리는 다음 빈자리로 넘어가고, 묘목이나 빈자리가 없어지거나 그 땅을 떠나면 닫는다. */
  private sow() {
    const { sowing } = this;
    if (!sowing) return;
    const { lot } = sowing;
    const bag = this.saplings();
    if (sowing.spot.tree || sowing.spot.lot !== lot) sowing.spot = this.bare(lot) ?? sowing.spot;
    if (!this.can || !bag.length || sowing.spot.tree || lot.look !== 'mine' || gap(this.me, lot.lot) > SOW_REACH) { this.sown(); return; }
    this.view.aim(sowing.spot);
    sowing.panel.set(bag.map((k) => ({ ...k, icon: sapling(k.id) })), this.view.spots.filter((s) => s.lot === lot && !s.tree).length);
  }

  private sown() {
    if (!this.sowing) return;
    this.sowing.panel.destroy();
    this.sowing = undefined;
    this.view.aim();
    this.stale = true;
  }

  private saplings() {
    const { bag, shop } = this.state!;
    return shop.kinds.filter((k) => (bag[k.id] ?? 0) > 0).map((k) => ({ id: k.id, label: k.label, count: bag[k.id] }));
  }

  /** 나무 하나에 지금 할 수 있는 일(표시 그림과 같다) */
  private todo(s: Spot): MarkIcon | null {
    const t = s.tree;
    const now = this.now();
    if (!t) return this.saplings().length ? 'sprout' : null;
    const stage = this.stage(t);
    if (stage === 'withered') return 'axe';
    if (stage === 'ripe') return t.kind;
    if (!after(t.grown, now)) return null;
    if (!after(t.waterAt, now)) return 'water';
    return this.state!.me.soil > 0 && !after(t.soilAt, now) ? 'soil' : null;
  }

  /** 걸어가서 할 일: 나무 거두기, 돌에 올리기 */
  private reach?: { tile: Tile; go: () => void };

  private work(s: Spot) {
    const todo = this.todo(s);
    // 익은 나무는 곁으로 가서 둥치를 잡고 흔든다.
    if (s.tree && this.stage(s.tree) === 'ripe') {
      if (gap(this.me, s.tile) > 1) {
        this.reach = { tile: s.tile, go: () => this.work(s) };
        this.legs.walk(s.tile);
        return true;
      }
      this.legs.grip(s.x, s.y);
    }
    switch (todo) {
      case null: return false;
      case 'sprout': this.plant(s.lot, s); break;
      case 'axe': void this.do('cut', { slot: s.slot, planted: s.tree!.planted }); break;
      case 'water': void this.do('water'); break;
      case 'soil': void this.do('soil'); break;
      default: void this.do('pick', { slot: s.slot });
    }
    return true;
  }

  // ───────── 표시와 창 ─────────

  private mark() {
    const { state } = this;
    if (!state) return;
    const step = orchardGuide(state, this.now());
    showYardStep(step);
    const marks: TodoMark[] = [];
    const keeper = step?.target === 'keeper';
    const icon: MarkIcon | undefined = !state.me.started ? 'star' : this.wares() ? 'coin' : undefined;
    if (icon || keeper) marks.push({ id: 'keeper', ...ORCHARDIST, lift: 56, icon, guide: keeper });
    if (state.me.started && !state.me.lots.length) {
      const free = this.view.lots.filter((v) => v.look === 'empty');
      const near = [...free].sort((a, b) => gap(this.me, a.lot) - gap(this.me, b.lot) || a.lot.no - b.lot.no)[0];
      for (const v of free) marks.push({ id: 'lot' + v.lot.no, ...this.view.signSpot(v), icon: 'flag', guide: v === near && step?.target === 'lot' });
    }
    let pointed = step?.target === 'slot' || step?.target === 'tree';
    // 땅 안에서는 하는 일마다 하나씩(여덟 그루에 다 띄우면 나무가 가린다), 밖에서는 땅마다 가장 급한 일 하나만 아치 위에 띄운다.
    const inside = lotAt(this.me.x, this.me.y)?.no;
    for (const lot of this.view.lots) {
      if (lot.look !== 'mine') continue;
      const seen = new Set<string>();
      const jobs = this.view.spots.flatMap((s) => {
        const what = s.lot === lot ? this.todo(s) : null;
        const job = what && (urgency(what) === RIPE ? 'ripe' : what);
        if (!what || !job || seen.has(job)) return [];
        seen.add(job);
        return [{ s, what }];
      });
      // 처음 한 바퀴를 마치기 전에는 돌에 올리라는 표시를 띄우지 않는다.
      const night = this.night.todo(lot);
      const guest = night === 'paw' || (state.me.taught && !pointed) ? night : null;
      if (lot.lot.no === inside) {
        const mark = guest && this.night.mark(lot, this.me);
        if (mark) marks.push(mark);
        for (const { s, what } of jobs) {
          marks.push({ id: 'spot' + s.key, ...s.tile, lift: this.view.ground(s) + (s.tree ? (s.crown ? 92 : Math.min(s.height + 4, CROWN)) : 10), icon: what, guide: pointed });
          pointed = false;
        }
      } else if (guest && !pointed && (guest === 'paw' || !jobs.length)) {
        marks.push({ id: `night${lot.lot.no}`, ...this.view.signSpot(lot), icon: guest });
      } else if (jobs.length) {
        const { s, what } = jobs.reduce((a, b) => (urgency(b.what) > urgency(a.what) ? b : a));
        marks.push({ id: 'spot' + s.key, ...this.view.signSpot(lot), icon: what, guide: pointed });
        pointed = false;
      }
    }
    this.markPosition = undefined;
    this.markList = marks.some((mark) => mark.id.startsWith('spot')) ? marks : undefined;
    if (!this.markList) this.marks.set(marks);
  }

  /** 나무 표시가 내 이름표에 닿으면 그 위로 올린다. 누르는 자리도 함께 옮긴다. */
  private placeMarks() {
    if (!this.markList) return;
    const zoom = this.scene.cameras.main.zoom;
    const turn = viewTurn();
    const last = this.markPosition;
    if (last?.tile === this.me && last.turn === turn && last.zoom === zoom) return;
    this.markPosition = { tile: this.me, turn, zoom };
    const { x, y } = this.me;
    const me = tileCenter(x, y);
    const bottom = me.y - this.world.groundLift(x, y) - 40;
    const { w, h } = this.tags.size(this.session.profile.id);
    const top = bottom - (h + 4) / zoom;
    this.marks.set(this.markList.map((mark) => {
      if (!mark.id.startsWith('spot')) return mark;
      const p = tileCenter(mark.x, mark.y);
      const foot = p.y - mark.lift;
      if (Math.abs(p.x - me.x) > 14 + w / (2 * zoom) || foot <= top - 2 || foot - (mark.guide ? 54 : 28) > bottom) return mark;
      return { ...mark, lift: Math.ceil(p.y - top + 2) };
    }));
  }

  private treeLine(t: Tree) {
    const now = this.now();
    const bonus = t.bonus ? ` · +${t.bonus}%` : '';
    if (after(t.grown, now)) return `${later(Date.parse(t.grown) - now)} 열매${bonus}`;
    const worth = Math.round((this.kind(t.kind)?.worth ?? 0) * (100 + t.bonus) / 100);
    return `하나 ${goldText(worth)} · 거두기 ${t.picked}/${PICKS}${after(t.ripe, now) ? ` · ${later(Date.parse(t.ripe) - now)}` : ''}`;
  }

  private ask(ask: Pick['ask'], pick: Pick) {
    this.pick = { ...pick, ask };
    this.stale = true;
  }

  /** 곁 안내 창: 선 땅(없으면 고른 땅)의 이름과 지금 할 수 있는 단추만 */
  private show() {
    const { state } = this;
    const here = this.can ? lotAt(this.me.x, this.me.y) : undefined;
    const lot = this.pick?.lot ?? (here && this.view.lots[here.no - 1]);
    if (!state || !lot || !this.can || this.sowing) { this.panel.hide(); return; }
    const stone = this.pick ? null : this.night.beside(this.me);
    if (stone) {
      // 손님이 오거나 먹는 동안에는 창 없이 보기만 한다.
      if (stone.actions.length) this.panel.show(stone.title, '', stone.actions);
      else this.panel.hide();
      return;
    }
    const pick: Pick = this.pick ?? { lot };
    const no = () => { this.pick = undefined; this.stale = true; };
    if (lot.look === 'empty') {
      const price = state.me.nextPrice;
      if (price === null || !state.me.started) this.panel.show('빈 땅');
      else if (pick.ask === 'buy') {
        this.panel.show('빈 땅', price ? `${goldText(price)}에 살까요?` : '이 땅으로 할까요?', [[price ? '사기' : '받기', () => void this.buy(lot)], ['취소', no]]);
      } else this.panel.show('빈 땅', '', [[price ? `사기 ${goldText(price)}` : '받기', () => this.ask('buy', pick)]]);
      return;
    }
    const now = this.now();
    if (lot.look === 'other') {
      const dry = lot.owned!.trees.some((t) => after(t.grown, now) && !after(t.waterAt, now));
      this.panel.show(`${lot.name}의 땅`, '', dry ? [['물 주기', () => void this.do('water', { lot: lot.lot.no })]] : []);
      return;
    }
    const near = pick.tree ?? this.near((s) => s.lot === lot && !!s.tree, 1);
    const t = near?.tree;
    const label = t ? `${this.kind(t.kind)?.label ?? ''}나무` : '';
    if (pick.ask === 'cut' && t) {
      this.panel.show(label, `${label}${josa(label, '를', '을')} 벨까요?`, [['베기', () => void this.do('cut', { slot: t.slot, planted: t.planted })], ['취소', no]]);
      return;
    }
    if (pick.ask === 'resell') {
      this.panel.show('내 땅', '이 땅을 내놓을까요?', [['내놓기', () => void this.do('resell', { lot: lot.lot.no })], ['취소', no]]);
      return;
    }
    // 단추는 이 땅(나무를 골랐으면 그 나무)의 할 일만. 누르면 물, 거름, 거두기는 내 땅 모두에, 심기와 베기는 이 땅에 한다.
    const spots = pick.tree ? [pick.tree] : this.view.spots.filter((s) => s.lot === lot);
    const todo = spots.map((s) => this.todo(s));
    const isRipe = (s: Spot) => !!s.tree && this.stage(s.tree) === 'ripe';
    const growing = spots.filter((s) => s.tree && after(s.tree.grown, now));
    const actions: YardAction[] = [];
    if (spots.some(isRipe)) actions.push([`거두기 ${this.own().filter(isRipe).length}`, () => void this.do('pick')]);
    const dead = todo.filter((what) => what === 'axe').length;
    if (dead) actions.push(pick.tree && t ? ['베기', () => void this.do('cut', { slot: t.slot, planted: t.planted })] : [`베기 ${dead}`, () => void this.do('cut', { lot: lot.lot.no })]);
    if (todo.includes('sprout')) {
      const room = Math.min(spots.filter((s) => !s.tree).length, this.saplings().reduce((all, k) => all + k.count, 0));
      actions.push([`심기 ${room}`, () => this.plant(lot)]);
    }
    if (state.night && t && t.picked >= PICKS) actions.push(['살펴보기', () => this.tags.say(this.session.profile.id, WITHERED)]);
    if (growing.some((s) => !after(s.tree!.waterAt, now))) actions.push(['물 주기', () => void this.do('water')]);
    if (state.me.soil > 0 && growing.some((s) => !after(s.tree!.soilAt, now))) actions.push(['거름 주기', () => void this.do('soil')]);
    if (pick.tree && t && t.picked < PICKS) actions.push(['베기', () => this.ask('cut', pick)]);
    if (!lot.owned!.trees.length && state.me.taught) actions.push(['내놓기', () => this.ask('resell', pick)]);
    if (!t) this.panel.show('내 땅', `나무 ${lot.owned!.trees.length}/${LOT_TREES}`, actions);
    else if (t.picked >= PICKS) this.panel.show(label, '나무가 시들었습니다', actions);
    else this.panel.show(label, this.treeLine(t), actions);
  }

  private near(ok: (s: Spot) => boolean, reach: number) {
    let best: Spot | undefined;
    let least = Infinity;
    for (const s of this.view.spots) {
      if (gap(this.me, s.tile) > reach || !ok(s)) continue;
      const d = (s.tile.x - this.me.x) ** 2 + (s.tile.y - this.me.y) ** 2;
      if (d < least) { least = d; best = s; }
    }
    return best;
  }

  // ───────── 누르기 ─────────

  /** F: 가까운 할 일 하나. 할 일이 없으면 false */
  key() {
    if (!this.state || this.busy) return false;
    const stone = this.pick || this.sowing ? undefined : this.night.beside(this.me)?.actions[0];
    if (stone) { stone[1](); return true; }
    const s = this.near((o) => o.lot.look === 'mine' && !!this.todo(o), 3);
    if (s) return this.work(s);
    const here = lotAt(this.me.x, this.me.y);
    const lot = here && this.view.lots[here.no - 1];
    if (lot?.look === 'empty' && this.state.me.nextPrice !== null && this.state.me.started) {
      if (this.pick?.ask === 'buy') void this.buy(lot);
      else this.ask('buy', { lot });
      return true;
    }
    return false;
  }

  /** 맵을 눌렀다(월드 px). 여기서 쓴 누르기면 true */
  click(me: Tile, wx: number, wy: number) {
    if (!this.state) return false;
    const id = this.marks.at(wx, wy);
    if (id === 'keeper') { this.shop(); return true; }
    if (id?.startsWith('lot')) { this.choose(this.view.lots[Number(id.slice(3)) - 1]); return true; }
    if (id?.startsWith('night')) return this.visit(this.night.goal(this.view.lots[Number(id.slice(5)) - 1]));
    if (id) { const s = this.view.spots.find((o) => 'spot' + o.key === id); if (s) return this.work(s); }
    if (onStall(wx, wy, ORCHARD_STALL)) { this.shop(); return true; }
    const stone = this.night.at(wx, wy);
    if (stone) return this.visit(stone, true);
    const tree = this.view.treeAt(wx, wy);
    if (tree && tree.lot.look === 'mine') {
      if (['axe', 'water', 'soil', null].includes(this.todo(tree)) && this.todo(tree) !== 'axe') {
        // 자라거나 열매를 기다리는 나무는 고르기만 한다. 멀면 걸어가게 둔다.
        if (gap(me, tree.tile) > 6) return false;
        this.pick = { lot: tree.lot, tree };
        this.stale = true;
        return true;
      }
      return this.work(tree);
    }
    const sign = this.view.signAt(wx, wy);
    if (sign) { this.choose(sign); return true; }
    const slot = this.own().find((s) => !s.tree && Math.hypot((wx - s.x) / 14, (wy - s.y) / 8) <= 1);
    if (slot && this.todo(slot)) return this.work(slot);
    return false;
  }

  private choose(lot: LotView) {
    this.pick = { lot };
    this.stale = true;
  }

  update(time: number, me: Tile, can: boolean) {
    const clock = performance.now();
    if (this.pending && !this.reading && !this.busy && clock >= this.retry) {
      this.retry = clock + 1200;
      void this.read();
    }
    if (me.x !== this.me.x || me.y !== this.me.y || can !== this.can) {
      if (me.x !== this.me.x || me.y !== this.me.y) this.pick = undefined;
      // 뜰을 드나들거나 돌 곁에 서면 표시가 바뀐다.
      const here = lotAt(me.x, me.y);
      if (here !== lotAt(this.me.x, this.me.y) || (here && this.state?.night && gap(here, me) < 3)) this.stale = true;
      this.me = { x: me.x, y: me.y };
      this.can = can;
      this.sow();
      this.show();
    }
    if (this.nightSeen !== this.night.version) {
      this.nightSeen = this.night.version;
      this.stale = true;
    }
    if (this.state && (this.stale || clock >= this.nextCheck)) {
      // 때가 된 것이 있을 때만 나무를 다시 놓는다. 창의 남은 시간은 30초마다 고친다.
      if (!this.stale) this.view.sync(this.state, this.now());
      this.stale = false;
      if (this.night.due(this.now())) this.changed();
      this.nextCheck = clock + this.wait();
      this.mark();
      this.sow();
      this.show();
    }
    this.placeMarks();
    const { reach } = this;
    if (reach) {
      const there = gap(this.me, reach.tile) <= 1;
      if (there || !this.legs.walking()) this.reach = undefined;
      if (there && !this.busy) reach.go();
    }
    this.night.update(time, me, can && !this.busy);
    this.view.update(time, me, this.screen, this.night);
  }

  /** 다음에 모습이 바뀔 때까지. 길어도 30초 */
  private wait() {
    const now = this.now();
    let left = Math.min(CHECK_MS, this.night.wait(now));
    for (const l of this.state!.lots) {
      for (const t of l.trees) {
        for (const at of [t.grown, t.ripe, t.waterAt, t.soilAt]) {
          const ms = Date.parse(at) - now;
          if (ms > 0 && ms < left) left = ms;
        }
      }
    }
    return left + 50;
  }

  destroy() {
    this.gone = true;
    showYardStep(null);
    this.store?.close();
    this.window?.close();
    this.sown();
    this.marks.destroy();
    this.night.destroy();
    this.view.destroy();
    this.panel.destroy();
  }
}
