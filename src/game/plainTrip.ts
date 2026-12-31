import type Phaser from 'phaser';
import { chapterOn } from '../net/chapter';
import { heartBook, type HeartScene } from '../net/heartScene';
import { guestTasks } from '../net/landmarkEvents';
import { quests } from '../net/quests';
import { BETWEEN_MAPS, type BetweenMap } from './run/betweenMaps';
import type { MateNote } from '../net/mates';
import { plainHome, plainLeave, plainMeet, plainNook, plainOpen, plainRest, plainSetOut, plainSwap, plainTake, plainTalk, type PlainBook, type PlainMapId, type PlainRegion, type PlainMe, type PlainPack, type SpotKey } from '../net/plains';
import type { HeroBook } from '../net/run';
import { TripError } from '../net/trip';
import type { BgmKey } from '../sound/catalog';
import { sound } from '../sound/engine';
import { trekOn } from '../net/trek';
import { helpChapters, helpDeep } from '../ui/helpText';
import type { PlainWindow, PlainWindowHost } from '../play/trip/plain';
import { dropVeil, type Veil } from '../play/trip/veil';
import { showNewVersion } from '../ui/newVersion';
import { PlainHud } from '../ui/plainHud';
import { hillMap } from './hillMaps';
import { setGates } from './mapLinks';
import { portalsOf, type MapId } from './maps';
import { foeSheetOf, isPlainMap, PLAIN_CAMPS, PLAIN_ENTRY, PLAIN_NOOKS, regionOf } from './plainMaps';
import { PlainCaps, type CapArt } from './plainCaps';
import { GLIDE_MS, LAND_AT, PlainGusts } from './plainGusts';
import { PlainMobs, readyFoeArt, readyTagInk, type MobsHost } from './plainMobs';
import { PlainWisp } from './plainWisp';
import type { PlaySpot } from './plays';
import type { Tile, World } from './world';

/**
 * 평원 여정의 조종(2026-12-27): 깃발에서 떠나기, 몬스터에게 닿아 전투로 넘어갔다 돌아오기, 쉼터와 낯선 곳, 체력 표시.
 * 값과 결과는 모두 서버가 정하고(net/plains.ts), 여기서는 어디에 서 있는지와 무엇을 열지만 정한다. 평원에 들어가거나 깃발을 쓸 때 처음 읽는다.
 */

/** 맵에 들어온 뒤, 전투에서 돌아온 뒤, 창을 닫은 뒤 이만큼은 닿아도 싸우지 않는다 */
const ENTER_CALM_MS = 2600;

const WALKING_ENTRIES: ReadonlyMap<string, PlainMapId> = new Map([
  ['plain', 'duskfield'],
  ['marsh', 'marshgate'],
  ['forest', 'rootgate'],
  ['cliff', 'cragfoot'],
]);
const canWalkLand = ({ id, entry, maps }: PlainRegion) =>
  WALKING_ENTRIES.get(id) === entry && maps.every(isPlainMap);
const BACK_CALM_MS = 2600;
const WINDOW_CALM_MS = 1200;
/** 화면이 이보다 오래 쉬었으면(탭이 숨었으면) 잠깐 싸우지 않는다 */
const PAUSE_MS = 1000;
const REFILL_MS = 1000;
const ART_WAIT_MS = 1500;
/** 져서 쉼터로 옮겨 가는 동안 장막을 덮고 기다리는 가장 긴 때 */
const WAKE_WAIT_MS = 6000;
/** 장막이 덮는 동안 전투 곡으로 넘어가는 때(초) */
const FIGHT_FADE = 0.33;
/** 이만큼(칸) 가까워지면 강적, 군주, 쉼터의 곡을 미리 받는다 */
const NEAR_TILES = 12;
const songOf = (spot: SpotKey): BgmKey => (spot.includes(':court:') ? 'trip_lord' : spot.includes(':pass:') ? 'trip_elite' : 'trip_battle');
/** 이만큼 조작이 없으면 몬스터가 다가와 닿아도 싸우지 않는다. 조작하면 바로 풀린다 */
const IDLE_MS = 60_000;

export interface PlainHost {
  scene: Phaser.Scene;
  root(): HTMLElement;
  world(): World;
  map(): MapId;
  tile(): Tile;
  /** 내 그림의 칸 자리(소수) */
  at(): Tile;
  /** 창이 없고, 맵을 옮기는 중이 아니고, 쓰러지지 않았고, 평원의 일(busy)도 없다 */
  free(): boolean;
  cover(on: boolean): void;
  /** 지금 시간의 밤 색(CSS) */
  shade(): string;
  /** 걷던 것과 누르던 것을 멈춘다 */
  halt(): void;
  /** done은 옮긴 맵에 닿았을 때 */
  travel(to: MapId, arrival: Tile, done?: () => void): void;
  /** 밀린 자리 저장을 지금 보낸다 */
  saved(): Promise<void>;
  addUse(spot: PlaySpot): void;
  turning: MobsHost['turning'];
  still: MobsHost['still'];
  onTurn(redo: () => void): void;
  /** 함께 걷는 둘이 바뀌었다 */
  partyChanged(): void;
  affinityChanged(): void;
  /** 갈 수 있는 지역이 달라졌다: 이 맵의 포탈과 길 끝 이름을 다시 맞춘다(mapLinks.ts setGates) */
  linksChanged(): void;
  /** 그 칸의 빛버섯 그림과, 그 밤 빛의 진하기(0~1) */
  cap(x: number, y: number): CapArt | undefined;
  light(x: number, y: number, power: number): void;
  fighting(on: boolean): void;
  /** 나와 함께 걷는 둘의 칸 */
  crew(): readonly Tile[];
  /** 내 몸: 걷는 중, 바람에 실려 가는 중과 그 진행(0~1), 바람을 탈 수 있는 자세 */
  body(): { moving: boolean; gliding: boolean; progress: number; ready: boolean };
  /** 바람에 실려 그 칸까지 간다 */
  /** flat이면 선 채로 실려 간다(오가는 발판) */
  glide(to: Tile, ms: number, flat?: boolean): void;
  toast(text: string): void;
  /** 이야기 한 편을 창으로 보인다. 끝까지 봤으면 고른 말, 닫았으면 null */
  tell(scene: HeartScene): Promise<Record<string, string> | null>;
}

/** 남아 있는 사냥 부탁의 적(id나 이름) */
const hunted = () => [...(quests.book?.active ?? []), ...guestTasks.journeys].flatMap((q) => q.goals.filter((g) => g.kind === 'hunt' && g.have < g.count).flatMap((g) => [g.id ?? '', g.label])).filter(Boolean);

/** 갈림길로 하는 지역들(runTrip.ts). 그 지역을 고르면 걷는 여정 대신 go를 부른다 */
export interface RoadGate {
  lands: ReadonlySet<string>;
  /** 네 기술 편성. 서버에 없으면 null */
  heroes: Promise<HeroBook | null>;
  go(two: readonly string[], land: string, heroes?: boolean, food?: string | null, pal?: string | null): Promise<void>;
}

export class PlainTrip {
  private book: PlainBook | null = null;
  /** 서버 시각 - performance.now() */
  private skew = 0;
  private mobs: PlainMobs | null = null;
  private wisp: PlainWisp | null = null;
  private caps: PlainCaps | null = null;
  private gusts: PlainGusts | null = null;
  /** 바람에 실려 가는 중. landed는 내려서는 소리를 냈는지 */
  private air: { landed: boolean } | null = null;
  private hud: PlainHud | null = null;
  private open: PlainWindow | null = null;
  /** 전투로 넘어가는 중이거나 서버의 답을 기다리는 중 */
  busy = false;
  private calmUntil = 0;
  private seenAt = 0;
  private refillAt = 0;
  /** 길목을 아직 이기지 않은 동안 강적이 막아서는 칸들 */
  private bar: { spot: SpotKey; cells: Set<number>; at: number } | null = null;
  private tagsShown = true;

  private touchedAt = 0;
  private readonly touched = () => void (this.touchedAt = performance.now());

  constructor(private readonly host: PlainHost) {}

  /** 평원에 있는 동안만 조작을 듣는다 */
  private listen(on: boolean) {
    this.touched();
    for (const type of ['keydown', 'pointerdown', 'pointermove'] as const) {
      if (on) window.addEventListener(type, this.touched, { capture: true, passive: true });
      else window.removeEventListener(type, this.touched, { capture: true });
    }
  }

  private get now() {
    return performance.now() + this.skew;
  }

  /** 함께 걷는 둘(이동 알림에 싣는 꼴). 평원 맵이 아니거나 떠나지 않았으면 null */
  get mate(): MateNote | null {
    const { book } = this;
    if (!book || !isPlainMap(this.host.map()) || book.me.party.length < 2) return null;
    const [first, second] = book.me.party.map((id): MateNote => ({ kind: 'npc', id, name: book.rules.heroes[id].name }));
    return { ...first, with: second };
  }

  private set(me: PlainMe) {
    if (!this.book) return;
    const before = this.book.me.party.join();
    this.book.me = me;
    this.relink(me);
    this.hud?.show(me);
    if (before !== me.party.join()) this.host.partyChanged();
  }

  private async load(): Promise<PlainBook | null> {
    const book = await plainOpen();
    if (book) {
      this.skew = book.now - performance.now();
      this.relink(book.me);
    }
    this.book = book;
    return book;
  }

  private relink(me: PlainMe) {
    if (setGates(me.open ?? [])) this.host.linksChanged();
  }

  /** 이 맵에서 쓸 여정. 길목과 군주의 기록(passed, opened)은 지금 지역의 것이라, 걸어서 지역을 넘었으면 다시 받는다 */
  private async bookOf(map: PlainMapId): Promise<PlainBook | null> {
    const fits = (book: PlainBook) => {
      const region = regionOf(book, map);
      return !region || !book.me.region || book.me.region === region.id;
    };
    if (this.book && fits(this.book)) return this.book;
    for (let i = 0; i < 4; i++) {
      // 서버는 저장된 맵으로 지역을 본다: 밀린 자리를 먼저 보낸다.
      if (i) await new Promise((r) => setTimeout(r, 400 * i));
      await this.host.saved();
      const book = await this.load();
      if (!book || fits(book)) return book;
    }
    throw new TripError('not here');
  }

  /** 창 화면들은 처음 쓸 때 읽는다 */
  private windows() {
    return import('../play/trip/plain');
  }
  private get frame(): PlainWindowHost {
    return { parent: this.host.root(), cover: (on) => this.host.cover(on), shade: () => this.host.shade() };
  }

  /** 맵을 옮긴 바로 뒤에는 서버가 아직 예전 맵으로 안다: 자리를 보내고 다시 부탁한다 */
  private async here<T>(call: () => Promise<T>): Promise<T> {
    // 밀린 자리가 있으면 먼저 보낸다(없으면 바로 지나간다).
    await this.host.saved();
    for (let i = 0; ; i++) {
      try {
        return await call();
      } catch (e) {
        if (i >= 3 || !(e instanceof TripError) || e.message !== 'not here') throw e;
        await this.host.saved();
        await new Promise((r) => setTimeout(r, 500 * (i + 1)));
      }
    }
  }

  // ── 깃발 ──
  /** 깃발에서 F. 설정이 꺼져 있으면 false(예전 원정 창을 연다). road가 true면 하던 갈림길을 잇는 중이라 아무것도 열지 않는다 */
  async gate(roads: Promise<RoadGate | true | null>): Promise<boolean> {
    if (this.busy || this.open?.isOpen) return true;
    this.busy = true;
    sound.needTrip();
    try {
      const [road, book, w, deep, chapters] = await Promise.all([roads, this.load(), this.windows(), trekOn(), chapterOn()]);
      helpDeep(deep);
      helpChapters(chapters);
      if (road === true) return true;
      if (!book) return false;
      if (this.host.map() !== 'plains') return true;
      // 전투를 남겨 두고 나왔으면 그 맵으로 가서 잇는다.
      const { fight } = book.me;
      if (fight) {
        const map = fight.spot.split(':')[0];
        if (!isPlainMap(map)) {
          showNewVersion();
          return true;
        }
        this.host.travel(map, this.wake(map));
        return true;
      }
      // 이 화면이 갈 줄 모르는 지역은 아직 열리지 않은 것으로 그린다.
      const open = book.regions?.filter((region) => book.me.open?.includes(region.id) && (road?.lands.has(region.id) || canWalkLand(region))).map(({ id }) => id);
      const visit = (map: BetweenMap) => {
        const [x, y] = BETWEEN_MAPS[map].run!.enter.at;
        this.host.travel(map, { x, y });
      };
      const usual = (home?: () => void) => w.openPlainPick(this.frame, { ...book, me: { ...book.me, open } }, async (two, region, heroes, food, pal) => {
        const land = region?.id ?? 'plain';
        if (road?.lands.has(land)) return road.go(two, land, heroes, food, pal);
        if (region && !canWalkLand(region)) {
          showNewVersion();
          return;
        }
        this.set(await this.here(() => (region ? plainSetOut(two, region.id) : plainLeave(two))));
        const to = region?.entry ?? 'duskfield';
        this.host.travel(to, this.wake(to));
      }, road ? { lands: road.lands, book: road.heroes, visit: heartBook.storyEnabled ? visit : undefined } : undefined, home);
      // 챕터 원정이 켜져 있으면 바로 챕터 화면이고, 깊은 원정(시험판)만 켜져 있으면 문이 먼저 뜬다
      if (chapters) this.open = (await import('../play/chapter/window')).openChapters({ ...this.frame, tell: (scene) => this.host.tell(scene), crossroads: usual, hunted });
      else this.open = deep ? (await import('../play/trek/door')).openDoor(this.frame, usual) : usual();
    } catch {
      this.host.toast('서버에 닿지 못했습니다');
    } finally {
      this.busy = false;
    }
    return true;
  }

  /** 지고 일어나거나, 떠나거나, 하던 전투로 돌아갈 때 서는 칸 */
  private wake(map: PlainMapId): Tile {
    const camp = PLAIN_CAMPS[map];
    if (camp) return { x: camp.stand[0], y: camp.stand[1] };
    return PLAIN_ENTRY[map] ?? portalsOf(map)[0].landing;
  }

  // ── 맵 ──
  async enter() {
    const map = this.host.map();
    if (!isPlainMap(map)) return;
    const world = this.host.world();
    const here = () => this.host.world() === world;
    try {
      const [book] = await Promise.all([this.bookOf(map), readyFoeArt(this.host.scene, foeSheetOf(map)), readyTagInk()]);
      if (!here() || !book || book.me.party.length < 2 || !regionOf(book, map)) return;
      this.raise(map, world, book);
    } catch {
      // 받지 못했으면 잠시 뒤 다시 한다(그동안 맵은 그냥 걷는다).
      window.setTimeout(() => here() && void this.enter(), 4000);
    }
  }

  private raise(map: PlainMapId, world: World, book: PlainBook) {
    const { spots = {} } = hillMap(map);
    sound.needTrip(regionOf(book, map)?.id);
    this.listen(true);
    const caps = spots.glow ? new PlainCaps(this.host, spots.glow) : null;
    this.caps = caps;
    this.mobs = new PlainMobs({ scene: this.host.scene, world, spots, ...(caps && { lit: (x: number, y: number) => caps.covers(x, y) }), crew: () => this.host.crew(), turning: this.host.turning, still: this.host.still }, map, foeSheetOf(map), book.packs, (lead) => book.rules.foes[lead]?.name ?? '');
    this.mobs.showTags(this.tagsShown);
    this.mobs.fill(book.me.gone, this.now, this.host.tile(), true);
    if (spots.wisp) this.wisp = new PlainWisp({ scene: this.host.scene, world, turning: this.host.turning, still: this.host.still }, spots.wisp);
    if (spots.lift) this.gusts = new PlainGusts({ scene: this.host.scene, world, turning: this.host.turning, still: this.host.still }, spots.lift);
    this.host.onTurn(() => {
      this.mobs?.redraw();
      this.gusts?.redraw();
      this.wisp?.redraw();
    });
    // 군주가 있는 맵으로 나가는 길을 막는다.
    const court = regionOf(book, map)?.maps.find((id) => isPlainMap(id) && hillMap(id).spots?.court);
    this.bar = this.barOf(world, spots.pass?.[0], `${map}:pass:0`, court);
    const camp = PLAIN_CAMPS[map];
    if (camp) this.host.addUse({ id: 'plain-camp', kind: 'camp', name: '쉼터', ...camp, run: () => void this.rest() });
    for (const { spot, ...at } of PLAIN_NOOKS[map] ?? [])
      this.host.addUse({ id: spot, kind: 'nook', name: '', ...at, live: () => !!this.book?.nooks[spot] && !this.book.me.gone[spot], run: () => void this.nook(spot) });
    this.hud ??= new PlainHud(this.host.root(), book.rules);
    this.hud.show(book.me);
    this.host.partyChanged();
    this.calmUntil = performance.now() + ENTER_CALM_MS;
    void this.windows().then((w) => {
      w.warmFight(map, book.me.party, []);
      if (camp) w.warmCamp(map, book.me.party);
    });
    if (book.me.fight?.spot.startsWith(`${map}:`)) void this.resume();
  }

  /**
   * 길목을 막는 칸들: 군주의 맵으로 나가는 길 끝에서 걸어서 잰 거리가 강적과 같은 칸과 한 칸 더 안쪽 칸.
   * 한 걸음에 거리는 하나만 바뀌므로 길 옆 풀밭으로 돌아도 반드시 이 칸을 밟는다.
   */
  private barOf(world: World, pass: readonly [number, number] | undefined, spot: SpotKey, court: string | undefined) {
    if (!pass) return null;
    const keyOf = (t: Tile) => t.x * 1000 + t.y;
    const goal = pass[0] * 1000 + pass[1];
    const far = new Map<number, number>();
    const line: Tile[] = world.portals.filter((p) => p.to === court).map(({ x, y }) => ({ x, y }));
    for (const t of line) far.set(keyOf(t), 0);
    let stop = Infinity;
    for (let i = 0; i < line.length; i++) {
      const d = far.get(keyOf(line[i]))!;
      if (keyOf(line[i]) === goal) stop = d + 1;
      if (d >= stop) break;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const to = { x: line[i].x + dx, y: line[i].y + dy };
          if (far.has(keyOf(to)) || !world.isWalkable(to.x, to.y) || !world.canWalk(to, -dx, -dy)) continue;
          far.set(keyOf(to), d + 1);
          line.push(to);
        }
      }
    }
    if (stop === Infinity) return null;
    return { spot, cells: new Set([...far].filter(([, d]) => d === stop - 1 || d === stop).map(([k]) => k)), at: -1 };
  }

  /** 맵을 떠난다. 평원 밖으로 나가면 여정을 닫는다 */
  leave(to: MapId) {
    this.open?.close();
    this.open = null;
    this.mobs?.destroy();
    this.mobs = null;
    this.wisp?.destroy();
    this.wisp = null;
    this.caps?.destroy();
    this.caps = null;
    this.gusts?.destroy();
    this.gusts = null;
    if (this.air) this.busy = false;
    this.air = null;
    this.bar = null;
    this.listen(false);
    if (isPlainMap(to)) return;
    this.hud?.destroy();
    this.hud = null;
    if (!this.book) return;
    this.book = null;
    // 서버는 시작마을에서만 받는다. 받지 못해도 다음에 떠날 때 새로 시작한다.
    if (to === 'plains') void this.here(plainHome).catch(() => undefined);
  }

  /** 가까운 자리의 곡을 미리 받는다: 강적과 군주, 쉼터, 그 밖에는 들판의 전투 */
  private readySong() {
    const { x, y } = this.host.tile();
    const near = (at: { x: number; y: number }) => Math.hypot(at.x - x, at.y - y) <= NEAR_TILES;
    const big = this.mobs?.list.find((m) => songOf(m.spot) !== 'trip_battle' && near(m.tile));
    const camp = PLAIN_CAMPS[this.host.map()];
    sound.readyBgm(big ? songOf(big.spot) : camp && near({ x: camp.stand[0], y: camp.stand[1] }) ? 'trip_camp' : 'trip_battle');
  }

  /** 매 프레임. 닿았는지는 가까운 몬스터의 칸만 견준다 */
  update() {
    const { mobs, book, host } = this;
    if (!mobs || !book) return;
    const now = performance.now();
    if (this.air) this.soar(this.air);
    const free = !this.busy && host.free();
    if (now - this.seenAt > PAUSE_MS) this.calmUntil = Math.max(this.calmUntil, now + WINDOW_CALM_MS);
    this.seenAt = now;
    if (!free) this.calmUntil = Math.max(this.calmUntil, now + WINDOW_CALM_MS);
    const calm = now < this.calmUntil || now - this.touchedAt > IDLE_MS;
    this.caps?.update(host.tile());
    mobs.update(host.tile(), calm);
    this.wisp?.update(host.tile());
    if (this.gusts) {
      const { moving, ready } = host.body();
      const to = this.gusts.update(host.tile(), host.at(), moving, free && ready);
      if (to) return this.ride(to);
    }
    if (now >= this.refillAt) {
      this.refillAt = now + REFILL_MS;
      mobs.fill(book.me.gone, this.now, host.tile());
      if (free) this.readySong();
    }
    if (!free) return;
    if (this.bar && !book.me.passed) {
      const { x, y } = host.tile();
      const cell = x * 1000 + y;
      // 막아선 자리에 그대로 서 있는 동안(전투 창을 닫았을 때)은 다시 막지 않는다. 물러나면 풀리고 더 나가면 또 막는다.
      if (!this.bar.cells.has(cell)) this.bar.at = -1;
      else if (this.bar.at !== cell && mobs.list.some((m) => m.spot === this.bar!.spot)) return this.block(this.bar.spot);
    }
    if (calm) return;
    const { x, y } = host.at();
    const hit = mobs.touching(x, y);
    // 길목을 지나지 않았으면 군주와는 싸우지 못한다(서버도 거절한다).
    if (hit && !(hit.spot.includes(':court:') && !book.me.passed)) void this.meet(hit.pack);
  }

  /** 솟는 바람을 탄다. 닿을 때까지 조작을 받지 않고 싸우지 않는다 */
  private ride(to: Tile) {
    this.busy = true;
    this.air = { landed: false };
    this.host.halt();
    this.host.glide(to, GLIDE_MS);
    sound.play('trip_lift');
  }

  private soar(air: { landed: boolean }) {
    const { gliding, progress } = this.host.body();
    if (!air.landed && (!gliding || progress >= LAND_AT)) {
      air.landed = true;
      sound.play('trip_land');
    }
    if (gliding) return;
    this.air = null;
    this.busy = false;
    this.calmUntil = performance.now() + ENTER_CALM_MS;
  }

  /** 길목의 강적이 앞으로 나와 막아선다 */
  private block(spot: SpotKey) {
    const { mobs, host } = this;
    const mob = mobs?.list.find((m) => m.spot === spot);
    if (!mobs || !mob) return;
    this.busy = true;
    host.halt();
    const me = host.tile();
    if (this.bar) this.bar.at = me.x * 1000 + me.y;
    const to = { x: me.x + Math.sign(mob.tile.x - me.x), y: me.y + Math.sign(mob.tile.y - me.y) };
    if (host.world().isWalkable(to.x, to.y)) mobs.bar(spot, to);
    window.setTimeout(() => {
      this.busy = false;
      if (this.mobs === mobs) void this.meet(mob.pack);
    }, 420);
  }

  // ── 전투 ──
  private async meet(pack: PlainPack) {
    const { mobs, host } = this;
    if (!mobs || !this.book || this.busy) return;
    const { spot } = pack;
    // 하다 만 전투가 있으면 그것부터 잇는다.
    if (this.book.me.fight) return void this.resume();
    if (pack.weak) {
      // 훨씬 약하면 걸음을 멈추지 않는다: 바로 쓰러뜨리고 서버에 알린다.
      mobs.fall(spot);
      this.book.me.gone[spot] = this.now + 60_000;
      try {
        const met = await this.here(() => plainMeet(spot));
        if (met.won) this.set(met.me);
        else await this.fight(spot, met, null);
      } catch (e) {
        if (this.book) delete this.book.me.gone[spot];
        this.refused(e);
      }
      return;
    }
    this.busy = true;
    mobs.hold(spot, true);
    host.halt();
    const veil = dropVeil(host.root());
    sound.play('trip_start');
    this.fightSong(spot);
    void this.windows().then((w) => w.warmFight(spot.split(':')[0] as PlainMapId, this.book?.me.party ?? [], pack.foes));
    try {
      const [met] = await Promise.all([this.here(() => plainMeet(spot)), veil.down]);
      if (met.won) {
        this.set(met.me);
        mobs.fall(spot);
      } else await this.fight(spot, met, veil);
    } catch (e) {
      mobs.hold(spot, false);
      this.refused(e);
    } finally {
      sound.overlay(null);
      void veil.lift();
      this.busy = false;
      this.calmUntil = performance.now() + BACK_CALM_MS;
    }
  }

  /** 하다 만 전투를 다시 연다(새로 고침, 끊김, 창을 닫은 뒤) */
  private async resume() {
    const { book } = this;
    if (!book?.me.fight || this.busy) return;
    this.busy = true;
    this.host.halt();
    const veil = dropVeil(this.host.root());
    this.fightSong(book.me.fight.spot);
    try {
      // 전투의 값은 전투를 시작할 때 정해진 것이라 서버에 다시 묻는다.
      const { spot } = book.me.fight;
      const [met] = await Promise.all([this.here(() => plainMeet(spot)), veil.down]);
      if (met.won) this.set(met.me);
      else await this.fight(spot, met, veil);
    } catch (e) {
      if (e instanceof TripError && e.message !== 'failed') await this.load().catch(() => null);
      this.refused(e);
    } finally {
      sound.overlay(null);
      void veil.lift();
      this.busy = false;
      this.calmUntil = performance.now() + BACK_CALM_MS;
    }
  }

  /** 맵 곡을 짧게 끊고 전투 곡으로 넘어간다. 군주는 창이 열려 모습을 드러낼 때까지 조용하다 */
  private fightSong(spot: SpotKey) {
    const song = songOf(spot);
    sound.readyBgm(song);
    sound.overlay(song === 'trip_lord' ? 'quiet' : song, FIGHT_FADE);
  }

  private async fight(spot: SpotKey, met: { run: NonNullable<PlainMe['fight']>['run']; rules: PlainBook['rules'] }, veil: Veil | null) {
    const { book, host, mobs } = this;
    if (!book) return;
    const { openPlainFight, warmFight } = await this.windows();
    // 창이 빈 채로 뜨지 않게 그림이 읽힐 때까지 장막을 덮은 채 기다린다(길어도 ART_WAIT_MS).
    const foes = met.run.state.fight?.foes.map((f) => f.kind) ?? [];
    await Promise.race([warmFight(spot.split(':')[0] as PlainMapId, book.me.party, foes), new Promise((r) => setTimeout(r, ART_WAIT_MS))]);
    book.me = { ...book.me, fight: { spot, run: met.run } };
    host.fighting(true);
    host.halt();
    /** 맵으로 돌아올 때의 장막 */
    let back: Veil | null = null;
    /** 졌으면 쉼터에 닿을 때까지 */
    let woke: Promise<void> | null = null;
    await new Promise<void>((resolve) => {
      let over: { me: PlainMe; won: boolean } | null = null;
      const shut = () => {
        host.fighting(false);
        mobs?.hold(spot, false);
        resolve();
        if (!over) return;
        this.set(over.me);
        if (over.won) this.mobs?.fall(spot);
        else {
          const to = over.me.rest ?? regionOf(book, host.map())?.entry ?? 'duskfield';
          woke = new Promise((r) => host.travel(to, this.wake(to), r));
        }
      };
      this.open = openPlainFight(
        { ...this.frame, cover: (on) => (host.cover(on), on || shut()), leave: () => (back = dropVeil(host.root())).down },
        { ...book, rules: met.rules },
        (me, won, gains) => {
          over = { me, won };
          if (Object.values(gains).some((n) => n > 0)) host.affinityChanged();
        },
      );
      sound.overlay(songOf(spot), FIGHT_FADE);
      void veil?.lift();
    });
    // 이겼으면 바로, 졌으면 쉼터에 닿은 뒤 맵 곡으로 돌아온다.
    if (!woke) sound.overlay(null);
    if (!back) return;
    if (woke) await Promise.race([woke, new Promise((r) => setTimeout(r, WAKE_WAIT_MS))]);
    sound.overlay(null);
    void (back as Veil).lift();
  }

  private refused(e: unknown) {
    const why = e instanceof TripError ? e.message : 'failed';
    if (why === 'in fight') {
      void this.load().then(() => {
        this.busy = false;
        void this.resume();
      }, () => undefined);
      return;
    }
    // 이미 비어 있는 자리였으면(다른 기기에서 이겼으면) 서버의 것으로 맞춘다.
    if (why === 'gone' || why === 'not out') void this.load().then((book) => book && this.set(book.me), () => undefined);
    else this.host.toast('서버에 닿지 못했습니다');
  }

  // ── 쉼터와 낯선 곳 ──
  private async rest() {
    const map = this.host.map();
    if (this.busy || !this.book || !isPlainMap(map) || !regionOf(this.book, map)?.rests.includes(map)) return;
    this.busy = true;
    this.host.halt();
    try {
      const before = this.book.me.hp;
      const [me, w] = await Promise.all([this.here(() => plainRest(map)), this.windows()]);
      this.set(me);
      const healed = Object.fromEntries(Object.entries(me.hp).map(([id, { hp }]) => [id, hp - (before[id]?.hp ?? hp)]));
      this.open = w.openPlainCamp(this.frame, this.book, map, {
        me: () => this.book!.me,
        talk: async (who, reply) => {
          const got = await plainTalk(who, reply);
          this.set(got.me);
          if (got.gain > 0) this.host.affinityChanged();
          return got.gain;
        },
        swap: async (two) => this.set(await plainSwap(two)),
        take: async (gift) => this.set(await plainTake(gift)),
      }, healed);
    } catch (e) {
      this.refused(e);
    } finally {
      this.busy = false;
    }
  }

  private async nook(spot: SpotKey) {
    if (this.busy || !this.book) return;
    this.busy = true;
    this.host.halt();
    try {
      const { openPlainNook } = await this.windows();
      this.open = openPlainNook(this.frame, this.book, spot, async (what) => {
        const got = await this.here(() => plainNook(spot, what));
        this.set(got.me);
        return got;
      });
    } catch (e) {
      this.refused(e);
    } finally {
      this.busy = false;
    }
  }

  // ── 걷기와 누르기 ──
  /** 저절로 걷는 길이 피할 칸 */
  crowded(x: number, y: number) {
    return this.mobs?.crowded(x, y) === true;
  }

  /** 누른 점의 몬스터. 그 몬스터가 있는 칸을 그때그때 알려 준다(사라지면 undefined) */
  mobAt(wx: number, wy: number): (() => Tile | undefined) | null {
    const spot = this.mobs?.hit(wx, wy);
    if (!spot) return null;
    const from = this.host.tile();
    return () => this.mobs?.goalOf(spot, from);
  }

  /** 여기서 누르는 것은 모두 몬스터다(runTrip.ts의 chasing) */
  readonly chasing = true;

  showTags(on: boolean) {
    this.tagsShown = on;
    this.mobs?.showTags(on);
  }

  /** 개발 서버에서 재 볼 때 */
  get debug() {
    return { mobs: this.mobs, book: this.book, bar: this.bar, wisp: this.wisp, caps: this.caps, gusts: this.gusts };
  }
}
