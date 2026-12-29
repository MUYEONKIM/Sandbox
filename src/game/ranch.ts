import type Phaser from 'phaser';
import type { RanchSpecies } from '../art/ranchAnimals';
import { tileCenter, worldToGrid } from '../iso';
import { goodsLabel, goodsLeft } from '../net/goods';
import { nightBook, type Friend } from '../net/night';
import { ranchDo, ranchHall, type Animal, type Hall, type RanchArgs, type RanchVerb } from '../net/ranch';
import type { GameSession } from '../net/session';
import { sound } from '../sound/engine';
import { orchardSound } from '../sound/orchard';
import { ranchSound } from '../sound/ranch';
import type { NameTags } from '../ui/nametags';
import { adoptForm, askForm, animalFace, animalWindow, firstHenWindow, freeName } from '../ui/ranch';
import { pickFruit } from '../ui/fruitWindow';
import { BAD_NAME, openPetRename } from '../ui/petWindows';
import { YardPanel, type YardAction } from '../ui/yardPanel';
import { yardShop, type ShopRow, type ShopTab, type YardShop } from '../ui/yardShop';
import type { BlockChunks } from './blockChunks';
import type { Economy } from './economy';
import { goldText, toGold } from './gold';
import { moments } from './moments';
import { NightHerd } from './nightHerd';
import { RanchHerd, type Walker } from './ranchHerd';
import { RanchPens } from './ranchPens';
import { KEEPER, SECTORS, sectorNear, STAND, type Sector } from './ranchPlan';
import { ROOM_AT } from './cityRooms';
import { TodoMarks, type MarkIcon, type TodoMark } from './todoMarks';
import type { Tile, World } from './world';
import { ranchGuide, showYardStep } from './yardGuide';

const CHECK_MS = 1000;
/** 새끼가 태어났는지 다시 묻는 간격 */
const REREAD_MS = 600000;
/** 구역에서 이만큼 떨어져도 손이 닿는다(통로에서도) */
const REACH = 3;
/** 가판대를 눌러 가게를 여는 거리 */
const STAND_REACH = 6;
const DAY = 86400000;
const KST = 9 * 3600000;
const FEED_ART = `${import.meta.env.BASE_URL}sprites/ranch/goods/feed.webp`;
const PEN_ART = `${import.meta.env.BASE_URL}sprites/ranch/place/bales.png`;
const keeperAt = { x: ROOM_AT + KEEPER.x, y: ROOM_AT + KEEPER.y };
const near = (me: Tile, at: { x: number; y: number }) => Math.max(Math.abs(me.x - at.x), Math.abs(me.y - at.y));
const reach = (me: Tile, s: Sector) => Math.max(s.x0 - me.x, me.x - s.x1, s.y0 - me.y, me.y - s.y1) <= REACH;

function later(ms: number) {
  const minutes = Math.max(1, Math.ceil(ms / 60000));
  return minutes < 60 ? `${minutes}분 뒤` : `${Math.round(minutes / 60)}시간 뒤`;
}
/** 오늘, 내일, 3일 뒤 */
function dayText(at: number, now: number) {
  const days = Math.floor((at + KST) / DAY) - Math.floor((now + KST) / DAY);
  return days < 1 ? '오늘' : days === 1 ? '내일' : `${days}일 뒤`;
}

const memory = {
  has(key: string) { try { return localStorage.getItem(key) !== null; } catch { return false; } },
  put(key: string) { try { localStorage.setItem(key, '1'); } catch { /* 저장 공간이 없어도 접속한 동안은 이어진다 */ } },
};

type Todo = { id: string; verb: RanchVerb; args?: RanchArgs; label: string; icon: MarkIcon; x: number; y: number };

/**
 * 큰 축사에서 하는 일(2026-12-29): 사고파는 것은 보리의 가판대에서, 나머지는 모두 구역에서 한다.
 * 할 일 표시, 곁 안내 창, F, 그림 누르기가 같은 일을 한다. 규칙은 서버(ranch_do)가 정하고 여기는 상태를 보여 주기만 한다.
 */
export class Ranch {
  static includes(id: string) { return id === 'ranch'; }

  readonly pens: RanchPens;
  readonly herd: RanchHerd;
  /** 앞마당에서 사는 밤손님. 그 스위치가 켜져 있을 때만 있다 */
  private guests?: NightHerd;
  private readonly marks: TodoMarks;
  private readonly panel = new YardPanel();
  private state?: Hall;
  private store?: YardShop;
  private window?: { close(): void; readonly isOpen: boolean };
  private busy = false;
  private reading = false;
  private pending = true;
  private gone = false;
  private failures = 0;
  private retry = 0;
  private revision = 0;
  private nextCheck = 0;
  private rereadAt = 0;
  private offset = 0;
  private me: Tile = { x: -1, y: -1 };
  private stoodAt = 0;
  private can = false;
  private met: boolean;
  private todos: Todo[] = [];
  private sold: { item: string; count: number }[] = [];
  /** 구역의 주인이 바뀔 때마다 하나 는다(작은 지도) */
  epoch = 0;

  constructor(private readonly scene: Phaser.Scene, world: World, private readonly tags: NameTags, chunks: BlockChunks, private readonly session: GameSession, private readonly economy: Economy,
    private readonly toast: (line: string) => void,
    /** 보리의 첫 이야기. 끝까지 보았거나 이미 본 것이면 finished, 지금 장면이 나왔으면 shown */
    private readonly firstDay: () => Promise<{ finished: boolean; shown: boolean }>,
    private readonly talk: () => void,
    private readonly body: () => { x: number; y: number }) {
    this.pens = new RanchPens(scene, world, tags, chunks);
    this.herd = new RanchHerd(scene);
    this.marks = new TodoMarks(scene);
    this.met = memory.has(this.metKey);
  }

  private get metKey() { return `ranch.met.${this.session.profile.id}`; }

  get yards() {
    return this.pens.pens.map(({ sector: { x0, y0, x1, y1 }, look }) => ({ x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1, look }));
  }

  /** 보리의 첫 이야기를 아직 보지 않았는지 */
  get first() { return !this.met && !this.mine; }

  private get mine() { return this.state?.sectors.find((s) => s.mine); }

  private now() { return Date.now() + this.offset; }

  private due(at: string | null) { return at !== null && Date.parse(at) <= this.now(); }

  private young(a: Animal) { return Date.parse(a.grownAt) > this.now(); }

  private kind(id: RanchSpecies) { return this.state!.shop.species.find((s) => s.id === id)!; }

  // ───────── 서버 ─────────

  private sync(state: Hall) {
    const old = this.state;
    this.state = state;
    this.failures = 0;
    this.offset = Date.parse(state.now) - Date.now();
    const now = this.now();
    const owners = (s?: Hall) => s?.sectors.map((o) => `${o.no}${o.mine}`).join();
    if (owners(old) !== owners(state)) this.epoch++;
    this.pens.sync(state.sectors, (no) => !!state.sectors.find((s) => s.no === no)?.animals.some((a) => !this.due(a.feedAt)));
    const born = this.herd.sync(state.sectors, now, !old);
    if (born.length) this.toast('새끼가 태어났어요.');
    if (old) this.compare(old, state);
    if (state.stock.catalog.some((c) => c.kind === 'night')) {
      this.guests ??= new NightHerd(this.scene, this.tags);
      void nightBook.load();
    }
    this.remember();
    this.rereadAt = Date.now() + REREAD_MS;
    this.nextCheck = 0;
    this.store?.refresh();
  }

  /** 정성이 오른 동물마다 +1%가 떠오른다. 남이 쓰다듬은 것도 여기서 보인다. */
  private compare(old: Hall, state: Hall) {
    const was = new Map(old.sectors.flatMap((s) => s.animals).map((a) => [a.id, a]));
    let n = 0;
    for (const a of state.sectors.flatMap((s) => s.animals)) {
      const b = was.get(a.id);
      if (!b || a.bonus <= b.bonus) continue;
      const pet = a.petAt !== b.petAt;
      const wait = pet ? 0 : 1300;
      const delay = Math.min(n++, 12) * 60;
      this.scene.time.delayedCall(wait + delay, () => { if (!this.gone) this.herd.rise(a.id, 0, pet); });
    }
  }

  /** 새끼로 보았던 동물이 다 자란 것을 처음 보면 이야기 거리로 남긴다. */
  private remember() {
    for (const a of this.mine?.animals ?? []) {
      const key = `ranch.young.${a.id}`;
      if (this.young(a)) memory.put(key);
      else if (memory.has(key) && !memory.has(`ranch.grown.${a.id}`)) {
        memory.put(`ranch.grown.${a.id}`);
        moments.after('grown', () => ({ item: a.species }));
      }
    }
  }

  private async read() {
    this.pending = false;
    this.reading = true;
    const { revision } = this;
    try {
      const state = await ranchHall();
      if (this.gone || revision !== this.revision) return;
      if (state) this.sync(state);
      else {
        // 안 되면 간격만 늘려 가며(4초에서 1분까지) 다시 묻는다.
        this.pending = true;
        this.retry = performance.now() + Math.min(60000, 4000 * 2 ** this.failures++);
      }
    } finally {
      this.reading = false;
    }
  }

  /** 같은 맵의 누가 구역이나 동물을 바꿨다. */
  changed() {
    if (!this.pending) this.retry = performance.now() + 180 + Math.random() * 400;
    this.pending = true;
  }

  /** 서버에 한 가지를 맡긴다. 되면 undefined, 안 되면 보일 문구 */
  private async act(verb: RanchVerb, args: RanchArgs = {}): Promise<string | undefined> {
    if (this.busy || this.gone) return '잠시만요.';
    this.busy = true;
    ++this.revision;
    try {
      const state = await ranchDo(this.economy, verb, args);
      if (this.gone) return undefined;
      if (typeof state === 'string') {
        this.changed();
        return state;
      }
      this.done(verb, args, state);
      if (verb !== 'buy' && verb !== 'sell') this.session.sendRanch();
      return undefined;
    } finally {
      this.busy = false;
    }
  }

  /** 하고 난 뒤의 소리, 토스트, 움직임 */
  private done(verb: RanchVerb, args: RanchArgs, state: Hall) {
    const { result = {} } = state;
    const stock = this.state?.stock.goods ?? [];
    if (verb === 'gather' && result.drops) this.herd.fly(result.drops, this.body);
    this.sync(state);
    switch (verb) {
      case 'choose':
        ranchSound('hen');
        break;
      case 'adopt':
        ranchSound(args.species as RanchSpecies);
        break;
      case 'feed':
        ranchSound('pour');
        break;
      case 'water':
        orchardSound('water');
        break;
      case 'pet': {
        const w = args.animal ? this.herd.get(Number(args.animal)) : undefined;
        const species = w?.animal.species ?? this.mine?.animals[0]?.species;
        if (species) ranchSound(species);
        break;
      }
      case 'gather': {
        const sums = new Map<string, number>();
        for (const { item, count } of result.drops ?? []) sums.set(item, (sums.get(item) ?? 0) + count);
        if (sums.has('milk') || sums.has('goat_milk')) ranchSound('milk');
        else sound.play('pickup');
        this.toast([...sums].map(([item, n]) => `${goodsLabel(item)} +${n}`).join(', '));
        break;
      }
      case 'part':
      case 'sell':
        sound.play('buy');
        if (result.earned) this.toast('+' + goldText(result.earned));
        if (verb === 'sell') this.sold.push(...stock.filter((g) => this.ware(g.item) && (!args.item || g.item === args.item)).map(({ item, count }) => ({ item, count })));
        break;
      case 'buy':
      case 'expand':
        sound.play('buy');
    }
  }

  private async do({ verb, args = {} }: Pick<Todo, 'verb' | 'args'>) {
    if (this.busy) return;
    const error = await this.act(verb, args);
    if (error) this.toast(error);
    this.nextCheck = 0;
  }

  // ───────── 보리 ─────────

  /** 첫 이야기. 전에 본 사람에게는 장면이 없으므로 보통 대화를 연다. */
  async meet() {
    if (this.busy || this.gone) return;
    this.busy = true;
    let seen = { finished: false, shown: false };
    try {
      seen = await this.firstDay();
    } finally {
      this.busy = false;
    }
    if (this.gone || !seen.finished) return;
    this.met = true;
    memory.put(this.metKey);
    this.nextCheck = 0;
    if (!seen.shown) this.talk();
  }

  private ware(item: string) { return this.state!.stock.catalog.find((c) => c.id === item)?.kind === 'ranch'; }

  private wares() { return this.state!.stock.goods.some((g) => g.count > 0 && this.ware(g.item)); }

  /** 보리의 가게. 팔 것이 있으면 파는 쪽부터 연다. */
  open(tab?: ShopTab) {
    if (!this.state || this.store?.isOpen) return;
    this.sold = [];
    this.store = yardShop({
      title: '보리의 가판대',
      help: 'ranch',
      view: () => {
        const state = this.state!;
        const animals = this.mine?.animals ?? [];
        return {
          gold: toGold(state.gold),
          goods: state.stock.goods.filter((g) => this.ware(g.item)),
          rows: this.rows(state, animals),
          animals: animals.map((a) => ({
            id: a.id, name: a.name, price: a.price, line: `${this.young(a) ? '새끼' : '다 큼'} · +${a.bonus}%`,
            icon: (cell: HTMLElement) => void animalFace(cell, a.species, a.color, this.young(a), true),
          })),
        };
      },
      buy: (_id, count) => this.act('buy', { count }),
      sell: (item) => this.act('sell', item ? { item } : {}),
      part: (animal) => this.act('part', { animal }),
      closed: () => {
        if (this.sold.length) moments.sold('crop_sold', this.sold, { isOpen: false });
        this.sold = [];
        this.nextCheck = 0;
      },
    }, tab ?? (this.wares() ? 'sell' : 'buy'));
  }

  private rows({ me, shop }: Hall, animals: readonly Animal[]): ShopRow[] {
    const most = me.level * 4;
    const none = this.mine ? undefined : '구역 없음';
    const full = none ?? (animals.length >= most ? `${animals.length}/${most}` : undefined);
    return [
      { id: 'feed', name: '사료', icon: FEED_ART, price: shop.feed, counts: [10, 50, 100], line: `가방에 ${me.feed}개`, full: none },
      ...(shop.upgrade === null ? [] : [{ id: 'expand', name: '구역 넓히기', line: `동물 ${most}마리에서 ${most + 4}마리로`, icon: PEN_ART, price: shop.upgrade, full: none,
        next: (page: HTMLElement, done: () => void) => askForm(page, '구역을 넓힐까요?', `넓히기 ${goldText(shop.upgrade!)}`, () => this.act('expand', { level: me.level }), done) }]),
      ...shop.species.map((s): ShopRow => ({
        id: s.id,
        name: s.id === 'hen' ? '병아리' : `새끼 ${s.label}`,
        line: `${s.days}일 자람 · ${s.hours}시간마다 ${goodsLabel(s.good)} ${s.amount}개`,
        icon: (cell) => void animalFace(cell, s.id, 'a', true, true),
        price: s.price,
        full,
        next: (page, done) => adoptForm(page, {
          species: s.id, young: true, name: freeName(s.id, animals.map((a) => a.name)),
          submit: (color, name) => this.act('adopt', { species: s.id, color, name }),
        }, done),
      })),
    ];
  }

  // ───────── 할 일 ─────────

  /** 지금 할 수 있는 일들. 동물 하나에는 하나만: 거둘 것이 먼저다 */
  private list(): Todo[] {
    const { state, mine } = this;
    if (!state || !mine) return [];
    const s = SECTORS[mine.no - 1];
    const todos: Todo[] = [];
    if (this.hungry().length) todos.push({ id: 'feed', verb: 'feed', label: '사료 주기', icon: 'feed', x: s.trough.x + 0.5, y: s.trough.y });
    if (mine.animals.some((a) => this.due(a.waterAt))) todos.push({ id: 'water', verb: 'water', label: '물 주기', icon: 'water', ...s.water });
    for (const a of mine.animals) {
      const w = this.herd.get(a.id);
      if (!w) continue;
      const at = { x: w.pos.x, y: w.pos.y, args: { animal: a.id } };
      const next = this.next(a);
      if (next === 'gather') todos.push({ id: `a${a.id}`, verb: 'gather', label: `거두기 · ${a.name}`, icon: this.kind(a.species).good as MarkIcon, ...at });
      else if (next === 'pet') todos.push({ id: `a${a.id}`, verb: 'pet', label: `쓰다듬기 · ${a.name}`, icon: 'heart', ...at });
    }
    return todos;
  }

  /** 동물 하나에 지금 할 일. 처음 한 바퀴에서는 안내(yardGuide.ts)처럼 쓰다듬기가 먼저다 */
  private next(a: Animal): 'gather' | 'pet' | null {
    const pet = this.due(a.petAt);
    if (!a.mine) return pet ? 'pet' : null;
    if (this.due(a.readyAt) && !(pet && a.bonus < 3 && !this.state!.me.taught)) return 'gather';
    return pet ? 'pet' : null;
  }

  /** 지금 가진 사료로 먹일 수 있는 동물들 */
  private hungry() {
    const feed = this.state!.me.feed;
    return this.mine!.animals.filter((a) => this.due(a.feedAt) && this.kind(a.species).ration <= feed);
  }

  private refresh() {
    const { state, mine } = this;
    if (!state) return;
    this.todos = this.list();
    const step = ranchGuide(state, this.now(), this.met);
    showYardStep(step);
    const marks: TodoMark[] = [];
    const keeper = step?.target === 'keeper';
    const starved = !!mine && !this.hungry().length && mine.animals.some((a) => this.due(a.feedAt));
    const icon: MarkIcon | undefined = this.first ? 'star' : this.wares() ? 'coin' : starved ? 'feed' : undefined;
    if (icon || keeper) marks.push({ id: 'keeper', ...keeperAt, lift: 56, icon, guide: keeper });
    if (!mine && this.met) {
      const free = this.pens.pens.filter((p) => p.look === 'empty').map((p) => p.sector);
      const nearest = [...free].sort((a, b) => near(this.me, a.gate) - near(this.me, b.gate))[0];
      for (const s of free) marks.push({ id: `s${s.no}`, x: (s.x0 + s.x1) / 2, y: (s.y0 + s.y1) / 2, lift: 4, icon: 'flag', guide: s === nearest && step?.target === 'sector' });
    }
    // 넷까지는 말풍선이고, 더 많으면 동물을 가리지 않게 작은 그림만 띄운다.
    const bare = !!mine && mine.animals.length > 4;
    let pointed = false;
    for (const t of this.todos) {
      const animal = t.id[0] === 'a' ? Number(t.id.slice(1)) : 0;
      const guide: boolean = !pointed && !!step && (animal ? step.target === 'animal' : step.target === (t.id === 'feed' ? 'trough' : t.id));
      pointed ||= guide;
      const w = animal ? this.herd.get(animal)! : undefined;
      const star = w && this.herd.isFresh(animal) && t.verb === 'pet';
      marks.push({ id: t.id, x: t.x, y: t.y, lift: w ? this.herd.height(w) + 5 : t.id === 'feed' ? 24 : 18, icon: star ? 'star' : t.icon, guide, bare: bare && !!w });
    }
    for (const w of this.herd.all) {
      if (w.animal.mine && this.herd.isFresh(w.animal.id) && !this.todos.some((t) => t.id === `a${w.animal.id}`)) {
        marks.push({ id: `a${w.animal.id}`, x: w.pos.x, y: w.pos.y, lift: this.herd.height(w) + 5, icon: 'star', bare });
      }
    }
    this.marks.set(marks);
    this.show();
  }

  // ───────── 앞마당의 밤손님(nightHerd.ts) ─────────

  private guestActions(friend: Friend): YardAction[] {
    const actions: YardAction[] = [];
    const fruits = this.state!.stock.goods.filter((g) => {
      const kind = this.state!.stock.catalog.find((c) => c.id === g.item)?.kind;
      return g.count > 0 && (kind === 'night' || (kind === 'orchard' && g.item !== 'honey'));
    });
    if (fruits.length) actions.push(['열매 주기', () => { this.window = pickFruit('열매 주기', fruits, (item) => void this.treat(friend, item)); }]);
    actions.push(['이름 짓기', () => {
      this.window = openPetRename(document.getElementById('hud')!, friend.name ?? friend.label, async (name) => {
        const error = await nightBook.rename(friend.guest, name);
        if (error === null) {
          this.session.sendRanch();
          this.nextCheck = 0;
        }
        return error === false ? BAD_NAME : error;
      }, '이름 짓기', '짓기');
    }]);
    actions.push(['살펴보기', () => this.tags.say(this.session.profile.id, '다른 열매를 먹으면 모습이 달라질지도..?')]);
    return actions;
  }

  private async treat({ guest }: Friend, item: string) {
    if (this.busy) return;
    this.busy = true;
    const error = await nightBook.feed(guest, item);
    this.busy = false;
    if (this.gone) return;
    if (error) {
      this.toast(error);
      this.changed();
      return;
    }
    const good = this.state!.stock.goods.find((g) => g.item === item);
    if (good) goodsLeft(item, --good.count);
    this.guests?.eat(guest);
    orchardSound('drop');
    this.session.sendRanch();
    this.nextCheck = 0;
  }

  /** 곁 안내 창: 선 구역의 이름과 지금 할 수 있는 단추만. 걷는 동안에는 숨긴다 */
  private show() {
    const { state } = this;
    const still = this.can && this.scene.time.now - this.stoodAt > 160;
    const guest = still ? this.guests?.near(this.me) : undefined;
    if (state && guest) { this.panel.show(guest.name ?? guest.label, '', this.guestActions(guest)); return; }
    const s = still ? sectorNear(this.me.x, this.me.y) : undefined;
    const pen = s && this.pens.pens[s.no - 1];
    if (!state || !s || !pen) { this.panel.hide(); return; }
    if (pen.look === 'empty') {
      this.panel.show('빈 구역', '', this.mine || !this.met ? [] : [['여기로 정하기', () => this.choose(s)]]);
      return;
    }
    if (pen.look === 'other') { this.panel.show(pen.name); return; }
    const count = (verb: RanchVerb) => this.todos.filter((t) => t.verb === verb).length;
    const pets = this.mine!.animals.filter((a) => this.due(a.petAt)).length;
    const actions: YardAction[] = [];
    if (count('feed')) actions.push(['사료 주기', () => void this.do({ verb: 'feed' })]);
    if (count('water')) actions.push(['물 주기', () => void this.do({ verb: 'water' })]);
    if (pets) actions.push([`쓰다듬기 ${pets}`, () => void this.do({ verb: 'pet' })]);
    if (count('gather')) actions.push([`거두기 ${count('gather')}`, () => void this.do({ verb: 'gather' })]);
    this.panel.show('내 구역', `동물 ${this.mine!.animals.length}/${state.me.level * 4} · 사료 ${state.me.feed}`, actions);
  }

  /** 빈 구역을 내 것으로. 전에 구역이 있던 사람은 데리고 있던 동물이 그대로 온다. */
  private choose(s: Sector) {
    if (this.window?.isOpen || this.busy || this.mine) return;
    if (this.state!.me.owned) { void this.do({ verb: 'choose', args: { sector: s.no } }); return; }
    this.window = firstHenWindow({
      species: 'hen', young: false, name: freeName('hen', []),
      submit: (color, name) => this.act('choose', { sector: s.no, color, name }),
    });
  }

  private info(w: Walker) {
    if (this.window?.isOpen) return;
    const a = w.animal;
    const now = this.now();
    const young = this.young(a);
    const { good } = this.kind(a.species);
    this.window = animalWindow({
      name: a.name, species: a.species, color: a.color, young,
      lines: [
        young ? `새끼 · ${dayText(Date.parse(a.grownAt), now)} 다 자람` : '다 큼',
        `정성 +${a.bonus}%`,
        `지금 팔면 ${goldText(a.price)}`,
        ...(!young && a.readyAt ? [`${goodsLabel(good)} · ${later(Date.parse(a.readyAt) - now)}`] : []),
      ],
      rename: (name) => this.act('rename', { animal: a.id, name }),
    });
  }

  /** 동물 하나를 눌렀다: 거두기, 쓰다듬기, 할 일이 없으면 내 동물은 작은 창 */
  private touch(w: Walker) {
    const a = w.animal;
    this.herd.seen(a.id);
    this.nextCheck = 0;
    const verb = this.next(a);
    if (verb) void this.do({ verb, args: { animal: a.id } });
    else if (a.mine) this.info(w);
    return true;
  }

  private closest(me: Tile): Todo | null {
    const { mine } = this;
    if (!mine || !reach(me, SECTORS[mine.no - 1])) return null;
    let best: Todo | null = null;
    let least = Infinity;
    for (const t of this.todos) {
      const w = t.id[0] === 'a' ? this.herd.get(Number(t.id.slice(1))) : undefined;
      const at = w?.pos ?? t;
      const far = Math.hypot(at.x - me.x, at.y - me.y);
      if (far < least) { least = far; best = t; }
    }
    return best;
  }

  private vacant(me: Tile) {
    const s = !this.mine && this.met ? sectorNear(me.x, me.y) : undefined;
    return s && this.pens.pens[s.no - 1].look === 'empty' ? s : undefined;
  }

  hint(me: Tile) {
    const guest = this.state && this.guests?.near(me);
    if (guest) return this.guestActions(guest)[0][0];
    return this.closest(me)?.label ?? (this.vacant(me) ? '여기로 정하기' : null);
  }

  /** F: 가장 가까운 할 일 하나 */
  key(me: Tile) {
    if (this.busy) return false;
    const guest = this.state && this.guests?.near(me);
    if (guest) { this.guestActions(guest)[0][1](); return true; }
    const t = this.closest(me);
    if (t) {
      if (t.id[0] === 'a') this.herd.seen(Number(t.id.slice(1)));
      void this.do(t);
      return true;
    }
    const s = this.vacant(me);
    if (s) this.choose(s);
    return !!s;
  }

  /** 그림이나 표시를 눌렀다. 손이 닿지 않으면 false를 주어 그쪽으로 걸어가게 한다. */
  click(me: Tile, wx: number, wy: number) {
    if (!this.state) return false;
    const mark = this.marks.at(wx, wy);
    const stand = tileCenter(STAND.x, STAND.y + 0.5);
    if (mark === 'keeper' || (Math.abs(wx - stand.x) < 26 && wy < stand.y + 10 && wy > stand.y - 46)) {
      if (near(me, keeperAt) > STAND_REACH) return false;
      if (this.first) void this.meet();
      else this.open();
      return true;
    }
    const guest = mark ? undefined : this.guests?.at(wx, wy);
    // 곁의 손님을 누르면 창이 이미 떠 있다. 멀면 그쪽으로 걸어간다.
    if (guest) return near(me, guest) <= 2;
    const w = (mark?.[0] === 'a' ? this.herd.get(Number(mark.slice(1))) : undefined) ?? (mark ? undefined : this.herd.at(wx, wy));
    if (w) return reach(me, w.sector) && this.touch(w);
    const { gx, gy } = worldToGrid(wx, wy);
    const hit = (at: { x: number; y: number }, wide: number) => {
      const c = tileCenter(at.x + wide / 2, at.y);
      return Math.abs(wx - c.x) < (wide ? 24 : 16) && wy < c.y + 9 && wy > c.y - 24;
    };
    const own = this.mine && SECTORS[this.mine.no - 1];
    if (own && reach(me, own)) {
      const t = this.todos.find((o) => o.id === mark) ?? this.todos.find((o) => (o.id === 'feed' && hit(own.trough, 1)) || (o.id === 'water' && hit(own.water, 0)));
      if (t) { void this.do(t); return true; }
      if (hit(own.trough, 1) && !this.state.me.feed && this.mine!.animals.some((a) => this.due(a.feedAt))) {
        this.toast('사료가 없어요.');
        return true;
      }
    }
    const s = !this.mine && this.met ? SECTORS.find((o) => mark === `s${o.no}` || (gx >= o.x0 && gx < o.x1 + 1 && gy >= o.y0 && gy < o.y1 + 1)) : undefined;
    if (!s || this.pens.pens[s.no - 1].look !== 'empty' || !reach(me, s)) return false;
    this.choose(s);
    return true;
  }

  // ───────── 매 프레임 ─────────

  update(time: number, me: Tile, can: boolean) {
    const now = Date.now();
    if (!this.reading && !this.busy && ((this.pending && performance.now() >= this.retry) || (this.rereadAt && now >= this.rereadAt))) {
      this.retry = performance.now() + 4000;
      this.rereadAt = now + REREAD_MS;
      void this.read();
    }
    const moved = me.x !== this.me.x || me.y !== this.me.y;
    if (moved || can !== this.can) {
      this.me = { x: me.x, y: me.y };
      this.can = can;
      this.stoodAt = this.scene.time.now;
      this.nextCheck = Math.min(this.nextCheck, now + 180);
      if (moved && !this.mine) this.nextCheck = 0;
      if (!can) this.panel.hide();
    }
    if (now >= this.nextCheck) {
      // 멈춰 선 뒤에 안내 창이 뜨도록 한 번 더 본다.
      this.nextCheck = now + (this.scene.time.now - this.stoodAt > 160 ? CHECK_MS : 180);
      this.refresh();
    }
    this.guests?.update(time, this.now(), me);
    if (this.herd.update(time, this.now(), me)) {
      for (const w of this.herd.all) if (w.animal.mine) this.marks.move(`a${w.animal.id}`, w.pos.x, w.pos.y);
    }
  }

  place(place: (tag: string, x: number, y: number) => void) {
    this.pens.place(place);
    this.guests?.place(place);
  }

  relayout() { this.pens.relayout(); }

  destroy() {
    this.gone = true;
    showYardStep(null);
    this.marks.destroy();
    this.panel.destroy();
    this.herd.destroy();
    this.guests?.destroy();
    this.pens.destroy();
    if (this.window?.isOpen) this.window.close();
    if (this.store?.isOpen) this.store.close();
  }
}
