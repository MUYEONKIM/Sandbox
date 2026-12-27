import type Phaser from 'phaser';
import { ensureSprites } from '../../art/sprites';
import { depthOf } from '../../iso';
import { sound } from '../../sound/engine';
import { CapOrder, MOON_R, moonAt, shuffled } from '../runLogic';
import { isAt, type LandTricks, type Trick, type TrickDesk } from './trick';

/** 숲의 기믹: 쫓아오는 눈과 빛버섯, 아치에 매단 통나무, 버섯 세 송이의 차례, 상자 위를 지나는 달빛 */

/** 통나무: 아치 그림에서 덩굴이 매달린 자리(px), 묶여 있던 각(도), 맞은 뒤 다시 걷기까지(ms) */
const HANG_AT = [72, 15] as const;
const TIED = 34;
const AFTER_MS = 520;
/** 버섯에 이만큼(칸) 가까우면 다가간 것이다 */
const CAP_NEAR = 1.6;
/** 틀렸을 때 셋이 함께 깜박이는 때와 한 번의 길이, 맞거나 틀린 뒤 덩굴이 풀리기까지(ms) */
const WRONG_MS = 640;
const WRONG_BLINK_MS = 160;
const LOOSE_MS = 520;
/** 차례를 보일 때 소리를 내는 것은 처음 몇 번뿐이다 */
const HEARD = 6;
/** 달빛이 땅에 고이는 넓이(칸) */
const MOON_WIDE = 1.9;

const nap = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** 통나무를 매단 아치는 그 밑에 선 큰 강적보다 뒤에 그린다: 칸의 깊이대로면 두 방향에서 강적이 반 넘게 가린다. 아치의 그림을 바꾸면 다시 부른다 */
function behindFoe({ host, spots }: TrickDesk) {
  const { log, foe } = spots;
  if (!log || !foe) return;
  const most = depthOf(...foe.at) - 1;
  for (const image of host.prop(...log.at)?.images() ?? []) if (image.depth > most) image.setDepth(most);
}

/** 빛에 눈이 부신 동안 닿으면 해낸 것이다. 쫓고 눈부셔 하는 움직임은 plainMobs.ts의 dazzle이 맡는다 */
const dazzle = (desk: TrickDesk): Trick => ({
  meet: () => {
    const spot = desk.spot();
    return spot && desk.mobs()?.caught(spot) ? 'dazzle' : null;
  },
});

/** 밧줄을 끊으면 통나무가 내려와 강적을 친다 */
function log(desk: TrickDesk, beam: NonNullable<TrickDesk['spots']['log']>): Trick {
  const { host, fx } = desk;
  const [x, y] = beam.at;
  let cut = false;
  let done = false;
  let coming = false;

  const loose = async () => {
    const prop = host.prop(x, y);
    const { foe } = desk.spots;
    if (!prop || !foe || cut) return;
    cut = true;
    desk.hold(true);
    host.halt();
    host.face(0, -1);
    sound.play('swing_light', { at: host.tile() });
    await fx.shake(prop, 2, 240, 1);
    if (!desk.alive()) return;
    prop.art(beam.bare);
    behindFoe(desk);
    sound.play('swing_heavy', { at: host.tile() });
    const depth = depthOf(...foe.at);
    await fx.swing(prop, beam.swing, HANG_AT, TIED, [depth + 2, depth - 0.5], () => {
      if (!desk.alive()) return;
      sound.play('run_crash');
      host.shake(240, 0.007);
      fx.dust(foe.at[0] + 0.5, foe.at[1] + 0.5, 7, 1.4);
      const mobs = desk.mobs();
      const spot = desk.spot();
      if (!mobs || !spot) return;
      const body = mobs.bodyOf(spot);
      mobs.stagger(spot);
      if (body) fx.hurt({ x: body.x, y: body.top - 34 }, 1, 0.9);
    });
    if (!desk.alive()) return;
    prop.art(beam.hung);
    behindFoe(desk);
    done = true;
    await nap(AFTER_MS);
    if (desk.alive()) desk.hold(false);
  };

  desk.use('run-log', '끊기 · 밧줄', [[x, y], [x, y + 1]], beam.stand, () => !cut, () => {
    if (isAt(host.tile(), beam.stand)) return void loose();
    host.walkTo({ x: beam.stand[0], y: beam.stand[1] });
    coming = true;
  });
  return {
    update() {
      if (!coming || host.body().moving) return;
      coming = false;
      if (isAt(host.tile(), beam.stand)) void loose();
    },
    meet: () => (done ? 'log' : null),
  };
}

/** 버섯 셋이 차례대로 반짝인다. 같은 차례로 다가가면 상자의 덩굴이 풀린다. 두 번 틀려도 풀린다 */
function caps(desk: TrickDesk, { cells, vine }: NonNullable<TrickDesk['spots']['caps']>): Trick {
  const { host, fx } = desk;
  if (desk.opened) return {};
  const [box] = vine;
  const art = cells.map((c) => host.cap(...c));
  const lit = cells.map(() => false);
  const mean = (k: 0 | 1) => cells.reduce((sum, c) => sum + c[k] + 0.5, 0) / cells.length;
  const middle = { x: mean(0), y: mean(1) };
  let order: CapOrder | null = null;
  let near = -1;
  let heard = 0;
  let wrongUntil = 0;
  let looseAt = Infinity;
  let free = false;
  void ensureSprites(['land/fo-chest', 'land/fo-chest-x']);

  const light = (i: number, on: boolean) => {
    const cap = art[i];
    if (!cap || lit[i] === on || !cap.image.active) return;
    lit[i] = on;
    cap.image.setTexture(on ? cap.on : cap.off, '__BASE');
    host.light(...cells[i], on ? 1 : 0);
    if (on) host.scene.tweens.add({ targets: cap.image, scale: { from: 1, to: 1.16 }, duration: 130, yoyo: true, ease: 'Sine.easeOut' });
  };
  const loosen = async (clean: boolean) => {
    free = true;
    const prop = host.prop(...box);
    if (!prop) return;
    sound.play('run_rustle');
    await fx.shake(prop, 3, 300, 2);
    if (!desk.alive()) return;
    prop.art('land/fo-chest');
    fx.shed(box[0] + 0.5, box[1] + 0.5);
    if (clean) fx.light(...box);
  };

  return {
    update(now) {
      if (free) return;
      // 장막이 걷히고 걸을 수 있을 때 시작한다.
      if (!order) {
        if (!host.free() || desk.held()) return;
        order = new CapOrder(shuffled(cells.length, Math.random), now);
      }
      const me = host.tile();
      const at = cells.findIndex(([x, y]) => Math.hypot(me.x - x, me.y - y) <= CAP_NEAR);
      if (at !== near) {
        near = at;
        const got = at < 0 ? null : order.touch(at, now);
        if (got === 'good') {
          sound.play('trip_glow');
          fx.light(...cells[at]);
        } else if (got === 'bad') {
          sound.play('run_rustle');
          wrongUntil = now + WRONG_MS;
        }
        if (got && order.open) looseAt = now + (got === 'bad' ? WRONG_MS : 0) + LOOSE_MS;
      }
      const shown = order.shown(now);
      const wrong = now < wrongUntil;
      const blink = wrong && Math.floor((wrongUntil - now) / WRONG_BLINK_MS) % 2 === 1;
      for (let i = 0; i < cells.length; i++) {
        const was = lit[i];
        light(i, wrong ? blink : i === shown || order.order.indexOf(i) < order.got);
        if (i === shown && !was && heard++ < HEARD) sound.play('trip_glow');
      }
      if (now >= looseAt) void loosen(order.clean);
    },
    shut: () => !free,
    lucky: () => order?.clean === true,
    // 풀리기 전에는 셋을 함께 담는다. 하나라도 화면 밖이면 차례를 볼 수 없다.
    // 화면은 나와 그 자리의 가운데를 보므로(runTrip.ts LEAN) 두 배 먼 자리를 준다.
    focus: () => {
      if (free) return null;
      const me = host.at();
      return { x: middle.x * 2 - me.x - 0.5, y: middle.y * 2 - me.y - 0.5 };
    },
  };
}

/** 달빛 한 줄기가 상자 셋 위를 오간다. 비친 동안 연 상자가 잘 해낸 것이다. 상자를 여는 동안에는 멈춘다 */
function moon(desk: TrickDesk, path: NonNullable<TrickDesk['spots']['moon']>['path']): Trick {
  const beam = desk.fx.moonbeam(MOON_WIDE);
  let t = 0;
  let at = moonAt(path, 0);
  beam.to(at.x + 0.5, at.y + 0.5);
  const over = (i: number) => {
    const [x, y] = desk.spots.chests![i].at;
    return Math.hypot(at.x - x, at.y - y) <= MOON_R;
  };
  /** 비친 상자는 그늘 빛깔을 벗고 둘레와 뚜껑이 밝아진다. 바뀔 때만 고친다 */
  let bright = -1;
  let dim: (() => void) | null = null;
  const shades = new Map<Phaser.GameObjects.Image, number>();
  const show = (i: number) => {
    if (i === bright) return;
    bright = i;
    shades.forEach((tint, image) => image.active && image.setTint(tint));
    shades.clear();
    dim?.();
    dim = null;
    beam.dwell(i >= 0);
    const prop = i < 0 ? undefined : desk.host.prop(...desk.spots.chests![i].at);
    if (!prop) return;
    dim = desk.fx.moonlit(prop, ...desk.spots.chests![i].at);
    for (const image of prop.images()) {
      shades.set(image, image.tintTopLeft);
      image.clearTint();
    }
  };
  // 돌리면 물건의 그림이 새로 놓인다.
  desk.host.onTurn(() => {
    const i = bright;
    show(-1);
    if (desk.alive()) show(i);
  });
  return {
    update(_now, passed) {
      if (desk.held()) {
        // 열린 그림은 꼴이 다르다. 뚜껑이 열리면 둘레의 빛만 걷는다.
        if (dim && desk.host.prop(...desk.spots.chests![bright].at)?.images()[0]?.texture.key.includes('-open')) {
          dim();
          dim = null;
        }
        return;
      }
      t += passed;
      at = moonAt(path, t);
      beam.to(at.x + 0.5, at.y + 0.5);
      show(desk.spots.chests!.findIndex((_, i) => over(i)));
    },
    lucky: over,
  };
}

export const FOREST_TRICKS: LandTricks = {
  softShadow: true,
  make(desk) {
    const { spots, kind, name } = desk;
    if (spots.log) {
      behindFoe(desk);
      desk.host.onTurn(() => desk.alive() && behindFoe(desk));
    }
    if (name === 'dazzle') return dazzle(desk);
    if (name === 'log' && spots.log) return log(desk, spots.log);
    if (kind !== 'chest') return null;
    if (spots.caps) return caps(desk, spots.caps);
    return spots.moon ? moon(desk, spots.moon.path) : null;
  },
  // 눈만 보이다 쫓아온다. 기믹이 없으면(싸우다 다시 들어옴) 평소처럼 어슬렁거린다.
  roam: (_spots, name) => (name === 'dazzle' ? { hunt: true, dazzle: true } : undefined),
};
