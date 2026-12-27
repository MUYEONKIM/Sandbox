import type { TripBook } from '../../net/trip';
import { TRIP_ART as Art } from './art';
import { ink } from './ink';
import { src, tripKit, type Hp, type TripKit } from './kit';
import { bend, brush, type Point } from './roadInk';
import { TripRun } from './run';

/**
 * 갈림길 지도의 그림(2026-12-27): 여덟 층이 아래에서 위로 이어지고 맨 위가 군주다. 지도(road.ts)와 판의 끝(roadEnd.ts)이 같이 쓴다.
 * 길은 캔버스에 한 번 긋고(roadInk.ts), 갈 수 있는 칸은 단추다. 가만히 있을 때는 아무것도 다시 그리지 않는다.
 */
export type RoadKind = 'fight' | 'elite' | 'rest' | 'chest' | 'odd' | 'boss';
/** 서버가 주는 판(net/run.ts의 RunView)에서 지도가 보는 것 */
export interface RoadNode {
  id: number;
  /** 아래에서 1부터 8(군주)까지 */
  floor: number;
  col: number;
  kind: RoadKind;
  /** 이어진 위층 칸 */
  to: readonly number[];
  /** 싸울 무리. 첫째가 앞에 보인다 */
  foes?: readonly string[];
}
export interface RoadRun {
  land: string;
  road: readonly RoadNode[];
  /** 지금 칸. 막 떠났으면 null */
  at: number | null;
  path: readonly number[];
  /** 지금 고를 수 있는 칸 */
  next: readonly number[];
  party: readonly string[];
  hp: Readonly<Record<string, Hp>>;
  bag: readonly string[];
}
export type RoadBook = Pick<TripBook, 'rules' | 'words'>;
/** 지도의 모양 두 안. scroll 먹 지도, field 풍경 위의 길 */
export type RoadLook = 'scroll' | 'field';

export const KIND_NAME: Record<RoadKind, string> = { fight: '전투', elite: '강적', rest: '쉼터', chest: '보물', odd: '낯선 곳', boss: '군주' };
const OBJECT: Partial<Record<RoadKind, string>> = { rest: 'way-fire', chest: 'way-chest', odd: 'way-sign' };
const calm = matchMedia('(prefers-reduced-motion: reduce)');

/** 칸마다 늘 같은 어긋남(0~1) */
const odd = (id: number, salt = 0) => {
  let h = Math.imul(id + 11, 2654435761) ^ Math.imul(salt + 3, 1597334677);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
};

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

interface Spot {
  at: Point;
  size: number;
}
/** 자리: 발이 닿는 곳과 그림의 크기 */
function layout(view: RoadRun, look: RoadLook, W: number, H: number): Map<number, Spot> {
  const out = new Map<number, Spot>();
  const short = H < 430;
  const spread = Math.min(W * 0.9, look === 'scroll' ? 980 : 1240);
  const bossH = look === 'scroll' ? Math.min(Math.max(H * 0.27, 112), 290) : Math.min(H * 0.34, 400);
  const top = short ? 4 : W < 700 ? 46 : 12;
  const y0 = H - (short ? 30 : 42);
  const y6 = look === 'scroll' ? top + bossH + (short ? 26 : H * 0.085) : top + bossH + (short ? 4 : H * 0.05);
  for (let f = 0; f < 7; f++) {
    const row = view.road.filter((n) => n.floor === f + 1).sort((a, b) => a.col - b.col);
    const t = f / 6;
    // 풍경 위의 길은 멀수록 촘촘하고 작다
    const k = look === 'field' ? 1 - (1 - t) ** 1.3 : t;
    const y = y0 + (y6 - y0) * k;
    const near = look === 'field' ? 1.2 - 0.38 * k : 1;
    const step = (y0 - y6) / 6;
    const size = Math.max(short ? 42 : 46, Math.min(132, step * (short ? 1.35 : H > 860 ? 1.12 : 0.98))) * near;
    const width = spread * (look === 'field' ? 1 - 0.42 * k : 1);
    row.forEach((n, i) => {
      const gap = width / row.length;
      const shift = (short ? (f % 2 ? 0.22 : -0.22) : (odd(f, 7) - 0.5) * 0.3 + (odd(n.id) - 0.5) * 0.16);
      out.set(n.id, { at: [W / 2 - width / 2 + gap * (i + 0.5 + shift), y + (odd(n.id, 3) - 0.5) * step * (look === 'field' ? 0.1 : 0.22)], size: size * (n.kind === 'elite' ? 1.18 : 1) });
    });
  }
  for (const n of view.road) if (n.floor === 8) out.set(n.id, { at: [W / 2, top + bossH], size: bossH });
  return out;
}

export const bookRun = (book: RoadBook) => new TripRun({ ...book, run: null, teams: [] });
export const crewOf = (view: RoadRun) => ['me', ...view.party.filter((id) => id !== 'me')].map((id) => ({ id, ...view.hp[id] }));

/** 아래 칸: 나와 둘의 얼굴과 체력, 챙긴 것 */
export function wayFoot(R: TripRun, { face, low, bar, name, giftIcon }: TripKit, view: RoadRun) {
  return `<div class="way-foot">${ink('pool', 0, '', 'spill')}<div class="way-crew">${crewOf(view).map((p) => `<div class="way-one">${face(p.id, low(p) ? 2 : 0)}<span><small>${name(p.id)}<b>${p.hp}</b></small>${bar(p)}</span></div>`).join('')}</div>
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

export function roadMap(R: TripRun, view: RoadRun, land: string, look: RoadLook): RoadMap {
  const { face, low } = tripKit(R);
  const crew = crewOf(view);
  const by = new Map(view.road.map((n) => [n.id, n]));
  const states = roadStates(view);
  const now = view.at;
  const foeImg = (id: string, cls = '') => {
    const [w, h] = Art.foes[id] ?? [1, 1];
    return `<img class="${cls}" src="${src(`foe-${id}`)}" style="aspect-ratio:${w}/${h}" alt="" draggable="false">`;
  };
  const label = (n: RoadNode) => (n.kind === 'fight' || n.kind === 'elite' || n.kind === 'boss' ? (R.rules.foes[n.foes?.[0] ?? '']?.name ?? KIND_NAME[n.kind]) : KIND_NAME[n.kind]);
  const figure = (n: RoadNode) => {
    const thing = OBJECT[n.kind];
    if (thing) return `<img src="${src(thing)}" alt="" draggable="false">`;
    const [lead, second] = n.foes ?? [];
    return `${second ? foeImg(second, 'second') : ''}${foeImg(lead)}`;
  };
  const node = (n: RoadNode, i: number) => {
    const s = states.get(n.id)!;
    const inside =
      s === 'now' ? `<span class="us">${crew.map((p) => face(p.id, low(p) ? 2 : 0)).join('')}</span>` : `<span class="fig">${figure(n)}</span>${s === 'past' ? ink('claw', i, '', 'cross') : ''}`;
    const under = s === 'open' ? ink('pond', 0, '', 'under') : n.kind === 'elite' && s !== 'gone' ? ink('splat', i, '', 'mark') : '';
    const tag = s === 'open' ? 'button' : 'div';
    return `<${tag} class="wn" data-id="${n.id}" data-s="${s}" data-k="${n.kind}" ${s === 'open' ? `type="button" aria-label="${label(n)}"` : `role="img" aria-label="${KIND_NAME[n.kind]}"`}>${under}${inside}${s === 'open' ? `<b class="nm">${ink('stroke', i)}<span>${label(n)}</span></b>` : ''}</${tag}>`;
  };
  const map = document.createElement('div');
  map.className = 'way-map';
  map.innerHTML = `<div class="way-ground" aria-hidden="true"><img src="${src(look === 'scroll' ? `road-${view.land}` : 'bg-dusk')}" alt=""></div><canvas aria-hidden="true"></canvas><h1>${land}</h1>${view.road.map(node).join('')}`;
  const canvas = map.querySelector('canvas')!;
  const g = canvas.getContext('2d')!;
  const cells = new Map([...map.querySelectorAll<HTMLElement>('.wn')].map((el) => [+el.dataset.id!, el]));
  const open = [...map.querySelectorAll<HTMLButtonElement>('button.wn')];

  let spots = new Map<number, Spot>();
  let foot: Point = [0, 0];
  let thick = 16;
  /** 칸의 가운데끼리 잇고, 그림에 닿지 않게 양 끝을 자른다 */
  const line = (from: number | null, to: number) => {
    const mid = ({ at: [x, y], size }: Spot): Point => [x, y - size * 0.42];
    const low = from !== null ? spots.get(from)! : null;
    const up = spots.get(to)!;
    const boss = by.get(to)!.kind === 'boss';
    const a = low ? mid(low) : foot;
    const b: Point = boss ? [up.at[0] + (a[0] - up.at[0]) * 0.22, up.at[1] + 2] : mid(up);
    const all = bend(a, b, (odd((from ?? 90) * 31 + to, 5) - 0.5) * 30);
    const far = ([x, y]: Point, [cx, cy]: Point, r: number) => Math.hypot(x - cx, (y - cy) * 1.1) > r;
    // 지나온 길은 그림 가까이까지 이어진다
    const walked = states.get(to) === 'past' || to === now ? 0.3 : 0.46;
    const kept = all.filter((p) => (!low || far(p, a, from === now ? 38 : low.size * walked)) && (boss || far(p, b, up.size * walked)));
    return kept.length > 3 ? kept : all;
  };
  const COLOR = { gone: '#14100e', ahead: '#14100e', open: look === 'scroll' ? '#14100e' : '#eee4d0', past: '#a3261b' };
  const ALPHA = look === 'scroll' ? { gone: 0.13, ahead: 0.5, open: 1, past: 1 } : { gone: 0.22, ahead: 0.72, open: 1, past: 1 };
  /** 길을 모두 긋는다. 크기가 바뀔 때만 다시 부른다 */
  function draw(bare = false) {
    const W = map.clientWidth;
    const H = map.clientHeight;
    const ratio = Math.min(2, devicePixelRatio || 1);
    canvas.width = Math.round(W * ratio);
    canvas.height = Math.round(H * ratio);
    g.setTransform(ratio, 0, 0, ratio, 0, 0);
    spots = layout(view, look, W, H);
    foot = [W / 2, H + 12];
    thick = H < 430 ? 11 : 17;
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
        const w = thick * (s === 'past' ? 1.25 : s === 'open' ? 1.1 : 0.72) * (look === 'field' ? Math.min(1, spots.get(to)!.size / 88) : 1);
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
