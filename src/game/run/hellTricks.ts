import type Phaser from 'phaser';
import type { SpriteName } from '../../art/sprites';
import { depthOf, gridToWorld, keepDepth } from '../../iso';
import { sound } from '../../sound/engine';
import { ASH_STEPS, dropAsh } from '../ashTextures';
import type { RunCell as Cell, RunSpots } from '../runMaps';
import type { Tile } from '../world';
import { Layer, paint } from './layer';
import { above, lordOn, peek } from './peek';
import type { LandTricks, Trick, TrickDesk } from './trick';

/**
 * 담으로 둘린 잿빛 도시의 작은 맵의 기믹 넷(2026-12-28): 말없이 지나가는 줄에 섞이기, 큰 저울에 추를 떨어뜨리기, 잠든 큰 개 앞을 살금살금 지나기, 연기가 눕는 쪽의 상자.
 * 그림은 들어설 때 한 번 그려 두고 자리와 진하기만 바꾼다. 자리는 한 점(px)이 바뀔 때만 고친다.
 */
type Image = Phaser.GameObjects.Image;
type Scene = Phaser.Scene;
type Pt = { x: number; y: number };
type Spots<K extends keyof RunSpots> = NonNullable<RunSpots[K]>;

const calm = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const nap = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const clamp = (t: number) => Math.max(0, Math.min(1, t));
const smooth = (t: number) => t * t * (3 - 2 * t);
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
/** 자리가 한 점이라도 바뀌었을 때만 옮긴다 */
const move = (image: Image, x: number, y: number) => {
  const [a, b] = [Math.round(x), Math.round(y)];
  if (image.x !== a || image.y !== b) image.setPosition(a, b);
};

/** 바닥에 붙는 빛과 그림자(사람과 물건 아래) */
const DEPTH_FLOOR = 0.7;

// ── 말없이 지나가는 줄 ──
/** 한 무리의 수, 앞뒤 사이(칸), 되풀이되는 길이(칸), 한 칸을 걷는 때(ms) */
const MARCH_N = 7;
const MARCH_GAP = 1.5;
const MARCH_LOOP = 13;
const MARCH_MS = 700;
/** 두 끝에서 이만큼(칸)에 걸쳐 나타나고 사라진다 */
const MARCH_FADE = 1.3;
/** 이만큼(칸) 가까우면 줄에 섞인 것이고, 겹쳐 선 그림자는 옅어진다 */
const MARCH_NEAR = 1.45;
const MARCH_OVER = 0.6;
/** 빛깔이 물들고 돌아오는 때(ms). 줄을 가로지르기만 해서는 다 물들지 않는다 */
const ASH_ON_MS = 700;
const ASH_OFF_MS = 900;
/** 물들 사본을 하나씩 미리 굽는 사이(ms)와, 다 구운 뒤 늦게 온 동료나 펫이 있는지 보는 사이 */
const WARM_MS = 70;
const WARM_IDLE_MS = 1000;
/** run_march를 되풀이하는 사이(ms). 한 번에 그림 두 장을 넘긴다 */
const TREAD_MS = 950;
const MARCH_ART: SpriteName = 'ruin/hl-marchers';
const MARCH_CELL = { w: 32, h: 52, foot: 49 };

function marchOn(desk: TrickDesk, march: Spots<'march'>): Trick {
  const { host } = desk;
  const { scene } = host;
  const layer = new Layer(host);
  const key = host.texture(MARCH_ART);
  const sheet = scene.textures.get(key);
  const { w, h, foot } = MARCH_CELL;
  if (!sheet.has('0-0')) for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) sheet.add(`${r}-${c}`, 0, c * w, r * h, w, h);
  const [first, last] = [march.path[0], march.path[march.path.length - 1]];
  const long = Math.hypot(last[0] - first[0], last[1] - first[1]);
  const way = { x: (last[0] - first[0]) / long, y: (last[1] - first[1]) / long };
  const rounds = Math.ceil((long + 1) / MARCH_LOOP);
  const loop = rounds * MARCH_LOOP;
  /** 줄이 화면에서 뒷모습인지, 오른쪽으로 가는지 */
  let look = { back: false, right: false };
  const turned = () => {
    const [a, b] = [gridToWorld(0, 0), gridToWorld(way.x, way.y)];
    look = { back: b.y < a.y, right: b.x > a.x };
  };
  turned();
  host.onTurn(() => !layer.dead && turned());
  let went = loop - 2 + MARCH_LOOP;
  const men = Array.from({ length: rounds * MARCH_N }, (_, i) => {
    const lag = Math.floor(i / MARCH_N) * MARCH_LOOP + (i % MARCH_N) * MARCH_GAP;
    const at = { x: first[0], y: first[1] };
    const shadow = layer.put('jump-shadow', () => at, () => undefined).setScale(1.25, 1.2);
    const image = layer.put(key, () => at, () => undefined).setOrigin(0.5, foot / h);
    return { lag, at, p: 0, k: 0, beat: i % 2, image, shadow };
  });
  const place = () => {
    const step = went * MARCH_MS / TREAD_MS;
    const me = host.at();
    let near = false;
    for (const man of men) {
      const p = (((went - man.lag) % loop) + loop) % loop;
      const x = first[0] + way.x * p;
      const y = first[1] + way.y * p;
      man.at.x = first[0] + way.x * (p + 0.5);
      man.at.y = first[1] + way.y * (p + 0.5);
      const edge = clamp(Math.min(p, long - p) / MARCH_FADE);
      const ink = p <= long ? Math.round(edge * 10) / 10 : 0;
      man.p = p;
      man.k = ink;
      const shown = ink > 0;
      if (man.image.visible !== shown) {
        man.image.setVisible(shown);
        man.shadow.setVisible(shown);
      }
      if (!shown) continue;
      const distance = Math.hypot(x - me.x, y - me.y);
      if (ink > 0.4 && distance <= MARCH_NEAR) near = true;
      const alpha = distance < MARCH_OVER ? ink * 0.4 : ink;
      if (man.image.alpha !== alpha) {
        man.image.setAlpha(alpha);
        man.shadow.setAlpha(alpha * 0.8);
      }
      const ground = layer.ground(x + 0.5, y + 0.5);
      const beat = step * 2 + man.beat * 0.5;
      move(man.shadow, ground.x, ground.y);
      move(man.image, ground.x, ground.y + 3 - Math.round(Math.abs(Math.sin(beat * Math.PI * 0.5))));
      const frame = `${look.back ? 1 : 0}-${Math.floor(beat) & 3}`;
      if (man.image.frame.name !== frame) man.image.setFrame(frame, false, false);
      if (man.image.flipX !== look.right) man.image.setFlipX(look.right);
      // 앞뒤 사이가 반 칸의 배수라 줄 전체의 깊이가 한꺼번에 바뀐다(고칠 때마다 장면을 다시 줄 세우므로).
      const depth = depthOf(Math.round(x * 2) / 2, Math.round(y * 2) / 2);
      keepDepth(man.shadow, depth);
      keepDepth(man.image, depth + 0.7);
    }
    return near;
  };
  let ash = 0;
  let tone = 0;
  /** 다 물들었다가 아직 제 빛깔로 돌아오지 않았는지 */
  let ashen = false;
  let trod = 0;
  let warm = 0;
  place();
  return {
    update: (now, passed) => {
      went = (went + passed / MARCH_MS) % (loop * MARCH_MS);
      const near = place();
      ash = clamp(ash + (near ? passed / ASH_ON_MS : -passed / ASH_OFF_MS));
      ashen = ash >= 1 || (ashen && ash > 0);
      const step = Math.ceil(ash * ASH_STEPS);
      if (now >= warm) warm = now + (host.warmAsh() ? WARM_MS : WARM_IDLE_MS);
      if (step !== tone) {
        tone = step;
        host.ash(step);
      }
      if (now - trod >= TREAD_MS && host.free()) {
        trod = now;
        sound.play('run_march');
      }
    },
    get unseen() {
      return ashen;
    },
    meet: () => {
      if (!ashen || desk.name !== 'march') return null;
      const [mobs, foe] = [desk.mobs(), desk.spot()];
      sound.play('trip_wake');
      if (mobs && foe) mobs.flinch(foe);
      return 'march';
    },
    // 그림자를 누르면 그 바로 뒤를 따라 걷는다. 사라지면 그 자리에 선다.
    hit: (wx, wy) => {
      let best: (typeof men)[number] | null = null;
      for (const man of men) if (man.k > 0.2 && Math.abs(man.image.x - wx) <= 13 && wy <= man.image.y + 3 && wy >= man.image.y - 50 && (!best || man.image.depth > best.image.depth)) best = man;
      if (!best) return null;
      const lead = best;
      let from = lead.p;
      return (): Tile | undefined => {
        if (!lead.k || lead.p < from) return undefined;
        from = lead.p;
        const p = Math.max(0, Math.min(long, lead.p - MARCH_GAP / 2));
        return { x: Math.round(first[0] + way.x * p), y: Math.round(first[1] + way.y * p) };
      };
    },
    destroy: () => {
      host.ash(0);
      dropAsh(scene);
      layer.destroy();
    },
  };
}

// ── 큰 저울 ──
/** 축의 높이, 화면에서 축에서 팔 끝까지(px), 팔이 가장 기울었을 때 한쪽 끝이 오르내리는 만큼, 두 접시가 고를 때 뜬 높이 */
const HUB_UP = 136;
const ARM = { x: 64, y: 32 };
const TILT = 20;
/** 팔 끝에서 접시까지, 접시의 반너비(px) */
const HANG = HUB_UP - TILT;
const PAN_R = 35;
/** 팔의 그림: 왼쪽 끝이 축보다 12에서 52px 위까지 2px마다 한 장 */
const BEAM = { w: 142, h: 124, from: ARM.y - TILT, step: 2, n: TILT + 1, row: 7 };
/** 추가 매달린 높이(접시에서), 접시의 가운데에서 바깥으로 비킨 만큼(칸), 사슬의 길이(px) */
const LOAD_UP = 62;
const LOAD_OUT = 0.5;
const LINK_H = 118;
/** 누른 뒤: 추가 떨어지기 시작, 접시를 침, 강적이 떨어짐(run_scale의 때) */
const LOOSE_MS = 640;
const STRIKE_MS = 1000;
const DROP_MS = 1750;
const TOSS_H = 88;
/** 떨어지는 칸은 저울에서 이만큼, 나에게서 이만큼(칸) 떨어진 것 */
const TOSS_FAR = [2.3, 3.7] as const;
const TOSS_CLEAR = 2.6;

/** 한 점짜리 붓: 쇠사슬 한 줄 */
function chainLine(g: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, fade = 0) {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
  for (let t = 0; t <= n; t++) {
    const x = Math.round(mix(x0, x1, t / n));
    const y = Math.round(mix(y0, y1, t / n));
    const k = t % 6;
    if (fade) g.globalAlpha = Math.ceil(clamp(t / fade) * 8) / 8;
    for (const [dx, color] of [[-1, k === 5 ? '#1a191d' : '#9a97a0'], [0, k === 0 || k > 3 ? '#9a97a0' : '#2c2a30'], [1, '#6a676f'], [2, '#1a191d']] as const) {
      g.fillStyle = color;
      g.fillRect(x + dx, y, 1, 1);
    }
  }
  g.globalAlpha = 1;
}
/** 접시와 옆의 두 사슬(뒤), 앞의 한 사슬(앞). 그림의 (40, 2)가 팔 끝이고 (40, 2 + HANG)이 접시의 가운데다 */
const PAN = { w: 80, h: HANG + 30 };
const panArt = (scene: Scene, front: boolean) =>
  paint(scene, `hell-pan-${front}`, PAN.w, PAN.h, (g) => {
    const [cx, cy] = [PAN.w / 2, 2 + HANG];
    if (front) return chainLine(g, cx, 2, cx, cy + PAN_R / 2 - 1);
    const disc = (r: number, dy: number, color: string) => {
      g.fillStyle = color;
      for (let y = -Math.ceil(r / 2); y <= Math.ceil(r / 2); y++) {
        const half = Math.round(r * Math.sqrt(Math.max(0, 1 - ((y + 0.5) / (r / 2)) ** 2)));
        if (half) g.fillRect(cx - half, cy + dy + y, half * 2, 1);
      }
    };
    for (let dy = 6; dy >= 0; dy--) disc(PAN_R + 2, dy, dy > 4 ? '#141216' : dy > 1 ? '#34323a' : '#1a191d');
    disc(PAN_R + 1, 0, '#8b8790');
    disc(PAN_R - 1, 0, '#4b4851');
    disc(PAN_R - 4, 1, '#26242a');
    disc(PAN_R - 5, 2, '#35333a');
    disc(17, 1, '#45424a');
    disc(15, 1, '#302e35');
    for (const side of [-1, 1]) chainLine(g, cx, 2, cx + side * PAN_R, cy);
  });
/** 큰 쇠추: 쇠띠를 두른 네모난 덩이가 위로 갈수록 좁아지고 꼭대기에 고리가 있다 */
const LOAD = { w: 46, h: 52 };
const loadArt = (scene: Scene) =>
  paint(scene, 'hell-load', LOAD.w, LOAD.h, (g) => {
    const mid = LOAD.w / 2;
    const dot = (color: string, x: number, y: number, w = 1, h = 1) => {
      g.fillStyle = color;
      g.fillRect(x, y, w, h);
    };
    // 고리
    for (let y = -7; y <= 7; y++) {
      for (let x = -7; x <= 7; x++) {
        const r = Math.hypot(x + 0.5, y + 0.5);
        if (r > 7 || r < 2.6) continue;
        dot(r > 6 || r < 3.5 ? '#141216' : x + y < 0 ? '#a29ea8' : '#5d5a63', mid + x, 7 + y);
      }
    }
    // 몸: 윗면의 마름모(반너비 13)에서 밑의 마름모(반너비 21)로 벌어지는 두 면
    const [top, low, tall] = [13, 21, 28];
    for (let y = 0; y < LOAD.h; y++) {
      for (let x = 0; x < LOAD.w; x++) {
        const dx = x + 0.5 - mid;
        const out = Math.abs(dx);
        if (out + Math.abs(y - 13) * 2 <= top) {
          if (Math.hypot(dx, y - 7) > 7) dot(out + Math.abs(y - 13) * 2 > top - 2.5 ? '#aaa6b0' : '#77737d', x, y);
          continue;
        }
        const t = (y - 13 + out / 2 - top / 2) / tall;
        const half = mix(top, low, clamp(t));
        const down = y - (13 + (half - out) / 2);
        if (y < 13 || out > half || down < 0 || down > tall) continue;
        const left = dx < 0;
        const edge = down > tall - 1 || out > half - 1;
        const band = (down > 6 && down < 11) || (down > 18 && down < 23);
        const seam = band && (down < 7 || down >= 22 || (down >= 10 && down < 11) || (down > 18 && down < 19));
        const rivet = band && !seam && Math.floor(out) % 7 === 3 && (Math.floor(down) === 8 || Math.floor(down) === 20);
        dot(edge ? '#141216' : rivet ? '#aaa6b0' : seam ? '#1d1b20' : band ? (left ? '#76727c' : '#4b4851') : out < 1 ? '#8b8790' : left ? ((x * 7 + y * 3) % 23 ? '#56535c' : '#625f69') : (x * 5 + y * 7) % 19 ? '#35333a' : '#3f3c44', x, y);
      }
    }
  });
const linkArt = (scene: Scene) => paint(scene, 'hell-link', 6, LINK_H, (g) => chainLine(g, 2, 0, 2, LINK_H - 1, LINK_H * 0.7));

/** 팔과 축. 축은 맵에 선 저울의 것이다 */
function beamArt(desk: TrickDesk, sprite: SpriteName) {
  const { scene } = desk.host;
  const { w, h, from, step, n, row } = BEAM;
  const source = scene.textures.get(desk.host.texture(sprite)).getSourceImage() as HTMLImageElement;
  const key = paint(scene, 'hell-beam', w * row, h * Math.ceil(n / row), (g) => {
    for (let f = 0; f < n; f++) {
      const cx = (f % row) * w + w / 2;
      const cy = Math.floor(f / row) * h + h / 2;
      const slope = (from + f * step) / ARM.x;
      for (let x = -ARM.x - 4; x <= ARM.x + 3; x++) {
        const y = Math.round(cy + x * slope);
        const half = Math.abs(x) > ARM.x - 3 ? 3 : 4 + Math.round((1 - Math.abs(x) / ARM.x) * 2);
        const thick = Math.round(half * Math.hypot(1, slope));
        const put = (color: string, a: number, tall: number) => {
          g.fillStyle = color;
          g.fillRect(cx + x, y + a, 1, tall);
        };
        put('#141216', -thick, thick * 2);
        put('#4d4b55', -thick + 1, thick * 2 - 2);
        put('#85828c', -thick + 1, 2);
        put('#302e35', thick - 3, 2);
      }
      // 축은 그림의 (112, 65)에 있는 반지름 13의 바퀴다.
      g.save();
      g.beginPath();
      g.arc(cx, cy, 12.5, 0, Math.PI * 2);
      g.clip();
      g.drawImage(source, 112 - 14, 65 - 14, 28, 28, cx - 14, cy - 14, 28, 28);
      g.restore();
    }
  });
  const sheet = scene.textures.get(key);
  if (!sheet.has('0')) for (let f = 0; f < n; f++) sheet.add(`${f}`, 0, (f % row) * w, Math.floor(f / row) * h, w, h);
  return key;
}

function scaleOn(desk: TrickDesk, scale: Spots<'scale'>): Trick {
  const { host, fx } = desk;
  const { scene } = host;
  const layer = new Layer(host);
  const lord = lordOn(desk);
  const middle = ([x, y]: Cell): Pt => ({ x: x + 0.5, y: y + 0.5 });
  const [post, hit, pan, winch] = [scale.post, scale.hit, scale.pan, scale.winch].map(middle);
  const axis = { x: Math.sign(pan.x - hit.x), y: Math.sign(pan.y - hit.y) };
  /** tilt는 -1이면 강적의 접시가 땅에 닿고 1이면 추의 접시가 땅에 닿는다. load는 추가 접시에서 뜬 높이 */
  const v = { tilt: -1, load: LOAD_UP, link: 1, slack: 0, reel: 0 };
  const redo = () => {
    swing();
    for (const image of parts) layer.redo(image);
  };
  /** 그림의 단에 맞춘 기울기: 팔과 사슬과 접시가 한 점도 어긋나지 않는다 */
  const tilt = () => Math.round(v.tilt * TILT / 2) * 2;
  const liftOf = (far: boolean) => TILT + (far ? -tilt() : tilt());
  const pieces = (at: Pt, far: boolean) =>
    [false, true].map((front) =>
      layer.put(panArt(scene, front), () => at, (image) => {
        const to = layer.ground(at.x, at.y);
        image.setOrigin(0.5, 0).setPosition(Math.round(to.x), Math.round(to.y) - liftOf(far) - HANG - 2);
        image.setDepth(depthOf(Math.floor(at.x), Math.floor(at.y)) + (front ? 6 : -4));
      }),
    );
  // 맵에 선 저울을 치우고 움직이는 것을 세운다.
  host.prop(...propAt(host.world().map.buildings, scale.sprite))?.art(null);
  const beam = layer.put(beamArt(desk, scale.sprite), () => post, (image) => {
    const [hub, end] = [layer.ground(post.x, post.y), gridToWorld(post.x - axis.x * 4, post.y - axis.y * 4)];
    const base = gridToWorld(post.x, post.y);
    // 강적 쪽 팔 끝의 화면 자리(축에서)
    const up = end.y - base.y - tilt();
    const leftUp = end.x < base.x ? -up : up;
    image.setFrame(`${Math.max(0, Math.min(BEAM.n - 1, Math.round((Math.abs(leftUp) - BEAM.from) / BEAM.step)))}`, false, false);
    image.setFlipX(leftUp < 0).setPosition(Math.round(hub.x), Math.round(hub.y) - HUB_UP).setDepth(depthOf(scale.post[0], scale.post[1]) + 8);
  });
  /** 추는 팔 끝에 닿지 않게 바깥으로 비켜 매달렸다가 접시의 가운데로 떨어진다 */
  const load = { ...pan };
  const swing = () => {
    const out = LOAD_OUT * clamp(v.load / LOAD_UP);
    load.x = pan.x + axis.x * out;
    load.y = pan.y + axis.y * out;
  };
  swing();
  const loadY = () => Math.round(layer.ground(load.x, load.y).y) - liftOf(true) - Math.round(v.load);
  const loadDepth = () => depthOf(scale.pan[0], scale.pan[1]) + 3;
  const link = layer.put(linkArt(scene), () => load, (image) => image.setOrigin(0.5, 1).setPosition(Math.round(layer.ground(load.x, load.y).x), loadY() - LOAD.h + 14).setAlpha(v.link).setDepth(loadDepth() - 0.1));
  const iron = layer.put(loadArt(scene), () => load, (image) => image.setOrigin(0.5, 1).setPosition(Math.round(layer.ground(load.x, load.y).x), loadY() + 9).setDepth(loadDepth()));
  // 물레에서 위로 뻗은 사슬
  const reel = layer.put(linkArt(scene), () => winch, (image) => {
    const at = layer.ground(winch.x, winch.y);
    image.setOrigin(0.5, 1).setPosition(Math.round(at.x), Math.round(at.y) - 14 - Math.round(v.reel * 70)).setAlpha(1 - v.reel).setDepth(depthOf(scale.winch[0], scale.winch[1]) + 0.9);
  });
  const parts = [...pieces(hit, false), ...pieces(pan, true), beam, link, iron, reel];

  let used = false;
  let struck = false;
  let fell: Pt | null = null;
  const landing = (): Tile => {
    const world = host.world();
    const me = host.tile();
    const list: { x: number; y: number; k: number }[] = [];
    const [hx, hy] = scale.hit;
    for (let y = hy - 4; y <= hy + 4; y++) {
      for (let x = hx - 4; x <= hx + 4; x++) {
        const far = Math.hypot(x - hx, y - hy);
        if (far < TOSS_FAR[0] || far > TOSS_FAR[1] || !world.isWalkable(x, y) || Math.hypot(x - me.x, y - me.y) < TOSS_CLEAR || Math.hypot(x - scale.post[0], y - scale.post[1]) < 2.2) continue;
        // 들머리에서 가까운 앞마당 쪽. 둘레가 트인 칸이 좋다.
        const open = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => world.isWalkable(x + a, y + b)).length;
        list.push({ x, y, k: Math.hypot(x - (hx + 1), y - (hy + 3)) - open * 0.4 });
      }
    }
    list.sort((a, b) => a.k - b.k);
    return list[0] ?? { x: hx, y: hy };
  };
  const loose = async () => {
    const [mobs, foe] = [desk.mobs(), desk.spot()];
    if (used || !mobs || !foe) return;
    used = true;
    desk.hold(true);
    host.halt();
    const me = host.tile();
    host.face(Math.sign(scale.winch[0] - me.x), Math.sign(scale.winch[1] - me.y));
    const t0 = performance.now();
    const until = (ms: number) => nap(Math.max(0, ms - (performance.now() - t0)));
    sound.play('run_scale');
    fx.dust(winch.x, winch.y, 2, 0.4);
    void layer.tween({ targets: v, reel: 1, delay: 160, duration: 620, ease: 'Quad.easeIn', onUpdate: () => reel.active && layer.redo(reel) });
    await until(LOOSE_MS);
    if (!desk.alive()) return;
    void layer.tween({ targets: v, link: 0, duration: 300 });
    await layer.tween({ targets: v, load: 0, duration: Math.max(60, STRIKE_MS - (performance.now() - t0)), ease: 'Quad.easeIn', onUpdate: () => iron.active && redo() });
    if (!desk.alive()) return;
    // 추가 접시를 친다: 팔이 넘어가며 강적이 튀어 오른다.
    host.shake(140, 0.003);
    const to = landing();
    void layer
      .tween({ targets: v, tilt: 1, duration: 250, ease: 'Quad.easeIn', onUpdate: () => iron.active && redo() })
      .then(() => {
        if (!iron.active) return;
        fx.dust(pan.x, pan.y, 5, 1.1);
        return layer.tween({ targets: v, tilt: 0.7, duration: 130, yoyo: true, ease: 'Quad.easeOut', onUpdate: () => iron.active && redo() });
      });
    await nap(90);
    await mobs.toss(foe, to, Math.max(200, DROP_MS - (performance.now() - t0)), TOSS_H);
    if (!desk.alive()) return;
    fell = { x: to.x + 0.5, y: to.y + 0.5 };
    struck = true;
    host.shake(260, 0.007);
    fx.dust(fell.x, fell.y, 7, 1.6);
    mobs.stagger(foe);
    const body = mobs.bodyOf(foe);
    if (body) fx.hurt({ x: body.x, y: body.top - 34 }, 1, 0.9);
    desk.hold(false);
  };
  if (desk.name === 'scale') desk.use('run-scale', '풀기 · 물레', [scale.winch], scale.stand, () => !used && !!desk.mobs()?.list.length, () => void loose());
  return {
    ...lord,
    focus: () => (fell ? above(fell.x, fell.y, 40) : (lord.focus?.() ?? null)),
    meet: () => (struck ? 'scale' : null),
    destroy: () => layer.destroy(),
  };
}
/** 맵에 선 그 그림의 위쪽 귀퉁이 칸 */
const propAt = (list: readonly { sprite: string; x: number; y: number }[], sprite: string): [number, number] => {
  const found = list.find((one) => one.sprite === sprite);
  return found ? [found.x, found.y] : [-1, -1];
};

// ── 잠든 큰 개 ──
/** 들어선 뒤 처음 귀를 세우기까지, 자는 때(가장 짧게, 더하는 만큼), 귀만 세운 때, 실눈을 뜬 때(ms) */
const DOZE_FIRST_MS = 1300;
const DOZE_MS = [2100, 1500] as const;
const EAR_MS = 600;
const EYE_MS = [1200, 700] as const;
/** 뜬 뒤 이만큼은 떼던 걸음을 봐준다(ms) */
const EYE_GRACE_MS = 220;
/** 상자에서 이만큼(칸) 안에서는 살금살금 걷는다 */
const HUSH_FAR = 4.2;
const HUSH_SLOW = 3.4;
/** 콧김에 밀려나는 만큼(칸)과 때(ms) */
const PUFF_FAR = 2.6;
const PUFF_LATE_MS = 100;
const PUFF_MS = 460;
/** 숨 한 번(run_snore의 때): 들이쉬는 때, 다 내쉰 때, 배가 부푸는 높이(px) */
const BREATH_MS = [80, 1050, 2100] as const;
const BELLY = 2;
const EAR_ART: SpriteName = 'land/hl-dog-ear';

const glareArt = (scene: Scene) =>
  paint(scene, 'hell-glare', 128, 64, (g) => {
    g.scale(1, 0.5);
    const light = g.createRadialGradient(64, 64, 4, 64, 64, 64);
    for (const [at, k] of [[0, 0.62], [0.45, 0.4], [0.8, 0.12], [1, 0]]) light.addColorStop(at, `rgba(214,36,44,${k})`);
    g.fillStyle = light;
    g.fillRect(0, 0, 128, 128);
  });

function dozeOn(desk: TrickDesk, doze: Spots<'doze'>): Trick {
  const { host, spots } = desk;
  const { scene } = host;
  const layer = new Layer(host);
  const look = peek(desk);
  const chest = spots.chests![0];
  const goal = { x: chest.at[0], y: chest.at[1] };
  const snout = { x: goal.x + 0.5, y: goal.y + 0.2 };
  const dog = () => host.prop(...doze.at);
  const far = (t: Pt) => Math.hypot(t.x - goal.x, t.y - goal.y);
  const glare = layer.put(glareArt(scene), () => ({ x: goal.x + 0.5, y: goal.y + 1.6 }), (image) => {
    const at = layer.ground(goal.x + 0.5, goal.y + 1.6);
    image.setPosition(Math.round(at.x), Math.round(at.y)).setBlendMode('ADD').setDepth(DEPTH_FLOOR);
  }).setAlpha(0).setScale(1.15);
  let mood: 'sleep' | 'ear' | 'eye' = 'sleep';
  let since = scene.time.now;
  let until = since + DOZE_FIRST_MS;
  let snored = true;
  let belly = 0;
  let stood = host.tile();
  let pushed = false;
  let slow = false;
  // 펫은 들머리 곁에서 개와 가장 먼 칸에 앉아 기다린다.
  if (!desk.opened) {
    const [ex, ey] = spots.enter.at;
    const beside = [[1, 1], [1, 0], [-1, 1], [-1, 0], [0, 1]].map(([a, b]) => ({ x: ex + a, y: ey + b })).filter(({ x, y }) => host.world().isWalkable(x, y));
    host.petWait(beside.sort((a, b) => far(b) - far(a))[0] ?? null);
  }

  const swell = (px: number) => {
    if (px === belly) return;
    belly = px;
    const strips = dog()?.images() ?? [];
    for (const strip of strips) strip.setScale(1, (strip.height + px) / strip.height).setOrigin(0, px / (strip.height + px));
  };
  host.onTurn(() => {
    if (layer.dead) return;
    const px = belly;
    belly = -1;
    swell(px);
  });
  const pass = (next: typeof mood, now: number, ms: number) => {
    mood = next;
    since = now;
    until = now + ms;
    swell(0);
    dog()?.art(next === 'sleep' ? doze.sprite : next === 'ear' ? EAR_ART : doze.awake);
    scene.tweens.killTweensOf(glare);
    scene.tweens.add({ targets: glare, alpha: next === 'eye' ? 1 : 0, duration: next === 'eye' ? 200 : 380 });
  };
  /** 콧김에 밀려 설 칸: 상자에서 멀어지는 쪽으로 두세 칸, 길에서 가까운 칸 */
  const back = (): Tile => {
    const me = host.tile();
    const world = host.world();
    const away = Math.max(0.5, far(me));
    const dir = { x: (me.x - goal.x) / away, y: (me.y - goal.y) / away };
    let best: Tile = { x: spots.enter.at[0], y: spots.enter.at[1] };
    let least = Infinity;
    for (let y = me.y - 3; y <= me.y + 3; y++) {
      for (let x = me.x - 3; x <= me.x + 3; x++) {
        const gone = Math.hypot(x - me.x, y - me.y);
        if (gone < 1.9 || gone > 3.2 || far({ x, y }) < away + 1.2 || !world.isWalkable(x, y)) continue;
        const miss = Math.hypot(x - me.x - dir.x * PUFF_FAR, y - me.y - dir.y * PUFF_FAR);
        if (miss < least) {
          least = miss;
          best = { x, y };
        }
      }
    }
    return best;
  };
  const puff = async () => {
    pushed = true;
    desk.hold(true);
    host.halt();
    sound.play('run_puff');
    const me = host.at();
    const to = { x: me.x + 0.5, y: me.y + 0.5 };
    // 콧김: 코에서 나에게로 번지는 김 몇 줄기
    for (let i = 0; i < 7; i++) {
      const [a, b] = [layer.ground(snout.x, snout.y), layer.ground(to.x, to.y)];
      const image = scene.add.image(a.x, a.y - 10, 'smoke').setAlpha(0).setScale(0.8).setDepth(depthOf(goal.x, goal.y + 1) + 9);
      layer.keep(image);
      const side = (i - 3) * 4;
      scene.tweens.add({ targets: image, x: b.x + side + (b.x - a.x) * 0.5, y: b.y - 14 + (i % 3) * 5 + (b.y - a.y) * 0.5, scale: 2.4, delay: i * 26, duration: 420, ease: 'Quad.easeOut' });
      scene.tweens.chain({ targets: image, tweens: [{ alpha: 0.75, delay: i * 26, duration: 60 }, { alpha: 0, duration: 380, ease: 'Quad.easeIn' }], onComplete: () => layer.drop(image) });
    }
    await nap(PUFF_LATE_MS);
    if (!desk.alive()) return;
    host.glide(back(), PUFF_MS, true);
    await nap(PUFF_MS + 60);
    if (!desk.alive()) return;
    const at = host.tile();
    host.face(Math.sign(goal.x - at.x), Math.sign(goal.y - at.y));
    stood = at;
    pushed = false;
    desk.hold(false);
  };
  return {
    update: (now) => {
      const me = host.tile();
      const stepped = me.x !== stood.x || me.y !== stood.y;
      const stole = stepped && Math.min(far(me), far(stood)) <= HUSH_FAR;
      stood = me;
      if (desk.opened) return;
      const creep = !pushed && far(me) <= HUSH_FAR;
      if (creep !== slow) {
        slow = creep;
        host.tread(creep ? HUSH_SLOW : 1);
      }
      if (mood === 'sleep') {
        const t = now - since;
        if (!snored) {
          snored = true;
          if (host.free()) sound.play('run_snore');
        }
        const [a, b, c] = BREATH_MS;
        if (!calm()) swell(Math.round(BELLY * (t < a || t > c ? 0 : t < b ? smooth((t - a) / (b - a)) : 1 - smooth((t - b) / (c - b)))));
        // 상자를 여는 동안에는 깨지 않는다.
        if (now >= until && !desk.held()) {
          pass('ear', now, EAR_MS);
          sound.play('run_wake');
        }
      } else if (mood === 'ear') {
        if (now >= until) pass('eye', now, EYE_MS[0] + Math.random() * EYE_MS[1]);
      } else {
        if (stole && !pushed && !desk.held() && now >= since + EYE_GRACE_MS) void puff();
        else if (now >= until && !pushed) {
          pass('sleep', now, DOZE_MS[0] + Math.random() * DOZE_MS[1]);
          snored = false;
        }
      }
    },
    lucky: () => true,
    shut: () => mood === 'eye' || pushed,
    focus: () => ({ x: goal.x + 0.5, y: goal.y - 0.5 }),
    ...look && { gaze: look.gaze },
    destroy: () => {
      host.tread(1);
      host.petWait(null);
      layer.destroy();
    },
  };
}

// ── 연기가 눕는 쪽 ──
/** 다가간 것으로 치는 거리와 다시 곧게 서는 거리(칸), 눕는 때와 일어서는 때(ms) */
const SMOKE_NEAR = 2.6;
const SMOKE_AWAY = 3.5;
const LEAN_MS = 950;
const RISE_MS = 1400;
/** 한 줄기의 알 수, 곧게 선 높이, 향로의 구멍까지의 높이(px), 누운 길이의 끝(칸), 알 하나가 다 오르는 때(ms), 고치는 사이(ms) */
const WISP_N = 22;
const WISP_H = 74;
const CENSER_H = 24;
const WISP_FAR = 3.3;
const WISP_MS = 4200;
const WISP_TICK_MS = 45;

const WISP = 22;
const wispArt = (scene: Scene) =>
  paint(scene, 'hell-wisp', WISP, WISP, (g) => {
    const r = WISP / 2;
    for (const [k, color] of [[1, 'rgba(176,170,178,.22)'], [0.78, 'rgba(196,190,196,.34)'], [0.5, 'rgba(222,216,220,.5)']] as const) {
      g.fillStyle = color;
      for (let y = 0; y < WISP; y++) {
        const half = Math.round(r * k * Math.sqrt(Math.max(0, 1 - ((y + 0.5 - r) / (r * k)) ** 2)));
        if (half) g.fillRect(r - half, y, half * 2, 1);
      }
    }
  });
/** 바닥에 누운 긴 그림자. 왼쪽 끝이 향로다 */
const SHADE = { w: 96, h: 22 };
const shadeArt = (scene: Scene) =>
  paint(scene, 'hell-wisp-shade', SHADE.w, SHADE.h, (g) => {
    for (let x = 0; x < SHADE.w; x++) {
      const t = x / SHADE.w;
      const half = Math.round(mix(3, SHADE.h / 2, t));
      const dark = 0.6 * (1 - t) ** 0.5;
      for (let y = -half; y < half; y++) {
        g.fillStyle = `rgba(8,6,10,${(dark * (1 - (Math.abs(y + 0.5) / half) ** 2)).toFixed(3)})`;
        g.fillRect(x, SHADE.h / 2 + y, 1, 1);
      }
    }
  });

function smokeOn(desk: TrickDesk, smoke: Spots<'smoke'>): Trick {
  const { host, spots } = desk;
  const { scene } = host;
  const layer = new Layer(host);
  const chests = spots.chests!;
  const real = Math.floor(Math.random() * chests.length);
  const goal = { x: chests[real].at[0] + 0.5, y: chests[real].at[1] + 0.5 };
  const still = calm();
  const v = { k: 0 };
  let low = false;
  let clock = still ? 0.4 : 0;
  let drawn = 0;
  const lines = smoke.censers.map(([cx, cy], n) => {
    const foot = { x: cx + 0.5, y: cy + 0.5 };
    const far = Math.hypot(goal.x - foot.x, goal.y - foot.y);
    const long = Math.min(WISP_FAR, far);
    const end = { x: foot.x + ((goal.x - foot.x) / far) * long, y: foot.y + ((goal.y - foot.y) / far) * long };
    const shade = layer.put(shadeArt(scene), () => foot, () => undefined).setOrigin(0, 0.5).setDepth(DEPTH_FLOOR).setAlpha(0);
    const wisps = Array.from({ length: WISP_N }, () => layer.put(wispArt(scene), () => foot, () => undefined));
    return { foot, end, shade, wisps, late: n * 0.37 };
  });
  const place = () => {
    const k = smooth(v.k);
    for (const { foot, end, shade, wisps, late } of lines) {
      const [a, b] = [layer.ground(foot.x, foot.y), layer.ground(end.x, end.y)];
      wisps.forEach((wisp, i) => {
        const u = (i / WISP_N + clock + late) % 1;
        // 누우면 향로 위에서 한 번 굽어 상자 쪽으로 낮게 흐른다.
        const along = k * u ** 0.85;
        const wave = Math.sin(u * 7 + late * 9 - clock * Math.PI * 4) * (1.5 + u * 3.5) * (1 - k * 0.55);
        const up = CENSER_H + mix(WISP_H * u, 13 * Math.sin(Math.min(1, u * 1.7) * Math.PI * 0.5) - 9 * u, k);
        move(wisp, a.x + (b.x - a.x) * along + wave * (1 - k * 0.5), a.y + (b.y - a.y) * along - up + wave * k * 0.4);
        wisp.setScale(0.42 + u * mix(0.75, 0.7, k)).setAlpha(Math.min(1, u * 9) * (1 - u ** mix(2.2, 4, k)) * 0.95);
      });
      shade.setAlpha(k);
    }
  };
  const lay = () => {
    for (const { foot, end, shade, wisps } of lines) {
      const [a, b] = [layer.ground(foot.x, foot.y), layer.ground(end.x, end.y)];
      shade.setPosition(Math.round(a.x), Math.round(a.y)).setRotation(Math.atan2(b.y - a.y, b.x - a.x)).setScale(Math.hypot(b.x - a.x, b.y - a.y) / SHADE.w, 0.9);
      const depth = Math.max(depthOf(Math.floor(foot.x), Math.floor(foot.y)), depthOf(Math.floor(end.x), Math.floor(end.y))) + 2;
      for (const wisp of wisps) wisp.setDepth(depth);
    }
    place();
  };
  lay();
  host.onTurn(() => !layer.dead && lay());
  return {
    update: (now, passed) => {
      if (!desk.opened) {
        const me = host.at();
        let near = Infinity;
        for (const { at: [x, y] } of chests) near = Math.min(near, Math.hypot(x - me.x, y - me.y));
        if (low ? near > SMOKE_AWAY : near <= SMOKE_NEAR) {
          low = !low;
          if (low) sound.play('run_smoke');
          scene.tweens.killTweensOf(v);
          if (still) {
            v.k = low ? 1 : 0;
            place();
          } else scene.tweens.add({ targets: v, k: low ? 1 : 0, duration: low ? LEAN_MS : RISE_MS, ease: 'Sine.easeInOut' });
        }
      }
      if (still) return;
      clock = (clock + passed / WISP_MS) % 1000;
      if (now - drawn < WISP_TICK_MS) return;
      drawn = now;
      place();
    },
    lucky: (i) => i === real,
    destroy: () => {
      scene.tweens.killTweensOf(v);
      layer.destroy();
    },
  };
}

/** 좁은 화면에서는 들어설 때 상자들의 한가운데를 먼저 보인다 */
function chestsOn(desk: TrickDesk, chests: Spots<'chests'>): Trick {
  const xs = chests.map(({ at }) => at[0]);
  const ys = chests.map(({ at }) => at[1]);
  const center = { x: (Math.min(...xs) + Math.max(...xs) + 1) / 2, y: (Math.min(...ys) + Math.max(...ys) + 1) / 2 };
  return { focus: () => center, ...peek(desk) };
}

/** 담으로 둘린 잿빛 도시의 기믹 */
export const HELL_TRICKS: LandTricks = {
  make(desk) {
    const { kind, spots } = desk;
    if (kind === 'fight' && spots.march) return marchOn(desk, spots.march);
    if (kind === 'elite' && spots.scale && spots.foe) return scaleOn(desk, spots.scale);
    if ((kind === 'boss' || kind === 'elite') && spots.foe) return lordOn(desk);
    if (kind === 'chest' && spots.doze && spots.chests) return dozeOn(desk, spots.doze);
    if (kind === 'chest' && spots.smoke && spots.chests) {
      const [base, trick] = [chestsOn(desk, spots.chests), smokeOn(desk, spots.smoke)];
      return { ...base, ...trick, update: (now, passed) => (base.update?.(now, passed), trick.update?.(now, passed)) };
    }
    return null;
  },
  roam: ({ march }) => (march ? { loop: { cells: march.loop, ms: 700 } } : undefined),
};
