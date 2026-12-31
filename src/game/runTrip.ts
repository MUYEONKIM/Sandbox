import type Phaser from 'phaser';
import { journeyHunts } from './landmarkGuests/route';
import type { JourneyStep } from '../net/guestJourney';
import type { MateNote } from '../net/mates';
import type { PlainPack, SpotKey } from '../net/plains';
import { heroBook, type RunNode, type RunView } from '../net/run';
import { heartBook, type StoryMoment } from '../net/heartScene';
import { TripError } from '../net/trip';
import { Journey } from '../play/trip/journey';
import { runBack } from '../play/trip/runBack';
import { dropVeil, type Veil } from '../play/trip/veil';
import { dropNear, nearOf, readyNear, type NearId } from '../play/trip/view3d';
import type { BgmKey } from '../sound/catalog';
import { sound } from '../sound/engine';
import { showNewVersion } from '../ui/newVersion';
import { PlainHud } from '../ui/plainHud';
import { hillMap, type HillSpots } from './hillMaps';
import type { MapId } from './maps';
import { PlainCaps } from './plainCaps';
import { PLAIN_FLAG } from './plainMaps';
import { PlainMobs, readyFoeArt, readyTagInk, type Sheet } from './plainMobs';
import type { PlainHost, RoadGate } from './plainTrip';
import type { SpriteName } from '../art/sprites';
import type { Avatar } from './avatar';
import type { GaleSky } from './galeSky';
import type { Mate } from './mates';
import { gridToWorld } from '../iso';
import { RunCell } from './runCell';
import { doorReady, readyDoor, RunDoor, type DoorSpot } from './run/doors';
import { landTricks, type LandTricks } from './run/trick';
import { dressRun, isRunMap, RUN_MAPS, runRegion, type RunMapId } from './runMaps';
import type { RunProp } from './runProps';
import type { Tile, World } from './world';
import { isBetweenMap } from './run/betweenMaps';
import type { BetweenVisit } from './run/betweenVisit';

const KNOWN_LANDS = new Set((Object.keys(RUN_MAPS) as RunMapId[]).filter((map) => !isBetweenMap(map)).map(runRegion));

/**
 * 갈림길 한 판의 조종(2026-12-27): 지도에서 고르면 작은 맵으로 옮기고, 거기서 할 일을 마치면 문이 하나 선다. 문으로 들어가면 지도가 펼쳐져 다음 칸을 고른다(2026-12-29).
 * 전투와 강적 칸에는 무리가 여럿이고 닿은 무리와 하나씩 싸운다. 본 무리(0번)만 장치를 쓴다.
 * 판의 모습은 늘 서버의 것(Journey.run)이고, 여기서는 어디에 서 있는지와 무엇을 열지만 정한다. 어디서 이어 하는지는 follow 하나가 정한다.
 * 깃발을 쓰거나 작은 맵에 들어갈 때 처음 읽는다.
 */

/** 작은 맵에 들어선 뒤, 창을 닫은 뒤 이만큼은 닿아도 싸우지 않는다 */
const ENTER_CALM_MS = 500;
const WINDOW_CALM_MS = 700;
/** 한 무리를 이긴 뒤 이만큼은 다른 무리에 닿아도 싸우지 않는다. 눌러서 다가간 무리는 받는다 */
const WON_CALM_MS = 2000;
/** 이만큼 조작이 없으면 몬스터가 다가와 닿아도 싸우지 않는다 */
const IDLE_MS = 60_000;
const ART_WAIT_MS = 1500;
const FIGHT_FADE = 0.33;
/** 몬스터가 쓰러지는 것을 보이고 챙기기를 여는 사이. 군주는 조금 더 본다 */
const FELL_MS = 380;
const LORD_FELL_MS = 900;
/** 장비가 떨어질 때는 바닥에 닿는 것까지 본다 */
const GEAR_FELL_MS = 900;
/** 풀숲에서 나와 이만큼 걷는 동안에도 무리가 나를 알아채지 못한다. 그동안 등 뒤에서는 이만큼(칸) 더 멀리서 닿는다 */
const HUSH_STEPS = 3;
const HUSH_REACH = 1;
/** 화면이 할 일 쪽으로 기우는 정도, 가장 많이 기우는 정도(화면의 비율), 되돌아오는 때(ms) */
const LEAN = 0.5;
const LEAN_MAX = { x: 0.33, y: 0.2 };
const LEAN_MS = 600;
/** 보는 할 일이 바뀌었을 때 옮겨 가는 빠르기(ms) */
const AIM_MS = 220;
/** 들어선 뒤 보물상자를 가운데에 비추는 때와, 나에게 다 돌아온 때(ms) */
const GLANCE_MS = 560;
const GLANCED_MS = 1100;
/** 다른 무리가 이만큼(칸) 더 가까워야 보는 쪽을 바꾼다 */
const TURN_NEAR = 1.5;
/** 문을 누른 뒤 그 앞까지 걷기를 기다리는 가장 긴 때, 길이 막혀 선 것으로 보는 때, 문 안으로 한 걸음 들어서는 때, 문 그림을 기다리는 때(ms) */
const WALK_MAX_MS = 9000;
const STUCK_MS = 500;
const STEP_IN_MS = 160;
const DOOR_ART_MS = 2500;
const CALM = matchMedia('(prefers-reduced-motion: reduce)');
/** 지도가 화면을 덮은 뒤 나를 문 앞으로 옮기는 때(ms) */
const STEP_OUT_MS = 320;
/** 막 할 일을 마친 사람에게서 이만큼(걸음)은 떨어진 문이 먼저다. 곁의 동료를 가리지 않는다 */
const DOOR_NEAR = 3;
/** 들어선 지 이만큼 안에 서는 문은 솟지 않고 서 있다(ms) */
const QUIET_MS = 400;
/** 문을 담을 때 비워 두는 화면의 몫: 위는 체력, 아래는 단추 */
const DOOR_PAD = { x: 0.01, top: 0.24, bottom: 0.23 };
/** 문이 솟을 때 내가 화면 밖으로 나가더라도 문을 온전히 비추는 때(ms) */
const DOOR_SHOW_MS = 1300;
/** 장막이 덮인 채 맵을 기다리는 가장 긴 때 */
const VEIL_MAX_MS = 9000;
/** 장막을 걷기 전에 뒤의 화면을 기다리는 가장 긴 시간: 작은 맵은 미리 구워 두어 짧게 본다 */
const UNVEIL_MS = 160;

/** 지역마다의 몬스터 그림 장 */
const SHEETS: Readonly<Record<string, Sheet>> = { marsh: 'field-marsh', forest: 'field-forest', cliff: 'field-cliff', prism: 'field-prism', cloud: 'field-cloud', star: 'field-star', cave: 'field-cave', abyss: 'field-abyss', hell: 'field-hell', bone: 'field-bone', volcano: 'field-volcano', castle: 'field-castle', dragon: 'field-dragon' };
/** 전투 맵에만 있는 자리. 빛버섯(glow)은 다른 맵에도 있어 무리가 어슬렁거리는 맵만 친다 */
const FIGHT_SPOTS = ['grass', 'ripple', 'dive', 'mirror', 'flash', 'tail', 'gong', 'bubble', 'march', 'mirage', 'fuse', 'portrait', 'slide'];
const isFight = (id: RunMapId) => {
  const spots = hillMap(id).run!;
  return FIGHT_SPOTS.some((k) => k in spots) || (!!spots.glow && !!spots.foe?.r);
};
const sheetOf = (land: string): Sheet => SHEETS[land] ?? 'field';

/** 맵 위 몬스터의 자리(plainMobs.ts). 이름표의 크기와 곡도 이 이름으로 갈린다 */
const PLACE: Partial<Record<RunNode['kind'], 'field' | 'pass' | 'court'>> = { fight: 'field', elite: 'pass', boss: 'court' };
/** 3D로 보는 순간이 있는 칸(play/trip/view3d.ts) */
const NEAR: Partial<Record<RunNode['kind'], NearId>> = { rest: 'trip-camp', chest: 'trip-chest', boss: 'trip-gate' };
/** 싸움이 있는 칸에서 이어진 칸의 3D를 받기 시작하는 때: 맵이 다 선 뒤(ms) */
const NEAR_MS = 1500;
const SONG: Partial<Record<RunNode['kind'], BgmKey>> = { fight: 'trip_battle', elite: 'trip_elite', boss: 'trip_lord' };

export interface RunHost extends PlainHost {
  /** 장막 밑에서 바로 옮긴다(화면을 어둡게 하지 않는다) */
  swift(to: MapId, arrival: Tile, done?: () => void): void;
  /** 곧 들어갈 수 있는 맵들을 미리 굽는다 */
  prepare(ids: readonly MapId[]): void;
  story(moment: StoryMoment, voyage: string | null, saved?: (picks: Record<string, string>) => void): Promise<void>;
  lamp(at: Tile, height?: number): { moveTo(at: Tile): void; setStrength(value: number): void };
  face(dx: number, dy: number): void;
  /** 나. 그림 속으로 드나들 때 숨기고, 바닥에 비출 때 본다 */
  self(): Avatar;
  /** 내 그림. 보고 따라 그리는 데만 쓴다 */
  figure(): Phaser.GameObjects.Image;
  /** 확인 창 */
  ask(title: string, yes: string, act: () => void): void;
  /** 자료의 위쪽 귀퉁이 칸으로 찾는 맵의 물건 */
  prop(x: number, y: number): RunProp | undefined;
  /** 이 자리들(월드 px)을 덮는 맵의 물건을 늘 반투명하게 둔다. 부를 때와 화면을 돌릴 때 한 번씩 본다. 빈 채로 부르면 다시 보고, null이면 거둔다 */
  keepClear(boxes?: (() => readonly { x: number; y: number; w: number; h: number; depth: number }[]) | null): void;
  /** 맵 자료의 trees에 적은 한 칸 소품의 그림 */
  tree(x: number, y: number): Phaser.GameObjects.Image | undefined;
  texture(name: SpriteName): string;
  walkTo(tile: Tile): void;
  /** 나를 따라오는 둘 */
  mates(): readonly Mate[];
  /** 지금 칸의 통나무에 앉힌다 */
  seat(avatar: Avatar, face: readonly [number, number]): void;
  /** 동료(이름)나 나('me')의 머리 위 말풍선과 떠오르는 글자 */
  say(who: string, text: string, ms: number): void;
  float(who: string, text: string, kind: 'damage' | 'heal'): void;
  shake(ms: number, power: number): void;
  /** 나와 따라오는 둘과 내 펫이 잿빛으로 물든 단(ashTextures.ts, 0이면 제 빛깔) */
  ash(step: number): void;
  /** 물들 사본 하나를 미리 굽는다. 다 있으면 false */
  warmAsh(): boolean;
  /** 걸음이 이만큼 느려진다(1이 평소) */
  tread(slow: number): void;
  /** 내 펫이 그 칸에 앉아 기다린다(null이면 다시 따라온다) */
  petWait(at: Tile | null): void;
  /** 화면이 나에게서 이만큼(px) 비켜 본다 */
  look(dx: number, dy: number): void;
  /** 화면을 돌린 뒤 내가 움직일 때까지 카메라를 붙잡고 있는지 */
  held(): boolean;
  /** 붙잡은 카메라를 놓고, 그때 화면의 가운데가 나에게서 얼마나 떨어져 있었는지(px) 준다. 아직 도는 중이면 null */
  letGo(): { x: number; y: number } | null;
  /** 먹구름 바다의 번개 */
  readonly gale: GaleSky;
  /** 느린 포물선으로 그 칸까지 뛴다. 막힌 칸은 보지 않는다 */
  leap(to: Tile, ms: number): void;
  /** 물속에서 살짝 떠올랐다가 그 칸까지 천천히 떠 간다 */
  drift(to: Tile, ms: number): void;
  /** 얼음 위를 그 칸까지 미끄러진다. 동료와 펫은 round가 저마다의 칸에서 알려 주는 칸들로 걸어서 따라온다 */
  slip(to: Tile, ms: number, round: (from: Tile) => readonly Tile[]): void;
  /** 걷지 않고 그 칸에 세운다 */
  stand(tile: Tile, face: readonly [number, number]): void;
}

interface Win {
  readonly isOpen: boolean;
  close(): void;
}
const nodeOf = (run: RunView): RunNode | null => (run.at === null ? null : (run.road.find((n) => n.id === run.at) ?? null));
const cellKey = (x: number, y: number) => x * 1000 + y;
/** 그 칸에서 걸어서 닿는 칸마다의 걸음 수 */
function stepsFrom(world: World, from: Tile) {
  const steps = new Map([[cellKey(from.x, from.y), 0]]);
  const line = [from];
  for (const at of line) {
    const next = steps.get(cellKey(at.x, at.y))! + 1;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const to = { x: at.x + dx, y: at.y + dy };
        if (steps.has(cellKey(to.x, to.y)) || !world.canWalk(at, dx, dy)) continue;
        steps.set(cellKey(to.x, to.y), next);
        line.push(to);
      }
    }
  }
  return steps;
}
const nap = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export class RunTrip {
  private j: Journey | null = null;
  private mobs: PlainMobs | null = null;
  /** 본 무리의 자리. 이긴 뒤에는 null이다 */
  private spot: SpotKey | null = null;
  /** 남은 무리마다의 번호와 터의 가운데(칸, 소수) */
  private readonly packs = new Map<SpotKey, { readonly n: number; readonly x: number; readonly y: number }>();
  /** 화면이 함께 담는 무리와, 눌러서 다가가는 무리 */
  private facing: SpotKey | null = null;
  private tapped: SpotKey | null = null;
  private wonUntil = 0;
  /** 이때까지는 솟는 문을 먼저 비춘다 */
  private showUntil = 0;
  private hud: PlainHud | null = null;
  private open: Win | null = null;
  private veil: Veil | null = null;
  /** 먹 장막 대신 군주의 문이 덮고 있다. 다 열릴 때까지 맵을 그리지 않는다 */
  private gated = false;
  private party = '';
  private cell: RunCell | null = null;
  /** 다음 칸을 고르러 가는 문 */
  private door: RunDoor | null = null;
  /** 문이 선 칸에 이미 들어서 있다 */
  private inDoor = false;
  private visit: BetweenVisit | null = null;
  private departure: string | null = null;
  /** 다가가면 켜지는 빛버섯 */
  private caps: PlainCaps | null = null;
  private tricks: LandTricks | null = null;
  /** 풀숲 칸과, 풀숲을 나온 뒤 걸은 칸 수 */
  private grass: ReadonlySet<number> | null = null;
  private outOfGrass = Infinity;
  private stood = -1;
  /** 화면이 할 일 쪽으로 기운 정도(0~1)와 마지막으로 준 값 */
  private lean = 0;
  private leanTo = { x: 0, y: 0 };
  private lordTurn: { x: number; y: number; at: number } | null = null;
  /** 지금 보는 할 일의 자리(칸, 소수). 할 일이 바뀌면 천천히 옮겨 간다 */
  private aim = { x: 0, y: 0 };
  private leaned = '0,0';
  private lastAt = 0;
  /** 보물상자를 비추기 시작한 때 */
  private glanceAt = -Infinity;
  /** 창을 여닫거나 서버의 답을 기다리거나 옮기는 중 */
  busy = false;
  private calmUntil = 0;
  /** 진 판을 되돌린 뒤: 문이 서면 지도부터 편다 */
  private woke = false;
  private enteredAt = 0;
  private touchedAt = 0;
  private tagsShown = true;
  private readonly touched = () => void (this.touchedAt = performance.now());

  constructor(private readonly host: RunHost) {}

  get run(): RunView | null {
    return this.j?.run ?? null;
  }

  /** 함께 걷는 둘(이동 알림에 싣는 꼴) */
  get mate(): MateNote | null {
    const { j, run } = this;
    if (!j || run?.status !== 'on' || !isRunMap(this.host.map())) return null;
    const [first, second] = run.party.map((id): MateNote => ({ kind: 'npc', id, name: j.rules.heroes[id].name }));
    return { ...first, with: second };
  }

  private async load() {
    const j = await Journey.open();
    this.j?.close();
    this.j = j;
    if (!j) return null;
    // 다른 기기에서 이어 했다: 열린 것을 닫고 서버의 모습대로 다시 연다.
    j.onReset = () => setTimeout(() => void this.restart());
    j.onLink = (down) => down && this.host.toast('다시 잇는 중');
    return j;
  }

  private async restart() {
    this.open?.close();
    this.open = null;
    this.busy = false;
    this.show();
    await this.follow();
  }

  /** 화면들은 처음 쓸 때 읽는다 */
  private screens() {
    return Promise.all([import('../play/trip/road'), import('../play/trip/gift'), import('../play/trip/roadEnd'), import('../play/trip/plain'), import('../play/trip/growthPage')]).then(([a, b, c, d, e]) => ({ ...a, ...b, ...c, ...d, ...e }));
  }
  private get frame() {
    return { parent: this.host.root(), cover: (on: boolean) => this.host.cover(on), shade: () => this.host.shade() };
  }
  private get landName() {
    return this.j?.lands.find(({ id }) => id === this.run?.land)?.name ?? '';
  }

  // ── 깃발 ──
  /** 깃발에서 F. 하던 판이 있으면 이어 하고 true, 갈림길로 하는 지역이 있으면 그 길을, 꺼져 있으면 null */
  async gate(): Promise<RoadGate | true | null> {
    if (this.busy || this.open?.isOpen) return true;
    const j = await this.load();
    if (!j) return null;
    if (this.host.map() !== 'plains') return true;
    sound.needTrip();
    if (j.run && j.run.status !== 'quit') {
      await this.follow();
      return true;
    }
    const lands = new Set(j.lands.filter(({ id, open }) => open && KNOWN_LANDS.has(id)).map(({ id }) => id));
    void this.screens();
    // 첫 줄은 늘 전투다. 지역과 동료를 고르는 동안 전투 맵부터 굽는다(마지막에 열린 지역).
    const land = [...lands].at(-1);
    if (land) this.host.prepare((Object.keys(RUN_MAPS) as RunMapId[]).filter((id) => runRegion(id) === land && isFight(id)));
    return {
      lands,
      heroes: heartBook.loaded && !heartBook.hasStoryApi ? Promise.resolve(null) : heroBook(),
      go: async (two, land, heroes, food, pal) => {
        if (!lands.has(land)) {
          showNewVersion();
          return;
        }
        await j.start(two, land, heroes, food, pal);
        // 고르는 창이 닫힌 바로 뒤에 지도를 연다.
        setTimeout(() => void this.road());
      },
    };
  }

  // ── 판의 모습대로 ──
  /** 판의 모습(status, stage, at)에 맞는 곳으로 가서 맞는 것을 연다. 새로 고침, 다시 들어옴, 다른 기기가 모두 이 길이다 */
  private async follow() {
    const { run, host } = this;
    const here = host.map();
    if (!run || run.status === 'quit') return isRunMap(here) ? this.home() : undefined;
    const at = nodeOf(run);
    if (!KNOWN_LANDS.has(run.land) || (at && !isRunMap(at.map))) {
      showNewVersion();
      return;
    }
    if (run.status !== 'on') return this.end();
    if (!at) {
      if (isRunMap(here)) await this.home();
      return this.road();
    }
    if (here !== at.map) return this.move(at.map);
    if (run.stage === 'fight') return this.fight();
    if (run.stage === 'gift') return this.gift();
    // 쉼터, 보물, 낯선 곳은 들어설 때부터 다음 칸이 와 있다.
    if (run.stage === 'road' || run.next.length) return this.raiseDoor();
  }

  /** 장막을 덮고 그 작은 맵으로 간다. 다 덮이면 끝나고, 장막은 맵에 닿은 뒤 enter가 걷는다 */
  private async move(map: string, picked = false): Promise<void> {
    if (!isRunMap(map)) {
      showNewVersion();
      return;
    }
    this.busy = true;
    const { host } = this;
    const { enter, doors } = hillMap(map).run!;
    // 할 일을 마친 맵에 돌아온 것이면 첫 문 앞에 선다. 들머리에서는 걸어서 문에 닿지 못하는 맵이 있다.
    const door = this.run?.stage === 'road' && nodeOf(this.run)?.map === map ? doors?.[0] : undefined;
    const [x, y] = door ? [door.at[0] + door.face[0], door.at[1] + door.face[1]] : enter.at;
    const face = door ? ([-door.face[0], -door.face[1]] as const) : enter.face;
    const tale = this.run?.here?.odd?.id;
    if (tale) dressRun(map, tale);
    const { run } = this;
    // 지도에서 군주의 칸을 골랐을 때만 문이 열린다. 다시 들어온 것이면 먹 장막이다.
    const near = picked && run && nodeOf(run)?.kind === 'boss' ? nearOf('trip-gate', run.land, run.party) : null;
    const veil = (this.veil = near ? near.openGate({ parent: host.root(), cover: (on) => host.cover(on) }, run!.land, run!.party, run!.id) : dropVeil(host.root()));
    this.gated = !!near;
    host.halt();
    host.swift(map, { x, y }, () => host.face(...face));
    setTimeout(() => this.veil === veil && this.unveil(), VEIL_MAX_MS);
    return veil.down;
  }

  private unveil() {
    const { veil } = this;
    this.veil = null;
    return veil?.lift(UNVEIL_MS);
  }

  /** 마을의 깃발 앞으로 */
  private async home() {
    this.busy = true;
    const veil = dropVeil(this.host.root());
    this.host.halt();
    await Promise.all([veil.down, new Promise<void>((done) => this.host.swift('plains', { ...PLAIN_FLAG }, done))]);
    void veil.lift();
    this.busy = false;
  }

  // ── 맵 ──
  async enter() {
    const map = this.host.map();
    if (!isRunMap(map)) return;
    const world = this.host.world();
    const here = () => this.host.world() === world;
    this.busy = true;
    try {
      if (isBetweenMap(map)) {
        const { openVisit } = await import('./run/betweenVisit');
        if (!here()) return;
        const visit = await openVisit(this.host, map, here);
        if (!here()) return;
        this.unveil();
        this.busy = false;
        if (!visit) return this.home();
        this.visit = visit;
        return;
      }
      if (!this.j) await this.load();
      [this.tricks] = await Promise.all([landTricks(runRegion(map)), readyFoeArt(this.host.scene, sheetOf(runRegion(map))), readyTagInk()]);
      if (!here()) return;
      const { run } = this;
      const at = run && nodeOf(run);
      const tale = run?.here?.odd?.id;
      const thing = tale && hillMap(map).run?.odd?.[tale];
      if (at?.map === map && thing && !world.map.buildings.some(({ sprite }) => sprite === thing.sprite)) {
        // 접속하자마자 선 맵에는 첫 이야기의 물건이 서 있다. 이 판의 것으로 다시 들어온다.
        await this.move(map);
        return;
      }
      // 접속해서 바로 선 것이면 들어서는 자리에서 시작한다(무리 한가운데에 서 있을 수 있다).
      const { enter } = hillMap(map).run!;
      if (!this.veil && run?.stage === 'in') this.host.stand({ x: enter.at[0], y: enter.at[1] }, enter.face);
      if (run?.status === 'on' && at?.map === map) this.raise(map, world, at, run);
      const lifted = this.unveil();
      if (this.gated) {
        await lifted;
        this.gated = false;
        // 문이 열리지 못해 먹 장막이 이어받았으면 아직 가려져 있다
        this.host.cover(false);
        if (!here()) return;
        this.calmUntil = performance.now() + ENTER_CALM_MS;
      }
      if (run?.stage === 'in' && at?.kind === 'rest') await this.host.story('rest', run.id);
      this.busy = false;
      await this.follow();
    } catch {
      // 받지 못했으면 잠시 뒤 다시 한다(그동안 맵은 그냥 걷는다).
      this.busy = false;
      if (this.gated) this.host.cover(false);
      this.gated = false;
      void this.unveil();
      window.setTimeout(() => here() && void this.enter(), 4000);
    }
  }

  private raise(map: RunMapId, world: World, node: RunNode, run: RunView) {
    const { host } = this;
    const spots = hillMap(map).run!;
    sound.needTrip(run.land);
    this.listen(true);
    this.grass = spots.grass && run.here?.trick === 'back' ? new Set(spots.grass.map(([x, y]) => x * 1000 + y)) : null;
    this.outOfGrass = Infinity;
    this.stood = -1;
    const caps = (this.caps = spots.glow ? new PlainCaps({ scene: host.scene, cap: host.cap, light: host.light }, spots.glow) : null);
    const place = PLACE[node.kind];
    if (place && spots.foe && node.foes?.length && (run.stage === 'in' || run.stage === 'fight')) {
      const { at, r, more = [] } = spots.foe;
      const spot = `${map}:${place}:0` as SpotKey;
      const all = node.packs ?? [{ foes: node.foes }];
      const left = (run.here?.left ?? [0]).filter((n) => all[n]?.foes.length);
      const packs = left.map((n): PlainPack => {
        // 강적 맵의 다른 무리도 터에서 어슬렁거린다. 터의 차례는 전투면 본 무리 다음부터, 강적이면 처음부터다.
        const key = n ? (`${map}:field:${place === 'field' ? n : n - 1}` as SpotKey) : spot;
        const [x, y] = n ? (more[n - 1]?.at ?? at) : at;
        this.packs.set(key, { n, x: x + 0.5, y: y + 0.5 });
        return { spot: key, lead: all[n].foes[0], foes: all[n].foes, power: 0, weak: false, grade: 'calm' };
      });
      const others = more.map(({ at: [x, y], r }) => [x, y, r] as const);
      const name = (run.stage === 'in' && run.here?.trick) || null;
      const roam = place === 'field' ? this.tricks?.roam?.(spots, name) : undefined;
      const seat = place === 'field' ? this.tricks?.seat?.(spots, name, world) : undefined;
      const where: HillSpots = { ...(place === 'field' ? { field: [seat ? [seat[0], seat[1], seat[2] ?? 0, roam] : [at[0], at[1], r, roam], ...others] } : { [place]: [at], field: others }), ...(spots.lift && { lift: spots.lift }) };
      this.spot = left.includes(0) ? spot : null;
      this.mobs = new PlainMobs({ scene: host.scene, world, spots: where, crew: () => host.crew(), turning: host.turning, still: host.still, soft: true, ...(caps && roam?.dazzle && { lit: (x, y) => caps.covers(x, y) }), ...(this.grass && { seen: () => !this.hushed, hold: () => this.stealing }), ...(spots.march && { seen: () => !this.cell?.unseen }) }, map, sheetOf(runRegion(map)), packs, (lead) => this.j?.rules.foes[lead]?.name ?? '');
      this.guestHunts();
      this.mobs.showTags(this.tagsShown);
      this.mobs.fill({}, 0, host.tile(), true, true);
      if (run.stage === 'fight' && this.spot && !run.here?.pack) this.mobs.surface(spot);
      host.onTurn(() => this.mobs?.redraw());
      sound.readyBgm(SONG[node.kind]!);
      void this.screens().then((w) => w.warmRunFight(runBack(run.land, node), run.party, [...new Set(packs.flatMap(({ foes }) => foes))]));
    }
    // 갈 곳을 아는 가장 이른 때부터 굽는다: 싸움이 없는 칸은 들어서자마자, 전투는 이긴 순간(fight).
    if (!place) this.ahead();
    // 바로 이 칸에서 접속했을 때. 군주의 문은 이미 지나왔다.
    if (node.kind !== 'boss') this.near(run, [node]);
    this.cell = new RunCell(
      host,
      {
        j: this.j!,
        mobs: () => this.mobs,
        spot: () => this.spot,
        toward: (first) => this.toward(first, spots.foe!.at),
        show: () => this.show(),
        next: () => void this.follow(),
        refused: (e) => this.refused(e),
        hold: (on) => void (this.busy = on),
        held: () => this.busy || this.open?.isOpen === true,
        window: (open) => this.window(open),
        frame: () => this.frame,
      },
      spots,
      node.kind,
      this.tricks,
    );
    if (this.cell.nameless) this.showTags(this.tagsShown);
    this.lean = 1;
    this.leaned = '';
    // 보물상자를 한 번 비추고 돌아온다. 장치가 스스로 비추는 맵은 그대로 둔다. 걸음은 막지 않는다.
    const prize = this.cell.gaze || CALM.matches ? null : this.cell.prize;
    this.glanceAt = prize ? performance.now() : -Infinity;
    Object.assign(this.aim, prize ?? this.cell.focus);
    this.hud ??= new PlainHud(host.root(), this.j!.rules, () => void this.growth());
    this.party = '';
    this.show();
    this.enteredAt = performance.now();
    this.calmUntil = this.enteredAt + ENTER_CALM_MS;
    const { cell } = this;
    if (place) window.setTimeout(() => this.cell === cell && this.near(run, run.road.filter(({ id }) => node.to.includes(id))), NEAR_MS);
  }

  /** 이 칸들에서 가까이 볼 것(3D)을 미리 받는다 */
  private near({ land }: RunView, nodes: readonly RunNode[]) {
    for (const { kind } of nodes) if (NEAR[kind] && this.run) readyNear(NEAR[kind], land, this.run.party);
  }

  /** 판이 바뀐 뒤: 체력과 챙긴 것, 함께 걷는 둘 */
  private show() {
    const { run } = this;
    if (!run) return;
    this.hud?.show(run);
    if (this.party === run.party.join()) return;
    this.party = run.party.join();
    this.host.partyChanged();
  }

  leave(to: MapId) {
    this.visit?.destroy();
    this.visit = null;
    this.open?.close();
    this.open = null;
    this.cell?.destroy();
    this.cell = null;
    this.lordTurn = null;
    this.door?.destroy();
    this.door = null;
    this.caps?.destroy();
    this.caps = null;
    this.grass = null;
    this.mobs?.destroy();
    this.mobs = null;
    this.spot = null;
    this.packs.clear();
    this.facing = this.tapped = null;
    this.wonUntil = this.showUntil = 0;
    this.listen(false);
    if (isRunMap(to)) return;
    // 문으로 걷던 가운데 떠났으면 기다리던 일도 끝난 것이다.
    this.busy = false;
    this.hud?.destroy();
    this.hud = null;
    dropNear();
  }

  /** 작은 맵에 있는 동안만 조작을 듣는다 */
  private listen(on: boolean) {
    this.touched();
    for (const type of ['keydown', 'pointerdown', 'pointermove'] as const) {
      if (on) window.addEventListener(type, this.touched, { capture: true, passive: true });
      else window.removeEventListener(type, this.touched, { capture: true });
    }
  }

  /** 매 프레임 */
  update() {
    const { mobs, host } = this;
    if (!this.cell) return;
    const now = performance.now();
    this.frameUp(now);
    this.caps?.update(host.tile());
    this.cell.update();
    const free = !this.busy && host.free();
    if (!free) this.calmUntil = Math.max(this.calmUntil, now + WINDOW_CALM_MS);
    if (this.door) this.doorstep(this.door, free && now >= this.calmUntil);
    if (!mobs) return;
    this.tread(host.tile());
    const calm = now < this.calmUntil || now - this.touchedAt > IDLE_MS;
    const won = now < this.wonUntil;
    mobs.update(host.tile(), calm || won);
    if (!free || calm) return;
    const { x, y } = host.at();
    const { spot } = this;
    // 장치와 풀숲은 본 무리에만 더 멀리서 닿게 한다.
    const main = spot && (mobs.touching(x, y, this.cell.reach, spot) ?? (this.hushed && mobs.behind(spot, x, y) ? mobs.touching(x, y, HUSH_REACH, spot) : undefined));
    const met = main ?? mobs.touching(x, y);
    if (met && (!won || met.spot === this.tapped)) void this.meet(met.spot);
  }

  /** 화면이 함께 담을 무리의 자리: 나와 가장 가까운 터. 본 무리는 장치가 보이려는 자리(first)로 견주고, 들어설 때 당겨 보이는 동안은 그것만 본다 */
  private toward(first: { x: number; y: number } | null, main: readonly [number, number]): { x: number; y: number } {
    const { packs, spot } = this;
    if (first && (packs.size < 2 || this.cell?.gaze)) return first;
    const me = this.host.at();
    const at = (key: SpotKey) => (key === spot && first) || packs.get(key)!;
    const far = (key: SpotKey) => Math.hypot(at(key).x - me.x, at(key).y - me.y);
    let best = this.facing && packs.has(this.facing) ? this.facing : null;
    let least = best ? far(best) - TURN_NEAR : Infinity;
    for (const key of packs.keys()) {
      const d = far(key);
      if (d >= least) continue;
      least = d;
      best = key;
    }
    this.facing = best;
    return best ? at(best) : { x: main[0] + 0.5, y: main[1] + 0.5 };
  }

  /** 풀숲에 있거나 막 나왔는지 */
  private get hushed() {
    return this.outOfGrass <= HUSH_STEPS;
  }
  /** 풀숲에서 막 나와 무리의 등이나 옆으로 다가가는 중인지 */
  private get stealing() {
    if (!this.outOfGrass || !this.hushed || !this.spot) return false;
    const { x, y } = this.host.at();
    return !!this.mobs?.behind(this.spot, x, y);
  }
  private tread({ x, y }: Tile) {
    const at = x * 1000 + y;
    if (!this.grass || at === this.stood) return;
    this.stood = at;
    const was = this.outOfGrass;
    this.outOfGrass = this.grass.has(at) ? 0 : was + 1;
    if (!this.outOfGrass || !was) this.cell?.hide(this.outOfGrass ? null : { x, y });
  }

  /** 나와 할 일을 한 화면에 담는다. 할 일이 끝나면 나에게 돌아온다. 값이 바뀔 때만 카메라에 준다 */
  private frameUp(now: number) {
    const { host } = this;
    const passed = Math.min(100, now - this.lastAt);
    this.lastAt = now;
    // 돌린 뒤 문이나 군주가 화면 밖에 남지 않게 보던 자리에서부터 옮겨 간다.
    const since = now - this.glanceAt;
    const goal = (since < GLANCE_MS && this.cell?.prize) || this.cell?.focus;
    const door = goal ? null : this.door;
    const tag = goal && this.cell?.kind === 'boss' && this.spot && this.mobs?.nameTag(this.spot);
    const from = host.held() && (door || tag) ? host.letGo() : null;
    if (from) {
      if (tag) this.lordTurn = { ...from, at: now };
      this.lean = 1;
      this.leanTo = from;
      this.leaned = '';
    } else if (host.held()) {
      // 돌린 화면은 돌리기 전에 보던 가운데를 그대로 본다. 놓이면 다시 기운다.
      this.lean = 0;
      this.leaned = '0,0';
      return;
    }
    if (door) this.frameDoor(door, passed);
    else if (goal) {
      const cam = host.scene.cameras.main;
      const me = host.at();
      const a = gridToWorld(me.x + 0.5, me.y + 0.5);
      const pull = this.lean ? 1 - Math.exp(-passed / AIM_MS) : 1;
      this.aim.x += (goal.x - this.aim.x) * pull;
      this.aim.y += (goal.y - this.aim.y) * pull;
      const b = gridToWorld(this.aim.x, this.aim.y);
      const back = Math.max(0, Math.min(1, (GLANCED_MS - since) / (GLANCED_MS - GLANCE_MS)));
      const gaze = Math.max(this.cell!.gaze, back * back * (3 - 2 * back));
      const most = (v: number, max: number) => {
        const lean = Math.max(-max, Math.min(max, v * LEAN));
        return lean + (v - lean) * gaze;
      };
      this.leanTo = { x: most(b.x - a.x, (cam.width / cam.zoom) * LEAN_MAX.x), y: most(b.y - a.y, (cam.height / cam.zoom) * LEAN_MAX.y) };
      if (tag) this.frameLord(tag, cam, now);
    }
    const to = goal || door ? 1 : 0;
    if (this.lean !== to) this.lean = to > this.lean ? Math.min(1, this.lean + passed / LEAN_MS) : Math.max(0, this.lean - passed / LEAN_MS);
    const k = this.lean * this.lean * (3 - 2 * this.lean);
    const x = -Math.round(this.leanTo.x * k);
    const y = -Math.round(this.leanTo.y * k);
    if (this.leaned === `${x},${y}`) return;
    this.leaned = `${x},${y}`;
    host.look(x, y);
  }

  /** 위 단추와 알림, 좁은 화면에서는 일행의 체력과 물건 아래에 군주의 머리와 이름을 담는다. */
  private frameLord(tag: Phaser.GameObjects.Image, cam: Phaser.Cameras.Scene2D.Camera, now: number) {
    const { width, height, zoom } = cam;
    const { focus } = this.host.self();
    const top = width <= 620 ? 160 + Math.ceil((this.run?.bag.length ?? 0) / 3) * 24 : 108;
    // 이름표는 배율에 관계없이 같은 크기다. 내가 선 자리 아래도 100px은 남긴다.
    const y = tag.y - focus.y + (height / 2 - top - tag.height) / zoom;
    this.leanTo.y = Math.min(this.leanTo.y, Math.max(y, (100 - height / 2) / zoom));
    if (this.lordTurn) {
      const left = Math.max(0, 1 - (now - this.lordTurn.at) / AIM_MS) ** 2;
      this.leanTo.x += (this.lordTurn.x - this.leanTo.x) * left;
      this.leanTo.y += (this.lordTurn.y - this.leanTo.y) * left;
      if (!left) this.lordTurn = null;
    }
    // 양옆이 모자랄 때는 내 이름까지 밀어내지 않게 군주 이름표만 안으로 당긴다.
    const mid = width / 2 + (tag.x - focus.x - this.leanTo.x) * zoom;
    const half = tag.width / 2;
    const origin = half + Math.round(Math.min(mid - half - 4, 0) + Math.max(mid + half + 4 - width, 0));
    if (tag.displayOriginX !== origin) tag.setDisplayOrigin(origin, tag.height);
  }

  /** 나와 문을 창이 없는 자리의 가운데에 담는다. 다 들어오지 않으면 문이 먼저이고, 나는 늘 화면에 남긴다 */
  private frameDoor(door: RunDoor, passed: number) {
    const { host } = this;
    const cam = host.scene.cameras.main;
    const at = host.at();
    const me = gridToWorld(at.x + 0.5, at.y + 0.5);
    const box = door.bounds;
    const { zoom } = cam;
    const [hw, hh] = [cam.width / zoom / 2, cam.height / zoom / 2];
    const fit = (v: number, lo: number, hi: number, tight = (lo + hi) / 2) => (lo > hi ? tight : Math.max(lo, Math.min(hi, v)));
    const [side, top, bottom] = [hw * 2 * DOOR_PAD.x, hh * 2 * DOOR_PAD.top, hh * 2 * DOOR_PAD.bottom];
    const x = fit((Math.min(box.left, me.x) + Math.max(box.right, me.x)) / 2, box.right - hw + side, box.left + hw - side);
    const y = fit((Math.min(box.top, me.y - 50) + Math.max(box.bottom, me.y)) / 2 + (bottom - top) / 2, box.bottom - hh + bottom, box.top + hh - top, box.top + hh - top);
    const most = (v: number, max: number) => Math.max(-max, Math.min(max, v));
    // 좁은 화면에는 둘이 다 들어오지 않을 때가 있다. 솟는 동안은 문을 보여 주고, 움직이면 바로 나를 담는다.
    const show = performance.now() < this.showUntil && !host.body().moving;
    const want = show ? { x: x - me.x, y: y - me.y } : { x: most(x - me.x, hw - 14), y: most(y - me.y, hh - 70) };
    const pull = this.lean ? 1 - Math.exp(-passed / AIM_MS) : 1;
    this.leanTo = { x: this.leanTo.x + (want.x - this.leanTo.x) * pull, y: this.leanTo.y + (want.y - this.leanTo.y) * pull };
  }

  /** 쉼터의 창 하나(이야기, 동료 바꾸기) */
  private async window(open: () => Promise<Win>) {
    if (this.busy || this.open?.isOpen) return;
    this.busy = true;
    this.host.halt();
    try {
      this.open = await open();
    } catch (e) {
      this.refused(e);
    } finally {
      this.busy = false;
    }
  }

  /** 이 칸에서 이어지는 맵들의 바닥과 바깥 땅, 무리의 그림을 미리 준비한다 */
  private ahead() {
    const { run } = this;
    if (run?.status !== 'on') return;
    void readyDoor(run.land).catch(() => undefined);
    // 싸우는 동안에는 서버가 아직 다음 칸을 주지 않아 이어진 칸으로 본다.
    const ids = run.next.length ? run.next : (nodeOf(run)?.to ?? []);
    this.bake(run, ids.map((id) => run.road.find((n) => n.id === id)!));
  }
  /** 고를 수 있는 칸의 맵을 굽고 무리의 그림을 받는다. 구운 맵들을 준다 */
  private bake(run: RunView, next: readonly RunNode[]) {
    const all = next.map(({ map }) => map).filter(isRunMap);
    this.host.prepare(all);
    this.near(run, next);
    void this.screens().then((w) => {
      for (const n of next) if (n.foes && isRunMap(n.map)) void w.warmRunFight(runBack(run.land, n), run.party, n.foes);
    });
    return all;
  }

  // ── 문 ──
  /** 다음 칸을 고르러 가는 문 하나를 세운다. 이미 서 있으면 그대로 둔다 */
  private async raiseDoor() {
    const { run, host, cell } = this;
    if (!run || !cell || this.door) return;
    const next = run.next.map((id) => run.road.find((n) => n.id === id)!);
    if (!next.length) return run.stage === 'road' ? this.road() : undefined;
    sound.needTrip(run.land);
    this.bake(run, next);
    void readyFoeArt(host.scene, sheetOf(run.land)).catch(() => undefined);
    const art = readyDoor(run.land);
    if (!doorReady(run.land)) await Promise.race([art.catch(() => undefined), nap(DOOR_ART_MS)]);
    if (this.cell !== cell || this.door || this.run?.at !== run.at) return;
    const spots = hillMap(host.map() as RunMapId).run?.doors ?? [];
    if (!spots.length || !doorReady(run.land)) {
      // 그림이 늦으면 지도로 먼저 고를 수 있게 하고, 오면 그때 문을 세운다.
      if (spots.length) void art.then(() => this.cell === cell && this.run?.status === 'on' && this.run.at === run.at && void this.raiseDoor(), () => undefined);
      return this.run.stage === 'road' ? this.road(true) : undefined;
    }
    // 할 일을 막 마쳤을 때만 솟는다. 다시 들어왔거나 싸움이 없는 칸이면 처음부터 서 있다.
    const quiet = performance.now() - this.enteredAt < QUIET_MS || this.run.stage !== 'road';
    const door = (this.door = new RunDoor(host, run.land, this.doorSpot(spots, quiet), quiet));
    if (!quiet) {
      this.showUntil = performance.now() + DOOR_SHOW_MS;
      sound.play('run_rustle');
    }
    host.addUse({ id: 'run-door', kind: 'camp', name: '', hint: '문 열기', cells: [door.at], stand: door.stand, live: () => this.door === door && !door.dead && !this.held, run: () => void this.pass() });
    // 문이 솟은 자리에 서 있었으면 그 앞으로 비킨다.
    const me = host.tile();
    this.inDoor = door.at[0] === me.x && door.at[1] === me.y;
    if (this.inDoor && !host.body().moving) host.walkTo({ x: door.stand[0], y: door.stand[1] });
    if (this.woke) void this.road(true);
  }

  /** 문이 설 자리: 막히지 않고 걸어서 닿는 곳 가운데, 할 일을 마쳤으면 나와 가장 가까운 곳, 아직이면 첫 자리 */
  private doorSpot(spots: readonly DoorSpot[], quiet: boolean): DoorSpot {
    const { host } = this;
    const world = host.world();
    const steps = stepsFrom(world, host.tile());
    const far = ({ at, face }: DoorSpot) => steps.get(cellKey(at[0] + face[0], at[1] + face[1])) ?? Infinity;
    const open = spots.filter((spot) => world.isWalkable(...spot.at) && far(spot) < Infinity);
    if (this.run?.stage !== 'road') return open[0] ?? spots[0];
    const near = [...open].sort((a, b) => far(a) - far(b));
    return (quiet ? undefined : near.find((spot) => far(spot) >= DOOR_NEAR)) ?? near[0] ?? spots[0];
  }

  private get held() {
    return this.busy || this.open?.isOpen === true;
  }

  /** 문이 선 칸으로 걸어 들어왔는지 본다. 나갔다가 다시 들어와야 또 열린다 */
  private doorstep(door: RunDoor, ready: boolean) {
    const { x, y } = this.host.tile();
    if (door.at[0] !== x || door.at[1] !== y) this.inDoor = false;
    else if (ready && !this.inDoor) void this.pass();
  }

  /** 문으로 간다: 앞까지 걸어가 열고 들어서면 지도가 펼쳐진다. 고르지 않고 닫으면 열린 문 앞에 서 있다 */
  private async pass() {
    const { host, door, cell, run } = this;
    if (!door || run?.status !== 'on' || this.held) return;
    this.busy = true;
    const gone = () => this.cell !== cell || this.door !== door;
    const on = ([x, y]: readonly [number, number]) => host.tile().x === x && host.tile().y === y;
    const [x, y] = door.stand;
    // 줍지 않은 장비는 문으로 가면서 챙긴다.
    void cell?.sweep();
    if (!on(door.at)) {
      host.walkTo({ x, y });
      const until = performance.now() + WALK_MAX_MS;
      let moved = performance.now();
      while (!gone() && !(on(door.stand) && !host.body().moving)) {
        const now = performance.now();
        if (host.body().moving || this.waiting) moved = now;
        if (now > until || now - moved > STUCK_MS) break;
        await nap(16);
      }
      if (gone()) return;
      if (!on(door.stand)) return void (this.busy = false);
    }
    this.inDoor = true;
    host.halt();
    if (!door.open) {
      host.face(-door.face[0], -door.face[1]);
      sound.play('door_open');
      await door.swing();
    }
    if (gone()) return;
    if (!on(door.at)) {
      host.walkTo({ x: door.at[0], y: door.at[1] });
      await nap(STEP_IN_MS);
      if (gone()) return;
    }
    this.busy = false;
    await this.road(true);
    // 지도가 덮은 사이에 문 앞으로 옮겨 둔다.
    window.setTimeout(() => !gone() && on(door.at) && this.open?.isOpen && host.stand({ x, y }, [-door.face[0], -door.face[1]]), STEP_OUT_MS);
  }

  // ── 지도 ──
  /** 갈림길 지도. choose면 다음 칸을 고르고, 아니면 보기만 한다. 판의 첫 지도는 늘 고른다 */
  async road(choose = this.run?.at === null) {
    if (this.busy || this.open?.isOpen || this.run?.status !== 'on') return;
    const current = nodeOf(this.run);
    if (!KNOWN_LANDS.has(this.run.land) || (current && !isRunMap(current.map))) {
      showNewVersion();
      return;
    }
    this.busy = true;
    this.woke = false;
    const { host } = this;
    host.halt();
    // 첫 전투에 닿기 전에 와 있게 지도가 열릴 때부터 받는다.
    sound.needTrip(this.run.land);
    try {
      const w = await this.screens();
      const { j, run } = this;
      if (!j || run?.status !== 'on') return;
      if (run.at === null && this.departure !== run.id) {
        this.departure = run.id;
        await host.story('begin', run.id);
      }
      const next = run.next.map((id) => run.road.find((n) => n.id === id)!);
      const all = this.bake(run, next);
      void readyFoeArt(host.scene, sheetOf(run.land)).catch(() => undefined);
      const pick = !choose ? null : async (id: number) => {
        // 고른 순간부터는 그 맵만 굽는다. 붓이 길을 긋는 동안에도 남은 것이 준다.
        const map = j.run?.road.find((n) => n.id === id)?.map;
        if (!map || !isRunMap(map)) {
          showNewVersion();
          throw new TripError('not now');
        }
        host.prepare([map]);
        try {
          await j.go(id);
          // 쉼터에서 앉아 있던 동료도 일어나 따라온다.
          for (const mate of host.mates()) mate.rise();
        } catch (e) {
          host.prepare(all);
          throw e;
        }
      };
      this.open = w.openRoad(
        { ...this.frame, cover: (on) => host.cover(on || this.gated), leave: () => this.move(nodeOf(this.run!)!.map, true) },
        j,
        run,
        pick,
        {
          name: this.landName,
          quit: () => host.ask('이번 판을 그만둘까요?', '그만두기', () => void this.quit()),
          pal: async (what) => {
            await j.pal(what);
            this.show();
            const now = j.run!;
            this.bake(now, now.stage === 'in' && !now.next.length ? [nodeOf(now)!] : now.next.map((id) => now.road.find((n) => n.id === id)!));
            return now;
          },
        },
      );
    } catch (e) {
      this.refused(e);
    } finally {
      this.busy = false;
    }
  }

  /** 작은 맵의 [내 성장] */
  private async growth() {
    if (this.busy || this.open?.isOpen || this.run?.status !== 'on') return;
    this.busy = true;
    this.host.halt();
    try {
      const w = await this.screens();
      if (this.j && this.run?.status === 'on') this.open = w.openGrowth(this.frame, this.j, this.run);
    } catch (e) {
      this.refused(e);
    } finally {
      this.busy = false;
    }
  }

  /** 작은 맵에서 판을 하는 중인지 */
  get going() {
    const map = this.host.map();
    return isRunMap(map) && !isBetweenMap(map) && this.run?.status === 'on';
  }

  /** 판을 끝내고 깃발로 돌아간다. [귀환하기]와 지도의 [그만두기] */
  async quit() {
    try {
      await this.j?.quit();
    } catch (e) {
      return this.refused(e);
    }
    this.open?.close();
    this.open = null;
    await this.follow();
  }

  // ── 전투 ──
  private async meet(spot: SpotKey) {
    const { j, mobs } = this;
    if (!j || !mobs || this.busy) return;
    this.tapped = null;
    // 창만 닫아 둔 전투가 있으면 그것부터 잇는다.
    if (this.run?.stage === 'fight') return this.fight();
    mobs.hold(spot, true);
    if (this.run && nodeOf(this.run)?.kind === 'boss') {
      this.busy = true;
      this.host.halt();
      await this.host.story('boss', this.run.id);
      this.busy = false;
      if (this.mobs !== mobs) return;
    }
    const { x, y } = this.host.at();
    // 본 무리에만: 기믹을 해냈거나(cell.meet), 풀숲에서 나와 등이나 옆으로 닿았거나, 그냥 닿았거나
    const trick = spot === this.spot ? (this.cell?.meet() ?? (this.hushed && mobs.behind(spot, x, y) ? 'back' : null)) : null;
    if (trick === 'back') {
      sound.play('trip_wake');
      mobs.flinch(spot);
    }
    const knock = trick && this.cell?.knock();
    if (knock) {
      this.busy = true;
      this.host.halt();
      await knock;
      this.busy = false;
      if (this.mobs !== mobs) return;
    }
    // 무리가 하나뿐인 예전 판에는 번호가 없다.
    await this.fight(() => j.meet(trick, this.run?.here?.left && this.packs.get(spot)?.n), spot);
  }

  private huntNotes?: string[];

  /** 방을 열거나 서버에서 새 수량을 받았을 때만 이름표를 맞춘다. */
  guestHunts(previous: readonly JourneyStep[] = []) {
    const land = this.run?.land;
    if (!land || !this.mobs) return;
    const targets: string[] = [];
    for (const { step, goal } of journeyHunts(land)) {
      if (goal.have < goal.count) targets.push(goal.id);
      const old = previous.find(s => s.id === step.id && s.act === step.act && s.step === step.step);
      const before = old?.goals.find(g => g.kind === 'hunt' && g.id === goal.id);
      if (!before || goal.have <= before.have) continue;
      const text = `${goal.label} ${goal.have}/${goal.count}`;
      if (this.huntNotes) this.huntNotes.push(text);
      else this.host.toast(text);
    }
    this.mobs.markTargets(targets);
  }

  /** 전투를 연다. meet이 없으면 하던 전투를 잇는다 */
  private async fight(meet?: () => ReturnType<Journey['meet']>, met?: SpotKey) {
    const { j, host, mobs } = this;
    const node = this.run && nodeOf(this.run);
    if (!j || !node || this.busy) return;
    const going = this.run!.here?.pack ?? 0;
    const spot = met ?? [...this.packs].find(([, { n }]) => n === going)?.[0];
    const n = (spot && this.packs.get(spot)?.n) ?? 0;
    const foes = node.packs?.[n]?.foes ?? node.foes ?? [];
    const { land } = this.run!;
    const back = runBack(land, node);
    this.busy = true;
    host.halt();
    let veil = dropVeil(host.root());
    if (meet) sound.play('trip_start');
    // 강적 맵의 다른 무리는 보통 전투다.
    const song = SONG[n ? 'fight' : node.kind]!;
    sound.readyBgm(song);
    // 군주는 모습을 드러낼 때까지 조용하다.
    sound.overlay(song === 'trip_lord' ? 'quiet' : song, FIGHT_FADE);
    try {
      const [trip, w] = await Promise.all([meet ? meet() : j.resume(), this.screens(), veil.down]);
      await Promise.race([w.warmRunFight(back, j.run!.party, foes), nap(ART_WAIT_MS)]);
      this.huntNotes = [];
      host.fighting(true);
      const over = await new Promise<boolean>((resolve) => {
        let done = false;
        this.open = w.openRunFight(
          { ...this.frame, cover: (on) => (host.cover(on), on || resolve(done)), leave: () => (veil = dropVeil(host.root())).down },
          trip,
          back,
          land,
          () => j.settle(trip),
          () => (done = true),
        );
        sound.overlay(song, FIGHT_FADE);
        void veil.lift();
      });
      host.fighting(false);
      this.huntNotes.forEach(text => host.toast(text));
      this.huntNotes = undefined;
      if (spot) mobs?.hold(spot, false);
      sound.overlay(null);
      this.show();
      // 창만 닫았으면 전투는 서버에 남아 있다. 다시 닿으면 잇는다.
      if (!over) return void (this.busy = false);
      const won = this.run?.status !== 'lost';
      const fell = spot && this.mobs?.goalOf(spot, host.tile());
      const at = fell ? ([fell.x, fell.y] as const) : hillMap(host.map() as RunMapId).run?.foe?.at;
      if (won && spot) this.mobs?.fall(spot);
      // 군주의 것은 끝 화면이 덮기 전에 바로 줍는다.
      const loot = won && at ? this.cell?.drop(this.run?.gear, at, node.kind === 'boss') : undefined;
      const more = this.run?.stage === 'in';
      if (won && !more) this.ahead();
      if (this.mobs === mobs && won && spot) this.beaten(spot);
      void veil.lift();
      if (won) await Promise.all([nap(node.kind === 'boss' ? LORD_FELL_MS : this.run?.gear ? GEAR_FELL_MS : FELL_MS), node.kind === 'boss' && loot]);
      if (more) this.wonUntil = performance.now() + WON_CALM_MS;
      this.busy = false;
      await this.follow();
    } catch (e) {
      this.huntNotes = undefined;
      host.fighting(false);
      if (spot) mobs?.hold(spot, false);
      sound.overlay(null);
      void veil.lift();
      this.busy = false;
      this.refused(e);
    }
  }

  /** 그 무리를 이겼다: 남은 무리만 서 있다 */
  private beaten(spot: SpotKey) {
    this.packs.delete(spot);
    if (spot !== this.spot) return;
    this.spot = null;
    // 이름을 가리던 장치도 끝났다.
    this.showTags(this.tagsShown);
  }

  // ── 챙기기와 끝 ──
  private async gift() {
    if (this.busy || this.open?.isOpen) return;
    this.busy = true;
    this.host.halt();
    try {
      const w = await this.screens();
      const { j, run } = this;
      if (!j || run?.stage !== 'gift') return;
      this.open = w.openGift({ ...this.frame, cover: (on) => (this.host.cover(on), on || setTimeout(() => this.run?.stage === 'road' && void this.follow())) }, j, run, async (gift) => {
        await j.take(gift);
        this.show();
      }, { back: runBack(run.land, nodeOf(run)!) });
    } catch (e) {
      this.refused(e);
    } finally {
      this.busy = false;
    }
  }

  private async end() {
    if (this.busy || this.open?.isOpen) return;
    this.busy = true;
    this.host.halt();
    try {
      const w = await this.screens();
      const { j, run } = this;
      if (!j || !run) return;
      if (Object.values(run.end?.gains ?? {}).some((n) => n > 0)) this.host.affinityChanged();
      const back = async () => {
        if (j.run?.id !== run.id) return;
        this.busy = true;
        try {
          // 승리 창과 초대장을 닫은 뒤, 서버가 판을 읽음으로 표시하기 전에 만난다.
          if (run.status === 'won') await this.host.story('won', run.id);
        } finally {
          this.busy = false;
          // 되돌릴 수 있던 판은 닫을 때 비로소 진 판이 된다. 마을의 이야기가 그것을 보게 먼저 알린다.
          const done = j.run?.id === run.id && j.done().catch(() => undefined);
          if (run.pal?.can) await Promise.race([done, nap(2000)]);
          if (isRunMap(this.host.map())) void this.home();
        }
      };
      this.open = w.openRoadEnd(this.frame, j, run, back, { name: this.landName, meeting: heartBook.storyEnabled, dream: async () => {
        await j.pal(null);
        this.woke = true;
        // 끝 화면이 닫힌 바로 뒤에 들어가기 전의 칸으로 간다
        setTimeout(() => void this.wake(), 0);
      } });
    } catch (e) {
      this.refused(e);
    } finally {
      this.busy = false;
    }
  }

  /** 길동무가 진 판을 되돌렸다: 들어가기 전의 칸으로 돌아가 지도를 편다 */
  private async wake() {
    while (this.open?.isOpen) await nap(30);
    this.show();
    await this.follow();
  }

  private refused(e: unknown) {
    const why = e instanceof TripError ? e.message : 'failed';
    // 서버의 것으로 다시 받은 뒤에는 restart가 이어 간다.
    if (['out of step', 'no run', 'run over', 'not now', 'already on'].includes(why)) return;
    this.host.toast(why === 'failed' ? '서버에 닿지 못했습니다' : '지금은 할 수 없습니다');
    if (why === 'off' && isRunMap(this.host.map())) void this.home();
  }

  // ── 걷기와 누르기 ──
  centerVisit() {
    this.visit?.center();
  }

  /** M, 지도 단추 */
  toggleRoad() {
    if (isBetweenMap(this.host.map())) {
      if (!this.busy) void this.home();
      return;
    }
    if (this.open?.isOpen) this.open.close();
    else if (this.run?.status === 'on' && (this.run.stage === 'in' || this.run.stage === 'road')) void this.road();
    else void this.follow();
  }

  /** 걸어가려는 칸이 건너편이면 먼저 갈 칸. 손으로 걸으면 null을 준다 */
  via(to: Tile | null): Tile | null {
    return this.cell?.via(to) ?? null;
  }
  /** 건너편으로 가려고 기다리는 중인지 */
  get waiting() {
    return this.cell?.waiting === true;
  }

  /** 저절로 걷는 길이 피할 칸: 무리의 둘레와, 들어서면 지도가 펼쳐지는 문 */
  crowded(x: number, y: number) {
    const at = this.busy ? undefined : this.door?.at;
    return (at?.[0] === x && at[1] === y) || this.mobs?.crowded(x, y) === true;
  }

  /** 누른 점에 문이 있으면 그 문으로 가기 시작하고, 그 앞에 서는 칸을 준다 */
  doorAt(wx: number, wy: number): Tile | null {
    if (this.held || !this.door?.hit(wx, wy)) return null;
    this.tapped = null;
    const [x, y] = this.door.stand;
    void this.pass();
    return { x, y };
  }

  /** 그 점에 문, 몬스터, 기믹의 그림이 있는지 묻기만 한다(매 프레임 묻는 것은 이것을 쓴다. mobAt과 doorAt은 문으로 가기 시작한다) */
  covers(wx: number, wy: number) {
    return !!(this.door?.hit(wx, wy) || this.mobs?.hit(wx, wy) || this.cell?.hit(wx, wy));
  }

  /** 누른 점의 몬스터. 그 몬스터가 있는 칸을 그때그때 알려 준다. 문이면 그 문으로 가기 시작하므로 눌렀을 때만 부른다 */
  mobAt(wx: number, wy: number): (() => Tile | undefined) | null {
    const door = this.doorAt(wx, wy);
    if (door) return () => door;
    const spot = this.mobs?.hit(wx, wy);
    this.tapped = spot ?? null;
    if (!spot) {
      const to = this.cell?.hit(wx, wy);
      return typeof to === 'function' ? to : to ? () => to : null;
    }
    const from = this.host.tile();
    return () => this.mobs?.goalOf(spot, from);
  }

  /** 누른 것이 몬스터인지: 문과 기믹은 그 칸까지만 가고, 몬스터는 닿을 때까지 따라간다 */
  get chasing() {
    return this.tapped !== null;
  }

  showTags(on: boolean) {
    this.tagsShown = on;
    this.mobs?.showTags(on && !(this.spot && this.cell?.nameless));
  }

  /** 개발 서버에서 재 볼 때 */
  get debug() {
    return { mobs: this.mobs, j: this.j, open: this.open, spot: this.spot, door: this.door };
  }
}
