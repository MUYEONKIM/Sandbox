import type Phaser from 'phaser';
import { animalFrame, animalSheet, animalSize, type RanchAction, type RanchSpecies } from '../art/ranchAnimals';
import { depthOf, tileCenter, viewTurn } from '../iso';
import type { Animal, Hall } from '../net/ranch';
import { kstHour } from './daylight';
import { crowdAt, homeAt, SECTORS, type Cell, type Sector } from './ranchPlan';

/** 모두의 동물(2026-12-29): 자기 구역 안에서 걷고 먹고 쉰다. 갈 곳은 때와 번호로 정해져 누구의 화면에서나 같다. */
interface Walker {
  animal: Animal;
  sector: Sector;
  /** 구역 안 자리(ranchPlan.ts HOMES). 다른 동물이 들고 나도 바뀌지 않는다 */
  slot: number;
  pos: Cell;
  face: number;
  walked: number;
  joy: number;
  /** 갓 태어난 새끼가 붙어 서는 어미 */
  by?: Walker;
  image?: Phaser.GameObjects.Image;
  shadow?: Phaser.GameObjects.Ellipse;
}

interface Pen {
  sector: Sector;
  walkers: Walker[];
  /** 모이는 곳과 끝나는 때 */
  crowd?: { at: 'trough' | 'water'; until: number };
  shown: boolean;
}

/** 한 칸 걷는 시간(ms) */
const PACE: Record<RanchSpecies, number> = { hen: 1120, duck: 1360, pig: 1600, sheep: 1760, goat: 1440, cow: 1440 };
const TICK_MS = 40;
/** 한 화면에 그리는 동물 수. 내 구역과 가까운 구역부터 채운다 */
const MOST = 40;
const CROWD_MS = 11000;
const PLUS = '+1%';

/** 때와 번호로 0~1 */
function dice(id: number, k: number, salt: number) {
  let h = Math.imul(id ^ (k * 0x9e3779b1), 0x85ebca6b) ^ Math.imul(salt + 1, 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}

const loading = new Set<string>();
/** 화면에 들어온 그림만 읽는다. 읽은 시트는 맵을 떠나도 남는다. */
export function ranchArt(scene: Phaser.Scene, key: string, sheet = false) {
  const { textures } = scene;
  if (textures.exists(key)) return true;
  if (!loading.has(key)) {
    loading.add(key);
    const source = new Image();
    source.onload = () => {
      loading.delete(key);
      if (textures.exists(key)) return;
      if (sheet) textures.addSpriteSheet(key, source, { frameWidth: 48, frameHeight: 40 });
      else textures.addImage(key, source);
    };
    source.onerror = () => loading.delete(key);
    source.src = import.meta.env.BASE_URL + key;
  }
  return false;
}

const GLYPHS: Record<string, string[]> = {
  '+': ['.....', '..#..', '..#..', '#####', '..#..', '..#..', '.....'],
  1: ['..#', '.##', '..#', '..#', '..#', '..#', '..#'],
  '%': ['##..#', '##..#', '...#.', '..#..', '.#...', '#..##', '#..##'],
};
/** 정성이 오를 때 떠오르는 +1%: 노란 도트 글자와 짙은 테두리 */
function paintPlus() {
  const canvas = document.createElement('canvas');
  canvas.width = 19;
  canvas.height = 9;
  const g = canvas.getContext('2d')!;
  const draw = (dx: number, dy: number, color: string) => {
    g.fillStyle = color;
    let x = 1;
    for (const c of PLUS) {
      const rows = GLYPHS[c];
      rows.forEach((row, y) => [...row].forEach((on, i) => { if (on === '#') g.fillRect(x + i + dx, 1 + y + dy, 1, 1); }));
      x += rows[0].length + 1;
    }
  };
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, 1], [-1, 1], [1, -1]]) draw(dx, dy, '#3a2212');
  draw(0, 0, '#ffd84d');
  return canvas;
}

export class RanchHerd {
  private readonly pens = SECTORS.map((sector): Pen => ({ sector, walkers: [], shown: false }));
  private readonly walkers = new Map<number, Walker>();
  private readonly fresh = new Set<number>();
  private last = 0;
  private night = false;
  private nightAt = 0;
  private turn = -1;
  private now = 0;
  /** 이번에 그린 동물 수(성능 확인용) */
  drawn = 0;

  constructor(private readonly scene: Phaser.Scene) {
    if (!scene.textures.exists('ranch-plus')) scene.textures.addCanvas('ranch-plus', paintPlus());
    ranchArt(scene, 'sprites/ranch/props/heart.webp');
  }

  get all(): IterableIterator<Walker> { return this.walkers.values(); }

  get(id: number) { return this.walkers.get(id); }

  isFresh(id: number) { return this.fresh.has(id); }

  seen(id: number) {
    if (!this.fresh.delete(id)) return;
    const w = this.walkers.get(id);
    if (w) w.by = undefined;
  }

  /** 새 상태를 받는다. 사료나 물을 준 구역에서는 동물들이 그리로 모인다. born은 갓 태어난 새끼들 */
  sync(sectors: Hall['sectors'], now: number, first: boolean) {
    const born: Animal[] = [];
    const left = new Set(this.walkers.keys());
    for (const pen of this.pens) {
      const s = sectors.find((o) => o.no === pen.sector.no);
      const animals = s?.animals ?? [];
      const kept = pen.walkers.filter((w) => animals.some((a) => a.id === w.animal.id));
      const taken = new Set(kept.map((w) => w.slot));
      let fed = false;
      let wet = false;
      for (const animal of animals) {
        left.delete(animal.id);
        let w = kept.find((o) => o.animal.id === animal.id);
        if (w) {
          fed ||= Date.parse(animal.feedAt) > Date.parse(w.animal.feedAt) && Date.parse(animal.feedAt) > now;
          wet ||= Date.parse(animal.waterAt) > Date.parse(w.animal.waterAt) && Date.parse(animal.waterAt) > now;
          w.animal = animal;
        } else {
          let slot = 0;
          while (taken.has(slot)) slot++;
          taken.add(slot);
          const old = this.walkers.get(animal.id);
          if (old) this.wipe(old);
          w = { animal, sector: pen.sector, slot, pos: homeAt(pen.sector, slot), face: animal.id % 4, walked: 0, joy: 0 };
          this.walkers.set(animal.id, w);
          kept.push(w);
        }
        if (animal.fresh && !this.fresh.has(animal.id)) {
          this.fresh.add(animal.id);
          w.by = kept.find((o) => o !== w && o.animal.species === animal.species && !o.animal.young);
          if (w.by) w.pos = { x: w.by.pos.x + 0.8, y: w.by.pos.y + 0.3 };
          born.push(animal);
        }
      }
      pen.walkers = kept;
      if (!first && (fed || wet)) pen.crowd = { at: fed ? 'trough' : 'water', until: now + CROWD_MS };
    }
    for (const id of left) {
      const w = this.walkers.get(id)!;
      this.wipe(w);
      this.walkers.delete(id);
    }
    return born;
  }

  private goal(w: Walker, pen: Pen, now: number): { at: Cell; doing: RanchAction; face: number; fast?: boolean } {
    const { sector, slot, animal } = w;
    if (pen.crowd) return { at: crowdAt(sector, pen.crowd.at, slot), doing: 'eat', face: sector.deep === 1 ? 2 : 0, fast: true };
    const home = homeAt(sector, slot);
    if (w.by) return { at: { x: w.by.pos.x + 0.8, y: w.by.pos.y + 0.3 }, doing: 'idle', face: w.by.face };
    if (this.night) return { at: home, doing: 'sleep', face: animal.id % 4 };
    const beat = 9000 + (animal.id % 5) * 1500;
    const k = Math.floor((now + animal.id * 7919) / beat);
    const what = dice(animal.id, k, 2);
    const lazy = animal.species === 'hen' || animal.species === 'sheep' || animal.species === 'cow' || animal.species === 'pig';
    return {
      at: { x: home.x + (dice(animal.id, k, 0) - 0.5) * 1.1, y: home.y + (dice(animal.id, k, 1) - 0.5) * 0.7 },
      doing: what < 0.38 ? 'eat' : lazy && what > 0.74 ? 'special' : 'idle',
      face: Math.floor(dice(animal.id, k, 3) * 4),
    };
  }

  /** me에 가까운 구역부터 그린다. 화면 밖 구역은 셈도 하지 않고, 다시 들어오면 가 있을 자리에서 이어진다. */
  update(time: number, now: number, me: Cell) {
    const turn = viewTurn();
    if (time - this.last < TICK_MS && turn === this.turn) return false;
    const elapsed = Math.min(150, time - this.last);
    this.last = time;
    this.now = now;
    this.turn = turn;
    if (now >= this.nightAt) {
      const hour = kstHour(now);
      this.night = hour >= 22 || hour < 5;
      this.nightAt = now + 5000;
    }
    const view = this.scene.cameras.main.worldView;
    const inside: { pen: Pen; far: number }[] = [];
    for (const pen of this.pens) {
      if (pen.crowd && now > pen.crowd.until) pen.crowd = undefined;
      const { x0, y0, x1, y1 } = pen.sector;
      const c = tileCenter((x0 + x1) / 2, (y0 + y1) / 2);
      const on = pen.walkers.length > 0 && c.x + 124 > view.x && c.x - 124 < view.right && c.y + 66 > view.y && c.y - 86 < view.bottom;
      if (!on) {
        if (pen.shown) for (const w of pen.walkers) this.show(w, false);
        pen.shown = false;
        continue;
      }
      inside.push({ pen, far: pen.walkers[0].animal.mine ? -1 : Math.hypot((x0 + x1) / 2 - me.x, (y0 + y1) / 2 - me.y) });
    }
    if (inside.length > 1) inside.sort((a, b) => a.far - b.far);
    let n = 0;
    for (const { pen } of inside) {
      const fresh = !pen.shown;
      pen.shown = true;
      for (const w of pen.walkers) {
        if (n >= MOST) { this.show(w, false); continue; }
        n++;
        this.step(w, pen, now, elapsed, fresh);
      }
    }
    this.drawn = n;
    return true;
  }

  private step(w: Walker, pen: Pen, now: number, elapsed: number, jump: boolean) {
    const { animal: a, pos } = w;
    const goal = this.goal(w, pen, now);
    const dx = goal.at.x - pos.x;
    const dy = goal.at.y - pos.y;
    const far = Math.hypot(dx, dy);
    let action: RanchAction;
    let clock = now + a.id * 1777;
    if (far > 0.04 && !jump && w.joy < now) {
      const pace = PACE[a.species] / (a.young ? 1.3 : 1) / (goal.fast ? 1.9 : 1);
      const go = Math.min(far, elapsed / pace);
      pos.x += (dx / far) * go;
      pos.y += (dy / far) * go;
      w.walked += go;
      // 거의 비스듬히 갈 때는 보던 쪽을 지켜 좌우로 떨지 않는다.
      if (Math.abs(Math.abs(dx) - Math.abs(dy)) > 0.05) w.face = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : dy > 0 ? 0 : 2;
      action = 'walk';
      clock = w.walked * PACE[a.species];
    } else {
      if (jump) { pos.x = goal.at.x; pos.y = goal.at.y; }
      if (w.joy >= now) action = 'happy';
      else {
        action = goal.doing;
        w.face = goal.face;
      }
    }
    const key = animalSheet(a.species, a.color, a.young);
    if (!ranchArt(this.scene, key, true)) return;
    const c = tileCenter(pos.x, pos.y);
    const x = Math.round(c.x);
    const y = Math.round(c.y);
    const facing = (w.face + 4 - viewTurn()) % 4;
    const depth = Math.round((depthOf(pos.x, pos.y) + 2) * 2) / 2;
    if (!w.image) {
      const { shadowW, shadowH } = animalSize(a.species, a.young);
      w.shadow = this.scene.add.ellipse(x, y, shadowW, shadowH, 0x392719, 0.28);
      w.image = this.scene.add.image(x, y, key).setOrigin(0.5, 0.85);
    } else if (w.image.texture.key !== key) {
      const { shadowW, shadowH } = animalSize(a.species, a.young);
      w.image.setTexture(key);
      w.shadow!.setSize(shadowW, shadowH);
    }
    this.show(w, true);
    const { image } = w;
    const shadow = w.shadow!;
    if (image.x !== x || image.y !== y) {
      image.setPosition(x, y);
      shadow.setPosition(x, y);
    }
    image.flipX = facing === 1 || facing === 2;
    if (image.depth !== depth) {
      image.setDepth(depth);
      shadow.setDepth(depth - 1);
    }
    const frame = animalFrame(a.species, action, facing, clock);
    if (Number(image.frame.name) !== frame) image.setFrame(frame);
  }

  private show(w: Walker, on: boolean) {
    if (!w.image || w.image.visible === on) return;
    w.image.setVisible(on);
    w.shadow!.setVisible(on);
  }

  /** 월드 좌표에 그려진 동물. 손가락으로도 눌리게 몸보다 조금 넓게 본다 */
  at(wx: number, wy: number): Walker | undefined {
    let best: Walker | undefined;
    let near = Infinity;
    for (const w of this.walkers.values()) {
      if (!w.image?.visible) continue;
      const { height, shadowW } = animalSize(w.animal.species, w.animal.young);
      const dx = Math.abs(w.image.x - wx);
      const dy = Math.abs(w.image.y - height / 2 - wy);
      if (dx > Math.max(11, shadowW / 2 + 3) || dy > height / 2 + 7) continue;
      if (dx + dy < near) { near = dx + dy; best = w; }
    }
    return best;
  }

  height(w: Walker) { return animalSize(w.animal.species, w.animal.young).height; }

  /** 정성이 오른 동물 위로 +1%가 떠오른다. heart면 하트도 함께 */
  rise(id: number, delay: number, heart: boolean) {
    const w = this.walkers.get(id);
    if (!w?.image?.visible) return;
    if (heart) w.joy = this.now + 1050 + delay;
    const { x } = w.image;
    const y = w.image.y - this.height(w) - 6;
    const pop = (key: string, dx: number) => {
      if (!this.scene.textures.exists(key)) return;
      const image = this.scene.add.image(x + dx, y, key).setDepth(95000).setVisible(false);
      this.scene.tweens.add({ targets: image, y: y - 17, delay, duration: 620, ease: 'Quad.easeOut', onStart: () => image.setVisible(true) });
      this.scene.tweens.add({ targets: image, alpha: 0, delay: delay + 780, duration: 300, onComplete: () => image.destroy() });
    };
    pop('ranch-plus', heart ? 7 : 0);
    if (heart) pop('sprites/ranch/props/heart.webp', -8);
  }

  /** 거둔 것이 동물에게서 가방(내 몸)으로 날아온다. */
  fly(drops: readonly { animal: number; item: string; count: number }[], to: () => { x: number; y: number }) {
    let n = 0;
    for (const { animal, item, count } of drops) {
      const w = this.walkers.get(animal);
      const key = `sprites/ranch/goods/${item}.webp`;
      if (!w?.image?.visible || !ranchArt(this.scene, key)) continue;
      const { x, y } = w.image;
      for (let i = 0; i < Math.min(count, 3); i++) {
        const image = this.scene.add.image(x + (i - 1) * 6, y - 8, key).setDepth(95000).setScale(0.5).setVisible(false);
        const sx = image.x;
        const sy = image.y;
        const run = { t: 0 };
        this.scene.tweens.add({
          targets: run, t: 1, delay: n * 70 + i * 60, duration: 520, ease: 'Quad.easeIn',
          onUpdate: () => {
            const end = to();
            image.setVisible(true).setPosition(sx + (end.x - sx) * run.t, sy + (end.y - sy) * run.t - Math.sin(run.t * Math.PI) * 26);
          },
          onComplete: () => image.destroy(),
        });
      }
      n++;
    }
  }

  private wipe(w: Walker) {
    w.image?.destroy();
    w.shadow?.destroy();
    w.image = w.shadow = undefined;
    for (const o of this.walkers.values()) if (o.by === w) o.by = undefined;
  }

  destroy() {
    for (const w of this.walkers.values()) this.wipe(w);
    this.walkers.clear();
    for (const pen of this.pens) pen.walkers = [];
  }
}
export type { Walker };
