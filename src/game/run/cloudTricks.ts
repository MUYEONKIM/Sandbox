import type Phaser from 'phaser';
import { ensureSprites, spriteViews, type SpriteName } from '../../art/sprites';
import { depthOf, gridToWorld } from '../../iso';
import { sound } from '../../sound/engine';
import { BOLT_NEAR_MS } from '../galeSky';
import type { RunSpots } from '../runMaps';
import type { Tile } from '../world';
import { Layer } from './layer';
import type { LandTricks, Trick, TrickDesk } from './trick';

/**
 * 구름 위 작은 맵의 기믹 넷(2026-12-28): 번개에 드러나는 무리, 세우는 피뢰침, 오가는 구름 발판, 속이 비치는 꽃봉오리.
 * 번개의 때는 하늘의 것(galeSky.ts)을 그대로 듣는다. 움직임을 줄인 기기에서는 번쩍이지 않고 천천히 밝아졌다 어두워진다.
 */
type Image = Phaser.GameObjects.Image;
type XY = readonly [x: number, y: number];
type Spots<K extends keyof RunSpots> = NonNullable<RunSpots[K]>;

/** 들어선 뒤 첫 번개까지(ms) */
const FIRST_MS = 3000;
/** 구름이 걷혀 멈춰 있는 때(ms). 두 칸 밖에서 보고 손가락으로 눌러 닿는 데 0.9초쯤 걸린다 */
const FREEZE_MS = 1400;
const FREEZE_CALM_MS = 2400;
/** 천둥은 빛보다 늦다 */
const THUNDER_MS = 160;

const calm = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const nap = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** 화면의 두 점(px)을 잇는 번개 한 줄기가 두 번 깜박이고 사라진다 */
let bolts = 0;
function bolt(layer: Layer, a: { x: number; y: number }, b: { x: number; y: number }, depth: number) {
  const { scene } = layer.host;
  const key = `cloud-bolt-${bolts++}`;
  const PAD = 14;
  const left = Math.floor(Math.min(a.x, b.x)) - PAD;
  const top = Math.floor(Math.min(a.y, b.y)) - PAD;
  const c = document.createElement('canvas');
  c.width = Math.ceil(Math.abs(a.x - b.x)) + PAD * 2;
  c.height = Math.ceil(Math.abs(a.y - b.y)) + PAD * 2;
  const g = c.getContext('2d')!;
  const far = Math.hypot(b.x - a.x, b.y - a.y);
  const n = Math.max(3, Math.round(far / 17));
  const side = { x: -(b.y - a.y) / far, y: (b.x - a.x) / far };
  const points = Array.from({ length: n + 1 }, (_, i) => {
    const off = i && i < n ? (Math.random() - 0.5) * 17 : 0;
    return [Math.round(a.x + ((b.x - a.x) * i) / n + side.x * off - left), Math.round(a.y + ((b.y - a.y) * i) / n + side.y * off - top)] as const;
  });
  for (const [width, color] of [[7, 'rgba(96,142,255,.28)'], [4, 'rgba(150,190,255,.6)'], [2, '#f4f8ff']] as const) {
    g.strokeStyle = color;
    g.lineWidth = width;
    g.lineJoin = 'round';
    g.beginPath();
    for (const [x, y] of points) g.lineTo(x, y);
    g.stroke();
  }
  scene.textures.addCanvas(key, c);
  const image = scene.add.image(left, top, key).setOrigin(0, 0).setDepth(depth);
  const done = () => {
    image.destroy();
    if (scene.textures.exists(key)) scene.textures.remove(key);
  };
  scene.tweens.chain({ targets: image, tweens: [{ alpha: 1, duration: 70 }, { alpha: 0.35, duration: 40 }, { alpha: 1, duration: 60 }, { alpha: 0, duration: 230 }], onComplete: done, onStop: done });
}

// ── 번개에 드러나는 무리 ──
function flashOn(desk: TrickDesk): Trick {
  const { host } = desk;
  const { gale, scene } = host;
  const layer = new Layer(host);
  const still = calm();
  let timers: Phaser.Time.TimerEvent[] = [];
  const later = (ms: number, act: () => void) => void timers.push(scene.time.delayedCall(ms, () => desk.alive() && act()));

  const tell = (phase: 'near' | 'strike') => {
    const [mobs, spot] = [desk.mobs(), desk.spot()];
    if (!mobs || !spot || desk.held()) return;
    if (phase === 'near') {
      // 치기 전에 구름 속이 먼저 깜박인다.
      timers = [];
      if (still) return mobs.glow(spot, 0.45);
      [0.3, 0.05, 0.4, 0.15, 0.6].forEach((k, i) => later((i * BOLT_NEAR_MS) / 5, () => mobs.glow(spot, k)));
      return;
    }
    if (!mobs.bare(spot, still ? FREEZE_CALM_MS : FREEZE_MS, still)) return;
    const body = mobs.bodyOf(spot);
    if (body && !still) bolt(layer, { x: body.x + 22, y: body.top - 150 }, { x: body.x, y: body.top + 8 }, (mobs.imageOf(spot)?.depth ?? 0) + 1);
    later(THUNDER_MS, () => sound.play('run_thunder'));
  };
  gale.bolts.add(tell);
  gale.soon(FIRST_MS);
  return {
    meet: () => {
      const [mobs, spot] = [desk.mobs(), desk.spot()];
      if (!mobs || !spot || !mobs.caught(spot)) return null;
      sound.play('trip_wake');
      mobs.stagger(spot);
      return 'flash';
    },
    destroy: () => {
      gale.bolts.delete(tell);
      for (const timer of timers) timer.remove();
      layer.destroy();
    },
  };
}

// ── 피뢰침 ──
/** run_rod와 run_strike의 때(ms): 쇠사슬이 감기고, 다 서고, 번개가 떨어진다 */
const CHAIN_MS = 620;
const RISE_MS = 530;
const FALL_AT = 1750;
/** 번개가 피뢰침에서 강적으로 튀기까지(ms), 강적의 몸 가운데 높이(px) */
const JUMP_MS = 110;
const BODY_UP = 40;
/** 세운 그림에서 바늘의 자리(왼쪽에서, px) */
const NEEDLE_X = 11;

function rodOn(desk: TrickDesk, rod: Spots<'rod'>): Trick {
  const { host, fx, spots } = desk;
  const layer = new Layer(host);
  const raised = rod.raised as SpriteName;
  const [x, y] = rod.at;
  const foot = { x: x + 1, y: y + 0.5 };
  let used = false;
  let struck = false;
  const ready = ensureSprites(spriteViews(raised));

  const pull = async () => {
    const prop = host.prop(x, y);
    if (!prop || used) return;
    used = true;
    desk.hold(true);
    host.halt();
    host.face(x - rod.stand[0], y - rod.stand[1]);
    await ready;
    const t0 = performance.now();
    sound.play('run_rod');
    await fx.shake(prop, 4, CHAIN_MS, 1);
    if (!desk.alive()) return;
    prop.art(raised);
    // 누운 자리에서 위로 일어선다.
    const parts = prop.images().map((image) => ({ image, top: image.y, h: image.frame.height }));
    const v = { k: 0.4 };
    const rise = () => parts.forEach(({ image, top, h }) => image.active && image.setScale(1, v.k).setY(top + h * (1 - v.k)));
    rise();
    await layer.tween({ targets: v, k: 1, duration: RISE_MS, ease: 'Back.easeOut', onUpdate: rise });
    if (!desk.alive()) return;
    prop.relay();
    fx.dust(foot.x, foot.y, 5, 1.1);
    host.shake(120, 0.002);
    await nap(Math.max(0, FALL_AT - (performance.now() - t0)));
    if (!desk.alive()) return;
    // 바늘 끝은 그림의 한쪽에 있고, 옆에서 보는 그림(-x)은 좌우가 바뀌어 있다.
    const [first] = prop.images();
    if (!first) return;
    const { width } = first.texture.getSourceImage();
    const flip = first.texture.key.endsWith('-x') !== first.flipX;
    const left = first.x - (first.flipX ? width - first.frame.cutX - first.frame.cutWidth : first.frame.cutX);
    const tip = { x: left + (flip ? width - NEEDLE_X : NEEDLE_X), y: first.y + 2 };
    const [fx0, fy0] = [rod.hit[0], rod.hit[1]];
    const body = layer.ground(fx0 + 0.5, fy0 + 0.5);
    const depth = Math.max(depthOf(x + 1, y), depthOf(fx0, fy0)) + 3;
    sound.play('run_strike');
    bolt(layer, { x: tip.x + 34, y: tip.y - 210 }, tip, depth);
    await nap(JUMP_MS);
    if (!desk.alive()) return;
    bolt(layer, tip, { x: body.x, y: body.y - BODY_UP }, depth);
    if (!calm()) host.shake(220, 0.006);
    const [mobs, spot] = [desk.mobs(), desk.spot()];
    if (mobs && spot) {
      struck = true;
      const at = mobs.bodyOf(spot);
      mobs.stagger(spot);
      if (at) fx.hurt({ x: at.x, y: at.top - 34 }, 1, 0.9);
    }
    fx.dust(fx0 + 0.5, fy0 + 0.5, 5, 1.2);
    desk.hold(false);
  };
  desk.use('run-rod', '당기기 · 쇠사슬', [[x, y], [x + 1, y]], rod.stand, () => !used, () => void pull());
  return {
    meet: () => (struck ? 'rod' : null),
    // 세우기 전에는 피뢰침과 강적을 함께 담는다.
    focus: () => (used ? null : { x: (foot.x + spots.foe!.at[0] + 0.5) / 2, y: (foot.y + spots.foe!.at[1] + 0.5) / 2 }),
    destroy: () => layer.destroy(),
  };
}

// ── 구름 발판 ──
/** 물가에 닿아 있는 때와 건너는 때(ms) */
const DOCK_MS = 1900;
const CROSS_MS = 1400;
/** 닿기 이만큼 앞에 소리를 낸다. 떠나기까지 이만큼은 남아야 올라선다(ms) */
const CHIME_MS = 250;
const BOARD_MS = 260;
/** 그림의 아래 끝에서 윗면 가운데까지(px) */
const RAFT_UP = 32;
const ease = (t: number) => t * t * (3 - 2 * t);

/** 들어선 뒤 건너편의 발판이 떠나기까지(ms) */
const COME_MS = 700;
/** 발판의 때: 어느 물가(0은 들어온 쪽)에서, 떠난 지 얼마나 됐는지(닿아 있으면 0보다 작고, 그만큼 남았다) */
function raftAt(now: number): { side: 0 | 1; past: number } {
  const half = DOCK_MS + CROSS_MS;
  const t = ((now % (half * 2)) + half * 2) % (half * 2);
  return { side: t < half ? 0 : 1, past: (t % half) - DOCK_MS };
}

function driftOn(desk: TrickDesk, drift: Spots<'drift'>): Trick {
  const { host } = desk;
  const world = host.world();
  const layer = new Layer(host);
  const { a, b, over } = drift;
  /** 건너는 쪽(칸 방향)과 발판이 가는 거리(칸) */
  const way: XY = [Math.sign(b[0][0] - a[0][0]), Math.sign(b[0][1] - a[0][1])];
  const along = (t: { x: number; y: number }) => (t.x - a[0][0]) * way[0] + (t.y - a[0][1]) * way[1];
  const wide = along({ x: b[0][0], y: b[0][1] });
  const go = wide - 3;
  const docks: readonly (readonly XY[])[] = [over.filter(([x, y]) => along({ x, y }) <= 2), over.filter(([x, y]) => along({ x, y }) >= wide - 2)];
  const shores = [a, b] as const;
  world.rafts = docks.map((cells) => cells.map(([x, y]) => ({ x, y })));
  const middle = { x: over.reduce((n, [x]) => n + x + 0.5, 0) / over.length, y: over.reduce((n, [, y]) => n + y + 0.5, 0) / over.length };
  const home = { x: docks[0].reduce((n, [x]) => n + x + 0.5, 0) / docks[0].length, y: docks[0].reduce((n, [, y]) => n + y + 0.5, 0) / docks[0].length };
  const high = (world.raftLift = world.groundLift(...a[0]));
  const born = host.scene.time.now;
  const clock = () => host.scene.time.now - born + DOCK_MS * 2 + CROSS_MS - COME_MS;
  let k = 1;
  const at = () => ({ x: home.x + way[0] * go * k, y: home.y + way[1] * go * k });
  const place = (image: Image) => {
    const { x, y } = at();
    const p = gridToWorld(x, y);
    image.setOrigin(0.5, 1).setPosition(Math.round(p.x), Math.round(p.y - high + RAFT_UP));
    const deep = Math.round((depthOf(x - 1, y - 1) - 0.4) * 4) / 4;
    if (image.depth !== deep) image.setDepth(deep);
  };
  let raft: Image | null = null;
  void ensureSprites([drift.sprite as SpriteName]).then(() => {
    if (desk.alive()) raft = layer.put(host.texture(drift.sprite as SpriteName), at, place);
  });

  /** 닿아 있는 물가. 떠 있으면 -1 */
  let docked = -1;
  let chimed = false;
  let riding = false;
  let want: Tile | null = null;
  let triedAt = 0;
  const same = (cells: readonly XY[], t: Tile) => cells.some(([x, y]) => x === t.x && y === t.y);
  const sideOf = (t: Tile): 0 | 1 => (along(t) * 2 < wide ? 0 : 1);
  const rowOf = (cells: readonly XY[], t: Tile): Tile => {
    const [x, y] = [...cells].sort((p, q) => Math.hypot(p[0] - t.x, p[1] - t.y) - Math.hypot(q[0] - t.x, q[1] - t.y))[0];
    return { x, y };
  };
  /** 지금 올라설 수 있으면 발판의 칸, 아니면 기다릴 물가의 칸 */
  const next = (side: 0 | 1, past: number): Tile => rowOf(docked === side && past < -BOARD_MS ? docks[side] : shores[side], host.tile());

  return {
    update: (now) => {
      const { side, past } = raftAt(clock());
      const was = docked;
      docked = past < 0 ? side : -1;
      if (docked !== was) {
        if (was >= 0) world.lay(docks[was], false);
        if (docked >= 0) world.lay(docks[docked], true);
      }
      const t = past < 0 ? 0 : ease(past / CROSS_MS);
      const to = side ? 1 - t : t;
      if (to !== k) {
        k = to;
        if (raft) place(raft);
      }
      const near = past > CROSS_MS - CHIME_MS;
      if (near && !chimed) sound.play('run_float', { at: rowOf(shores[1 - side], host.tile()) });
      chimed = near;

      const body = host.body();
      const me = host.tile();
      if (riding) {
        if (body.gliding) return;
        riding = false;
        desk.hold(false);
        const goal = want ?? rowOf(shores[sideOf(me)], me);
        want = null;
        host.walkTo(goal);
        return;
      }
      if (docked < 0 && same(docks[side], me)) {
        const sign = side ? -1 : 1;
        host.halt();
        if (past < CROSS_MS / 3) {
          riding = true;
          desk.hold(true);
          host.glide({ x: me.x + way[0] * go * sign, y: me.y + way[1] * go * sign }, CROSS_MS - past, true);
        } else host.stand(rowOf(shores[side], me), [way[0] * sign, way[1] * sign]);
        return;
      }
      // 물가에서 기다리다가 닿으면 올라선다.
      if (!want || body.moving || desk.held() || !host.free() || now < triedAt) return;
      const here = sideOf(me);
      if (docked !== here || past > -BOARD_MS || same(docks[here], me)) return;
      triedAt = now + 200;
      host.walkTo(rowOf(docks[here], me));
    },
    via: (to) => {
      if (!to) {
        want = null;
        return null;
      }
      const { side, past } = raftAt(clock());
      const here = sideOf(host.tile());
      const gap = same(over, to);
      if (gap && want) return null;
      if (!gap && (sideOf(to) === here || world.isVoid(to.x, to.y))) {
        want = null;
        return null;
      }
      want = gap ? rowOf(shores[1 - here], to) : to;
      return next(here, side === here ? past : 0);
    },
    get waiting() {
      return riding || want !== null;
    },
    lucky: () => true,
    focus: () => (sideOf(host.tile()) ? null : middle),
    destroy: () => {
      if (docked >= 0) world.lay(docks[docked], false);
      world.rafts = [];
      layer.destroy();
    },
  };
}

// ── 꽃봉오리 ──
/** 그림자가 비치는 때: 번쩍 비치고 머물다 스러진다(ms). 줄인 기기는 천천히 비친다 */
const SHOW = { in: 70, stay: 620, out: 700 } as const;
const SHOW_CALM = { in: 900, stay: 1500, out: 900 } as const;
/** 봉오리가 벌어지는 때(run_bud의 때, ms) */
const OPEN_MS = 500;

function bloomOn(desk: TrickDesk, bloom: Spots<'bloom'>): Trick {
  const { host, fx } = desk;
  const { gale, scene } = host;
  const layer = new Layer(host);
  const still = calm();
  const real = Math.floor(Math.random() * bloom.buds.length);
  const inside = (i: number) => (i === real ? bloom.big : bloom.small) as SpriteName;
  const open = bloom.open as SpriteName;
  let over: Image[] = [];
  let done = desk.opened;

  /** 닫힌 봉오리의 그림 위에 꼭 맞춰 얹는다(가운데 아래) */
  const lay = (i: number, image: Image) => {
    const tree = host.tree(...bloom.buds[i]);
    if (!tree) return;
    image.setOrigin(0.5, 1).setDepth(tree.depth + 0.1);
    image.setPosition(Math.round(tree.x - tree.displayOriginX + tree.width / 2), Math.round(tree.y - tree.displayOriginY + tree.height));
  };
  const ready = ensureSprites([bloom.big, bloom.small, bloom.open] as SpriteName[]).then(() => {
    if (!desk.alive()) return;
    over = bloom.buds.map(([x, y], i) => layer.put(host.texture(inside(i)), () => ({ x: x + 0.5, y: y + 0.5 }), (image) => lay(i, image)).setAlpha(0));
  });

  const tell = (phase: 'near' | 'strike') => {
    if (done || !over.length) return;
    scene.tweens.killTweensOf(over);
    if (phase === 'near') return void (still || scene.tweens.add({ targets: over, alpha: 0.22, duration: BOLT_NEAR_MS }));
    const { in: rise, stay, out } = still ? SHOW_CALM : SHOW;
    scene.tweens.chain({ targets: over, tweens: [{ alpha: 1, duration: rise }, { alpha: 0, delay: stay, duration: out, ease: 'Sine.easeInOut' }] });
    scene.time.delayedCall(THUNDER_MS, () => desk.alive() && sound.play('run_thunder'));
  };
  if (!done) {
    gale.bolts.add(tell);
    gale.soon(FIRST_MS);
  }
  const flower = (i: number) => {
    const image = over[i];
    if (!image) return;
    host.tree(...bloom.buds[i])?.setVisible(false);
    image.setTexture(host.texture(open)).setAlpha(1);
    lay(i, image);
  };

  return {
    thing: '꽃봉오리',
    lucky: (i) => i === real,
    press: (i) => {
      done = true;
      scene.tweens.killTweensOf(over);
      for (const image of over) image.setAlpha(0);
      const tree = host.tree(...bloom.buds[i]);
      if (tree) scene.tweens.add({ targets: tree, x: tree.x + 1, duration: 60, yoyo: true, repeat: 2 });
    },
    choose: async (i, _lid, quiet) => {
      await ready;
      if (!desk.alive()) return;
      if (quiet) return flower(i);
      sound.play('run_bud');
      const tree = host.tree(...bloom.buds[i]);
      if (tree) await layer.tween({ targets: tree, scaleX: 1.08, scaleY: 0.94, duration: OPEN_MS, ease: 'Sine.easeIn' });
      if (!desk.alive()) return;
      flower(i);
      fx.light(...bloom.buds[i]);
      // 큰 것은 따로 있었다.
      if (i !== real) scene.tweens.add({ targets: over[real], alpha: 0.85, duration: 380 });
    },
    destroy: () => {
      gale.bolts.delete(tell);
      layer.destroy();
    },
  };
}

/** 구름 위의 기믹 */
export const CLOUD_TRICKS: LandTricks = {
  make(desk) {
    const { kind, name, spots } = desk;
    if (kind === 'fight' && name === 'flash' && spots.flash) return flashOn(desk);
    if (kind === 'elite' && name === 'rod' && spots.rod && spots.foe) return rodOn(desk, spots.rod);
    if (kind === 'chest' && spots.drift) return driftOn(desk, spots.drift);
    if (kind === 'chest' && spots.bloom) return bloomOn(desk, spots.bloom);
    return null;
  },
  roam: ({ flash }, name) => (flash && name === 'flash' ? { cover: { cells: flash.drift, ms: 1000 } } : undefined),
};
