import type Phaser from 'phaser';
import { groundPoint, sprite, type SpriteName } from '../../art/sprites';
import { depthOf, gridToWorld, turnPoint, viewTurn, worldToGrid } from '../../iso';
import { sound } from '../../sound/engine';
import { hillMap, type HillMapId } from '../hillMaps';
import type { RunCell as Cell, RunSpots } from '../runMaps';
import type { Tile } from '../world';
import { Layer, paint } from './layer';
import { above, lordOn, peek } from './peek';
import { type LandTricks, type Trick, type TrickDesk } from './trick';

/**
 * 벽화 동굴의 작은 맵의 기믹 넷(2026-12-28): 소리를 따라오는 무리, 벽화에서 일어난 사냥꾼들, 등잔을 꺼야 보이는 물길, 소리로 고르는 상자.
 * 빛과 그늘은 한 번 그려 둔 그림의 밝기와 자리만 바꾼다. 움직임을 줄인 기기에서는 물결이 퍼지지 않고 한 번 떴다가 사라진다.
 */
type Image = Phaser.GameObjects.Image;
type Scene = Phaser.Scene;
type Pt = { x: number; y: number };
type Spots<K extends keyof RunSpots> = NonNullable<RunSpots[K]>;

const calm = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const nap = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const smooth = (t: number) => t * t * (3 - 2 * t);
const clamp = (t: number) => Math.max(0, Math.min(1, t));

/** 어둠(바닥과 벽 위, 빛과 사람과 물건 아래), 바닥에 붙는 빛, 머리 위에 뜨는 것(이름표 아래) */
const DEPTH_DARK = 0.65;
const DEPTH_FLOOR = 0.7;
const DEPTH_OVER = 49_990;
/** 반지름이 한 칸인 바닥의 동그라미가 화면에서 갖는 반너비(px) */
const CELL_R = 16 * Math.SQRT2;

// ── 소리의 물결 ──
/** 바닥에 누운 고리 하나. half는 그림에서 고리의 반너비(px)이고 두께는 어느 것이나 같다 */
const ringArt = (scene: Scene, half: number) =>
  paint(scene, `cave-ring-${half}`, (half + 6) * 2, half + 6, (g) => {
    for (const [r, w, color] of [[half, 6, 'rgba(240,186,110,.16)'], [half, 2, 'rgba(255,232,190,.9)'], [half - 7, 1.5, 'rgba(240,200,140,.42)']] as const) {
      g.strokeStyle = color;
      g.lineWidth = w;
      g.beginPath();
      g.ellipse(half + 6, (half + 6) / 2, r, r / 2, 0, 0, Math.PI * 2);
      g.stroke();
    }
  });

/** (x, y)에서 물결 하나가 reach칸까지 퍼진다 */
function wave(layer: Layer, x: number, y: number, reach: number, ms: number, alpha = 1, late = 0) {
  const { scene } = layer.host;
  const half = reach > 4 ? 150 : reach > 1.4 ? 54 : 22;
  const full = (reach * CELL_R) / half;
  const image = layer.put(ringArt(scene, half), () => ({ x, y }), (one) => {
    const at = layer.ground(x, y);
    one.setPosition(Math.round(at.x), Math.round(at.y));
  });
  image.setDepth(DEPTH_FLOOR + 0.02).setAlpha(0);
  const still = calm();
  image.setScale(still ? full : 0.3 * full);
  const onComplete = () => layer.drop(image);
  if (still) scene.tweens.chain({ targets: image, tweens: [{ alpha: alpha * 0.8, delay: late, duration: 200 }, { alpha: 0, delay: 250, duration: 450 }], onComplete });
  else {
    scene.tweens.add({ targets: image, scale: full, delay: late, duration: ms, ease: 'Sine.easeOut' });
    scene.tweens.chain({ targets: image, tweens: [{ alpha, delay: late, duration: 60 }, { alpha: 0, duration: ms - 60, ease: 'Quad.easeIn' }], onComplete });
  }
}

// ── 소리를 따라오는 무리 ──
/** 무리가 귀를 기울이는 때와, 울림이 퍼지는 때(ms)와 넓이(칸) */
const HEAR_MS = 3000;
const GONG_MS = 1500;
const GONG_WIDE = 7.5;
/** 모이는 칸은 사람에게서 이만큼(칸) 떨어진 것 가운데 가장 가까운 것 */
const HEAR_CLEAR = 1.9;

function gongOn(desk: TrickDesk, gong: Spots<'gong'>): Trick {
  const { host, fx } = desk;
  const layer = new Layer(host);
  const [x, y] = gong.at;
  const [w, d] = gong.sprite.endsWith('-x') ? [1, 2] : [2, 1];
  const middle = { x: x + w / 2, y: y + d / 2 };
  const cells = Array.from({ length: d }, (_, j) => Array.from({ length: w }, (_, i): Cell => [x + i, y + j])).flat();

  // 그림은 들어설 때 미리 그려 두어 누르는 순간에 끊기지 않는다.
  ringArt(host.scene, 150);

  const strike = () => {
    const [mobs, spot, prop] = [desk.mobs(), desk.spot(), host.prop(x, y)];
    if (!mobs || !spot) return;
    const me = host.tile();
    host.halt();
    host.face(Math.sign(Math.round(middle.x - me.x - 0.5)), Math.sign(Math.round(middle.y - me.y - 0.5)));
    sound.play('run_gong');
    if (prop) void fx.shake(prop, 3, 420, 1);
    [0, 190, 420].forEach((late, i) => wave(layer, middle.x, middle.y, GONG_WIDE - i * 1.6, GONG_MS - i * 120, 0.9 - i * 0.22, late));
    const far = ([a, b]: Cell) => Math.hypot(a - me.x, b - me.y);
    const line = [...gong.hear].sort((a, b) => far(a) - far(b));
    const [tx, ty] = line.find((c) => far(c) >= HEAR_CLEAR) ?? line[line.length - 1];
    mobs.lure(spot, { x: tx, y: ty }, middle, HEAR_MS);
  };
  desk.use('run-gong', '치기 · 돌판', cells, gong.stand, () => !!desk.mobs()?.list.length, strike);
  return {
    meet: () => {
      const [mobs, spot] = [desk.mobs(), desk.spot()];
      if (!mobs || !spot || !mobs.luring(spot)) return null;
      sound.play('trip_wake');
      mobs.stagger(spot);
      return 'gong';
    },
    destroy: () => layer.destroy(),
  };
}

// ── 벽화의 사냥꾼들 ──
/** 뚜껑을 연 뒤: 빛이 벽을 훑는 때, 그림자가 일어나 달리는 때, 찌르는 때(run_hunt의 때) */
const SWEEP_MS = 620;
const RUN_FROM_MS = 450;
const STAB_MS = [1700, 1780, 1870] as const;
const FADE_MS = 520;
/** 벽 위와 바닥 위의 그림자 키(px), 달리는 그림의 장수와 한 장이 머무는 때(ms) */
const WALL_H = 20;
const FLOOR_H = 30;
const RUN_FRAMES = 8;
const RUN_STEP_MS = 55;
/** 찌르는 사람이 서는 곳(강적의 가운데에서, 칸)과 셋이 벌어진 각 */
const STAB_FAR = 2.3;
const STAB_WIDE = 1.05;
const MURAL = 'land/cv-m-hunters';

/** 창을 든 사냥꾼의 그림자: 벽화와 같은 붓 자국. 오른쪽으로 달리는 여덟 장과 찌르는 두 장. slope는 벽을 따라 기운 정도 */
function hunterArt(scene: Scene, h: number, slope: number) {
  const [w, tall] = [Math.round(h * 2.3), Math.round(h * 1.3 + Math.abs(slope) * h * 2.3)];
  const n = RUN_FRAMES + 2;
  const key = paint(scene, `cave-hunter-${h}-${slope}`, w * n, tall, (out) => {
    const c = document.createElement('canvas');
    c.width = w * n;
    c.height = tall;
    const g = c.getContext('2d', { willReadFrequently: true })!;
    g.lineCap = g.lineJoin = 'round';
    g.strokeStyle = g.fillStyle = '#000';
    for (let f = 0; f < n; f++) {
      const stab = f - RUN_FRAMES;
      const turn = (f / RUN_FRAMES) * Math.PI * 2;
      const ahead = stab === 1 ? 0.2 : 0;
      const bob = stab < 0 ? Math.abs(Math.sin(turn)) * 0.05 : 0;
      g.setTransform(h, slope * h, 0, h, f * w + w * 0.4, tall - 3 - Math.max(0, slope) * w * 0.6 - Math.max(0, -slope) * w * 0.4);
      const line = (wide: number, ...points: readonly (readonly [number, number])[]) => {
        g.lineWidth = wide;
        g.beginPath();
        points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
        g.stroke();
      };
      const hip = [ahead, -0.46 - bob] as const;
      const chest = [ahead + 0.15, -0.79 - bob] as const;
      for (const side of [0, Math.PI]) {
        const swing = stab < 0 ? Math.sin(turn + side) * 0.95 : side ? -0.75 : 0.7;
        const bend = stab < 0 ? 0.25 + 0.95 * Math.max(0, Math.cos(turn + side)) : side ? 0.1 : 0.75;
        const knee = [hip[0] + Math.sin(swing) * 0.25, hip[1] + Math.cos(swing) * 0.25] as const;
        const foot = [knee[0] + Math.sin(swing - bend) * 0.25, Math.min(0, knee[1] + Math.cos(swing - bend) * 0.25)] as const;
        line(0.1, hip, knee, foot, [foot[0] + 0.06, foot[1]]);
      }
      line(0.17, hip, chest);
      g.beginPath();
      g.arc(chest[0] + 0.08, chest[1] - 0.14, 0.09, 0, Math.PI * 2);
      g.fill();
      // 두 손으로 쥔 창. 당겼다가 앞으로 내지른다.
      const grip = stab < 0 ? 0.3 : stab ? 0.62 : 0.08;
      const lift = stab < 0 ? 0.16 : 0.02;
      const hand = [ahead + grip, -0.62 - bob] as const;
      line(0.075, chest, [(chest[0] + hand[0]) / 2, hand[1] + 0.13], hand);
      line(0.05, [hand[0] - 0.55, hand[1] + lift], [hand[0] + 0.55, hand[1] - lift]);
      line(0.09, [hand[0] + 0.52, hand[1] - lift * 0.95], [hand[0] + 0.62, hand[1] - lift * 1.13]);
    }
    // 번진 가장자리를 끊어 붓 자국의 거친 점으로 만든다.
    const from = g.getImageData(0, 0, c.width, c.height);
    const solid = (x: number, y: number) => x >= 0 && y >= 0 && x < c.width && y < tall && from.data[(x + y * c.width) * 4 + 3] > 96 + ((x * 7 + y * 13) % 5) * 22;
    for (let y = 0; y < tall; y++)
      for (let x = 0; x < c.width; x++) {
        const on = solid(x, y);
        if (!on && !solid(x, y + 1)) continue;
        // 등잔 빛을 받은 위쪽 가장자리 한 점
        out.fillStyle = on ? ((x * 5 + y * 3) % 11 ? '#24160e' : '#3b271a') : 'rgba(232,160,84,.5)';
        out.fillRect(x, y, 1, 1);
      }
  });
  const texture = scene.textures.get(key);
  if (!texture.has('0')) for (let f = 0; f < n; f++) texture.add(`${f}`, 0, f * w, 0, w, tall);
  // 발이 닿는 점
  return { key, ox: 0.4, oy: (tall - 3 - Math.max(0, slope) * w * 0.6 - Math.max(0, -slope) * w * 0.4) / tall };
}

/** 벽에 비친 호박빛: 벽을 따라 기울어 있고 벽 밑에서 끊긴다 */
const WALL_LIGHT = { w: 168, h: 118 };
const wallLight = (scene: Scene, slope: number) =>
  paint(scene, `cave-wall-light-${slope}`, WALL_LIGHT.w, WALL_LIGHT.h + WALL_LIGHT.w / 2, (g) => {
    const { w, h } = WALL_LIGHT;
    g.setTransform(1, slope, 0, 1, 0, slope < 0 ? w / 2 : 0);
    g.beginPath();
    g.rect(0, 0, w, h);
    g.clip();
    g.translate(w / 2, h - 34);
    g.scale(1, 0.95);
    const light = g.createRadialGradient(0, 0, 0, 0, 0, w / 2);
    for (const [at, k] of [[0, 0.62], [0.35, 0.36], [0.7, 0.1], [1, 0]]) light.addColorStop(at, `rgba(255,172,84,${k})`);
    g.fillStyle = light;
    g.fillRect(-w / 2, -h, w, h * 2);
  });

/** 한 칸 소품의 그림을 바꾼다. 키가 달라도 땅 점은 그대로다 */
function swap(desk: TrickDesk, [x, y]: Cell, art: SpriteName) {
  const { width, height } = sprite(art);
  const foot = groundPoint(art);
  desk.host.tree(x, y)?.setTexture(desk.host.texture(art), '__BASE').setOrigin(foot.x / width, foot.y / height);
}

function huntOn(desk: TrickDesk, hunt: Spots<'hunt'>): Trick {
  const { host, fx, spots } = desk;
  const { scene } = host;
  const layer = new Layer(host);
  const look = peek(desk);
  const center = { x: hunt.hit[0] + 0.5, y: hunt.hit[1] + 0.5 };
  const walls = (hillMap(host.map() as HillMapId).outland?.still?.cave?.walls ?? []).flatMap((wall) => {
    const mark = wall.marks.find(([name]) => name === MURAL);
    if (!mark || !hunt.walls.some(({ side }) => side === wall.side)) return [];
    const upright = wall.side === 'west' || wall.side === 'east';
    const inward = wall.side === 'west' || wall.side === 'north' ? 1 : -1;
    return [{ upright, inward, at: wall.at, t: mark[1], up: mark[2] }];
  });
  /** 지금 보는 방향에서 뒤에 서 있어 벽화가 보이는 벽 */
  const seen = () => {
    const wall = walls.find(({ upright, inward }) => {
      const face = turnPoint(upright ? inward : 0, upright ? 0 : inward, viewTurn(), 0);
      return face.x + face.y > 0;
    });
    return wall ?? walls[0];
  };
  type Wall = ReturnType<typeof seen>;
  /** 벽을 따라 t, 벽에서 방 안으로 out만큼 떨어진 점(칸) */
  const spot = ({ upright, inward, at }: Wall, t: number, out: number): Pt => (upright ? { x: at + inward * out, y: t } : { x: t, y: at + inward * out });
  let used = false;
  let struck = false;
  for (const slope of [0.5, -0.5]) {
    hunterArt(scene, WALL_H, slope);
    wallLight(scene, slope);
  }
  hunterArt(scene, FLOOR_H, 0);

  const open = async () => {
    if (used) return;
    used = true;
    desk.hold(true);
    host.halt();
    const me = host.tile();
    host.face(Math.sign(hunt.lamp[0] - me.x), Math.sign(hunt.lamp[1] - me.y));
    const t0 = performance.now();
    const past = () => performance.now() - t0;
    sound.play('run_hunt');
    swap(desk, hunt.lamp, hunt.turned as SpriteName);
    host.light(...hunt.lamp, 1);
    fx.dust(hunt.lamp[0] + 0.5, hunt.lamp[1] + 0.5, 3, 0.6);

    const wall = seen();
    const dirOf = () => {
      const [a, b] = [spot(wall, wall.t, 0), spot(wall, wall.t + 1, 0)].map(({ x, y }) => gridToWorld(x, y));
      return Math.sign(b.x - a.x) * Math.sign(b.y - a.y) || 1;
    };
    const slope = dirOf() / 2;
    // 빛은 강적에게서 먼 쪽 벽 끝에서 와서 벽화에 머문다.
    const v = { t: wall.t + (wall.t > (wall.upright ? center.y : center.x) ? 5 : -5), k: 0 };
    const shine = layer.put(wallLight(scene, slope), () => spot(wall, v.t, 0), (image) => {
      const at = layer.ground(spot(wall, v.t, 0).x, spot(wall, v.t, 0).y);
      image.setTexture(wallLight(scene, dirOf() / 2)).setOrigin(0.5, (WALL_LIGHT.h + WALL_LIGHT.w / 4) / (WALL_LIGHT.h + WALL_LIGHT.w / 2)).setPosition(Math.round(at.x), Math.round(at.y)).setAlpha(v.k);
    });
    shine.setBlendMode('ADD').setDepth(DEPTH_DARK);
    const redo = () => shine.active && layer.redo(shine);
    void layer.tween({ targets: v, k: 1, duration: 260, onUpdate: redo });
    void layer.tween({ targets: v, t: wall.t, duration: calm() ? 1 : SWEEP_MS, ease: 'Sine.easeOut', onUpdate: redo });

    // 사냥꾼 셋: 벽화의 제자리에서 일어나 벽을 따라 내려오고 바닥을 가로지른다.
    const onWall = hunterArt(scene, WALL_H, slope);
    const mirrored = hunterArt(scene, WALL_H, -slope);
    const onFloor = hunterArt(scene, FLOOR_H, 0);
    const toward = wall.upright ? center.y : center.x;
    const foot = spot(wall, wall.t, 0);
    const back = Math.atan2(foot.y - center.y, foot.x - center.x);
    const men = [-1, 0, 1].map((n) => {
      const t = wall.t + n * 1.6;
      // 셋의 창이 엉켜 한 덩이로 보이지 않게 벽화에서의 사이를 바닥까지 지킨다.
      const down = t + (toward - wall.t) * 0.3;
      const turn = back + n * STAB_WIDE * (spot(wall, wall.t + 1, 0).x > foot.x === foot.y < center.y || spot(wall, wall.t + 1, 0).y > foot.y === foot.x > center.x ? 1 : -1);
      const [a, b] = [spot(wall, t, 0.06), spot(wall, down, 0.12)];
      const c = { x: center.x + Math.cos(turn) * STAB_FAR, y: center.y + Math.sin(turn) * STAB_FAR };
      const [first, second] = [Math.hypot(b.x - a.x, b.y - a.y), Math.hypot(c.x - b.x, c.y - b.y)];
      return { a, b, c, split: first / (first + second), at: { ...a }, up: wall.up, floor: false, last: false, frame: '0', from: RUN_FROM_MS + (n + 1) * 130, stab: STAB_MS[n + 1] };
    });
    const images = men.map((man) =>
      layer.put(onWall.key, () => man.at, (image) => {
        const at = layer.ground(man.at.x, man.at.y);
        const goal = man.floor ? center : man.b;
        const to = gridToWorld(goal.x, goal.y);
        const flip = to.x < gridToWorld(man.at.x, man.at.y).x;
        const art = man.floor ? onFloor : flip ? mirrored : onWall;
        if (image.texture.key !== art.key) image.setTexture(art.key);
        if (image.frame.name !== man.frame) image.setFrame(man.frame, false, false);
        image.setFlipX(flip).setOrigin(flip ? 1 - art.ox : art.ox, art.oy).setPosition(Math.round(at.x), Math.round(at.y - man.up));
        // 찌를 때는 강적의 몸 앞이라 셋 다 보인다.
        const own = depthOf(Math.floor(man.at.x), Math.floor(man.at.y)) + 0.6;
        const foe = desk.spot();
        image.setDepth(!man.floor ? DEPTH_FLOOR : man.last ? Math.max(own, ((foe && desk.mobs()?.imageOf(foe)?.depth) || 0) + 0.3) : own);
      }).setAlpha(0),
    );
    const end = STAB_MS[2] + 160;
    const run = { t: 0 };
    let hits = 0;
    await layer.tween({
      targets: run,
      t: 1,
      duration: end,
      onUpdate: () => {
        const now = past();
        men.forEach((man, i) => {
          const image = images[i];
          if (!image.active) return;
          const k = clamp((now - man.from) / (man.stab - 110 - man.from));
          const shown = clamp((now - man.from + 160) / 160);
          if (image.alpha !== shown) image.setAlpha(shown);
          if (!shown) return;
          man.floor = k >= man.split;
          man.last = k > 0.8;
          const [p, q, j] = man.floor ? [man.b, man.c, (k - man.split) / (1 - man.split)] : [man.a, man.b, k / man.split];
          man.at = { x: p.x + (q.x - p.x) * j, y: p.y + (q.y - p.y) * j };
          man.up = man.floor ? 0 : wall.up * (1 - smooth(j));
          man.frame = k < 1 ? `${Math.floor((now + i * 90) / RUN_STEP_MS) % RUN_FRAMES}` : now < man.stab - 25 ? `${RUN_FRAMES}` : `${RUN_FRAMES + 1}`;
          layer.redo(image);
        });
        while (hits < 3 && now >= STAB_MS[hits]) hit(hits++);
      },
    });
    if (!desk.alive()) return;
    while (hits < 3) hit(hits++);
    // 그림자는 먹이 마르듯 스러지고 빛은 벽화에 옅게 남는다.
    images.forEach((image, i) => scene.tweens.add({ targets: image, alpha: 0, delay: i * 70, duration: FADE_MS, onComplete: () => layer.drop(image) }));
    void layer.tween({ targets: v, k: 0.42, duration: 900, onUpdate: redo });
    await nap(320);
    if (desk.alive()) desk.hold(false);
  };
  const hit = (n: number) => {
    const [mobs, foe] = [desk.mobs(), desk.spot()];
    if (!mobs || !foe) return;
    struck = true;
    if (n) return mobs.flinch(foe);
    if (!calm()) host.shake(180, 0.004);
    const at = mobs.bodyOf(foe);
    mobs.stagger(foe);
    const image = mobs.imageOf(foe);
    if (image && image.alpha < 0.9) scene.tweens.add({ targets: image, alpha: 0.9, duration: 80, hold: 520, yoyo: true });
    if (at) fx.hurt({ x: at.x, y: at.top - 34 }, 1, 0.9);
    fx.dust(center.x, center.y, 5, 1.2);
  };
  desk.use('run-hunt', '열기 · 덮인 등잔', [hunt.lamp], hunt.stand, () => !used, () => void open());

  return {
    update: () => look?.update(),
    meet: () => (struck ? 'hunt' : null),
    // 좁은 화면에서는 들어설 때 벽화를 보이고, 열기 전에는 등잔과 강적을 함께 담는다.
    focus: () => {
      if (look && look.gaze() > 0.5) {
        const wall = seen();
        const at = spot(wall, wall.t, 0);
        return above(at.x, at.y, wall.up + 10);
      }
      return used ? null : { x: (hunt.lamp[0] + 0.5 + spots.foe!.at[0] + 0.5) / 2, y: (hunt.lamp[1] + 0.5 + spots.foe!.at[1] + 0.5) / 2 };
    },
    gaze: () => look?.gaze() ?? 0,
    destroy: () => layer.destroy(),
  };
}

// ── 빛벌레가 비추는 물길 ──
/** 어두워지는 때, 첫 빛벌레가 켜지기까지, 하나씩 켜지는 사이(ms) */
const DARK_MS = 520;
const FIRST_MS = 760;
const LIT_GAP_MS = 230;
/** 막 껐을 때와 물길이 다 보인 뒤의 어둠 */
const DARK = [0.72, 0.5] as const;
/** 빛벌레가 매달린 높이(px)와, 밝기를 바꾸는 사이(ms) */
const WORM_UP = 70;
const TWINKLE_MS = 100;

const darkArt = (scene: Scene) =>
  paint(scene, 'cave-dark', 4, 4, (g) => {
    g.fillStyle = '#0a0604';
    g.fillRect(0, 0, 4, 4);
  });
/** 물에 비친 빛 한 자리: 가운데가 밝은 납작한 웅덩이와 끊어진 물금 */
const poolArt = (scene: Scene) =>
  paint(scene, 'cave-worm-pool', 60, 30, (g) => {
    g.save();
    g.scale(1, 0.5);
    const light = g.createRadialGradient(30, 30, 0, 30, 30, 30);
    for (const [at, k] of [[0, 0.34], [0.35, 0.22], [0.7, 0.08], [1, 0]]) light.addColorStop(at, `rgba(206,214,140,${k})`);
    g.fillStyle = light;
    g.fillRect(0, 0, 60, 60);
    g.restore();
    for (const [x, y, w, k] of [[25, 13, 9, 0.6], [19, 16, 6, 0.34], [31, 17, 10, 0.5], [27, 20, 5, 0.3], [34, 10, 5, 0.28]]) {
      g.fillStyle = `rgba(250,250,214,${k})`;
      g.fillRect(x, y, w, 1);
    }
  });
/** 천장에 매달린 실 넷과 구슬 빛 */
const wormArt = (scene: Scene) =>
  paint(scene, 'cave-worm', 25, 46, (g) => {
    for (const [x, long] of [[4, 25], [10, 40], [16, 31], [21, 18]]) {
      g.fillStyle = 'rgba(216,206,150,.26)';
      g.fillRect(x, 0, 1, long);
      for (let y = long; y > 4; y -= 6) {
        const k = y / long;
        g.fillStyle = `rgba(226,232,166,${0.24 * k})`;
        g.fillRect(x - 2, y - 2, 5, 5);
        g.fillStyle = `rgba(250,250,206,${0.35 + 0.65 * k})`;
        g.fillRect(x, y, 1, y === long ? 2 : 1);
      }
    }
  });

function wormsOn(desk: TrickDesk, way: Spots<'worms'>): Trick {
  const { host, spots } = desk;
  const { scene } = host;
  const world = host.world();
  const layer = new Layer(host);
  const look = peek(desk);
  const still = calm();
  const keyOf = (x: number, y: number) => x * 1000 + y;
  /** 물길을 놓기 전에 그 물가에서 걸어서 닿는 칸들 */
  const reach = ([x, y]: Cell) => {
    const seen = new Set([keyOf(x, y)]);
    const line: Tile[] = [{ x, y }];
    for (const at of line)
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const key = keyOf(at.x + dx, at.y + dy);
          if ((!dx && !dy) || seen.has(key) || !world.canWalk(at, dx, dy)) continue;
          seen.add(key);
          line.push({ x: at.x + dx, y: at.y + dy });
        }
    return { seen, line };
  };
  const near = reach(way.a);
  const far = reach(way.b);
  const wet = new Set(way.path.map(([x, y]) => keyOf(x, y)));
  world.lay(way.path, true);
  for (const art of [darkArt, poolArt, wormArt]) art(scene);

  let out = false;
  /** 물길을 아는지: 등잔을 껐거나 끝까지 건너 봤다 */
  let known = false;
  let stood = -1;
  let dark: Image | null = null;
  const lights: { pool: Image; worm: Image; k: number; seed: number }[] = [];
  let ticked = 0;
  const line = [way.a, ...way.path, way.b];
  // 칸마다 하나, 칸과 칸 사이에 하나씩: 길이 끊어져 보이지 않는다.
  const marks = line.flatMap(([x, y], i): Pt[] => {
    const next = line[i + 1];
    const here = { x: x + 0.5, y: y + 0.5 };
    return next ? [here, { x: (x + next[0] + 1) / 2, y: (y + next[1] + 1) / 2 }] : [here];
  });
  const glow = ({ x, y }: Pt, i: number) => {
    const place = (up: number) => (image: Image) => {
      const at = layer.ground(x, y);
      image.setPosition(Math.round(at.x), Math.round(at.y - up));
    };
    const main = i % 2 === 0;
    const pool = layer.put(poolArt(scene), () => ({ x, y }), place(0)).setBlendMode('ADD').setDepth(DEPTH_FLOOR).setAlpha(0).setScale(main ? 1 : 0.72);
    const worm = layer.put(wormArt(scene), () => ({ x, y }), place(WORM_UP)).setBlendMode('ADD').setDepth(DEPTH_OVER - 1).setAlpha(0).setFlipX(i % 8 > 3).setVisible(i % 4 === 0);
    const one = { pool, worm, k: 0, seed: i * 1.9 };
    lights.push(one);
    scene.tweens.add({ targets: one, k: 1, duration: still ? 200 : 420, ease: 'Sine.easeOut' });
    if (main) sound.play('run_worms');
  };

  const snuff = async () => {
    if (out) return;
    out = known = true;
    desk.hold(true);
    host.halt();
    const me = host.tile();
    host.face(Math.sign(way.lamp[0] - me.x), Math.sign(way.lamp[1] - me.y));
    sound.play('run_snuff');
    swap(desk, way.lamp, way.turned as SpriteName);
    host.light(...way.lamp, 0);
    smoke();
    const middle = world.map.size / 2;
    dark = layer.put(darkArt(scene), () => ({ x: middle, y: middle }), (image) => {
      const at = gridToWorld(middle, middle);
      image.setPosition(at.x, at.y).setDisplaySize(4000, 4000);
    });
    dark.setDepth(DEPTH_DARK).setAlpha(0);
    scene.tweens.add({ targets: dark, alpha: DARK[0], duration: DARK_MS, ease: 'Sine.easeOut' });
    dim(0.52, DARK_MS);
    await nap(FIRST_MS);
    if (!desk.alive()) return;
    desk.hold(false);
    for (let i = 0; i < marks.length; i++) {
      glow(marks[i], i);
      await nap(LIT_GAP_MS / 2);
      if (!desk.alive()) return;
    }
    if (dark.active) scene.tweens.add({ targets: dark, alpha: DARK[1], duration: 1200, ease: 'Sine.easeInOut' });
    dim(0.66, 1200);
  };
  /** 둘레의 돌도 바닥을 따라 어두워진다. 등잔과 상자는 그대로다 */
  const { trees, props = [] } = hillMap(host.map() as HillMapId);
  const stones = () => [
    ...(trees ?? []).filter(({ sprite: art }) => !/lamp|burning/.test(art)).flatMap(({ x, y }) => host.tree(x, y) ?? []),
    ...props.filter(({ x, y }) => !spots.chests!.some(({ at }) => at[0] === x && at[1] === y)).flatMap(({ x, y }) => host.prop(x, y)?.images() ?? []),
  ];
  const shade = { k: 1 };
  const dim = (k: number, duration: number) => {
    const all = stones();
    void layer.tween({
      targets: shade,
      k,
      duration,
      onUpdate: () => {
        const c = Math.round(shade.k * 255);
        for (const image of all) if (image.active) image.setTint((c << 16) | (c << 8) | c);
      },
    });
  };
  /** 심지에서 오르는 연기 */
  const smoke = () => {
    const at = layer.ground(way.lamp[0] + 0.5, way.lamp[1] + 0.5);
    for (let i = 0; i < 4; i++) {
      const puff = scene.add.image(at.x, at.y - 14, 'smoke').setDepth(depthOf(...way.lamp) + 1).setAlpha(0).setScale(0.5);
      layer.keep(puff);
      scene.tweens.chain({ targets: puff, tweens: [{ alpha: 0.5, delay: i * 130, duration: 80 }, { alpha: 0, y: at.y - 40 - i * 4, x: at.x + (i % 2 ? 5 : -4), scale: 1.1, duration: 760, ease: 'Sine.easeOut' }], onComplete: () => layer.drop(puff) });
    }
  };
  desk.use('run-snuff', '끄기 · 등잔', [way.lamp], way.stand, () => !out && !desk.opened, () => void snuff());

  const landed = (t: Tile) => near.seen.has(keyOf(t.x, t.y));
  return {
    update: (now) => {
      look?.update();
      const me = host.tile();
      const cell = keyOf(me.x, me.y);
      if (cell !== stood) {
        stood = cell;
        if (wet.has(cell)) wave(layer, me.x + 0.5, me.y + 0.5, 0.95, 900, 0.5);
        else if (far.seen.has(cell)) known = true;
      }
      if (!lights.length || now - ticked < TWINKLE_MS) return;
      ticked = now;
      for (const { pool, worm, k, seed } of lights) {
        const flick = still ? 0.9 : 0.82 + 0.18 * Math.sin(now / 900 + seed);
        pool.setAlpha(k * flick);
        if (worm.visible) worm.setAlpha(k * flick * 0.8);
      }
    },
    // 물길을 모르는 동안에는 건너편을 눌러도 길을 찾아 주지 않는다. 바로 앞의 물을 디디는 것은 된다.
    via: (to) => {
      const me = host.tile();
      if (!to || known || !landed(me) || landed(to)) return null;
      const step = Math.max(Math.abs(to.x - me.x), Math.abs(to.y - me.y)) <= 1;
      if (step && wet.has(keyOf(to.x, to.y))) return null;
      return near.line.reduce((best, t) => (Math.hypot(t.x - to.x, t.y - to.y) < Math.hypot(best.x - to.x, best.y - to.y) ? t : best));
    },
    // 매달린 빛을 눌러도 건너간다.
    hit: (wx, wy) => {
      if (!lights.length || !lights.some(({ worm }) => worm.visible && Math.abs(worm.x - wx) < 13 && Math.abs(worm.y - wy) < 23)) return null;
      const { gx, gy } = worldToGrid(wx, wy);
      const [x, y] = [Math.floor(gx), Math.floor(gy)];
      if (!world.isVoid(x, y) || wet.has(keyOf(x, y))) return null;
      const [ex, ey] = far.seen.has(keyOf(host.tile().x, host.tile().y)) ? way.a : way.b;
      return { x: ex, y: ey };
    },
    lucky: () => true,
    focus: () => {
      const [x, y] = spots.chests![0].at;
      return { x: x + 0.5, y: y + 0.5 };
    },
    gaze: () => look?.gaze() ?? 0,
    destroy: () => {
      world.lay(way.path, false);
      layer.destroy();
    },
  };
}

// ── 소리로 고르는 상자 ──
/** 다가간 것으로 치는 거리와, 다시 울리려면 물러나야 하는 거리(칸) */
const KNOCK_NEAR = 1.75;
const KNOCK_AWAY = 2.4;
/** 크게 돌아오는 울림의 사이(ms, run_knock_big의 때)와 겹 */
const ECHO_MS = 270;
const ECHOES = 4;

function knockOn(desk: TrickDesk): Trick {
  const { host, fx, spots } = desk;
  if (desk.opened) return {};
  const layer = new Layer(host);
  const chests = spots.chests!;
  const real = Math.floor(Math.random() * chests.length);
  const close = chests.map(() => false);
  let picked = false;
  for (const half of [22, 54]) ringArt(host.scene, half);
  return {
    update: () => {
      if (picked) return;
      const { x, y } = host.at();
      chests.forEach(({ at: [cx, cy] }, i) => {
        const far = Math.hypot(cx - x, cy - y);
        if (close[i] ? far <= KNOCK_AWAY : far > KNOCK_NEAR) return;
        close[i] = !close[i];
        if (!close[i]) return;
        const [mx, my] = [cx + 0.5, cy + 0.5];
        if (i !== real) {
          sound.play('run_knock');
          return wave(layer, mx, my, 1.5, 850, 0.9);
        }
        sound.play('run_knock_big');
        const prop = host.prop(cx, cy);
        if (prop && !calm()) void fx.shake(prop, 2, 260, 1);
        for (let n = 0; n < ECHOES; n++) wave(layer, mx, my, 3.6 - n * 0.35, 1000, 1 - n * 0.17, n * ECHO_MS);
      });
    },
    lucky: (i) => {
      picked = true;
      return i === real;
    },
    destroy: () => layer.destroy(),
  };
}

/** 매머드의 이름표가 위의 단추에 가리지 않게 올려다보는 높이(px) */
const MAMMOTH_UP = 90;

/** 벽화 동굴의 기믹 */
export const CAVE_TRICKS: LandTricks = {
  make(desk) {
    const { kind, name, spots } = desk;
    if (kind === 'fight' && name === 'gong' && spots.gong) return gongOn(desk, spots.gong);
    if (kind === 'elite' && name === 'hunt' && spots.hunt && spots.foe) return huntOn(desk, spots.hunt);
    if (kind === 'boss' && spots.foe) return lordOn(desk, MAMMOTH_UP);
    if (kind === 'chest' && spots.worms && spots.chests) return wormsOn(desk, spots.worms);
    if (kind === 'chest' && spots.knock && spots.chests) return knockOn(desk);
    return null;
  },
};
