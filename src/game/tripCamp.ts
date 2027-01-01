import type Phaser from 'phaser';
import { assetUrl } from '../assetUrl';
import { ensureSprites, spriteViews, type SpriteName } from '../art/sprites';
import { depthOf, gridToWorld, viewTurn } from '../iso';
import { heartBook } from '../net/heartScene';
import { heroBook } from '../net/run';
import { TRIP_ART } from '../play/trip/art';
import { FLAME_MS, type FlameArt } from './campfire';
import { propArt } from './interiorTurn';
import { layThings } from './campThings';
import type { PlaySpot } from './plays';
import type { Lights } from './lights';
import type { Building } from './map';
import { npcSpecOf } from './npcBody';
import { talkId } from './npcLines';
import type { NpcSpec } from './npcs';
import type { Tile } from './world';

/**
 * 시작마을의 원정대 야영지(2026-12-28): 모험하기 길가의 돌문과 천막, 지도 탁자, 짐수레, 모닥불. 서버 설정(trip.on)이 켜져 있을 때만
 * GameScene.raiseTripGate가 맵에 들어온 뒤에 이 파일과 그림을 읽어 세운다. 자리는 모두 시작마을 칸이고, 그림은 앞이 +y를 본다.
 */

/** 원정 창의 코드를 처음 읽는 동안에도 창 안의 모닥불을 먼저 보인다. */
export function waitForTrip(parent: HTMLElement) {
  const url = (name: string) => `url(${assetUrl(`${import.meta.env.BASE_URL}sprites/trip/${name}.webp`)})`;
  const hold = document.createElement('div');
  hold.setAttribute('role', 'status');
  hold.setAttribute('aria-label', '동료 원정');
  hold.style.cssText = `position:absolute;inset:0;z-index:50;display:grid;place-items:center;pointer-events:auto;background:linear-gradient(#0f0b0a80,#0f0b0a80),${url('bg-camp-ruin')} center/cover #0f0b0a`;
  const fire = document.createElement('i');
  fire.style.cssText = `width:clamp(64px,14vh,120px);aspect-ratio:1;background:linear-gradient(#ffe9a6,#ffb347 40%,#f0641c 78%,#c8341b);mask:${url('way-marks')} 0 100%/300% 200% no-repeat`;
  hold.append(fire);
  parent.append(hold);
  return hold;
}

/** 여러 칸을 차지하는 것(왼쪽 위 칸과 크기). pass는 지나갈 수 있는 칸 */
const PROPS: readonly (Building & { pass?: Tile })[] = [
  { sprite: 'land/tc-arch', x: 51, y: 47, w: 5, d: 1, pass: { x: 53, y: 47 } },
  { sprite: 'land/tc-rack', x: 53, y: 41, w: 2, d: 1 },
  { sprite: 'land/tc-tent', x: 56, y: 39, w: 5, d: 3 },
  { sprite: 'land/tc-cart', x: 61, y: 41, w: 3, d: 2 },
  { sprite: 'land/tc-table', x: 57, y: 43, w: 2, d: 2 },
  { sprite: 'land/tc-pit', x: 57, y: 46, w: 2, d: 2 },
];
const [ARCH, , TENT, CART, , PIT] = PROPS;

/** 한 칸짜리 */
const ITEMS: readonly (readonly [SpriteName, number, number])[] = [
  ['ruin/tc-brazier', 51, 48],
  ['ruin/tc-brazier', 55, 48],
  ['ruin/tc-post', 55, 41],
  ['ruin/tc-post', 63, 38],
  ['ruin/tc-maps', 56, 42],
  ['ruin/tc-pack', 60, 42],
  ['ruin/tc-barrels', 62, 43],
  ['ruin/tc-wood', 63, 43],
  ['ruin/tc-stump', 59, 47],
  ['ruin/tc-stump', 57, 48],
];

/** 야영지가 서면 치우는 나무 넷과 천막 자리의 벤치(townPlan.ts의 칸). 화면에서만 치우고 서버 목록은 그대로 둔다 */
const CLEARED = ['54,44', '57,44', '60,44', '63,43', '56,40'];

/** 천막 장대 끝에서 양쪽 기둥까지 거는 등줄: 땅 점, 그 위 높이, 늘어지는 만큼, 등 수 */
const POLE = { gx: 58.5, gy: 40.5, up: 96 };
/** 천막 그림에서 장대는 가운데보다 이만큼 왼쪽이다(뒤집으면 오른쪽) */
const poleX = () => (propArt(TENT.sprite, TENT.w, TENT.d).flip ? 8 : -8);
const LINES = [
  { to: { gx: 55.5, gy: 41.5, up: 56 }, sag: 15, lamps: 2 },
  { to: { gx: 63.5, gy: 38.5, up: 56 }, sag: 17, lamps: 3 },
];

const FLAME: FlameArt = { sprite: 'campfire/flame-s', w: 20, h: 24, ax: 10, ay: 23, frames: 8 };
/** 불이 타는 땅 점과 높이 */
const FIRES = [
  { gx: 51.5, gy: 48.5, up: 19, cell: { x: 51, y: 48 }, look: 'ruin/tc-brazier' },
  { gx: 55.5, gy: 48.5, up: 19, cell: { x: 55, y: 48 }, look: 'ruin/tc-brazier' },
  { gx: 58, gy: 47, up: 0, cell: { x: 58, y: 47 }, look: 'land/tc-pit' },
];

/** 동료가 서는 자리: 모닥불 곁, 지도 탁자 앞 */
const PLACES = [
  { x: 56, y: 46, face: '+x' },
  { x: 57, y: 42, face: '+y' },
] as const;
const COMPANIONS = ['barista', 'smith', 'doctor', 'explorer', 'stargazer', 'chef'];
/** 함께 떠난 적이 있으면 서는 사람들: 여섯과, 그림이 있는 지역 동료와 손님 */
const KNOWN = [...COMPANIONS, ...[...TRIP_ART.folk, ...TRIP_ART.guests].filter((id) => !TRIP_ART.undrawn.includes(id))];

const campMap: PlaySpot = { id: 'trip-map', kind: 'trip', name: '', cells: [[57, 43], [58, 43], [57, 44], [58, 44]], stand: [58, 45] };

/** 원정을 여는 곳(plays.ts): 돌문과 지도 탁자 */
export const CAMP_SPOTS = [
  { id: 'trip', kind: 'trip', name: '동료 원정', cells: [[52, 47], [54, 47]], gate: [[52, 47], [54, 47]], stand: [53, 48], front: [[52, 49], [53, 49], [54, 49]], up: 122 },
  campMap,
] as const;

export const campArt = (): SpriteName[] => [...new Set([...PROPS.flatMap((p) => spriteViews(p.sprite)), ...ITEMS.map(([name]) => name), 'ruin/tc-lantern' as const, FLAME.sprite])];

/** 야영지에서 기다리는 둘: 마지막으로 함께 떠난 둘(play/trip/ui.ts가 적는다). 지금 누군가와 다니는 사람은 빼고 다음 사람을 세운다 */
export async function campers(away: ReadonlySet<string>): Promise<NpcSpec[]> {
  let last: unknown = null;
  try {
    last = JSON.parse(localStorage.getItem('trip-two') ?? 'null');
  } catch {
    // 못 읽으면 처음 둘
  }
  const line = [...new Set([...(Array.isArray(last) ? last.filter((id): id is string => KNOWN.includes(id as string)) : []), ...COMPANIONS])];
  // 기기에 남은 편성은 다른 계정의 것일 수도 있다. 지역 동료가 있다면 내 편성표의 이름과 공개 여부를 따른다.
  const regional = line.some((id) => !COMPANIONS.includes(id));
  if (regional) await heartBook.load();
  const roster = regional && heartBook.hasStoryApi ? (await heroBook())?.roster : undefined;
  return line
    .filter((id) => !away.has(talkId(id)) && (COMPANIONS.includes(id) || roster?.[id]?.name))
    .slice(0, PLACES.length)
    .flatMap((id, i) => {
      const spec = npcSpecOf(id);
      const person = roster?.[id]?.name;
      return spec ? [{ id: spec.id, name: person ?? spec.name, tagOnly: !!person, row: spec.row, sheet: spec.sheet, wide: spec.wide, action: spec.action, ...PLACES[i] }] : [];
    });
}

export interface CampHost {
  scene: Phaser.Scene;
  lights: Lights;
  clear(key: string): void;
  /** 그 칸을 막는다. walk면 걸을 수는 있고 블록만 놓지 못한다 */
  block(x: number, y: number, walk?: boolean): void;
  prop(spot: Building): void;
  item(name: SpriteName, x: number, y: number): void;
  /** 그림을 화면에 쓸 수 있게 올린다 */
  texture(name: SpriteName): string;
  frames(art: FlameArt): void;
  /** 맵과 함께 치우고, 화면을 돌리는 동안 그 땅 점을 따라가는 그림 */
  own(image: Phaser.GameObjects.Image, at: () => { x: number; y: number }): void;
  /** 화면을 돌린 뒤 다시 놓는 일 */
  onTurn(redo: () => void): void;
}

const cellsOf = (p: Building): Tile[] => Array.from({ length: p.w * p.d }, (_, i) => ({ x: p.x + (i % p.w), y: p.y + Math.floor(i / p.w) }));
const frontOf = (p: Building) => Math.max(...cellsOf(p).map((c) => depthOf(c.x, c.y)));

/** 칸과 그림을 놓는다. 그림(campArt)을 받은 뒤에 부른다 */
export function layCamp(host: CampHost) {
  const { scene, lights } = host;
  for (const key of CLEARED) {
    host.clear(key);
    const [x, y] = key.split(',').map(Number);
    host.block(x, y, true);
  }
  for (const { pass, ...p } of PROPS) {
    for (const c of cellsOf(p)) host.block(c.x, c.y, pass?.x === c.x && pass.y === c.y);
    host.prop(p);
  }
  for (const [name, x, y] of ITEMS) {
    host.block(x, y);
    host.item(name, x, y);
  }

  host.frames(FLAME);
  const flames = FIRES.map(({ gx, gy, up, cell }, i) => {
    const at = () => gridToWorld(gx, gy);
    const image = scene.add.image(0, 0, FLAME.sprite, '0').setOrigin(FLAME.ax / FLAME.w, FLAME.ay / FLAME.h);
    host.own(image, at);
    const lay = () => {
      const p = at();
      image.setPosition(p.x, p.y - up).setDepth((up ? depthOf(cell.x, cell.y) : frontOf(PIT)) + 0.5);
    };
    lay();
    host.onTurn(lay);
    return { image, frame: i * 3 };
  });
  const timer = scene.time.addEvent({
    delay: FLAME_MS,
    loop: true,
    callback: () => {
      if (!flames[0].image.active) return void timer.remove();
      const cam = scene.cameras.main;
      if (!cam.visible) return;
      const view = cam.worldView;
      for (const f of flames) {
        const { x, y } = f.image;
        if (x < view.x - 16 || x > view.right + 16 || y < view.y - 8 || y > view.bottom + 32) continue;
        f.frame = (f.frame + 1) % FLAME.frames;
        f.image.setFrame(String(f.frame));
      }
    },
  });

  const cord = () => Math.max(frontOf(TENT), frontOf(CART)) + 2;
  const ropes: ((t: number) => { x: number; y: number })[] = [];
  const lamps = LINES.flatMap(({ to, sag, lamps: count }, i) => {
    const rope = scene.add.image(0, 0, '__DEFAULT').setOrigin(0, 0);
    const points = () => {
      const a = gridToWorld(POLE.gx, POLE.gy);
      const b = gridToWorld(to.gx, to.gy);
      return { ax: Math.round(a.x) + poleX(), ay: Math.round(a.y - POLE.up), bx: Math.round(b.x), by: Math.round(b.y - to.up) };
    };
    const on = (t: number) => {
      const { ax, ay, bx, by } = points();
      return { x: Math.round(ax + (bx - ax) * t), y: Math.round(ay + (by - ay) * t + sag * 4 * t * (1 - t)) };
    };
    ropes.push(on);
    host.own(rope, () => gridToWorld(to.gx, to.gy));
    const lay = () => {
      const { ax, ay, bx, by } = points();
      const [x, y] = [Math.min(ax, bx), Math.min(ay, by)];
      const key = `trip-rope-${i}-${viewTurn()}`;
      if (!scene.textures.exists(key)) {
        const texture = scene.textures.createCanvas(key, Math.abs(ax - bx) + 2, Math.abs(ay - by) + sag + 6)!;
        const n = Math.abs(ax - bx) + Math.abs(ay - by);
        for (let k = 0; k <= n; k++) {
          const p = on(k / n);
          texture.context.fillStyle = k % 5 < 3 ? '#8a6238' : '#4a3220';
          texture.context.fillRect(p.x - x, p.y - y, 1, 2);
        }
        texture.refresh();
      }
      rope.setTexture(key).setPosition(x, y).setDepth(cord());
    };
    lay();
    host.onTurn(lay);
    return Array.from({ length: count }, (_, k) => {
      const t = (k + 1) / (count + 1);
      const image = scene.add.image(0, 0, host.texture('ruin/tc-lantern')).setOrigin(0.5, 3 / 24);
      host.own(image, () => gridToWorld(to.gx, to.gy));
      const hang = () => {
        const p = on(t);
        image.setPosition(p.x, p.y).setDepth(cord() + 0.1);
      };
      hang();
      host.onTurn(hang);
      return () => on(t);
    });
  });

  // 밤에 켜지는 빛. 천막 안 등은 트인 앞이 보이는 방향에서만 켠다.
  lights.add([
    ...FIRES.map(({ gx, gy, cell, look }) => ({ sprite: look, ...cell, at: () => gridToWorld(gx, gy) })),
    {
      sprite: TENT.sprite,
      x: TENT.x,
      y: TENT.y,
      at: () => {
        const art = propArt(TENT.sprite, TENT.w, TENT.d);
        const p = gridToWorld(POLE.gx, POLE.gy);
        return art.name.endsWith('-back') ? null : { x: p.x + poleX(), y: p.y + 15 };
      },
    },
    ...lamps.map((spot, i) => ({ sprite: 'ruin/tc-lantern', x: i, y: 0, at: spot })),
  ]);
  const onProp = (prop: Building) => ({
    at: () => gridToWorld(prop.x + prop.w / 2, prop.y + prop.d / 2),
    depth: () => frontOf(prop),
  });
  campMap.nearby = layThings(host, () => flames[0].image.active, {
    arch: onProp(ARCH),
    cart: onProp(CART),
    tent: onProp(TENT),
    pit: onProp(PIT),
    cord: { at: () => ropes[1](viewTurn() % 2 ? 0.875 : 0.625), depth: cord },
  });
}

export const readyCamp = () => ensureSprites(campArt());
