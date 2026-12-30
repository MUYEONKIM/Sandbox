import './riverPlay.css';
import { spriteUrl, type SpriteName } from '../art/sprites';
import { RIVER_ACTS, launchLantern, lanternsTonight, MOST_SKIPS, type RiverAct, type RiverNote, type RiverSent } from '../net/river';
import type { StallId } from '../net/stalls';
import { sound } from '../sound/engine';
import { gridToWorld } from '../iso';
import { Modal } from '../ui/modal';
import type { Avatar } from './avatar';
import { experience } from './experience';
import type { PlaySpot, PlayWindow } from './plays';
import { VIEW3D_ON } from '../view3d/on';
import { loadSoon } from '../view3d/look';
import { LANTERNS, lanternTime, marketOpen, type Lantern, type RiverSide } from './riverSide';

/**
 * 강변에서 해 보는 것(2026-12-30): 자전거, 등불 띄우기, 물수제비, 연, 야시장 수레. 누르는 자리와 화면의 단추, 연의 높이를 맡고 그림은 riverSide.ts가 그린다.
 * 자전거와 연은 이동 알림의 play 한 칸으로, 돌과 연의 오르내림과 등불은 방송 하나로 남에게 보인다.
 */
export interface RiverPlayHost {
  cover(on: boolean): void;
  root(): HTMLElement;
  now(): number;
  me(): Avatar;
  other(id: string): Avatar | undefined;
  /** 자전거를 탈 수 없게 되었는지(앉음, 탈것, 낚시, 쓰러짐) */
  busy(): boolean;
  add(spot: PlaySpot): void;
  texture(name: SpriteName): string;
  side(): RiverSide | null;
  /** 내 놀이가 바뀌었다: 이동 알림을 한 번 보낸다 */
  tell(): void;
  send(note: RiverSent): void;
  /** 일하기 키(F)를 누르고 있는지 */
  held(): boolean;
  toast(title: string, detail?: string): void;
  /** 내 머리 위로 떠오르는 글 */
  float(text: string, x: number, y: number): void;
  stall(id: StallId): void;
  /** 미뤄 둔 내 맵을 저장한다(서버가 저장된 맵을 본다) */
  save(): Promise<void>;
}

/** 자전거는 걷기보다 이만큼 빠르다 */
export const BIKE_SPEED = 3;
/** 연이 1초에 오르고 내리는 만큼(0~1) */
const RISE = 0.34;
const FALL = 0.2;
/** 연의 오르내림을 이보다 자주 알리지 않는다 */
const TELL_MS = 500;
/** 힘이 다 차는 데 걸리는 때. 다 차면 다시 준다 */
const POWER_MS = 1100;
const REELS = [[57, 63], [62, 66], [66, 61]] as const;
/** 물수제비를 뜨는 물가의 칸들 */
const BEACH = [15, 16, 17, 18, 19].map((x) => [x, 30] as const);
const STEPS = [15, 16, 17, 18, 19, 20].map((x) => [x, 47] as const);

/** 야시장의 수레 여섯: 가게, 이름, 칸. 밤에만 여는 것은 riverSide.ts NIGHT_CARTS와 같은 자리다 */
const CARTS: readonly { id: StallId; name: string; x: number; y: number; night?: true }[] = [
  { id: 'rv-pojang', name: '포장마차', x: 41, y: 57 },
  { id: 'rv-bread', name: '붕어빵', x: 45, y: 57, night: true },
  { id: 'rv-cotton', name: '솜사탕', x: 49, y: 57 },
  { id: 'rv-noodle', name: '국수', x: 41, y: 61 },
  { id: 'rv-snack', name: '팝콘', x: 45, y: 61, night: true },
  { id: 'rv-mandu', name: '만두', x: 49, y: 61, night: true },
];

const kiteOf = (act: RiverAct | null) => (act && act !== 'bike' ? Number(act.slice(5)) : -1);

export class RiverPlay {
  /** 이동 알림에 싣는 내 놀이 */
  act: RiverAct | null = null;
  /** 마지막에 연 수레의 이름표(주인의 한마디가 뜨는 곳) */
  cart: string | undefined;
  private on = false;
  private bar: HTMLElement | null = null;
  private fill: HTMLElement | null = null;
  private pressed = false;
  /** 물수제비: 힘을 모으기 시작한 때(ms). 모으지 않으면 -1, 돌이 나는 동안은 끝나는 때 */
  private stone: { from: number; until: number; spot: readonly [number, number] } | null = null;
  private stand = { x: 0, y: 0 };
  private up = 0;
  private rise = false;
  private told = 0;
  private lastTell = 0;
  private last = 0;
  private readonly acts = new Map<string, RiverAct>();
  private readonly kites = new Map<string, { n: number; up: number; rise: boolean }>();
  private lanterns: Lantern[] = [];
  private mine = '';
  private asking = 0;
  private window: PlayWindow | null = null;

  constructor(private readonly host: RiverPlayHost) {}

  enter(me: string) {
    this.on = true;
    this.mine = me;
    this.last = 0;
    const { add, stall } = this.host;
    add({ id: 'river-bike', kind: 'nook', name: '자전거', hint: '자전거 타기', up: 62, cells: [[29, 62]], stand: [30, 62], live: () => this.act !== 'bike', run: () => this.ride() });
    add({ id: 'river-lantern', kind: 'nook', name: '등불', hint: '등불 고르기', up: 30, cells: STEPS, stand: [18, 47], run: () => this.pick() });
    add({ id: 'river-skip', kind: 'nook', name: '물수제비', hint: '돌 줍기', up: 34, cells: BEACH, stand: [17, 30], live: () => !this.stone, run: () => this.lift() });
    REELS.forEach(([x, y], n) => add({ id: `river-kite-${n}`, kind: 'nook', name: '연', hint: '연 날리기', up: 34, cells: [[x, y]], stand: [x + 1, y], live: () => kiteOf(this.act) < 0, run: () => this.fly(n) }));
    for (const { id, name, x, y, night } of CARTS)
      add({
        id: `stall-${id}`, kind: 'nook', name, hint: '음식 보기', up: 66, cells: [[x, y], [x + 1, y]], stand: [x, y + 1],
        run: () => (night && !marketOpen(this.host.now()) ? this.host.toast('닫혀 있습니다', '18:00 ~ 02:00') : ((this.cart = name), stall(id))),
      });
    if (lanternTime(this.host.now())) this.readLanterns();
  }

  leave() {
    if (!this.on) return;
    this.on = false;
    this.cart = undefined;
    this.window?.close();
    this.window = null;
    this.drop(false);
    for (const id of this.acts.keys()) this.host.other(id)?.setBike(null);
    this.acts.clear();
    this.kites.clear();
    this.lanterns = [];
    window.clearTimeout(this.asking);
  }

  /** 걷는 빠르기를 나눌 값 */
  get speed() {
    return this.act === 'bike' ? BIKE_SPEED : 1;
  }

  /** F가 이 놀이의 것인지. 돌과 연은 누르고 있는 것을 update가 읽는다. 받았으면 true */
  key() {
    if (this.act === 'bike') {
      this.drop();
      return true;
    }
    return this.stone !== null || kiteOf(this.act) >= 0;
  }

  /** 지금 F로 할 일의 이름. 내리기는 큰 행동 단추(ui/ground.ts) 하나로만 보인다. 이 놀이의 것이 아니면 undefined, 보일 말이 없으면 '' */
  hint() {
    return this.act === 'bike' ? '내리기' : this.stone || this.act ? '' : undefined;
  }

  // ───────── 자전거 ─────────

  private ride() {
    this.drop(false);
    this.act = 'bike';
    this.host.me().setBike(this.host.texture);
    this.host.tell();
    sound.play('ui_open');
    experience('river-bike');
  }

  /** 하던 놀이를 그만둔다. */
  drop(tell = true) {
    const was = this.act;
    this.act = null;
    this.stone = null;
    this.pressed = false;
    this.bar?.remove();
    this.bar = this.fill = null;
    if (was === 'bike') this.host.me()?.setBike(null);
    if (kiteOf(was) >= 0) this.host.side()?.kite('me', 0, null, 0, 0);
    if (was && tell) this.host.tell();
  }

  /** 화면 아래의 단추들. hold가 있으면 누르고 있는 큰 단추와 막대를 둔다 */
  private panel(buttons: [string, () => void][], hold?: string) {
    this.bar?.remove();
    const bar = document.createElement('div');
    bar.className = 'river-play';
    if (hold) {
      const gauge = document.createElement('div');
      gauge.className = 'river-gauge';
      this.fill = document.createElement('i');
      gauge.append(this.fill);
      const big = document.createElement('button');
      big.type = 'button';
      big.className = 'river-hold';
      big.textContent = hold;
      big.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        big.setPointerCapture(e.pointerId);
        this.pressed = true;
      });
      for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) big.addEventListener(type, () => (this.pressed = false));
      big.addEventListener('contextmenu', (e) => e.preventDefault());
      bar.append(gauge, big);
    }
    for (const [text, run] of buttons) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = text;
      button.addEventListener('click', run);
      bar.append(button);
    }
    this.host.root().append(bar);
    this.bar = bar;
    const { x, y } = this.host.me().tile;
    this.stand = { x, y };
  }

  // ───────── 물수제비 ─────────

  private lift() {
    this.drop();
    const { x } = this.host.me().tile;
    this.panel([['그만', () => this.drop()]], '던지기');
    this.stone = { from: -1, until: 0, spot: [Math.max(BEACH[0][0], Math.min(BEACH[BEACH.length - 1][0], x)), 30] };
    // F를 눌러 시작했으면 그 누름은 던지는 것으로 치지 않는다.
    this.skipHeld = this.host.held();
  }

  private skipHeld = false;

  private throwing(now: number, down: boolean) {
    const stone = this.stone!;
    if (now < stone.until) return;
    if (down) {
      if (stone.from < 0) stone.from = now;
      const q = ((now - stone.from) / POWER_MS) % 2;
      this.gauge(q < 1 ? q : 2 - q);
      return;
    }
    if (stone.from < 0) return;
    const q = ((now - stone.from) / POWER_MS) % 2;
    const power = q < 1 ? q : 2 - q;
    stone.from = -1;
    const n = Math.max(1, Math.min(MOST_SKIPS, Math.ceil(power * MOST_SKIPS)));
    const [x, y] = stone.spot;
    const long = this.host.side()?.skip([x, y], n, now) ?? 0;
    stone.until = now + long;
    this.host.me().face(0, 1);
    this.host.send({ act: 'skip', x, y, n });
    sound.play('fish_cast');
    window.setTimeout(() => {
      if (!this.on) return;
      const at = gridToWorld(x + 0.5, y + 0.5);
      this.host.float(`${n}`, at.x, at.y - 34);
      this.gauge(0);
      experience('river-skip');
    }, long - 500);
  }

  private gauge(k: number) {
    if (this.fill) this.fill.style.transform = `scaleX(${k.toFixed(2)})`;
  }

  // ───────── 연 ─────────

  private fly(n: number) {
    const act = RIVER_ACTS[n + 1];
    if ([...this.acts.values()].includes(act)) return this.host.toast('다른 사람이 날리고 있습니다');
    this.drop(false);
    this.act = act;
    this.up = 0.12;
    this.rise = false;
    this.told = this.up;
    this.panel([['그만', () => this.drop()]], '올리기');
    this.skipHeld = this.host.held();
    this.host.tell();
    experience('river-kite');
  }

  /** 줄을 쥔 자리 */
  private hand(avatar: Avatar) {
    return { x: avatar.focus.x + 6, y: avatar.focus.y - 18 };
  }

  // ───────── 등불 ─────────

  private pick() {
    this.drop();
    if (!lanternTime(this.host.now())) return this.host.toast('닫혀 있습니다', '18:00 ~ 05:00');
    if (this.hasLight()) return this.sit(false);
    const modal = new Modal(this.host.root(), 'river-lanterns', '등불');
    this.window = modal;
    const row = document.createElement('div');
    row.className = 'river-tints';
    LANTERNS.forEach((name, tint) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.ariaLabel = ['살구색', '붉은색', '푸른색', '흰색'][tint];
      const image = document.createElement('img');
      image.src = spriteUrl(`city/rg-lantern-${name}` as SpriteName);
      image.alt = '';
      button.append(image);
      button.addEventListener('click', () => void this.launch(tint, modal, row));
      row.append(button);
    });
    modal.box.append(row);
  }

  private async launch(tint: number, modal: Modal, row: HTMLElement) {
    for (const button of row.querySelectorAll('button')) button.disabled = true;
    await this.host.save();
    const got = await launchLantern(tint);
    const watching = modal.isOpen && this.window === modal;
    modal.close();
    if (!this.on) return;
    if (!Array.isArray(got)) {
      this.host.toast(got === 'done' ? '오늘 밤의 등불은 이미 띄웠습니다' : got === 'closed' ? '닫혀 있습니다' : '띄우지 못했습니다', got === 'closed' ? '18:00 ~ 05:00' : undefined);
      if (got === 'done') this.readLanterns();
      return;
    }
    window.clearTimeout(this.asking);
    this.asking = 0;
    this.show(got);
    this.host.send({ act: 'lantern' });
    experience('river-lantern');
    if (watching) this.sit(true);
  }

  private hasLight() {
    // The night begins at 18:00 KST (09:00 UTC), even for a visit after midnight.
    const night = (ms: number) => Math.floor((ms - 9 * 3600000) / 86400000);
    return this.lanterns.some(l => l.id === this.mine && night(l.at) === night(this.host.now()));
  }

  private sit(launch: boolean) {
    const flat = () => {
      if (!launch) this.host.toast('오늘 밤의 등불은 이미 띄웠습니다');
      return { isOpen: false, close() {} };
    };
    if (!VIEW3D_ON) { flat(); return; }
    const { x, y } = this.host.me().tile, previous = this.window;
    const still = () => this.on && this.window === previous && !previous?.isOpen && !this.host.busy()
      && this.host.me().tile.x === x && this.host.me().tile.y === y && lanternTime(this.host.now()) && this.hasLight();
    void Promise.all([import('../view3d/artsVisit'), loadSoon('lanterns')]).then(([{ visit }]) => {
      if (!still()) return;
      this.window = visit(this.host.root(), 'lanterns', {
        lanterns: { list: this.lanterns, mine: this.mine, launch }, now: this.host.now,
      }, this.host.cover, flat);
    }).catch(() => { if (still()) flat(); });
  }

  private show(list: Lantern[]) {
    this.lanterns = list;
    this.host.side()?.setLanterns(list);
  }

  /** 오늘 밤 등불을 다시 읽는다. 여러 사람이 한꺼번에 읽지 않게 조금 엇갈린다 */
  private readLanterns(wait = 0) {
    window.clearTimeout(this.asking);
    const request = this.asking = window.setTimeout(async () => {
      const list = await lanternsTonight();
      if (list && this.on && this.asking === request) this.show(list);
    }, wait);
  }

  // ───────── 남의 놀이 ─────────

  /** 이동 알림이나 접속 명단에 실린 놀이에 맞춘다. */
  sync(id: string, act: RiverAct | null) {
    if (!this.on || (this.acts.get(id) ?? null) === act) return;
    if (act) this.acts.set(id, act);
    else this.acts.delete(id);
    this.host.other(id)?.setBike(act === 'bike' ? this.host.texture : null);
    const n = kiteOf(act);
    if (n >= 0) this.kites.set(id, { n, up: 0.4, rise: false });
    else if (this.kites.delete(id)) this.host.side()?.kite(id, 0, null, 0, 0);
  }

  onNote(note: RiverNote) {
    if (!this.on) return;
    if (note.act === 'skip') {
      this.host.side()?.skip([note.x, note.y], note.n, this.host.now());
      sound.play('fish_cast', { at: { x: note.x, y: note.y }, who: note.id });
    } else if (note.act === 'lantern') this.readLanterns(400 + Math.random() * 2000);
    else {
      const kite = this.kites.get(note.id);
      if (kite) Object.assign(kite, { up: note.up, rise: note.rise });
    }
  }

  /** 매 프레임 */
  update(now: number) {
    if (!this.on) return;
    const dt = this.last ? Math.min(0.1, (now - this.last) / 1000) : 0;
    this.last = now;
    if (this.kites.size) {
      for (const [id, kite] of this.kites) {
        const avatar = this.host.other(id);
        if (!avatar) {
          this.sync(id, null);
          continue;
        }
        kite.up = Math.max(0.1, Math.min(1, kite.up + (kite.rise ? RISE : -FALL) * dt));
        this.host.side()?.kite(id, kite.n, this.hand(avatar), kite.up, now);
      }
    }
    if (!this.act && !this.stone) return;
    const me = this.host.me();
    if (this.host.busy()) return this.drop();
    if (this.act === 'bike') return;
    // 연과 돌: 자리를 뜨면 그만둔다.
    if (me.tile.x !== this.stand.x || me.tile.y !== this.stand.y) return this.drop();
    const held = this.host.held();
    if (this.skipHeld && !held) this.skipHeld = false;
    const down = this.pressed || (held && !this.skipHeld);
    if (this.stone) return this.throwing(now, down);
    this.up = Math.max(0.1, Math.min(1, this.up + (down ? RISE : -FALL) * dt));
    this.gauge(this.up);
    this.host.side()?.kite('me', kiteOf(this.act), this.hand(me), this.up, now);
    if (down !== this.rise || Math.abs(this.up - this.told) > 0.5) {
      if (now - this.lastTell < TELL_MS) return;
      this.lastTell = now;
      this.rise = down;
      this.told = this.up;
      this.host.send({ act: 'kite', up: Math.round(this.up * 100) / 100, rise: down });
    }
  }
}
