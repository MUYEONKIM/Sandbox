import { ensureSprites, spriteViews } from '../../art/sprites';
import { sound } from '../../sound/engine';
import { hillMap } from '../hillMaps';
import type { RunMapId } from '../runMaps';
import { groundChest, isAt, mid, type LandTricks, type Trick, type TrickDesk } from './trick';

/** 벼랑길의 기믹: 내려앉는 그림자, 돌종의 울림, 솟는 바람, 매단 짐 */

/** 돌종: 울림이 벽까지 가는 때와 돌아오는 때, 돌이 떨어지는 높이(px), 돌이 떨어진 뒤 다시 걷기까지(ms) */
const GO_MS = 560;
const BACK_MS = 460;
const STONE_H = 150;
const AFTER_MS = 320;
const SWING_MS = 170;

/** 매단 짐: 내려앉기까지의 높이(그림 맨 아래의 빈 줄), 고르지 않은 것이 올라가는 높이(px), 오르내리는 때(ms), 흔들리는 빠르기 */
const DOWN = 10;
const RAISED = 14;
const HOIST_MS = 720;
const SWAY_MS = 620;

const nap = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** 그림자가 멈춘 자리에 먼저 서 있으면 해낸 것이다. 무리의 움직임은 plainMobs.ts의 perch가 맡는다 */
const dive = (desk: TrickDesk): Trick => ({
  meet: () => {
    const spot = desk.spot();
    return spot && desk.mobs()?.caught(spot) ? 'dive' : null;
  },
});

/** 종을 치면 울림이 맞은편 벽에 부딪혀 돌아오고 벽의 돌이 강적에게 떨어진다 */
function knell(desk: TrickDesk, bell: NonNullable<TrickDesk['spots']['knell']>): Trick {
  const { host, fx } = desk;
  const [x, y] = bell.at;
  const c = mid(bell.at);
  let rung = false;
  let done = false;
  let coming = false;

  const swing = async () => {
    for (let i = 0; i < 4; i++) {
      if (!desk.alive()) return;
      host.prop(x, y)?.art(i % 2 ? bell.sprite : bell.struck);
      await nap(SWING_MS + i * 40);
    }
  };
  const ring = async () => {
    const prop = host.prop(x, y);
    const { foe } = desk.spots;
    if (!prop || !foe || rung) return;
    rung = true;
    desk.hold(true);
    host.halt();
    host.face(Math.sign(c.x - bell.stand[0] - 0.5), 0);
    sound.play('strike_stone', { at: host.tile() });
    host.shake(160, 0.002);
    void (bell.struck === bell.sprite ? fx.shake(prop, 3, GO_MS, 2) : swing());
    const wall = bell.wall[bell.wall.length >> 1];
    const end = [wall[0] + 1.3, wall[1] + 0.5] as const;
    await fx.echo([c.x, c.y], end, GO_MS, [0.4, 1.15]);
    if (!desk.alive()) return;
    sound.play('trip_crack');
    host.shake(260, 0.004);
    fx.dust(end[0], end[1], 7, 1.6);
    void fx.echo(end, [c.x - 1, c.y], BACK_MS, [1, 0.45]);
    await fx.fall(foe.at[0] + 0.5, foe.at[1] + 0.5, 8, STONE_H);
    if (!desk.alive()) return;
    sound.play('run_crash');
    host.shake(240, 0.007);
    fx.dust(foe.at[0] + 0.5, foe.at[1] + 0.5, 8, 1.4);
    const mobs = desk.mobs();
    const spot = desk.spot();
    if (mobs && spot) {
      const body = mobs.bodyOf(spot);
      mobs.stagger(spot);
      if (body) fx.hurt({ x: body.x, y: body.top - 34 }, 1, 0.9);
    }
    done = true;
    await nap(AFTER_MS);
    desk.hold(false);
  };

  desk.use('run-knell', '치기 · 돌종', [[x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]], bell.stand, () => !rung, () => {
    if (isAt(host.tile(), bell.stand)) return void ring();
    host.walkTo({ x: bell.stand[0], y: bell.stand[1] });
    coming = true;
  });
  return {
    update() {
      if (!coming || host.body().moving) return;
      coming = false;
      if (isAt(host.tile(), bell.stand)) void ring();
    },
    meet: () => (done ? 'knell' : null),
    // 치기 전에는 종이, 친 뒤에는 강적이 보인다.
    focus: () => (rung ? null : c),
  };
}

/** 하나를 내리면 나머지 둘은 올라간다 */
function hoist(desk: TrickDesk, { link, chains }: NonNullable<TrickDesk['spots']['hoist']>): Trick {
  const { host, fx, spots } = desk;
  const loads = spots.chests!.map(({ at }, i) => fx.hang(host.prop(...at)!, ...at, chains[i], link));
  /** 내려온 짐은 땅에 선 상자가 된다 */
  const box = (i: number) => groundChest(hillMap(host.map() as RunMapId).props!.find(({ x, y }) => x === spots.chests![i].at[0] && y === spots.chests![i].at[1])!.sprite);
  void ensureSprites(loads.flatMap((_, i) => spriteViews(box(i))));
  let idle = true;
  return {
    update(now) {
      if (idle) loads.forEach((load, i) => load.sway(Math.round(Math.sin(now / SWAY_MS + i * 2.1) * 0.9)));
    },
    press(i) {
      idle = false;
      loads.forEach((load) => load.sway(0));
      sound.play('run_chain');
      void loads[i].to(-2, 120);
    },
    async choose(i, lid, quiet) {
      idle = false;
      const ms = quiet ? 0 : HOIST_MS;
      const moves = loads.map((load, k) => load.to(k === i ? -DOWN : RAISED, ms));
      if (!quiet) window.setTimeout(() => desk.alive() && sound.play('run_chain'), HOIST_MS / 3);
      await Promise.all([...moves, ensureSprites(spriteViews(box(i)))]);
      if (!desk.alive()) return;
      if (!quiet) {
        const [x, y] = spots.chests![i].at;
        fx.dust(x + 0.5, y + 0.5, 4, 0.8);
      }
      loads[i].land(box(i), quiet);
      lid();
    },
  };
}

export const CLIFF_TRICKS: LandTricks = {
  make(desk) {
    const { spots, kind, name } = desk;
    if (name === 'dive' && spots.dive) return dive(desk);
    if (name === 'knell' && spots.knell) return knell(desk, spots.knell);
    if (kind !== 'chest') return null;
    // 솟는 바람을 두 번 갈아타야 닿는 턱의 상자. 타는 것은 runCell.ts가 한다.
    if (spots.lift) return { lucky: () => true };
    return spots.hoist ? hoist(desk, spots.hoist) : null;
  },
  roam: (spots, name) => (name === 'dive' && spots.dive ? { fly: true, perch: spots.dive.spots } : undefined),
};
