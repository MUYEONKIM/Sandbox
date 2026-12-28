import type { RunKind, RunNode, RunView } from '../../net/run';
import type { TripBook } from '../../net/trip';
import { ink } from './ink';
import { maskAt, src, tripKit, type TripKit } from './kit';
import { bend, brush, type Point } from './roadInk';
import { CLEAR, lordName, MIDDLE, odd, roadSpots, type Spot } from './roadSpots';
import { TripRun } from './run';

/**
 * 갈림길 지도의 그림(2026-12-27): 여덟 층이 아래에서 위로 이어지고 맨 위가 군주다. 지도(road.ts)와 판의 끝(roadEnd.ts)이 같이 쓴다.
 * 길은 캔버스에 한 번 긋고(roadInk.ts), 갈 수 있는 칸은 단추다. 가만히 있을 때는 아무것도 다시 그리지 않는다.
 */
/** 서버가 주는 판에서 지도가 보는 것 */
export type RoadRun = Pick<RunView, 'land' | 'road' | 'at' | 'path' | 'next' | 'party' | 'hp' | 'bag'>;
export type RoadBook = Pick<TripBook, 'rules' | 'words'>;

export const KIND_NAME: Record<RunKind, string> = { fight: '전투', elite: '강적', rest: '쉼터', chest: '보물', odd: '낯선 곳', boss: '군주' };
/** way-marks.webp(3×2)의 칸 */
const MARK: Record<RunKind, number> = { fight: 0, elite: 1, boss: 2, rest: 3, chest: 4, odd: 5 };
/** 맨 위의 군주를 표식 대신 그 몬스터의 그림으로 보이려면 true */
const LORD_ART: boolean = false;
/** 얼굴 셋의 가운데가 칸의 아래에서 올라온 높이 */
const US_UP = 10;
const calm = matchMedia('(prefers-reduced-motion: reduce)');

export type NodeState = 'past' | 'now' | 'open' | 'ahead' | 'gone';
/** 칸마다의 상태: 지나온, 지금, 갈 수 있는, 앞에 남은, 갈 수 없게 된 */
export function roadStates({ road, at, path, next }: RoadRun): Map<number, NodeState> {
  const by = new Map(road.map((n) => [n.id, n]));
  const out = new Map<number, NodeState>(road.map((n) => [n.id, 'gone']));
  const walk = (id: number) => {
    if (out.get(id) === 'ahead') return;
    out.set(id, 'ahead');
    by.get(id)?.to.forEach(walk);
  };
  next.forEach(walk);
  for (const id of next) out.set(id, 'open');
  for (const id of path) out.set(id, 'past');
  if (at !== null) out.set(at, 'now');
  return out;
}

export const bookRun = (book: RoadBook) => new TripRun({ ...book, run: null, teams: [] });
export const crewOf = (view: RoadRun) => ['me', ...view.party.filter((id) => id !== 'me')].map((id) => ({ id, ...view.hp[id] }));

/** 아래 칸: 나와 둘의 얼굴과 체력, 챙긴 것 */
export function wayFoot(R: TripRun, { face, low, bar, short, giftIcon }: TripKit, view: RoadRun) {
  return `<div class="way-foot">${ink('pool', 0, '', 'spill')}<div class="way-crew">${crewOf(view).map((p) => `<div class="way-one">${face(p.id, low(p) ? 2 : 0)}<span><small>${short(p.id)}<b>${p.hp}</b></small>${bar(p)}</span></div>`).join('')}</div>
    <div class="way-bag">${view.bag.map((g) => `<span title="${R.gift(g).name}">${giftIcon(g)}</span>`).join('')}</div></div>`;
}

export interface RoadMap {
  readonly el: HTMLElement;
  readonly open: readonly HTMLButtonElement[];
  /** 자리를 잡고 길을 모두 긋는다. 처음과 크기가 바뀔 때만 부른다. bare면 지나온 길을 긋지 않는다 */
  draw(bare?: boolean): void;
  /** from에서 to까지 붉은 획을 긋는다. stop이 끝나면 남은 것을 바로 긋는다 */
  reach(from: number | null, to: number, ms: number, stop?: AbortSignal): Promise<void>;
}

export function roadMap(R: TripRun, view: RoadRun, land: string): RoadMap {
  const { face, low } = tripKit(R);
  const crew = crewOf(view);
  const by = new Map(view.road.map((n) => [n.id, n]));
  const states = roadStates(view);
  const now = view.at;
  const mark = (kind: RunKind) => `<i class="wm" style="${maskAt(MARK[kind], 3, 2)}"></i>`;
  const lord = (id: string) => `<img src="${src(`foe-${id}`)}" alt="" draggable="false">`;
  const figure = ({ kind, foes }: RunNode) => (kind === 'boss' && LORD_ART && foes ? lord(foes[0]) : mark(kind));
  const node = (n: RunNode, i: number) => {
    const s = states.get(n.id)!;
    const inside =
      s === 'now' ? `<span class="us">${crew.map((p) => face(p.id, low(p) ? 2 : 0)).join('')}</span>` : `<span class="fig">${figure(n)}</span>${s === 'past' ? ink('claw', i, '', 'cross') : ''}`;
    const under = s === 'open' ? ink('splat', i % 2 ? 2 : 0, i % 2 ? '' : 'translate:7% 0', 'under') : '';
    const title = n.kind === 'boss' ? (R.rules.foes[n.foes?.[0] ?? '']?.name ?? KIND_NAME.boss) : KIND_NAME[n.kind];
    const tag = s === 'open' ? 'button' : 'div';
    return `<${tag} class="wn" data-id="${n.id}" data-s="${s}" data-k="${n.kind}" ${s === 'open' ? `type="button" aria-label="${title}"` : `role="img" aria-label="${title}"`}>${under}${inside}${s === 'open' || n.kind === 'boss' ? `<b class="nm">${ink('stroke', i)}<span>${title}</span></b>` : ''}</${tag}>`;
  };
  const map = document.createElement('div');
  map.className = 'way-map';
  map.innerHTML = `<div class="way-ground" aria-hidden="true"><img src="${src(`road-${view.land}`)}" alt=""></div><canvas aria-hidden="true"></canvas><h1${land.length > 5 ? ' class="long"' : ''}>${land}</h1>${view.road.map(node).join('')}`;
  const canvas = map.querySelector('canvas')!;
  const g = canvas.getContext('2d')!;
  const cells = new Map([...map.querySelectorAll<HTMLElement>('.wn')].map((el) => [+el.dataset.id!, el]));
  const open = [...map.querySelectorAll<HTMLButtonElement>('button.wn')];

  let spots = new Map<number, Spot>();
  let foot: Point = [0, 0];
  let thick = 16;
  /** 지금 자리의 얼굴 셋이 덮는 반 너비와 반 높이 */
  let us = { w: 58, h: 23 };
  /** 칸의 가운데끼리 잇고, 그림에 닿지 않게 양 끝을 자른다 */
  const line = (from: number | null, to: number) => {
    const mid = ({ at: [x, y], size }: Spot): Point => [x, y - size * MIDDLE];
    const low = from !== null ? spots.get(from)! : null;
    const up = spots.get(to)!;
    const boss = by.get(to)!.kind === 'boss';
    const here = from !== null && from === now;
    const a: Point = here ? [low!.at[0], low!.at[1] - US_UP] : low ? mid(low) : foot;
    const b: Point = boss ? [up.at[0] + (a[0] - up.at[0]) * 0.22, up.at[1] + lordName(map.clientHeight) + 4] : mid(up);
    const all = bend(a, b, (odd((from ?? 90) * 31 + to, 5) - 0.5) * 30);
    const far = ([x, y]: Point, [cx, cy]: Point, r: number) => Math.hypot(x - cx, (y - cy) * 1.1) > r;
    // 지나온 길은 그림 가까이까지 이어진다
    const walked = states.get(to) === 'past' || to === now ? 0.42 : CLEAR;
    const kept = all.filter((p) => (!low || (here ? Math.abs(p[0] - a[0]) > us.w || Math.abs(p[1] - a[1]) > us.h : far(p, a, low.size * walked))) && (boss || far(p, b, up.size * walked)));
    return kept.length > 3 ? kept : all;
  };
  const COLOR = { gone: '#14100e', ahead: '#14100e', open: '#14100e', past: '#a3261b' };
  const ALPHA = { gone: 0.13, ahead: 0.5, open: 1, past: 1 };
  /** 길을 모두 긋는다. 크기가 바뀔 때만 다시 부른다 */
  function draw(bare = false) {
    const W = map.clientWidth;
    const H = map.clientHeight;
    const ratio = Math.min(2, devicePixelRatio || 1);
    canvas.width = Math.round(W * ratio);
    canvas.height = Math.round(H * ratio);
    g.setTransform(ratio, 0, 0, ratio, 0, 0);
    spots = roadSpots(view.road, W, H);
    foot = [W / 2, H + 12];
    thick = H < 430 ? 11 : 17;
    us = W < 600 || H < 430 ? { w: 36, h: 17 } : { w: 58, h: 23 };
    // 얼굴 셋은 칸보다 넓다: 가장자리에서 잘리지 않게 안으로 들인다. 길도 여기서 나온다
    if (now !== null) {
      const { at, size } = spots.get(now)!;
      spots.set(now, { at: [Math.min(W - us.w - 4, Math.max(us.w + 4, at[0])), at[1]], size });
    }
    for (const [id, { at, size }] of spots) {
      const el = cells.get(id)!;
      el.style.cssText = `left:${at[0].toFixed(1)}px;top:${at[1].toFixed(1)}px;--s:${size.toFixed(1)}px`;
    }
    const edges: [number | null, number, keyof typeof COLOR][] = [];
    for (const n of view.road) {
      if (n.floor === 1) edges.push([null, n.id, !view.path.length ? 'open' : view.path[0] === n.id ? 'past' : 'gone']);
      for (const to of n.to) {
        const i = view.path.indexOf(n.id);
        const s = states.get(n.id);
        edges.push([n.id, to, i >= 0 && view.path[i + 1] === to ? 'past' : n.id === now && view.next.length ? 'open' : s === 'open' || s === 'ahead' ? 'ahead' : 'gone']);
      }
    }
    // 옅은 길은 진하게 그은 것을 통째로 옅게 얹는다(조각이 겹친 자리가 줄무늬로 보이지 않게)
    const sheet = document.createElement('canvas');
    sheet.width = canvas.width;
    sheet.height = canvas.height;
    const under = sheet.getContext('2d')!;
    for (const s of ['gone', 'ahead', 'open', 'past'] as const) {
      under.setTransform(1, 0, 0, 1, 0, 0);
      under.clearRect(0, 0, sheet.width, sheet.height);
      under.setTransform(ratio, 0, 0, ratio, 0, 0);
      edges.forEach(([from, to, state], i) => {
        if (state !== s || (bare && s === 'past')) return;
        const w = thick * (s === 'past' ? 1.25 : s === 'open' ? 1.1 : 0.72);
        brush(under, line(from, to), COLOR[s], w, w * 0.85, i);
      });
      g.save();
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalAlpha = ALPHA[s];
      g.drawImage(sheet, 0, 0);
      g.restore();
    }
  }

  const reach = (from: number | null, id: number, ms: number, stop?: AbortSignal) =>
    new Promise<void>((done) => {
      const path = line(from, id);
      const w = thick * 1.35;
      if (calm.matches || stop?.aborted) {
        brush(g, path, COLOR.past, w, w, 1);
        return done();
      }
      const start = performance.now();
      let drawn = 0;
      const frame = (t: number) => {
        const k = stop?.aborted ? 1 : Math.min(1, Math.max(0, (t - start) / ms));
        const to = 1 - (1 - k) ** 2;
        brush(g, path, COLOR.past, w, w, 1, drawn, to);
        drawn = to;
        if (k < 1) requestAnimationFrame(frame);
        else done();
      };
      requestAnimationFrame(frame);
    });
  return { el: map, open, draw, reach };
}
