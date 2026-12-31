import { refreshHunt } from '../../game/landmarkGuests/route';
import {
  chapterAgain, chapterBox, chapterDone, chapterFeed, chapterMoves, chapterNext, chapterOpen, chapterQuit, chapterReplay, chapterStart, chapterStory, chapterTold,
  type Chapter, type ChapterBook, type ChapterBoxed, type ChapterFed, type ChapterHero, type ChapterRun, type Episode,
} from '../../net/chapter';
import { heroOpen, heroPromote, type HeroBook } from '../../net/run';
import { TripError } from '../../net/trip';
import type { TripRules } from '../../game/tripRules';
import { TripRun } from '../trip/run';

const RETRY_MS = [1000, 2000, 4000, 8000];
/** 서버의 판이 내가 아는 것과 다르다는 거절: 다시 받아야 한다 */
const STALE = ['out of step', 'run over', 'no run', 'not now', 'already on', 'locked', 'not won', 'no more today', 'bad party'];
export interface At {
  chapter: number;
  no: number;
}

/**
 * 챕터 원정의 자료 하나(서버 chapter_*, net/chapter.ts). 화면은 여기에 고른 것을 말하고 늘 마지막에 받은 book과 run을 그린다. 레벨, 능력치, 별은 셈하지 않는다.
 * 부름은 하나씩 차례로 가고, 끊기면 닿을 때까지 같은 것을 다시 보낸다(서버가 한 번만 적용한다). 거절되면 다시 받고 onReset을 부른 뒤 던진다.
 */
export class Saga {
  book: ChapterBook;
  run: ChapterRun | null;
  rules: TripRules | null;
  /** 지도에서 고른 에피소드 */
  at: At;
  /** 다음에 갈 팀. 첫째는 늘 me이고 앞의 셋이 싸운다 */
  team: string[];
  /** 사이에서 고른 앞의 사람(나를 뺀 하나나 둘) */
  front: string[] = [];
  onReset: () => void = () => undefined;
  onLink: (down: boolean) => void = () => undefined;

  private line: Promise<unknown> = Promise.resolve();
  private down = false;
  private closed = false;
  private skills: Promise<HeroBook | null> | null = null;

  constructor(book: ChapterBook) {
    this.book = book;
    this.run = book.run;
    this.rules = book.rules;
    this.team = [...book.team];
    this.front = [...(book.run?.front ?? [])];
    this.at = book.run ? { chapter: book.run.chapter, no: book.run.no } : { ...book.now };
  }
  /** 꺼져 있으면 null */
  static async open() {
    const book = await chapterOpen();
    return book && new Saga(book);
  }

  get r(): ChapterRun {
    if (!this.run) throw new TripError('no run');
    return this.run;
  }
  chapter(no: number): Chapter | undefined {
    return this.book.chapters.find((c) => c.no === no);
  }
  episode({ chapter, no }: At): Episode | undefined {
    return this.book.episodes.find((e) => e.chapter === chapter && e.no === no);
  }
  episodes(chapter: number): Episode[] {
    return this.book.episodes.filter((e) => e.chapter === chapter).sort((a, b) => a.no - b.no);
  }
  /** 이 에피소드의 다음 줄. 없으면 null */
  after({ chapter, no }: At): Episode | null {
    return this.episode({ chapter, no: no + 1 }) ?? this.episode({ chapter: chapter + 1, no: 1 }) ?? null;
  }
  hero(id: string): ChapterHero | undefined {
    return this.book.heroes[id];
  }
  name(id: string) {
    return this.hero(id)?.name ?? '';
  }

  private link(down: boolean) {
    if (this.down === down) return;
    this.down = down;
    if (!this.closed) this.onLink(down);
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
  /** 앞의 부름이 끝난 뒤에 보낸다 */
  private send<T>(ask: () => Promise<T>): Promise<T> {
    const job = this.line.then(async () => {
      try {
        return await this.until(ask);
      } catch (e) {
        if (e instanceof TripError && STALE.includes(e.message)) {
          await this.reload();
          this.onReset();
        }
        throw e;
      }
    });
    this.line = job.catch(() => undefined);
    return job;
  }
  private adopt(run: ChapterRun | null, rules?: TripRules | null) {
    this.run = run;
    if (rules) this.rules = rules;
    this.front = [...(run?.front ?? [])];
  }
  /** 목록과 동료를 다시 받는다(등급, 장비를 바꾼 뒤, 판을 닫은 뒤) */
  async reload() {
    const book = await this.until(chapterOpen);
    if (this.closed || !book) return;
    this.book = book;
    this.adopt(book.run, book.rules);
    const mine = this.team.filter((id) => book.heroes[id]);
    if (mine.length < 2) this.team = [...book.team];
  }

  async start() {
    const { chapter, no } = this.at;
    const team = [...this.team];
    const got = await this.send(() => chapterStart(chapter, no, team));
    this.adopt(got.run, got.rules);
  }
  /** 되풀이. 봇이 푸는 동안 화면이 멈추지 않는다. 한 번에 끝까지 간다 */
  async again(times: 1 | 5) {
    const { chapter, no } = this.at;
    const team = [...this.team];
    const got = await this.send(() => chapterAgain(chapter, no, team, times));
    this.adopt(got.run, got.rules);
    await this.replay();
  }
  /** 받아 둔 되풀이를 풀어 보낸다(끊겼다가 이은 때도) */
  async replay() {
    const run = this.r;
    const picks = await chapterReplay(this.rules!, run);
    const { run: ended } = await this.send(() => chapterMoves(run.fight!.run.id, 0, picks));
    if (ended) this.adopt(ended);
  }
  async next() {
    const { id, step } = this.r;
    const front = [...this.front];
    const got = await this.send(() => chapterNext(id, step, front));
    this.adopt(got.run, got.rules);
  }
  /** 그만두는 중에는 저절로도 수를 두지 않는다 */
  leaving = false;
  /** 하던 전투를 멈추고 둔 수를 다 보낸 뒤에 그만둔다. 그 수로 에피소드가 끝났으면 그만두지 않고 false(결과를 본다) */
  async quit(): Promise<boolean> {
    const { id, stage } = this.r;
    if (stage === 'fight' && this.fighting) {
      const { trip, run, shut } = this.fighting;
      trip.close();
      await trip.flush();
      await trip.flush();
      shut();
      const ended = run();
      if (ended) this.adopt(ended);
      if (ended?.stage === 'end') return false;
    }
    const got = await this.send(() => chapterQuit(id));
    this.adopt(got.run, got.rules);
    return true;
  }
  /** 결과를 닫고 목록을 새로 받는다 */
  async done() {
    const { id } = this.r;
    await this.until(() => chapterDone(id));
    await this.reload();
  }

  story(scene: string) {
    return this.until(() => chapterStory(scene));
  }
  told(scene: string, picks: Record<string, string>) {
    return this.until(() => chapterTold(scene, picks));
  }

  /** 먹이기는 다시 보내면 또 먹는다: 답을 못 받았으면 목록을 다시 받아 먹었는지 본다 */
  async feed(who: string, food: string): Promise<ChapterFed | null> {
    const was = this.hero(who)!;
    let got: ChapterFed;
    try {
      got = await chapterFeed(who, food, 1);
    } catch (e) {
      if (!(e instanceof TripError) || e.message !== 'failed') throw e;
      await this.reload();
      if ((this.hero(who)?.meals ?? 0) > was.meals) return null;
      throw e;
    }
    this.book.heroes[who] = got.hero;
    this.book.foods = this.book.foods.map((f) => (f.id === got.food.id ? got.food : f));
    return got;
  }
  /** 별 상자. 답을 못 받고 다시 보내 이미 받은 것이면 null */
  async box(chapter: number, stars: number): Promise<ChapterBoxed | null> {
    try {
      const got = await this.until(() => chapterBox(chapter, stars));
      const c = this.chapter(chapter)!;
      c.boxes = c.boxes.map((b) => (b.stars === stars ? got.box : b));
      return got;
    } catch (e) {
      if (!(e instanceof TripError) || e.message !== 'bad box') throw e;
      await this.reload();
      return null;
    }
  }
  async promote(who: string) {
    await heroPromote(who, this.hero(who)!.grade!);
    this.skills = null;
    await this.reload();
  }
  /** 기술의 이름과 열리는 등급. 받지 못하면 null(사람의 화면은 기술 없이 뜬다) */
  moves() {
    return (this.skills ??= heroOpen().catch(() => {
      this.skills = null;
      return null;
    }));
  }

  private fighting: { trip: TripRun; run: () => ChapterRun | null; shut: () => void } | null = null;
  /** 하는 전투 */
  fight(): TripRun {
    const { fight, region } = this.r;
    if (!fight || !this.rules) throw new TripError('not now');
    let ended: ChapterRun | null = null;
    let shut = false;
    const trip = TripRun.along({ rules: this.rules, words: this.book.words, run: fight.run, teams: [] }, region, {
      send: async (id, after, picks) => {
        // 그만둔 싸움의 움직임이 끝나며 늦게 놓인 수
        if (shut) throw new TripError('not now');
        const { row, run } = await chapterMoves(id, after, picks);
        if (run && row!.status === 'won') refreshHunt();
        ended = run ?? ended;
        return row!;
      },
      open: async () => {
        const book = await chapterOpen();
        if (!book) return null;
        this.book = book;
        this.adopt(book.run, book.rules);
        // 다른 기기에서 전투를 마쳤으면 그 뒤의 판이 온다
        if (this.run && this.run.stage !== 'fight') ended = this.run;
        return { rules: this.rules!, words: book.words, run: this.run?.fight?.run ?? null, teams: [] };
      },
    });
    this.fighting = { trip, run: () => ended, shut: () => void (shut = true) };
    return trip;
  }
  /** 전투가 끝난 뒤: 남은 것을 보내고 run을 새로 한다. 끊겨서 결과를 받지 못했으면 false(다시 부른다) */
  async settle(trip: TripRun): Promise<boolean> {
    await trip.flush();
    const run = this.fighting?.trip === trip ? this.fighting.run() : null;
    if (!run) return false;
    this.adopt(run);
    return true;
  }

  /** 화면을 닫는다. 가던 부름은 마저 가고, 끊겨 있으면 그만 보낸다 */
  close() {
    this.closed = true;
  }
}
