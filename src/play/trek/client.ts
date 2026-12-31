import { refreshHunt } from '../../game/landmarkGuests/route';
import { TripError, type TripWords } from '../../net/trip';
import { heroOpen, heroPromote, type RunOdd } from '../../net/run';
import {
  trekDone, trekGo, trekLord, trekMoves, trekOdd, trekOpen, trekQuit, trekReroll, trekStart, trekTake,
  type TrekAnswer, type TrekBar, type TrekBest, type TrekBook, type TrekOwned, type TrekView,
} from '../../net/trek';
import type { TripRules } from '../../game/tripRules';
import { TripRun } from '../trip/run';

/** 등급을 올린 뒤: 오른 다음의 단계와 그 단계에서 새로 배운 것의 이름 */
export interface TrekRise {
  level: number;
  opened: string[];
}

const RETRY_MS = [1000, 2000, 4000, 8000];
/** 서버의 판이 내가 아는 것과 다르다는 거절: 다시 받아야 한다 */
const STALE = ['out of step', 'run over', 'no run', 'not now', 'no gift', 'bad node', 'already on', 'no reroll', 'bad party'];

/**
 * 깊은 원정 한 판(서버 trek_*, net/trek.ts). 화면은 여기에 고른 것을 말하고, 늘 마지막에 받은 run을 그린다. 차례와 다시 보내기는 갈림길의 journey.ts와 같다.
 * - 부름은 하나씩 차례로 간다. 끊기면 닿을 때까지 같은 것을 다시 보낸다(서버가 한 번만 적용한다).
 * - 서버가 거절하면 서버의 것으로 다시 받고 onReset을 부른 뒤 TripError를 던진다.
 * - 전투 안에서 고른 것은 TripRun이 모아 보낸다(fight). 전투가 끝나면 settle로 돌아온다.
 */
export class Trek {
  run: TrekView | null;
  rules: TripRules;
  words: TripWords;
  lands: TrekBook['lands'];
  best: TrekBest | null;
  owned: Record<string, TrekOwned>;
  bars: TrekBar[];
  /** 이번에 싸울 둘. 지도에서 고르고, 갈 곳을 누를 때 함께 보낸다 */
  front: string[] = [];
  /** 방금 진 싸움에 남은 적. 이 창에서 싸웠을 때만 안다 */
  left: { run: string; foes: { kind: string; hp: number; max: number }[] } | null = null;
  onReset: () => void = () => undefined;
  onLink: (down: boolean) => void = () => undefined;

  /** 별이 오르기 전의 힘(백분율, 장비까지). 별 셋이면 mate.pow에서 별의 몫을 떼어 낼 수 없어 적어 둔다 */
  readonly plain: Record<string, { atk: number; hp: number }> = {};

  private line: Promise<unknown> = Promise.resolve();
  private down = false;
  private closed = false;

  constructor(book: TrekBook) {
    this.run = null;
    this.rules = book.rules;
    this.words = book.words;
    this.lands = book.lands;
    this.best = book.best;
    this.owned = book.owned;
    this.bars = book.bars;
    this.adopt(book.run);
  }

  /** 꺼져 있으면 null */
  static async open() {
    const book = await trekOpen();
    return book && new Trek(book);
  }

  private adopt(run: TrekView | null) {
    const was = this.run;
    this.run = run;
    if (!run) return;
    this.owned = { ...this.owned, ...run.owned };
    this.bars = run.bars;
    this.best = run.best;
    if (was?.id !== run.id) for (const id of Object.keys(this.plain)) delete this.plain[id];
    for (const { id, tier, pow } of run.team) if (tier === 1 || (tier === 2 && !this.plain[id])) this.plain[id] = { atk: pow.atk[1], hp: pow.hp[1] };
    // 새 동료가 들어오거나 다른 판이면 서버의 것으로, 아니면 고쳐 둔 것을 그대로 쓴다
    const mates = run.team.slice(1).map((m) => m.id);
    const need = Math.min(2, mates.length);
    const mine = was?.id === run.id && was.team.length === run.team.length ? this.front : run.front;
    const kept = mine.filter((id) => mates.includes(id)).slice(0, need);
    this.front = [...kept, ...mates.filter((id) => !kept.includes(id))].slice(0, need);
  }
  get r(): TrekView {
    if (!this.run) throw new TripError('no run');
    return this.run;
  }
  landName(id: string) {
    return this.lands.find((l) => l.id === id)?.name ?? '';
  }

  private link(down: boolean) {
    if (this.down === down) return;
    this.down = down;
    if (!this.closed) this.onLink(down);
  }
  /** 앞의 부름이 끝난 뒤에 보낸다. make는 다시 보낼 때도 같은 것을 보내도록 한 번만 부른다 */
  private send<T extends TrekAnswer | null>(make: () => () => Promise<T>): Promise<T> {
    const job = this.line.then(async () => {
      const ask = make();
      try {
        const got = await this.until(ask);
        if (got) this.rules = got.rules;
        this.adopt(got?.run ?? null);
        return got;
      } catch (e) {
        if (e instanceof TripError && STALE.includes(e.message)) await this.reload();
        throw e;
      }
    });
    this.line = job.catch(() => undefined);
    return job;
  }
  private async until<T>(ask: () => Promise<T>): Promise<T> {
    for (let i = 0; ; i++) {
      try {
        const got = await ask();
        this.link(false);
        return got;
      } catch (e) {
        if (this.closed || (e instanceof TripError && e.message !== 'failed')) {
          this.link(false);
          throw e;
        }
        this.link(true);
        await new Promise((r) => setTimeout(r, RETRY_MS[Math.min(i, RETRY_MS.length - 1)]));
      }
    }
  }
  private read(book: TrekBook) {
    this.rules = book.rules;
    this.words = book.words;
    this.lands = book.lands;
    this.owned = book.owned;
    this.bars = book.bars;
    this.best = book.best;
    this.adopt(book.run);
  }
  private async reload() {
    const book = await this.until(trekOpen);
    if (this.closed) return;
    if (book) this.read(book);
    else this.run = null;
    this.onReset();
  }
  private step(ask: (id: string, step: number) => Promise<TrekAnswer>) {
    return this.send(() => {
      const { id, step } = this.r;
      return () => ask(id, step);
    });
  }

  /** 새 판. 끝 화면을 닫지 않은 판이 있으면 서버가 닫는다 */
  start() {
    return this.send(() => trekStart);
  }
  take(card: string) {
    return this.step((id, step) => trekTake(id, step, card));
  }
  reroll() {
    return this.step(trekReroll);
  }
  go(node: number) {
    const front = [...this.front];
    return this.step((id, step) => trekGo(id, step, node, front));
  }
  async odd(pick: 'a' | 'b'): Promise<RunOdd | null> {
    return (await this.step((id, step) => trekOdd(id, step, pick))).got ?? null;
  }
  lord(pick: 'home' | 'on') {
    return this.step((id, step) => trekLord(id, step, pick));
  }
  quit() {
    return this.send(() => {
      const { id } = this.r;
      return () => trekQuit(id);
    });
  }
  /** 끝 화면을 닫았다 */
  async done() {
    const { id } = this.r;
    await this.until(() => trekDone(id));
    if (this.run?.id === id) this.run = null;
  }
  /** 등급을 올린다. 조각과 다음 값은 서버가 준 것으로 바꾼다 */
  async promote(who: string): Promise<TrekRise> {
    const got = (await heroPromote(who, this.owned[who].grade))[who];
    if (got?.grade) this.owned[who] = { ...this.owned[who], grade: got.grade, shards: got.shards, cost: got.cost };
    // 이름을 받지 못해도 등급은 올랐다
    const moves = await heroOpen().then((b) => Object.values(b.moves), () => []);
    return { level: got.level, opened: moves.filter((m) => m.hero === who && m.grade === got.level).map((m) => m.name) };
  }

  /** 싸울 사람 하나와 쉬는 사람 하나가 자리를 바꾼다 */
  swap(out: string, into: string) {
    this.front = this.front.map((id) => (id === out ? into : id));
  }

  private after: { trip: TripRun; run: () => TrekView | null; rules: () => TripRules | undefined } | null = null;
  /** 하는 전투 */
  fight(): TripRun {
    const { fight, land } = this.r;
    if (!fight) throw new TripError('not now');
    let ended: TrekView | null = null;
    let fresh: TripRules | undefined;
    const trip = TripRun.along({ rules: this.rules, words: this.words, run: fight.run, teams: [] }, land, {
      send: async (id, after, picks) => {
        const { row, run, rules } = await trekMoves(id, after, picks);
        if (run && row.status === 'won') refreshHunt();
        ended = run ?? ended;
        fresh = rules ?? fresh;
        return row;
      },
      open: async () => {
        const book = await trekOpen();
        if (book) this.read(book);
        else this.run = null;
        // 다른 기기에서 전투를 마쳤으면 그 뒤의 판이 온다
        if (this.run && !this.run.fight) ended = this.run;
        return book && { rules: book.rules, words: book.words, run: this.run?.fight?.run ?? null, teams: [] };
      },
    });
    this.after = { trip, run: () => ended, rules: () => fresh };
    return trip;
  }
  /** 전투가 끝난 뒤: 남은 것을 보내고 run을 새로 한다. 끊겨서 결과를 받지 못했으면 false(다시 부른다) */
  async settle(trip: TripRun): Promise<boolean> {
    if (trip.over === 'lose' && trip.fight) this.left = { run: this.r.id, foes: trip.fight.foes.map(({ kind, hp, max }) => ({ kind, hp, max })) };
    await trip.flush();
    const mine = this.after?.trip === trip ? this.after : null;
    const run = mine?.run();
    if (!run) return false;
    const rules = mine!.rules();
    if (rules) this.rules = rules;
    this.adopt(run);
    return true;
  }

  /** 화면을 닫는다. 가던 부름은 마저 가고, 끊겨 있으면 그만 보낸다 */
  close() {
    this.closed = true;
  }
}
