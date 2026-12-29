import type Phaser from 'phaser';
import type { SpriteName } from '../../art/sprites';
import { depthOf, gridToWorld, keepDepth } from '../../iso';
import { sound } from '../../sound/engine';
import { propArt } from '../interiorTurn';
import type { RunSpots } from '../runMaps';
import type { Tile } from '../world';
import { Layer, paint } from './layer';
import { above, lordOn, peek } from './peek';
import type { LandTricks, Trick, TrickDesk } from './trick';
import { CHEST_BIG } from './treasure';

/**
 * 얼어붙은 굴의 기믹 넷(2026-12-28): 미끄러지는 얼음판, 시위를 걸어 쏘는 큰 쇠뇌, 화로 곁으로 미는 알, 입김에 서리가 걷히는 얼음 덩이.
 * 그림은 들어설 때 한 번 그려 두고 자리와 진하기만 바꾼다. 움직임을 줄인 기기에서는 가루와 조각이 적다.
 * 일이 끝난 자리에는 납작한 것만 남아 그 위로 걸을 수 있다.
 */
type Image = Phaser.GameObjects.Image;
type Scene = Phaser.Scene;
type Pt = { x: number; y: number };
type Cell = readonly [x: number, y: number];
type Spots<K extends keyof RunSpots> = NonNullable<RunSpots[K]>;

const calm = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const nap = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const clamp = (v: number) => Math.min(1, Math.max(0, v));
const middle = ([x, y]: Cell): Pt => ({ x: x + 0.5, y: y + 0.5 });
const far = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);
const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]] as const;

/** 바닥에 붙는 그림(그늘 위, 사람과 물건 아래) */
const DEPTH_FLOOR = 0.7;

/** 한 점이 바뀔 때만 옮긴다 */
function move(image: Image, x: number, y: number) {
  const [a, b] = [Math.round(x), Math.round(y)];
  if (image.x !== a || image.y !== b) image.setPosition(a, b);
}
/** 화면에서 그 칸 방향이 오른쪽인지, 위쪽인지 */
function heading(dx: number, dy: number) {
  const [a, b] = [gridToWorld(0, 0), gridToWorld(dx, dy)];
  return { right: b.x > a.x, up: b.y < a.y };
}
/** from에서 걸어서 이어지는 칸들의 길. 갈 수 없는 칸은 null */
function roads({ host }: TrickDesk, from: Tile, open: (t: Tile) => boolean) {
  const world = host.world();
  const id = (t: Tile) => t.x * 1000 + t.y;
  const was = new Map<number, Tile | null>([[id(from), null]]);
  const list = [from];
  for (const t of list) {
    for (const [dx, dy] of SIDES) {
      const to = { x: t.x + dx, y: t.y + dy };
      if (was.has(id(to)) || !open(to) || !world.canStep(t, dx, dy)) continue;
      was.set(id(to), t);
      list.push(to);
    }
  }
  return {
    list,
    to: (goal: Tile) => {
      const path: Tile[] = [];
      for (let t: Tile | null | undefined = goal; t; t = was.get(id(t))) path.unshift(t);
      return path.slice(1);
    },
  };
}

// ── 얼음 조각과 가루 ──
const CHIPS = 'dragon-chips';
const CHIP = { w: 14, h: 14, n: 5 };
/** 모난 얼음 조각 다섯 */
const chipArt = (scene: Scene) => {
  const key = paint(scene, CHIPS, CHIP.w * CHIP.n, CHIP.h, (g) => {
    const shapes = [[[2, 11], [5, 2], [10, 6], [9, 12]], [[3, 9], [8, 3], [11, 9], [6, 12]], [[4, 10], [6, 5], [9, 8], [8, 11]], [[5, 10], [7, 6], [9, 10]], [[5, 9], [7, 7], [8, 9]]];
    shapes.forEach((points, i) => {
      const inside = (x: number, y: number) => {
        let on = false;
        for (let a = 0, b = points.length - 1; a < points.length; b = a++) {
          const [[ax, ay], [bx, by]] = [points[a], points[b]];
          if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) on = !on;
        }
        return on;
      };
      const [cx] = points.reduce(([x, y], [a, b]) => [x + a / points.length, y + b / points.length], [0, 0]);
      for (let y = 0; y < CHIP.h; y++) {
        for (let x = 0; x < CHIP.w; x++) {
          if (!inside(x + 0.5, y + 0.5)) continue;
          const edge = !inside(x + 1.5, y + 0.5) || !inside(x - 0.5, y + 0.5) || !inside(x + 0.5, y + 1.5) || !inside(x + 0.5, y - 0.5);
          g.fillStyle = edge ? '#23435c' : x < cx ? '#d3ebf5' : '#7fb4d0';
          g.fillRect(i * CHIP.w + x, y, 1, 1);
        }
      }
    });
  });
  const sheet = scene.textures.get(key);
  if (!sheet.has('0')) for (let i = 0; i < CHIP.n; i++) sheet.add(`${i}`, 0, i * CHIP.w, 0, CHIP.w, CHIP.h);
  return key;
};
/** 얼음 가루 한 덩이 */
const powderArt = (scene: Scene) =>
  paint(scene, 'dragon-powder', 13, 9, (g) => {
    for (const [x, y, w, h, color] of [[2, 2, 9, 5, 'rgba(178,214,232,.45)'], [1, 3, 11, 3, 'rgba(178,214,232,.45)'], [4, 2, 5, 4, 'rgba(232,246,252,.85)'], [3, 3, 7, 2, 'rgba(232,246,252,.85)'], [0, 7, 1, 1, '#eaf6fc'], [11, 1, 1, 1, '#eaf6fc'], [6, 0, 1, 1, '#eaf6fc']] as const) {
      g.fillStyle = color;
      g.fillRect(x, y, w, h);
    }
  });

/** 얼음 조각 n개가 (x, y)의 높이 up에서 튀어 바닥에 떨어져 사라진다. way를 주면 그쪽으로 더 튄다 */
function burst(layer: Layer, x: number, y: number, up: number, n: number, wide: number, way: Pt = { x: 0, y: 0 }) {
  const { scene } = layer.host;
  const key = chipArt(scene);
  const at = layer.ground(x, y);
  const count = calm() ? Math.ceil(n / 3) : n;
  for (let i = 0; i < count; i++) {
    const turn = (i / count + Math.random() * 0.12) * Math.PI * 2;
    const reach = wide * (0.45 + Math.random() * 0.75);
    const to = layer.ground(x + Math.cos(turn) * reach + way.x * reach, y + Math.sin(turn) * reach + way.y * reach);
    const image = scene.add.image(at.x, at.y - up, key, `${i % CHIP.n}`).setDepth(depthOf(Math.floor(x), Math.floor(y)) + 11).setScale(up > 20 && i % 4 === 0 ? 1.5 : 1);
    layer.keep(image);
    const ms = 340 + Math.random() * 220;
    const high = 16 + Math.random() * 26;
    const v = { t: 0 };
    const spin = (Math.random() - 0.5) * 9;
    scene.tweens.add({
      targets: v,
      t: 1,
      duration: ms,
      onUpdate: () => image.active && image.setPosition(at.x + (to.x - at.x) * v.t, at.y - up * (1 - v.t) + (to.y - at.y) * v.t - high * 4 * v.t * (1 - v.t)).setRotation(spin * v.t),
      onComplete: () => {
        if (image.active) scene.tweens.add({ targets: image, alpha: 0, delay: 120, duration: 260, onComplete: () => layer.drop(image) });
      },
    });
  }
}
/** 김이나 입김 몇 모금이 from에서 to로 번진다(칸, 소수) */
function puffs(layer: Layer, from: Pt, to: Pt, [up, down]: readonly [number, number], n: number, ms: number, tint: number, depth: number) {
  const { scene } = layer.host;
  const [a, b] = [layer.ground(from.x, from.y), layer.ground(to.x, to.y)];
  for (let i = 0; i < n; i++) {
    const image = scene.add.image(a.x, a.y - up, 'smoke').setAlpha(0).setScale(0.45).setTint(tint).setDepth(depth);
    layer.keep(image);
    const side = ((i % 3) - 1) * 5;
    const delay = (i / n) * ms;
    scene.tweens.add({ targets: image, x: b.x + side, y: b.y - down - Math.abs(side) * 0.5, scale: 1.5, delay, duration: 460, ease: 'Quad.easeOut' });
    scene.tweens.chain({ targets: image, tweens: [{ alpha: 0.7, delay, duration: 90 }, { alpha: 0, duration: 400, ease: 'Quad.easeIn' }], onComplete: () => layer.drop(image) });
  }
}

// ── 얼음판 ──
/** 미끄러지는 때: 처음에 더하는 때와 한 칸마다의 때(ms) */
const SLIP_MS = [240, 125] as const;
/** 얼음판에 이만큼 들어서면 미끄러지기 시작한다(걸음의 진행) */
const SLIP_AT = 0.5;
/** 미끄러지는 동안 무리에 더 멀리서 닿는 만큼(칸), 다 미끄러지고 비틀거리는 동안도 치는 것으로 보는 때(ms) */
const SLIP_REACH = 0.7;
const SLIP_LATE_MS = 1600;
/** 무리가 날아가는 칸, 때, 높이, 누워 있는 때. 부딪친 뒤 싸움이 열리기까지 */
const SLAM = { far: 2, ms: 400, high: 24, lie: 1500, wait: 620 };
const LOOP_MS = 620;
const POWDER_N = 26;
const POWDER_EVERY_MS = 30;

function slideOn(desk: TrickDesk, slide: Spots<'slide'>): Trick {
  const { host } = desk;
  const { scene } = host;
  const layer = new Layer(host);
  const look = peek(desk);
  const [x0, y0, x1, y1] = slide.sheet;
  const icy = (t: Tile) => t.x >= x0 && t.x <= x1 && t.y >= y0 && t.y <= y1;
  const center = { x: (x0 + x1 + 1) / 2, y: (y0 + y1 + 1) / 2 };
  const pool = Array.from({ length: POWDER_N }, () => layer.put(powderArt(scene), () => center, () => undefined).setVisible(false));
  chipArt(scene);
  let nth = 0;
  let stood = host.tile();
  let due: Pt | null = null;
  let way: Pt | null = null;
  let endAt = -Infinity;
  let sprayed = 0;
  /** 눌러 가던 곳. 미끄러진 뒤에 이어 간다 */
  let goal: Tile | null = null;
  let resume = false;

  const powder = (n: number, wide: number) => {
    const me = host.at();
    const back = way ?? { x: 0, y: 0 };
    for (let i = 0; i < n; i++) {
      const image = pool[nth++ % POWDER_N];
      const from = layer.ground(me.x + 0.5 - back.x * 0.2 + (Math.random() - 0.5) * 0.3, me.y + 0.5 - back.y * 0.2 + (Math.random() - 0.5) * 0.3);
      const to = layer.ground(me.x + 0.5 - back.x * wide + (Math.random() - 0.5) * wide, me.y + 0.5 - back.y * wide + (Math.random() - 0.5) * wide);
      scene.tweens.killTweensOf(image);
      image.setPosition(from.x, from.y - 1).setAlpha(0.95).setScale(0.6 + Math.random() * 0.4).setVisible(true);
      keepDepth(image, depthOf(Math.round(me.x), Math.round(me.y)) + 0.6);
      scene.tweens.add({ targets: image, x: to.x, y: to.y - 4 - Math.random() * 9, scale: 1.25, alpha: 0, duration: 300 + Math.random() * 180, ease: 'Quad.easeOut', onComplete: () => image.setVisible(false) });
    }
  };
  /** 얼음판을 밟지 않고 to 곁으로 걸어오는 길 */
  const round = (to: Tile) => (from: Tile) => {
    const road = roads(desk, from, (t) => !icy(t));
    const best = road.list.filter((t) => !icy(t)).sort((a, b) => Math.max(1, far(a, to)) - Math.max(1, far(b, to)))[0];
    return best ? road.to(best) : [];
  };
  const go = (dir: Pt) => {
    const world = host.world();
    const me = host.tile();
    let end = me;
    while (world.canStep(end, dir.x, dir.y)) {
      end = { x: end.x + dir.x, y: end.y + dir.y };
      if (!icy(end)) break;
    }
    if (end === me) return;
    way = dir;
    resume = !!goal && !icy(goal) && far(end, goal) < far(me, goal) && far(end, goal) > 0;
    host.slip(end, SLIP_MS[0] + SLIP_MS[1] * far(host.at(), end), round(end));
    sound.play('run_slide');
  };
  return {
    update: (now) => {
      look?.update();
      const me = host.tile();
      const body = host.body();
      if (way) {
        if (body.gliding) {
          if (now - sprayed >= POWDER_EVERY_MS * (calm() ? 4 : 1) && body.progress < 0.8) {
            sprayed = now;
            powder(1, 0.9);
          }
          return;
        }
        powder(calm() ? 1 : 4, 0.5);
        way = null;
        endAt = now;
        stood = me;
        if (resume && goal && !desk.held()) host.walkTo(goal);
        return;
      }
      if (me.x !== stood.x || me.y !== stood.y) {
        due = icy(me) ? { x: Math.sign(me.x - stood.x), y: Math.sign(me.y - stood.y) } : null;
        stood = me;
      }
      if (!due || !body.ready || body.gliding || body.progress < SLIP_AT || desk.held()) return;
      const dir = due;
      due = null;
      go(dir);
    },
    via: (to) => {
      goal = to;
      return null;
    },
    get reach() {
      return way ? SLIP_REACH : 0;
    },
    meet: () => (desk.name === 'slide' && (way || scene.time.now - endAt < SLIP_LATE_MS) ? 'slide' : null),
    knock: async () => {
      const [mobs, foe] = [desk.mobs(), desk.spot()];
      const mob = mobs?.list[0];
      if (!mobs || !foe || !mob) return;
      const world = host.world();
      const me = host.at();
      const dir = way ?? { x: Math.sign(mob.tile.x - me.x), y: Math.sign(mob.tile.y - me.y) };
      const near = { x: Math.round(me.x), y: Math.round(me.y) };
      // 무리는 내가 가던 쪽으로 날아간다. 막혔으면 가장 가까운 옆으로.
      const reach = roads(desk, mob.tile, () => true).list.filter((t) => far(t, mob.tile) <= SLAM.far + 0.5 && far(t, me) > 1.4 && world.isWalkable(t.x, t.y));
      const aim = { x: mob.tile.x + dir.x * SLAM.far, y: mob.tile.y + dir.y * SLAM.far };
      const to = reach.sort((a, b) => far(a, aim) - far(b, aim))[0] ?? mob.tile;
      const hit = { x: (me.x + mob.tile.x) / 2 + 0.5, y: (me.y + mob.tile.y) / 2 + 0.5 };
      sound.play('run_slam');
      host.shake(180, 0.005);
      burst(layer, hit.x, hit.y, 16, 14, 1.3, { x: dir.x * 0.5, y: dir.y * 0.5 });
      powder(8, 1.1);
      if (world.isWalkable(near.x, near.y)) host.slip(near, 170, round(near));
      way = null;
      resume = false;
      void mobs.toss(foe, to, SLAM.ms, SLAM.high, SLAM.lie);
      await nap(SLAM.ms);
      if (layer.dead) return;
      desk.fx.dust(to.x + 0.5, to.y + 0.5, 4, 1);
      await nap(SLAM.wait - SLAM.ms);
    },
    focus: () => center,
    ...(look && { gaze: look.gaze }),
    destroy: () => layer.destroy(),
  };
}

// ── 큰 쇠뇌 ──
/** 시위를 건 뒤: 활이 다 휘고, 쏘고, 강적이 맞는다(run_ballista의 때) */
const DRAW_MS = 700;
const SHOOT_MS = 1300;
const HIT_MS = 1650;
/** 강적이 밀려 얼음 턱에 부딪치기까지(ms)와 뜨는 높이(px) */
const PUSH_MS = 300;
const PUSH_H = 12;
/** 화살이 나는 높이(px) */
const BOLT_UP = 25;
const BOLT = { w: 58, h: 38 };
const STREAK = { w: 132, h: 80 };

/** 굵은 쇠촉 화살. 왼쪽 아래(up이면 왼쪽 위)로 난다 */
const boltArt = (scene: Scene, up: boolean) =>
  paint(scene, `dragon-bolt-${up ? 'up' : 'down'}`, BOLT.w, BOLT.h, (g) => {
    const dot = (x: number, y: number, color: string, h = 1) => {
      g.fillStyle = color;
      const row = 4 + (x >> 1);
      g.fillRect(x, up ? row + y : BOLT.h - 5 - row + y, 1, h);
    };
    for (let x = 1; x < BOLT.w - 1; x++) {
      if (x < 17) {
        // 쇠촉: 끝에서 넓어졌다가 자루로 좁아진다
        const half = x < 12 ? Math.ceil(x * 0.42) : 5 - (x - 12);
        dot(x, -half - 1, '#10141c', half * 2 + 3);
        dot(x, -half, '#cfdbe4', half);
        dot(x, 0, '#8496a6', half + 1);
        continue;
      }
      const fin = x > BOLT.w - 14;
      dot(x, fin ? -5 : -3, '#10141c', fin ? 11 : 7);
      if (fin) {
        dot(x, -4, x % 4 ? '#a9483c' : '#7a2f29', 3);
        dot(x, 2, x % 4 ? '#7a2f29' : '#5b231f', 3);
      }
      dot(x, -2, '#d6a567');
      dot(x, -1, '#a87745', 2);
      dot(x, 1, '#6b4728', 2);
    }
  });
/** 화살 뒤로 남는 빛줄기. 앞 끝이 밝다 */
const streakArt = (scene: Scene, up: boolean) =>
  paint(scene, `dragon-streak-${up ? 'up' : 'down'}`, STREAK.w, STREAK.h, (g) => {
    for (let x = 0; x < STREAK.w; x++) {
      const k = 1 - x / STREAK.w;
      const half = 1 + Math.round(6 * k);
      const row = 7 + (x >> 1);
      for (let d = -half; d <= half; d++) {
        g.fillStyle = `rgba(206,232,248,${(0.95 * k ** 1.2 * (1 - Math.abs(d) / (half + 1))).toFixed(3)})`;
        g.fillRect(x, (up ? row : STREAK.h - 1 - row) + d, 1, 1);
      }
    }
  });
/** 화살이 지나며 벌어지는 바람의 고리 */
const gustArt = (scene: Scene) =>
  paint(scene, 'dragon-gust', 26, 52, (g) => {
    for (const [r, w, color] of [[11, 3, 'rgba(170,206,228,.4)'], [11, 1, 'rgba(236,248,255,.9)']] as const) {
      g.strokeStyle = color;
      g.lineWidth = w;
      g.beginPath();
      g.ellipse(13, 26, r, r * 2, 0, 0, Math.PI * 2);
      g.stroke();
    }
  });

/** 좁은 화면에서 밀려난 강적을 보는 때(ms) */
const FELL_LOOK_MS = 2600;

function ballistaOn(desk: TrickDesk, bow: Spots<'ballista'>): Trick {
  const { host, fx } = desk;
  const { scene } = host;
  const layer = new Layer(host);
  const lord = lordOn(desk);
  const prop = () => host.prop(...bow.at);
  const [first, last] = [bow.line[0], middle(bow.hit)];
  const way = { x: Math.sign(bow.hit[0] - first[0]), y: Math.sign(bow.hit[1] - first[1]) };
  const from = { x: first[0] + 0.5 - way.x * 0.5, y: first[1] + 0.5 - way.y * 0.5 };
  const at = { ...from };
  /** 쇠뇌에 가려지지 않는 깊이. 화면을 돌리면 앞이 되는 칸이 바뀐다 */
  const front = () => Math.max(...[0, 2].flatMap((x) => [0, 1].map((y) => depthOf(bow.at[0] + x, bow.at[1] + y)))) + 9;
  // 그림을 미리 올려 두어 처음 쏠 때 멈추지 않는다.
  for (const up of [false, true]) {
    boltArt(scene, up);
    streakArt(scene, up);
  }
  gustArt(scene);
  chipArt(scene);
  const streak = layer.put(streakArt(scene, false), () => at, (image) => {
    const { right, up } = heading(way.x, way.y);
    image.setTexture(streakArt(scene, up)).setFlipX(right).setOrigin(right ? 1 : 0, up ? 7 / STREAK.h : 1 - 7 / STREAK.h).setBlendMode('ADD');
  }).setVisible(false);
  const bolt = layer.put(boltArt(scene, false), () => at, (image) => {
    const { right, up } = heading(way.x, way.y);
    image.setTexture(boltArt(scene, up)).setFlipX(right).setOrigin(right ? 1 : 0, up ? 5 / BOLT.h : 1 - 5 / BOLT.h);
  }).setVisible(false);
  const fly = () => {
    const to = layer.ground(at.x, at.y);
    move(bolt, to.x, to.y - BOLT_UP);
    move(streak, to.x, to.y - BOLT_UP);
    keepDepth(bolt, Math.max(front(), depthOf(Math.floor(at.x), Math.floor(at.y)) + 8));
    keepDepth(streak, bolt.depth - 0.1);
    // 빛줄기는 날아간 만큼만 길어진다. 쇠뇌 뒤로 삐져나오지 않는다.
    const start = layer.ground(from.x, from.y);
    streak.setScale(Math.min(1, Math.hypot(to.x - start.x, to.y - start.y) / STREAK.w + 0.08));
  };
  const gust = (p: Pt, big: number) => {
    const to = layer.ground(p.x, p.y);
    const image = scene.add.image(Math.round(to.x), Math.round(to.y) - BOLT_UP, gustArt(scene)).setScale(0.35 * big).setAlpha(0.8).setDepth(front() + 0.2);
    layer.keep(image);
    scene.tweens.add({ targets: image, scale: 0.95 * big, alpha: 0, duration: 340, ease: 'Quad.easeOut', onComplete: () => layer.drop(image) });
  };

  let used = false;
  let struck = false;
  let fell: Pt | null = null;
  let fellAt = -Infinity;
  const wall = bow.wall;
  const smash = (quiet: boolean) => {
    host.prop(...wall.at)?.art(null);
    host.world().openDecor(Array.from({ length: wall.w }, (_, i) => ({ x: wall.at[0] + i, y: wall.at[1] })), []);
    // 깨진 조각은 납작하게 바닥에 깔린다.
    layer.put(host.texture(wall.low), () => ({ x: wall.at[0] + wall.w / 2, y: wall.at[1] + 0.5 }), (image) => {
      const art = propArt(wall.low, wall.w, 1);
      const to = layer.ground(wall.at[0] + wall.w / 2, wall.at[1] + 0.5);
      image.setTexture(host.texture(art.name)).setFlipX(art.flip).setOrigin(0.5, 1).setPosition(Math.round(to.x), Math.round(to.y) + (wall.w + 1) * 4).setDepth(DEPTH_FLOOR);
    });
    if (quiet) return;
    burst(layer, wall.at[0] + wall.w / 2, wall.at[1] + 0.5, 14, 22, 2.1, { x: way.x * 0.4, y: way.y * 0.4 });
  };
  const shoot = async () => {
    const [mobs, foe] = [desk.mobs(), desk.spot()];
    const one = prop();
    if (used || !mobs || !foe || !one) return;
    used = true;
    desk.hold(true);
    host.halt();
    const me = host.tile();
    host.face(Math.sign(bow.at[0] + 1 - me.x), Math.sign(bow.at[1] + 0.5 - me.y));
    const t0 = performance.now();
    const until = (ms: number) => nap(Math.max(0, ms - (performance.now() - t0)));
    sound.play('run_ballista');
    void fx.shake(one, 6, DRAW_MS, 1);
    await until(DRAW_MS);
    if (!desk.alive()) return;
    one.art(bow.drawn);
    void fx.shake(one, 2, 180, 1);
    await until(SHOOT_MS);
    if (!desk.alive()) return;
    // 시위가 풀리며 화살이 굴을 가로지른다.
    one.art(bow.spent);
    void fx.shake(one, 3, 260, 2);
    burst(layer, from.x, from.y, 26, 7, 0.9);
    layer.redo(bolt);
    layer.redo(streak);
    fly();
    bolt.setVisible(true);
    streak.setVisible(true).setAlpha(0.9);
    gust(from, 1.25);
    let passed = 1;
    const reach = far(from, last);
    await layer.tween({
      targets: at,
      x: last.x - way.x * 0.35,
      y: last.y - way.y * 0.35,
      duration: Math.max(120, HIT_MS - (performance.now() - t0)),
      onUpdate: () => {
        if (!bolt.active) return;
        fly();
        if (far(from, at) < passed * (reach / 3.4)) return;
        passed++;
        gust(at, 0.9);
        fx.dust(at.x, at.y, 2, 0.6);
      },
    });
    if (!desk.alive()) return;
    bolt.setVisible(false);
    scene.tweens.add({ targets: streak, alpha: 0, duration: 260, onComplete: () => streak.setVisible(false) });
    if (!lord.gaze) host.shake(110, 0.003);
    burst(layer, last.x, last.y, 30, 10, 1.2, { x: way.x * 0.5, y: way.y * 0.5 });
    const to = { x: bow.push[0], y: bow.push[1] };
    fell = { x: to.x + 0.5, y: to.y + 0.5 };
    fellAt = performance.now();
    await mobs.toss(foe, to, PUSH_MS, PUSH_H);
    if (!desk.alive()) return;
    struck = true;
    host.shake(lord.gaze ? 80 : 230, lord.gaze ? 0.003 : 0.006);
    smash(false);
    fx.dust(to.x + 0.5, to.y + 1, 8, 1.8);
    mobs.stagger(foe);
    const body = mobs.bodyOf(foe);
    if (body) fx.hurt({ x: body.x, y: body.top - 34 }, 1, 0.9);
    await nap(300);
    if (desk.alive()) desk.hold(false);
  };
  if (desk.name === 'ballista') desk.use('run-ballista', '쏘기 · 쇠뇌', [0, 1, 2].flatMap((x) => [0, 1].map((y): Cell => [bow.at[0] + x, bow.at[1] + y])), bow.stand, () => !used && !!desk.mobs()?.list.length, () => void shoot());
  return {
    ...lord,
    focus: () => (fell ? above(fell.x, fell.y, 40) : (lord.focus?.() ?? null)),
    // 좁은 화면에서는 밀려나는 강적을 따라 보았다가 돌아온다.
    ...(lord.gaze && {
      gaze: () => {
        const ms = performance.now() - fellAt;
        const k = clamp(Math.min(ms / 480, (FELL_LOOK_MS - ms) / 900));
        return Math.max(lord.gaze!(), k * k * (3 - 2 * k));
      },
    }),
    meet: () => (struck ? 'ballista' : null),
    destroy: () => layer.destroy(),
  };
}

// ── 알과 새끼 용 ──
const EGG_MS = 640;
/** 미는 동안 내 걸음이 느려지는 만큼 */
const PUSH_SLOW = 2;
/** 금이 간 뒤: 금이 더 가고, 갈라진다(run_hatch의 때) */
const CRACK_MS = 430;
const SPLIT_MS = 850;
/** 새끼 용의 한 걸음, 서로 다른 두 걸음의 사이(ms), 입김에 얼음이 떨어지는 때(run_thaw의 때) */
const WADDLE_MS = 330;
const THAW_MS = 950;
/** 새끼 용이 내 둘레를 도는 넓이(칸), 한 바퀴의 때, 도는 때(ms) */
const ORBIT_R = 1.25;
const ORBIT_MS = 3000;
const ORBIT_FOR_MS = 7500;
const SHELL: SpriteName = 'ruin/dr-egg-crack';
const WHELP: SpriteName = 'ruin/dr-hatchling';
const SHELL_CELL = { w: 32, h: 41 };
const WHELP_CELL = { w: 36, h: 34 };
const EGG_UP = 18;

function framesOf(scene: Scene, key: string, cols: number, rows: number, { w, h }: { w: number; h: number }) {
  const sheet = scene.textures.get(key);
  if (!sheet.has('0')) for (let i = 0; i < cols * rows; i++) sheet.add(`${i}`, 0, (i % cols) * w, Math.floor(i / cols) * h, w, h);
  return key;
}

/** 새끼 용: 칸(소수)을 따라 뒤뚱거리며 걷고, 앉고, 분다. 그림은 왼쪽 앞과 왼쪽 뒤를 본다 */
class Whelp {
  readonly at: Pt;
  private readonly image: Image;
  private readonly shadow: Image;
  private step = 0;
  private dir: Pt = { x: 0, y: 1 };
  private pose: 'walk' | 'blow' | 'sit' = 'sit';
  up = 0;

  constructor(private readonly layer: Layer, at: Pt) {
    this.at = { ...at };
    const { scene } = layer.host;
    this.shadow = layer.put('jump-shadow', () => this.at, () => undefined).setScale(1.1);
    this.image = layer.put(framesOf(scene, layer.host.texture(WHELP), 4, 2, WHELP_CELL), () => this.at, () => this.draw()).setOrigin(0.5, 1);
    this.draw();
  }

  look(dx: number, dy: number, pose: 'walk' | 'blow' | 'sit' = this.pose) {
    if (dx || dy) this.dir = { x: dx, y: dy };
    this.pose = pose;
    this.draw();
  }
  draw() {
    const { image, shadow, layer, at } = this;
    if (!image) return;
    const { right, up } = heading(this.dir.x, this.dir.y);
    const frame = (up ? 4 : 0) + (this.pose === 'walk' ? Math.floor(this.step * 2) & 1 : this.pose === 'blow' ? 2 : 3);
    if (image.frame.name !== `${frame}`) image.setFrame(`${frame}`, false, false);
    if (image.flipX !== right) image.setFlipX(right);
    const to = layer.ground(at.x, at.y);
    const tilt = this.pose === 'walk' ? Math.sin(this.step * Math.PI * 2) : 0;
    move(shadow, to.x, to.y);
    move(image, to.x + tilt, to.y + 5 - this.up - Math.abs(tilt) * 2);
    image.setRotation(Math.round(tilt * 4) * 0.022);
    const depth = Math.round((100 + (depthOf(at.x - 0.5, at.y - 0.5) - 100)) / 2.5) * 2.5;
    keepDepth(shadow, depth);
    keepDepth(image, depth + 0.85);
  }
  /** 그 점 쪽으로 이만큼(칸) 걷는다. 닿았으면 true */
  toward(to: Pt, long: number) {
    const gap = far(this.at, to);
    if (gap < 0.03) return true;
    const k = Math.min(1, long / gap);
    const [dx, dy] = [to.x - this.at.x, to.y - this.at.y];
    this.at.x += dx * k;
    this.at.y += dy * k;
    this.step = (this.step + Math.min(long, gap)) % 100;
    this.look(dx, dy, 'walk');
    return k === 1;
  }
}

function hatchOn(desk: TrickDesk, hatch: Spots<'hatch'>): Trick {
  const { host, spots, fx } = desk;
  const { scene } = host;
  const layer = new Layer(host);
  const look = peek(desk);
  const chest = spots.chests![0];
  const goal = middle(chest.at);
  const cells: readonly Cell[] = [hatch.egg, ...hatch.path];
  const end = cells[cells.length - 1];
  const at = { ...middle(hatch.egg) };
  const behind = (i: number): Cell => (i ? cells[i - 1] : hatch.stand);
  host.tree(...hatch.egg)?.setVisible(false);
  const v = { turn: 0 };
  framesOf(scene, host.texture(SHELL), 3, 1, SHELL_CELL);
  framesOf(scene, host.texture(WHELP), 4, 2, WHELP_CELL);
  const shadow = layer.put('jump-shadow', () => at, (image) => {
    const to = layer.ground(at.x, at.y);
    image.setPosition(Math.round(to.x), Math.round(to.y)).setDepth(depthOf(Math.floor(at.x), Math.floor(at.y)));
  }).setScale(1.5);
  const egg = layer.put(host.texture(hatch.sprite), () => at, (image) => {
    const to = layer.ground(at.x, at.y);
    image.setPosition(Math.round(to.x), Math.round(to.y) + 5 - EGG_UP).setRotation(v.turn);
    keepDepth(image, depthOf(Math.floor(at.x), Math.floor(at.y)) + 0.7);
  });
  egg.setOrigin(0.5, 1 - EGG_UP / egg.height);
  let nth = 0;
  let rolling = false;
  let walking = -1;
  let whelp: Whelp | null = null;
  let thawed = desk.opened;
  let road: Pt[] = [];
  let mood: 'wait' | 'road' | 'busy' | 'follow' | 'rest' = 'wait';
  /** 맴돈 때(ms). 창이 열려 있는 동안은 세지 않는다 */
  let spun = 0;
  let turn = 0;

  const shell = () => {
    egg.setTexture(host.texture(SHELL), '2').setRotation(0).setOrigin(0.5, 1);
    layer.drop(shadow);
    const to = layer.ground(at.x, at.y);
    egg.setPosition(Math.round(to.x), Math.round(to.y) + 9).setDepth(DEPTH_FLOOR);
  };
  /** 껍데기의 밑동은 잠시 뒤 바닥의 조각으로 주저앉는다 */
  const crumble = (ms: number) =>
    scene.tweens.add({
      targets: egg,
      alpha: 0,
      delay: ms,
      duration: ms ? 420 : 1,
      onStart: () => !layer.dead && fx.lay('ruin/dr-shards', end[0], end[1], 0),
      onComplete: () => layer.drop(egg),
    });
  const free = ([x, y]: Cell) => host.world().openDecor([{ x, y }], []);
  /** 상자의 곁에서 불 칸: 상자를 여는 칸과 겹치지 않는 옆 */
  const seat = (): Tile => {
    const world = host.world();
    const [cx, cy] = chest.at;
    const list = roads(desk, { x: end[0], y: end[1] }, (t) => world.isWalkable(t.x, t.y)).list;
    const spots = list.filter((t) => (Math.abs(t.x - cx) + Math.abs(t.y - cy) === 1 || (t.x === cx - 2 && t.y === cy)) && !(t.x === chest.stand[0] && t.y === chest.stand[1]));
    return spots.sort((a, b) => Math.abs(a.y - cy) - Math.abs(b.y - cy) || a.x - b.x)[0] ?? { x: chest.stand[0], y: chest.stand[1] };
  };
  const born = async () => {
    mood = 'busy';
    const t0 = performance.now();
    const until = (ms: number) => nap(Math.max(0, ms - (performance.now() - t0)));
    sound.play('run_hatch');
    egg.setTexture(host.texture(SHELL), '0');
    const jolt = (ms: number) => scene.tweens.add({ targets: egg, angle: { from: -5, to: 5 }, duration: 60, yoyo: true, repeat: Math.round(ms / 120), onComplete: () => egg.active && egg.setAngle(0) });
    jolt(240);
    await until(CRACK_MS);
    if (layer.dead) return;
    egg.setFrame('1', false, false);
    jolt(300);
    await until(SPLIT_MS);
    if (layer.dead) return;
    scene.tweens.killTweensOf(egg);
    shell();
    free(end);
    const at0 = middle(end);
    fx.dust(at0.x, at0.y, 4, 0.8);
    puffs(layer, at0, at0, [16, 34], 4, 160, 0xffe2b0, depthOf(end[0], end[1]) + 9);
    const baby = (whelp = new Whelp(layer, at0));
    const me = host.at();
    // 알이 내 등 뒤에 있는 방향에서는 머리 위까지 뛰어올라 보인다.
    const hidden = depthOf(me.x, me.y) > depthOf(end[0], end[1]);
    baby.look(me.x + 0.5 - at0.x, me.y + 0.5 - at0.y, 'sit');
    await layer.tween({ targets: baby, up: hidden ? 42 : 15, duration: hidden ? 300 : 190, hold: hidden ? 160 : 0, yoyo: true, ease: 'Quad.easeOut', onUpdate: () => !layer.dead && baby.draw() });
    if (layer.dead) return;
    crumble(1600);
    await nap(520);
    if (layer.dead) return;
    const to = seat();
    road = roads(desk, { x: end[0], y: end[1] }, () => true).to(to).map((t) => ({ x: t.x + 0.5, y: t.y + 0.5 }));
    mood = 'road';
  };
  const thaw = async () => {
    if (!whelp) return;
    mood = 'busy';
    const baby = whelp;
    const dir = { x: goal.x - baby.at.x, y: goal.y - baby.at.y };
    baby.look(dir.x, dir.y, 'blow');
    sound.play('run_thaw');
    const gap = far(baby.at, goal);
    const mouth = { x: baby.at.x + (dir.x / gap) * 0.35, y: baby.at.y + (dir.y / gap) * 0.35 };
    puffs(layer, mouth, goal, [13, 14], calm() ? 4 : 11, THAW_MS - 260, 0xffd9a0, depthOf(chest.at[0], chest.at[1]) + 9);
    const box = host.prop(...chest.at);
    await nap(THAW_MS - 240);
    if (layer.dead) return;
    if (box) void fx.shake(box, 2, 220, 1);
    await nap(240);
    if (layer.dead) return;
    box?.art('land/dr-chest');
    burst(layer, goal.x, goal.y, 12, 12, 0.95);
    puffs(layer, goal, goal, [10, 40], 4, 200, 0xe8f4fb, depthOf(chest.at[0], chest.at[1]) + 9);
    thawed = true;
    baby.look(dir.x, dir.y, 'sit');
    mood = 'wait';
  };
  const push = async () => {
    if (rolling || nth >= cells.length - 1) return;
    rolling = true;
    host.halt();
    const [a, b] = [cells[nth], cells[nth + 1]];
    const me = host.tile();
    host.face(Math.sign(a[0] - me.x), Math.sign(a[1] - me.y));
    sound.play('run_egg');
    fx.dust(a[0] + 0.5, a[1] + 0.5, 2, 0.4);
    const world = host.world();
    world.block(b[0], b[1]);
    const from = { ...at };
    const to = middle(b);
    const side = heading(b[0] - a[0], b[1] - a[1]).right ? 1 : -1;
    const roll = { t: 0 };
    const rolled = layer.tween({
      targets: roll,
      t: 1,
      duration: EGG_MS,
      ease: 'Sine.easeInOut',
      onUpdate: () => {
        if (!egg.active) return;
        at.x = from.x + (to.x - from.x) * roll.t;
        at.y = from.y + (to.y - from.y) * roll.t;
        v.turn = side * roll.t * Math.PI * 2;
        layer.redo(egg);
        layer.redo(shadow);
      },
    });
    await nap(170);
    if (layer.dead) return;
    free(a);
    // 알의 걸음에 맞춰 한 칸 천천히 따라 걷는다.
    host.tread(PUSH_SLOW);
    host.walkTo({ x: a[0], y: a[1] });
    await nap(120);
    host.tread(1);
    await rolled;
    if (layer.dead) return;
    v.turn = 0;
    layer.redo(egg);
    nth++;
    rolling = false;
    if (nth === cells.length - 1) void born();
  };
  if (desk.opened) {
    free(hatch.egg);
    at.x = end[0] + 0.5;
    at.y = end[1] + 0.5;
    shell();
    crumble(0);
    const to = seat();
    whelp = new Whelp(layer, { x: to.x + 0.5, y: to.y + 0.5 });
    whelp.look(goal.x - whelp.at.x, goal.y - whelp.at.y, 'sit');
    mood = 'rest';
  } else {
    for (let i = 0; i < cells.length - 1; i++) {
      desk.use(`run-egg-${i}`, '밀기 · 알', [cells[i]], behind(i), () => nth === i && !rolling, () => {
        const me = host.tile();
        const [x, y] = behind(i);
        if (me.x === x && me.y === y) return void push();
        host.walkTo({ x, y });
        walking = i;
      });
    }
  }
  return {
    update: (_now, passed) => {
      look?.update();
      if (walking >= 0 && !host.body().moving) {
        const [x, y] = behind(walking);
        const me = host.tile();
        const here = walking === nth && me.x === x && me.y === y;
        walking = -1;
        if (here && !desk.held()) void push();
      }
      if (!whelp || mood === 'wait' || mood === 'busy' || mood === 'rest') return;
      if (mood === 'road') {
        if (road.length && whelp.toward(road[0], passed / WADDLE_MS)) road.shift();
        if (!road.length) void thaw();
        return;
      }
      // 내 둘레를 맴돈다. 막힌 칸은 건너뛰어 돈다.
      if (host.free()) spun += passed;
      if (spun > ORBIT_FOR_MS) {
        mood = 'rest';
        const me = host.at();
        whelp.look(me.x + 0.5 - whelp.at.x, me.y + 0.5 - whelp.at.y, 'sit');
        return;
      }
      const me = host.at();
      turn += (passed / ORBIT_MS) * Math.PI * 2;
      const to = { x: me.x + 0.5 + Math.cos(turn) * ORBIT_R, y: me.y + 0.5 + Math.sin(turn) * ORBIT_R };
      if (host.world().isWalkable(Math.floor(to.x), Math.floor(to.y))) whelp.toward(to, (passed / WADDLE_MS) * 1.5);
    },
    lucky: () => true,
    shut: () => !thawed,
    choose: async (_i, lid, quiet) => {
      if (quiet) return lid();
      lid();
      await nap(240);
      if (!whelp || layer.dead) return;
      const me = host.at();
      turn = Math.atan2(whelp.at.y - me.y - 0.5, whelp.at.x - me.x - 0.5);
      mood = 'follow';
      await nap(900);
    },
    focus: () => (whelp ? goal : { ...at }),
    ...(look && { gaze: look.gaze }),
    destroy: () => layer.destroy(),
  };
}

// ── 서리 낀 얼음 덩이 ──
/** 이만큼(칸) 가까우면 입김이 닿는다. 서리가 걷히는 때, 비쳐 있는 때, 다시 끼는 때, 곁에 있을 때 다시 불기까지(ms) */
const BREATH_NEAR = 2.5;
const CLEAR_MS = 480;
const SEEN_MS = 1500;
const SWEEP_WAIT_MS = 250;
const SWEEP_MS = 750;
const FROST_MS = 800;
const BREATH_REST_MS = 900;
const CLEAR_ART: SpriteName = 'ruin/dr-clear';
/** 걷히는 단의 수. 창은 가운데에서 바깥으로 번진다 */
const CLEAR_N = 8;
/** 금빛이 반짝이는 사이(ms) */
const GLINT_MS = 300;

const glintArt = (scene: Scene) =>
  paint(scene, 'dragon-glint', 15, 15, (g) => {
    for (let k = -7; k <= 7; k++) {
      g.fillStyle = `rgba(255,214,128,${((1 - Math.abs(k) / 8) ** 1.5).toFixed(3)})`;
      g.fillRect(7, 7 + k, 1, 1);
      g.fillRect(7 + k, 7, 1, 1);
    }
    g.fillStyle = '#fff4d2';
    g.fillRect(6, 7, 3, 1);
    g.fillRect(7, 6, 1, 3);
  });
/** 걷힌 창의 단마다의 그림: 0열이 가장 조금 걷힌 것. gold면 금빛 상자 */
function clearFrames(desk: TrickDesk, gold: boolean) {
  const { scene } = desk.host;
  const source = scene.textures.get(desk.host.texture(CLEAR_ART)).getSourceImage() as HTMLImageElement;
  const [w, h] = [source.width / 2, source.height];
  const key = paint(scene, `dragon-clear-${gold}`, w * CLEAR_N, h, (g) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const one = c.getContext('2d', { willReadFrequently: true })!;
    one.drawImage(source, gold ? -w : 0, 0);
    const full = one.getImageData(0, 0, w, h);
    for (let f = 0; f < CLEAR_N; f++) {
      const part = new ImageData(new Uint8ClampedArray(full.data), w, h);
      const open = (f + 1) / CLEAR_N;
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const grain = ((x * 7 + y * 13 + ((x * y) % 5) * 3) % 11) / 11;
          const out = Math.hypot((x - w / 2) / (w * 0.42), (y - h * 0.55) / (h * 0.4)) + grain * 0.3;
          if (out > open * 1.45) part.data[(y * w + x) * 4 + 3] = 0;
        }
      }
      g.putImageData(part, f * w, 0);
    }
  });
  const sheet = scene.textures.get(key);
  if (!sheet.has('0')) for (let f = 0; f < CLEAR_N; f++) sheet.add(`${f}`, 0, f * w, 0, w, h);
  return key;
}

function frostOn(desk: TrickDesk, frost: Spots<'frost'>): Trick {
  const { host } = desk;
  const { scene } = host;
  const layer = new Layer(host);
  const look = peek(desk);
  const real = Math.floor(Math.random() * frost.blocks.length);
  const cx = frost.blocks.map(({ at }) => at[0] + 1);
  const cy = frost.blocks.map(({ at }) => at[1] + 1);
  const center = { x: (Math.min(...cx) + Math.max(...cx)) / 2, y: (Math.min(...cy) + Math.max(...cy)) / 2 };
  /** 좁은 화면에서는 들머리 시선이 왼쪽 덩이에서 오른쪽 덩이까지 훑는다 */
  const born = performance.now();
  const sweep = () => {
    const spots = frost.blocks.map(({ at }) => ({ x: at[0] + 1, y: at[1] + 1 })).sort((a, b) => gridToWorld(a.x, a.y).x - gridToWorld(b.x, b.y).x);
    const [a, b] = [spots[0], spots[spots.length - 1]];
    const k = clamp((performance.now() - born - SWEEP_WAIT_MS) / SWEEP_MS);
    return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
  };
  glintArt(scene);
  chipArt(scene);
  let pressedAt = 0;
  const blocks = frost.blocks.map(({ at }, i) => {
    const chest = desk.spots.chests![i].at;
    const mid = { x: at[0] + 1, y: at[1] + 1 };
    const pane = layer.put(clearFrames(desk, i === real), () => mid, (image) => {
      const art = propArt(frost.sprite, 2, 2);
      const strips = host.prop(...at)?.images() ?? [];
      image.setFlipX(art.name.endsWith('-x') !== art.flip).setOrigin(0, 0);
      if (strips.length) image.setPosition(Math.min(...strips.map((s) => s.x)), strips[0].y).setDepth(Math.max(...strips.map((s) => s.depth)) + 0.05);
    }).setVisible(false);
    return { at, chest, mid, pane, k: 0, phase: 'frost' as 'frost' | 'open' | 'seen' | 'close', since: -Infinity, glint: 0 };
  });
  type Block = (typeof blocks)[number];
  const show = (b: Block) => {
    const f = Math.ceil(b.k * CLEAR_N) - 1;
    const on = f >= 0;
    if (b.pane.visible !== on) b.pane.setVisible(on);
    if (on && b.pane.frame.name !== `${f}`) b.pane.setFrame(`${f}`, false, false);
  };
  const glint = (b: Block) => {
    const image = scene.add.image(b.pane.x + 28 + (Math.random() - 0.5) * 26, b.pane.y + 36 + (Math.random() - 0.5) * 18, glintArt(scene)).setBlendMode('ADD').setScale(0.3).setDepth(b.pane.depth + 0.1);
    layer.keep(image);
    scene.tweens.chain({ targets: image, tweens: [{ scale: 1.15, duration: 130, ease: 'Quad.easeOut' }, { scale: 0.3, alpha: 0, duration: 330 }], onComplete: () => layer.drop(image) });
  };
  const breathe = (b: Block, now: number) => {
    b.phase = 'open';
    b.since = now;
    sound.play('run_breath');
    const me = host.at();
    const from = { x: me.x + 0.5, y: me.y + 0.5 };
    puffs(layer, from, { x: from.x + (b.mid.x - from.x) * 0.7, y: from.y + (b.mid.y - from.y) * 0.7 }, [27, 24], calm() ? 2 : 5, 260, 0xe6f3fb, b.pane.depth + 0.2);
  };
  /** 얼음이 걷힌 자리에 선 상자 */
  const stand = (b: Block) => {
    host.prop(...b.at)?.art(null);
    const [x, y] = b.at;
    host.world().openDecor([0, 1].flatMap((dx) => [0, 1].map((dy) => ({ x: x + dx, y: y + dy }))), []);
    host.world().block(...(b.chest as [number, number]));
    const foot = middle(b.chest);
    let name: SpriteName = 'land/dr-chest';
    const box = layer.put(host.texture(name), () => foot, (image) => {
      const art = propArt(name, 1, 1);
      const to = layer.ground(foot.x, foot.y);
      image.setTexture(host.texture(art.name)).setFlipX(art.flip).setOrigin(0.5, 1).setScale(CHEST_BIG).setPosition(Math.round(to.x), Math.round(to.y) + 11 * CHEST_BIG).setDepth(depthOf(...(b.chest as [number, number])));
    });
    return () => {
      name = 'land/dr-chest-open';
      layer.redo(box);
    };
  };
  return {
    update: (now, passed) => {
      look?.update();
      if (desk.opened || pressedAt) return;
      const me = host.at();
      const from = { x: me.x + 0.5, y: me.y + 0.5 };
      for (const b of blocks) {
        if (b.phase === 'frost') {
          if (far(from, b.mid) <= BREATH_NEAR && now - b.since >= BREATH_REST_MS && !desk.held()) breathe(b, now);
          continue;
        }
        if (b.phase === 'open') {
          b.k = clamp(b.k + passed / CLEAR_MS);
          if (b.k === 1) {
            b.phase = 'seen';
            b.since = now;
          }
        } else if (b.phase === 'seen') {
          if (now - b.since >= SEEN_MS) b.phase = 'close';
        } else {
          b.k = clamp(b.k - passed / FROST_MS);
          if (!b.k) {
            b.phase = 'frost';
            b.since = now;
          }
        }
        show(b);
        if (b === blocks[real] && b.k > 0.7 && now - b.glint > GLINT_MS) {
          b.glint = now;
          glint(b);
        }
      }
    },
    lucky: (i) => i === real,
    lit: () => true,
    thing: '얼음 덩이',
    press: (i) => {
      pressedAt = performance.now();
      const b = blocks[i];
      const box = host.prop(...b.at);
      sound.play('run_thaw');
      b.k = 1;
      show(b);
      const me = host.at();
      puffs(layer, { x: me.x + 0.5, y: me.y + 0.5 }, b.mid, [27, 22], calm() ? 3 : 8, 560, 0xe6f3fb, b.pane.depth + 0.2);
      if (box) window.setTimeout(() => !layer.dead && void fxShake(box), THAW_MS - 300);
    },
    choose: async (i, lid, quiet) => {
      const b = blocks[i];
      if (quiet) return stand(b)();
      await nap(Math.max(0, pressedAt + THAW_MS - performance.now()));
      if (layer.dead) return;
      b.pane.setVisible(false);
      const open = stand(b);
      host.shake(140, 0.003);
      burst(layer, b.mid.x, b.mid.y, 28, 20, 1.5);
      desk.fx.dust(b.mid.x, b.mid.y, 5, 1.1);
      await nap(260);
      if (layer.dead) return;
      lid();
      await nap(240);
      if (!layer.dead) open();
    },
    focus: () => (look && look.gaze() === 1 ? sweep() : center),
    ...(look && { gaze: look.gaze }),
    destroy: () => layer.destroy(),
  };
  function fxShake(box: Parameters<typeof desk.fx.shake>[0]) {
    return desk.fx.shake(box, 3, 280, 1);
  }
}

/** 얼어붙은 굴의 기믹 */
export const DRAGON_TRICKS: LandTricks = {
  make(desk) {
    const { kind, spots } = desk;
    if (kind === 'fight' && spots.slide) return slideOn(desk, spots.slide);
    if (kind === 'elite' && spots.ballista && spots.foe) return ballistaOn(desk, spots.ballista);
    if ((kind === 'boss' || kind === 'elite') && spots.foe) return lordOn(desk);
    if (kind === 'chest' && spots.hatch && spots.chests) return hatchOn(desk, spots.hatch);
    if (kind === 'chest' && spots.frost && spots.chests) return frostOn(desk, spots.frost);
    return null;
  },
  roam: ({ slide }) => (slide ? { loop: { cells: slide.loop, ms: LOOP_MS } } : undefined),
};
