import { refreshHunt } from '../../game/landmarkGuests/route';
import { TripError, type TripWords } from '../../net/trip';
import {
  runChest, runDone, runGo, runMeet, runMoves, runOdd, runOpen, runPack, runPal, runQuit, runRest, runStart, runSwap, runTake, runTalk,
  type LunchEvent, type RunAnswer, type RunBook, type RunLand, type RunRules, type RunView,
} from '../../net/run';
import { chapterOn } from '../../net/chapter';
import { helpChapters, helpFour } from '../../ui/helpText';
import { TripRun } from './run';

const RETRY_MS = [1000, 2000, 4000, 8000];
/** 서버의 판이 내가 아는 것과 다르다는 거절: 다시 받아야 한다 */
const STALE = ['out of step', 'no run', 'run over', 'not now', 'already on', 'bad pack'];

/** 도움말이 이 판의 명령 수에 맞게 바뀐다 */
const heard = (rules: RunRules) => (helpFour(Object.values(rules.heroes).some((h) => h.skills.length === 4)), void chapterOn().then(helpChapters), rules);

/**
 * 갈림길 한 판(서버 run_*, net/run.ts). 화면은 여기에 고른 것을 말하고, 늘 마지막에 받은 run을 그린다.
 * - 부름은 하나씩 차례로 간다. 끊기면 닿을 때까지 같은 것을 다시 보낸다(서버가 한 번만 적용한다).
 * - 다른 기기에서 이어 했거나 해서 서버가 거절하면 서버의 것으로 다시 받고 onReset을 부른 뒤 TripError를 던진다.
 * - 전투 안에서 고른 것은 TripRun이 모아 보낸다(meet, fight). 전투가 끝나면 settle로 돌아온다.
 */
export class Journey {
  run: RunView | null;
  lands: RunLand[];
  rules: RunRules;
  words: TripWords;
  /** 방금 쉼터에서 먹은 도시락. 보인 쪽이 지운다 */
  meal: LunchEvent | null = null;
  /** 서버의 것으로 다시 받았다: 화면을 처음부터 다시 연다 */
  onReset: () => void = () => undefined;
  /** 보내지 못하고 있는지가 바뀌었다 */
  onLink: (down: boolean) => void = () => undefined;

  private line: Promise<unknown> = Promise.resolve();
  private down = false;
  private closed = false;

  private constructor(book: RunBook) {
    this.run = book.run;
    this.lands = book.lands;
    this.rules = heard(book.rules);
    this.words = book.words;
  }

  /** 꺼져 있으면 null */
  static async open() {
    const book = await runOpen();
    return book && new Journey(book);
  }

  /** 하고 있는 판 */
  private get r(): RunView {
    if (!this.run) throw new TripError('no run');
    return this.run;
  }
  private link(down: boolean) {
    if (this.down === down) return;
    this.down = down;
    if (!this.closed) this.onLink(down);
  }

  /** 앞의 부름이 끝난 뒤에 보낸다. make는 다시 보낼 때도 같은 것을 보내도록 한 번만 부른다 */
  private send<T extends RunAnswer<{ rules?: RunRules }>>(make: () => () => Promise<T>): Promise<T> {
    const job = this.line.then(async () => {
      const ask = make();
      try {
        const got = await this.until(ask);
        this.run = got.run;
        if (got.rules) this.rules = heard(got.rules);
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
  private async reload() {
    const book = await this.until(runOpen);
    if (this.closed) return;
    this.run = book?.run ?? null;
    if (book) {
      this.lands = book.lands;
      this.rules = heard(book.rules);
      this.words = book.words;
    }
    this.onReset();
  }

  /** 떠난다. 지난 판의 끝 화면을 닫지 않았어도 된다 */
  start(companions: readonly string[], land: string, heroes = false, food?: string | null, pal?: string | null) {
    return this.send(() => () => runStart(companions, land, heroes, food, pal));
  }
  async go(node: number) {
    const got = await this.step((id, step) => runGo(id, step, node));
    if (got.lunch) this.meal = got.lunch;
    return got;
  }
  /** 길동무가 한 판에 한 번 하는 일 */
  async pal(pick: string | null) {
    const got = await this.step((id, step) => runPal(id, step, pick));
    if (got.lunch) this.meal = got.lunch;
    return got;
  }
  take(gift: string) {
    return this.step((id, step) => runTake(id, step, gift));
  }
  /** 모닥불. healed는 사람마다 찬 체력 */
  rest() {
    return this.step(runRest);
  }
  /** 짐에서 전투에 쓰는 것 하나(rules.items의 id) */
  pack(item: string) {
    return this.step((id, step) => runPack(id, step, item));
  }
  talk(who: string, reply: 0 | 1) {
    return this.step((id, step) => runTalk(id, step, who, reply));
  }
  swap(companions: readonly string[]) {
    return this.step((id, step) => runSwap(id, step, companions));
  }
  chest(chest: string) {
    return this.step((id, step) => runChest(id, step, chest));
  }
  odd(pick: 'a' | 'b') {
    return this.step((id, step) => runOdd(id, step, pick));
  }
  quit() {
    return this.step((id) => runQuit(id));
  }
  /** 끝 화면을 닫았다 */
  async done() {
    const { id } = this.r;
    await this.until(() => runDone(id));
    if (this.run?.id === id) this.run = null;
  }
  private step<T extends RunAnswer<{ rules?: RunRules }>>(ask: (id: string, step: number) => Promise<T>) {
    return this.send(() => {
      const { id, step } = this.r;
      return () => ask(id, step);
    });
  }

  /** 무리에 닿았다. trick은 한 장치(run.here.trick, 본 무리에만)나 null, pack은 그 무리의 번호. 전투 화면에 넣을 TripRun을 준다 */
  async meet(trick: string | null = null, pack?: number) {
    await this.step((id, step) => runMeet(id, step, trick, pack));
    return this.fight();
  }
  /** 하던 전투 */
  fight(): TripRun {
    const { fight, land } = this.r;
    if (!fight) throw new TripError('not now');
    let ended: RunView | null = null;
    const trip = TripRun.along({ rules: this.rules, words: this.words, run: fight.run, teams: [] }, land, {
      send: async (id, after, picks) => {
        const { row, run } = await runMoves(id, after, picks);
        if (run && row.status === 'won') refreshHunt();
        ended = run ?? ended;
        // 창만 닫았다가 이을 때 여기까지 둔 판에서 시작한다
        if (row.status === 'on' && this.run?.fight?.run.id === id) this.run.fight.run = row;
        return row;
      },
      open: async () => {
        const book = await runOpen();
        this.run = book?.run ?? null;
        if (book) this.rules = heard(book.rules);
        // 다른 기기에서 전투를 마쳤으면 그 뒤의 판이 온다
        if (this.run && !this.run.fight) ended = this.run;
        return book && { rules: book.rules, words: book.words, run: this.run?.fight?.run ?? null, teams: [] };
      },
    });
    this.after = { trip, run: () => ended };
    return trip;
  }
  /** 창만 닫은 전투를 잇는다. 닫으며 보낸 수가 닿은 뒤의 판이다 */
  async resume(): Promise<TripRun> {
    await this.after?.trip.flush();
    return this.fight();
  }
  private after: { trip: TripRun; run: () => RunView | null } | null = null;
  /** 전투가 끝난 뒤: 남은 것을 보내고 run을 새로 한다. 끊겨서 결과를 받지 못했으면 false(다시 부른다) */
  async settle(trip: TripRun): Promise<boolean> {
    await trip.flush();
    const run = this.after?.trip === trip ? this.after.run() : null;
    if (!run) return false;
    this.run = run;
    return true;
  }

  /** 화면을 닫는다. 가던 부름은 마저 가고, 끊겨 있으면 그만 보낸다 */
  close() {
    this.closed = true;
  }
}
