import type Phaser from 'phaser';
import { fishIcon } from '../../art/fishArt';
import { ensureSprites, sprite, type SpriteName } from '../../art/sprites';
import { gridToWorld, depthOf, viewDir } from '../../iso';
import { landmarkBook, landmarkVisit, type Guest, type Visit } from '../../net/landmarkEvents';
import { SOUVENIR_SHEET, souvenirFrame } from '../../souvenirDecor';
import { sound } from '../../sound/engine';
import { anyModalOpen, type Modal } from '../../ui/modal';
import { bitmapFlipWorks } from '../adventureBackdrop';
import { ROOM_AT } from '../cityRooms';
import type { GuestRoom } from '../landmarkGuests/room';
import { iconSheet, iconsUrl, sparkle } from './icons';
import { constellation, incident, inRoomTalk, readTrace, showStage } from './stage';

type Tile = { x: number; y: number };
type Spot = Tile & { id: string; stand: readonly [number, number] };
export type Script = Record<string, Record<string, readonly [number, string, boolean?]>>;
type Movement = 'tilt' | 'rise' | 'fall' | 'grow' | 'roll' | 'slide' | 'light' | 'shade';
export type Cues = Partial<Record<number, readonly [SpriteName, Movement, string?]>>;
/** wait: 아직 때가 아니라 살펴보기만 되는 자리의 귀띔 */
type Action = Tile & { stand: Tile; event: number; verb: string; wait?: string };
type Strip = Phaser.GameObjects.Image;
interface Host {
  scene: Phaser.Scene;
  here(): Tile;
  walk(tile: Tile): void;
  face(tile: Tile): void;
  nap(tile: Tile): void;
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
  walkable(tile: Tile): boolean;
  /** 문과 나가는 칸에서 가까운가 */
  door(tile: Tile): boolean;
  meet(guest: Guest): void;
}

const near = (a: Tile,b: Tile) => Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y)) <= 1;
const at = (a: Tile,b: Tile) => a.x === b.x && a.y === b.y;
const LOOK = '살펴보기';
/** 때를 기다리는 일의 귀띔. 뜻밖의 일(10, 14)에는 없다 */
const waiting = (event: number, visit: Visit) => event === 5 ? '새벽에 오면 다른 모습이 보일지도..?'
  : event === 6 ? '밤에 오면 다른 모습이 보일지도..?'
  : event === 12 ? '누군가와 함께 오면 좋을지도..?'
  : event === 13 ? `${visit.events[13][0]}에 다시 오면 달라져 있을지도..?` : undefined;
const center = (a: Tile) => gridToWorld(a.x + .5, a.y + .5);

export class EventRoom {
  private actions: Action[] = [];
  private goal?: Action;
  private modal?: Modal;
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
  /** 지금 자리의 귀띔을 이미 보았다. 그 자리를 떠나거나 귀띔이 바뀌면 다시 살펴볼 수 있다 */
  private peeked = false;

  constructor(private host: Host, private site: string) {}

  async enter(map: string, spots: readonly Spot[], script: Script, cues: Cues = {}) {
    this.cues = cues;
    this.lasting = Object.values(script[map]).find(rule => rule[2])?.[0] ?? 3;
    if (Object.values(script).some(room => Object.values(room).some(rule => rule[2])) &&
      !Object.values(script[map]).some(rule => rule[2])) this.lasting = -1;
    this.map = map;
    this.sky.src = import.meta.env.BASE_URL + 'landmark-events/' + this.site + '.webp';
    this.icon.src = iconsUrl();
    void Promise.all([this.sky.decode(),this.icon.decode()]).then(() => {
      if (!this.stopped && this.visit) this.relayout();
    }).catch(() => {});
    this.spots = spots;
    this.script = script;
    const props = Object.values(script[map]).flatMap(([index]) => cues[index] ? [cues[index]![0]] : []);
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
    if (!visit && !this.stopped) {
      await new Promise(resolve => setTimeout(resolve, 850));
      if (!this.stopped) visit = await landmarkVisit(this.site);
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
    for (const spot of spots) {
      const rule = script[map]?.[spot.id];
      if (!rule) continue;
      const [event,verb] = rule;
      const on = visit.allowed.includes(event);
      const wait = (on && (event !== 12 || this.host.mate())) || visit.seen.includes(event) ? undefined : waiting(event,visit);
      if (!wait && (!on || (event === 9 && this.host.mate() === visit.visitor))) continue;
      this.actions.push({ x: spot.x + ROOM_AT, y: spot.y + ROOM_AT, event, verb, wait,
        stand: { x: spot.stand[0] + ROOM_AT, y: spot.stand[1] + ROOM_AT } });
    }
    // 나란한 두 자리에서는 지금 할 수 있는 일이 먼저다
    this.actions.sort((a,b) => Number(!!a.wait) - Number(!!b.wait));
    if (this.actions.some(a => a.event === 4)) {
      const name = this.site === 'sky' ? 'land/st-chest-open' : 'land/fo-chest-open';
      await ensureSprites([name]);
      if (this.stopped || revision !== this.revision) return;
      this.chest ??= this.host.scene.add.image(0,0,this.host.texture(name)).setOrigin(.5,.8);
    }
    void this.greet(visit);
    this.relayout();
    const surprise = this.actions.find(a => a.event === 10 || a.event === 14);
    if (surprise) this.arrival(surprise);
    if (this.actions.some(a => a.event === 9)) {
      const name = ('npc/' + visit.visitor) as SpriteName;
      await ensureSprites([name]);
      if (this.stopped || revision !== this.revision) return;
      const scene = this.host.scene;
      // 같은 주민이 밖에서 움직일 때도 이 텍스처의 프레임을 쓴다.
      if (!scene.textures.exists(name)) scene.textures.addSpriteSheet(name, sprite(name), { frameWidth: 22, frameHeight: 40 });
      this.visitor = scene.add.image(0,0,name,0).setOrigin(.5,.93);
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
    const spot = spotOf(guest?.at ?? 4);
    if (guest && !spot) return;
    const { GuestRoom } = await import('../landmarkGuests/room');
    if (this.stopped || this.visit?.guest !== guest) return;
    const place = (t: Tile) => ({ x: t.x + ROOM_AT, y: t.y + ROOM_AT });
    this.guests ??= new GuestRoom({
      scene: this.host.scene,
      here: this.host.here,
      walkable: this.host.walkable,
      art: this.host.art,
      kept: tile => this.host.door(tile) || this.spots.some(s => at(place(s),tile) || at(place({ x: s.stand[0], y: s.stand[1] }),tile)),
      watching: () => !anyModalOpen(),
      meet: who => this.host.meet(who),
    });
    // 방의 가장 큰 볼거리(0)에서 나타나는 사람도 있다
    const big = spotOf(0) ?? spot;
    await this.guests.set(guest, spot ? place(spot) : { x: 0, y: 0 }, big && place(big));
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
      if (a.wait) {
        if (!this.icon.naturalWidth) continue;
        iconSheet(this.host.scene,this.icon);
        this.markers.push(sparkle(this.host.scene,p.x,p.y,depthOf(a.x,a.y)+4,true));
        continue;
      }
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
      iconSheet(this.host.scene,this.icon);
      this.markers.push(sparkle(this.host.scene,p.x,p.y,depthOf(a.x,a.y)+4,false,a.event===14 ? 3 : 0));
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

  /** 한 소품에 붙은 그림만 움직이고 멈춘 뒤에는 트윈을 남기지 않는다. */
  private object(a: Action, moving: boolean) {
    const cue = this.cues[a.event];
    if (!cue) return false;
    const [name, motion] = cue;
    const p = center(a), scene = this.host.scene;
    const spr = scene.add.image(p.x,p.y-18,this.host.texture(name));
    const size = a.event===this.lasting ? 32 : moving ? 27 : 20;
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
      case 'rise': to.y=spr.y-35; break;
      case 'fall': spr.y-=35; to.y=p.y-7; break;
      case 'grow': to.scale=spr.scale; spr.setScale(.03); break;
      case 'roll': to.x=spr.x+34; to.angle=275; break;
      case 'slide': spr.x-=22; to.x=p.x+14; break;
      case 'light': to.alpha=1; spr.alpha=.08; break;
      case 'shade': to.x=spr.x+24; break;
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
        const gear = this.activity = scene.add.image(p.x,p.y-17,this.host.texture(name)).setDepth(100001);
        scene.tweens.add({targets:gear,angle:180,alpha:0,duration:1500,ease:'Sine.easeInOut',
          onComplete:()=>{gear.destroy();this.activity=undefined;}});
      });
      return;
    }
    const g = this.burst = this.host.scene.add.graphics().setPosition(p.x,p.y-13).setDepth(100001);
    const sky = this.site === 'sky';
    g.lineStyle(1,sky ? 0xffdf93 : 0x7ceaff);
    if (a.event === 2) {
      g.beginPath().moveTo(-17,2).lineTo(-5,-6).lineTo(1,0).lineTo(15,-3).strokePath();
      for (const [x,y] of [[-17,2],[-5,-6],[1,0],[15,-3]]) g.fillStyle(0xffda85).fillCircle(x,y,1.5);
    } else g.strokeEllipse(0,0,33,16);
    this.host.scene.tweens.add({targets:g, y:p.y-24,alpha:0, duration:1300,onComplete:()=>{ g.destroy(); this.burst = undefined; }});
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
    this.guests?.leave();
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

  private beside() {
    const me = this.host.here();
    return this.actions.find(a => at(a.stand,me)) ?? this.actions.find(a => near(me,a));
  }

  /** 그 자리에서 살펴보면 나올 귀띔. 이미 보았으면 원래 하는 일이 먼저다 */
  private peek(a: Action) {
    const look = this.visit?.look;
    return a.wait ?? (look?.at === a.event && !this.peeked ? look.text : undefined);
  }

  hint() {
    const met = this.guests?.hint();
    if (met) return met;
    const a = this.beside();
    return a && (this.peek(a) ? LOOK : a.verb);
  }

  /** 한 칸 걸을 때마다: 살펴본 자리를 떠났으면 다시 살펴볼 수 있다 */
  step(tile: Tile) {
    this.waterStep?.(tile);
    if (!this.peeked) return;
    const a = this.actions.find(a => a.event === this.visit?.look?.at);
    if (!a || !(near(tile,a) || at(a.stand,tile))) this.peeked = false;
  }

  key() {
    if (this.guests?.key()) return true;
    const a = this.beside();
    if (a) this.open(a);
    return !!a;
  }

  tap(tile: Tile, x: number, y: number) {
    this.goal = undefined;
    this.guestGoal = undefined;
    const met = this.guests?.tap(tile,x,y);
    if (met === 'met') return true;
    if (met) {
      this.guestGoal = met;
      this.host.walk(met);
      return true;
    }
    const a = this.actions.find(a => at(a,tile)) ?? this.actions.find(a => {
      const p = center(a);
      const large = a.event === 0;
      return Math.abs(x-p.x) < (large ? 28 : 12) && y > p.y-(large ? 78 : 37) && y < p.y+5;
    });
    if (!a) return false;
    if (near(this.host.here(),a) || at(this.host.here(),a.stand)) this.open(a);
    else {
      this.goal = a;
      this.host.walk(a.stand);
    }
    return true;
  }

  arrived(tile: Tile) {
    const goal = this.goal;
    this.goal = undefined;
    if (goal && at(goal.stand,tile)) this.open(goal);
    const met = this.guestGoal;
    this.guestGoal = undefined;
    if (met && at(met,tile)) this.guests?.key();
  }

  private open(a: Action) {
    const v = this.visit, event = a.event;
    if (this.motion?.isPlaying()) return;
    if (this.activity) this.clearBurst();
    if (!v || anyModalOpen() || (a.event === 12 && !a.wait && !this.host.mate())) return;
    this.host.face(a);
    const hint = this.peek(a);
    if (hint) {
      if (!a.wait) this.peeked = true;
      this.host.tell(hint);
      return;
    }
    const finish = () => {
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
        v.seen = result.seen;
        v.guest = result.guest;
        if (v.look?.text !== result.look?.text) this.peeked = false;
        v.look = result.look;
        void this.greet(v);
        if (event === 10 || event === 14) this.actions = this.actions.filter(item => item !== a);
        if (event === 4 || event === 10 || event === 14) {
          this.relayout();
          if (event !== 4 && this.cues[event]) this.flash(a);
        }
      });
    };
    if (event === 4 && v.seen.includes(4)) {
      sound.play('box_open');
      this.flash(a);
      return;
    }
    if (event === 0 || event === 4 || event === 11) {
      this.modal = showStage(this.site,event,v,this.host.storage,finish, () => {
        if (!this.stopped && this.pendingSay && this.host.mate()) this.host.say(this.pendingSay);
        this.pendingSay = undefined;
      });
      return;
    }
    if (event === 7 || event === 8 || event === 9) {
      this.modal = event === 9 ? inRoomTalk(v,this.host.names()) : readTrace(this.site,v.events[event][1],event===8);
      finish();
      return;
    }
    if (event === 12) {
      const restore = this.host.pair(a.stand);
      if (restore) this.modal = inRoomTalk(v,this.host.names(),restore,finish);
      return;
    }
    if (event === 10 || event === 14) {
      this.modal = incident(this.site,event,this.cues[event]?.[2] ?? a.verb,i => {
        sound.play(i ? 'strike_wood' : 'switch_on');
        if (!i && this.site === 'wreck' && event === 10)
          this.illuminate(this.actions.find(spot=>spot.event===3) ?? a);
        else if (!this.cues[event]) this.flash(a);
        finish();
      });
      return;
    }
    if (event === 5 || event === 6 || event === 13) {
      this.effect = a;
      this.relayout();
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
    if (pieces.length) this.motion = this.host.scene.tweens.add({
      targets: pieces, ...(rocking ? {x:'+=2'} : {y:'-=2'}),
      duration: rocking ? 420 : 240, yoyo: true, repeat: 1, ease: 'Sine.easeInOut',
    });
    this.flash(a);
    finish();
  }
}