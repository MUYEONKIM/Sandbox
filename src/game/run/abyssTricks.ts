import type Phaser from 'phaser';
import { ensureSprites, type SpriteName } from '../../art/sprites';
import { depthOf, gridToWorld, keepDepth } from '../../iso';
import { sound } from '../../sound/engine';
import { hillMap, type HillMapId } from '../hillMaps';
import type { RunCell as Cell, RunSpots } from '../runMaps';
import type { Tile } from '../world';
import { Layer, paint } from './layer';
import { lordOn, peek } from './peek';
import { isAt, type LandTricks, type Trick, type TrickDesk } from './trick';
import { CHEST_BIG } from './treasure';

/**
 * 가라앉은 도시의 작은 맵의 기믹 넷(2026-12-28): 바닥 틈에서 솟는 큰 물방울, 소라가 부른 고래, 턱 끝에서 가라앉기, 상자인 척하는 문어.
 * 그림은 한 번 그려 두고 자리와 진하기만 바꾼다. 움직임을 줄인 기기에서는 물방울이 흔들리지 않고 해초가 쏠리지 않는다.
 */
type Image = Phaser.GameObjects.Image;
type Scene = Phaser.Scene;
type Pt = { x: number; y: number };
type Spots<K extends keyof RunSpots> = NonNullable<RunSpots[K]>;

const calm = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const nap = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const smooth = (t: number) => t * t * (3 - 2 * t);
const clamp = (t: number) => Math.max(0, Math.min(1, t));

/** 바닥에 붙는 것(사람과 물건 아래), 머리 위를 지나는 그림자, 머리 위에 뜨는 것(이름표 아래) */
const DEPTH_FLOOR = 0.7;
const DEPTH_SHADE = 49_980;
const DEPTH_OVER = 49_990;

/** 작은 물방울 세 크기(지름 3, 5, 7) */
const beadArt = (scene: Scene, size: number) =>
  paint(scene, `abyss-bead-${size}`, size, size, (g) => {
    const r = size / 2;
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const far = Math.hypot(x + 0.5 - r, y + 0.5 - r);
        if (far > r) continue;
        g.fillStyle = far > r - 1.2 ? 'rgba(178,234,216,.85)' : 'rgba(120,190,176,.22)';
        g.fillRect(x, y, 1, 1);
      }
    g.fillStyle = '#f0fbf4';
    g.fillRect(Math.floor(size / 3), Math.floor(size / 3), 1, 1);
  });

/** 작은 물방울 하나가 (x, y)에서 rise(px)만큼 오르며 사라진다. up은 처음의 높이 */
function bead(layer: Layer, x: number, y: number, { size = 3, up = 0, rise = 26, ms = 700, late = 0, depth = 0 } = {}) {
  if (calm()) return;
  const { scene } = layer.host;
  const at = layer.ground(x, y);
  const image = scene.add.image(Math.round(at.x), Math.round(at.y - up), beadArt(scene, size)).setAlpha(0).setDepth(depth || depthOf(Math.floor(x), Math.floor(y)) + 0.9);
  layer.keep(image);
  scene.tweens.add({ targets: image, y: image.y - rise, x: image.x + (Math.random() - 0.5) * 7, delay: late, duration: ms, ease: 'Sine.easeIn' });
  scene.tweens.chain({ targets: image, tweens: [{ alpha: 0.9, delay: late, duration: 90 }, { alpha: 0.9, duration: ms - 230 }, { alpha: 0, duration: 140 }], onComplete: () => layer.drop(image) });
}

/** 큰 물방울의 석 장: 둥근 것, 눌린 것, 터지는 것 */
const BUBBLE = ['ruin/ab-bubble', 'ruin/ab-bubble-flat', 'ruin/ab-bubble-burst'] as const satisfies readonly SpriteName[];

/** 큰 물방울 하나가 그 자리에서 터진다 */
function burst(layer: Layer, image: Image) {
  const { scene } = layer.host;
  image.setTexture(layer.host.texture(BUBBLE[2]), '__BASE').setScale(1).setAlpha(1);
  scene.tweens.add({ targets: image, scale: calm() ? 1 : 1.18, alpha: 0, duration: 260, ease: 'Quad.easeOut', onComplete: () => layer.drop(image) });
}

// ── 바닥 틈에서 솟는 큰 물방울 ──
/** 무리가 한 칸을 가는 때, 솟기 전에 작은 방울이 먼저 오르는 때, 부풀며 바닥에 머무는 때, 다 오르기까지, 갇혀 뜨는 때(ms) */
const WALK_MS = 1000;
const HINT_MS = 1050;
const SWELL_MS = 620;
const RISE_MS = 1500;
const HOLD_MS = 3200;
/** 방울 사이, 무리를 노리지 않는 방울이 비켜 갈 거리(칸), 앞의 것에서 풀려난 뒤(처음은 들어선 뒤) 다시 노리기까지(ms) */
const VENT_GAP_MS = 1500;
const VENT_CLEAR = 1.6;
const AIM_FIRST_MS = 2500;
const AIM_AGAIN_MS = 5000;
/** 방울이 닿는 거리(칸), 오르다 스러지는 높이와 사람 머리 위에서 터지는 높이(px) */
const CATCH = 0.2;
const RISE_UP = 92;
const HEAD_UP = 46;
/** 방울의 가운데가 바닥에서 뜬 높이(px). 갇힌 무리는 몸 가운데에 맞춘다 */
const BUBBLE_UP = 30;

function bubbleOn(desk: TrickDesk, { loop, vents }: Spots<'bubble'>): Trick {
  const { host } = desk;
  const { scene } = host;
  const layer = new Layer(host);
  const steps = vents.map((vent) => loop.findIndex(([x, y]) => x === vent[0] && y === vent[1]));
  let ready = false;
  let time = 0;
  let next = 0;
  let turn = 0;
  let aimAt = 0;
  /** 솟는 중인 방울. from은 작은 방울이 오르기 시작한 때 */
  let one: { vent: number; from: number; image: Image | null; ticked: number } | null = null;
  /** 무리를 가둔 방울과 풀리는 때 */
  let cage: { image: Image; until: number } | null = null;

  for (const size of [3, 5]) beadArt(scene, size);
  void ensureSprites([...BUBBLE, 'ruin/ab-vent']).then(() => {
    if (layer.dead) return;
    for (const [x, y] of vents) {
      layer.put(host.texture('ruin/ab-vent'), () => ({ x: x + 0.5, y: y + 0.5 }), (image) => {
        const at = layer.ground(x + 0.5, y + 0.5);
        image.setPosition(Math.round(at.x), Math.round(at.y));
      }).setDepth(DEPTH_FLOOR);
    }
    ready = true;
  });

  const middle = (i: number): Pt => ({ x: vents[i][0] + 0.5, y: vents[i][1] + 0.5 });
  const foeAt = () => {
    const spot = desk.spot();
    return spot ? (desk.mobs()?.trail(spot, 0) ?? null) : null;
  };
  /** 무리가 지금부터 그 틈에 닿기까지(ms) */
  const until = (i: number) => {
    const spot = desk.spot();
    const ahead = spot && desk.mobs()?.trail(spot, 0);
    if (!ahead) return Infinity;
    let best = Infinity;
    for (let k = 0; k < loop.length; k++) {
      const a = loop[k];
      const b = loop[(k + 1) % loop.length];
      const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const t = Math.hypot(ahead.x - a[0], ahead.y - a[1]) / long;
      const off = Math.hypot(a[0] + (b[0] - a[0]) * t - ahead.x, a[1] + (b[1] - a[1]) * t - ahead.y);
      if (t > 1.001 || off > 0.02) continue;
      best = Math.min(best, (((steps[i] - k - t) % loop.length) + loop.length) % loop.length);
    }
    return best * WALK_MS;
  };
  /** 사람(나와 동료)이 그 틈에 서 있는지 */
  const stood = (i: number) => {
    const { x, y } = middle(i);
    return [host.at(), ...host.mates().map(({ avatar }) => avatar.position())].some((p) => Math.hypot(p.x + 0.5 - x, p.y + 0.5 - y) < 0.7);
  };
  const pick = (now: number) => {
    // 노리는 때가 되면 무리가 곧 지날 틈에서, 아니면 무리가 없을 틈에서 솟는다.
    const mid = HINT_MS + SWELL_MS * 0.55;
    if (now >= aimAt) {
      const line = vents.map((_, i) => ({ i, ms: until(i) })).filter(({ ms }) => ms >= mid).sort((a, b) => a.ms - b.ms);
      const [first] = line;
      if (first && first.ms - mid < HINT_MS + SWELL_MS + RISE_MS + VENT_GAP_MS) {
        if (first.ms - mid > 60) return;
        return begin(first.i, now);
      }
    }
    for (let n = 0; n < vents.length; n++) {
      const i = (turn + n) % vents.length;
      const ms = until(i);
      const off = Math.min(Math.abs(ms - mid), loop.length * WALK_MS - Math.abs(ms - mid));
      if (off < VENT_CLEAR * WALK_MS) continue;
      turn = i + 1;
      return begin(i, now);
    }
  };
  const begin = (vent: number, now: number) => {
    one = { vent, from: now, image: null, ticked: 0 };
  };
  const place = (image: Image, at: Pt, up: number) => {
    const p = layer.ground(at.x, at.y);
    image.setPosition(Math.round(p.x), Math.round(p.y - up));
  };
  const swell = (now: number) => {
    if (!one) return;
    const past = now - one.from;
    const at = middle(one.vent);
    if (past < HINT_MS) {
      // 솟을 자리에서 작은 방울이 점점 잦게 오른다.
      if (now - one.ticked > 190 - 90 * (past / HINT_MS)) {
        one.ticked = now;
        bead(layer, at.x + (Math.random() - 0.5) * 0.5, at.y + (Math.random() - 0.5) * 0.5, { size: Math.random() < 0.4 ? 5 : 3, rise: 22 + Math.random() * 18, ms: 620 });
      }
      return;
    }
    if (!one.image) {
      const mine = one;
      mine.image = layer.put(host.texture(BUBBLE[1]), () => at, () => undefined).setDepth(depthOf(...vents[mine.vent]) + 2).setScale(0.2).setAlpha(0.9);
      sound.play('run_bubble', { at: { x: vents[mine.vent][0], y: vents[mine.vent][1] } });
    }
    const { image } = one;
    const t = past - HINT_MS;
    if (t < SWELL_MS) {
      const k = smooth(t / SWELL_MS);
      image!.setScale(0.25 + 0.75 * k);
      place(image!, at, BUBBLE_UP * k * 0.85);
      const foe = foeAt();
      const [mobs, spot] = [desk.mobs(), desk.spot()];
      if (k > 0.3 && foe && mobs && spot && !cage && !desk.held() && Math.hypot(foe.x + 0.5 - at.x, foe.y + 0.5 - at.y) < CATCH && mobs.trap(spot)) {
        image!.setTexture(host.texture(BUBBLE[0]), '__BASE').setScale(1).setAlpha(1);
        cage = { image: image!, until: now + HOLD_MS };
        one = null;
        next = now + HOLD_MS + VENT_GAP_MS;
        sound.play('run_trap');
        for (let i = 0; i < 4; i++) bead(layer, at.x + (Math.random() - 0.5) * 0.8, at.y + (Math.random() - 0.5) * 0.8, { size: i % 2 ? 5 : 3, up: 10, rise: 40, ms: 800, late: i * 90 });
      }
      return;
    }
    // 사람이 서 있으면 머리 위로 비켜 올라가 터진다.
    const top = stood(one.vent) ? HEAD_UP : RISE_UP;
    const k = (t - SWELL_MS) / RISE_MS;
    const up = BUBBLE_UP * 0.85 + RISE_UP * k * (0.5 + 0.5 * k);
    if (image!.texture.key !== host.texture(BUBBLE[0])) image!.setTexture(host.texture(BUBBLE[0]), '__BASE').setScale(0.92);
    keepDepth(image!, DEPTH_OVER - 2);
    place(image!, at, up);
    if (!calm()) image!.setX(image!.x + Math.round(Math.sin(t / 240) * 2));
    if (up < BUBBLE_UP * 0.85 + top) return;
    sound.play('run_pop', { at: { x: vents[one.vent][0], y: vents[one.vent][1] } });
    burst(layer, image!);
    one = null;
    next = now + VENT_GAP_MS;
  };
  const wrap = () => {
    const spot = desk.spot();
    const body = spot && desk.mobs()?.imageOf(spot);
    if (!cage || !body) return;
    cage.image.setPosition(body.x, body.y - body.height / 2 + 1);
    const depth = body.depth + 0.1;
    if (cage.image.depth !== depth) cage.image.setDepth(depth);
  };
  const free = (now: number, met = false) => {
    if (!cage) return;
    const spot = desk.spot();
    sound.play('run_pop');
    burst(layer, cage.image);
    cage = null;
    aimAt = now + AIM_AGAIN_MS;
    if (spot) desk.mobs()?.release(spot);
    if (met) one = null;
  };

  return {
    update: (now) => {
      time = now;
      if (!ready) return;
      if (!aimAt) {
        aimAt = now + AIM_FIRST_MS;
        next = now + 500;
      }
      if (cage) {
        if (now >= cage.until && !desk.held()) free(now);
        else wrap();
        return;
      }
      if (one) return swell(now);
      if (now >= next && !desk.held() && foeAt()) pick(now);
    },
    meet: () => {
      const [mobs, spot] = [desk.mobs(), desk.spot()];
      if (!cage || !mobs || !spot) return null;
      free(time, true);
      sound.play('trip_wake');
      mobs.stagger(spot);
      return 'bubble';
    },
    destroy: () => layer.destroy(),
  };
}

// ── 소라가 부른 고래 ──
/** 고래의 그림자가 맵 끝에서 끝까지 가는 때, 강적이 넘어지는 때(run_conch의 때), 넘어져 있는 때, 조작이 돌아오는 때(ms) */
const WHALE_MS = [1350, 5000] as const;
const FALL_AT_MS = 3400;
const DOWN_MS = 1000;
const CONCH_MS = 4300;
/** 화면이 강적 쪽으로 돌아보는 때(ms) */
const TURN_MS = 700;
/** 고래의 몸길이(칸)와 꼬리를 젓는 장수, 한 장이 머무는 때(ms) */
const WHALE = 10.5;
const WHALE_FRAMES = 8;
const WHALE_STEP_MS = 150;
const WHALE_ALPHA = 0.74;

/** 바닥에 드리운 고래의 그림자를 위에서 본 꼴: 머리가 +x다. 몸과 지느러미를 칸 좌표로 그리고 화면의 2:1로 눕힌다. heading은 화면에서 (gx, gy) 가운데 어느 쪽으로 가는지 */
function whaleArt(scene: Scene, heading: 0 | 1 | 2 | 3) {
  const key = `abyss-whale-${heading}`;
  const w = Math.ceil(WHALE * 16 * 1.75);
  const h = Math.ceil(w / 2);
  paint(scene, key, w * WHALE_FRAMES, h, (g) => {
    const turn = (heading * Math.PI) / 2;
    /** 몸, 꼬리, 가슴지느러미를 저마다 한 꼴로. 겹친 데가 비지 않게 따로 칠한다 */
    const shapes = (beat: number) => {
      const curve = (points: readonly (readonly [number, number])[]) => {
        const path = new Path2D();
        const line = points.map(([px, py]) => {
          // 몸이 물결처럼 아주 조금 휜다.
          const [x, y] = [px * WHALE, (py + 0.012 * Math.sin(beat - px * 5) * (0.5 - px)) * WHALE];
          const [u, v] = [x * Math.cos(turn) - y * Math.sin(turn), x * Math.sin(turn) + y * Math.cos(turn)];
          return [(u - v) * 16, (u + v) * 8];
        });
        line.forEach(([x, y], i) => {
          const [nx, ny] = line[(i + 1) % line.length];
          if (!i) path.moveTo((line[line.length - 1][0] + x) / 2, (line[line.length - 1][1] + y) / 2);
          path.quadraticCurveTo(x, y, (x + nx) / 2, (y + ny) / 2);
        });
        path.closePath();
        return path;
      };
      // 꼬리는 위아래로 젓기 때문에 위에서 보면 길어졌다 짧아진다.
      const tail = -0.4 - 0.02 * Math.cos(beat);
      const wide = 0.17 + 0.02 * Math.cos(beat);
      const back = [[0.4, 0.125], [0.24, 0.152], [0.06, 0.135], [-0.12, 0.08], [-0.27, 0.034]] as const;
      const sweep = 0.02 * Math.sin(beat + 0.6);
      return [
        curve([[0.5, 0], [0.49, 0.075], ...back, [tail, 0.016], [tail, -0.016], ...[...back].reverse().map(([x, y]) => [x, -y] as const), [0.49, -0.075]]),
        // 초승달처럼 벌어진 꼬리지느러미
        curve([[tail + 0.06, 0], [tail + 0.02, 0.06], [tail - 0.03, wide * 0.8], [tail - 0.1, wide + 0.02], [tail - 0.09, wide * 0.7], [tail - 0.075, 0.05], [tail - 0.045, 0], [tail - 0.075, -0.05], [tail - 0.09, -wide * 0.7], [tail - 0.1, -wide - 0.02], [tail - 0.03, -wide * 0.8], [tail + 0.02, -0.06]]),
        // 가슴지느러미: 앞쪽에서 노처럼 비스듬히 뒤로 젖혀지고 느리게 젓는다.
        ...[-1, 1].map((side) => curve([[0.27, side * 0.1], [0.25, side * 0.17], [0.17 + sweep, side * 0.25], [0.09 + sweep * 1.6, side * 0.285], [0.07 + sweep * 1.4, side * 0.26], [0.1 + sweep, side * 0.19], [0.15, side * 0.1]])),
      ];
    };
    for (let f = 0; f < WHALE_FRAMES; f++) {
      const all = shapes((f / WHALE_FRAMES) * Math.PI * 2);
      g.setTransform(1, 0, 0, 1, (f + 0.5) * w, h / 2);
      g.lineJoin = 'round';
      // 번진 가장자리와, 어두운 바닥에서도 꼴이 읽히게 윤곽을 따라 어린 물빛 한 줄
      for (const [wide, color] of [[9, 'rgba(1,12,18,.2)'], [3, 'rgba(120,186,172,.42)']] as const) {
        g.strokeStyle = color;
        g.lineWidth = wide;
        for (const path of all) g.stroke(path);
      }
      g.fillStyle = '#010c12';
      for (const path of all) g.fill(path);
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
  });
  const texture = scene.textures.get(key);
  if (!texture.has('0')) for (let f = 0; f < WHALE_FRAMES; f++) texture.add(`${f}`, 0, f * w, 0, w, h);
  return key;
}
/** 물살에 쓸리는 모래 한 줄기 */
const sandArt = (scene: Scene) =>
  paint(scene, 'abyss-sand', 34, 5, (g) => {
    for (const [y, x, w, k] of [[0, 14, 12, 0.35], [1, 6, 24, 0.6], [2, 0, 34, 0.9], [3, 9, 20, 0.55], [4, 17, 8, 0.3]]) {
      const light = g.createLinearGradient(x, 0, x + w, 0);
      light.addColorStop(0, 'rgba(214,222,188,0)');
      light.addColorStop(0.7, `rgba(214,222,188,${k})`);
      light.addColorStop(1, 'rgba(214,222,188,0)');
      g.fillStyle = light;
      g.fillRect(x, y, w, 1);
    }
  });

function conchOn(desk: TrickDesk, conch: Spots<'conch'>): Trick {
  const { host, fx, spots } = desk;
  const { scene } = host;
  const layer = new Layer(host);
  const look = peek(desk);
  const [x, y] = conch.at;
  const middle = { x: x + 1, y: y + 1 };
  const foe = { x: conch.hit[0] + 0.5, y: conch.hit[1] + 0.5 };
  const [from, to] = [conch.shadow[0], conch.shadow[conch.shadow.length - 1]].map(([a, b]) => ({ x: a + 0.5, y: b + 0.5 }));
  const way = { x: Math.sign(to.x - from.x), y: Math.sign(to.y - from.y) };
  /** 물살이 가는 쪽이 지금 화면에서 몇 번 돌린 것인지 */
  const heading = () => {
    const [a, b] = [gridToWorld(0, 0), gridToWorld(way.x, way.y)];
    const [dx, dy] = [b.x - a.x, b.y - a.y];
    return (dx > 0 ? (dy > 0 ? 0 : 3) : dy > 0 ? 1 : 2) as 0 | 1 | 2 | 3;
  };
  let used = false;
  let struck = false;
  /** 고래가 지나가는 동안 화면이 강적 쪽을 보는지와 돌아본 정도(0~1) */
  let watching = false;
  let turned = 0;
  // 그림은 들어설 때 미리 그려 두어 부는 순간에 끊기지 않는다.
  whaleArt(scene, heading());
  sandArt(scene);

  const blow = async () => {
    if (used) return;
    used = true;
    desk.hold(true);
    host.halt();
    const me = host.tile();
    host.face(Math.sign(Math.round(middle.x - me.x - 0.5)), Math.sign(Math.round(middle.y - me.y - 0.5)));
    const t0 = performance.now();
    const past = () => performance.now() - t0;
    sound.play('run_conch');
    watching = true;
    const prop = host.prop(x, y);
    if (prop) void fx.shake(prop, 6, 1100, 1);
    for (let i = 0; i < 9; i++) bead(layer, middle.x + (Math.random() - 0.5) * 0.9, middle.y + 0.4, { size: i % 3 ? 3 : 5, up: 26 + Math.random() * 14, rise: 34, ms: 900, late: i * 120, depth: DEPTH_OVER });

    const kelps = hillMap(host.map() as HillMapId).trees.flatMap(({ sprite, x: a, y: b }) => {
      const image = /ab-(kelp|grass|fan)/.test(sprite) ? host.tree(a, b) : undefined;
      return image ? [{ image, late: (a - from.x) * way.x + (b - from.y) * way.y }] : [];
    });
    const at = { ...from };
    let frame = '0';
    const whale = layer.put(whaleArt(scene, heading()), () => at, (image) => {
      const key = whaleArt(scene, heading());
      if (image.texture.key !== key) image.setTexture(key);
      if (image.frame.name !== frame) image.setFrame(frame, false, false);
      const p = gridToWorld(at.x, at.y);
      image.setPosition(Math.round(p.x), Math.round(p.y));
    }).setDepth(DEPTH_SHADE).setAlpha(WHALE_ALPHA);
    const long = Math.hypot(to.x - from.x, to.y - from.y);
    const pace = (WHALE_MS[1] - WHALE_MS[0]) / long;
    const swim = { t: 0 };
    void layer.tween({
      targets: swim,
      t: 1,
      delay: WHALE_MS[0],
      duration: WHALE_MS[1] - WHALE_MS[0],
      onUpdate: () => {
        at.x = from.x + (to.x - from.x) * swim.t;
        at.y = from.y + (to.y - from.y) * swim.t;
        frame = `${Math.floor(past() / WHALE_STEP_MS) % WHALE_FRAMES}`;
        if (whale.active) layer.redo(whale);
      },
    }).then(() => layer.drop(whale));

    // 뒤따르는 물살: 해초가 가는 쪽으로 누웠다가 일어나고, 모래가 쓸려 간다.
    const side = () => ([0, 3].includes(heading()) ? 1 : -1);
    const WAKE = WHALE_MS[0] + 420;
    if (!calm())
      for (const { image, late } of kelps) {
        const lean = side() * (11 + Math.random() * 6);
        scene.tweens.chain({ targets: image, tweens: [{ angle: lean, delay: WAKE + late * pace, duration: 420, ease: 'Sine.easeOut' }, { angle: lean * 0.6, duration: 420, ease: 'Sine.easeInOut' }, { angle: 0, duration: 900, ease: 'Sine.easeInOut' }] });
      }
    for (let i = 0; i < 40; i++) {
      const start = { x: foe.x - way.x * (7 - Math.random() * 13), y: foe.y - way.y * (7 - Math.random() * 13) };
      const off = (Math.random() - 0.5) * 6;
      start.x += way.y * off;
      start.y += way.x * off;
      const late = WAKE + ((start.x - from.x) * way.x + (start.y - from.y) * way.y) * pace;
      scene.time.delayedCall(late, () => {
        if (!desk.alive() || !host.world().isWalkable(Math.floor(start.x), Math.floor(start.y))) return;
        const p = layer.ground(start.x, start.y);
        const [a, b] = [gridToWorld(0, 0), gridToWorld(way.x, way.y)];
        const grain = scene.add.image(p.x, p.y - 3 - Math.random() * 8, sandArt(scene)).setRotation(Math.atan2(b.y - a.y, b.x - a.x)).setDepth(DEPTH_SHADE - 1).setAlpha(0);
        layer.keep(grain);
        const run = 3 + Math.random() * 1.6;
        scene.tweens.add({ targets: grain, x: grain.x + (b.x - a.x) * run, y: grain.y + (b.y - a.y) * run, duration: 620, ease: 'Sine.easeOut' });
        scene.tweens.chain({ targets: grain, tweens: [{ alpha: 0.85, duration: 140 }, { alpha: 0, duration: 480 }], onComplete: () => layer.drop(grain) });
      });
    }
    await nap(FALL_AT_MS - past());
    if (!desk.alive()) return;
    knock(side());
    await nap(CONCH_MS - past());
    watching = false;
    if (desk.alive()) desk.hold(false);
  };
  /** 물살에 밀려 가는 쪽으로 넘어졌다가 일어난다 */
  const knock = (side: number) => {
    const [mobs, spot] = [desk.mobs(), desk.spot()];
    const image = mobs && spot ? mobs.imageOf(spot) : null;
    if (!mobs || !spot || !image) return;
    struck = true;
    if (!calm()) host.shake(200, 0.005);
    const body = mobs.bodyOf(spot);
    if (body) fx.hurt({ x: body.x, y: body.top - 34 }, 1, 0.9);
    fx.dust(foe.x, foe.y, 6, 1.6);
    scene.tweens.killTweensOf(image);
    // 서 있는 것은 옆으로 눕고, 몸이 긴 물고기는 배를 보이며 뒤집힌다. 넘어져 있는 동안에는 숨쉬는 움직임과 닿기를 멈춘다.
    const { x: baseX, y: baseY, width, height, flipX } = image;
    const flat = width > height * 0.85;
    const down = flat ? { angle: flipX ? 38 : -38, scaleY: -0.92, y: baseY - height * 0.36 } : { angle: side * 78, scaleY: 1, y: baseY - width * 0.42 };
    mobs.hold(spot, true);
    image.setOrigin(0.5, 0.5).setPosition(baseX, baseY - height / 2).setAlpha(1).setScale(1);
    scene.tweens.chain({
      targets: image,
      tweens: [
        { ...down, x: baseX + side * 12, duration: 280, ease: 'Quad.easeIn' },
        { y: down.y - 5, duration: 110, ease: 'Quad.easeOut' },
        { y: down.y, duration: 110, ease: 'Quad.easeIn' },
        { angle: 0, scaleY: 1, x: baseX, y: baseY - height / 2, delay: DOWN_MS, duration: 380, ease: 'Sine.easeInOut' },
      ],
      onComplete: () => {
        if (!desk.alive()) return;
        image.setOrigin(0.5, 1);
        mobs.hold(spot, false);
        mobs.redraw();
      },
    });
  };
  const cells = [0, 1].flatMap((j) => [0, 1].map((i): Cell => [x + i, y + j]));
  desk.use('run-conch', '불기 · 소라', cells, conch.stand, () => !used, () => void blow());

  return {
    update: (_, passed) => {
      look?.update();
      const goal = watching ? 1 : 0;
      if (turned !== goal) turned = goal ? Math.min(1, turned + passed / TURN_MS) : Math.max(0, turned - passed / TURN_MS);
    },
    meet: () => (struck ? 'conch' : null),
    // 불기 전에는 소라와 강적을, 부는 동안에는 고래가 지나갈 자리를 담는다.
    focus: () => {
      if (look && look.gaze() > 0.5) return middle;
      return used ? foe : { x: (middle.x + spots.foe!.at[0] + 0.5) / 2, y: (middle.y + spots.foe!.at[1] + 0.5) / 2 };
    },
    gaze: () => Math.max(look?.gaze() ?? 0, smooth(turned)),
    destroy: () => layer.destroy(),
  };
}

// ── 턱 끝에서 가라앉기 ──
/** 가라앉는 때와 물방울을 타고 오르는 때, 끝에 멈춰 선 뒤 떠나기까지(ms) */
const SINK_MS = 1950;
const LIFT_MS = 1300;
const READY_MS = 160;

function sinkOn(desk: TrickDesk, sink: Spots<'sink'>): Trick {
  const { host, spots } = desk;
  const world = host.world();
  const layer = new Layer(host);
  const look = peek(desk);
  const keyOf = (x: number, y: number) => x * 1000 + y;
  /** 그 칸에서 걸어서 닿는 칸들 */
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
    return seen;
  };
  /** 떠나는 칸들(위, 아래)과 내리는 칸들 */
  const leave = [sink.edge, sink.up] as const;
  const land = [sink.land, sink.edge] as const;
  const floors = [reach(sink.edge[0]), reach(sink.land[0])] as const;
  /** 칸이 위(0)인지 아래(1)인지. 막힌 칸은 이웃으로 보고, 어느 쪽도 아니면 -1 */
  const floorOf = ({ x, y }: Tile) => {
    const own = floors.findIndex((floor) => floor.has(keyOf(x, y)));
    if (own >= 0) return own;
    return floors.findIndex((floor) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => floor.has(keyOf(x + dx, y + dy))));
  };
  const far = (t: Tile, [x, y]: Cell) => Math.hypot(t.x - x, t.y - y);
  const nearest = (cells: readonly Cell[], t: Tile) => [...cells].sort((a, b) => far(t, a) - far(t, b))[0];

  let riding = false;
  let want: Tile | null = null;
  /** 막 내려선 칸. 한 번 벗어나야 다시 떠난다 */
  let stood: Cell | null = null;
  let since = 0;
  let beadAt = 0;
  let ball: Image | null = null;

  void ensureSprites([...BUBBLE, 'ruin/ab-vent']).then(() => {
    if (layer.dead) return;
    // 물방울이 솟는 틈
    for (const [x, y] of sink.up)
      layer.put(host.texture('ruin/ab-vent'), () => ({ x: x + 0.5, y: y + 0.5 }), (image) => {
        const at = layer.ground(x + 0.5, y + 0.5);
        image.setPosition(Math.round(at.x), Math.round(at.y));
      }).setDepth(DEPTH_FLOOR);
  });
  const wrap = () => {
    const body = host.figure();
    ball?.setPosition(Math.round(body.x), Math.round(body.y - 19)).setDepth(body.depth + 0.2);
  };
  const go = (floor: 0 | 1, here: Cell) => {
    const to = nearest(land[floor], { x: here[0], y: here[1] });
    riding = true;
    desk.hold(true);
    host.halt();
    sound.play(floor ? 'run_rise' : 'run_sink');
    const [x, y] = [here[0] + 0.5, here[1] + 0.5];
    for (let i = 0; i < 5; i++) bead(layer, x + (Math.random() - 0.5) * 0.7, y + (Math.random() - 0.5) * 0.7, { size: i % 2 ? 3 : 5, rise: 34, ms: 800, late: i * 70 });
    host.drift({ x: to[0], y: to[1] }, floor ? LIFT_MS : SINK_MS);
    if (floor) {
      ball = host.scene.add.image(0, 0, host.texture(BUBBLE[0])).setScale(0.86).setAlpha(0.95);
      layer.keep(ball);
      wrap();
    }
  };

  return {
    update: (now) => {
      look?.update();
      const body = host.body();
      if (riding) {
        if (body.gliding) {
          if (ball) wrap();
          else if (now > beadAt) {
            // 가라앉는 몸에서 작은 방울이 오른다.
            beadAt = now + 170;
            const { x, y } = host.at();
            bead(layer, x + 0.5 + (Math.random() - 0.5) * 0.4, y + 0.5, { size: Math.random() < 0.3 ? 5 : 3, up: 24 + Math.random() * 14, rise: 30, ms: 800, depth: DEPTH_OVER });
          }
          return;
        }
        riding = false;
        if (ball) {
          sound.play('run_pop');
          burst(layer, ball);
          ball = null;
        }
        const { x, y } = host.tile();
        stood = [x, y];
        desk.hold(false);
        const goal = want;
        want = null;
        if (goal && !isAt(goal, stood)) host.walkTo(goal);
        return;
      }
      const tile = host.tile();
      if (stood && !isAt(tile, stood)) stood = null;
      const floor = leave.findIndex((cells) => cells.some((cell) => isAt(tile, cell)));
      if (floor < 0 || body.moving) {
        since = now;
        return;
      }
      if (!body.ready || desk.held() || !host.free()) return;
      const called = want !== null && floorOf(want) !== floor;
      if (!called && (stood || now - since < READY_MS)) return;
      go(floor as 0 | 1, [tile.x, tile.y]);
    },
    via: (to) => {
      if (!to) {
        want = null;
        return null;
      }
      const goal = floorOf(to);
      if (riding) {
        if (goal >= 0) want = to;
        return host.tile();
      }
      const mine = floorOf(host.tile());
      if (goal < 0 || mine < 0 || goal === mine) {
        want = null;
        return null;
      }
      want = to;
      const [x, y] = nearest(leave[mine], host.tile());
      return { x, y };
    },
    get waiting() {
      return riding || want !== null;
    },
    lucky: () => true,
    // 가라앉기 전에는 아래의 상자들을 함께 담는다.
    focus: () => {
      if (floorOf(host.tile()) === 1) return null;
      const boxes = spots.chests!.map(({ at }) => at);
      return { x: boxes.reduce((sum, [x]) => sum + x + 0.5, 0) / boxes.length, y: boxes.reduce((sum, [, y]) => sum + y + 0.5, 0) / boxes.length };
    },
    gaze: () => look?.gaze() ?? 0,
    destroy: () => layer.destroy(),
  };
}

// ── 상자인 척하는 문어 ──
/** 처음 꿈틀하기까지와 그 뒤의 사이(ms) */
const TWITCH_FIRST_MS = 1900;
const TWITCH_MS = [4000, 6000] as const;
/** 드러난 채 머무는 때, 먹물을 뿜은 뒤 헤엄치기까지, 한 번 젓는 때(run_squirt의 때), 젓는 번수(ms) */
const SHOWN_MS = 420;
const SWIM_FROM_MS = 280;
const STROKE_MS = 230;
const STROKES = 4;
const FLEE_UP = 190;
const OCTO = { sit: 'ruin/ab-octo-sit', start: 'ruin/ab-octo-start', push: 'ruin/ab-octo-push', a: 'ruin/ab-octo-swim-a', b: 'ruin/ab-octo-swim-b', arm: 'ruin/ab-octo-arm' } as const satisfies Record<string, SpriteName>;

/** 먹물 한 덩이: 가장자리가 두 단계로 번진 둥근 얼룩 */
const inkArt = (scene: Scene) =>
  paint(scene, 'abyss-ink', 34, 26, (g) => {
    for (let y = 0; y < 26; y++)
      for (let x = 0; x < 34; x++) {
        const [dx, dy] = [(x + 0.5 - 17) / 17, (y + 0.5 - 13) / 13];
        const far = Math.hypot(dx, dy) * (1 + 0.13 * Math.sin(Math.atan2(dy, dx) * 5 + 1) + 0.07 * Math.sin(Math.atan2(dy, dx) * 9));
        if (far > 1) continue;
        g.fillStyle = far > 0.84 ? 'rgba(12,16,26,.35)' : far > 0.64 ? 'rgba(10,14,24,.68)' : 'rgba(8,11,20,.88)';
        g.fillRect(x, y, 1, 1);
      }
  });

function mimicOn(desk: TrickDesk, chests: Spots<'chests'>): Trick {
  const { host, fx } = desk;
  const { scene } = host;
  const layer = new Layer(host);
  const real = Math.floor(Math.random() * chests.length);
  const [cx, cy] = chests[real].at;
  let next = 0;
  let chosen = false;
  const ready = ensureSprites(Object.values(OCTO));
  void ready.then(() => Object.values(OCTO).forEach((name) => host.texture(name)));
  inkArt(scene);

  const lid = (i: number, open: () => void, quiet: boolean) => {
    open();
    let n = 0;
    chests.forEach(({ at }, k) => {
      const prop = k === i ? undefined : host.prop(...at);
      if (!prop) return;
      if (quiet) return fx.chain(prop, ...at, true);
      scene.time.delayedCall(450 + 100 * n++, () => {
        if (!desk.alive()) return;
        sound.play('run_chain');
        fx.chain(prop, ...at);
      });
    });
  };
  if (desk.opened) return { choose: (i, open) => lid(i, open, true), destroy: () => layer.destroy() };

  const boxOf = (images: readonly Image[]) => ({
    left: Math.min(...images.map((image) => image.x)),
    top: Math.min(...images.map((image) => image.y)),
    depth: Math.max(...images.map((image) => image.depth)),
  });
  /** 뚜껑이 들썩이거나, 다리 끝이 뚜껑 옆으로 잠깐 비친다 */
  const twitch = () => {
    const prop = host.prop(cx, cy);
    if (!prop) return;
    sound.play('run_twitch', { at: { x: cx, y: cy } });
    if (!calm() && Math.random() < 0.5) return void fx.shake(prop, 2, 260, 1);
    const at = layer.ground(cx + 0.5, cy + 0.5);
    const right = Math.random() < 0.5 ? 1 : -1;
    const arm = scene.add.image(Math.round(at.x + right * 13 * CHEST_BIG), Math.round(at.y - 1), host.texture(OCTO.arm)).setOrigin(0.5, 1).setFlipX(right < 0).setDepth(boxOf(prop.images()).depth - 0.05).setScale(0.8 * CHEST_BIG, 0.1).setAlpha(0);
    layer.keep(arm);
    scene.tweens.chain({ targets: arm, tweens: [{ scaleY: 0.8 * CHEST_BIG, alpha: 1, duration: 200, ease: 'Sine.easeOut' }, { angle: right * 7, duration: 190 }, { angle: 0, duration: 170 }, { scaleY: 0.1, alpha: 0, duration: 190, ease: 'Sine.easeIn' }], onComplete: () => layer.drop(arm) });
  };
  /** 문어가 드러나 먹물을 뿜고 물 위로 달아난다 */
  const flee = async () => {
    await ready;
    if (!desk.alive()) return;
    const at = layer.ground(cx + 0.5, cy + 0.5);
    const prop = host.prop(cx, cy);
    const box = prop && boxOf(prop.images());
    const depth = (box?.depth ?? depthOf(cx, cy)) + 0.2;
    prop?.art(null);
    const foot = { x: Math.round(at.x), y: Math.round(at.y + 10) };
    const octo = scene.add.image(foot.x, foot.y, host.texture(OCTO.sit)).setOrigin(0.5, 1).setDepth(depth);
    layer.keep(octo);
    const wear = (name: SpriteName) => octo.active && octo.setTexture(host.texture(name), '__BASE');
    if (!calm()) scene.tweens.add({ targets: octo, scaleX: { from: 0.94, to: 1 }, scaleY: { from: 1.07, to: 1 }, duration: 180, ease: 'Back.easeOut' });
    await nap(SHOWN_MS);
    if (!desk.alive()) return;
    wear(OCTO.start);
    sound.play('run_squirt');
    // 먹물은 상자 둘레에만 퍼진다.
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.3;
      const blot = scene.add.image(foot.x, foot.y - 14, inkArt(scene)).setScale(0.25).setAlpha(0).setDepth(depth + 0.1 + i * 0.001);
      layer.keep(blot);
      scene.tweens.add({ targets: blot, x: foot.x + Math.cos(a) * (15 + (i % 3) * 5), y: foot.y - 14 + Math.sin(a) * (9 + (i % 2) * 4), scale: 0.75 + (i % 3) * 0.16, delay: 50, duration: 420, ease: 'Quad.easeOut' });
      scene.tweens.chain({ targets: blot, tweens: [{ alpha: 0.86, delay: 50, duration: 90 }, { alpha: 0.7, duration: 420 }, { alpha: 0, duration: 620, ease: 'Sine.easeIn' }], onComplete: () => layer.drop(blot) });
    }
    await nap(SWIM_FROM_MS);
    if (!desk.alive()) return;
    octo.setDepth(DEPTH_OVER);
    wear(OCTO.push);
    const swim = { t: 0 };
    let last = -1;
    void layer.tween({
      targets: swim,
      t: 1,
      duration: STROKE_MS * STROKES,
      onUpdate: () => {
        if (!octo.active) return;
        // 저을 때마다 훌쩍 오르고, 다리를 펼 때 느려진다.
        const n = Math.min(STROKES - 1, Math.floor(swim.t * STROKES));
        const k = clamp(swim.t * STROKES - n);
        const up = (n + 1 - (1 - k) ** 2) / STROKES;
        octo.setPosition(Math.round(foot.x + up * 26), Math.round(foot.y - FLEE_UP * up));
        octo.setAlpha(clamp((1 - swim.t) * 3.2));
        const pose = n * 2 + (k > 0.55 ? 1 : 0);
        if (pose === last) return;
        last = pose;
        wear(pose === 0 ? OCTO.push : pose % 2 ? OCTO.b : OCTO.a);
        bead(layer, cx + 0.5 + Math.random() * 0.4, cy + 0.5, { up: FLEE_UP * up * 0.8 + 8, rise: 18, ms: 520, depth: DEPTH_OVER - 1 });
      },
    }).then(() => layer.drop(octo));
    await nap(STROKE_MS * 1.5);
  };

  return {
    update: (now) => {
      if (chosen || desk.held()) return;
      if (!next) next = now + TWITCH_FIRST_MS;
      if (now < next) return;
      next = now + TWITCH_MS[0] + Math.random() * (TWITCH_MS[1] - TWITCH_MS[0]);
      twitch();
    },
    lucky: (i) => i === real,
    press: (i) => {
      const prop = host.prop(...chests[i].at);
      if (prop) void fx.shake(prop, 2, 240, 1);
    },
    choose: async (i, open, quiet) => {
      chosen = true;
      if (i === real && !quiet) await flee();
      if (desk.alive()) lid(i, open, quiet);
    },
    destroy: () => layer.destroy(),
  };
}

/** 가라앉은 도시의 기믹 */
export const ABYSS_TRICKS: LandTricks = {
  make(desk) {
    const { kind, name, spots } = desk;
    if (kind === 'fight' && name === 'bubble' && spots.bubble) return bubbleOn(desk, spots.bubble);
    if (kind === 'elite' && name === 'conch' && spots.conch && spots.foe) return conchOn(desk, spots.conch);
    if (kind === 'boss' && spots.foe) return lordOn(desk);
    if (kind === 'chest' && spots.sink) return sinkOn(desk, spots.sink);
    if (kind === 'chest' && spots.chests) return mimicOn(desk, spots.chests);
    return null;
  },
  roam: ({ bubble }, name) => (bubble && name === 'bubble' ? { loop: { cells: bubble.loop, ms: WALK_MS } } : undefined),
};
