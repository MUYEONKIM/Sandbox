import { journeyHunts } from '../../game/landmarkGuests/route';
import type { RunKind, RunNode, RunView } from '../../net/run';
import type { TripBook } from '../../net/trip';
import { growthButton } from './growthPage';
import { ink } from './ink';
import { maskAt, src, tripKit, type TripKit } from './kit';
import { bend, brush, type Point } from './roadInk';
import { layPaper } from './roadPaper';
import { palDot } from './pals';
import { NOOK_BACKS } from './runBack';
import { CLEAR, MIDDLE, odd, roadSpots, scrollOf, type Spot } from './roadSpots';
import { TripRun } from './run';

/**
 * 갈림길 지도의 그림(2026-12-27, 두루마리는 2026-12-29): 여덟 층이 위에서 아래로 이어지고 맨 아래가 군주다. 화면보다 길어 밀어서 본다. 지도(road.ts)와 판의 끝(roadEnd.ts)이 같이 쓴다.
 * 길은 캔버스에 한 번 긋고(roadInk.ts), 갈 수 있는 칸은 단추다. 가만히 있을 때도 미는 동안에도 아무것도 다시 그리지 않는다(미는 것은 브라우저의 스크롤이다).
 */
/** 서버가 주는 판에서 지도가 보는 것 */
export type RoadRun = Pick<RunView, 'land' | 'road' | 'at' | 'path' | 'next' | 'party' | 'hp' | 'bag' | 'pal'> & { /** 있으면 칸과 길이 이 수에 따라 어긋난다(깊은 원정). 판마다 지도의 모양이 다르다 */ mix?: number };
export type RoadBook = Pick<TripBook, 'rules' | 'words'>;

export const KIND_NAME: Record<RunKind, string> = { fight: '전투', elite: '강적', rest: '쉼터', chest: '보물', odd: '낯선 곳', boss: '군주' };
/** way-marks.webp(3×2)의 칸 */
const MARK: Record<RunKind, number> = { fight: 0, elite: 1, boss: 2, rest: 3, chest: 4, odd: 5 };
/** 맨 아래의 군주를 표식 대신 그 몬스터의 그림으로 보이려면 true */
const LORD_ART: boolean = false;
/** 두루마리의 가장 넓은 너비. 화면이 더 넓으면 양옆은 어두운 먹빛이다 */
const PAPER = 1000;
export const UNROLL_MS = 520;
/** 얼굴 셋의 가운데가 칸의 아래에서 올라온 높이 */
const US_UP = 10;
/** 캔버스 한 장의 점 수. 넘으면 비율을 낮춘다(휴대폰의 한계와 메모리) */
const DOTS = 4e6;
/** 지금 자리가 오는 높이(보이는 칸의 비율) */
const AT = 0.3;
/** 이만큼 넘게 끌었으면 누른 것이 아니다(px) */
const SLIP = 8;
const calm = matchMedia('(prefers-reduced-motion: reduce)');

export type NodeState = 'past' | 'now' | 'open' | 'ahead' | 'gone';
/** 칸마다의 상태: 지나온, 지금, 갈 수 있는, 앞에 남은, 갈 수 없게 된. 아직 이 칸의 할 일이 남았으면(next가 빔) 이어진 길은 앞에 남은 것이다. over면 끝난 판이다 */
export function roadStates({ road, at, path, next }: RoadRun, over = false): Map<number, NodeState> {
  const by = new Map(road.map((n) => [n.id, n]));
  const out = new Map<number, NodeState>(road.map((n) => [n.id, 'gone']));
  const walk = (id: number) => {
    if (out.get(id) === 'ahead') return;
    out.set(id, 'ahead');
    by.get(id)?.to.forEach(walk);
  };
  if (next.length) next.forEach(walk);
  else if (at !== null && !over) by.get(at)?.to.forEach(walk);
  for (const id of next) out.set(id, 'open');
  for (const id of path) out.set(id, 'past');
  if (at !== null) out.set(at, 'now');
  return out;
}

export const bookRun = (book: RoadBook) => new TripRun({ ...book, run: null, teams: [] });
export const crewOf = (view: RoadRun) => ['me', ...view.party.filter((id) => id !== 'me')].map((id) => ({ id, ...view.hp[id] }));

/** 아래 칸의 얼굴과 체력, 챙긴 것 */
export const wayCrew = ({ face, low, bar, short }: TripKit, view: RoadRun) => crewOf(view).map((p) => `<div class="way-one" data-id="${p.id}">${face(p.id, low(p) ? 2 : 0)}<span><small>${short(p.id)}<b>${p.hp}</b></small>${bar(p)}</span></div>`).join('');
export const wayBag = (R: TripRun, { giftIcon }: TripKit, view: RoadRun) => view.bag.map((g) => `<span title="${R.gift(g).name}">${giftIcon(g)}</span>`).join('');
/** 아래 칸: 나와 둘의 얼굴과 체력, 챙긴 것 */
export function wayFoot(R: TripRun, kit: TripKit, view: RoadRun) {
  return `<div class="way-foot">${ink('pool', 0, '', 'spill')}<div class="way-crew">${wayCrew(kit, view)}</div>
    <div class="way-bag">${wayBag(R, kit, view)}</div>${growthButton()}</div>`;
}

export interface RoadMap {
  readonly el: HTMLElement;
  readonly open: readonly HTMLButtonElement[];
  /** 자리를 잡고 길을 모두 긋는다. 처음과 크기가 바뀔 때만 부른다. bare면 지나온 길을 긋지 않는다 */
  draw(bare?: boolean): void;
  /** from에서 to까지 붉은 획을 긋는다. follow면 화면이 붓을 따라 내려간다. stop이 끝나면 남은 것을 바로 긋는다 */
  reach(from: number | null, to: number, ms: number, follow?: boolean, stop?: AbortSignal): Promise<void>;
  /** 그 칸(없으면 맨 위)이 위에서 30%쯤에 오게 민다 */
  seek(id: number | null): void;
  /** 그 칸이 보이게 조금만 민다 */
  show(id: number): void;
  /** 길동무가 from에서 to로 걷는다. 붓보다 반 걸음 늦다. fly면 두 배로 떠서 난다 */
  walk(from: number | null, to: number, ms: number, fly?: boolean): Promise<void>;
  /** 이 칸들을 은은하게 밝히고, 누르면 준다. 되돌리는 함수를 준다 */
  aim(ids: readonly number[], pick: (id: number) => void): () => void;
  /** 밀어 둔 만큼. 지도를 새로 그린 뒤 그대로 둔다 */
  top: number;
  /** 위아래로 민다(방향키) */
  push(by: number): void;
  /** 두루마리가 아래로 펼쳐진다 */
  unroll(): void;
}

export function roadMap(R: TripRun, view: RoadRun, land: string, over = false): RoadMap {
  const { face, low } = tripKit(R);
  const crew = crewOf(view);
  const states = roadStates(view, over);
  const now = view.at;
  const mark = (kind: RunKind) => `<i class="wm" style="${maskAt(MARK[kind], 3, 2)}"></i>`;
  const lord = (id: string) => `<img src="${src(`foe-${id}`)}" alt="" draggable="false">`;
  const pal = over ? undefined : view.pal;
  const targets = over ? [] : journeyHunts(view.land).filter(({ goal }) => goal.have < goal.count).map(({ goal }) => goal.id);
  /** 길동무가 내다본 무리는 그대로 두고, 그 밖에는 찾는 몬스터만 보인다. */
  const shown = (n: RunNode) => {
    const s = states.get(n.id);
    if (s !== 'open' && s !== 'ahead') return '';
    if (pal?.used && pal.id === 'fox' && n.event && NOOK_BACKS[n.event]) return `<span class="shone" style="background-image:url(${src(NOOK_BACKS[n.event])})"></span>`;
    if (n.kind !== 'fight' && n.kind !== 'elite') return '';
    const owl = pal?.used && pal.id === 'owl';
    if (!owl && !targets.length) return '';
    const pack = (n.packs ?? [{ foes: n.foes ?? [] }]).flatMap(p => p.foes);
    const foes = owl ? [...new Set(pack)].slice(0, 3) : targets.filter(id => pack.includes(id)).slice(0, 1);
    return foes.length ? `<span class="watch" style="--z:${[1.2, 0.96, 0.84][foes.length - 1]}">${foes.map(lord).join('')}</span>${mark(n.kind)}` : '';
  };
  const figure = (n: RunNode) => shown(n) || (n.kind === 'boss' && LORD_ART && n.foes ? lord(n.foes[0]) : mark(n.kind));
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
  map.innerHTML = `<div class="way-roll"><div class="way-scroll" tabindex="-1"><div class="way-sheet"><div class="way-ground" aria-hidden="true"></div><canvas aria-hidden="true"></canvas>${view.road.map(node).join('')}<i class="way-edge" aria-hidden="true"></i><i class="way-edge right" aria-hidden="true"></i></div></div></div><i class="way-rod" aria-hidden="true"></i><h1>${ink('stroke', 1)}<span>${land}</span></h1>`;
  map.style.setProperty('--img-paper', `url(${new URL(src('map-paper'), location.href).href})`);
  map.style.setProperty('--img-edge', `url(${new URL(src('map-edge'), location.href).href})`);
  const roll = map.querySelector<HTMLElement>('.way-roll')!;
  const scroll = map.querySelector<HTMLElement>('.way-scroll')!;
  const sheet = map.querySelector<HTMLElement>('.way-sheet')!;
  const ground = map.querySelector<HTMLElement>('.way-ground')!;
  const canvas = map.querySelector('canvas')!;
  const g = canvas.getContext('2d')!;
  const cells = new Map([...map.querySelectorAll<HTMLElement>('.wn')].map((el) => [+el.dataset.id!, el]));
  const open = [...map.querySelectorAll<HTMLButtonElement>('button.wn')];
  const friend = pal && palDot(pal, pal.used ? 'lie' : 'idle');
  if (friend) sheet.append(friend.el);

  let spots = new Map<number, Spot>();
  let foot: Point = [0, 0];
  /** 길동무의 발이 놓인 자리 */
  let post: Point = [0, 0];
  let thick = 16;
  /** 지금 자리의 얼굴 셋이 덮는 반 너비와 반 높이 */
  let us = { w: 58, h: 23 };
  // 마우스로도 끌어서 민다(손가락과 휠은 브라우저가 한다). 끌고 난 뒤의 누르기는 버린다
  let grab: { y: number; x: number; top: number; far: boolean } | null = null;
  scroll.addEventListener('pointerdown', (e) => (grab = { x: e.clientX, y: e.clientY, top: scroll.scrollTop, far: false }));
  scroll.addEventListener('pointermove', (e) => {
    if (!grab || (e.pointerType === 'mouse' && !(e.buttons & 1))) return;
    if (Math.hypot(e.clientX - grab.x, e.clientY - grab.y) > SLIP) grab.far = true;
    if (!grab.far || e.pointerType !== 'mouse') return;
    if (!scroll.hasPointerCapture(e.pointerId)) scroll.setPointerCapture(e.pointerId);
    scroll.scrollTop = grab.top + grab.y - e.clientY;
  });
  scroll.addEventListener(
    'click',
    (e) => {
      // 자판으로 누른 것(detail 0)은 끈 적이 없다
      if (e.detail && grab?.far) e.stopPropagation();
    },
    true,
  );

  const mid = ({ at: [x, y], size }: Spot): Point => [x, y - size * MIDDLE];
  /** 칸의 가운데끼리 잇고, 그림에 닿지 않게 양 끝을 자른다 */
  const line = (from: number | null, to: number) => {
    const low = from !== null ? spots.get(from)! : null;
    const up = spots.get(to)!;
    const here = from !== null && from === now;
    const a: Point = here ? [low!.at[0], low!.at[1] - US_UP] : low ? mid(low) : foot;
    const b: Point = mid(up);
    const all = bend(a, b, (odd((from ?? 90) * 31 + to, 5 + (view.mix ?? 0)) - 0.5) * (view.mix ? 64 : 30));
    const far = ([x, y]: Point, [cx, cy]: Point, r: number) => Math.hypot(x - cx, (y - cy) * 1.1) > r;
    // 지나온 길은 그림 가까이까지 이어진다
    const walked = states.get(to) === 'past' || to === now ? 0.42 : CLEAR;
    const kept = all.filter((p) => (!low || (here ? Math.abs(p[0] - a[0]) > us.w || Math.abs(p[1] - a[1]) > us.h : far(p, a, low.size * walked))) && far(p, b, up.size * walked));
    return kept.length > 3 ? kept : all;
  };
  const COLOR = { gone: '#14100e', ahead: '#14100e', open: '#14100e', past: '#a3261b' };
  // 지금 칸에서 다음 칸으로 가는 줄이 가장 진하고 굵다(2026-12-30). 지나온 길은 그보다 옅게, 갈 수 없는 줄은 흔적만
  const ALPHA = { gone: 0.08, ahead: 0.38, open: 1, past: 0.8 };
  const WIDE = { gone: 0.6, ahead: 0.66, open: 1.6, past: 1.05 };
  /** 길을 모두 긋는다. 크기가 바뀔 때만 다시 부른다 */
  function draw(bare = false) {
    const W = Math.min(PAPER, map.clientWidth);
    const phone = W < 600;
    const plan = scrollOf(W);
    // 깊은 원정의 땅은 여섯 층이다: 빈 일곱째 층만큼 군주를 올려, 군주 앞에서 지금 자리와 군주가 한 화면에 든다. 지도가 낮으면 조금 더 올린다
    if (view.mix && !view.road.some((n) => n.floor === 7)) plan.court -= plan.step + Math.max(0, Math.min(plan.step * 0.3, 474 - map.clientHeight));
    const H = layPaper(ground, view.land, W, plan);
    sheet.style.height = `${H}px`;
    map.classList.toggle('wide', map.clientWidth > PAPER);
    const ratio = Math.min(2, devicePixelRatio || 1, Math.sqrt(DOTS / (W * H)));
    canvas.width = Math.round(W * ratio);
    canvas.height = Math.round(H * ratio);
    g.setTransform(ratio, 0, 0, ratio, 0, 0);
    // 길동무가 낸 길은 빼고 자리를 정한다: 길이 나도 칸이 움직이지 않는다
    spots = roadSpots(view.road.map((n) => (n.led === undefined ? n : { ...n, to: n.to.filter((id) => id !== n.led) })), W, plan, view.mix);
    foot = [W / 2, -12];
    thick = phone ? 13 : 18;
    us = phone || W < 700 ? { w: 42, h: 20 } : { w: 62, h: 26 };
    // 얼굴 셋은 칸보다 넓다: 가장자리에서 잘리지 않게 안으로 들인다. 길도 여기서 나온다
    if (now !== null) {
      const { at, size } = spots.get(now)!;
      spots.set(now, { at: [Math.min(W - us.w - 4, Math.max(us.w + 4, at[0])), at[1]], size });
    }
    for (const [id, { at, size }] of spots) {
      const el = cells.get(id)!;
      el.style.cssText = `left:${at[0].toFixed(1)}px;top:${at[1].toFixed(1)}px;--s:${size.toFixed(1)}px`;
    }
    if (friend) {
      if (now === null) post = [W / 2, plan.top - plan.size * 0.96];
      else {
        const [x, y] = spots.get(now)!.at;
        const by = us.w + 30;
        const side = x + by + 34 < W ? 1 : -1;
        post = [x + by * side, y + 8];
        friend.turn(side < 0);
      }
      friend.el.style.transform = `translate(${post[0].toFixed(1)}px, ${post[1].toFixed(1)}px)`;
    }
    // 표식 둘레의 먹 그림을 종이 빛으로 걷어 내어, 나무나 기둥 위에서도 표식이 읽힌다
    for (const [id, spot] of spots) {
      const [x, y] = mid(spot);
      const r = id === now ? us.w * 1.25 : spot.size * 0.84;
      const clear = g.createRadialGradient(x, y, r * 0.45, x, y, r);
      clear.addColorStop(0, 'rgb(203 189 159 / .86)');
      clear.addColorStop(1, 'rgb(203 189 159 / 0)');
      g.fillStyle = clear;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    const edges: [number | null, number, keyof typeof COLOR][] = [];
    for (const n of view.road) {
      if (n.floor === 1) edges.push([null, n.id, !view.path.length ? 'open' : view.path[0] === n.id ? 'past' : 'gone']);
      for (const to of n.to) {
        const i = view.path.indexOf(n.id);
        const s = states.get(n.id);
        edges.push([n.id, to, i >= 0 && view.path[i + 1] === to ? 'past' : n.id === now && !over ? (view.next.length ? 'open' : 'ahead') : s === 'open' || s === 'ahead' ? 'ahead' : 'gone']);
      }
    }
    // 날아 넘은 길은 이어진 칸이 아니다
    view.path.forEach((id, i) => {
      const from = i ? view.path[i - 1] : null;
      if (from === null ? view.road.find((n) => n.id === id)!.floor > 1 : !view.road.find((n) => n.id === from)!.to.includes(id)) edges.push([from, id, 'past']);
    });
    // 옅은 길은 진하게 그은 것을 통째로 옅게 얹는다(조각이 겹친 자리가 줄무늬로 보이지 않게)
    const sheetArt = document.createElement('canvas');
    sheetArt.width = canvas.width;
    sheetArt.height = canvas.height;
    const under = sheetArt.getContext('2d')!;
    for (const s of ['gone', 'ahead', 'open', 'past'] as const) {
      under.setTransform(1, 0, 0, 1, 0, 0);
      under.clearRect(0, 0, sheetArt.width, sheetArt.height);
      under.setTransform(ratio, 0, 0, ratio, 0, 0);
      edges.forEach(([from, to, state], i) => {
        if (state !== s || (bare && s === 'past')) return;
        const w = thick * WIDE[s];
        brush(under, line(from, to), COLOR[s], w, w * 0.85, i);
      });
      g.save();
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalAlpha = ALPHA[s];
      g.drawImage(sheetArt, 0, 0);
      g.restore();
    }
    // 밑그림의 메모리는 바로 돌려준다
    sheetArt.width = 0;
    for (const n of view.road) if (n.led !== undefined) prints(line(n.id, n.led));
  }

  /** 길동무가 낸 길에 남은 발자국: 줄의 양옆에 번갈아 찍힌다 */
  function prints(path: Point[]) {
    g.fillStyle = '#14100e';
    let gone = 0;
    let foot = 1;
    for (let i = 1; i < path.length; i++) {
      const [dx, dy] = [path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]];
      const far = Math.hypot(dx, dy);
      gone += far;
      if (!far || gone < 25) continue;
      gone = 0;
      foot = -foot;
      g.save();
      g.translate(path[i][0] - (dy / far) * foot * thick * 0.95, path[i][1] + (dx / far) * foot * thick * 0.95);
      g.rotate(Math.atan2(dy, dx) + Math.PI / 2);
      for (const side of [-1, 1]) {
        g.beginPath();
        g.ellipse(side * 3.1, 0, 2.3, 5.4, side * 0.2, 0, Math.PI * 2);
        g.fill();
      }
      g.restore();
    }
  }

  const walk = (from: number | null, id: number, ms: number, fly = false) => {
    if (!friend) return Promise.resolve();
    const path = line(from, id);
    const [ax, ay] = path[0];
    const end = spots.get(id)!.at;
    friend.pose('walk');
    friend.turn(end[0] > post[0]);
    const steps = Array.from({ length: 11 }, (_, i) => {
      const k = i / 10;
      const [x, y] = path[Math.round(k * (path.length - 1))];
      const up = fly ? Math.sin(k * Math.PI) * 64 : 0;
      return { transform: `translate(${(x + (post[0] - ax) * (1 - k)).toFixed(1)}px, ${(y + (post[1] - ay) * (1 - k) + (end[1] - path.at(-1)![1]) * k * 0.6 - up).toFixed(1)}px)` };
    });
    return friend.el.animate(steps, { duration: calm.matches ? 1 : ms, delay: fly || calm.matches ? 0 : 110, easing: fly ? 'ease-in-out' : 'linear', fill: 'forwards' }).finished.then(() => undefined, () => undefined);
  };
  const aim = (ids: readonly number[], pick: (id: number) => void) => {
    const off = new AbortController();
    for (const id of ids) {
      const el = cells.get(id)!;
      el.classList.add('aim');
      el.tabIndex = 0;
      el.setAttribute('role', 'button');
      const go = () => pick(id);
      el.addEventListener('click', go, { signal: off.signal });
      el.addEventListener('keydown', (e) => e.key === 'Enter' && !e.repeat && go(), { signal: off.signal });
    }
    return () => {
      off.abort();
      for (const id of ids) {
        const el = cells.get(id)!;
        el.classList.remove('aim');
        el.removeAttribute('tabindex');
        el.setAttribute('role', 'img');
      }
    };
  };

  const reach = (from: number | null, id: number, ms: number, follow = false, stop?: AbortSignal) =>
    new Promise<void>((done) => {
      const path = line(from, id);
      const w = thick * 1.35;
      if (calm.matches || stop?.aborted) {
        brush(g, path, COLOR.past, w, w, 1);
        if (follow) seek(id);
        return done();
      }
      const start = performance.now();
      let drawn = 0;
      const frame = (t: number) => {
        const k = stop?.aborted ? 1 : Math.min(1, Math.max(0, (t - start) / ms));
        const to = follow ? k : 1 - (1 - k) ** 2;
        brush(g, path, COLOR.past, w, w, 1, drawn, to);
        drawn = to;
        // 붓끝이 가운데 조금 아래에 오면 그때부터 함께 내려간다
        if (follow) scroll.scrollTop = Math.max(scroll.scrollTop, path[Math.round(to * (path.length - 1))][1] - scroll.clientHeight * 0.55);
        if (k < 1) requestAnimationFrame(frame);
        else done();
      };
      requestAnimationFrame(frame);
    });
  const seek = (id: number | null) => {
    if (id === null) return void (scroll.scrollTop = 0);
    const y = spots.get(id)!.at[1];
    // 낮은 화면에서는 갈 수 있는 칸의 이름까지 보이게 조금 더 내린다
    const low = Math.max(0, ...view.next.map((n) => spots.get(n)!.at[1])) + 48;
    scroll.scrollTop = Math.max(y - scroll.clientHeight * AT, Math.min(y - 64, low - scroll.clientHeight));
  };
  const show = (id: number) => {
    const { at, size } = spots.get(id)!;
    const top = Math.min(at[1] - size - 40, Math.max(scroll.scrollTop, at[1] + 60 - scroll.clientHeight));
    if (top !== scroll.scrollTop) scroll.scrollTo({ top, behavior: calm.matches ? 'auto' : 'smooth' });
  };
  const push = (by: number) => scroll.scrollBy({ top: by * Math.min(220, scroll.clientHeight * 0.5), behavior: calm.matches ? 'auto' : 'smooth' });
  /** 겉은 내려오고 속은 그만큼 올라가, 그림은 제자리에 있고 보이는 곳만 넓어진다(transform만 쓴다) */
  function unroll() {
    if (calm.matches) return;
    const time = { duration: UNROLL_MS, easing: 'cubic-bezier(.3,.1,.2,1)' };
    roll.animate([{ transform: 'translateY(-100%)' }, { transform: 'none' }], time);
    scroll.animate([{ transform: 'translateY(100%)' }, { transform: 'none' }], time);
    map.querySelector('.way-rod')!.animate([{ transform: 'translateY(0)', opacity: 1 }, { opacity: 1, offset: 0.9 }, { transform: `translateY(${map.clientHeight}px)`, opacity: 1 }], time);
  }
  return {
    el: map, open, draw, reach, walk, aim, seek, show, push, unroll,
    get top() {
      return scroll.scrollTop;
    },
    set top(y: number) {
      scroll.scrollTop = y;
    },
  };
}
