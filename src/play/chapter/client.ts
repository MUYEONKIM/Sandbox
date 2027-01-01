import { refreshHunt } from '../../game/landmarkGuests/route';
import {
  chapterAgain, chapterBox, chapterDone, chapterFeed, chapterFork, chapterForks, chapterMoves, chapterNext, chapterOpen, chapterQuit, chapterStart, chapterStory, chapterTold,
  type Chapter, type ChapterBook, type ChapterBoxed, type ChapterFed, type ChapterForks, type ChapterHero, type ChapterRun, type Episode,
} from '../../net/chapter';
import { gearBag, gearEquip, heroEquip, heroOpen, heroPromote, type GearSlot, type HeroBook, type HeroPicks, type RunGear } from '../../net/run';
import { TripError } from '../../net/trip';
import { currentUser } from '../../net/auth';
import { StoryNotes } from './notes';
import type { TripRules } from '../../game/tripRules';
import { readGear, wornBy, type GearStore } from '../trip/bag';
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
  /** 사이 화면을 지나 다음 무리에서 다시 살필 기술. 표적과 메아리 순서는 넘기지 않는다. */
  carry?: { run: string; at: number; ids: readonly string[] };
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

  private notes: StoryNotes;
  constructor(book: ChapterBook, notes = new StoryNotes('')) {
    this.notes = notes;
    this.book = book;
    this.run = book.run;
    this.rules = book.rules;
    this.team = [...book.team];
    this.front = [...(book.run?.front ?? [])];
    this.at = book.run ? { chapter: book.run.chapter, no: book.run.no } : { ...book.now };
  }
  /** 꺼져 있으면 null */
  static async open() {
    const notes = new StoryNotes((await currentUser())?.id ?? '');
    await notes.resend();
    const book = await chapterOpen();
    return book && new Saga(book, notes);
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
  /** 져서 앞 에피소드를 되풀이하는 동안 기억해 두는, 다시 도전할 에피소드 */
  lost: At | null = null;
  /** 직접 이긴 결과에서 이어서 갈 에피소드. 진 뒤의 되풀이였으면 진 그 에피소드. 그 밖에는 null이라 고른 것이 그대로다 */
  ahead(): At | null {
    const run = this.run;
    if (run?.again) return this.lost;
    if (!run?.end?.won) return null;
    const next = run.end.opened.episode ?? this.after(run);
    return next && this.chapter(next.chapter)?.ready ? { chapter: next.chapter, no: next.no } : null;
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
    if (run?.end?.rise) {
      this.skills = null;
      this.branches.delete('me');
    }
    if (rules) this.rules = rules;
    this.front = [...(run?.front ?? [])];
  }
  /** 목록과 동료를 다시 받는다(등급, 장비를 바꾼 뒤, 판을 닫은 뒤) */
  async reload() {
    const book = await this.until(chapterOpen);
    if (this.closed || !book) return;
    this.book = book;
    this.adopt(book.run, book.rules);
    if (!this.episode(this.at)) this.at = { ...book.now };
    const mine = this.team.filter((id) => book.heroes[id]);
    if (mine.length < 2) this.team = [...book.team];
  }

  async start() {
    this.lost = null;
    const { chapter, no } = this.at;
    const team = [...this.team];
    const got = await this.send(() => chapterStart(chapter, no, team));
    this.adopt(got.run, got.rules);
  }
  /** 되풀이. 싸우지 않고 바로 결과가 온다 */
  async again(times: number) {
    const { chapter, no } = this.at;
    const team = [...this.team];
    const got = await this.send(() => chapterAgain(chapter, no, team, times));
    this.adopt(got.run, got.rules);
    this.counted = refreshHunt();
  }
  async next() {
    const { id, step } = this.r;
    const front = [...this.front];
    const got = await this.send(() => chapterNext(id, step, front));
    this.adopt(got.run, got.rules);
  }
  /** 그만두는 중에는 저절로도 수를 두지 않는다 */
  leaving = false;
  /** 싸움은 창이 멈춰 두었다. 마지막 수까지 서버가 받기 전에는 재전송을 끊지 않는다. */
  async quit(): Promise<'quit' | 'end' | 'pending'> {
    const { id, stage } = this.r;
    if (stage === 'fight' && this.fighting) {
      const { trip, run, shut } = this.fighting;
      await trip.flush();
      if (trip.pending) await trip.flush();
      if (trip.pending) return 'pending';
      trip.close();
      shut();
      const ended = run();
      if (ended) this.adopt(ended);
      if (ended?.stage === 'end') return 'end';
    }
    const got = await this.send(() => chapterQuit(id));
    this.adopt(got.run, got.rules);
    return got.run.status === 'quit' ? 'quit' : 'end';
  }
  /** 막 이긴 것까지 센 부탁의 수가 왔다 */
  counted: Promise<unknown> = Promise.resolve();
  /** 결과를 닫고 목록을 새로 받는다 */
  async done(id = this.r.id) {
    if (this.run?.id !== id) return;
    await this.until(() => chapterDone(id));
    if (this.run?.end?.gear.length) this.stale();
    await this.reload();
  }

  /** 이야기만 계속 실패하는지, 서버와 통신이 끊겼는지 구별한다. 전투의 재전송에는 시간 제한을 두지 않는다. */
  private readonly unavailable = new Set<'read' | 'write'>();
  private scene<T>(op: 'read' | 'write', ask: (signal: AbortSignal) => Promise<T>) {
    return this.until(async () => {
      const ms = this.unavailable.has(op) ? 1500 : 5500;
      const limit = AbortSignal.timeout(ms);
      const until = Date.now() + ms;
      for (const delay of this.unavailable.has(op) ? [0] : [0, 1000, 2000, 2000]) {
        if (delay && !limit.aborted) await new Promise((r) => setTimeout(r, Math.min(delay, until - Date.now())));
        if (limit.aborted || this.closed) break;
        try {
          const value = await ask(limit);
          this.unavailable.delete(op);
          return value;
        } catch (e) {
          if (this.closed || (e instanceof TripError && e.message !== 'failed')) throw e;
          this.link(true);
        }
      }
      if (this.closed) return;
      this.unavailable.add(op);
      // 목록도 받지 못하면 until이 다시 잇는다. 여기서 새 판을 받아들이거나 결과를 닫지 않는다.
      await chapterOpen();
    });
  }

  async story(scene: string) {
    const got = await this.scene('read', (signal) => chapterStory(scene, signal));
    if (got) this.notes.fill(got.memory);
    return got;
  }
  async told(scene: string, picks: Record<string, string>) {
    const saved = this.notes.remember(scene, picks);
    const answer = await this.scene('write', (signal) => chapterTold(scene, saved, signal));
    if (answer !== undefined) this.notes.confirmed(scene, saved);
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
      // 상자를 연 뒤 지도를 다시 열지 않아도 방금 받은 조각으로 등급을 올릴 수 있다.
      for (const [id, shards] of Object.entries(got.shards)) {
        const h = this.hero(id);
        if (h) h.shards = shards.was + shards.got;
      }
      if (got.gear) this.stale();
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
    this.branches.delete(who);
    await this.reload();
  }
  /** 기술의 이름과 열리는 등급. 받지 못하면 null(사람의 화면은 기술 없이 뜬다) */
  moves() {
    return (this.skills ??= heroOpen().catch(() => {
      this.skills = null;
      return null;
    }));
  }

  /** 이긴 때의 결과를 그대로 쓴다. 다른 판에서 오른 등급은 섞이지 않는다. */
  learned() {
    return this.run?.end?.rise?.moves ?? [];
  }

  /** 기술 넷을 바꾼다. 먼저 바뀐 모습으로 두고, 거절되면 되돌린다 */
  async pick(book: HeroBook, who: string, picks: HeroPicks) {
    const was = book.roster;
    book.roster = { ...was, [who]: { ...was[who], skills: picks } };
    try {
      book.roster = await heroEquip(who, picks);
    } catch (e) {
      book.roster = was;
      throw e;
    }
    await this.reload();
  }

  private readonly branches = new Map<string, Promise<ChapterForks['skills']>>();
  /** 배운 기술의 갈래들. 고른 것과 고를 수 있는 수는 hero(who)의 것이 늘 새것이다. 받지 못하면 빈다 */
  forks(who: string): Promise<ChapterForks['skills']> {
    let got = this.branches.get(who);
    if (!got) {
      got = chapterForks(who).then(
        (x) => x.skills,
        () => {
          this.branches.delete(who);
          return [];
        },
      );
      this.branches.set(who, got);
    }
    return got;
  }
  /** 갈래를 고른다. null이면 비운다 */
  async fork(who: string, pos: number, id: string | null) {
    this.book.heroes[who] = await this.until(() => chapterFork(who, pos, id));
  }

  /** 읽어 둔 장비. 얻은 뒤에는 stale로 다시 읽게 한다 */
  readonly gear: GearStore = { bag: null };
  private packing: Promise<void> | null = null;
  packs(): Promise<void> {
    return (this.packing ??= readGear(this.gear).then(() => {
      if (!this.gear.bag) this.packing = null;
    }));
  }
  private stale() {
    this.packing = null;
  }
  /** 첫 묶음(100점) 뒤의 것까지 읽는다. 하나를 고를 때만 쓴다 */
  async unpack() {
    await this.packs();
    for (let next = this.gear.bag?.next; next; next = this.gear.bag?.next) {
      const more = await gearBag(next).catch(() => null);
      if (!more || !this.gear.bag || this.gear.bag.next !== next) return;
      this.gear.bag = { ...this.gear.bag, pieces: [...this.gear.bag.pieces, ...more.pieces], next: more.next };
    }
  }
  /** 끼운다. 다른 사람이 끼고 있으면 그 사람에게서 먼저 벗긴다. 능력치는 다시 받은 목록의 것이다 */
  async wear(who: string, piece: RunGear) {
    const slot = piece.slot;
    try {
      if (piece.wearer) await gearEquip(piece.wearer, slot, null);
      const got = await gearEquip(who, slot, piece.serial);
      const worn = new Map(got.worn.map((g) => [g.serial, g]));
      const all = new Map([...(this.gear.bag?.pieces ?? []), ...got.pieces].map((g) => [g.serial, worn.get(g.serial) ?? { ...g, wearer: null }]));
      this.gear.bag = { ...got, pieces: [...all.values()], next: this.gear.bag ? this.gear.bag.next : got.next };
    } catch (e) {
      this.stale();
      await this.packs();
      throw e;
    }
    await this.reload();
  }
  /** 그 사람에게 지금 할 수 있는 일. 단추와 얼굴의 "!"는 모두 이것 하나로 정한다. 장비는 팀에 있는 사람만 본다(가진 동료 모두에게 붙으면 표시가 뜻을 잃는다) */
  todo(who: string): { rank: boolean; forks: number; gear: GearSlot[]; any: boolean } {
    const h = this.hero(who);
    if (!h) return { rank: false, forks: 0, gear: [], any: false };
    const forks = Math.max(0, h.forkMax - Object.keys(h.forks).length);
    const rank = !!h.grade && h.cost > 0 && h.shards >= h.cost;
    const free = this.team.includes(who) ? (this.gear.bag?.pieces ?? []).filter((g) => !g.wearer) : [];
    const gear = (['weapon', 'coat', 'accessory'] as const).filter((slot) => {
      const now = wornBy(this.gear, who, slot)?.level ?? -1;
      return free.some((g) => g.slot === slot && g.level > now);
    });
    return { rank, forks, gear, any: rank || forks > 0 || gear.length > 0 };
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
        if (run && row!.status === 'won') this.counted = refreshHunt();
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

  /** 결과를 본 채로 창을 닫았다: 그 결과는 끝난 것이라 다시 열면 지도부터다 */
  seen(id: string) {
    const run = this.run;
    if (run?.stage === 'end' && run.id === id) void chapterDone(id).catch(() => undefined);
  }
  /** 화면을 닫는다. 가던 부름은 마저 가고, 끊겨 있으면 그만 보낸다 */
  close() {
    this.closed = true;
  }
}
