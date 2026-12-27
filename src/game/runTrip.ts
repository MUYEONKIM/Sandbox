import type { MateNote } from '../net/mates';
import type { PlainPack, SpotKey } from '../net/plains';
import type { RunNode, RunView } from '../net/run';
import { TripError } from '../net/trip';
import { Journey } from '../play/trip/journey';
import { dropVeil, type Veil } from '../play/trip/veil';
import { TRIP_SPRITE, type BgmKey } from '../sound/catalog';
import { sound } from '../sound/engine';
import { PlainHud } from '../ui/plainHud';
import { hillMap, type HillSpots } from './hillMaps';
import type { MapId } from './maps';
import { PLAIN_FLAG, type foeSheetOf } from './plainMaps';
import { PlainMobs, readyFoeArt, readyTagInk } from './plainMobs';
import type { PlainHost, RoadGate } from './plainTrip';
import { dressRun, isRunMap, runRegion, type RunMapId } from './runMaps';
import type { Tile, World } from './world';

/**
 * 갈림길 한 판의 조종(2026-12-27): 지도에서 고르면 작은 맵으로 옮기고, 거기서 할 일을 마치면 지도를 다시 연다.
 * 판의 모습은 늘 서버의 것(Journey.run)이고, 여기서는 어디에 서 있는지와 무엇을 열지만 정한다. 어디서 이어 하는지는 follow 하나가 정한다.
 * 깃발을 쓰거나 작은 맵에 들어갈 때 처음 읽는다.
 */

/** 작은 맵에 들어선 뒤, 창을 닫은 뒤 이만큼은 닿아도 싸우지 않는다 */
const ENTER_CALM_MS = 500;
const WINDOW_CALM_MS = 700;
/** 이만큼 조작이 없으면 몬스터가 다가와 닿아도 싸우지 않는다 */
const IDLE_MS = 60_000;
const ART_WAIT_MS = 1500;
const FIGHT_FADE = 0.33;
/** 몬스터가 쓰러지는 것을 보이고 챙기기를 여는 사이. 군주는 조금 더 본다 */
const FELL_MS = 380;
const LORD_FELL_MS = 900;
/** 장막이 덮인 채 맵을 기다리는 가장 긴 때 */
const VEIL_MAX_MS = 9000;

type Sheet = ReturnType<typeof foeSheetOf>;
/** 지역마다의 몬스터 그림 장과 전투 배경. 배경이 다른 맵은 뒤에 적는다 */
const LANDS: Readonly<Record<string, { sheet: Sheet; back: string; backs?: Partial<Record<string, string>> }>> = {
  plain: { sheet: 'field', back: 'bg-day', backs: { plainrun_dusk: 'bg-dusk', plainrun_court: 'bg-dusk' } },
  marsh: { sheet: 'field-marsh', back: 'bg-marsh' },
  forest: { sheet: 'field-forest', back: 'bg-wood' },
  cliff: { sheet: 'field-cliff', back: 'bg-crag' },
};
const landOf = (map: RunMapId) => LANDS[runRegion(map)] ?? LANDS.plain;
const backOf = (map: RunMapId) => landOf(map).backs?.[map] ?? landOf(map).back;

/** 맵 위 몬스터의 자리(plainMobs.ts). 이름표의 크기와 곡도 이 이름으로 갈린다 */
const PLACE: Partial<Record<RunNode['kind'], 'field' | 'pass' | 'court'>> = { fight: 'field', elite: 'pass', boss: 'court' };
const SONG: Partial<Record<RunNode['kind'], BgmKey>> = { fight: 'trip_battle', elite: 'trip_elite', boss: 'trip_lord' };

export interface RunHost extends PlainHost {
  /** 장막 밑에서 바로 옮긴다(화면을 어둡게 하지 않는다) */
  swift(to: MapId, arrival: Tile, done?: () => void): void;
  /** 곧 들어갈 수 있는 맵들을 미리 굽는다 */
  prepare(ids: readonly MapId[]): void;
  face(dx: number, dy: number): void;
  /** 확인 창 */
  ask(title: string, yes: string, act: () => void): void;
}

interface Win {
  readonly isOpen: boolean;
  close(): void;
}
const nodeOf = (run: RunView): RunNode | null => (run.at === null ? null : (run.road.find((n) => n.id === run.at) ?? null));
const nap = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export class RunTrip {
  private j: Journey | null = null;
  private mobs: PlainMobs | null = null;
  private spot: SpotKey | null = null;
  private hud: PlainHud | null = null;
  private open: Win | null = null;
  private veil: Veil | null = null;
  private party = '';
  /** 창을 여닫거나 서버의 답을 기다리거나 옮기는 중 */
  busy = false;
  private calmUntil = 0;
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
    return Promise.all([import('../play/trip/road'), import('../play/trip/gift'), import('../play/trip/roadEnd'), import('../play/trip/plain')]).then(([a, b, c, d]) => ({ ...a, ...b, ...c, ...d }));
  }
  private get frame() {
    return { parent: this.host.root(), cover: (on: boolean) => this.host.cover(on), shade: () => this.host.shade() };
  }
  private get landName() {
    return this.j?.lands.find(({ id }) => id === this.run?.land)?.name ?? '';
  }

  // ── 깃발 ──
  /** 깃발에서 F. 하던 판이 있으면 이어 하고 true, 갈림길로 하는 지역이 있으면 그 길을, 꺼져 있거나 받지 못했으면 null */
  async gate(): Promise<RoadGate | true | null> {
    if (this.busy || this.open?.isOpen) return true;
    const j = await this.load().catch(() => null);
    if (!j) return null;
    if (this.host.map() !== 'plains') return true;
    sound.needSprite(TRIP_SPRITE);
    if (j.run && j.run.status !== 'quit') {
      await this.follow();
      return true;
    }
    const lands = new Set(j.lands.filter(({ open }) => open).map(({ id }) => id));
    void this.screens();
    return {
      lands,
      go: async (two, land) => {
        await j.start(two, land);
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
    if (run.status !== 'on') return this.end();
    const at = nodeOf(run);
    if (!at) {
      if (isRunMap(here)) await this.home();
      return this.road();
    }
    if (here !== at.map) return this.move(at.map as RunMapId);
    if (run.stage === 'road') return this.road();
    if (run.stage === 'fight') return this.fight();
    if (run.stage === 'gift') return this.gift();
  }

  /** 장막을 덮고 그 작은 맵으로 간다. 다 덮이면 끝나고, 장막은 맵에 닿은 뒤 enter가 걷는다 */
  private move(map: RunMapId): Promise<void> {
    this.busy = true;
    const { host } = this;
    const { enter } = hillMap(map).run!;
    const tale = this.run?.here?.odd?.id;
    if (tale) dressRun(map, tale);
    const veil = (this.veil = dropVeil(host.root()));
    host.halt();
    host.swift(map, { x: enter.at[0], y: enter.at[1] }, () => host.face(...enter.face));
    setTimeout(() => this.veil === veil && this.unveil(), VEIL_MAX_MS);
    return veil.down;
  }

  private unveil() {
    void this.veil?.lift();
    this.veil = null;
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
      if (!this.j) await this.load();
      await Promise.all([readyFoeArt(this.host.scene, landOf(map).sheet), readyTagInk()]);
      if (!here()) return;
      const { run } = this;
      const at = run && nodeOf(run);
      if (run?.status === 'on' && at?.map === map) this.raise(map, world, at, run);
      this.busy = false;
      this.unveil();
      await this.follow();
    } catch {
      // 받지 못했으면 잠시 뒤 다시 한다(그동안 맵은 그냥 걷는다).
      this.busy = false;
      this.unveil();
      window.setTimeout(() => here() && void this.enter(), 4000);
    }
  }

  private raise(map: RunMapId, world: World, node: RunNode, run: RunView) {
    const { host } = this;
    const spots = hillMap(map).run!;
    sound.needSprite(TRIP_SPRITE);
    this.listen(true);
    const place = PLACE[node.kind];
    if (place && spots.foe && node.foes?.length && (run.stage === 'in' || run.stage === 'fight')) {
      const { at, r } = spots.foe;
      const spot = `${map}:${place}:0` as SpotKey;
      const pack: PlainPack = { spot, lead: node.foes[0], foes: node.foes, power: 0, weak: false, grade: 'calm' };
      const where: HillSpots = place === 'field' ? { field: [[at[0], at[1], r]] } : { [place]: [at] };
      this.spot = spot;
      this.mobs = new PlainMobs({ scene: host.scene, world, spots: where, crew: () => host.crew(), turning: host.turning, still: host.still }, map, landOf(map).sheet, [pack], (lead) => this.j?.rules.foes[lead]?.name ?? '');
      this.mobs.showTags(this.tagsShown);
      this.mobs.fill({}, 0, host.tile(), true);
      host.onTurn(() => this.mobs?.redraw());
      sound.readyBgm(SONG[node.kind]!);
      void this.screens().then((w) => w.warmRunFight(backOf(map), run.party, node.foes!));
    }
    this.hud ??= new PlainHud(host.root(), this.j!.rules);
    this.party = '';
    this.show();
    this.calmUntil = performance.now() + ENTER_CALM_MS;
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
    this.open?.close();
    this.open = null;
    this.mobs?.destroy();
    this.mobs = null;
    this.spot = null;
    this.listen(false);
    if (isRunMap(to)) return;
    this.hud?.destroy();
    this.hud = null;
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
    if (!mobs) return;
    const now = performance.now();
    const free = !this.busy && host.free();
    if (!free) this.calmUntil = Math.max(this.calmUntil, now + WINDOW_CALM_MS);
    const calm = now < this.calmUntil || now - this.touchedAt > IDLE_MS;
    mobs.update(host.tile(), calm);
    if (!free || calm) return;
    const { x, y } = host.at();
    if (mobs.touching(x, y)) void this.meet();
  }

  // ── 지도 ──
  /** 갈림길 지도. 고를 수 있는 칸이 없으면 보기만 한다 */
  async road() {
    if (this.busy || this.open?.isOpen || this.run?.status !== 'on') return;
    this.busy = true;
    const { host } = this;
    host.halt();
    try {
      const w = await this.screens();
      const { j, run } = this;
      if (!j || run?.status !== 'on') return;
      const next = run.next.map((id) => run.road.find((n) => n.id === id)!);
      host.prepare(next.map(({ map }) => map as MapId));
      for (const { foes, map } of next) if (foes) void w.warmRunFight(backOf(map as RunMapId), run.party, foes);
      void readyFoeArt(host.scene, LANDS[run.land]?.sheet ?? 'field').catch(() => undefined);
      this.open = w.openRoad(
        { ...this.frame, leave: () => this.move(nodeOf(this.run!)!.map as RunMapId) },
        j,
        run,
        async (id) => {
          await j.go(id);
        },
        { name: this.landName, quit: () => host.ask('이번 판을 그만둘까요?', '그만두기', () => void this.quit()) },
      );
    } catch (e) {
      this.refused(e);
    } finally {
      this.busy = false;
    }
  }

  private async quit() {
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
  private async meet() {
    const { j, mobs, spot } = this;
    if (!j || !mobs || !spot || this.busy) return;
    // 창만 닫아 둔 전투가 있으면 그것부터 잇는다.
    if (this.run?.stage === 'fight') return this.fight();
    mobs.hold(spot, true);
    await this.fight(() => j.meet(null));
  }

  /** 전투를 연다. meet이 없으면 하던 전투를 잇는다 */
  private async fight(meet?: () => ReturnType<Journey['meet']>) {
    const { j, host, mobs, spot } = this;
    const map = host.map() as RunMapId;
    const node = this.run && nodeOf(this.run);
    if (!j || !node || this.busy) return;
    this.busy = true;
    host.halt();
    let veil = dropVeil(host.root());
    if (meet) sound.play('trip_start');
    const song = SONG[node.kind]!;
    sound.readyBgm(song);
    // 군주는 모습을 드러낼 때까지 조용하다.
    sound.overlay(song === 'trip_lord' ? 'quiet' : song, FIGHT_FADE);
    try {
      const [trip, w] = await Promise.all([meet ? meet() : j.fight(), this.screens(), veil.down]);
      await Promise.race([w.warmRunFight(backOf(map), j.run!.party, node.foes ?? []), nap(ART_WAIT_MS)]);
      host.fighting(true);
      const over = await new Promise<boolean>((resolve) => {
        let done = false;
        this.open = w.openRunFight(
          { ...this.frame, cover: (on) => (host.cover(on), on || resolve(done)), leave: () => (veil = dropVeil(host.root())).down },
          trip,
          backOf(map),
          () => j.settle(trip),
          () => (done = true),
        );
        sound.overlay(song, FIGHT_FADE);
        void veil.lift();
      });
      host.fighting(false);
      if (spot) mobs?.hold(spot, false);
      sound.overlay(null);
      this.show();
      // 창만 닫았으면 전투는 서버에 남아 있다. 다시 닿으면 잇는다.
      if (!over) return void (this.busy = false);
      const won = this.run?.status !== 'lost';
      if (won && spot) this.mobs?.fall(spot);
      if (this.mobs === mobs && won) this.spot = null;
      void veil.lift();
      if (won) await nap(node.kind === 'boss' ? LORD_FELL_MS : FELL_MS);
      this.busy = false;
      await this.follow();
    } catch (e) {
      host.fighting(false);
      if (spot) mobs?.hold(spot, false);
      sound.overlay(null);
      void veil.lift();
      this.busy = false;
      this.refused(e);
    }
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
      const next = nodeOf(run)?.to.map((id) => run.road.find((n) => n.id === id)!) ?? [];
      // 챙기는 동안에도 다음 맵들을 굽는다.
      this.host.prepare(next.map(({ map }) => map as MapId));
      this.open = w.openGift({ ...this.frame, cover: (on) => (this.host.cover(on), on || setTimeout(() => this.run?.stage === 'road' && void this.road())) }, j, run, async (gift) => {
        await j.take(gift);
        this.show();
      }, { back: backOf(this.host.map() as RunMapId) });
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
      this.open = w.openRoadEnd(this.frame, j, run, () => {
        void j.done().catch(() => undefined);
        if (isRunMap(this.host.map())) void this.home();
      }, { name: this.landName });
    } catch (e) {
      this.refused(e);
    } finally {
      this.busy = false;
    }
  }

  private refused(e: unknown) {
    const why = e instanceof TripError ? e.message : 'failed';
    // 서버의 것으로 다시 받은 뒤에는 restart가 이어 간다.
    if (['out of step', 'no run', 'run over', 'not now', 'already on'].includes(why)) return;
    this.host.toast(why === 'failed' ? '서버에 닿지 못했습니다' : '지금은 할 수 없습니다');
    if (why === 'off' && isRunMap(this.host.map())) void this.home();
  }

  // ── 걷기와 누르기 ──
  /** M, 지도 단추 */
  toggleRoad() {
    if (this.open?.isOpen) this.open.close();
    else if (this.run?.status === 'on' && this.run.stage === 'in') void this.road();
    else void this.follow();
  }

  /** 저절로 걷는 길이 피할 칸 */
  crowded(x: number, y: number) {
    return this.mobs?.crowded(x, y) === true;
  }

  /** 누른 점의 몬스터. 그 몬스터가 있는 칸을 그때그때 알려 준다 */
  mobAt(wx: number, wy: number): (() => Tile | undefined) | null {
    const spot = this.mobs?.hit(wx, wy);
    if (!spot) return null;
    const from = this.host.tile();
    return () => this.mobs?.goalOf(spot, from);
  }

  showTags(on: boolean) {
    this.tagsShown = on;
    this.mobs?.showTags(on);
  }

  /** 개발 서버에서 재 볼 때 */
  get debug() {
    return { mobs: this.mobs, j: this.j, open: this.open, spot: this.spot };
  }
}
