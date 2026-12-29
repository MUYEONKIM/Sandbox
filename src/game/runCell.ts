import type { SpriteName } from '../art/sprites';
import { ensureSprites, spriteViews } from '../art/sprites';
import type { SpotKey } from '../net/plains';
import type { RunGear, RunView } from '../net/run';
import { TRIP_ART } from '../play/trip/art';
import { gearFrame } from '../play/trip/gearArt';
import { changesOf } from '../play/trip/growth';
import type { Journey } from '../play/trip/journey';
import type { NearChest } from '../play/trip/near';
import type { FireSeat } from '../play/trip/runCamp';
import { nearOf, readyNear } from '../play/trip/view3d';
import { sound } from '../sound/engine';
import { RunPanel, type PanelChoice } from '../ui/runPanel';
import { hillMap } from './hillMaps';
import { npcBubbleMs } from './npcs';
import type { PlainMobs } from './plainMobs';
import { GLIDE_MS, LAND_AT, PlainGusts } from './plainGusts';
import type { PlaySpot } from './plays';
import { CHEST_BIG, Treasure } from './run/treasure';
import { groundChest, mid, type LandTricks, type Trick } from './run/trick';
import type { RunCell as Cell, RunMapId, RunSpots, RunThing } from './runMaps';
import { RunFx, type RunProp, type Shine } from './runProps';
import type { RunHost } from './runTrip';
import type { Mate } from './mates';

/**
 * 작은 맵 하나에서 손으로 하는 일(2026-12-27): 바위 밀기, 상자 셋, 쉼터, 낯선 곳. 무엇이 있는지는 맵의 자리(RunSpots)와 서버의 run.here로 안다.
 * 솟는 바람과, 지역마다의 기믹(run/<지역>Tricks.ts)에 묻는 일도 여기서 한다.
 * 하는 일은 모두 맵에서 보이고, 글이 많은 둘(이야기, 동료 바꾸기)만 창을 연다(play/trip/runCamp.ts).
 */

/** 바위: 흔들리는 때, 구르는 때. 구르는 소리(run_roll)는 흔들릴 때부터 커져 1.5초에 가장 크다 */
const ROCK_WOBBLE_MS = 460;
const ROCK_ROLL_MS = 860;
/** 상자: 누른 뒤 뚜껑이 들썩이다 열리고(run_chest의 때), 쇠사슬이 감기고, 챙기기가 열린다. 낯선 곳의 결과를 보고 지도까지(ms) */
const LID_MS = 240;
const CHAIN_MS = 210;
const CHAIN_GAP_MS = 100;
const CHEST_MS = 420;
const ODD_MS = 2300;
/** 이만큼(칸) 가까우면 말을 걸고, 멀어지면 판이 닫힌다 */
const NEAR = 1.5;
/** 떨어진 장비를 줍는 거리(칸) */
const PICK = 0.8;
/** 키운 상자의 눌리는 반 너비(px) */
const CHEST_HALF = 22;
/** 떨어진 장비, 쉼터의 짐, 낯선 곳에 드는 금빛(보물상자를 1로 본 크기) */
const SMALL = 0.6;
/** 상자가 아닌 것(Trick.thing): 여는 모습은 맵에서만 본다 */
const NOT_CHEST = new Set(['항아리', '꽃봉오리']);
/** 장비 그림 묶음(gear-96.png와 같은 차례)의 가로 칸 수와 한 칸(px) */
const GEAR_COLS = 8;
const GEAR_PX = 96;
/** 쉼터에 앉은 뒤 도시락을 나눠 먹기까지(ms) */
const MEAL_MS = 1100;
/** 이미 떨어뜨린 장비의 번호. 같은 것을 두 번 보이지 않는다 */
const dropped = new Set<string>();
const FAR = 3;
/** 이 기기에서 연 상자(판:칸:몇째). 서버는 plain과 lucky가 어느 상자였는지 모른다 */
const BOX_KEY = 'run-box';
const CHESTS: Readonly<Record<string, string>> = { wood: '나무 상자', iron: '쇠 상자', stone: '돌 상자' };

export interface CellTrip {
  j: Journey;
  mobs(): PlainMobs | null;
  /** 본 무리의 자리. 장치는 이 무리에만 듣고, 이긴 뒤에는 null이다 */
  spot(): SpotKey | null;
  /** 무리들 가운데 화면이 함께 담을 자리. first는 장치가 먼저 보이려는 자리 */
  toward(first: { x: number; y: number } | null): { x: number; y: number };
  /** 체력과 챙긴 것을 새로 그린다 */
  show(): void;
  /** 판의 모습대로 다음 것을 연다 */
  next(): void;
  refused(e: unknown): void;
  /** 서버의 답이나 움직임을 기다리는 동안 다른 것을 막는다 */
  hold(on: boolean): void;
  held(): boolean;
  window(open: () => Promise<{ readonly isOpen: boolean; close(): void }>): Promise<void>;
  frame(): { parent: HTMLElement; cover(on: boolean): void };
}

const far = (t: { x: number; y: number }, [x, y]: Cell) => Math.hypot(t.x - x, t.y - y);
const nap = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export class RunCell {
  private readonly fx: RunFx;
  private panel: RunPanel | null = null;
  /** 판이 닫히는 것을 재는 칸 */
  private panelAt: Cell | null = null;
  private dead = false;
  private timer = 0;
  /** 바위 앞까지 걸어가는 중 */
  private pushing = false;
  private pushed = false;
  /** 바위가 강적에 닿았다 */
  private rolled = false;
  private readonly trick: Trick | null;
  private readonly gusts: PlainGusts | null = null;
  private readonly treasure: Treasure | null = null;
  /** 바람에 실려 가는 중, 다음에 탈 바람(spots.lift의 몇째) */
  private air: { landed: boolean } | null = null;
  private leg = 0;
  private lastAt = 0;
  private asked = false;
  /** 바닥에 떨어져 있는 장비 */
  private lying: { piece: RunGear; x: number; y: number; take: Awaited<ReturnType<RunFx['gear']>> } | null = null;
  /** 작은 금빛들. live인 동안 켜져 있다 */
  private readonly glints: { shine: Shine; on: boolean; live: () => boolean }[] = [];
  /** 가까이에서 보고 있는 상자 */
  private near: NearChest | null = null;
  private readonly parked = new WeakSet<Mate>();
  private readonly seated = new Set<string>();

  constructor(
    private readonly host: RunHost,
    private readonly trip: CellTrip,
    private readonly spots: RunSpots,
    readonly kind: string,
    tricks: LandTricks | null = null,
  ) {
    this.fx = new RunFx(host);
    if (spots.lift) {
      this.gusts = new PlainGusts({ scene: host.scene, world: host.world(), turning: host.turning, still: host.still }, spots.lift);
      host.onTurn(() => !this.dead && this.gusts?.redraw());
    }
    // 기믹이 상자의 자리를 재기 전에 키운다. 쇠사슬에 매달린 짐은 도르래와 땅 사이에 꼭 맞아 그대로다.
    if (kind === 'chest' && !spots.hoist) for (const { at } of spots.chests ?? []) host.prop(...at)?.grow(CHEST_BIG);
    this.trick =
      tricks?.make({
        host,
        fx: this.fx,
        spots,
        kind,
        name: this.here?.trick ?? null,
        opened: !!this.run?.here?.opened,
        // 본 무리를 이긴 뒤 남은 무리에는 장치가 닿지 않는다.
        mobs: () => (trip.spot() ? trip.mobs() : null),
        spot: trip.spot,
        use: (...use) => this.add(...use),
        hold: trip.hold,
        held: trip.held,
        alive: () => !this.dead,
      }) ?? null;
    if (kind === 'elite' && spots.rock && this.run?.here?.trick === 'rock') this.raiseRock(spots.rock);
    if (kind === 'chest' && this.chests) {
      this.raiseChests(this.chests);
      this.treasure = new Treasure(host, this.fx, this.chests.map(({ at }) => at), !this.trick?.bare);
      this.treasure.update(0, (i) => this.shines(i));
    }
    if (kind === 'rest') this.raiseCamp();
    const { odd } = this.run?.here ?? {};
    if (kind === 'odd' && odd && spots.odd?.[odd.id]) this.raiseOdd(spots.odd[odd.id]);
  }

  /** 맵에 선 상자들이나, 모래에 묻혀 있다가 드러나는 상자들 */
  private get chests() {
    return this.spots.chests ?? this.spots.prints?.chests;
  }

  /** 상자 i가 금빛으로 빛나는지: 아직 고를 수 있고 눈에 보이는 동안 */
  private shines(i: number) {
    if (!this.here || this.here.opened) return false;
    return this.trick?.lit?.(i) ?? !!this.host.prop(...this.chests![i].at)?.images().length;
  }
  /** 들어서며 비출 보물상자의 자리(칸, 소수) */
  get prize() {
    return this.treasure?.middle ?? null;
  }

  private get run(): RunView | null {
    return this.trip.j.run;
  }
  private get here() {
    return this.run?.stage === 'in' ? this.run.here : null;
  }

  /** 싸움을 시작하는 순간: 해낸 기믹의 이름 */
  meet(): string | null {
    return this.rolled ? 'rock' : (this.trick?.meet?.() ?? null);
  }

  /** 기믹이 세운 그림을 눌렀으면 걸어갈 칸 */
  hit(wx: number, wy: number) {
    return this.trick?.hit?.(wx, wy) ?? null;
  }
  via(to: { x: number; y: number } | null) {
    return this.trick?.via?.(to) ?? null;
  }
  get waiting() {
    return this.trick?.waiting === true;
  }
  get unseen() {
    return this.trick?.unseen === true;
  }
  /** 무리에 더 멀리서 닿는 만큼(칸) */
  get reach() {
    return this.trick?.reach ?? 0;
  }
  /** 싸움이 열리기 전에 보일 장면 */
  knock() {
    return this.trick?.knock?.();
  }
  get nameless() {
    return this.trick?.nameless === true;
  }

  /** 풀숲에 들어서거나 나왔다(칸이 바뀔 때마다) */
  hide(at: { x: number; y: number } | null) {
    const art = hillMap(this.host.map() as RunMapId).tall?.[0]?.sprite;
    if (!art) return;
    this.fx.hide(art, at);
    if (at) sound.play('run_rustle');
  }

  /** 화면이 함께 담을 자리(칸, 소수). 할 일이 끝났으면 null */
  get focus(): { x: number; y: number } | null {
    const { foe, fire, odd } = this.spots;
    const { chests } = this;
    if (!this.run || this.run.stage === 'road') return null;
    // 아직 타지 않은 바람이 있으면 그것부터 보인다.
    const here = !foe || this.trip.spot() ? this.here : null;
    const next = here && this.spots.lift?.[this.leg];
    const first = (here && this.trick?.focus?.()) || (next && mid(next.low)) || null;
    if (foe) return this.trip.toward(first);
    if (first) return first;
    const box = chests?.[chests.length >> 1];
    if (box) return { x: box.at[0] + 0.5, y: box.at[1] + 0.5 };
    // 불을 쬔 뒤에는 문을 본다.
    if (fire) return this.run.here?.used?.includes('fire') ? null : { x: fire.at[0] + 0.5, y: fire.at[1] + 0.5 };
    const thing = odd && this.run.here?.odd && odd[this.run.here.odd.id];
    return thing ? { x: thing.x + thing.w / 2, y: thing.y + thing.d / 2 } : null;
  }

  /** 할 일 쪽으로 화면을 더 당기는 만큼(0~1) */
  get gaze() {
    return this.trick?.gaze?.() ?? 0;
  }

  /** 만질 수 있거나 주울 수 있는 것에 드는 작은 금빛(칸, 소수) */
  private glint(x: number, y: number, size: number, live: () => boolean) {
    this.glints.push({ shine: this.fx.shine(x, y, size), on: false, live });
  }

  private add(id: string, hint: string, cells: readonly Cell[], stand: Cell, live: () => boolean, run: () => void, half?: number) {
    const spot: PlaySpot = { id, kind: 'camp', name: '', hint, cells, half, stand, live: () => !this.dead && live(), run: () => void (this.trip.held() || run()) };
    this.host.addUse(spot);
  }

  /** 서버에 부탁한다. 거절되면 알리고 undefined */
  private async ask<T>(work: () => Promise<T>): Promise<T | undefined> {
    this.trip.hold(true);
    try {
      return await work();
    } catch (e) {
      if (!this.dead) this.trip.refused(e);
      return undefined;
    } finally {
      this.trip.hold(false);
    }
  }

  private open(at: Cell, label: string, choices: readonly PanelChoice[], pick: (id: string) => Promise<boolean>) {
    this.panel?.close();
    this.host.halt();
    this.panelAt = at;
    this.panel = new RunPanel(this.host.root(), label, choices, pick);
  }

  /** 매 프레임 */
  update() {
    const { host, spots } = this;
    const me = host.tile();
    const now = host.scene.time.now;
    this.trick?.update?.(now, Math.min(100, now - this.lastAt));
    this.lastAt = now;
    this.treasure?.update(now, (i) => this.shines(i));
    for (const one of this.glints) {
      const on = one.live();
      if (on !== one.on) one.shine.on((one.on = on));
      if (on) one.shine.turn(now);
    }
    if (this.gusts) this.waft(this.gusts);
    if (this.panel?.isOpen && this.panelAt && (far(me, this.panelAt) > FAR || !host.free())) this.panel.close();
    if (this.pushing && !host.body().moving) {
      this.pushing = false;
      if (spots.rock?.push.some(([x, y]) => x === me.x && y === me.y)) void this.push(spots.rock);
    }
    if (this.lying) {
      const { x, y } = host.at();
      if (Math.hypot(x + 0.5 - this.lying.x, y + 0.5 - this.lying.y) < PICK) void this.sweep();
    }
    if (this.kind === 'rest') this.settle();
    const odd = this.kind === 'odd' && !this.asked && !this.trip.held() ? this.here?.odd : undefined;
    const thing = odd && spots.odd?.[odd.id];
    if (thing && host.free() && (far(me, thing.stand) < NEAR || (me.x >= thing.x - 1 && me.x <= thing.x + thing.w && me.y >= thing.y - 1 && me.y <= thing.y + thing.d))) {
      this.asked = true;
      this.greet(thing);
    }
  }

  // ── 솟는 바람 ──
  /** 바람에 들어서면 실려 간다. 닿을 때까지 조작을 받지 않는다 */
  private waft(gusts: PlainGusts) {
    const { host, trip, air } = this;
    const { moving, ready, gliding, progress } = host.body();
    if (air) {
      if (!air.landed && (!gliding || progress >= LAND_AT)) {
        air.landed = true;
        sound.play('trip_land');
      }
      if (gliding) return;
      this.air = null;
      trip.hold(false);
      return;
    }
    const to = gusts.update(host.tile(), host.at(), moving, host.free() && ready && !trip.held());
    if (!to) return;
    const near = ([x, y]: Cell) => to.x >= x && to.x <= x + 1 && to.y >= y && to.y <= y + 1;
    this.spots.lift?.forEach(({ low, high }, i) => {
      if (near(high)) this.leg = i + 1;
      else if (near(low)) this.leg = i;
    });
    this.air = { landed: false };
    trip.hold(true);
    host.halt();
    host.glide(to, GLIDE_MS);
    sound.play('trip_lift');
  }

  // ── 바위 ──
  private raiseRock(rock: NonNullable<RunSpots['rock']>) {
    void ensureSprites(['land/pl-ball']);
    this.add('run-rock', '밀기 · 바위', rock.cells, rock.push[0], () => !this.pushed, () => {
      const me = this.host.tile();
      if (rock.push.some(([x, y]) => x === me.x && y === me.y)) return void this.push(rock);
      const [x, y] = [...rock.push].sort((a, b) => far(me, a) - far(me, b))[0];
      this.host.walkTo({ x, y });
      this.pushing = true;
    });
  }

  private async push(rock: NonNullable<RunSpots['rock']>) {
    const { host, fx, trip } = this;
    const [from] = rock.cells;
    const prop = host.prop(...from);
    const { foe } = this.spots;
    if (!prop || !foe || this.pushed) return;
    this.pushed = true;
    trip.hold(true);
    host.halt();
    host.face(Math.sign(rock.path[0][0] - from[0]), Math.sign(rock.path[0][1] - from[1]));
    await ensureSprites(['land/pl-ball']);
    sound.play('strike_stone', { at: host.tile() });
    sound.play('run_roll');
    fx.dust(from[0] + 1, from[1] + 1, 4, 1.2);
    await fx.shake(prop, 3, ROCK_WOBBLE_MS, 3);
    if (this.dead) return;
    prop.art(null);
    host.world().openDecor(rock.cells.map(([x, y]) => ({ x, y })), []);
    host.shake(ROCK_ROLL_MS, 0.0016);
    await fx.roll('land/pl-ball', from, rock.path, ROCK_ROLL_MS);
    if (this.dead) return;
    const [x, y] = rock.path[rock.path.length - 1];
    sound.play('run_crash');
    host.shake(240, 0.007);
    void fx.shatter('land/pl-ball', x + 1, y + 1);
    const mobs = trip.mobs();
    const spot = trip.spot();
    if (mobs && spot) {
      const body = mobs.bodyOf(spot);
      mobs.stagger(spot);
      if (body) fx.hurt({ x: body.x, y: body.top - 34 }, 1, 0.9);
    }
    this.rolled = true;
    trip.hold(false);
  }

  // ── 상자 셋 ──
  private raiseChests(chests: NonNullable<RunSpots['chests']>) {
    // 이름이 있는 셋(나무, 쇠, 돌) 가운데 고르는 맵이 아니면 상자는 모두 plain이다.
    const named = this.run?.here?.chests ?? Object.keys(CHESTS);
    const ids = chests.map((_, i) => (named[i] in CHESTS ? named[i] : 'plain'));
    const opened = this.run?.here?.opened;
    const prop = (i: number) => this.host.prop(...chests[i].at);
    if (opened) {
      // 연 뒤에 다시 들어왔다. plain과 lucky는 이 기기에서 연 것을 기억해 두고, 모르면 가운데 것으로 보인다.
      const was = ids.includes(opened) && opened in CHESTS ? ids.indexOf(opened) : (this.box(ids.length) ?? ids.length >> 1);
      if (this.trick?.choose) return void this.trick.choose(was, () => this.lid(prop(was), was), true);
      ids.forEach((_, i) => {
        const box = prop(i);
        if (i === was) this.lid(box, i);
        else if (box) this.fx.chain(box, ...chests[i].at, true);
      });
      return;
    }
    if (this.run?.stage !== 'in') return;
    void ensureSprites(ids.flatMap((_, i) => { const art = this.openArt(i); return art ? spriteViews(art) : []; }));
    ids.forEach((id, i) =>
      this.add(`run-chest-${i}`, `열기 · ${CHESTS[id] ?? this.trick?.thing ?? '상자'}`, [chests[i].at], chests[i].stand, () => !!this.here && !this.asked && !this.trick?.shut?.(i), () => {
        this.asked = true;
        this.host.halt();
        // 이름이 없는 상자는 누른 순간에 해냈는지를 본다.
        const what = id === 'plain' && this.trick?.lucky?.(i) ? 'lucky' : id;
        // 뚜껑은 누르자마자 들썩이고, 서버가 받으면 열린다.
        const box = prop(i);
        const own = this.trick?.choose;
        const shut = box && !own && this.fx.shake(box, 2, LID_MS, 1);
        /** 서버의 답. 오기 전에는 뚜껑이 들썩이기만 한다 */
        let got: Awaited<ReturnType<Journey['chest']>> | undefined;
        const look = () => this.lookIn(() => got);
        if (own) this.trick?.press?.(i);
        else if (!look()) sound.play('run_chest');
        void this.ask(async () => {
          [got] = await Promise.all([this.trip.j.chest(what), shut]);
          this.remember(i);
          if (this.dead) return;
          const lid = () => {
            this.lid(box, i);
            this.fx.light(...chests[i].at);
          };
          if (this.trick?.choose) {
            await this.trick.choose(i, () => {
              if (look()) return lid();
              sound.play('run_chest');
              window.setTimeout(() => !this.dead && lid(), LID_MS);
            }, false);
            await (this.near?.over ?? nap(LID_MS + CHEST_MS));
            if (this.dead) return;
            void this.drop(got.gear, chests[i].at);
            return true;
          }
          if (this.near) {
            // 가까이 보는 동안 맵에서는 열린 채로 서 있다. 다 보면 바로 이어 간다.
            this.lid(box, i);
            ids.forEach((_, k) => k !== i && prop(k) && this.fx.chain(prop(k)!, ...chests[k].at, true));
            await this.near.over;
            if (this.dead) return;
            void this.drop(got.gear, chests[i].at);
            return true;
          }
          lid();
          await nap(CHAIN_MS);
          let n = 0;
          ids.forEach((_, k) => {
            const other = prop(k);
            if (k === i || !other) return;
            window.setTimeout(() => {
              if (this.dead) return;
              sound.play('run_chain');
              this.fx.chain(other, ...chests[k].at);
            }, CHAIN_GAP_MS * n++);
          });
          void this.drop(got.gear, chests[i].at);
          await nap(CHEST_MS);
          return true;
        }).then((ok) => {
          this.near?.close();
          this.near = null;
          if (this.dead) return;
          if (ok) this.trip.next();
          else this.asked = false;
        });
      }, CHEST_HALF),
    );
  }

  /** 고른 상자를 가까이에서 본다(3D). 열 수 없거나 상자가 아니면 null이고 맵에서 연다 */
  private lookIn(got: () => { gear?: RunGear } | undefined) {
    const { run } = this;
    const near = run && !NOT_CHEST.has(this.trick?.thing ?? '') && nearOf('trip-chest', run.land, run.party);
    if (!near) return null;
    return (this.near = near.openNearChest(this.trip.frame(), {
      land: run.land,
      party: run.party,
      may: () => !!got(),
      gear: () => {
        const at = gearFrame(got()?.gear?.id ?? '');
        return at < 0 ? null : [(at % GEAR_COLS) * GEAR_PX, Math.floor(at / GEAR_COLS) * GEAR_PX, GEAR_PX, GEAR_PX];
      },
    }));
  }

  // ── 떨어진 장비 ──
  /** 장비가 from 칸에서 튀어나와 곁의 빈 칸에 떨어진다. 이미 짐에 든 것이라 줍지 않고 떠나도 잃지 않는다. now면 떨어지자마자 줍는다(판이 끝날 때) */
  async drop(piece: RunGear | undefined, [fx, fy]: Cell, now = false) {
    if (!piece || dropped.has(piece.serial) || this.dead) return;
    dropped.add(piece.serial);
    const me = this.host.tile();
    const world = this.host.world();
    // 문이 설 칸과 그 앞의 두 칸은 비워 둔다: 떨어진 것이 문이나 들어가는 자리를 가리지 않는다
    const kept = new Set((hillMap(this.host.map() as RunMapId).run?.doors ?? []).flatMap(({ at: [x, y], face: [dx, dy] }) => [0, 1, 2].map((n) => `${x + dx * n},${y + dy * n}`)));
    const free = [[0, 0], [1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1], [2, 0], [0, 2], [-2, 0], [0, -2], [2, 1], [1, 2], [-2, -1], [-1, -2], [2, -1], [-1, 2], [-2, 1], [1, -2], [2, 2], [-2, -2], [3, 0], [0, 3], [-3, 0], [0, -3]]
      .map(([dx, dy]) => ({ x: fx + dx, y: fy + dy }))
      .filter(({ x, y }) => (x !== me.x || y !== me.y) && !kept.has(`${x},${y}`) && world.isWalkable(x, y));
    // 나와 조금 떨어진 칸이 먼저다: 떨어지는 것과 줍는 것이 따로 보인다
    const spot = free.find((t) => Math.hypot(t.x - me.x, t.y - me.y) >= 1.4) ?? free[0] ?? { x: fx, y: fy };
    const [x, y] = [spot.x + 0.5, spot.y + 0.5];
    window.setTimeout(() => !this.dead && sound.play('item_drop'), 400);
    const take = await this.fx.gear(gearFrame(piece.id), TRIP_ART.grades.indexOf(piece.grade), { x: fx + 0.5, y: fy + 0.5 }, { x, y });
    if (this.dead) return;
    this.lying = { piece, x, y, take };
    this.glint(x, y, SMALL, () => this.lying?.piece === piece);
    if (!now) return;
    await nap(320);
    await this.sweep();
  }
  /** 떨어진 것을 줍는다: 물건이 머리 위로 솟고 이름과 봉인이 뜬다 */
  async sweep() {
    const { lying } = this;
    if (!lying || this.dead) return;
    this.lying = null;
    sound.play('pickup');
    const { LABEL, pct } = await import('../play/trip/bag');
    if (this.dead) return;
    const { name, slot } = lying.piece;
    await lying.take(() => {
      const { x, y } = this.host.at();
      return { x: x + 0.5, y: y + 0.5 };
    });
    if (!this.dead) this.host.float('me', LABEL[slot] ? `${name} ${LABEL[slot]} ${pct(lying.piece)}` : name, 'heal');
  }

  private get boxId() {
    return `${this.run?.id}:${this.run?.at}:`;
  }
  private remember(i: number) {
    try {
      localStorage.setItem(BOX_KEY, `${this.boxId}${i}`);
    } catch {
      // 저장하지 못하면 다시 들어왔을 때 가운데 것이 열려 보인다.
    }
  }
  /** 이 판의 이 칸에서 연 상자. 이 기기에서 열지 않았으면 undefined */
  private box(count: number): number | undefined {
    try {
      const kept = localStorage.getItem(BOX_KEY);
      const i = kept?.startsWith(this.boxId) ? Number(kept.slice(this.boxId.length)) : -1;
      return i >= 0 && i < count ? i : undefined;
    } catch {
      return undefined;
    }
  }

  /** 맵에 선 상자의 열린 그림(이름 뒤에 -open, 옆을 보는 것은 -open-x). 상자가 아닌 것(꽃봉오리)이면 null이고, 여는 모습은 기믹이 그린다 */
  private openArt(i: number): SpriteName | null {
    const [x, y] = this.chests![i].at;
    const shut = hillMap(this.host.map() as RunMapId).props?.find((p) => p.x === x && p.y === y)?.sprite;
    return shut ? (groundChest(shut).replace(/(-x)?$/, '-open$1') as SpriteName) : null;
  }

  private lid(prop: RunProp | undefined, i: number) {
    const name = this.openArt(i);
    if (!name) return;
    void ensureSprites(spriteViews(name)).then(() => !this.dead && prop?.art(name));
  }

  // ── 쉼터 ──
  private raiseCamp() {
    const { fire, pack, tent } = this.spots;
    const used = (what: 'fire' | 'pack') => !this.here || this.here.used?.includes(what) === true;
    if (fire) this.add('run-fire', '쉬기 · 모닥불', [fire.at], fire.stand, () => !used('fire'), () => void this.rest(fire.at));
    if (fire && this.run?.here?.used?.includes('fire')) this.fx.blaze(...fire.at);
    if (pack) this.add('run-pack', '챙기기 · 짐', [pack.at], pack.stand, () => !used('pack') && !this.panel?.isOpen, () => this.unpack(pack.at));
    if (pack) this.glint(pack.at[0] + 0.5, pack.at[1] + 0.5, SMALL, () => !used('pack'));
    if (tent) this.add('run-tent', '동료 바꾸기 · 천막', tent.cells, tent.stand, () => !!this.here, () => void this.swap());
    this.seatTalks();
    this.host.onTurn(() => {
      if (this.dead) return;
      for (const mate of this.host.mates()) if (this.parked.has(mate)) this.pose(mate);
    });
    const { meal, run } = this.trip.j;
    if (meal) {
      if (run) void import('../play/trip/runCamp').then(({ warmLunch }) => warmLunch(run.party), () => undefined);
      this.timer = window.setTimeout(() => void this.eat(), MEAL_MS);
    }
    sound.overlay('trip_camp');
    sound.play('camp_in');
  }

  /** 두 동료를 통나무에 앉힌다. 그림이 늦게 오거나 동료를 바꾸면 새로 온 사람을 앉힌다 */
  private settle() {
    const { seats } = this.spots;
    if (!seats || this.run?.status !== 'on') return;
    for (const mate of this.host.mates()) {
      if (this.parked.has(mate)) continue;
      if (!seats[this.run.party.indexOf(mate.note.id)]) continue;
      this.parked.add(mate);
      this.pose(mate);
    }
  }

  /** 그림이 아직 없어도 통나무에서 말을 걸 수 있다. */
  private seatTalks() {
    const { seats } = this.spots;
    if (!seats || !this.run) return;
    for (const [i, id] of this.run.party.entries()) {
      const seat = seats[i];
      if (!seat) continue;
      if (this.seated.has(`${i}:${id}`)) continue;
      this.seated.add(`${i}:${id}`);
      const { name } = this.trip.j.rules.heroes[id];
      const [x, y] = seat.at;
      this.add(`run-seat-${id}`, `대화하기 · ${name}`, [seat.at], [x + seat.face[0], y + seat.face[1]], () => !!this.here && this.run?.party[i] === id, () => void this.talk(id));
    }
  }

  private pose(mate: Mate) {
    const seat = this.spots.seats?.[this.run?.party.indexOf(mate.note.id) ?? -1];
    if (seat) mate.park({ x: seat.at[0], y: seat.at[1] }, (avatar) => this.host.seat(avatar, seat.face));
  }

  private async rest(at: Cell) {
    const was = this.run?.hp ?? {};
    const got = await this.ask(() => this.trip.j.rest());
    if (!got || this.dead) return;
    this.fx.blaze(...at);
    sound.play('camp_rest');
    this.trip.show();
    const lines = this.gains(Object.keys(got.healed ?? {}), was);
    if (!(await this.sit({ healed: lines, failed: () => this.tell(lines) }))) this.tell(lines);
  }

  /** 사람마다 찬 체력 */
  private gains(crew: readonly string[], was: RunView['hp']) {
    return crew.flatMap((who) => {
      const [a, b] = [was[who]?.hp, this.run?.hp[who]?.hp];
      return a !== undefined && b !== undefined && b > a ? [[who, `체력 ${a} → ${b}`] as const] : [];
    });
  }

  /** 불가에 앉아 본다(3D). 열 수 없으면 false이고 예전처럼 맵과 창에서 한다 */
  private async sit(more: Partial<FireSeat>) {
    const { run } = this;
    const near = run && nearOf('trip-camp', run.land, run.party);
    if (!near || this.trip.held()) return false;
    this.panel?.close();
    await this.trip.window(async () =>
      near.openRunFire(this.trip.frame(), this.trip.j, run.land, {
        party: run.party,
        taleOf: (who) => this.here?.tales?.[who],
        tell: (who, reply) => this.reply(who, reply),
        failed: () => undefined,
        ...more,
      }),
    );
    return true;
  }
  private async reply(who: string, reply: 0 | 1) {
    const { gain } = await this.trip.j.talk(who, reply);
    if (gain > 0) this.host.affinityChanged();
    return gain ?? 0;
  }

  /** 바뀐 숫자가 내 머리 위에 사람마다 한 줄씩 뜬다. 셋이 붙어 서면 저마다의 머리 위로는 겹친다 */
  private tell(lines: Iterable<readonly [who: string, line: string]>, name = '') {
    const { heroes } = this.trip.j.rules;
    const all = [name, ...[...lines].map(([who, line]) => (heroes[who] ? `${heroes[who].name} ${line}` : line))].filter(Boolean);
    if (all.length) this.host.float('me', all.join('\n'), 'heal');
  }

  /** 챙겨 온 도시락을 나눠 먹는다(판마다 첫 쉼터에서 한 번). 다른 창이 열려 있으면 닫힌 뒤에 */
  private async eat(): Promise<void> {
    const { j } = this.trip;
    if (this.dead || !j.meal) return;
    await this.trip.window(async () => {
      const { openRunLunch } = await import('../play/trip/runCamp');
      const meal = j.meal!;
      j.meal = null;
      if (meal.gain > 0) this.host.affinityChanged();
      return openRunLunch(this.trip.frame(), j, j.run!.land, j.run!.party, meal);
    });
    if (!this.dead && j.meal) this.timer = window.setTimeout(() => void this.eat(), 600);
  }

  private unpack(at: Cell) {
    const items = this.trip.j.rules.items ?? [];
    this.open(at, '챙기기', items.map(({ id, name }) => ({ id, text: name, icon: id })), async (id) => {
      const had = this.run?.items[id] ?? 0;
      const got = await this.ask(() => this.trip.j.pack(id));
      if (!got || this.dead) return !!got;
      sound.play('item_drop');
      const prop = this.host.prop(...at);
      if (prop) void this.fx.shake(prop, 2, 260);
      this.host.float('me', `${items.find((item) => item.id === id)?.name ?? ''} ${had} → ${this.run?.items[id] ?? had}`, 'heal');
      this.trip.show();
      return true;
    });
  }

  private async talk(who: string) {
    const { j } = this.trip;
    this.panel?.close();
    const tale = this.here?.tales?.[who];
    if (!tale) {
      const lines = j.words.lines[who]?.again ?? [];
      const line = lines[Math.floor(Math.random() * lines.length)];
      if (!line) return;
      if (this.host.mates().some((mate) => mate.note.id === who)) this.host.say(who, line, npcBubbleMs(line));
      else this.host.toast(`${j.rules.heroes[who].name} · ${line}`);
      return;
    }
    if (await this.sit({ who })) return;
    await this.trip.window(async () => {
      const { openRunTalk } = await import('../play/trip/runCamp');
      return openRunTalk(this.trip.frame(), j, j.run!.land, who, tale, (reply) => this.reply(who, reply));
    });
  }

  private async swap() {
    const { j } = this.trip;
    this.panel?.close();
    await this.trip.window(async () => {
      const { openRunSwap } = await import('../play/trip/runCamp');
      return openRunSwap(this.trip.frame(), j, j.run!.land, j.run!.party, async (two) => {
        await j.swap(two);
        this.seatTalks();
        this.trip.show();
        readyNear('trip-camp', j.run!.land, j.run!.party);
      });
    });
  }

  // ── 낯선 곳 ──
  private raiseOdd(thing: RunThing) {
    const cells: Cell[] = [];
    for (let y = 0; y < thing.d; y++) for (let x = 0; x < thing.w; x++) cells.push([thing.x + x, thing.y + y]);
    this.glint(thing.x + thing.w / 2, thing.y + thing.d / 2, (SMALL * (thing.w + thing.d)) / 2, () => !!this.here?.odd);
    this.add('run-odd', '살펴보기', cells, thing.stand, () => !!this.here?.odd && !this.panel?.isOpen, () => this.greet(thing));
  }

  /** 동료가 한마디 하고 두 갈래가 뜬다 */
  private greet(thing: RunThing) {
    const odd = this.here?.odd;
    if (!odd) return;
    this.asked = true;
    sound.play('nook_in');
    this.host.say(odd.who, odd.say, 12_000);
    this.open(thing.stand, '낯선 곳', [{ id: 'a', text: odd.a }, { id: 'b', text: odd.b }], async (pick) => {
      const was = this.run!;
      const got = await this.ask(() => this.trip.j.odd(pick as 'a' | 'b'));
      if (!got || this.dead) return !!got;
      void this.answer(thing, odd.who, pick, got.odd, was);
      return true;
    });
  }

  private async answer(thing: RunThing, who: string, pick: string, got: Awaited<ReturnType<Journey['odd']>>['odd'] | undefined, was: RunView) {
    const { host, fx } = this;
    this.timer = window.setTimeout(() => this.trip.next(), ODD_MS);
    if (got?.text) host.say(who, got.text, ODD_MS + 800);
    if (pick === 'a') {
      const prop = host.prop(thing.x, thing.y);
      sound.play('run_rustle');
      fx.dust(thing.x + thing.w / 2, thing.y + thing.d, 4);
      if (prop) await fx.shake(prop, 3, 420, 3);
      if (this.dead) return;
      if (got?.who && got.n < 0) {
        host.float(got.who, `−${-got.n}`, 'damage');
        sound.play('trip_hurt');
      }
      if (got?.gift) {
        const me = host.tile();
        // 선 칸 곁의 빈 칸에 떨어진다.
        const [x, y] = [[0, 1], [1, 0], [0, -1], [-1, 0]].map(([dx, dy]) => [thing.stand[0] + dx, thing.stand[1] + dy] as const).find(([a, b]) => (a !== me.x || b !== me.y) && host.world().isWalkable(a, b)) ?? thing.stand;
        await fx.bundle(x, y);
        if (this.dead) return;
        sound.play('item_drop');
        const { rules } = this.trip.j;
        const gift = rules.gifts.find(({ id }) => id === got.gift);
        const lines = new Map<string, string>();
        for (const { who: one = '', word, was: a, now: b } of gift ? changesOf(rules, was, gift) : []) lines.set(one, `${lines.has(one) ? `${lines.get(one)}, ` : ''}${word} ${a} → ${b}`);
        this.tell(lines, gift?.name);
      }
    } else if (got && got.n > 0) {
      sound.play('trip_heal');
      this.tell(this.gains(['me', ...(this.run?.party ?? [])], was.hp));
    }
    this.trip.show();
  }

  destroy() {
    this.dead = true;
    this.near?.close();
    clearTimeout(this.timer);
    this.panel?.close();
    this.treasure?.destroy();
    this.trick?.destroy?.();
    this.gusts?.destroy();
    this.fx.destroy();
    if (this.kind === 'rest') sound.overlay(null);
  }
}
