import type Phaser from 'phaser';
import { NIGHT_STONE } from '../art/nightGuests';
import { nightGlow } from '../art/nightGlow';
import { depthOf, tileCenter, viewTurn } from '../iso';
import type { NightYardState, Stone } from '../net/night';
import type { YardAction } from '../ui/yardPanel';
import { NightGuest, loadSheet } from './nightGuest';
import { LAST_LIGHT, type Focus, type LotView, type OrchardView } from './orchardView';
import { SNOW } from './season';
import type { TodoMark } from './todoMarks';
import type { Tile, World } from './world';

type Image = Phaser.GameObjects.Image;
const STONE = 'night-stone';
const gap = (a: Tile, b: Tile) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

const HINT = {
  empty: '여기에 과일을 놓으면 밤에 누군가 찾아올지도..?',
  last: '마지막 열매를 놓으면 처음 보는 누군가가 올지도..?',
  wait: '아직 그대로다. 조금 더 기다리면 누군가 올지도..?',
  trace: '누군가 먹고 갔다. 또 놓아 두면 모습을 보여 줄지도..?',
};

interface Plot {
  lot: LotView;
  tile: Tile;
  stone?: Stone;
  rock?: Image;
  fruit?: Image;
  glow?: Image;
  guest?: NightGuest;
  /** 지난번에 본 손님의 settled */
  settled?: boolean;
  /** 다가간 것이 전해지지 않았으면 이때 다시 한다 */
  retry: number;
}

export interface NightHost {
  /** 가방에 올릴 열매가 있는지. last면 마지막 열매만 */
  fruits(last?: boolean): boolean;
  /** 올릴 열매를 고르는 창 */
  offer(lot: number): void;
  /** 손님을 본 것을 서버에 알리고 큰 그림까지 보인다. 다 되면 true */
  see(lot: number): Promise<boolean>;
  say(line: string): void;
}

/** 땅 한가운데의 이끼 돌과 그 위의 열매, 찾아온 손님(2026-12-30). 스위치가 꺼져 있으면(night가 null) 아무것도 만들지 않는다. */
export class NightYard {
  private readonly plots = new Map<number, Plot>();
  /** 손님이 온 돌. 매 프레임 보는 것은 이것뿐이다 */
  private readonly active = new Set<Plot>();
  /** 돌이나 손님의 자리가 달라질 때마다 하나 는다 */
  version = 0;
  private turn = -1;
  private ready = false;
  /** 때가 되어 이미 한 번 다시 읽은 돌 */
  private readonly asked = new Set<string>();

  constructor(private readonly scene: Phaser.Scene, private readonly world: World, private readonly view: OrchardView, private readonly host: NightHost) {}

  sync(night: NightYardState | null, first: boolean) {
    if (!night && !this.plots.size) return;
    this.version++;
    for (const lot of this.view.lots) {
      const { no, x, y } = lot.lot;
      let plot = this.plots.get(no);
      if (!night || lot.look === 'empty') {
        if (!plot) continue;
        this.wipe(plot);
        this.plots.delete(no);
        this.world.openDecor([plot.tile], [plot.tile]);
        continue;
      }
      if (!plot) {
        plot = { lot, tile: { x, y }, retry: 0 };
        this.plots.set(no, plot);
        this.world.block(x, y);
        if (!this.ready) loadSheet(this.scene, STONE, NIGHT_STONE, () => { this.ready = true; this.turn = -1; });
        this.turn = -1;
      }
      const old = plot.stone;
      const stone = night.stones.find((s) => s.lot === no);
      plot.stone = stone;
      const here = !!stone?.guest && !stone.seen;
      if (plot.guest && !here && !plot.guest.held) plot.guest.leave();
      else if (here && (!plot.guest || plot.guest.leaving || plot.guest.step !== stone.step)) {
        plot.guest?.destroy();
        // 기다리던 돌이 눈앞에 있으면 오는 것부터 보인다.
        plot.guest = new NightGuest(this.scene, this.view, lot, stone, !first && lot.on && !!old && !old.seen && !old.guest);
      }
      if (plot.guest) this.active.add(plot);
      this.dress(plot, !first && !!stone && !stone.seen && (!old || !!old.seen));
    }
  }

  /** 돌 위의 열매를 지금 상태에 맞춘다. fresh면 방금 올린 것이라 톡 내려앉는다. */
  private dress(plot: Plot, fresh = false) {
    const { stone, guest, rock } = plot;
    const on = !!stone && !stone.seen && (guest ? guest.fruit : true);
    const key = stone && `sprites/orchard/drops/${stone.fruit}.webp`;
    if (!on || !rock || !key || !this.view.load(key)) {
      plot.fruit?.destroy();
      plot.glow?.destroy();
      plot.fruit = plot.glow = undefined;
      return;
    }
    const y = rock.y - NIGHT_STONE.footY + NIGHT_STONE.topY + 2;
    if (!plot.fruit) {
      plot.fruit = this.scene.add.image(rock.x, y, key).setOrigin(0.5, 1);
      if (stone.last) plot.glow = nightGlow(this.scene, LAST_LIGHT, 15).setPosition(rock.x, y - 5);
      if (fresh) this.scene.tweens.add({ targets: plot.fruit, y: { from: y - 16, to: y }, duration: 420, ease: 'Bounce.easeOut' });
    }
    plot.fruit.setTexture(key).setDepth(rock.depth + 0.2).setVisible(plot.lot.on);
    plot.glow?.setVisible(plot.lot.on);
    // 한 입 먹힌 모습: 오른쪽 위가 없다.
    if (guest?.bitten) plot.fruit.setCrop(0, 0, plot.fruit.width * 0.58, plot.fruit.height);
    else plot.fruit.setCrop();
    plot.lot.night = [rock, plot.fruit, plot.glow].filter((im): im is Image => !!im);
  }

  private layout() {
    this.turn = viewTurn();
    this.version++;
    for (const plot of this.plots.values()) {
      const { lot, tile, guest } = plot;
      if (guest && guest.turn !== this.turn) {
        this.view.center(lot);
        guest.destroy();
        plot.guest = guest.leaving || !plot.stone ? undefined : new NightGuest(this.scene, this.view, lot, plot.stone, false);
      }
      if (!this.ready) continue;
      const c = tileCenter(tile.x, tile.y);
      plot.rock ??= this.scene.add.image(0, 0, STONE, SNOW ? 1 : 0).setOrigin(0.5, NIGHT_STONE.footY / NIGHT_STONE.height);
      plot.rock.setPosition(Math.round(c.x), Math.round(c.y - this.world.groundLift(tile.x, tile.y)) + 5).setDepth(depthOf(tile.x, tile.y) + 1).setVisible(lot.on);
      plot.fruit?.destroy();
      plot.glow?.destroy();
      plot.fruit = plot.glow = undefined;
      lot.night = [plot.rock];
      this.dress(plot);
    }
  }

  /** 때가 막 지난 돌이 있는지. 돌마다 한 번만 true라 그때 상태를 한 번 다시 읽는다. */
  due(now: number) {
    let any = false;
    for (const { stone } of this.plots.values()) {
      if (!stone || stone.guest || stone.seen || Date.parse(stone.due) > now) continue;
      const key = `${stone.lot} ${stone.due}`;
      if (!this.asked.has(key)) { this.asked.add(key); any = true; }
    }
    return any;
  }

  /** 다음 손님이 올 때까지(ms) */
  wait(now: number) {
    let left = Infinity;
    for (const { stone } of this.plots.values()) {
      const ms = stone && !stone.guest && !stone.seen ? Date.parse(stone.due) - now : 0;
      if (ms > 0) left = Math.min(left, ms);
    }
    return left;
  }

  /** 이 땅의 표시: 손님이 왔으면 paw, 빈 돌에 올릴 열매가 있으면 offer */
  todo(lot: LotView): 'paw' | 'offer' | null {
    const plot = this.plots.get(lot.lot.no);
    if (!plot || lot.look !== 'mine') return null;
    if (plot.guest) return plot.guest.held || plot.guest.leaving ? null : 'paw';
    return this.free(plot) && this.host.fruits() ? 'offer' : null;
  }

  /** 땅 안에서 뜨는 표시. 곁에 서면 안내 창의 단추가 대신한다. 돌 앞에서 먹는 손님은 다가가면 되므로 얼굴을 가리지 않는다. */
  mark(lot: LotView, me: Tile): TodoMark | null {
    const icon = this.todo(lot);
    const plot = this.plots.get(lot.lot.no);
    if (!icon || !plot || this.beside(me)?.actions.length) return null;
    const { guest, tile } = plot;
    const lift = this.world.groundLift(tile.x, tile.y);
    const at = { id: `night${lot.lot.no}`, icon };
    if (icon === 'offer' || !guest) return { ...at, ...tile, lift: lift + 18 };
    if (guest.step === 3 || !guest.settled) return null;
    return { ...at, ...(guest.step === 1 ? tile : guest.cell), lift: lift + guest.lift };
  }

  private free(plot: Plot) { return !plot.stone || !!plot.stone.seen; }

  /** 곁에 선 돌이나 손님에게 할 수 있는 것 */
  beside(me: Tile): { title: string; actions: YardAction[] } | null {
    for (const plot of this.plots.values()) {
      const { guest, tile, lot } = plot;
      const no = lot.lot.no;
      const mine = lot.look === 'mine';
      const close = guest && guest.step > 3 && !guest.leaving && (gap(me, guest.cell) <= 1.7 || (guest.step !== 5 && gap(me, tile) <= 1));
      if (!close && gap(me, tile) > 1) continue;
      const see = () => void this.see(plot);
      if (guest && !guest.leaving) {
        const { step } = guest;
        if (!guest.settled || step === 2 || step === 3) return { title: '이끼 돌', actions: [] };
        if (step === 1) return { title: '이끼 돌', actions: [['살펴보기', mine ? see : () => this.host.say(HINT.trace)]] };
        if (!close || !mine) return { title: close ? '밤손님' : '이끼 돌', actions: [] };
        return { title: '밤손님', actions: [[step === 4 ? '곁에 앉기' : step === 5 ? '다가가기' : '인사하기', see]] };
      }
      const free = this.free(plot);
      const actions: YardAction[] = [];
      if (mine && free && this.host.fruits()) actions.push(['열매 올리기', () => this.host.offer(no)]);
      actions.push(['살펴보기', () => this.host.say(!free ? HINT.wait : mine && this.host.fruits(true) ? HINT.last : HINT.empty)]);
      return { title: '이끼 돌', actions };
    }
    return null;
  }

  private async see(plot: Plot) {
    const { guest } = plot;
    if (!guest || guest.held) return;
    guest.held = guest.step === 4 || guest.step === 5;
    const done = await this.host.see(plot.lot.lot.no);
    guest.held = false;
    if (done) {
      if (guest.step === 1) this.host.say(HINT.trace);
      guest.leave();
    } else plot.retry = this.scene.time.now + 4000;
  }

  /** 누른 돌이나 손님이 있는 땅의 번호와 걸어갈 칸 */
  at(wx: number, wy: number): { lot: LotView; tile: Tile } | null {
    for (const { lot, rock, guest, tile } of this.plots.values()) {
      if (!lot.on) continue;
      if (guest && !guest.leaving && guest.hit(wx, wy)) return this.goal(lot);
      if (rock && Math.abs(wx - rock.x) < 17 && wy < rock.y + 5 && wy > rock.y - 22) return { lot, tile };
    }
    return null;
  }

  /** 그 땅의 돌이나 손님에게 가려면 갈 칸 */
  goal(lot: LotView): { lot: LotView; tile: Tile } {
    const { guest, tile } = this.plots.get(lot.lot.no)!;
    if (!guest || guest.leaving || guest.step === 1) return { lot, tile };
    const { x, y } = guest.cell;
    return { lot, tile: { x: Math.round(x), y: Math.round(y) } };
  }

  /** 나무가 가리면 안 되는 자리: 내가 든 땅의 돌과 손님. 손님은 두 그루가 겹쳐도 보이게 더 옅게 한다. */
  focus(me: Tile): Focus[] {
    for (const { lot, rock, guest } of this.plots.values()) {
      if (!rock || gap(me, lot.lot) > 6) continue;
      const spots = [{ x: rock.x, y: rock.y, depth: rock.depth, alpha: 0.45 }];
      for (const { x, y } of guest?.shown ?? []) spots.push({ x: lot.box.x + x, y: lot.box.y + y, depth: rock.depth, alpha: 0.22 });
      return spots;
    }
    return [];
  }

  update(time: number, me: Tile, can: boolean) {
    if (!this.plots.size) return;
    if (this.turn !== viewTurn()) this.layout();
    for (const plot of this.active) {
      const { guest } = plot;
      if (!guest) { this.active.delete(plot); continue; }
      const { fruit, bitten } = guest;
      const close = guest.update(time, gap(me, plot.tile) <= 7 ? me : null);
      if (guest.fruit !== fruit || guest.bitten !== bitten) this.dress(plot);
      if (plot.settled !== guest.settled) { plot.settled = guest.settled; this.version++; }
      if (guest.done) {
        guest.destroy();
        plot.guest = undefined;
      } else if (close && can && time > plot.retry) {
        if (plot.lot.look === 'mine') {
          plot.retry = time + 4000;
          guest.notice();
          void this.see(plot);
        } else if (guest.step === 3) guest.notice();
      }
    }
  }

  private wipe(plot: Plot) {
    this.active.delete(plot);
    plot.guest?.destroy();
    plot.rock?.destroy();
    plot.fruit?.destroy();
    plot.glow?.destroy();
    plot.lot.night = [];
  }

  destroy() {
    for (const plot of this.plots.values()) this.wipe(plot);
    this.plots.clear();
  }
}
