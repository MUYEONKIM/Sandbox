import { tripAgain, tripBlow, tripBrand, tripBrands, tripCalls, tripCanItem, tripCanUse, tripEcho, tripEchoes, tripFallen, tripFoes, tripFull, tripGales, tripGlow, tripGrow, tripGust, tripHeat, tripHeats, tripHits, tripHolds, tripLights, tripLinks, tripMost, tripNextWind, tripPlay, tripPower, tripPress, tripPressed, tripReach, tripRewinds, tripRage, tripSand, tripScale, tripSips, tripSipsBy, tripSkill, tripSky, tripStorm, tripStrike, tripUp, tripWarm, type TripEvent, type TripFoe, type TripMove, type TripRules, type TripState } from '../../game/tripRules';
import { openTrip, quitTrip, sendTrip, startTrip, TripError, type TripBook, type TripRunRow, type TripTeam, type TripWords } from '../../net/trip';
import { plainMoves, plainOpen, type PlainBook, type PlainMe } from '../../net/plains';

/**
 * 동료 원정의 판 하나: 화면은 여기에만 묻고 고른 것을 여기에 말한다.
 * 고른 것은 화면 규칙(tripRules.ts)으로 바로 적용해 기다림 없이 보이고, 순서대로 모아 서버에 보낸다. 서버는 같은 규칙으로 다시 세어 저장한다.
 * - 한 차례 안의 기술은 조금 모아 보내고(ACT_WAIT_MS), 차례 마치기와 길, 챙기기는 바로 보낸다. 한 번에 한 묶음만 간다.
 * - 끊기면 모아 두었다가 다시 보낸다. 같은 묶음을 두 번 보내도 서버가 한 번만 적용한다.
 * - 평원의 전투 하나도 같은 길로 보낸다(TripRun.plain). 이기거나 지면 바로 끝나고, 그 뒤의 여정은 settled가 준다.
 * - 갈림길 한 판의 전투도 같은 길로 보낸다(TripRun.along, 보내고 다시 받는 곳은 journey.ts가 준다).
 * - 서버의 모습과 다르거나 서버가 거절하면(다른 기기에서 이어 했거나, 값이 바뀌었거나) 서버의 것으로 다시 연다(onReset).
 */
const ACT_WAIT_MS = 1500;
const RETRY_MS = [1000, 2000, 4000, 8000];
const MAX_BATCH = 60;
/** 방금 닫은 창이 마저 보내는 것. 다시 열 때 이것이 끝난 뒤의 판을 받는다 */
let leaving: Promise<void> = Promise.resolve();

/** 열쇠 차례와 상관없이 같은지 */
export function sameState(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || !a || !b || Array.isArray(a) !== Array.isArray(b)) return false;
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every((k) => sameState((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]));
}

/** 전투를 다른 곳으로 보낼 때: 고른 것을 보내기와 서버의 것을 다시 받기 */
export interface TripLine {
  send: (id: string, after: number, picks: readonly string[]) => Promise<TripRunRow>;
  open: () => Promise<TripBook | null>;
}
export type TripResult = { gains: Record<string, number>; team: TripTeam | null; fresh: boolean } | null;

export class TripRun {
  rules: TripRules;
  words: TripWords;
  teams: TripTeam[];
  state: TripState | null = null;
  /** 지금 싸움, 또는 막 끝난 싸움(움직임을 다 보일 때까지 남겨 둠) */
  fight: TripState['fight'] = null;
  /** 한 차례 안의 기술을 모아 보내려고 기다리는 동안(ms) */
  gather = ACT_WAIT_MS;
  over: 'win' | 'lose' | null = null;
  /** 서버의 것으로 다시 열었다: 화면을 처음부터 그린다 */
  onReset: () => void = () => undefined;
  /** 보내지 못하고 있는지가 바뀌었다 */
  onLink: (down: boolean) => void = () => undefined;

  private id = '';
  /** 서버가 받은 수 */
  private count = 0;
  private queue: string[] = [];
  private timer = 0;
  private sending: Promise<void> | null = null;
  private fails = 0;
  private closed = false;
  private row: TripRunRow | null = null;
  /** 평원의 전투면 true. after는 전투가 끝난 뒤 서버가 준 여정 */
  plain = false;
  private after: PlainMe | null = null;
  /** 평원의 전투가 있는 지역(하나뿐이면 없다) */
  private region: string | undefined;
  /** 갈림길의 전투면 있다 */
  private road: TripLine | null = null;

  constructor(book: TripBook) {
    this.rules = book.rules;
    this.words = book.words;
    this.teams = book.teams;
    if (book.run) this.adopt(book.run);
  }

  static async open() {
    await leaving;
    const book = await openTrip();
    return book && new TripRun(book);
  }

  /** 평원에서 하고 있는 전투(book.me.fight). 막 닿은 전투면 plainMeet이 준 run과 rules를 book에 넣어 부른다 */
  static plain(book: PlainBook) {
    if (!book.me.fight) throw new Error('전투가 없습니다');
    const run = new TripRun({ rules: book.rules, words: book.words, run: book.me.fight.run, teams: [] });
    run.plain = true;
    const map = book.me.fight.spot.split(':')[0];
    run.region = book.regions?.find((g) => g.maps.includes(map))?.id;
    return run;
  }
  /** 갈림길 한 판의 전투. 이기거나 지면 바로 끝나고, 그 뒤의 판은 Journey.settle이 준다 */
  static along(book: TripBook, region: string, road: TripLine) {
    const run = new TripRun(book);
    run.plain = true;
    run.region = region;
    run.road = road;
    return run;
  }
  /** 평원의 전투가 끝난 뒤의 여정(오른 친밀도는 gains). 아직 받지 못했으면 null */
  async settled(): Promise<PlainMe | null> {
    await this.flush();
    return this.after;
  }
  /** 평원에서 군주를 이긴 때 사람마다 오른 친밀도 */
  get gains(): Record<string, number> {
    return this.row?.gains ?? {};
  }

  private adopt(row: TripRunRow) {
    this.row = row;
    this.id = row.id;
    this.count = row.count;
    this.queue = [];
    this.state = row.status === 'on' ? structuredClone(row.state) : null;
    this.fight = this.state?.fight ?? null;
    this.over = null;
  }

  /** 서버가 받은 수가 있는지(막 닿은 전투면 false) */
  get moved() {
    return this.count > 0;
  }
  /** 응답이 올 때까지 보내는 중인 묶음도 줄에 남아 있다. */
  get pending() {
    return this.queue.length > 0;
  }
  /** 하고 있는 판 */
  get s(): TripState {
    if (!this.state) throw new Error('판이 없습니다');
    return this.state;
  }

  // ── 묻기 ──
  skill(id: string) {
    return tripSkill(this.rules, this.state, id);
  }
  canUse(id: string) {
    return !this.over && tripCanUse(this.rules, this.s, id);
  }
  /** 전투에서 쓰는 아이템(평원에만 있다)과 남은 수 */
  items() {
    return this.state?.items ? (this.rules.items ?? []) : [];
  }
  left(id: string) {
    return this.state?.items?.[id] ?? 0;
  }
  canItem(id: string, at?: string) {
    return !this.over && tripCanItem(this.rules, this.s, id, at);
  }
  gift(id: string) {
    return this.rules.gifts.find((g) => g.id === id)!;
  }
  /** 이 기술에 고른 갈래(표시, 이름, 큰 강화인지). 고르지 않았으면 undefined */
  forkOf(skill: string) {
    return this.state?.gifts.map((id) => this.gift(id)).find((g) => g?.fork && g.skill === skill);
  }
  up() {
    return tripUp(this.s);
  }
  /** 서 있는 적들의 번호 */
  foes() {
    return tripFoes(this.s).map((x) => x.i);
  }
  /** 고른 하나를 때리는 기술이 닿는 적들의 번호(물속에 있는 적은 빠진다) */
  reach() {
    return tripReach(this.s).map((x) => x.i);
  }
  /** 이번과 다음 차례의 바람(다음은 적이 예고한 것까지). 바람이 없는 판이면 null */
  wind() {
    const s = this.state;
    return s?.fight?.wind ? { now: s.fight.wind, next: tripNextWind(this.rules, s), pct: this.rules.steps[s.step].wind ?? 0 } : null;
  }
  /** 우리 피해 n에 이번 차례의 바람과 수압을 셈한 값 */
  gust(n: number) {
    return this.state ? tripWarm(this.rules, this.state, tripPressed(this.state, tripGust(this.rules, this.state, n, 'tail'))) : n;
  }
  /** 수압: 이번 차례, 다음 차례, 적이 예고한 deepen까지 셈한 다음 차례, 끝(모두 늘어나는 백분율)과 올리게 될 적들. 수압이 없는 판이면 null */
  press() {
    return this.state ? tripPress(this.rules, this.state) : null;
  }
  /** 낙인: 이번 차례에 찍혀 있는 사람, 지금 차례를 마치면 찍힐 사람, 사람마다 이번 차례에 준 피해. 찍히지 않는 판이면 null */
  brand() {
    return this.state ? tripBrand(this.rules, this.state) : null;
  }
  /** 이 기술을 지금 쓰고 차례를 마치면 낙인이 찍힐 사람. sure가 false면 맞는 곳에 따라 달라질 수 있다. 쓸 수 없거나 그것으로 이기면 null */
  brands(id: string, at?: string) {
    return this.state ? tripBrands(this.rules, this.state, id, at) : null;
  }
  /** 모래늪: 지금 빠져 있는 사람들, 지금 차례를 마치면 빠져 있을 사람들, 적이 파묻을 사람, 더 드는 기력. 모래늪이 없는 판이면 null. 기술의 기력은 skill(id).cost가 이미 더한 값이다 */
  sand() {
    return this.state ? tripSand(this.rules, this.state) : null;
  }
  /** 흡혈: 서 있는 적마다 지금 차례를 마치면 되찾을 양 { i, n, full, lost, big }. 기술을 주면 그것을 (at에게) 쓴 다음의 값이고, 미리 알 수 없으면 null. 흡혈이 없는 판이면 null */
  sips(id?: string, at?: string) {
    if (!this.state) return null;
    return id ? tripSipsBy(this.rules, this.state, id, at) : tripSips(this.rules, this.state);
  }
  /** 역린: 지금 비늘이 벌어진 적, 다음에 벌어질 적(없으면 null), 더 드는 백분율, 성난 공격의 백분율, 몸을 말 적들. 역린이 없는 판이면 null. 벌어진 비늘을 칠 때의 피해는 strike가 이미 더한 값이다 */
  scale() {
    return this.state ? tripScale(this.rules, this.state) : null;
  }
  /** 이 적이 성나 있는지, 이번 공격 한 번의 세기와 성이 났을 때의 세기. 역린이 없는 판이면 null */
  rage(foe: TripFoe) {
    return this.state ? tripRage(this.rules, this.state, foe) : null;
  }
  /** 열기: 칸, 터질지, 터지면 저마다 얼마나 다치는지. 기술을 주면 그것을 쓴 뒤의 것(쓸 수 없거나 그것으로 이기면 null). 열기가 없는 판이면 null */
  heat(id?: string, at?: string) {
    if (!this.state) return null;
    return id ? tripHeats(this.rules, this.state, id, at) : tripHeat(this.rules, this.state);
  }
  /** i번 적에게 모인 빛과 아직 남기지 않은 사람. 겹빛이 없는 판이면 null */
  glow(i: number) {
    const foe = this.state?.fight?.foes[i];
    return foe ? tripGlow(this.rules, this.state!, foe) : null;
  }
  /** 낙뢰: 모이기까지 남은 차례와, 모였으면 누구에게 얼마가 떨어지고 막으면 어디로 얼마가 튕기는지. 치지 않는 판이면 null */
  storm() {
    return this.state ? tripStorm(this.rules, this.state) : null;
  }
  /** 이 기술을 쓰면 낙뢰를 막게 되는지 */
  holds(id: string, at?: string) {
    return !!this.state && tripHolds(this.rules, this.state, id, at);
  }
  /** 하늘: 이번 별자리와 켜진 수, 다 이으면 들 피해, 떨어지는 별. 별자리가 뜨지 않는 판이면 null */
  sky() {
    return this.state ? tripSky(this.rules, this.state) : null;
  }
  /** 이 기술의 명령. 별자리가 뜨지 않는 판이면 null */
  act(id: string) {
    return this.rules.acts?.[id] ?? null;
  }
  /** 이 기술을 쓰면 켜질 별과 그것으로 다 이어지는지. 켜지지 않으면 null */
  lights(id: string) {
    return this.state ? tripLights(this.rules, this.state, id) : null;
  }
  /** 이 기술로 다 이어질 때 적마다 들 별빛과 튼 별이 갈 곳. 이어지지 않으면 null */
  links(id: string, at?: string) {
    return this.state ? tripLinks(this.rules, this.state, id, at) : null;
  }
  /** 이번 차례 끝에 되감길 것들과 돌아갈 체력 */
  rewinds() {
    return this.state ? tripRewinds(this.rules, this.state) : [];
  }
  /** 메아리: 지금 차례 끝에 울릴 것. 울리는 판이 아니면 null, 이번 차례에 쓴 명령이 없으면 last가 null */
  echo() {
    return this.state ? tripEcho(this.rules, this.state) : null;
  }
  /** 이 기술을 지금 쓰고 차례를 마치면 울릴 것. 쓸 수 없거나 그것으로 이기면 null */
  echoes(id: string, at?: string) {
    return this.state ? tripEchoes(this.rules, this.state, id, at) : null;
  }
  /** i번 적의 찬 칸과 방전으로 가장 크게 맞을 피해. 충전하지 않는 적이면 null */
  charge(i: number) {
    const foe = this.state?.fight?.foes[i];
    const max = foe && this.rules.foes[foe.kind].charge;
    return max ? { n: foe.charge ?? 0, max, full: tripFull(this.rules, foe), dmg: tripMost(this.rules, this.s, tripPower(this.rules, this.s, foe, true), true) } : null;
  }
  /** 그 기술로 i번 적을 때리면 한 번마다 들어갈 피해(방패는 빼지 않음)와 그것으로 일어날 일 */
  strike(id: string, i: number) {
    return tripStrike(this.rules, this.s, id, i);
  }
  /** 할 것이 없는 call, gale, harden, veil, comet, rewind, deepen은 힘 올리기로, 갓 갈라진 적과 되풀이할 것이 없는 echo와 낙인이 없는 verdict는 still로 보인다 */
  moveOf(foe: TripFoe): TripMove {
    const m = this.rules.foes[foe.kind].moves[foe.move];
    if (foe.born) return { t: 'still' };
    if (tripFull(this.rules, foe) && !foe.broken) return { t: 'discharge' };
    if (m.t === 'echo') {
      const was = tripAgain(this.rules, foe);
      return was ? { t: 'echo', as: was.t as 'hit' | 'big' | 'all', hits: was.hits ?? 1 } : { t: 'still' };
    }
    if (m.t === 'drum' && this.state && tripFoes(this.state).length === 1) return { t: 'up', n: tripGrow(this.rules, this.state, m.n ?? 0) };
    if (m.t === 'comet' || (m.t === 'rewind' && m.ally)) {
      const s = this.state;
      return !s || (m.t === 'comet' ? tripCalls(this.rules, s, foe) : tripFoes(s).length > 1) ? m : { t: 'up', n: tripGrow(this.rules, s, m.up ?? 0) };
    }
    if (m.t === 'veil') {
      const s = this.state;
      return !s || !foe.veil || (m.all && tripFoes(s).some((x) => !x.f.veil)) ? m : { t: 'up', n: tripGrow(this.rules, s, m.up ?? 0) };
    }
    if (m.t === 'verdict') return foe.at ? m : { t: 'still' };
    if (m.t === 'deepen') {
      const s = this.state;
      return !s || foe.broken || tripPress(this.rules, s)?.by.some((i) => s.fight!.foes[i] === foe) ? m : { t: 'up', n: tripGrow(this.rules, s, m.up ?? 0) };
    }
    if (m.t === 'gale' || m.t === 'harden') {
      const { crust } = this.rules.foes[foe.kind];
      if (!this.state || (m.t === 'gale' && tripGales(this.rules, this.state, foe))) return m;
      return m.t === 'harden' && crust && !foe.crust ? { t: 'harden', n: tripGrow(this.rules, this.state, crust) } : { t: 'up', n: tripGrow(this.rules, this.state, m.up ?? 0) };
    }
    if (m.t === 'call') return this.state && !tripFallen(this.rules, this.state).length ? { t: 'up', n: tripGrow(this.rules, this.state, m.up ?? 0) } : m;
    if (m.t === 'stoke') return m; // 불을 돋우는 칸 수는 힘과 무관하다
    if (m.hits !== undefined && tripHits(this.rules, foe) !== m.hits) return { ...m, hits: tripHits(this.rules, foe) };
    if (!this.plain || !this.state || (m.n === undefined && m.t !== 'guard')) return m;
    return m.t === 'guard' ? { ...m, shield: tripGrow(this.rules, this.state, m.shield ?? 0) } : { ...m, n: tripGrow(this.rules, this.state, m.n ?? 0) };
  }
  /** 한 번에 한 사람이 받을 피해. 모두 공격은 서 있는 사람 가운데 가장 큰 수, 번개는 젖은 것까지 센다. */
  power(foe: TripFoe, who?: string) {
    const full = tripFull(this.rules, foe);
    const { t } = this.rules.foes[foe.kind].moves[foe.move];
    if ((t === 'comet' && this.moveOf(foe).t === 'up') || (t === 'verdict' && !foe.at)) return 0;
    const p = who && this.state?.party.find((q) => q.id === who);
    if (p && (foe.dmg || full)) return tripBlow(this.rules, this.state!, foe, p);
    if (!this.state || (!foe.dmg && !full)) return 0;
    const n = tripPower(this.rules, this.state, foe);
    const all = full || t === 'all' || t === 'comet' || (t === 'echo' && this.moveOf(foe).as === 'all');
    return all ? tripMost(this.rules, this.state, n, full || this.rules.foes[foe.kind].moves[foe.move].volt) : n;
  }
  line(who: string, slot: 'cry' | 'boss' | 'won' | 'lost' | 'again' | `pair_${string}`) {
    const lines = this.words.lines[who];
    const list = (slot === 'boss' && this.region ? lines?.[`boss_${this.region}`] : undefined) ?? lines?.[slot] ?? [];
    return list[Math.floor(Math.random() * list.length)] ?? '';
  }
  meeting() {
    const { id, who } = this.s.event!;
    const w = this.words.events[id];
    return { who, say: w[this.words.tones[who] ?? 'yo'], a: w.a, b: w.b, got: w.got, passed: w.passed };
  }
  /** 쉼터에서 그 사람이 할 이야기. 한 판에 한 사람마다 하나씩 이어지고, 다 들은 뒤에는 처음부터 다시 듣는다 */
  tale(who: string) {
    const list = this.words.tales[who] ?? [];
    if (this.s.told.includes(who) || !list.length) return { say: this.line(who, 'again'), replies: [] };
    return list[this.s.tales[who] % list.length];
  }

  // ── 하기 ──
  async start(companions: readonly string[]) {
    this.adopt(await startTrip(companions));
  }

  /** 고른 것 하나. 화면이 차례로 보여 줄 일을 돌려준다 */
  play(move: string): TripEvent[] {
    const ev = tripPlay(this.rules, this.s, move);
    this.queue.push(move);
    if (this.s.fight) this.fight = this.s.fight;
    if (move.startsWith('w:')) this.over = null;
    for (const e of ev) if (e.e === 'win' || e.e === 'lose') this.over = e.e;
    this.later(/^[ai]:/.test(move) && !this.over ? this.gather : 0);
    return ev;
  }

  private later(ms: number) {
    if (this.sending) return;
    clearTimeout(this.timer);
    this.timer = window.setTimeout(() => void this.flush(), ms);
  }

  /** 모아 둔 것을 보낸다(이미 보내는 중이면 그것을 기다린다) */
  flush(): Promise<void> {
    if (this.sending) return this.sending;
    clearTimeout(this.timer);
    if (!this.queue.length || !this.state) return Promise.resolve();
    this.sending = this.send().finally(() => {
      this.sending = null;
      if (this.queue.length && !(this.closed && this.fails)) this.later(this.fails ? RETRY_MS[Math.min(this.fails, RETRY_MS.length) - 1] : 0);
    });
    return this.sending;
  }

  private async send() {
    const batch = this.queue.slice(0, MAX_BATCH);
    const whole = batch.length === this.queue.length;
    const mine = whole ? structuredClone(this.state) : null;
    const id = this.id;
    try {
      const { row, me } = this.road ? { row: await this.road.send(id, this.count, batch), me: null } : this.plain ? await plainMoves(id, this.count, batch) : { row: await sendTrip(id, this.count, batch), me: null };
      if (id !== this.id) return;
      this.after = me;
      this.queue.splice(0, batch.length);
      this.count = row.count;
      this.row = row;
      this.link(0);
      if (mine && !sameState(mine, row.state)) await this.reopen();
    } catch (e) {
      if (id !== this.id) return;
      if (e instanceof TripError && e.message !== 'failed') await this.reopen();
      else this.link(this.fails + 1);
    }
  }

  private link(fails: number) {
    const was = this.fails > 0;
    this.fails = fails;
    if (was !== fails > 0 && !this.closed) this.onLink(fails > 0);
  }

  /** 서버의 판과 값으로 다시 시작한다 */
  async reopen() {
    if (this.closed) {
      // 닫힌 뒤에 거절된 수는 버린다. 두면 쉬지 않고 다시 보낸다
      this.queue = [];
      return;
    }
    try {
      const plain = this.plain && !this.road ? await plainOpen() : null;
      const book = this.road ? await this.road.open() : this.plain ? plain && { rules: plain.rules, words: plain.words, run: plain.me.fight?.run ?? null, teams: [] } : await openTrip();
      if (this.closed) return;
      this.after = plain && !plain.me.fight ? plain.me : null;
      this.queue = [];
      this.state = null;
      if (book) {
        this.rules = book.rules;
        this.words = book.words;
        this.teams = book.teams;
        if (book.run) this.adopt(book.run);
      }
      this.onReset();
    } catch {
      this.link(this.fails + 1);
    }
  }

  /** 끝난 판의 결과를 서버에서 받는다. 아직 받지 못했으면(끊김) null */
  async result(): Promise<TripResult> {
    await this.flush();
    if (this.queue.length || !this.row || this.row.status === 'on') return null;
    const [, a, b] = this.s.party.map((p) => p.id);
    const turns = this.s.turns;
    let team = this.teams.find((t) => t.a === a && t.b === b) ?? null;
    const fresh = this.row.status === 'won' && (!team || turns < team.best);
    if (this.row.status === 'won') {
      const next = { a, b, clears: (team?.clears ?? 0) + 1, best: team ? Math.min(team.best, turns) : turns };
      this.teams = [...this.teams.filter((t) => t !== team), next];
      team = next;
    }
    return { gains: this.row.gains, team, fresh };
  }

  /** 하던 판을 그만둔다 */
  async quit() {
    await this.sending;
    this.queue = [];
    await quitTrip(this.id);
    this.state = null;
  }

  /** 끝난 판을 치우고 다시 고를 수 있게 한다 */
  clear() {
    this.state = null;
    this.fight = null;
  }

  /** 창을 닫는다: 남은 것을 마저 보낸다 */
  close() {
    this.closed = true;
    // 보내는 중인 묶음이 있으면 그 뒤에 남은 것까지
    leaving = this.flush().then(() => (this.fails ? undefined : this.flush()));
  }
}
