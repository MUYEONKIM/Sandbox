import type Phaser from 'phaser';
import { sandAt, shaded, sunAt } from '../../art/boneLook';
import { MOON } from '../../art/moonShade';
import { hash2 } from '../../art/pixels';
import { soft } from '../../art/plainLook';
import { ensureSprites, sprite, spriteViews, type SpriteName } from '../../art/sprites';
import { depthOf, gridToWorld, keepDepth, viewTurn, worldToGrid } from '../../iso';
import { sound } from '../../sound/engine';
import { propArt, propStrips } from '../interiorTurn';
import type { RunCell as Cell, RunSpots } from '../runMaps';
import type { FxHost } from '../runProps';
import { Layer, paint } from './layer';
import { lordOn, peek } from './peek';
import { isAt, type LandTricks, type Trick, type TrickDesk } from './trick';
import { CHEST_BIG } from './treasure';

/**
 * 달밤 모래밭 작은 맵의 기믹 넷(2026-12-28): 셋으로 보이는 무리, 모래가 빠지는 마당, 저절로 찍히는 발자국, 자리를 바꾸는 항아리.
 * 모래의 빛깔은 바닥과 같은 셈(art/boneLook.ts)으로 칠한다. 움직이는 모래는 들어선 뒤 한 프레임에 한 장씩 미리 구워 두고 장만 바꾼다(Reel).
 */
type Image = Phaser.GameObjects.Image;
type Scene = Phaser.Scene;
type Pt = { x: number; y: number };
type Spots<K extends keyof RunSpots> = NonNullable<RunSpots[K]>;

const calm = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const nap = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const clamp = (v: number) => Math.max(0, Math.min(1, v));
const ease = (v: number) => clamp(v) ** 2 * (3 - 2 * clamp(v));

/** 바닥에 붙는 것(바닥 그림과 그늘 위, 사람과 물건 아래)과 머리 위에 뜨는 것(이름표 아래) */
const DEPTH_FLOOR = 0.66;
const DEPTH_OVER = 49_990;
const SAND = [0x7d6446, 0x8f7450, 0xa5875c, 0xbd9c66] as const;
const DARK = 0x33365a;

/** 한 칸을 화면에서 가는 만큼(px)으로 */
const way = (x: number, y: number): Pt => {
  const a = gridToWorld(0, 0);
  const b = gridToWorld(x, y);
  return { x: b.x - a.x, y: b.y - a.y };
};
/** 화면에서 (dx, dy) px 떨어진 땅의 칸 */
const cellsOf = () => {
  const [a, b] = [way(1, 0), way(0, 1)];
  const det = a.x * b.y - b.x * a.y;
  return (dx: number, dy: number): Pt => ({ x: (dx * b.y - b.x * dy) / det, y: (a.x * dy - dx * a.y) / det });
};
const dot = (image: ImageData, x: number, y: number, c: number, alpha = 255) => {
  if (x < 0 || y < 0 || x >= image.width || y >= image.height) return;
  const at = (x + y * image.width) * 4;
  image.data[at] = c >> 16;
  image.data[at + 1] = (c >> 8) & 255;
  image.data[at + 2] = c & 255;
  image.data[at + 3] = alpha;
};
const mix = (a: number, b: number, k: number) => {
  const at = (s: number) => Math.round(((a >> s) & 255) + (((b >> s) & 255) - ((a >> s) & 255)) * k) << s;
  return at(16) | at(8) | at(0);
};

/** 이어지는 그림 몇 장: 장마다 텍스처 하나이고, warm을 부를 때마다 한 장씩 굽는다. 화면을 돌리면 처음부터 다시 굽는다 */
class Reel {
  private made = 0;
  constructor(private readonly scene: Scene, private readonly key: string, readonly count: number, private readonly w: number, private readonly h: number, private readonly draw: (i: number, image: ImageData) => void) {}
  /** 남은 것이 있으면 한 장 굽고 true */
  warm() {
    if (this.made >= this.count) return false;
    this.bake(this.made++);
    return true;
  }
  /** i째 장의 이름. 아직이면 거기까지 굽는다 */
  at(i: number) {
    while (this.made <= i) this.bake(this.made++);
    return `${this.key}-${i}`;
  }
  private bake(i: number) {
    const image = new ImageData(this.w, this.h);
    this.draw(i, image);
    const key = `${this.key}-${i}`;
    const old = this.scene.textures.exists(key) ? (this.scene.textures.get(key) as Phaser.Textures.CanvasTexture) : null;
    const texture = old ?? this.scene.textures.createCanvas(key, this.w, this.h)!;
    texture.context.putImageData(image, 0, 0);
    texture.refresh();
  }
  again() {
    this.made = 0;
  }
  /** 이 장들을 쓰는 그림을 모두 치운 뒤에 부른다 */
  destroy() {
    for (let i = 0; i < this.count; i++) if (this.scene.textures.exists(`${this.key}-${i}`)) this.scene.textures.remove(`${this.key}-${i}`);
  }
}

/** 달을 등진 쪽이 화면의 오른쪽이면 1, 왼쪽이면 -1 */
const leeward = () => (way(MOON.x, MOON.y).x > 0 ? 1 : -1);

/** 한 칸 물건을 맵의 물건과 같은 자리와 방향의 그림으로 놓는다. (dx, dy)는 그 칸에서 비켜 있는 만큼(칸) */
function lay(host: FxHost, image: Image, art: SpriteName, [x, y]: Cell, dx = 0, dy = 0) {
  const look = propArt(art, 1, 1);
  const [first] = propStrips({ x, y, w: 1, d: 1, sprite: art }, look);
  const visible = first.flip ? sprite(look.name).width - first.sx - first.width : first.sx;
  const off = way(dx, dy);
  const key = host.texture(look.name);
  if (image.texture.key !== key) image.setTexture(key, '__BASE');
  const c = gridToWorld(x + 0.5, y + 0.5);
  const at = (v: number, mid: number) => mid + (v - mid) * CHEST_BIG;
  image.setOrigin(0, 0).setFlipX(look.flip).setScale(CHEST_BIG).setPosition(Math.round(at(first.x - visible, c.x) + off.x), Math.round(at(first.y, c.y) - host.world().groundLift(x, y) + off.y));
  keepDepth(image, Math.round(depthOf(x + dx, y + dy) / 2.5) * 2.5);
}

/** 작은 모래알 몇이 그 자리에서 튄다 */
const grainArt = (scene: Scene) =>
  paint(scene, 'bone-grain', 2, 2, (g) => {
    g.fillStyle = '#c4a873';
    g.fillRect(0, 0, 2, 2);
  });
function grains(layer: Layer, at: Pt, n: number, wide: number, high: number, depth: number) {
  if (calm()) return;
  const { scene } = layer.host;
  for (let i = 0; i < n; i++) {
    const side = (Math.random() * 2 - 1) * wide;
    const grain = scene.add.image(at.x + side * 0.3, at.y, grainArt(scene)).setDepth(depth).setScale(Math.random() < 0.4 ? 1 : 0.5);
    layer.keep(grain);
    const ms = 240 + Math.random() * 200;
    scene.tweens.add({ targets: grain, x: at.x + side, duration: ms });
    scene.tweens.chain({ targets: grain, tweens: [{ y: at.y - high * (0.5 + Math.random() * 0.5), duration: ms * 0.45, ease: 'Quad.easeOut' }, { y: at.y + 1 + Math.random() * 3, duration: ms * 0.55, ease: 'Quad.easeIn' }], onComplete: () => layer.drop(grain) });
  }
}

// ── 셋으로 보이는 무리 ──
/** 진짜와 신기루가 어슬렁거리는 거리(칸), 이만큼 가까우면 신기루에 닿은 것 */
const STROLL = 1;
const GHOST_REACH = 0.8;
/** 일렁이는 사이와 한 번의 때(ms), 장 수와 옆으로 밀리는 폭(px) */
const WAVE_EVERY_MS = 1700;
const WAVE_MS = 900;
const WAVES = 8;
const WAVE_W = 1.5;
const WAVE_PAD = 3;
/** 모래로 흩어지는 때(run_mirage의 때)와 장 수, 날리는 자리(px) */
const SCATTER_MS = 900;
const SCATTERS = 13;
const FLY = { x: 44, y: 12 } as const;
/** 달그림자: 높이 1px마다 길어지는 칸과 진하기 */
const CAST_LONG = 0.052;
const CAST_ALPHA = 0.68;

/** 적 그림 한 장의 픽셀 */
function pixelsOf(real: Image) {
  const { cutX, cutY, cutWidth: w, cutHeight: h } = real.frame;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(real.frame.source.image as HTMLImageElement, cutX, cutY, w, h, 0, 0, w, h);
  return g.getImageData(0, 0, w, h);
}
type Pixels = ReturnType<typeof pixelsOf>;
const inkAt = ({ data, width }: Pixels, x: number, y: number) => {
  const at = (x + y * width) * 4;
  return data[at + 3] < 40 ? -1 : (data[at] << 16) | (data[at + 1] << 8) | data[at + 2];
};

/** 아지랑이처럼 줄마다 조금씩 밀린 모습. 0째는 그대로다 */
const waveOf = (art: Pixels) => (i: number, out: ImageData) => {
  for (let y = 0; y < art.height; y++) {
    const push = i ? Math.round(Math.sin(y * 0.3 + (i / WAVES) * Math.PI * 2) * WAVE_W * Math.sin((i / WAVES) * Math.PI)) : 0;
    for (let x = 0; x < art.width; x++) {
      const c = inkAt(art, x, y);
      if (c >= 0) dot(out, x + WAVE_PAD + push, y, c);
    }
  }
};
/** 위에서부터 모래알이 되어 바람에 날리며 주저앉는 모습 */
const scatterOf = (art: Pixels) => (i: number, out: ImageData) => {
  const t = i / (SCATTERS - 1);
  for (let y = 0; y < art.height; y++) {
    for (let x = 0; x < art.width; x++) {
      const c = inkAt(art, x, y);
      if (c < 0) continue;
      const one = hash2(x + 31, y + 7);
      const from = 0.42 * (y / art.height) + 0.2 * hash2(x >> 2, (y >> 2) + 90);
      const age = (t - from * 0.85) / 0.44;
      const sand = SAND[Math.floor(one * 4)];
      if (age <= 0) dot(out, x + FLY.x, y + FLY.y, mix(c, sand, clamp(1 + age * 3) * 0.75));
      else if (age < 1 && hash2(y + 3, x + 57) > age * 0.95) {
        const drop = (art.height - y) * age * age * (0.35 + one * 0.6);
        dot(out, Math.round(x + FLY.x + age * (8 + one * 34)), Math.round(y + FLY.y + drop - age * 5 * one), sand, Math.round(255 * (1 - age * 0.5)));
      }
    }
  }
};
/** 땅에 누운 달그림자: 맵의 물건들의 그림자(art/moonShade.ts)와 같은 쪽으로 눕는다. 그림에서 발이 있는 점을 함께 준다 */
function castOf(scene: Scene, art: Pixels, key: string, flip: boolean, float: number) {
  const along = way(MOON.x, MOON.y);
  const side = way(MOON.y / 26, -MOON.x / 26);
  const turn = side.x < 0 ? -1 : 1;
  const spots: Pt[] = [];
  for (let y = 0; y < art.height; y++) {
    for (let x = 0; x < art.width; x++) {
      if (inkAt(art, x, y) < 0) continue;
      const long = (art.height - 4 - y + float) * CAST_LONG;
      const dx = (x + 0.5 - art.width / 2) * (flip ? -1 : 1) * turn;
      spots.push({ x: Math.round(along.x * long + side.x * dx), y: Math.round(along.y * long + side.y * dx) });
    }
  }
  const left = Math.min(...spots.map((p) => p.x)) - 1;
  const top = Math.min(...spots.map((p) => p.y)) - 1;
  const w = Math.max(...spots.map((p) => p.x)) - left + 3;
  const h = Math.max(...spots.map((p) => p.y)) - top + 3;
  paint(scene, key, w, h, (g) => {
    g.fillStyle = '#14173a';
    for (const p of spots) g.fillRect(p.x - left, p.y - top, 2, 2);
  });
  return { key, left, top };
}

function mirageOn(desk: TrickDesk, spots: readonly Cell[]): Trick | null {
  const { host } = desk;
  const { scene } = host;
  const [mobs, spot] = [desk.mobs(), desk.spot()];
  const real = spot && mobs?.imageOf(spot);
  const tile = mobs?.list[0]?.tile;
  if (!mobs || !spot || !real || !tile) return null;
  const far = ([x, y]: Cell) => Math.hypot(x - tile.x, y - tile.y);
  const home = [...spots].sort((a, b) => far(a) - far(b))[0];
  const layer = new Layer(host);
  const art = pixelsOf(real);
  const lead = real.frame.name;
  const wave = new Reel(scene, `bone-wave-${lead}`, WAVES, art.width + WAVE_PAD * 2, art.height, waveOf(art));
  const scatter = new Reel(scene, `bone-scatter-${lead}`, SCATTERS, art.width + FLY.x * 2, art.height + FLY.y * 2, scatterOf(art));
  /** 진짜가 지금 선 자리(칸, 소수) */
  const stands = (): Pt => {
    const foot = mobs.footOf(spot);
    if (!foot) return { x: home[0], y: home[1] };
    const { gx, gy } = worldToGrid(foot.x, foot.y);
    return { x: gx - 0.5, y: gy - 0.5 };
  };
  let last = '';
  const again = () => void (last = '');
  const ghosts = spots
    .filter((s) => s !== home)
    .map((s) => {
      const off = { x: s[0] - home[0], y: s[1] - home[1] };
      const at = () => {
        const me = stands();
        return { x: me.x + off.x, y: me.y + off.y };
      };
      const image = layer.put(wave.at(0), () => ({ x: at().x + 0.5, y: at().y + 0.5 }), again).setOrigin(0.5, 1);
      return { image, off, at, frame: 0 };
    });
  // 달그림자는 진짜의 발밑에만 눕는다.
  const casts = new Map<string, ReturnType<typeof castOf>>();
  const cast = layer.put(grainArt(scene), () => ({ x: stands().x + 0.5, y: stands().y + 0.5 }), again).setOrigin(0, 0).setDepth(DEPTH_FLOOR).setAlpha(CAST_ALPHA);
  const castFor = (flip: boolean) => {
    const key = `bone-cast-${lead}-${viewTurn()}-${+flip}`;
    const old = casts.get(key);
    if (old) return old;
    const made = castOf(scene, art, key, flip, lead === 'dustdevil' ? 6 : 0);
    casts.set(key, made);
    return made;
  };

  const fade = (ghost: (typeof ghosts)[number]) => {
    ghosts.splice(ghosts.indexOf(ghost), 1);
    const { image } = ghost;
    image.setScale(1).setAlpha(1);
    const base = { x: image.x, y: image.y + FLY.y };
    const v = { t: 0 };
    let shown = -1;
    if (calm()) return void scene.tweens.add({ targets: image, alpha: 0, duration: 300, onComplete: () => layer.drop(image) });
    void layer.tween({
      targets: v,
      t: SCATTERS - 1,
      duration: SCATTER_MS,
      onUpdate: () => {
        const i = Math.round(v.t);
        if (!image.active || i === shown) return;
        shown = i;
        image.setTexture(scatter.at(i)).setPosition(base.x, base.y);
      },
    }).then(() => layer.drop(image));
  };
  let beaten = false;
  const look = peek(desk);
  return {
    nameless: true,
    // 신기루가 있는 동안에는 나를 돌아보지 않는다.
    get unseen() {
      return ghosts.length > 0;
    },
    gaze: () => look?.gaze() ?? 0,
    update: (now) => {
      look?.update();
      if (!wave.warm()) scatter.warm();
      const body = mobs.imageOf(spot);
      if (!body) {
        if (!beaten) scene.tweens.add({ targets: cast, alpha: 0, duration: 300 });
        beaten = true;
        return;
      }
      if (beaten) return;
      if (!desk.held() && ghosts.length) {
        const me = host.at();
        const hit = ghosts.find(({ at }) => Math.hypot(at().x - me.x, at().y - me.y) < GHOST_REACH);
        if (hit) {
          sound.play('run_mirage', { at: hit.at() });
          fade(hit);
        }
      }
      if (!calm())
        ghosts.forEach((ghost, i) => {
          const t = (now + i * WAVE_EVERY_MS * 0.55) % WAVE_EVERY_MS;
          const frame = t < WAVE_MS ? Math.floor((t / WAVE_MS) * WAVES) : 0;
          if (frame === ghost.frame) return;
          ghost.frame = frame;
          ghost.image.setTexture(wave.at(frame));
        });
      const foot = mobs.footOf(spot)!;
      const pose = `${body.x},${body.y},${body.scaleY},${body.flipX},${body.visible}`;
      if (pose === last) return;
      last = pose;
      const deep = body.depth;
      for (const { image, off } of ghosts) {
        const move = way(off.x, off.y);
        image.setPosition(body.x + move.x, body.y + move.y).setScale(body.scaleX, body.scaleY).setFlipX(body.flipX);
        keepDepth(image, deep + Math.round((depthOf(off.x, off.y) - depthOf(0, 0)) / 2.5) * 2.5);
      }
      const { key, left, top } = castFor(body.flipX);
      if (cast.texture.key !== key) cast.setTexture(key);
      cast.setPosition(Math.round(foot.x) + left, Math.round(foot.y) + top);
    },
    meet: () => {
      if (!ghosts.length) return null;
      sound.play('run_true');
      for (const ghost of [...ghosts]) fade(ghost);
      return 'mirage';
    },
    hit: (wx, wy) => {
      for (const ghost of ghosts) {
        const { image, at } = ghost;
        if (Math.abs(wx - image.x) > art.width / 2 + 3 || wy > image.y + 4 || wy < image.y - art.height - 4) continue;
        return () => (ghosts.includes(ghost) ? { x: Math.round(at().x), y: Math.round(at().y) } : undefined);
      }
      return null;
    },
    focus: () => ({ x: spots.reduce((n, [x]) => n + x + 0.5, 0) / spots.length, y: spots.reduce((n, [, y]) => n + y + 0.5, 0) / spots.length }),
    destroy: () => {
      layer.destroy();
      wave.destroy();
      scatter.destroy();
      for (const key of casts.keys()) scene.textures.remove(key);
    },
  };
}

// ── 모래가 빠지는 마당 ──
/** 돌마개가 뽑히는 때, 강적이 다 파묻히는 때(run_drain의 때), 모래가 다시 차올라 멎는 때(ms) */
const PULL_MS = 350;
const BURY_MS = 1900;
const LEVEL_MS = 2650;
/** 모래가 움직이는 장 수, 꺼지는 깊이(px), 자리의 반지름보다 이만큼 더 끌려 들어간다(칸) */
const PITS = 34;
const PIT_DEEP = 38;
const PIT_RIM = 1.5;
/** 가운데로 휘어 들어가는 바람결의 줄 수, 한 바퀴에 휘는 정도, 멎을 때까지 감기는 줄 수 */
const ARMS = 11;
const BEND = 5.2;
const TWIST = 9;
/** 파묻히는 만큼(그림 높이의 비율) */
const BURIED = 0.46;
/** 끌려가는 작은 뼈: 가운데에서의 거리(칸)와 각(도) */
const DRAGGED: readonly (readonly [SpriteName, number, number])[] = [
  ['ruin/bn-bonelets', 3.3, 12], ['ruin/bn-pebbles', 2.7, 62], ['ruin/bn-bonelets', 2.6, 118], ['ruin/bn-vertebra', 3.4, 152], ['ruin/bn-pebbles', 3.1, 205], ['ruin/bn-bonelets', 3.5, 246], ['ruin/bn-vertebra', 2.8, 300],
];

/** t(0~1, 꺼지기 시작해서 멎을 때까지)에 가운데가 꺼진 깊이(px) */
const sag = (t: number) => PIT_DEEP * ease(t / 0.36) * (1 - ease((t - 0.52) / 0.44));
/** 가운데에서 r(0~1)인 곳이 꺼진 정도 */
const bowl = (r: number) => (r >= 1 ? 0 : (1 - r) ** 1.35 * (1 - 0.25 * r));

function drainOn(desk: TrickDesk, drain: Spots<'drain'>): Trick {
  const { host, fx } = desk;
  const { scene } = host;
  const layer = new Layer(host);
  const look = peek(desk);
  const [cx, cy] = [drain.at[0] + 0.5, drain.at[1] + 0.5];
  const plug = { x: drain.plug[0] + 0.5, y: drain.plug[1] + 0.5 };
  const wide = drain.r + PIT_RIM;
  // 반지름 한 칸이 화면에서 가로로 22.6px이다.
  const w = Math.ceil(wide * 23) * 2;
  const up = Math.ceil(w / 4);
  const h = up * 2 + PIT_DEEP + 2;

  /** 모래 바닥 한 장: 땅의 점을 뒤에서 앞으로 훑어 꺼진 만큼 내려 찍는다. 바람결은 가운데로 감겨 들어간다 */
  const pit = (i: number, out: ImageData) => {
    const t = (i + 1) / PITS;
    const deep = sag(t);
    const slope = deep / PIT_DEEP;
    // 감긴 각은 끝까지 늘고, 멎으면 그대로 남는다.
    const wound = TWIST * (1 - (1 - t) ** 1.7);
    const toCell = cellsOf();
    // 결은 빨리 생겨서 남는다.
    const lines = ease(t / 0.16) * (1 - 0.42 * ease((t - 0.72) / 0.28));
    for (let x = 0; x < w; x++) {
      let below = -1;
      for (let y = 0; y < up * 2; y++) {
        const p = toCell(x + 0.5 - w / 2, y + 0.5 - up);
        const far = Math.hypot(p.x, p.y);
        const r = far / wide;
        if (r >= 1) continue;
        const h1 = hash2(x + 11, y + 23);
        // 가장자리는 점으로 풀려 바닥에 섞인다.
        const cover = clamp((1 - r) / 0.24) * clamp(t / 0.07);
        const drop = Math.round(deep * bowl(r));
        const to = y + drop;
        if (h1 > cover) {
          below = Math.max(below, to);
          continue;
        }
        // 줄은 바깥에서 거의 곧게 들어와 가운데로 갈수록 감긴다. 끝없이 이어지게 줄 수로 나눈 나머지를 쓴다.
        const comb = (Math.atan2(p.y, p.x) / (Math.PI * 2)) * ARMS + BEND * Math.log(r + 0.16) + wound + soft(p.x + 40, p.y + 40, 1.6, 9) * 1.3;
        const wind = lines * clamp((1 - r) * 4) * (0.85 + 0.45 * soft(p.x + 60, p.y + 60 + t * 3, 0.9, 21));
        let c = sandAt(((comb % ARMS) + ARMS) % ARMS, wind, x, y, h1, sunAt(cx + p.x, cy + p.y));
        // 달을 마주 보는 비탈은 밝고 등진 비탈은 그늘진다.
        const facing = ((p.x * MOON.x + p.y * MOON.y) / Math.max(0.2, far)) * slope * clamp((1 - r) * 4);
        if (facing > 0) c = mix(c, SAND[3], Math.min(0.7, facing * 0.95));
        else c = shaded(c, Math.min(0.95, -facing * 1.3));
        c = shaded(c, slope * clamp(1 - r * 2.6) * 0.85);
        // 뒤쪽 비탈은 늘어나므로 사이를 채운다.
        for (let k = below >= 0 && to > below ? below + 1 : to; k <= to; k++) dot(out, x, k, c);
        below = to;
      }
    }
  };
  const reel = new Reel(scene, 'bone-pit', PITS, w, h, pit);
  host.onTurn(() => !layer.dead && reel.again());

  let pulled = false;
  let sunk = false;
  let shown = -1;
  let floor: Image | null = null;
  const showPit = (i: number) => {
    if (i === shown || !floor?.active) return;
    shown = i;
    floor.setTexture(reel.at(i));
  };
  const views = spriteViews(drain.pulled as SpriteName);
  const smalls = [...new Set(DRAGGED.map(([name]) => name))];
  const ready = ensureSprites([...views, ...smalls]);
  void ready.then(() => {
    if (!desk.alive()) return;
    views.forEach((name) => host.texture(name));
    scatterBones();
  });

  // 둘레에 흩어진 작은 뼈
  const bones: { image: Image; r: number; a: number; from: number; at: number }[] = [];
  const setBone = (bone: (typeof bones)[number], low = 0) => {
    const { image, r, a } = bone;
    const [x, y] = [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
    const at = layer.ground(x, y);
    image.setPosition(Math.round(at.x), Math.round(at.y + 5 + low));
    // 가운데 선 것의 앞뒤만 가린다.
    keepDepth(image, Math.round(depthOf(x - 0.5, y - 0.5) / 5) * 5 - 1);
  };
  function scatterBones() {
    for (const [name, r, deg] of DRAGGED) {
      const a = (deg * Math.PI) / 180;
      const bone = { image: null as unknown as Image, r, a, from: r, at: a };
      bone.image = layer.put(host.texture(name), () => ({ x: cx + Math.cos(bone.a) * bone.r, y: cy + Math.sin(bone.a) * bone.r }), (image) => {
        image.setOrigin(0.5, 1);
        bone.image = image;
        setBone(bone);
      });
      bones.push(bone);
    }
  }
  const drag = (t: number, deep: number) => {
    for (const bone of [...bones]) {
      // 먼 것은 늦게 끌려가고, 가까워질수록 빨라진다.
      const k = clamp((t - 0.04 - (bone.from - 2.6) * 0.1) / 0.6);
      bone.r = bone.from * (1 - k ** 1.9);
      bone.a = bone.at + 5.2 * k ** 2.2;
      if (bone.r < 0.55) {
        bones.splice(bones.indexOf(bone), 1);
        layer.drop(bone.image);
        continue;
      }
      setBone(bone, deep * bowl(bone.r / wide));
      const full = bone.image.height;
      // 가운데로 갈수록 모래에 잠긴다.
      const seen = Math.ceil(full * clamp((bone.r - 0.35) / 0.9));
      if (seen < full) bone.image.setCrop(0, 0, bone.image.width, seen).setY(bone.image.y + full - seen);
    }
  };

  /** 파묻힌 몸 앞에 쌓인 모래 */
  const heapFor = (body: number) => {
    const [hw, hh] = [Math.round(Math.min(body, 62) * 0.56) * 2, 18];
    const lee = leeward();
    return paint(scene, `bone-heap-${hw}-${lee}`, hw, hh, (g) => {
      const image = g.createImageData(hw, hh);
      for (let x = 0; x < hw; x++) {
        const u = (x + 0.5 - hw / 2) / (hw / 2);
        const top = hh - 5 - Math.round((1 - u * u) ** 1.4 * 10 + hash2(x >> 1, 5) * 2 * (1 - u * u));
        const bottom = hh - 5 + Math.round(Math.sqrt(1 - u * u) * 4.4);
        for (let y = top; y <= bottom; y++) {
          const k = (y - top) / Math.max(1, bottom - top);
          if (k > 0.62 && hash2(x, y + 40) < (k - 0.62) * 2.7) continue;
          dot(image, x, y, k < 0.12 ? SAND[3] : mix(SAND[Math.floor(hash2(x >> 1, y) * 2)], 0x5f6486, clamp(k * 0.35 + u * lee * 0.6)));
        }
      }
      g.putImageData(image, 0, 0);
    });
  };
  let heap: Image | null = null;
  const pileUp = (body: Image) => {
    const wide = body.width;
    heap = layer.put(heapFor(wide), () => ({ x: cx, y: cy }), (image) => {
      const at = layer.ground(cx, cy);
      image.setTexture(heapFor(wide)).setOrigin(0.5, 1).setPosition(at.x, at.y + 17);
      keepDepth(image, Math.round(depthOf(...drain.at) / 2.5) * 2.5 + 1);
    });
    scene.tweens.add({ targets: heap.setAlpha(0), alpha: 1, duration: 260 });
  };

  const pull = async () => {
    const prop = host.prop(...drain.plug);
    const [mobs, spot] = [desk.mobs(), desk.spot()];
    if (!prop || !mobs || !spot || pulled) return;
    desk.hold(true);
    host.halt();
    await ready;
    if (!desk.alive()) return;
    pulled = true;
    host.face(Math.sign(drain.plug[0] - drain.stand[0]), Math.sign(drain.plug[1] - drain.stand[1]));
    sound.play('run_drain');
    await fx.shake(prop, 2, PULL_MS, 1);
    if (!desk.alive()) return;
    prop.art(drain.pulled as SpriteName);
    fx.dust(plug.x, plug.y, 4, 0.8);
    grains(layer, layer.ground(plug.x, plug.y), 9, 20, 22, depthOf(...drain.plug) + 2);
    const still = calm();
    if (!still) host.shake(BURY_MS - PULL_MS, 0.0016);
    const body = mobs.imageOf(spot)!;
    const deepest = Math.round(body.height * BURIED);
    floor = layer.put(reel.at(0), () => ({ x: cx, y: cy }), (image) => {
      const at = layer.ground(cx, cy);
      if (shown >= 0) image.setTexture(reel.at(shown));
      image.setOrigin(0.5, 0).setPosition(Math.round(at.x), Math.round(at.y) - up).setDepth(DEPTH_FLOOR);
    });
    const v = { t: 0 };
    const buryAt = (BURY_MS - PULL_MS) / (LEVEL_MS - PULL_MS);
    let struck = false;
    const strike = () => {
      if (struck || !desk.alive()) return;
      struck = true;
      sunk = true;
      if (!still) host.shake(260, 0.006);
      fx.dust(cx, cy + 0.3, 9, 1.7);
      grains(layer, layer.ground(cx, cy), 16, 44, 26, depthOf(...drain.at) + 2);
      pileUp(body);
      mobs.stagger(spot);
      const at = mobs.bodyOf(spot);
      if (at) fx.hurt({ x: at.x, y: at.top - 34 }, 1, 0.9);
    };
    let puff = 0;
    await layer.tween({
      targets: v,
      t: 1,
      duration: LEVEL_MS - PULL_MS,
      onUpdate: () => {
        if (!desk.alive()) return;
        const { t } = v;
        const deep = sag(t);
        showPit(Math.min(PITS - 1, Math.floor(t * PITS)));
        drag(t, deep);
        const low = deep * bowl(0.1);
        mobs.sink(spot, Math.max(low, deepest * ease((t - 0.12) / (buryAt - 0.12))), low);
        if (!still && !struck) body.setAngle(Math.sin(t * 38) * 3.2 * Math.sin(Math.PI * clamp(t / buryAt)));
        if (!still && t > puff && !struck) {
          puff = t + 0.11;
          const a = Math.random() * Math.PI * 2;
          grains(layer, layer.ground(cx + Math.cos(a) * 1.9, cy + Math.sin(a) * 1.9), 3, 12, 8, depthOf(...drain.at) + (Math.sin(a) + Math.cos(a) > 0 ? 6 : -6));
        }
        if (t >= buryAt) strike();
      },
    });
    if (!desk.alive()) return;
    strike();
    showPit(PITS - 1);
    mobs.sink(spot, deepest, 0);
    desk.hold(false);
  };
  desk.use('run-drain', '뽑기 · 돌마개', [drain.plug], drain.stand, () => !pulled, () => void pull());

  return {
    update: () => {
      look?.update();
      if (!pulled) reel.warm();
      // 강적이 쓰러지면 앞에 쌓인 모래가 평평해지고, 세워진 돌마개도 납작하게 눕는다.
      if (heap && !desk.mobs()?.list.length) {
        host.prop(...drain.plug)?.art(drain.sprite as SpriteName);
        fx.dust(plug.x, plug.y, 5, 0.9);
        const pile = heap;
        heap = null;
        scene.tweens.add({ targets: pile, alpha: 0, duration: 700, onComplete: () => layer.drop(pile) });
      }
    },
    meet: () => (sunk ? 'drain' : null),
    // 뽑기 전에는 돌마개와 강적을 함께 담는다.
    focus: () => (pulled ? { x: cx, y: cy } : { x: (plug.x + cx) / 2, y: (plug.y + cy) / 2 }),
    gaze: () => look?.gaze() ?? 0,
    destroy: () => {
      layer.destroy();
      reel.destroy();
    },
  };
}

// ── 저절로 찍히는 발자국 ──
/** 들어선 뒤 첫 발자국까지, 한 걸음의 사이와 내가 바짝 붙었을 때의 사이(ms) */
const FIRST_MS = 1000;
const PACE_MS = 270;
const QUICK_MS = 140;
/** 한 걸음의 길이와 두 발 사이의 반(칸), 나보다 이만큼(칸) 앞서면 멈춰 기다린다 */
const STRIDE = 0.64;
const GAIT = 0.15;
const LEAD = 2.8;
/** 끝까지 이만큼(칸) 남으면 기다리지 않고 먼저 가서, 돌아선 자국이 내가 닿기 전에 보인다 */
const HOME = 1.6;
/** 돌아서는 자리가 상자 앞에서 떨어진 거리, 마지막 걸음과의 사이, 두 발의 반 너비(칸) */
const TURN_AT = 0.7;
const TURN_GAP = 0.75;
const TURN_WIDE = 0.2;
/** 끝에 닿은 뒤 돌아서기까지, 돌아선 뒤 모래가 흐르기까지(ms) */
const HALT_MS = 620;
const FACE_MS = 850;
/** 모래가 흘러내리는 때와 장 수(run_reveal: 0.92초에 상자가 보인다), 상자 둘레의 여백(px) */
const REVEAL_MS = 1500;
const REVEALS = 20;
const ROOM = { x: 18, y: 8, below: 10 } as const;
const HEADINGS = 16;
const CHEST: SpriteName = 'land/bn-chest';
const CHEST_OPEN: SpriteName = 'land/bn-chest-open';
/** 뚜껑이 들썩이는 때(runCell.ts의 LID_MS) */
const LID_MS = 240;

/** 모래에 찍힌 발 하나. 달 쪽 벽은 그늘지고 건너편 벽과 둘레는 밝다 */
function printArt(scene: Scene, heading: number, left: boolean) {
  const [w, h] = [21, 15];
  return paint(scene, `bone-print-${viewTurn()}-${heading}-${+left}`, w, h, (g) => {
    const image = g.createImageData(w, h);
    const toCell = cellsOf();
    const a = (heading / HEADINGS) * Math.PI * 2;
    const [fx, fy] = [Math.cos(a), Math.sin(a)];
    // 발바닥 안쪽이 살짝 패였다. 0보다 작으면 발자국 안이다.
    const edge = (x: number, y: number) => {
      const u = x * fx + y * fy;
      const v = (-x * fy + y * fx) * (left ? 1 : -1);
      return Math.min(Math.hypot((u - 0.1) / 0.19, (v + 0.014) / 0.118), Math.hypot((u + 0.17) / 0.112, (v - 0.014) / 0.092)) - 1;
    };
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const p = toCell(x + 0.5 - w / 2, y + 0.5 - h / 2);
        const e = edge(p.x, p.y);
        if (e < 0) dot(image, x, y, edge(p.x + MOON.x * 0.055, p.y + MOON.y * 0.055) >= 0 ? 0x8d7a66 : edge(p.x - MOON.x * 0.05, p.y - MOON.y * 0.05) >= 0 ? 0x1f2144 : DARK, 225);
        else if (edge(p.x - MOON.x * 0.075, p.y - MOON.y * 0.075) < 0) dot(image, x, y, SAND[3], 185);
      }
    }
    g.putImageData(image, 0, 0);
  });
}

/** 칸들의 가운데를 잇는 부드러운 길과, 처음부터의 거리로 그 위의 점과 가는 쪽을 찾는 법 */
function trackOf(cells: readonly Cell[]) {
  let line: Pt[] = cells.map(([x, y]) => ({ x: x + 0.5, y: y + 0.5 }));
  for (let pass = 0; pass < 2; pass++) line = [line[0], ...line.slice(1).flatMap((b, i) => [{ x: line[i].x * 0.75 + b.x * 0.25, y: line[i].y * 0.75 + b.y * 0.25 }, { x: line[i].x * 0.25 + b.x * 0.75, y: line[i].y * 0.25 + b.y * 0.75 }]), line[line.length - 1]];
  const far = [0];
  for (let i = 1; i < line.length; i++) far.push(far[i - 1] + Math.hypot(line[i].x - line[i - 1].x, line[i].y - line[i - 1].y));
  const long = far[far.length - 1];
  return {
    long,
    at: (s: number) => {
      const i = Math.max(1, far.findIndex((f) => f >= Math.min(long, s)));
      const [a, b] = [line[i - 1], line[i]];
      const k = (Math.min(long, s) - far[i - 1]) / Math.max(1e-6, far[i] - far[i - 1]);
      return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, a: Math.atan2(b.y - a.y, b.x - a.x) };
    },
    /** 그 점에서 가장 가까운 곳까지의 거리(길을 따라). 길에서 세 칸 넘게 벗어났으면 0 */
    near: (x: number, y: number) => {
      let best = 3;
      let s = 0;
      line.forEach((p, i) => {
        const d = Math.hypot(p.x - x, p.y - y);
        if (d < best) [best, s] = [d, far[i]];
      });
      return s;
    },
  };
}

/** 모래가 부풀어 흘러내리며 상자가 드러나는 한 장 */
const revealOf = () => {
  const { name, flip } = propArt(CHEST, 1, 1);
  const source = sprite(name);
  const [w, h] = [source.width, source.height];
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  if (flip) g.setTransform(-1, 0, 0, 1, w, 0);
  g.drawImage(source, 0, 0);
  const art = g.getImageData(0, 0, w, h);
  const lee = leeward();
  return (i: number, out: ImageData) => {
    const t = i / (REVEALS - 1);
    const rise = ease((t - 0.08) / 0.46);
    const swell = ease(t / 0.3) * (1 - ease((t - 0.42) / 0.55));
    const foot = ROOM.y + h - 8;
    for (let x = 0; x < out.width; x++) {
      const u = (x + 0.5 - out.width / 2) / (out.width / 2);
      const round = Math.sqrt(Math.max(0, 1 - u * u));
      // 흘러내린 모래는 옆으로 퍼지며 낮아진다.
      const heap = Math.round(swell * (19 * Math.max(0, 1 - (u * (1.35 - 0.4 * t)) ** 2) ** 1.7 + (hash2(x >> 1, 9) - 0.5) * 2));
      const wet = ease(t / 0.12) * (1 - ease((t - 0.74) / 0.26));
      const front = foot + Math.round(round * 9);
      const top = foot - heap;
      for (let y = 0; y < h; y++) {
        const from = y - Math.round((1 - rise) * (h - 6));
        if (from < 0) continue;
        const cx = x - ROOM.x;
        const ink = cx < 0 || cx >= w ? -1 : inkAt(art, cx, from);
        if (ink < 0 || (ROOM.y + y > foot + Math.round(round * 7) && rise < 1)) continue;
        // 몸을 덮은 모래는 위에서부터 줄기로 흘러 벗겨진다.
        const bare = (t - 0.4) / 0.32 - (from / h) * 0.5 + (hash2(cx >> 1, 3) - 0.5) * 0.5;
        const run = hash2(cx >> 1, Math.floor((from - t * 120) / 5) + 200);
        dot(out, x, ROOM.y + y, bare > 0.35 || (bare > 0 && run > 0.45) ? ink : SAND[Math.min(3, Math.floor(run * 2.2 + (1 - from / h) * 1.8))]);
      }
      if (round <= 0) continue;
      for (let y = top; y <= front; y++) {
        const k = (y - top) / Math.max(1, front - top);
        if (hash2(x + 5, y + 71) > wet * (1.15 - k * 0.5) * Math.min(1, round * 1.6)) continue;
        const run = hash2(x >> 1, Math.floor((y - t * 90) / 4) + 60);
        dot(out, x, y, k < 0.1 && heap > 2 ? SAND[3] : mix(mix(SAND[0], SAND[2], run * 0.45 + clamp(-u * lee) * 0.55), 0x4d5274, clamp(u * lee * 0.75 + k * 0.25)));
      }
    }
  };
};

function printsOn(desk: TrickDesk, { trails, chests }: Spots<'prints'>): Trick {
  const { host, fx } = desk;
  const { scene } = host;
  const layer = new Layer(host);
  const world = host.world();
  const ready = ensureSprites([...spriteViews(CHEST), ...spriteViews(CHEST_OPEN)]);
  let box: Image | null = null;
  let art: SpriteName = CHEST;
  const raise = (i: number, name: SpriteName) => {
    art = name;
    box ??= layer.put(grainArt(scene), () => ({ x: chests[i].at[0] + 0.5, y: chests[i].at[1] + 0.5 }), (image) => lay(host, image, art, chests[i].at));
    layer.redo(box);
  };
  if (desk.opened) {
    return {
      choose: (i, lid) => {
        lid();
        world.block(...chests[i].at);
        void ready.then(() => desk.alive() && raise(i, CHEST_OPEN));
      },
      destroy: () => layer.destroy(),
    };
  }

  const pick = Math.floor(Math.random() * trails.length);
  const { at: chest, stand } = chests[pick];
  // 묻힌 칸에 사람이 서 있으면 상자가 솟지 못하므로 처음부터 막아 둔다.
  world.block(...chest);
  const track = trackOf(trails[pick]);
  // 상자에 가리지 않게 조금 앞에서 멈추고, 돌아선 두 발자국은 걸어온 줄과 떨어진 자리에 찍힌다.
  const last = track.long - TURN_AT - TURN_GAP;
  const end = track.at(track.long - TURN_AT);
  let reel: Reel | null = null;
  void ready.then(() => {
    if (!desk.alive()) return;
    const { width, height } = sprite(propArt(CHEST, 1, 1).name);
    let draw = revealOf();
    reel = new Reel(scene, 'bone-reveal', REVEALS, width + ROOM.x * 2, height + ROOM.y + ROOM.below, (i, out) => draw(i, out));
    host.onTurn(() => {
      if (layer.dead) return;
      draw = revealOf();
      reel?.again();
    });
  });

  const print = (x: number, y: number, a: number, left: boolean) => {
    const heading = ((Math.round((a / (Math.PI * 2)) * HEADINGS) % HEADINGS) + HEADINGS) % HEADINGS;
    const image = layer.put(printArt(scene, heading, left), () => ({ x, y }), (one) => {
      const at = layer.ground(x, y);
      one.setTexture(printArt(scene, heading, left)).setPosition(Math.round(at.x) + 0.5, Math.round(at.y) + 0.5).setDepth(DEPTH_FLOOR);
    });
    scene.tweens.add({ targets: image.setAlpha(0), alpha: 1, duration: 110 });
    grains(layer, layer.ground(x, y), 3, 7, 5, depthOf(Math.floor(x), Math.floor(y)) + 0.2);
    sound.play('run_print', { at: { x, y } });
  };
  /** 두 발을 나란히 내 쪽으로 */
  const face = () => {
    const me = host.at();
    const [mx, my] = [me.x + 0.5, me.y + 0.5];
    let at: Pt = end;
    if (Math.hypot(end.x - mx, end.y - my) < 1.2) {
      // 내가 벌써 거기 서 있으면 상자 곁의 빈 칸 가운데 화면에서 가장 앞쪽에서 돌아본다. 사람에 가리지 않는다.
      const free = [[0, 1], [0, -1], [1, 0]].map(([dx, dy]) => ({ x: chest[0] + dx, y: chest[1] + dy })).filter((t) => world.isWalkable(t.x, t.y) && !host.crew().some((one) => isAt(one, [t.x, t.y])));
      free.sort((p, q) => depthOf(q.x, q.y) - depthOf(p.x, p.y));
      if (free[0]) at = { x: free[0].x + 0.5, y: free[0].y + 0.5 };
    }
    const a = Math.atan2(my - at.y, mx - at.x);
    const foot = (side: 1 | -1) => desk.alive() && print(at.x - Math.sin(a) * TURN_WIDE * side, at.y + Math.cos(a) * TURN_WIDE * side, a, side > 0);
    foot(1);
    scene.time.delayedCall(190, () => foot(-1));
  };
  let shut = true;
  const reveal = async () => {
    await ready;
    if (!desk.alive() || !reel) return;
    sound.play('run_reveal');
    const film = reel;
    const v = { t: 0 };
    let shown = -1;
    const sand = layer.put(film.at(0), () => ({ x: chest[0] + 0.5, y: chest[1] + 0.5 }), (image) => {
      lay(host, image, CHEST, chest);
      image.setPosition(image.x - ROOM.x * CHEST_BIG, image.y - ROOM.y * CHEST_BIG).setFlipX(false).setTexture(film.at(Math.max(0, shown)));
    });
    await layer.tween({
      targets: v,
      t: REVEALS - 1,
      duration: REVEAL_MS,
      onUpdate: () => {
        const i = Math.round(v.t);
        if (!sand.active || i === shown) return;
        shown = i;
        sand.setTexture(film.at(i));
      },
    });
    if (!desk.alive()) return;
    raise(pick, CHEST);
    layer.drop(sand);
    shut = false;
  };

  let next = 0;
  let head = 0;
  let left = true;
  let mood: 'walk' | 'halt' | 'face' | 'done' = 'walk';
  return {
    update: (now) => {
      reel?.warm();
      if (!next) next = now + FIRST_MS;
      if (now < next || mood === 'done') return;
      const me = host.at();
      const [mx, my] = [me.x + 0.5, me.y + 0.5];
      if (mood === 'walk') {
        const mine = track.near(mx, my);
        if (head > mine + LEAD && head < last - HOME) return;
        const at = track.at(head);
        const side = left ? 1 : -1;
        print(at.x - Math.sin(at.a) * GAIT * side, at.y + Math.cos(at.a) * GAIT * side, at.a, left);
        left = !left;
        if (head >= last) {
          mood = 'halt';
          next = now + HALT_MS;
          return;
        }
        head = Math.min(last, head + STRIDE);
        next = now + (mine > head - 1 ? QUICK_MS : PACE_MS);
      } else if (mood === 'halt') {
        if (Math.hypot(end.x - mx, end.y - my) > LEAD + HOME) return;
        face();
        mood = 'face';
        next = now + FACE_MS;
      } else {
        mood = 'done';
        void reveal();
      }
    },
    lucky: () => true,
    lit: (i) => !shut && i === pick,
    shut: (i) => shut || i !== pick,
    press: () => {
      if (!box) return;
      const x = box.x;
      scene.tweens.add({ targets: box, x: { from: x - 1, to: x + 1 }, duration: LID_MS / 4, yoyo: true, repeat: 1, onComplete: () => box?.setX(x) });
    },
    choose: async (i, lid) => {
      lid();
      await nap(LID_MS);
      if (!desk.alive()) return;
      raise(i, CHEST_OPEN);
      fx.dust(chest[0] + 0.5, chest[1] + 0.8, 3, 0.7);
    },
    // 발자국이 간 데까지를 함께 담고, 끝나면 상자를 본다.
    focus: () => (mood === 'walk' ? track.at(Math.min(last, head + 1)) : { x: (stand[0] + chest[0]) / 2 + 0.5, y: chest[1] + 0.5 }),
    destroy: () => {
      layer.destroy();
      reel?.destroy();
    },
  };
}

// ── 자리를 바꾸는 항아리 ──
/** 들어선 뒤 빛이 내려오기까지, 내려오는 때, 뚜껑이 닫히고 첫 바람까지(ms) */
const WISP_AT_MS = 700;
const WISP_MS = 1150;
const LID_AT_MS = 520;
/** 자리를 바꾸는 번수와 사이, 미끄러지는 때(run_urns의 0.15~0.75초) */
const SWAPS = 3;
const SWAP_EVERY_MS = 1250;
const SLIDE_AT_MS = 150;
const SLIDE_MS = 620;
/** 스쳐 갈 때 앞뒤로 비키는 폭(칸) */
const SIDESTEP = 0.62;
const WISP_UP = 78;
/** 항아리 아가리의 높이(px) */
const MOUTH_UP = 27 * CHEST_BIG;

const wispArt = (scene: Scene) =>
  paint(scene, 'bone-wisp', 40, 40, (g) => {
    const light = g.createRadialGradient(20, 20, 0, 20, 20, 20);
    for (const [at, k] of [[0, 0.85], [0.18, 0.5], [0.45, 0.16], [1, 0]]) light.addColorStop(at, `rgba(198,220,255,${k})`);
    g.fillStyle = light;
    g.fillRect(0, 0, 40, 40);
    g.fillStyle = '#f4f8ff';
    g.fillRect(18, 17, 4, 6);
    g.fillRect(17, 18, 6, 4);
  });
/** 낮게 스치는 모래바람 한 가닥 */
const gustArt = (scene: Scene) =>
  paint(scene, 'bone-gust', 72, 5, (g) => {
    for (let line = 0; line < 3; line++)
      for (let x = line * 7; x < 72 - line * 9; x++) {
        const k = Math.sin((Math.PI * (x + 1)) / 73) * (0.8 - line * 0.18);
        if (hash2(x >> 1, line + 4) > k + 0.2) continue;
        g.fillStyle = `rgba(222,200,156,${k.toFixed(2)})`;
        g.fillRect(x, line * 2, 1, 1);
      }
  });

function urnsOn(desk: TrickDesk, urns: Spots<'urns'>, chests: Spots<'chests'>): Trick {
  const { host, fx } = desk;
  const { scene } = host;
  const layer = new Layer(host);
  const names = { shut: urns.sprite, open: urns.open, glow: urns.glow } as Record<'shut' | 'open' | 'glow', SpriteName>;
  const ready = ensureSprites(Object.values(names).flatMap(spriteViews));
  /** 항아리 셋: slot은 지금 선 자리, (dx, dy)는 거기서 비켜 있는 만큼(칸) */
  const jars = chests.map((_, slot) => ({ slot, dx: 0, dy: 0, art: names.shut, image: null as Image | null }));
  type Jar = (typeof jars)[number];
  const redo = (jar: Jar) => jar.image && layer.redo(jar.image);
  const wear = (jar: Jar, art: SpriteName) => {
    jar.art = art;
    redo(jar);
  };
  // 맵에 선 항아리를 같은 자리의 내 그림으로 바꾼다. 칸은 그대로 막혀 있다.
  const mine = ready.then(() => {
    if (!desk.alive()) return;
    for (const jar of jars) {
      const spot = () => chests[jar.slot].at;
      jar.image = layer.put(grainArt(scene), () => ({ x: spot()[0] + jar.dx + 0.5, y: spot()[1] + jar.dy + 0.5 }), (image) => lay(host, image, jar.art, spot(), jar.dx, jar.dy));
    }
    chests.forEach(({ at }) => host.prop(...at)?.art(null));
  });
  const mouth = (jar: Jar) => {
    const [x, y] = chests[jar.slot].at;
    const at = layer.ground(x + 0.5, y + 0.5);
    return { x: at.x, y: at.y - MOUTH_UP };
  };
  const at = (slot: number) => jars.find((jar) => jar.slot === slot)!;

  if (desk.opened) {
    return {
      choose: (i, lid) => {
        lid();
        void mine.then(() => desk.alive() && wear(at(i), names.open));
      },
      destroy: () => layer.destroy(),
    };
  }

  const real = jars[Math.floor(Math.random() * jars.length)];
  let settled = false;
  /** 달빛 나는 것이 항아리로 들어가거나(down) 나와서 떠오른다 */
  const wisp = async (jar: Jar, down: boolean) => {
    const to = mouth(jar);
    const light = scene.add.image(to.x, to.y, wispArt(scene)).setBlendMode('ADD').setDepth(DEPTH_OVER).setAlpha(0);
    layer.keep(light);
    const v = { t: 0 };
    const sway = calm() ? 0 : 1;
    await layer.tween({
      targets: v,
      t: 1,
      duration: down ? WISP_MS : 1000,
      ease: 'Sine.easeInOut',
      onUpdate: () => {
        if (!light.active) return;
        const high = down ? 1 - v.t : v.t;
        const here = mouth(jar);
        light.setPosition(Math.round(here.x + Math.sin(high * 7) * 13 * high * sway), Math.round(here.y - WISP_UP * high)).setAlpha(down ? clamp(v.t * 4) : clamp((1 - v.t) * 2.4));
      },
    });
    if (light.active) scene.tweens.add({ targets: light, alpha: 0, duration: 200, onComplete: () => layer.drop(light) });
  };
  const gust = (a: Jar, b: Jar) => {
    if (calm()) return;
    const [p, q] = [mouth(a), mouth(b)];
    const right = Math.random() < 0.5 ? 1 : -1;
    for (let i = 0; i < 5; i++) {
      const x = (p.x + q.x) / 2 - right * (70 + Math.random() * 40);
      const y = (p.y + q.y) / 2 + MOUTH_UP - 16 + i * 9;
      const streak = scene.add.image(x, y, gustArt(scene)).setFlipX(right < 0).setAlpha(0).setDepth(DEPTH_OVER);
      layer.keep(streak);
      const delay = i * 50;
      scene.tweens.add({ targets: streak, x: x + right * 150, delay, duration: 720, ease: 'Sine.easeInOut', onComplete: () => layer.drop(streak) });
      scene.tweens.chain({ targets: streak, tweens: [{ alpha: 0.8, delay, duration: 200 }, { alpha: 0, delay: 180, duration: 320 }] });
    }
  };
  /** 두 항아리가 서로 비켜 가며 자리를 바꾼다 */
  const swap = async (a: Jar, b: Jar) => {
    sound.play('run_urns');
    gust(a, b);
    await nap(SLIDE_AT_MS);
    if (!desk.alive()) return;
    const [from, to] = [chests[a.slot].at, chests[b.slot].at];
    const go = { x: to[0] - from[0], y: to[1] - from[1] };
    const long = Math.hypot(go.x, go.y);
    const v = { t: 0 };
    for (const { at: cell } of [chests[a.slot], chests[b.slot]]) fx.dust(cell[0] + 0.5, cell[1] + 0.7, 2, 0.5);
    await layer.tween({
      targets: v,
      t: 1,
      duration: SLIDE_MS,
      ease: 'Sine.easeInOut',
      onUpdate: () => {
        const bow = Math.sin(v.t * Math.PI) * SIDESTEP;
        for (const [jar, k] of [[a, 1], [b, -1]] as const) {
          jar.dx = k * (go.x * v.t - (go.y / long) * bow);
          jar.dy = k * (go.y * v.t + (go.x / long) * bow);
          redo(jar);
        }
      },
    });
    if (!desk.alive()) return;
    [a.slot, b.slot] = [b.slot, a.slot];
    for (const jar of [a, b]) {
      jar.dx = jar.dy = 0;
      redo(jar);
      const [x, y] = chests[jar.slot].at;
      fx.dust(x + 0.5, y + 0.7, 2, 0.5);
    }
  };
  const show = async () => {
    await mine;
    if (!desk.alive()) return;
    sound.play('trip_glow');
    wear(real, names.open);
    await wisp(real, true);
    if (!desk.alive()) return;
    wear(real, names.glow);
    await nap(LID_AT_MS);
    if (!desk.alive()) return;
    wear(real, names.shut);
    await nap(380);
    // 같은 짝이 이어지지 않고, 빛이 든 것은 적어도 두 번 움직인다.
    const pairs = [[0, 1], [1, 2], [0, 2]] as const;
    let last = -1;
    let moved = 0;
    for (let n = 0; n < SWAPS; n++) {
      if (!desk.alive()) return;
      const must = moved < 2 && SWAPS - n <= 2 - moved;
      const fit = pairs.map((_, i) => i).filter((i) => i !== last && (!must || pairs[i].some((slot) => slot === real.slot)));
      last = fit[Math.floor(Math.random() * fit.length)];
      const [a, b] = pairs[last];
      if (a === real.slot || b === real.slot) moved++;
      const began = performance.now();
      await swap(at(a), at(b));
      await nap(Math.max(0, SWAP_EVERY_MS - (performance.now() - began)));
    }
    settled = true;
  };
  let from = 0;
  let begun = false;
  return {
    thing: '항아리',
    lit: () => true,
    update: (now) => {
      if (begun || desk.held() || !host.free()) return void (from = begun ? from : now);
      from ||= now;
      if (now - from < WISP_AT_MS) return;
      begun = true;
      void show();
    },
    lucky: (i) => at(i) === real,
    shut: () => !settled,
    press: (i) => {
      const { image } = at(i);
      if (!image) return;
      const { x } = image;
      scene.tweens.add({ targets: image, x: { from: x - 1, to: x + 1 }, duration: LID_MS / 4, yoyo: true, repeat: 1, onComplete: () => image.active && image.setX(x) });
    },
    choose: async (i, lid) => {
      lid();
      await nap(LID_MS);
      if (!desk.alive()) return;
      const jar = at(i);
      wear(jar, jar === real ? names.glow : names.open);
      if (jar !== real) {
        await nap(260);
        if (!desk.alive()) return;
        wear(real, names.glow);
      }
      await wisp(real, false);
      if (desk.alive()) wear(real, names.open);
    },
    destroy: () => layer.destroy(),
  };
}

/** 달밤 모래밭의 기믹 */
export const BONE_TRICKS: LandTricks = {
  make(desk) {
    const { kind, name, spots } = desk;
    if (kind === 'fight' && name === 'mirage' && spots.mirage) return mirageOn(desk, spots.mirage.spots);
    if (kind === 'elite' && name === 'drain' && spots.drain) return drainOn(desk, spots.drain);
    if (kind === 'boss' && spots.foe) return lordOn(desk);
    if (kind === 'chest' && spots.prints) return printsOn(desk, spots.prints);
    if (kind === 'chest' && spots.urns && spots.chests) return urnsOn(desk, spots.urns, spots.chests);
    return null;
  },
  seat: ({ mirage }, name) => {
    if (!mirage || name !== 'mirage') return undefined;
    const [x, y] = mirage.spots[Math.floor(Math.random() * mirage.spots.length)];
    return [x, y, STROLL];
  },
};
