import type { Episode } from '../../net/chapter';
import { ink } from '../trip/ink';
import { src } from '../trip/kit';
import { brush, type Point } from '../trip/roadInk';
import { mark, starRow } from './parts';

/**
 * 챕터 하나의 종이 지도: 그 지역의 먹 그림(ink-map-<지역>.webp)에서 세 곳을 떼어 옆으로 놓고, 에피소드 열이 한 길에 선다.
 * 좁은 화면에서는 다섯씩 두 줄이고 길이 오른쪽 끝에서 돌아온다. 그림과 길은 크기가 바뀔 때만 그린다.
 */
/** 지역의 그림에서 떼는 세 곳(높이의 비율): 앞, 가운데, 군주의 자리 */
const CUTS: Readonly<Record<string, readonly [number, number][]>> = {
  plain: [[0.2, 0.41], [0.41, 0.66], [0.66, 0.97]],
  forest: [[0.14, 0.38], [0.383, 0.622], [0.625, 0.97]],
  marsh: [[0.28, 0.45], [0.45, 0.69], [0.69, 0.97]],
};
const ELSE: readonly [number, number][] = [[0.15, 0.4], [0.4, 0.66], [0.67, 0.97]];
const X = [0.062, 0.15, 0.24, 0.33, 0.421, 0.512, 0.603, 0.693, 0.784, 0.905];
const WAVES = [[0.52, 0.6, 0.55, 0.43, 0.38, 0.46, 0.55, 0.5, 0.4, 0.38], [0.48, 0.59, 0.5, 0.4, 0.46, 0.57, 0.53, 0.42, 0.46, 0.38]];
/** 두 줄일 때의 자리 */
const TURN: readonly Point[] = [[0.11, 0.21], [0.3, 0.31], [0.49, 0.25], [0.68, 0.3], [0.86, 0.23], [0.86, 0.71], [0.68, 0.76], [0.49, 0.7], [0.3, 0.75], [0.12, 0.75]];

/** 찢긴 끝이 종이를 덮는 높이 */
const TORN = 20;

export interface ChapterMap {
  el: HTMLElement;
  size(): void;
  /** 이 에피소드에 붉은 자국을 놓는다 */
  aim(no: number): void;
  spot(no: number): HTMLButtonElement | undefined;
}

/** asked: 부탁의 적이 나오는 번호. fresh: 막 열린 번호 */
export function chapterMap(region: string, name: string, list: readonly Episode[], { asked = [], fresh = 0, quiet = false }: { asked?: readonly number[]; fresh?: number; quiet?: boolean } = {}): ChapterMap {
  const el = document.createElement('div');
  el.className = `ch-map ${quiet ? 'quiet' : ''}`;
  const chapter = list[0]?.chapter ?? 1;
  const reach = Math.max(1, ...list.filter((e) => e.open).map((e) => e.no));
  const url = src(`ink-map-${region}`);
  const cuts = CUTS[region] ?? ELSE;
  const tag = quiet ? 'span' : 'button type="button"';
  el.innerHTML = `<div class="ch-paper">${cuts.map(() => '<i class="ch-land"></i>').join('')}</div><i class="ch-edge up"></i><i class="ch-edge"></i><canvas aria-hidden="true"></canvas><span class="ch-here" aria-hidden="true">${ink('splat', 2, '--c:var(--blood)', 'far')}${ink('splat', 0)}<b></b></span>
    ${list.map((e) => `<${tag} class="ch-spot ${e.kind} ${e.open ? (e.wins ? 'won' : 'open') : 'far'} ${e.no === fresh ? 'fresh' : ''}" data-no="${e.no}" aria-label="${name} ${chapter}-${e.no} ${e.title}${e.open ? '' : ', 아직 갈 수 없음'}">${e.open && !e.wins ? ink('splat', 0, '--c:var(--fire)', 'lit') : ''}<span class="fig">${mark(e.kind)}</span><span class="no">${quiet ? e.no : `${chapter}-${e.no}`}</span>${e.wins ? starRow(e.stars) : ''}${asked.includes(e.no) ? '<b class="ch-ask" aria-label="부탁">!</b>' : ''}</${tag.split(' ')[0]}>`).join('')}`;
  const canvas = el.querySelector('canvas')!;
  const lands = [...el.querySelectorAll<HTMLElement>('.ch-land')];
  const spots = new Map([...el.querySelectorAll<HTMLButtonElement>('.ch-spot')].map((s) => [+s.dataset.no!, s]));
  const here = el.querySelector<HTMLElement>('.ch-here')!;
  let places: Point[] = [];
  let aimed = 0;
  let drawn = '';

  function size() {
    const [W, H] = [el.clientWidth, el.clientHeight];
    if (!W || !H || drawn === `${W}:${H}`) return;
    drawn = `${W}:${H}`;
    const two = W < 640 && H > 170;
    el.classList.toggle('two', two);
    const wave = WAVES[(chapter + 1) % 2];
    places = list.map((_, i): Point => (two ? [TURN[i][0] * W, (quiet ? 0.15 + TURN[i][1] * 0.84 : 0.05 + TURN[i][1] * 0.96) * H] : [X[i] * W, wave[i] * H]));
    if (list.length > 9 && quiet) {
      // 결과 화면에서는 닫기 단추가 종이의 오른쪽 위에 있다. 군주의 뿔이 닿지 않게 내린다
      const far = places[9];
      if (!two) places[9] = [far[0], Math.max(far[1], Math.min(H * 0.54, 66 + H * 0.2))];
    }
    const step = two ? W * 0.19 : W * 0.09;
    const s = Math.round(Math.min(step * (two ? 0.62 : 0.68), H * (two ? (quiet ? 0.17 : 0.14) : 0.2), 64));
    // 번호와 그 밑의 별이 찢긴 끝에 걸리지 않게 올린다. 크기는 chapter.css의 .no와 .ch-stars와 같다
    const clamp = (a: number, n: number, b: number) => Math.min(b, Math.max(a, n));
    const under = s * 0.5 + clamp(10, s * 0.32, 20) + clamp(15, s * 0.48, 27) + clamp(12, s * 0.34, 20);
    const floor = H - under - TORN;
    const over = Math.max(0, ...places.slice(5).map((p) => p[1] - floor));
    places = places.map(([x, y], i) => [x, two ? (i > 4 ? y - over : y) : Math.min(y, floor)]);
    el.style.setProperty('--s', `${s}px`);
    el.style.setProperty('--step', `${Math.floor(step)}px`);
    for (const [no, spot] of spots) spot.style.transform = `translate(${places[no - 1][0].toFixed(1)}px, ${places[no - 1][1].toFixed(1)}px)`;
    // 그림: 앞의 두 곳은 옅게, 군주의 자리는 끝에
    const boxes = two ? [[-0.05, -0.02, 1.1], [-0.05, 0.42, 1.1], [-0.42, 0.5, 1]] : [[-0.06, -0.06, 0.58], [0.36, 0.0, 0.5], [0.7, -0.16, 0.46]];
    lands.forEach((land, i) => {
      const [x, y, w] = boxes[i];
      const wide = Math.max(w * W, two ? 0 : (H * 1.02 * 1024) / ((cuts[i][1] - cuts[i][0]) * 1536));
      const k = wide / 1024;
      const tall = (cuts[i][1] - cuts[i][0]) * 1536 * k;
      const top = two ? y * H : i === 2 ? H - tall * 0.98 : (H - tall) * (i ? 0.35 : 0.2);
      land.style.cssText = `left:${(x * W).toFixed(0)}px;top:${(top + (two ? 0 : y * 20)).toFixed(0)}px;width:${wide.toFixed(0)}px;height:${tall.toFixed(0)}px;background:url(${url}) 0 ${(-cuts[i][0] * 1536 * k).toFixed(0)}px / ${wide.toFixed(0)}px ${(1536 * k).toFixed(0)}px no-repeat`;
      land.hidden = two && i === 2;
    });
    const d = Math.min(2, devicePixelRatio || 1);
    canvas.width = Math.round(W * d);
    canvas.height = Math.round(H * d);
    const g = canvas.getContext('2d')!;
    g.setTransform(d, 0, 0, d, 0, 0);
    const low = s * 0.56;
    const down = (p: Point): Point => [p[0], p[1] + low];
    const pts = places.map(down);
    const first: Point = [-s, pts[0][1] - 6];
    // 두 줄이면 오른쪽 끝을 돌아 내려온다
    const line = two ? [first, ...pts.slice(0, 5), [W * 0.985, H * 0.45 + low] as Point, [W * 0.99, H * 0.6 + low] as Point, ...pts.slice(5)] : [first, ...pts];
    const at = two && reach > 5 ? reach + 2 : reach;
    const w = Math.max(8, s * 0.36);
    if (at < line.length - 1) {
      g.globalAlpha = 0.3;
      brush(g, curve(line.slice(at)), '#14100e', w * 0.85, w * 0.8, 2);
      g.globalAlpha = 1;
    }
    const gone = curve(line.slice(0, at + 1));
    brush(g, gone, '#14100e', w, w * 0.94, 1);
    brush(g, gone.map(([x, y]) => [x, y + w * 0.2] as Point), '#14100e', w * 0.6, w, 4);
    if (aimed) aim(aimed);
  }
  function aim(no: number) {
    aimed = no;
    for (const [n, spot] of spots) {
      spot.classList.toggle('on', n === no);
      if (!quiet) spot.setAttribute('aria-pressed', `${n === no}`);
    }
    const [x, y] = places[no - 1] ?? [0, 0];
    here.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    here.querySelector('b')!.textContent = String(no);
    here.classList.toggle('shut', !!spots.get(no)?.classList.contains('far'));
  }
  return { el, size, aim, spot: (no) => spots.get(no) };
}

/** 자리들을 부드럽게 잇는다 */
function curve(p: readonly Point[]): Point[] {
  return p.slice(0, -1).flatMap((b, i) => {
    const [a, c, d] = [p[i - 1] ?? b, p[i + 1], p[i + 2] ?? p[i + 1]];
    return Array.from({ length: 24 }, (_, n) => {
      const t = n / 24;
      const of = (k: 0 | 1) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3);
      return [of(0), of(1)] as Point;
    });
  });
}
