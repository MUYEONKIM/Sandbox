import type Phaser from 'phaser';
import { groundPoint, sprite } from '../../art/sprites';
import { depthOf } from '../../iso';
import { sound } from '../../sound/engine';
import type { RunCell as Cell, RunSpots } from '../runMaps';
import { Layer, paint } from './layer';
import { above, lordOn, peek } from './peek';
import { mid, type LandTricks, type Trick, type TrickDesk } from './trick';
import { CHEST_BIG } from './treasure';

type Image = Phaser.GameObjects.Image;
type Pt = { x: number; y: number };
type At<K extends keyof RunSpots> = NonNullable<RunSpots[K]>;
const center = ([x, y]: Cell) => ({ x: x + 0.5, y: y + 0.5 });
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (k: number) => Math.max(0, Math.min(1, k));
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const face = ({ host }: TrickDesk, [x, y]: Cell) => {
  host.halt();
  const t = host.tile();
  host.face(Math.sign(x - t.x), Math.sign(y - t.y));
};

/** 불티와 김은 처음에 한 번 올린 그림을 옮긴다. 땅 점을 기억해 두어 화면을 돌려도 따라간다. */
class Ash extends Layer {
  readonly quiet = calm();
  readonly smoke = this.host.texture('ruin/va-smoke');
  readonly ember = paint(this.host.scene, 'va-ember', 15, 13, (g) => {
    for (const [r, c] of [[6, '#ff370022'], [4, '#ff4e1077'], [2, '#ff9021'], [1, '#fff7ad']] as const) {
      g.fillStyle = c;
      for (let y = -r; y <= r; y++) {
        const half = Math.floor(Math.sqrt(r * r - y * y));
        g.fillRect(7 - half, 6 + y, 2 * half + 1, 1);
      }
    }
  });

  constructor(readonly desk: TrickDesk) {
    super(desk.host);
    const atlas = this.host.scene.textures.get(this.smoke);
    if (!atlas.has('0')) for (let i = 0; i < 4; i++) atlas.add(String(i), 0, (i % 2) * 72, (i >> 1) * 72, 72, 72);
  }

  pin(key: string, p: Pt, up = 0, z = 5) {
    return this.put(key, () => p, (im) => {
      const g = this.ground(p.x, p.y);
      im.setPosition(Math.round(g.x), Math.round(g.y) - up).setDepth(z === 0 ? 0.72 : depthOf(Math.floor(p.x), Math.floor(p.y)) + z);
    });
  }

  puff(p: Pt, frame: number, size: number, up: number, ms: number, rise: number, alpha = 1) {
    const im = this.pin(this.smoke, p, up, 12).setFrame(String(frame)).setOrigin(0.5, 1).setScale(size * 0.55).setAlpha(alpha);
    const motion = { k: 0 };
    this.host.scene.tweens.add({
      targets: motion, k: 1, duration: ms,
      onUpdate: () => {
        if (!im.active) return;
        const k = motion.k;
        const g = this.ground(p.x, p.y);
        im.setY(Math.round(g.y - up - (this.quiet ? 0 : rise * k))).setScale(size * (this.quiet ? 0.9 : 0.55 + 0.6 * Math.min(1, k * 3))).setAlpha(alpha * clamp((1 - k) * 1.6));
      },
      onComplete: () => this.drop(im),
    });
  }

  burst(p: Pt, up: number, count: number) {
    if (this.quiet) return;
    const rock = this.host.texture('ruin/va-ball');
    for (let i = 0; i < count; i++) {
      const rubble = i % 3 === 0;
      const im = this.pin(rubble ? rock : this.ember, p, up, 14);
      const a = (i * 2.4) % (Math.PI * 2);
      const d = 12 + (i * 19) % 55;
      const h = 13 + (i * 13) % 37;
      im.setScale(rubble ? 0.18 + 0.05 * (i % 4) : 0.48 + 0.14 * (i % 3));
      const v = { k: 0 };
      this.host.scene.tweens.add({
        targets: v, k: 1, duration: 380 + (i * 67) % 490,
        onUpdate: () => {
          if (!im.active) return;
          const g = this.ground(p.x, p.y);
          const k = v.k;
          im.setPosition(Math.round(g.x + Math.cos(a) * d * k), Math.round(g.y - (1 - k) * (up + 4 * h * k) + Math.sin(a) * d * k / 2)).setAlpha(clamp(4 - 4 * k));
        },
        onComplete: () => this.drop(im),
      });
    }
  }
}

// 불씨 덩굴. 재를 털기 전까지는 무리가 같은 칸에서 두리번거린다.
function fuseOn(desk: TrickDesk, vine: At<'fuse'>): Trick {
  const { host } = desk;
  const fx = new Ash(desk);
  const tip = center(vine.tip);
  const pod = center(vine.pod);
  const line = [tip, ...vine.path.map(center), pod];
  const flame = fx.pin(fx.ember, tip, 19).setScale(1.5);
  const traces = line.slice(1).map((p, i) => {
    const pos = { x: (line[i].x + p.x) / 2, y: (line[i].y + p.y) / 2 };
    const im = fx.pin(fx.ember, pos, 1, 0);
    const trace = () => {
      const s = fx.ground(line[i].x, line[i].y), e = fx.ground(p.x, p.y);
      im.setRotation(Math.atan2(e.y - s.y, e.x - s.x)).setScale(Math.hypot(e.y - s.y, e.x - s.x) / 5, 0.58);
    };
    trace();
    im.setTint(0x9f5032).setAlpha(0.8);
    return { im, trace };
  });
  host.onTurn(() => { if (!fx.dead) for (const t of traces) t.trace(); });
  let start = -1, passed = 0, until = 0, spent = false;
  desk.use('run-fuse', '건드리기 · 불씨 덩굴', [vine.tip], vine.stand, () => start < 0 && !!desk.mobs()?.list.length, () => {
    face(desk, vine.tip);
    start = host.scene.time.now;
    sound.play('run_fuse');
    host.tree(...vine.tip)?.setTint(0x594c48);
  });
  return {
    update(now) {
      if (spent) {
        if (until && now >= until) {
          until = 0;
          const m = desk.mobs()?.list[0];
          if (m) fx.puff(center([m.tile.x, m.tile.y]), 1, 0.8, 4, 540, 20, 0.75);
        }
        return;
      }
      if (start < 0) return;
      const t = clamp((now - start) / 1200) * traces.length;
      const i = Math.min(traces.length - 1, Math.floor(t));
      const a = line[i], b = line[i + 1];
      const at = fx.ground(mix(a.x, b.x, t - i), mix(a.y, b.y, t - i));
      flame.setScale(2.1).setPosition(Math.round(at.x), Math.round(at.y - 3 - 16 * clamp(1 - t) - 22 * clamp(t - i) * Number(i === traces.length - 1))).setDepth(depthOf(a.x, a.y) + 8);
      while (passed < Math.floor(t)) {
        traces[passed].im.setTint(0x231c22).setAlpha(1);
        fx.puff(line[passed++], 1, 0.29, 2, 980, 17, 0.8);
      }
      if (t < traces.length) return;
      spent = true;
      fx.drop(flame);
      const { width, height } = sprite(vine.turned);
      const foot = groundPoint(vine.turned);
      host.tree(...vine.pod)?.setTexture(host.texture(vine.turned), '__BASE').setOrigin(foot.x / width, foot.y / height);
      sound.play('run_ashpod');
      fx.puff(pod, 0, 1.45, 10, 840, 14);
      fx.burst(pod, 18, 10);
      const mobs = desk.mobs(), spot = desk.spot();
      if (!mobs?.list.length || !spot) return;
      until = now + 4800;
      mobs.ash(spot, until);
      const tile = mobs.list[0].tile;
      const p = center([tile.x, tile.y]);
      for (let j = 1; j <= 4; j++) fx.puff({ x: mix(pod.x, p.x, j / 4), y: mix(pod.y, p.y, j / 4) }, 1, 0.85, 2, 540 + 135 * j, 16, 0.84);
      fx.puff(p, 0, 1.3, 4, 1300, 10, 0.92);
    },
    meet: () => (until > host.scene.time.now ? 'fuse' : null),
    destroy: () => fx.destroy(),
  };
}

// 마개돌이 구멍을 막고 튀어 오르는 때는 run_plug 한 소리에 맞춘다.
function plugOn(desk: TrickDesk, plug: At<'plug'>): Trick {
  const { host } = desk;
  const fx = new Ash(desk);
  const look = lordOn(desk);
  const hole = mid(plug.hole), hit = center(plug.hit), at = center(plug.stone);
  const path = [center(plug.stone), ...plug.path.map(center), hole];
  const stone = fx.pin(host.texture(plug.ball), at, 10).setVisible(false);
  const shadow = fx.pin('jump-shadow', at, 0, 0).setVisible(false);
  const heat = paint(host.scene, 'va-faults', 112, 58, (g) => {
    const cracks = [
      [[52, 31], [33, 37], [27, 36], [17, 43], [5, 45]],
      [[27, 36], [24, 41], [21, 42], [20, 48]],
      [[56, 29], [66, 41], [74, 43], [75, 49], [85, 54]],
      [[56, 29], [84, 34], [91, 31], [104, 32]],
      [[56, 29], [79, 20], [78, 17], [96, 12]],
      [[56, 29], [40, 18], [37, 12], [21, 10], [15, 5]],
      [[52, 30], [30, 25], [17, 27], [8, 24]],
    ];
    for (const [r, color] of [[3, '#e4280017'], [1, '#ff320072'], [0, '#ffb239']] as const) {
      g.fillStyle = color;
      for (const line of cracks) for (let i = 1; i < line.length; i++) {
        const [x, y] = line[i - 1], [a, b] = line[i];
        const d = Math.max(Math.abs(a - x), Math.abs(b - y));
        for (let j = 0; j < d; j++) g.fillRect(Math.round(mix(x, a, j / d)) - r, Math.round(mix(y, b, j / d)) - r, 2 * r + 1, 2 * r + 1);
      }
    }
  });
  const glow = fx.pin(heat, hole, 0, 0).setVisible(false);
  const ring = host.prop(...plug.hole);
  let start = -1, stopped = false, launched = false, struck = false, steam = 0;
  desk.use('run-plug', '밀기 · 마개돌', [plug.stone], plug.stand, () => start < 0 && !!desk.mobs()?.list.length, () => {
    desk.hold(true);
    face(desk, plug.stone);
    host.tree(...plug.stone)?.setVisible(false);
    stone.setVisible(true);
    shadow.setVisible(true);
    start = host.scene.time.now;
    sound.play('run_plug');
  });
  return {
    ...look,
    focus: () => start >= 0 && !struck ? above(at.x, at.y, launched ? 52 : 14) : look.focus!(),
    gaze: () => start >= 0 && !struck ? 0.8 : (look.gaze?.() ?? 0),
    update(now, dt) {
      look.update?.(now, dt);
      if (struck) return;
      if (start < 0) {
        if (now >= steam) {
          steam = now + 1200;
          fx.puff(hole, 3, 0.68, 7, 1150, 18, 0.68);
        }
        return;
      }
      const ms = now - start;
      const t = clamp(ms / 700) * (path.length - 1);
      const i = Math.min(path.length - 2, Math.floor(t));
      const flight = clamp((ms - 1600) / 700);
      at.x = mix(path[i].x, path[i + 1].x, t - i) + (hit.x - hole.x) * flight;
      at.y = mix(path[i].y, path[i + 1].y, t - i) + (hit.y - hole.y) * flight;
      if (!stopped && ms >= 700) {
        stopped = true;
        ring?.art(plug.shut);
        glow.setVisible(true);
        stone.setVisible(false);
        shadow.setVisible(false);
        desk.fx.dust(hole.x, hole.y, 6);
      }
      if (stopped && !launched) {
        const k = clamp((ms - 700) / 900);
        glow.setAlpha(k).setScale(fx.quiet ? 1 : 0.62 + k * 0.38);
        if (!fx.quiet) for (const tile of ring?.images() ?? []) tile.setScale(1, 1 + k * 0.18).setTint(0xffffff - Math.round(k * 116) * 257);
        if (ms < 1600) return;
        launched = true;
        ring?.art(plug.sprite);
        for (const tile of ring?.images() ?? []) tile.setScale(1).clearTint();
        stone.setVisible(true);
        shadow.setVisible(true);
        fx.puff(hole, 2, 1.45, 2, 860, 38);
        fx.burst(hole, 12, 18);
      }
      const body = launched && desk.spot() ? desk.mobs()?.bodyOf(desk.spot()!) : null;
      const ground = fx.ground(at.x, at.y);
      const arc = 4 * flight * (1 - flight);
      const high = 11 + arc * (fx.quiet ? 32 : 130) + (body ? flight * (ground.y - body.y) : 0);
      stone.setPosition(Math.round(ground.x), Math.round(ground.y - high)).setDepth(depthOf(at.x, at.y) + 30);
      if (!fx.quiet) stone.setRotation(ms / 135).setScale(1 + arc * 1.18 + flight * 0.64);
      shadow.setPosition(ground.x, ground.y).setScale(launched ? 0.65 + 2 * flight * flight : 1.32).setAlpha(0.98 - 0.68 * arc);
      if (!launched) return;
      glow.setAlpha(1 - flight);
      if (ms < 2300) return;
      struck = true;
      fx.drop(stone);
      fx.drop(shadow);
      fx.drop(glow);
      if (!fx.quiet) host.shake(180, 0.006);
      const spot = desk.spot();
      if (spot) desk.mobs()?.stagger(spot);
      if (body) desk.fx.hurt({ x: body.x, y: body.top - 34 }, 1, 0.9);
      fx.puff(hit, 0, 1.7, 2, 760, 12);
      fx.burst(hit, 34, 30);
      desk.fx.dust(hit.x, hit.y, 9, 1.6);
      desk.hold(false);
    },
    meet: () => struck ? 'plug' : null,
    destroy: () => fx.destroy(),
  };
}

// 깃털이 있는 동안만 강 전체를 길찾기에 연다. 녹는 것은 지나온 발판의 그림뿐이다.
function plumeOn(desk: TrickDesk, plume: At<'plume'>): Trick {
  const { host } = desk;
  const world = host.world();
  const fx = new Ash(desk);
  const look = peek(desk);
  const feather = host.tree(...plume.at);
  const spark = fx.pin(fx.ember, center(plume.at), 10).setScale(2.1);
  const key = host.texture('ruin/va-raft');
  const sheet = host.scene.textures.get(key);
  if (!sheet.has('0')) for (let i = 0; i < 4; i++) sheet.add(String(i), 0, (i % 2) * 42, (i >> 1) * 22, 42, 22);
  const [x0, y0, x1, y1] = plume.over;
  const cells: Cell[] = [];
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) cells.push([x, y]);
  const hot = new Map<number, { im: Image; last: number }>();
  let taken = false, step = -1, tick = 0;
  function take() {
    taken = true;
    feather?.setVisible(false);
    world.lay(cells, true);
    fx.drop(spark);
  }
  if (desk.opened) take();
  desk.use('run-plume', '줍기 · 불사조 깃털', [plume.at], plume.stand, () => !taken, () => {
    face(desk, plume.at);
    sound.play('run_plume');
    fx.puff(center(plume.at), 2, 0.45, 4, 570, 10, 0.8);
    take();
  });
  function stepOn(p: Pt, now: number, me: boolean) {
    const x = Math.round(p.x), y = Math.round(p.y);
    const id = x * 100 + y;
    if (x < x0 || x > x1 || y < y0 || y > y1) {
      if (me) step = -1;
      return;
    }
    if (me && step !== id) {
      step = id;
      sound.play('run_harden');
    }
    const current = hot.get(id);
    if (current) {
      if (now - current.last > 160) current.im.setAlpha(1).clearTint();
      current.last = now;
      return;
    }
    const at = center([x, y]);
    const im = fx.pin(key, at, 0, 0).setFrame(String((x + 3 * y + (x >> 1)) % 4)).setFlipX((x + y) % 2 === 1);
    hot.set(id, { im, last: now });
    fx.puff(at, 3, 0.38, 0, 440, 8, 0.55);
  }
  return {
    ...look,
    update(now) {
      look?.update();
      if (!taken || now < tick) return;
      tick = now + 42;
      stepOn(host.at(), now, true);
      for (const m of host.mates()) stepOn(m.avatar.position(), now, false);
      for (const [id, p] of hot) {
        const t = (now - p.last - 310) / 540;
        if (t <= 0) continue;
        if (t < 1) p.im.setTint(0xff7036).setAlpha(1 - t);
        else {
          fx.drop(p.im);
          hot.delete(id);
        }
      }
    },
    lucky: () => true,
    shut: () => !taken,
    destroy() {
      if (taken) world.lay(cells, false);
      fx.destroy();
    },
  };
}

// 같은 탭에서 다시 들어가면 직전에 들은 순서는 빼고 뽑는다.
function ventOrder() {
  const choices = ['012', '021', '102', '120', '201', '210'];
  try {
    const previous = sessionStorage.getItem('run-vents');
    const pool = choices.filter((s) => s !== previous);
    const order = pool[Math.floor(Math.random() * pool.length)];
    sessionStorage.setItem('run-vents', order);
    return Array.from(order, Number);
  } catch {
    return Array.from(choices[Math.floor(Math.random() * choices.length)], Number);
  }
}

// 아직 하나도 막지 않았다면 잠시 뒤에 다시 보인다.
function ventsOn(desk: TrickDesk, vents: At<'vents'>): Trick {
  const { host } = desk;
  const fx = new Ash(desk);
  const look = peek(desk);
  const at = mid(vents.lid);
  const lid = host.prop(...vents.lid);
  const notes = ['run_vent1', 'run_vent2', 'run_vent3'] as const;
  const order = desk.opened ? [0, 1, 2] : ventOrder();
  const capped = new Set<number>();
  const chest = fx.pin(host.texture('land/va-chest'), at, 17, 8).setScale(CHEST_BIG).setVisible(false);
  const cover = fx.pin(host.texture(vents.sprite), at, 16, 10).setCrop(5, 0, 50, 27).setVisible(false);
  let note = 0, next = 0, lifted = -1, ready = false, right = true, heard = false;
  function blow(i: number) {
    sound.play(notes[i]);
    const at = center(vents.holes[i].at);
    fx.puff(at, i === 1 ? 3 : 2, 0.66 + i * 0.2, 3, 800, 10 + 6 * i);
  }
  function cap(i: number) {
    capped.add(i);
    fx.pin(host.texture('ruin/va-boulder'), center(vents.holes[i].at), 7).setScale(0.74);
  }
  function open() {
    ready = true;
    chest.setVisible(true);
    fx.drop(cover);
  }
  if (desk.opened) {
    order.forEach(cap);
    lid?.art(vents.turned);
    open();
  }
  vents.holes.forEach(({ at: cell, stand }, i) => {
    desk.use('run-vent-' + i, '막기 · 분기공', [cell], stand, () => heard && !capped.has(i), () => {
      face(desk, cell);
      if (order[capped.size] !== i) right = false;
      cap(i);
      blow(i);
      if (capped.size < 3) return;
      lifted = host.scene.time.now;
      lid?.art(vents.turned);
      cover.setVisible(true);
      sound.play('run_lid');
    });
  });
  return {
    ...look,
    focus: () => above(at.x, at.y, 20),
    gaze: () => lifted >= 0 && !ready ? 1 : (look?.gaze() ?? 0),
    update(now) {
      look?.update();
      if (ready) return;
      if (lifted >= 0) {
        const k = clamp((now - lifted) / 950);
        const ground = fx.ground(at.x, at.y);
        cover.setPosition(ground.x + Math.round(38 * k), ground.y - 16 - (fx.quiet ? 0 : Math.round(140 * k * (1 - k)))).setAlpha(clamp((1 - k) * 4));
        if (k > 0.24) chest.setVisible(true).setAlpha(clamp(k * 2));
        if (k === 1) {
          open();
          desk.fx.light(...desk.spots.chests![0].at);
        }
        return;
      }
      if (capped.size || desk.held()) return;
      if (!next) next = now + 830;
      if (now < next) return;
      if (note === 3) note = 0;
      blow(order[note++]);
      if (note === 3) heard = true;
      next = now + (note === 3 ? 4200 : 900);
    },
    shut: () => !ready,
    lit: () => ready,
    lucky: () => right,
    choose(_i, lid, quiet) {
      if (quiet) chest.setTexture(host.texture('land/va-chest-open'));
      else {
        lid();
        host.scene.time.delayedCall(420, () => {
          if (chest.active) chest.setTexture(host.texture('land/va-chest-open'));
        });
      }
    },
    destroy: () => fx.destroy(),
  };
}

export const VOLCANO_TRICKS: LandTricks = {
  make(desk) {
    const { kind, spots, name } = desk;
    if (kind === 'fight' && name === 'fuse' && spots.fuse) return fuseOn(desk, spots.fuse);
    if (kind === 'elite' && name === 'plug' && spots.plug) return plugOn(desk, spots.plug);
    if ((kind === 'boss' || kind === 'elite') && spots.foe) return lordOn(desk, kind === 'boss' ? 86 : 40);
    if (kind === 'chest' && spots.plume) return plumeOn(desk, spots.plume);
    if (kind === 'chest' && spots.vents) return ventsOn(desk, spots.vents);
    return null;
  },
  roam: ({ fuse }) => fuse ? { loop: { cells: fuse.loop, ms: 660 } } : undefined,
};
