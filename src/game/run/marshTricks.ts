import { sound } from '../../sound/engine';
import { looseWisp } from '../plainWisp';
import { Stones, WispWay } from '../runLogic';
import { isAt, type LandTricks, type Trick, type TrickDesk } from './trick';

/** 늪의 기믹: 못가를 도는 물결, 물막이, 가라앉는 징검돌, 상자 위의 도깨비불 */

/** 물결이 한 칸 가는 때(ms). 열네 칸을 여섯 초 남짓에 돈다 */
const ROUND_MS = 440;
/** 물막이: 물이 다 빠지기까지, 강적이 빠지는 때, 그 뒤 다시 걷기까지(ms), 빠지는 깊이(px) */
const DRAIN_MS = 900;
const MIRE_MS = 420;
const AFTER_MS = 420;
const MIRE = 13;
/** 징검돌: 가라앉으며 내려가는 만큼(px), 빠졌을 때 물가로 돌아오는 때(ms) */
const SINK = 7;
/** 돌 그림의 윗면이 발밑에 오도록 올리는 만큼(px) */
const STONE_UP = 6;
const BACK_MS = 520;
/** 도깨비불: 떠 있는 높이(px), 옮겨 다니는 횟수, 새 자리에 놓는 사이(ms) */
const WISP_UP = 40;
const HOPS = 6;

const nap = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** 솟기 전의 물결에 닿으면 해낸 것이다. 물결의 움직임은 plainMobs.ts의 round가 맡는다 */
const ripple = (desk: TrickDesk): Trick => ({
  meet: () => {
    const spot = desk.spot();
    return spot && desk.mobs()?.caught(spot) ? 'ripple' : null;
  },
});

/** 바퀴를 돌리면 둑길 양옆의 물이 빠지고 강적이 진흙에 빠진다 */
function sluice(desk: TrickDesk, gate: NonNullable<TrickDesk['spots']['sluice']>): Trick {
  const { host, fx } = desk;
  const [x, y] = gate.at;
  let turned = false;
  let done = false;
  let coming = false;

  const open = async () => {
    const prop = host.prop(x, y);
    const { foe } = desk.spots;
    if (!prop || !foe || turned) return;
    turned = true;
    desk.hold(true);
    host.halt();
    host.face(Math.sign(x - gate.stand[0]), Math.sign(y - gate.stand[1]));
    sound.play('run_chain');
    await fx.shake(prop, 3, 420, 2);
    if (!desk.alive()) return;
    prop.art(gate.turned);
    sound.play('plain_rise');
    host.shake(DRAIN_MS, 0.0012);
    // 물막이에서 가까운 물부터 빠진다.
    const far = (c: readonly [number, number]) => Math.hypot(c[0] - x, c[1] - y);
    const line = [...gate.pool].sort((a, b) => far(a) - far(b));
    const [near, last] = [far(line[0]), far(line[line.length - 1])];
    for (const c of line) fx.lay('ruin/ms-mud', c[0], c[1], ((far(c) - near) / Math.max(1, last - near)) * DRAIN_MS);
    await nap(DRAIN_MS);
    const mobs = desk.mobs();
    const spot = desk.spot();
    if (!desk.alive() || !mobs || !spot) return;
    sound.play('trip_dive');
    host.shake(200, 0.004);
    fx.dust(foe.at[0] + 0.5, foe.at[1] + 0.5, 8, 1.4);
    const body = mobs.bodyOf(spot);
    mobs.stagger(spot);
    if (body) fx.hurt({ x: body.x, y: body.top - 34 }, 1, 0.9);
    await mobs.mire(spot, MIRE, MIRE_MS);
    done = true;
    await nap(AFTER_MS);
    if (desk.alive()) desk.hold(false);
  };

  desk.use('run-sluice', '돌리기 · 물막이', [[x, y], [x + 1, y]], gate.stand, () => !turned, () => {
    if (isAt(host.tile(), gate.stand)) return void open();
    host.walkTo({ x: gate.stand[0], y: gate.stand[1] });
    coming = true;
  });
  return {
    update() {
      if (!coming || host.body().moving) return;
      coming = false;
      if (isAt(host.tile(), gate.stand)) void open();
    },
    meet: () => (done ? 'sluice' : null),
    // 돌리기 전에는 바퀴가, 돌린 뒤에는 강적이 보인다.
    focus: () => (turned ? null : { x: x + 1, y: y + 0.5 }),
  };
}

/** 밟으면 가라앉는 돌을 건넌다. 빠지면 들어온 물가로 돌아온다. 건너편에 닿으면 돌이 그대로 있다 */
function stones(desk: TrickDesk, way: NonNullable<TrickDesk['spots']['stones']>): Trick {
  const { host, fx } = desk;
  const world = host.world();
  const rocks = new Stones(way.over.length);
  const art = way.over.map((c) => host.tree(...c));
  const base = art.map((image) => image?.y ?? 0);
  const shown = way.over.map(() => -1);
  const dry = way.over.map(() => true);
  let over = false;
  /** 빠져서 물가로 돌아가는 중 */
  let wet = false;
  world.lay(way.over, true);
  host.onTurn(() => {
    // 돌린 뒤의 자리를 다시 재고 잠긴 만큼 내린다.
    art.forEach((image, i) => image && (base[i] = image.y));
    shown.fill(-1);
  });

  return {
    update(now) {
      const me = host.tile();
      if (wet) {
        if (host.body().gliding) return;
        wet = false;
        desk.hold(false);
      }
      if (way.b.some((c) => isAt(me, c))) over = true;
      const on = over ? -1 : way.over.findIndex((c) => isAt(me, c));
      const sunk = rocks.step(now, on);
      way.over.forEach((c, i) => {
        const depth = Math.round(rocks.depth(i, now) * SINK);
        const can = rocks.dry(i, now);
        if (can !== dry[i]) {
          dry[i] = can;
          // 잠긴 돌은 길찾기도 피한다. 내가 선 돌은 물가로 떠난 뒤에 닫힌다.
          world.lay([c], can);
        }
        const image = art[i];
        if (!image || depth === shown[i]) return;
        shown[i] = depth;
        const low = depth >= SINK - 1;
        const key = host.texture(low ? 'ruin/ms-step-low' : 'ruin/ms-step');
        if (image.texture.key !== key) image.setTexture(key, '__BASE');
        image.setY(base[i] - STONE_UP + (low ? 2 : depth)).setAlpha(low ? 0.75 : 1);
      });
      if (!sunk || desk.held()) return;
      wet = true;
      desk.hold(true);
      host.halt();
      sound.play('trip_dive');
      fx.dust(me.x + 0.5, me.y + 0.5, 5, 0.9);
      const [x, y] = way.a[0];
      host.glide({ x, y }, BACK_MS);
    },
    lucky: () => true,
    focus: () => (over ? null : { x: way.over[2][0] + 0.5, y: way.over[2][1] + 0.5 }),
    destroy: () => world.lay(way.over, false),
  };
}

/** 도깨비불이 상자 셋 위를 옮겨 다니다 하나에 앉고 꺼진다. 앉았던 상자를 열면 해낸 것이다 */
function wisp(desk: TrickDesk, rest: readonly [number, number]): Trick {
  const { host, spots } = desk;
  const way = new WispWay(rest, spots.chests!.map(({ at }) => at), HOPS, Math.random);
  if (desk.opened) return {};
  const light = looseWisp({ scene: host.scene, world: host.world(), turning: host.turning, still: host.still }, WISP_UP);
  let from = -1;
  let seat = -1;
  return {
    update(now) {
      if (!light.alive) return;
      // 장막이 걷히고 걸을 수 있을 때 떠난다.
      if (from < 0) {
        if (!host.free() || desk.held()) return light.at(rest[0], rest[1], 1, now);
        from = now;
      }
      const { x, y, k, over } = way.at(now - from);
      if (over) return light.drop();
      const at = spots.chests!.findIndex((c) => Math.hypot(c.at[0] - x, c.at[1] - y) < 0.05);
      if (at !== seat && at >= 0) sound.play('trip_glow');
      seat = at;
      light.at(x, y, k, now);
    },
    lucky: (i) => i === way.pick,
    destroy: () => light.drop(),
  };
}

export const MARSH_TRICKS: LandTricks = {
  make(desk) {
    const { spots, kind, name } = desk;
    if (name === 'ripple' && spots.ripple) return ripple(desk);
    if (name === 'sluice' && spots.sluice) return sluice(desk, spots.sluice);
    if (kind !== 'chest') return null;
    if (spots.stones) return stones(desk, spots.stones);
    return spots.wisp ? wisp(desk, spots.wisp.rest) : null;
  },
  // 못의 무리는 물 칸에 있다. 기믹이 없으면(싸우다 다시 들어옴) 한자리에 잠겨 기다린다.
  roam: (spots, name) => (spots.ripple ? { lurk: true, ...(name === 'ripple' && { round: { cells: spots.ripple.water, ms: ROUND_MS } }) } : undefined),
};
