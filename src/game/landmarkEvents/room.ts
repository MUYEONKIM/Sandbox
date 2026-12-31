import type { JourneyStep } from '../../net/guestJourney';
import type Phaser from 'phaser';
import { VIEW3D_ON } from '../../view3d/on';
import { lookAround, warmPlace } from '../../view3d/look';
import { places } from '../../view3d/places';
import { fishIcon } from '../../art/fishArt';
import { ensureSprites, sprite, type SpriteName } from '../../art/sprites';
import { gridToWorld, depthOf, viewDir, viewTurn } from '../../iso';
import { landmarkBook, landmarkVisit, type Act, type Guest, type Visit } from '../../net/landmarkEvents';
import { SOUVENIR_SHEET, souvenirFrame } from '../../souvenirDecor';
import { sound } from '../../sound/engine';
import { anyModalOpen, Modal } from '../../ui/modal';
import { tellTale, type Tale } from '../../ui/tale';
import { bitmapFlipWorks } from '../adventureBackdrop';
import { WALL_H } from '../../art/interior';
import { CITY_ROOMS, ROOM_AT, roomProps } from '../cityRooms';
import { alphaMask, opaqueAt } from '../alphaMask';
import { guestName } from '../landmarkGuests/route';
import type { GuestRoom } from '../landmarkGuests/room';
import { markPressed, type Press } from '../pressMarks';
import { Spotlight } from '../spotlight';
import { openPainting, type Painting } from './painting';
import { constellation, incident, inRoomTalk, readTrace, showStage } from './stage';

type Tile = { x: number; y: number };
type Spot = Tile & { id: string; stand: readonly [number, number] };
export type Script = Record<string, Record<string, readonly [number, string, boolean?]>>;
type Movement = 'tilt' | 'rise' | 'fall' | 'grow' | 'roll' | 'slide' | 'light' | 'shade';
/** 방에 이미 물건이 있는 곳은 그 위에 도트를 더 올리지 않는다. */
export const onMap = (painting: Painting, button?: string) => [undefined, undefined, button, painting] as const;
export type Cues = Partial<Record<number,
  readonly [SpriteName, Movement, string?, Painting?] | ReturnType<typeof onMap>>>;
/** wait: 아직 때가 아니라 살펴보기만 되는 자리의 귀띔 */
type Action = Tile & {
  stand: Tile; event: number; verb: string; wait?: string;
  footprint?: Tile & { w: number; d: number };
  onMap?: boolean;
};
type Strip = Phaser.GameObjects.Image;
interface Host {
  scene: Phaser.Scene;
  here(): Tile;
  walk(tile: Tile): void;
  stopWalk(): void;
  face(tile: Tile): void;
  nap(tile: Tile): void;
  lying(): boolean;
  say(text: string): void;
  /** 내 머리 위의 귀띔 */
  tell(text: string): void;
  mate(): string | undefined;
  names(): [string, string];
  storage: string;
  now(): number;
  pair(stand: Tile): (() => void) | undefined;
  floor(): Strip | null;
  texture(name: SpriteName): string;
  art(tile: Tile): readonly Strip[];
  /** 앉는 자리인 소품이면 그리로 가서 앉는다 */
  sit(tile: Tile): boolean;
  walkable(tile: Tile): boolean;
  obscured(tile: Tile): number;
  /** 문과 나가는 칸에서 가까운가 */
  door(tile: Tile): boolean;
  meet(guest: Guest, background?: string): Promise<boolean | undefined>;
  /** 이 랜드마크의 이야기를 하던 중인가 */
  story(): boolean;
  journey(): JourneyStep | undefined;
  start(step: JourneyStep): void;
  /** 한 걸음을 마치고 다음 걸음을 받는 중이다 */
  passing(): boolean;
}

// 큰 물건은 느낌표를 단 칸 외에 나머지 칸과 그 옆에서도 쓸 수 있다.
function covers(point: Tile, action: Action, pad = 0) {
  const { x, y } = action.footprint ?? action;
  const w = action.footprint?.w ?? 1, d = action.footprint?.d ?? 1;
  return point.x >= x-pad && point.x < x+w+pad && point.y >= y-pad && point.y < y+d+pad;
}
const at = (a: Tile,b: Tile) => a.x === b.x && a.y === b.y;
const LOOK = '살펴보기';
/** 때를 기다리는 일의 귀띔. 뜻밖의 일(10, 14)에는 없다 */
const waiting = (event: number, visit: Visit) => event === 5 ? '새벽에 오면 다른 모습이 보일지도..?'
  : event === 6 ? '밤에 오면 다른 모습이 보일지도..?'
  : event === 12 ? '누군가와 함께 오면 좋을지도..?'
  : event === 13 ? `${visit.events[13][0]}에 다시 오면 달라져 있을지도..?` : undefined;
const KINDS = ['새벽','밤','입장','봄','여름','가을','겨울','둘이서','두 번째 사건'];
function markAt(a: Action): Tile {
  const p = a.footprint;
  return p ? { x: p.x + (p.w-1)/2, y: p.y + (p.d-1)/2 } : { x: a.x, y: a.y };
}

const center = (a: Tile) => gridToWorld(a.x + .5, a.y + .5);

/** 칸 바닥에서 그 뒤 벽의 맨 위까지. 높은 물건의 느낌표가 방 밖 어두운 곳에 뜨지 않게 한다 */
function wallTop(map: string, tile: Tile) {
  const size = CITY_ROOMS[map as keyof typeof CITY_ROOMS]?.size;
  if (!size) return Infinity;
  const p = center(tile), far = ROOM_AT;
  const away = [[0,0],[size[0],0],[0,size[1]],[size[0],size[1]]].map(([x,y]) => {
    const q = gridToWorld(far+x, far+y);
    return [(p.y-q.y) + (p.x-q.x)/2, (p.y-q.y) - (p.x-q.x)/2];
  });
  return Math.min(Math.max(...away.map(a => a[0])), Math.max(...away.map(a => a[1]))) + WALL_H;
}

/** 느낌표의 키: 이만큼은 벽 안에 들어와야 한다 */
const MARK_H = 18;

export class EventRoom {
  private actions: Action[] = [];
  private goal?: Action;
  private modal?: Pick<Modal, 'close'>;
  private visit?: Visit;
  private visitor?: Strip;
  private light?: Phaser.GameObjects.Graphics;
  private glow?: Tile;
  private shown = new Map<number, Strip>();
  private markers: (Strip | Phaser.GameObjects.Graphics)[] = [];
  private chest?: Strip;
  private activity?: Strip;
  private hidden: readonly Strip[] = [];
  private wash?: Strip;
  private plankton?: Phaser.GameObjects.Graphics;
  private waterStep?: (tile: Tile) => void;
  private washState = '';
  private washRevision = 0;
  private bitmap?: ImageBitmap;
  private resetTimer?: number;
  private pendingSay?: string;
  private knock?: Phaser.Time.TimerEvent;
  private shade?: Phaser.GameObjects.Image;
  private revision = 0;
  private spots: readonly Spot[] = [];
  private script: Script = {};
  private cues: Cues = {};
  private lasting = 3;
  private map = '';
  private effect?: Action;
  private sky = new Image();
  private icon = new Image();
  private motion?: Phaser.Tweens.Tween;
  private stopped = false;
  private burst?: Phaser.GameObjects.Graphics;
  private guests?: GuestRoom;
  private guestGoal?: Tile;
  private prop?: Action;
  private ready = false;
  private walking?: AbortController;
  private busy = false;
  private pictures?: ReturnType<typeof import('../landmarkGuests/hand').prepare>;

  journeySpot(id?: string) {
    const spot = this.spots.find(s => s.id === id);
    if (!spot) return;
    return { x: spot.x + ROOM_AT, y: spot.y + ROOM_AT, foot: { x: spot.stand[0] + ROOM_AT, y: spot.stand[1] + ROOM_AT } };
  }

  journeyPerson(step: JourneyStep) {
    return this.host.journey()?.line === step.line ? this.walker?.press() : undefined;
  }

  async showJourney() {
    const step = this.host.journey();
    const spot = step && this.journeySpot(step.place.stand ?? step.place.spot);
    if (!step || !spot || ('alone' in step && step.alone)) {
      this.walker?.leave();
      this.walker = undefined;
      return;
    }
    const { GuestRoom } = await import('../landmarkGuests/room');
    if (this.stopped || this.host.journey()?.line !== step.line) return;
    this.walker ??= new GuestRoom({
      scene: this.host.scene, here: this.host.here, walkable: this.host.walkable, obscured: this.host.obscured, art: this.host.art,
      kept: tile => this.host.door(tile) || this.spots.some(s => at(this.journeySpot(s.id)!.foot, tile)),
      watching: () => !anyModalOpen(), meet: () => {},
    });
    await this.walker.set({ state: 'act', id: step.id, seq: step.act * 100 + step.step,
      clear: step.clear ?? 60, meet: () => this.host.start(step) }, spot, spot, spot.foot);
  }

  private walker?: GuestRoom;

  get nextRoom() { return this.visit?.door?.room; }

  /** 이야기가 넘어가는 중이다: 다음 자리는 다 넘어간 뒤에 보인다 */
  get turning() { return this.busy || this.host.passing(); }

  /** 이 방에 하던 이야기의 다음 자리가 있다. 그동안 낮에 들른 사람은 보이지 않는다 */
  private get inStory() {
    const guest = this.visit?.guest;
    return !!this.host.journey() || guest?.state === 'act' && (this.ready || guest.seq > 1 || this.host.story());
  }

  /** 하던 이야기의 다음 자리. 먼저 그 사람의 말을 듣고(talk), 그다음 물건을 만진다 */
  next(): { talk: boolean; verb: string; todo?: string; press: Press } | undefined {
    if (!this.inStory || this.host.journey()) return undefined;
    const { prop } = this;
    if (this.ready && prop) {
      const guest = this.visit?.guest;
      const hand = guest?.state === 'act' && guest.hand;
      const todo = hand && 'todo' in hand && typeof hand.todo === 'string' ? hand.todo : undefined;
      return { talk: false, verb: prop.verb, todo, press: { id: this.pressId(prop), x: prop.x, y: prop.y, lift: this.topOf(prop),
        foot: prop.stand, press: () => void this.tap(prop,NaN,NaN) } };
    }
    const who = this.guests?.press();
    const guest = this.visit?.guest;
    const name = guest?.state === 'act' ? guestName(guest) : undefined;
    const todo = name && name !== '???' ? name + '에게 말 걸기' : undefined;
    return who && { talk: true, todo, verb: '말 걸기', press: { ...who, id: `${this.map}:guest`, press: () => void this.tap(who,NaN,NaN) } };
  }

  /** 지금 자리의 귀띔을 이미 보았다. 그 자리를 떠나거나 귀띔이 바뀌면 다시 살펴볼 수 있다 */
  private peeked = false;
  /** 흔들리는 물건이 원래 있던 자리 */
  private rest: [Strip,number,number][] = [];
  private tops = new Map<string,number>();
  private readonly veil: Spotlight;
  private tale?: Tale;
  /** 띠에 글이 떠 있는 일과, 도감에 막 적은 일 */
  private telling?: number;
  private fresh?: number;

  constructor(private host: Host, private site: string) {
    this.veil = new Spotlight(host.scene);
  }

  async enter(map: string, spots: readonly Spot[], script: Script, cues: Cues = {}) {
    this.cues = cues;
    this.lasting = Object.values(script[map]).find(rule => rule[2])?.[0] ?? 3;
    if (Object.values(script).some(room => Object.values(room).some(rule => rule[2])) &&
      !Object.values(script[map]).some(rule => rule[2])) this.lasting = -1;
    this.map = map;
    this.sky.src = import.meta.env.BASE_URL + 'landmark-events/' + this.site + '.webp';
    this.icon.src = import.meta.env.BASE_URL + 'landmark-events/icons.webp';
    // 장치의 그림: 여는 순간 빈 채로 보이지 않게 미리 받아 둔다
    if (Object.values(script[map]).some(rule => rule[0] === 4)) {
      const lock = new Image();
      lock.fetchPriority = 'low';
      lock.src = import.meta.env.BASE_URL + 'landmark-events/' + this.site + '-lock.webp';
    }
    void Promise.all([this.sky.decode(),this.icon.decode()]).then(() => {
      if (!this.stopped && this.visit) this.relayout();
    }).catch(() => {});
    this.spots = spots;
    void this.showJourney();
    this.script = script;
    const props = Object.values(script[map]).flatMap(([index]) => {
      const name = cues[index]?.[0];
      return name ? [name] : [];
    });
    if (props.length) await ensureSprites(props);
    if (!this.stopped) await this.refresh();
  }

  async refresh() {
    const revision = ++this.revision;
    const { spots, script, map } = this;
    window.clearTimeout(this.resetTimer);
    const now = this.host.now() + 9 * 3600000;
    const hour = new Date(now).getUTCHours();
    const next = [5,8,20,24].find(h => h>hour)!;
    this.resetTimer = window.setTimeout(() => void this.refresh(), next*3600000 - now%86400000 + 1500);
    let visit = await landmarkVisit(this.site);
    // 방 이동을 저장하는 동안 받은 답에는 방금 들어온 방이 다음 문으로 보일 수 있다.
    for (const delay of [850, 1500, 2500]) {
      if (visit && visit.door?.room !== map) break;
      if (this.stopped || revision !== this.revision) return;
      await new Promise(resolve => setTimeout(resolve, delay));
      if (this.stopped || revision !== this.revision) return;
      visit = await landmarkVisit(this.site);
    }
    if (!visit || this.stopped || revision !== this.revision) return;
    if (this.effect && !visit.allowed.includes(this.effect.event)) {
      this.effect = undefined;
      this.plankton?.destroy();
      this.plankton = undefined;
      this.waterStep = undefined;
      this.removeWash();
    }
    this.actions = [];
    this.goal = undefined;
    this.visitor?.destroy();
    this.visitor = undefined;
    if (this.visit?.look?.text !== visit.look?.text) this.peeked = false;
    this.visit = visit;
    const props = roomProps(map);
    for (const spot of spots) {
      const rule = script[map]?.[spot.id];
      if (!rule) continue;
      const [event,verb] = rule;
      const on = visit.allowed.includes(event);
      const wait = (on && (event !== 12 || this.host.mate())) || visit.seen.includes(event) ? undefined : waiting(event,visit);
      // 때가 지나도 이미 본 그림은 다시 연다. 이때 서버의 오늘 몫은 건드리지 않는다.
      const replay = this.cues[event]?.[3] && visit.seen.includes(event);
      if (!wait && !replay && (!on || (event === 9 && this.host.mate() === visit.visitor))) continue;
      // 손님이 쓰는 원래 자리와 물건은 그대로 두고 방의 사건만 따로 연결한다.
      const anchor = spots.find(s => s.id === 'event-' + spot.id) ?? spot;
      const x = anchor.x + ROOM_AT, y = anchor.y + ROOM_AT;
      const footprint = props.find(p => x >= p.x && x < p.x+p.w && y >= p.y && y < p.y+p.d);
      this.actions.push({ x, y, event, verb, wait, footprint, onMap: anchor !== spot,
        stand: { x: anchor.stand[0] + ROOM_AT, y: anchor.stand[1] + ROOM_AT } });
    }
    // 나란한 두 자리에서는 지금 할 수 있는 일이 먼저다
    this.actions.sort((a,b) => Number(!!a.wait) - Number(!!b.wait));
    if ((this.site === 'sky' || this.site === 'wreck') && this.actions.some(a => a.event === 4)) {
      const name = this.site === 'sky' ? 'land/st-chest-open' : 'land/fo-chest-open';
      await ensureSprites([name]);
      if (this.stopped || revision !== this.revision) return;
      this.chest ??= this.host.scene.add.image(0,0,this.host.texture(name)).setOrigin(.5,.8);
    }
    void this.greet(visit);
    this.relayout();
    const surprise = this.actions.find(a => (a.event === 10 || a.event === 14) && visit.allowed.includes(a.event));
    if (surprise) this.arrival(surprise);
    if (this.actions.some(a => a.event === 9)) {
      const name = ('npc/' + visit.visitor) as SpriteName;
      await ensureSprites([name]);
      if (this.stopped || revision !== this.revision) return;
      const scene = this.host.scene;
      // 같은 주민이 밖에서 움직일 때도 이 텍스처의 프레임을 쓴다.
      if (!scene.textures.exists(name)) scene.textures.addSpriteSheet(name, sprite(name), { frameWidth: 22, frameHeight: 40 });
      this.visitor = scene.add.image(0,0,name,0).setOrigin(.5,.93).setVisible(!this.inStory);
      this.relayout();
    }
  }

  private arrival(a: Action) {
    const scene = this.host.scene;
    if (this.site === 'wreck' && a.event === 10) {
      const floor = this.host.floor();
      if (floor) {
        this.shade?.destroy();
        this.shade = scene.add.image(floor.x,floor.y,floor.texture.key).setOrigin(0,0)
          .setTint(0x172448).setDepth(floor.depth+.015).setAlpha(.82);
        const shade = this.shade;
        scene.tweens.add({targets:shade,alpha:0,duration:850,delay:1600,onComplete:()=>shade.destroy()});
      }
      this.knock?.remove();
      this.knock = scene.time.addEvent({ delay: 400, repeat: 2, callback: () => sound.play('strike_wood') });
      return;
    }
    sound.play('secret');
    if (this.site === 'sky' && a.event === 10 && scene.textures.exists('lm-icons')) {
      const p = center(this.host.here());
      this.clearBurst();
      const comet = this.activity = scene.add.image(p.x+120,p.y-110,'lm-icons',0).setDepth(100001).setDisplaySize(46,46);
      scene.tweens.add({targets:comet,x:p.x-145,y:p.y+15,alpha:0,duration:1800,
        onComplete:()=>{comet.destroy();this.activity=undefined;}});
      return;
    }
    this.flash(a);
  }

  /** 랜드마크의 손님: 서버가 보인다고 한 때만 그리는 코드를 받는다 */
  private async greet(visit: Visit) {
    const { guest } = visit;
    if (!guest && !this.guests) return;
    const spotOf = (event: number) => {
      const id = Object.entries(this.script[this.map] ?? {}).find(([, rule]) => rule[0] === event)?.[0];
      return this.spots.find(s => s.id === id);
    };
    if (guest?.state !== 'act' || this.prop?.event !== -guest.seq) {
      this.ready = false;
      this.prop = this.pictures = undefined;
    }
    const spot = guest?.state === 'act' ? this.spots.find(s => s.id === guest.stand) : spotOf(guest?.at ?? 4);
    if (guest && !spot) return;
    const { GuestRoom } = await import('../landmarkGuests/room');
    if (this.stopped || this.visit?.guest !== guest) return;
    const place = (t: Tile) => ({ x: t.x + ROOM_AT, y: t.y + ROOM_AT });
    this.guests ??= new GuestRoom({
      scene: this.host.scene,
      here: this.host.here,
      walkable: this.host.walkable,
      obscured: this.host.obscured,
      art: this.host.art,
      kept: tile => this.host.door(tile) || this.spots.some(s => at(place(s),tile) || at(place({ x: s.stand[0], y: s.stand[1] }),tile)),
      watching: () => !anyModalOpen(),
      meet: who => who.state === 'act' ? void this.begin(who) : void this.host.meet(who),
    });
    if (guest?.state === 'act') {
      const s = this.spots.find(t => t.id === guest.hand.spot);
      if (s) this.prop = { ...place(s), stand: place({ x: s.stand[0], y: s.stand[1] }), event: -guest.seq, verb: guest.hand.button };
    } else this.prop = undefined;
    // 방의 가장 큰 볼거리(0)에서 나타나는 사람도 있다
    const big = spotOf(0) ?? spot;
    const approach = guest?.state === 'act' && spot ? place({ x: spot.stand[0], y: spot.stand[1] }) : undefined;
    await this.guests.set(guest, spot ? place(spot) : { x: 0, y: 0 }, big && place(big), approach);
  }

  private async begin(act: Act) {
    if (this.busy || !this.prop) return;
    this.busy = true;
    try {
      const { prepare } = await import('../landmarkGuests/hand');
      if (this.stopped) return;
      this.pictures = prepare(this.site, act);
      if (VIEW3D_ON && act.view) warmPlace(act.view.scene);
      if (await this.host.meet(act) && !this.stopped && this.prop?.event === -act.seq) {
        this.ready = true;
        if (!at(this.host.here(), this.prop.stand)) {
          this.walking?.abort();
          const walk = this.walking = new AbortController();
          const stop = () => {
            walk.abort();
            this.host.stopWalk();
          };
          const options = { capture: true, signal: walk.signal };
          window.addEventListener('pointerdown', stop, options);
          window.addEventListener('keydown', stop, options);
          this.host.walk(this.prop.stand);
        }
      }
    } finally { this.busy = false; }
  }

  private async conclude(act: Act, background: string) {
    if (this.stopped || this.busy) return;
    this.busy = true;
    try {
      if (!await this.host.meet(act, background) || this.stopped) return;
      this.modal?.close();
      this.ready = false;
      this.prop = undefined;
      this.pictures = undefined;
      const next = landmarkVisit(this.site);
      await this.guests?.brighten();
      const visit = await next;
      if (this.stopped || !this.visit) return;
      if (!visit) return void this.refresh();
      this.visit.door = visit.door;
      this.visit.guest = visit.guest;
      this.visit.look = visit.look;
      await this.greet(this.visit);
    } finally { this.busy = false; }
  }

  private async useProp(act: Act, v: Visit) {
    if (this.busy || !this.ready || this.stopped) return;
    if (act.hand.do !== 'device') {
      const { handle, prepare } = await import('../landmarkGuests/hand');
      if (!this.stopped && !anyModalOpen()) this.modal = handle(act.hand, this.pictures ?? prepare(this.site, act)!, url => this.conclude(act, url));
      return;
    }
    const { finale } = await import('../landmarkGuests/finale');
    if (this.stopped || anyModalOpen()) return;
    let saved: Promise<Visit | null> | undefined;
    this.modal = showStage(this.site, 4, { ...v, seen: v.seen.filter(n => n !== 4) }, this.host.storage, () => {
      saved ??= landmarkVisit(this.site, 4);
    }, async () => {
      if (!saved || this.stopped) return;
      const result = await saved;
      if (this.stopped || !result || anyModalOpen()) return;
      v.seen = result.seen;
      this.relayout();
      void landmarkBook.load();
      this.modal = finale(act, this.site, on => this.host.scene.cameras.main.setVisible(!on), () => void this.conclude(act, ''));
    }, { how: act.hand.how ?? v.events[4][3] ?? act.hand.button, verb: act.hand.button });
  }

  /** 만남이 끝났다: 서버에서 다시 받아 그 자리에 있는 사람으로 둔다 */
  async met() {
    const visit = await landmarkVisit(this.site);
    if (!visit || this.stopped || !this.visit) return;
    this.visit.guest = visit.guest;
    this.visit.look = visit.look;
    await this.greet(this.visit);
  }

  relayout() {
    this.guests?.relayout();
    this.walker?.relayout();
    this.clearBurst();
    this.motion?.stop();
    this.markers.forEach(g => g.destroy());
    this.markers = [];
    this.shown.clear();
    this.chest?.setVisible(false);
    this.hidden.forEach(part => part.setVisible(true));
    this.hidden = [];
    for (const a of this.actions) {
      const p = center(a);
      if (a.event === 9) {
        this.visitor?.setPosition(p.x,p.y).setDepth(depthOf(a.x,a.y) + .1);
        continue;
      }
      if (a.event === 4 && this.chest && this.visit?.seen.includes(4)) {
        const sky = this.site === 'sky';
        const pos = sky ? center({x:a.x+1,y:a.y+1}) : p;
        if (!sky) {
          this.hidden = this.host.art(a);
          this.hidden.forEach(part => part.setVisible(false));
        }
        this.chest.setVisible(true).setPosition(pos.x,pos.y).setDepth(depthOf(a.x,a.y)+19);
      }
      if (a.wait || a.onMap) continue;
      if (a.event===this.lasting && this.glow) this.object(a,false);
      if (![5,6,10,13,14].includes(a.event)) continue;
      if (this.object(a,false)) continue;
      if (a.event===14 && this.site==='wreck') {
        const scene = this.host.scene;
        const texture = this.host.texture(SOUVENIR_SHEET);
        const sheet = scene.textures.get(texture);
        const [x,y,w,h] = souvenirFrame('moss_vial')!;
        if (!sheet.has('lm-vial')) sheet.add('lm-vial',0,x,y,w,h);
        this.markers.push(scene.add.image(p.x,p.y-8,texture,'lm-vial').setAngle(53).setDepth(depthOf(a.x,a.y)+3));
        continue;
      }
      if (!this.icon.naturalWidth) continue;
      const scene = this.host.scene;
      if (!scene.textures.exists('lm-icons')) {
        const sheet = scene.textures.addImage('lm-icons',this.icon)!;
        for (let i=0;i<6;i++) sheet.add(i,0,(i%3)*96,Math.floor(i/3)*96,96,96);
      }
      const marker = scene.add.image(p.x,p.y-16,'lm-icons',a.event===14 ? 3 : 0)
        .setDisplaySize(16,16).setDepth(depthOf(a.x,a.y)+4);
      this.markers.push(marker);
    }
    if (this.glow) this.illuminate(this.glow);
    if (this.map === 'wreck_cabin' && this.effect?.event===6) this.tide();
    else if (this.map === 'sky_rail' || this.effect && this.site==='wreck') void this.skyLight();
  }

  private tide() {
    const scene = this.host.scene;
    const water = this.plankton ??= scene.add.graphics().setDepth(.53);
    water.clear();
    const wet = (x: number,y: number) => y>=0 && (y<=3 ? x>=11 && x<=19 : y<=5 && x>=13 && x<=18);
    for (let y=0;y<=5;y++) for (let x=11;x<=19;x++) {
      if (!wet(x,y)) continue;
      const p = center({x: x+ROOM_AT, y: y+ROOM_AT});
      const edge = !wet(x-1,y)||!wet(x+1,y)||!wet(x,y+1)||!wet(x,y-1);
      for (let i=0;i<(edge?7:3);i++) {
        const u = p.x + Math.round(Math.sin(i*7+x*29+y)*8);
        const v = p.y + Math.round(Math.cos(i*21+y*19+x)*3);
        water.fillStyle(0x027fea,.2).fillEllipse(u,v,11,5);
        water.fillStyle(0x0ae8ff,.43).fillEllipse(u,v,5,3);
        water.fillStyle(0xa6ffff,.9).fillCircle(u,v,.9);
      }
    }
    let last = -1;
    this.waterStep = tile => {
      const x=tile.x-ROOM_AT, y=tile.y-ROOM_AT;
      const index = x*40+y;
      if (last===index) return;
      last = index;
      if (!wet(x,y)) return;
      this.clearBurst();
      const p = center(tile);
      const ripples = this.burst = scene.add.graphics().setPosition(p.x,p.y).setDepth(.55);
      for(let i=0;i<11;i++) ripples.fillStyle(0x83fff9).fillCircle(Math.cos(i*2)*5,Math.sin(i*2)*2.5,.8);
      scene.tweens.add({targets:ripples,scale:2.35,alpha:0,duration:620,
        onComplete:()=>{ripples.destroy();this.burst=undefined;}});
    };
  }

  private removeWash() {
    this.washRevision++;
    this.washState = '';
    if (!this.wash) return;
    const key = this.wash.texture.key;
    this.host.scene.tweens.killTweensOf(this.wash);
    this.wash.destroy();
    this.host.scene.textures.remove(key);
    this.wash = undefined;
    this.bitmap?.close();
    this.bitmap = undefined;
  }

  /** 방을 돌리거나 불을 켤 때 한 번만 그린다. 벽과 바닥의 투명한 부분은 그대로 둔다. */
  private async skyLight() {
    const scene = this.host.scene;
    const floor = this.host.floor();
    if (!floor || !this.sky.complete || !this.sky.naturalWidth) return;
    const state = [floor.texture.key, this.effect?.event, this.icon.naturalWidth].join('/');
    if (state === this.washState) return;
    this.removeWash();
    this.washState = state;
    const revision = this.washRevision;
    const rail = this.map === 'sky_rail';
    const canvas = document.createElement('canvas');
    const w = floor.width + (rail ? 400 : 0);
    const h = floor.height + (rail ? 400 : 0);
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    ctx.imageSmoothingEnabled = false;
    const event = this.effect?.event;
    const v = this.site === 'sky';
    if (rail) {
      ctx.globalAlpha = event === 6 ? .95 : .44;
      ctx.drawImage(this.sky,0,0,w,h);
      ctx.globalAlpha = 1;
      const p = center(this.actions.find(a=>a.event===6 && !a.wait) ?? this.effect ?? this.host.here());
      const origin = { x:p.x-floor.x+200, y:p.y-floor.y+200 };
      const {dx,dy} = viewDir(0,1);
      const x = origin.x + (dx-dy)*29;
      const y = origin.y + (dx+dy)*75;
      const lines = constellation(this.host.storage);
      if (event===13) lines.push([[-75,38],[0,-90]],[[0,-90],[70,65]],[[70,65],[-75,38]]);
      ctx.strokeStyle = '#d2f3ff';
      for (const [a,b] of lines) {
        ctx.beginPath();
        ctx.moveTo(x+a[0]*.6,y+a[1]*.46);
        ctx.lineTo(x+b[0]*.6,y+b[1]*.46);
        ctx.stroke();
        if (this.icon.naturalWidth) for (const [dx,dy] of [a,b])
          ctx.drawImage(this.icon,0,0,96,96,x+dx*.6-8,y+dy*.46-8,16,16);
      }
      if (event===5 && this.icon.naturalWidth) ctx.drawImage(this.icon,0,0,96,96,x-19,y-19,38,38);
    } else {
      const image = floor.frame.source.image as CanvasImageSource;
      ctx.save();
      if (typeof ImageBitmap !== 'undefined' && image instanceof ImageBitmap) {
        ctx.translate(0,h);
        ctx.scale(1,-1);
      }
      ctx.drawImage(image,0,0);
      ctx.restore();
      ctx.globalCompositeOperation = 'source-atop';
      ctx.globalAlpha = v ? .28 : .19;
      if (v) {
        ctx.fillStyle = '#213f8e';
        ctx.fillRect(0,0,w,h);
      } else ctx.drawImage(this.sky,0,0,this.sky.width,this.sky.height*.36,0,0,w,h);
      if (v) {
        const beam = ctx.createLinearGradient(0,0,0,h);
        beam.addColorStop(0,'#d8f3ff');
        beam.addColorStop(1,'#70b7ff00');
        ctx.fillStyle = beam;
        for (let i=0;i<11;i++) {
          const x = w*(.33+i*.041), dx = (i-5)*46;
          ctx.globalAlpha = i%3===0 ? .36 : .13;
          ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x+8,0);
          ctx.lineTo(x+dx+55,h);ctx.lineTo(x+dx-20,h);ctx.fill();
        }
      }
      if (v && this.icon.naturalWidth) {
        ctx.globalAlpha = .86;
        for (let i=0;i<58;i++) {
          const x=(i*79)%w,y=(i*131)%h;
          for(const [r,color] of [[7,'#769dff40'],[4,'#96cfff70'],[2,'#cfe7ffb0']] as const){
            ctx.fillStyle=color;
            ctx.beginPath();ctx.ellipse(x,y,r*1.6,r,0,0,Math.PI*2);ctx.fill();
          }
          ctx.drawImage(this.icon,0,0,96,96,x-5,y-5,11,11);
          ctx.fillStyle='#ffffff';ctx.fillRect(x,y,1,1);
        }
      }
      if (this.site === 'wreck' && this.effect && event!==6) {
        const p = center(this.effect);
        const img = fishIcon(event===5?'moon_carp':'horse_mackerel');
        for (let i=0;i<6;i++) ctx.drawImage(img,p.x-floor.x-48+i*17,p.y-floor.y+Math.sin(i)*14);
      }
    }
    const key = 'lm-room-wash';
    // 실내 바닥과 같은 방식으로 프레임을 막는 캔버스 읽기를 피한다.
    const bitmap = await bitmapFlipWorks().then(ok => ok ? createImageBitmap(canvas, { imageOrientation: 'flipY' }) : undefined).catch(() => undefined);
    if (this.stopped || this.washRevision !== revision) {
      bitmap?.close();
      return;
    }
    this.bitmap = bitmap;
    if (bitmap) scene.textures.addImage(key,bitmap as unknown as HTMLImageElement);
    else scene.textures.addCanvas(key,canvas);
    this.wash = scene.add.image(floor.x-(rail?200:0),floor.y-(rail?200:0),key)
      .setOrigin(0,0).setDepth(floor.depth+(rail?-.01:.01)).setAlpha(0);
    scene.tweens.add({targets:this.wash,alpha:1,duration:700});
  }

  private illuminate(tile: Tile) {
    this.glow = tile;
    const p = center(tile);
    const g = this.light ??= this.host.scene.add.graphics().setDepth(100000);
    g.clear().setPosition(p.x,p.y-12);
    const sky = this.site === 'sky';
    if (sky) void this.skyLight();
    if (this.site==='geode') {
      const colors=[0xfd655f,0xffb345,0xffeb5f,0x84df6c,0x86dfed,0x6681e8,0xd690ff];
      colors.forEach((color,i)=>{
        const y=(i-3)*9-46;
        g.fillStyle(color,.44).fillTriangle(0,0,90,y,90,y+8);
      });
      return;
    }
    if (this.site==='white' || this.site==='pagoda') {
      g.fillStyle(0xffffdb,.2).fillTriangle(-39,0,39,0,33,-145);
    }
    const cool = this.site==='ice' || this.site==='white' || sky;
    const color=cool ? 0x96ceff : this.site==='tree' ? 0xc8ef84 : 0xffbb43;
    for (const r of [8,16,28,43,63]) {
      g.fillStyle(color,.105);
      if (sky) g.fillTriangle(-r/2,0,r/2,0,55,-160);
      g.fillEllipse(0,0,r*2,r);
    }
  }

  /** 물건이 흔들리는 중에 다른 것을 눌렀다: 제자리에 돌려놓고 새로 시작한다 */
  private settle() {
    if (!this.motion?.isPlaying()) return;
    this.motion.stop();
    for (const [o,x,y] of this.rest) o.setPosition(x,y);
  }

  private spotlight(a: Action) {
    const p = center(a);
    this.veil.show(p.x,p.y-14);
  }

  /** 누른 것의 이름과 글을 띠로 보인다. 서버의 글에는 마침표가 없다 */
  private tell(a: Action, parent?: HTMLElement, result?: string) {
    const text = result ?? this.visit?.events[a.event]?.[1];
    if (!text) return;
    this.tale = tellTale(parent ? '' : this.title(a.event), parent || /[.?!…]$/.test(text) ? text : text + '.', parent);
    this.telling = a.event;
    this.noted();
  }

  private noted() {
    if (this.fresh === undefined || this.fresh !== this.telling) return;
    this.fresh = undefined;
    this.tale?.note('도감에 적었습니다');
  }

  /** 한 소품에 붙은 그림만 움직이고 멈춘 뒤에는 트윈을 남기지 않는다. */
  private object(a: Action, moving: boolean) {
    const cue = this.cues[a.event];
    if (!cue?.[0]) return false;
    const [name, motion] = cue;
    const p = center(a), scene = this.host.scene;
    const size = a.event===this.lasting ? 50 : moving ? 48 : 32;
    const spr = scene.add.image(p.x,p.y-size*.6-4,this.host.texture(name));
    spr.setScale(size / Math.max(spr.width,spr.height)).setDepth(depthOf(a.x,a.y)+12);
    if (motion === 'shade') spr.setTint(0x273655).setAlpha(.6).setAngle(-25).setY(p.y);
    if (motion === 'light') spr.setTint(0xfff7ba);
    if (!moving) {
      this.shown.set(a.event,spr);
      this.markers.push(spr);
      return true;
    }
    this.clearBurst();
    const stationary = this.shown.get(a.event);
    stationary?.setVisible(false);
    const keep = [this.lasting,5,6,13].includes(a.event);
    this.activity = spr;
    let to: Phaser.Types.Tweens.TweenBuilderConfig = { targets:spr };
    switch (motion) {
      case 'tilt': spr.angle=-19; to={targets:spr,angle:22,yoyo:true,repeat:1,duration:260}; break;
      case 'rise': to.y=spr.y-48; break;
      case 'fall': spr.y-=52; to.y=p.y-14; break;
      case 'grow': to.scale=spr.scale; spr.setScale(.03); break;
      case 'roll': to.x=spr.x+50; to.angle=275; break;
      case 'slide': spr.x-=36; to.x=p.x+22; break;
      case 'light': to.alpha=1; spr.alpha=.08; break;
      case 'shade': to.x=spr.x+38; break;
    }
    scene.tweens.add({duration:1050,ease:'Sine.easeInOut',...to,onComplete:()=>{
      if (this.activity!==spr) return;
      this.activity=undefined;
      if (keep && stationary) {
        stationary.setVisible(true).setPosition(spr.x,spr.y).setScale(spr.scale);
      } else if (keep) {
        this.shown.set(a.event,spr);
        this.markers.push(spr);
        return;
      }
      spr.destroy();
    }});
    return true;
  }

  private flash(a: Action) {
    const p = center(a);
    this.clearBurst();
    if (this.object(a,true)) return;
    if (this.site === 'sky' && (a.event === 1 || a.event === 14)) {
      const scene = this.host.scene;
      const name = 'ruin/st-gear';
      void ensureSprites([name]).then(() => {
        if (this.stopped || this.activity) return;
        const gear = this.activity = scene.add.image(p.x,p.y-26,this.host.texture(name)).setDepth(100001).setScale(1.7);
        scene.tweens.add({targets:gear,angle:180,alpha:0,duration:1500,ease:'Sine.easeInOut',
          onComplete:()=>{gear.destroy();this.activity=undefined;}});
      });
      return;
    }
    const g = this.burst = this.host.scene.add.graphics().setPosition(p.x,p.y-20).setDepth(100001).setScale(1.8);
    const sky = this.site === 'sky';
    g.lineStyle(1,sky ? 0xffdf93 : 0x7ceaff);
    if (a.event === 2) {
      g.beginPath().moveTo(-17,2).lineTo(-5,-6).lineTo(1,0).lineTo(15,-3).strokePath();
      for (const [x,y] of [[-17,2],[-5,-6],[1,0],[15,-3]]) g.fillStyle(0xffda85).fillCircle(x,y,1.5);
    } else g.strokeEllipse(0,0,33,16);
    this.host.scene.tweens.add({targets:g, y:p.y-40,alpha:0, duration:1300,onComplete:()=>{ g.destroy(); this.burst = undefined; }});
  }

  private clearBurst() {
    if (this.activity) {
      this.shown.forEach(s => s.setVisible(true));
      this.host.scene.tweens.killTweensOf(this.activity);
      this.activity.destroy();
      this.activity = undefined;
    }
    if (!this.burst) return;
    this.host.scene.tweens.killTweensOf(this.burst);
    this.burst.destroy();
    this.burst = undefined;
  }

  leave() {
    this.clearBurst();
    this.stopped = true;
    this.knock?.remove();
    if (this.shade) {
      this.host.scene.tweens.killTweensOf(this.shade);
      this.shade.destroy();
    }
    this.modal?.close();
    this.walking?.abort();
    this.guests?.leave();
    this.walker?.leave();
    this.tale?.close();
    this.veil.clear();
    this.removeWash();
    window.clearTimeout(this.resetTimer);
    this.motion?.stop();
    this.visitor?.destroy();
    this.chest?.destroy();
    this.light?.destroy();
    this.plankton?.destroy();
    this.waterStep = undefined;
    this.markers.forEach(m => m.destroy());
  }

  /** 지금 할 수 있는 일과 살펴볼 자리. 둘이서 하는 일은 동료가 함께 있을 때만이다 */
  private get live() {
    const { inStory } = this;
    const list = this.actions.filter(a => a.event === 9 ? !inStory : a.wait || a.event !== 12 || !!this.host.mate());
    if (!this.prop) return list;
    const prop = this.prop;
    return [prop, ...list.filter(a => !at(a, prop))];
  }

  /** 그 자리에서 살펴보면 나올 귀띔. 이미 보았으면 원래 하는 일이 먼저다 */
  private peek(a: Action) {
    const look = this.visit?.look;
    // 이야기를 시작한 뒤에는 귀띔 대신 다음 자리가 바로 보인다(next)
    return a.wait ?? (look?.at === a.event && !this.peeked && !this.host.story() ? look.text : undefined);
  }

  /** 한 칸 걸을 때마다: 살펴본 자리를 떠났으면 다시 살펴볼 수 있다 */
  step(tile: Tile) {
    this.waterStep?.(tile);
    if (!this.peeked) return;
    const a = this.actions.find(a => a.event === this.visit?.look?.at);
    if (!a || !(covers(tile,a,1) || at(a.stand,tile))) this.peeked = false;
  }

  get waitingGuest() {
    const guest = this.ready ? undefined : this.guests?.press();
    return guest && !guest.seen ? guest : undefined;
  }

  get greeting() {
    return this.waitingGuest && this.guests?.hint();
  }

  /** 느낌표를 붙일 곳(pressMarks.ts): 지금 할 수 있는 일 모두 */
  presses(): Press[] {
    const seen = this.visit?.seen;
    if (!seen) return [];
    this.visitor?.setVisible(!this.inStory);
    const guest = this.ready ? undefined : this.guests?.press();
    // 낮은 가로 화면에서는 아주 큰 소품의 표지만 화면 안으로 내린다.
    const limit = Math.max(60, this.host.scene.cameras.main.worldView.height / 2 - 36);
    return [
      ...(guest ? [{ ...guest, attention: !guest.seen, id: `${this.map}:guest`, press: () => void this.tap(guest,NaN,NaN) }] : []),
      ...this.live.filter(a => a !== this.prop || this.ready).map(a => ({ id: this.pressId(a), ...markAt(a), lift: Math.min(limit,this.topOf(a),Math.max(24,wallTop(this.map,markAt(a)) - MARK_H)),
      // 살펴본 것은 서버가 모른다: 이 브라우저의 기억을 본다
      seen: a.wait ? undefined : seen.includes(a.event), press: () => void this.tap(a,NaN,NaN) })),
    ];
  }

  private pressId(a: Action) {
    return `${this.map}:${a.event}${a.wait ? ':look' : ''}`;
  }

  /** 칸 바닥에서 그 칸의 물건 그림 맨 위까지. 보기 방향마다 한 번 잰다 */
  private topOf(a: Action) {
    if (a.event === 9) return 42;
    // 천문대의 별판은 일반 소품의 띠 대신 showOrrery에서 위에 회전 고리까지 그린다.
    if (this.site === 'sky' && a.event === 4) return 76;
    const key = `${a.event}:${viewTurn()}`;
    let top = this.tops.get(key);
    if (top !== undefined) return top;
    // 빈 바닥이나 작은 그림(relayout의 표시) 위
    top = a.onMap ? 8 : [5,6,10,13,14].includes(a.event) ? 42 : 30;
    const foot = center(markAt(a)).y;
    for (const part of this.host.art(a)) {
      const mask = alphaMask(part.frame);
      const first = mask?.alpha.indexOf(1) ?? 0;
      if (first < 0) continue;
      const row = mask ? Math.floor(first / mask.width) : 0;
      top = Math.max(top, foot - (part.y - part.displayOriginY + row) + 2);
    }
    this.tops.set(key,top);
    return top;
  }

  /** 그림 위쪽을 누르면 그 뒤의 바닥 칸보다 실제로 누른 소품이 먼저다. */
  private hit<T extends Tile>(things: readonly T[], x: number, y: number) {
    if (!Number.isFinite(x)) return;
    let hit: T | undefined, depth = -Infinity;
    for (const a of things) for (const part of this.host.art(a)) {
      if (!part.visible || part.depth <= depth) continue;
      const px = Math.floor((x-part.x) / part.scaleX + part.displayOriginX);
      const py = Math.floor((y-part.y) / part.scaleY + part.displayOriginY);
      if (px < 0 || py < 0 || px >= part.width || py >= part.height) continue;
      if (opaqueAt(part.frame, part.flipX ? part.width-1-px : px, py)) {
        hit = a;
        depth = part.depth;
      }
    }
    return hit;
  }

  /** 빨랫줄이나 사다리처럼 사이가 빈 그림은 바로 옆을 눌러도 그 물건이다 */
  private near(actions: Action[], x: number, y: number) {
    for (const gap of [4,8]) for (const [dx,dy] of [[-1,0],[1,0],[0,-1],[0,1]]) {
      const a = this.hit(actions, x+dx*gap, y+dy*gap);
      if (a) return a;
    }
    return undefined;
  }

  private beside() {
    if (this.host.lying()) return undefined;
    const me = this.host.here();
    const live = this.live;
    return live.find(a => at(a.stand,me)) ?? live.find(a => covers(me,a,1));
  }

  /** 작은 단추에서는 곁에 있는 사람 대신 귀띔만 연다. */
  private nearbyHint() {
    const a = this.beside();
    if (a && a === this.prop) return !this.ready && !this.next() ? a : undefined;
    return a && this.peek(a) ? a : undefined;
  }

  canLook() { return !!this.nearbyHint(); }

  look() {
    const a = this.nearbyHint();
    if (a) this.open(a);
  }

  closeView() {
    this.modal?.close();
  }

  private warmed = false;
  /** 지금 F를 누르면 하는 일: 만난 손님, 살펴보기, 그 자리의 일 차례다 */
  hint() {
    const a = this.beside();
    // 전경 자리에서 여섯 칸 안에 들면 그 장면을 미리 받는다
    if (VIEW3D_ON && !this.warmed) {
      const me = this.host.here(), place = places[this.site];
      if (place && this.actions.some(b => b.event === 0 && Math.max(Math.abs(b.x-me.x),Math.abs(b.y-me.y)) <= 6)) {
        this.warmed = true;
        warmPlace(place);
      }
    }
    if (a === this.prop && a) return this.ready ? a.verb : this.guests?.hint() ?? (this.next() ? '말 걸기' : LOOK);
    const met = this.walker?.hint() ?? (this.ready ? undefined : this.guests?.hint());
    if (met) return met;
    if (a && this.peek(a)) return LOOK;
    if (!a) return undefined;
    const name = this.title(a.event);
    // 이미 한 것은 끝난 일로 보이게 '다시'를 붙인다. 사람과의 말은 할 때마다 새 말이다
    const verb = this.visit?.seen.includes(a.event) && a.event !== 9 ? `다시 ${a.verb}` : a.verb;
    return name ? `${verb} · ${name}` : verb;
  }

  /** 도감 이름, 없으면 첫째 칸. 때와 갈래를 뜻하는 말은 이름이 아니다 */
  private title(event: number) {
    const [kind, , name] = this.visit?.events[event] ?? [];
    return (name ?? (kind && !KINDS.includes(kind) ? kind : '')).replace(/^✎ /,'');
  }

  key() {
    // 넘어가는 동안에는 끝난 일을 다시 열지 않는다
    if (this.turning) return true;
    const a = this.beside();
    if (this.walker?.key() || (!this.ready && this.guests?.key())) return true;
    if (a) this.open(a);
    return !!a;
  }

  tap(tile: Tile, x: number, y: number): boolean {
    this.goal = undefined;
    this.guestGoal = undefined;
    if (this.turning) return true;
    // 말을 다 들은 뒤에는 그 사람을 눌러도 다음 할 일로 간다. 같은 말을 되풀이하지 않는다
    if (this.walker?.hit(tile,x,y)) {
      const step = this.host.journey();
      if (step) this.host.start(step);
      return true;
    }
    if (this.ready && this.prop && !at(tile,this.prop) && this.guests?.hit(tile,x,y)) return this.tap(this.prop,NaN,NaN);
    const met = this.ready ? undefined : this.guests?.tap(tile,x,y);
    if (met === 'met') return true;
    if (met) {
      this.guestGoal = met;
      this.host.walk(met);
      return true;
    }
    // 할 일이 없는 물건이 앞에 있으면 그 물건을 누른 것이다. 뒤에 가린 다른 물건을 대신 열지 않는다.
    const front = this.hit(roomProps(this.map),x,y);
    const inside = (a: Tile) => !!front && a.x >= front.x && a.x < front.x+front.w && a.y >= front.y && a.y < front.y+front.d;
    const idle = !!front && !this.live.some(inside);
    const live = idle ? this.live.filter(a => !a.footprint) : this.live;
    const a = this.hit(live,x,y) ?? this.near(live,x,y) ?? live.find(a => at(a,tile)) ?? live.find(a => covers(tile,a)) ?? live.find(a => {
      const p = center(markAt(a));
      const large = a.event === 0 || (this.site === 'sky' && a.event === 4);
      // 작은 물건의 테도 누를 수 있게 하되, 그림보다 한참 위의 다른 물건까지 잡지 않는다.
      const height = a.onMap ? Math.min(37,this.topOf(a)+5) : large ? 78 : 37;
      return Math.abs(x-p.x) < (large ? 28 : 12) && y > p.y-height && y < p.y+5;
    });
    if (!a) {
      if (idle) for (let j = 0; j < front.d; j++) for (let i = 0; i < front.w; i++)
        if (this.host.sit({ x: front.x+i, y: front.y+j })) return true;
      return false;
    }
    if (covers(this.host.here(),a,1) || at(this.host.here(),a.stand)) this.open(a);
    else {
      this.goal = a;
      this.host.walk(a.stand);
    }
    return true;
  }

  arrived(tile: Tile) {
    this.walking?.abort();
    const goal = this.goal;
    this.goal = undefined;
    if (goal && !this.turning && at(goal.stand,tile)) this.open(goal);
    const met = this.guestGoal;
    this.guestGoal = undefined;
    if (met && !this.turning && at(met,tile)) this.guests?.key();
  }

  private open(a: Action) {
    const v = this.visit, event = a.event;
    if (!v || anyModalOpen() || (a.event === 12 && !a.wait && !this.host.mate())) return;
    this.settle();
    if (this.activity) this.clearBurst();
    this.host.face(a);
    if (a === this.prop && v.guest?.state === 'act') {
      if (this.ready) void this.useProp(v.guest, v);
      else {
        const next = this.next();
        if (next) next.press.press();
        else this.host.tell(v.guest.hint);
      }
      return;
    }
    const hint = this.peek(a);
    if (hint) {
      if (a.wait) markPressed(this.pressId(a));
      else this.peeked = true;
      this.host.tell(hint);
      return;
    }
    const painting = this.cues[event]?.[3];
    const finish = () => {
      if (painting && !v.allowed.includes(event)) return;
      if (event <= 4 && this.host.mate() && v.lines[event]) {
        if (event === 0 || event === 4) this.pendingSay = v.lines[event];
        else this.host.say(v.lines[event]);
      }
      // 며칠에 걸쳐 비치는 손님은 이미 겪은 일이라도 오늘 다시 본 것을 알린다
      const look = v.guest?.state === 'step' && v.guest.at === event && !v.guest.today;
      if (v.seen.includes(event) && !look && event !== 10 && event !== 14) return;
      void landmarkVisit(this.site,event).then(result => {
        if (!result) return;
        void landmarkBook.load();
        if (this.stopped) return;
        if (!v.seen.includes(event)) this.fresh = event;
        this.noted();
        v.seen = result.seen;
        v.guest = result.guest;
        if (v.look?.text !== result.look?.text) this.peeked = false;
        v.look = result.look;
        void this.greet(v);
        if (painting && (event === 10 || event === 14)) {
          v.allowed = v.allowed.filter(n => n !== event);
          return;
        }
        if (event === 10 || event === 14) this.actions = this.actions.filter(item => item !== a);
        if (event === 4 || event === 10 || event === 14) {
          this.relayout();
          if (event !== 4) this.flash(a);
        }
      });
    };
    if (painting) {
      this.modal = openPainting(this.site, event, painting, this.cues[event]?.[2] ?? a.verb, this.sky.src, (box, signal, auto) => {
        if (event === this.lasting) this.illuminate(a);
        if (this.site === 'wreck' && event === 1) this.host.nap(a);
        // 직접 두드려 답하거나 큰 단추로 등불을 다시 켠다.
        if (this.site === 'wreck' && event === 10 && auto)
          this.illuminate(this.actions.find(spot => spot.event === 3) ?? a);
        if ([5,6,13].includes(event) && v.allowed.includes(event)) {
          this.effect = a;
          this.relayout();
        }
        this.tell(a, box);
        const tale = this.tale;
        signal.addEventListener('abort', () => {
          tale?.close();
          if (this.tale === tale) this.tale = undefined;
        }, { once:true });
        finish();
      }, () => this.tell(a), this.title(event) || v.events[event][0]);
      return;
    }
    if (event === 0 || event === 4 || event === 11) {
      let done = false;
      const end = () => { done = true; finish(); };
      let told = false;
      const closed = () => {
        if (told) this.tale = undefined;
        else if (done && !this.stopped) this.tell(a);
        if (!this.stopped && this.pendingSay && this.host.mate()) this.host.say(this.pendingSay);
        this.pendingSay = undefined;
      };
      const tale = (layer: HTMLElement, result?: string) => {
        if (this.stopped) return;
        told = true;
        this.tell(a, layer, result);
      };
      const stage = () => {
        if (!this.stopped) this.modal = showStage(this.site,event,v,this.host.storage,end,closed,{ how: v.events[4][3] ?? a.verb, verb: a.verb },tale);
      };
      const place = VIEW3D_ON && event === 0 ? places[this.site] : undefined;
      if (place) this.modal = lookAround(place, { cover: on => this.host.scene.cameras.main.setVisible(!on), seen: end, closed, flat: stage, tale });
      else stage();
      return;
    }
    if (event === 7 || event === 8 || event === 9) {
      this.modal = event === 9 ? inRoomTalk(v,this.host.names()) : readTrace(v.events[event][0].replace(/^✎ /,''),v.events[event][1]);
      finish();
      return;
    }
    if (event === 12) {
      const restore = this.host.pair(a.stand);
      if (restore) this.modal = inRoomTalk(v,this.host.names(),restore,finish);
      else this.tell(a);
      return;
    }
    this.tell(a);
    if (event === 10 || event === 14) {
      this.modal = incident(this.site,event,this.cues[event]?.[2] ?? a.verb,i => {
        sound.play(i ? 'strike_wood' : 'switch_on');
        if (!i && this.site === 'wreck' && event === 10)
          this.illuminate(this.actions.find(spot=>spot.event===3) ?? a);
        this.spotlight(a);
        finish();
      });
      return;
    }
    this.spotlight(a);
    if (event === 5 || event === 6 || event === 13) {
      // 이미 켜 둔 것도 다시 번진다
      const again = this.effect?.event === event ? [this.wash,this.plankton].filter(o => !!o) : [];
      this.effect = a;
      this.relayout();
      for (const o of again) this.host.scene.tweens.add({targets:o.setAlpha(0),alpha:1,duration:900});
      if (this.cues[event]) {
        this.object(a,true);
        const p = center(a);
        const light = this.host.scene.add.graphics().setPosition(p.x,p.y-9).setDepth(depthOf(a.x,a.y)+11);
        const color = event===5 ? 0xffd186 : event===6 ? 0x6daeff : 0xc2ffd8;
        for (let r=10;r<65;r+=9) light.fillStyle(color,.09).fillEllipse(0,0,r*2,r);
        this.markers.push(light);
      }
      sound.play('secret');
      finish();
      return;
    }
    const motion = this.cues[event]?.[1];
    sound.play(motion==='grow' ? 'plant' : motion==='fall' ? 'sk_pour' : motion==='tilt' ? 'sk_cup' :
      event === 3 ? 'switch_on' : event === 2 ? 'paper' : 'strike_wood');
    if (event === this.lasting) {
      this.illuminate(a);
      a.verb = this.site === 'sky' ? '바라보기' : '살피기';
    }
    const rocking = this.site === 'wreck' && event === 1;
    if (rocking) this.host.nap(a);
    const pieces = this.host.art(a);
    this.rest = pieces.map(o => [o,o.x,o.y]);
    if (pieces.length) this.motion = this.host.scene.tweens.add({
      targets: pieces, ...(rocking ? {x:'+=2'} : {y:'-=2'}),
      duration: rocking ? 420 : 240, yoyo: true, repeat: 1, ease: 'Sine.easeInOut',
    });
    this.flash(a);
    finish();
  }
}
