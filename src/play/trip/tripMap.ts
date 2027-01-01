import { assetUrl } from '../../assetUrl';
import { BETWEEN_MAPS, BETWEEN_ROADS, type BetweenMap } from '../../game/run/betweenMaps';
import { sound } from '../../sound/engine';
import { ink } from './ink';
import { load, src } from './kit';
import { stamp } from './motion';
import css from './tripMap.css?inline';

/**
 * 떠날 곳을 고르는 원정 지도(2026-12-28): 가죽 종이 위에 지역의 그림(sprites/trip/map/land-*.webp)을 서버가 준 차례대로 아래에서 위로 놓고 붉은 붓길로 잇는다.
 * 그림의 자리와 길은 화면 크기와 지역 수로 정한다. 늘 도는 움직임은 CSS의 transform과 opacity뿐이고 화면에 보이는 지역에서만 돈다.
 */
export interface MapLand {
  id: string;
  name: string;
  open: boolean;
  beaten: boolean;
}
export interface TripMapOptions {
  lands: readonly MapLand[];
  /** 지역의 큰 풍경(그림 이름). 동료 고르기의 배경과 같다 */
  view(id: string): string;
  /** 풍경이 펼쳐진 뒤에 부른다. 부르고 나면 지도는 스스로 치워진다 */
  pick(id: string): void;
  visit?(map: BetweenMap): void;
  /** 돌아왔을 때 가운데에 올 지역. 없으면 지금 갈 곳 */
  at?: string;
}
export interface TripMap {
  /** 지도 위에 물건 하나를 놓는다(초대장). 풍경이 펼쳐지면 그 아래에 깔린다 */
  lay(el: HTMLElement): void;
  destroy(): void;
}

/** 군주의 그림자(foe-*.webp) */
const LORDS: Readonly<Record<string, string>> = { plain: 'minotaur', forest: 'treant', marsh: 'hydra', cliff: 'griffin', prism: 'qilin', cloud: 'leviathan', star: 'centaur', bone: 'sphinx', cave: 'mammoth', abyss: 'kraken', dragon: 'blackdragon', volcano: 'phoenix', hell: 'yama', castle: 'vampire' };

/** 지역마다 작은 움직임 하나. x, y는 그림 안의 자리(%), r은 크기(그림 너비의 %) */
interface Life {
  kind: 'glow' | 'rise' | 'fall' | 'drift' | 'streak' | 'flash';
  x: number;
  y: number;
  r: number;
  c: string;
  n?: number;
}
const LIFE: Readonly<Record<string, Life>> = {
  plain: { kind: 'drift', x: 50, y: 62, r: 0.7, c: '#ffd98a', n: 5 },
  forest: { kind: 'rise', x: 62, y: 66, r: 0.8, c: '#8ff0dc', n: 5 },
  marsh: { kind: 'glow', x: 60, y: 55, r: 12, c: '#ffc561' },
  cliff: { kind: 'drift', x: 30, y: 50, r: 0.6, c: '#d9c4ee', n: 4 },
  prism: { kind: 'rise', x: 58, y: 66, r: 0.8, c: '#c9b2ff', n: 6 },
  cloud: { kind: 'fall', x: 60, y: 34, r: 0.9, c: '#fff4f2', n: 5 },
  star: { kind: 'streak', x: 26, y: 20, r: 14, c: '#e8f1ff' },
  bone: { kind: 'drift', x: 50, y: 64, r: 0.6, c: '#f3e8cd', n: 5 },
  cave: { kind: 'glow', x: 58, y: 62, r: 13, c: '#ffab4e' },
  abyss: { kind: 'rise', x: 56, y: 60, r: 0.9, c: '#b4f5e4', n: 5 },
  dragon: { kind: 'glow', x: 66, y: 58, r: 12, c: '#ffcf5e' },
  volcano: { kind: 'rise', x: 68, y: 40, r: 0.7, c: '#ff8b3d', n: 6 },
  hell: { kind: 'glow', x: 66, y: 50, r: 16, c: '#ff4433' },
  castle: { kind: 'flash', x: 66, y: 26, r: 46, c: '#c4b6ff' },
};

const SEEN_KEY = 'its-trip-map-seen';
const calm = matchMedia('(prefers-reduced-motion: reduce)');
/** 길과 깃발이 놓이는 자리(그림 안의 비율). 상징물은 오른쪽에 있고, 뒤집은 그림에서는 왼쪽이다 */
const NODE = { x: 0.35, y: 0.69 };

interface Spot {
  /** 그림의 왼쪽 위와 크기 */
  x: number;
  y: number;
  w: number;
  h: number;
  flip: boolean;
  /** 길이 지나는 점 */
  px: number;
  py: number;
}
interface Plan {
  spots: Spot[];
  /** 길이 시작하는 점(지도의 아래 끝) */
  from: [number, number];
  height: number;
  wide: number;
}

/** 좁은 화면은 한 줄로, 넓은 화면은 두세 줄로 굽이치며 올라간다 */
function planOf(w: number, h: number, n: number): Plan {
  const cols = w / h < 1.2 ? 1 : w / h > 1.6 && w >= 1500 ? 3 : 2;
  const lw = cols === 1 ? (w < 560 ? w * 1.3 : w * 0.92) : (w / cols) * 1.36;
  const lh = (lw * 2) / 3;
  const step = lh * (cols === 1 ? 0.56 : 0.7);
  const climb = cols === 1 ? 0 : step * (cols === 2 ? 0.26 : 0.16);
  const rows = Math.ceil(n / cols);
  const foot = Math.max(lh * 0.42, h * 0.2);
  const height = Math.max(h, foot + rows * step + climb * (cols - 1) + lh * 0.3 + h * 0.26);
  const spots = Array.from({ length: n }, (_, i) => {
    const row = Math.floor(i / cols);
    const k = i % cols;
    const col = row % 2 ? cols - 1 - k : k;
    const flip = i % 2 === 1;
    const cx = cols === 1 ? w / 2 + (flip ? -1 : 1) * lw * 0.04 : ((col + 0.5) * w) / cols;
    const py = height - foot - row * step - k * climb;
    const x = cx - lw / 2;
    return { x, y: py - lh * NODE.y, w: lw, h: lh, flip, px: x + lw * (flip ? 1 - NODE.x : NODE.x), py };
  });
  return { spots, from: [spots[0].px + (cols === 1 ? w * 0.16 : w * 0.1), height + 20], height, wide: Math.max(9, Math.min(17, lw * 0.021)) };
}

type Pt = readonly [number, number];
/** 길의 점들을 지나는 매끈한 곡선의 한 구간(at번째에서 다음 점까지). 앞뒤 점을 보고 휘어 이음매가 꺾이지 않는다 */
function curve(all: readonly Pt[], at: number): Pt[] {
  const p = (i: number) => all[Math.max(0, Math.min(all.length - 1, i))];
  const [x0, y0] = p(at);
  const [x1, y1] = p(at + 1);
  const lean = (i: number): Pt => [(p(i + 1)[0] - p(i - 1)[0]) * 0.62, (p(i + 1)[1] - p(i - 1)[1]) * 0.62];
  const [ax, ay] = lean(at);
  const [bx, by] = lean(at + 1);
  const n = Math.max(18, Math.round(Math.hypot(x1 - x0, y1 - y0) / 7));
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    const [t2, t3] = [t * t, t * t * t];
    const [h0, h1, h2, h3] = [2 * t3 - 3 * t2 + 1, t3 - 2 * t2 + t, 3 * t2 - 2 * t3, t3 - t2];
    return [h0 * x0 + h1 * ax + h2 * x1 + h3 * bx, h0 * y0 + h1 * ay + h2 * y1 + h3 * by] as const;
  });
}
const noise = (seed: number) => () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
};

/** 마른 붓으로 그은 한 구간. 털 여러 가닥이 따로 끊겼다 이어진다. until은 어디까지 그었는지(0~1) */
function brush(canvas: HTMLCanvasElement, pts: readonly Pt[], wide: number, seed: number, until = 1) {
  const g = canvas.getContext('2d')!;
  const [ox, oy] = [Number(canvas.dataset.x), Number(canvas.dataset.y)];
  const dpr = canvas.width / parseFloat(canvas.style.width);
  g.setTransform(dpr, 0, 0, dpr, -ox * dpr, -oy * dpr);
  g.clearRect(ox, oy, canvas.width, canvas.height);
  g.lineCap = g.lineJoin = 'round';
  const rnd = noise(seed * 7919 + 17);
  const end = Math.max(1, Math.round((pts.length - 1) * until));
  const at = (i: number, off: number): Pt => {
    const [ax, ay] = pts[Math.max(0, i - 1)];
    const [bx, by] = pts[Math.min(pts.length - 1, i + 1)];
    const len = Math.hypot(bx - ax, by - ay) || 1;
    return [pts[i][0] - ((by - ay) / len) * off, pts[i][1] + ((bx - ax) / len) * off];
  };
  const line = (off: number, width: number, color: string, gap: number) => {
    g.strokeStyle = color;
    g.lineWidth = width;
    g.beginPath();
    let down = false;
    let left = 0;
    for (let i = 0; i <= end; i++) {
      if (left-- <= 0) {
        down = rnd() > gap;
        left = 2 + Math.floor(rnd() * (down ? 12 : 4));
        const p = at(i, off);
        g.moveTo(p[0], p[1]);
      }
      const p = at(i, off + (rnd() - 0.5) * wide * 0.06);
      if (down) g.lineTo(p[0], p[1]);
      else g.moveTo(p[0], p[1]);
    }
    g.stroke();
  };
  line(0, wide * 1.05, 'rgb(20 10 9 / .5)', 0);
  line(0, wide * 0.72, '#8d2019', 0.02);
  for (let i = 0; i < 13; i++) {
    const off = ((i / 12) * 2 - 1) * wide * 0.5;
    line(off, wide * (0.07 + rnd() * 0.1), ['#b8392b', '#a42a20', '#cf5340', '#7a1a15'][i % 4], Math.abs(off) > wide * 0.34 ? 0.45 : 0.22);
  }
}

const lifeOf = (id: string) => {
  const l = LIFE[id];
  if (!l) return '';
  const { kind, x, y, r, c, n = 1 } = l;
  return Array.from({ length: n }, (_, i) => {
    const spread = n > 1 ? ((i * 47) % 40) - 20 : 0;
    return `<i class="tm-life ${kind}" style="left:${x + spread}%;top:${y + (n > 1 ? ((i * 29) % 16) - 8 : 0)}%;width:${r}%;--c:${c};animation-delay:${(-i * 1.7).toFixed(1)}s"></i>`;
  }).join('');
};

/** 이미 안개가 걷힌 지역들. 처음 여는 사람은 null */
function seenLands(): Set<string> | null {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(SEEN_KEY) ?? 'null');
    return Array.isArray(v) ? new Set(v.filter((id): id is string => typeof id === 'string')) : null;
  } catch {
    return null;
  }
}
function saveSeen(ids: Iterable<string>) {
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify([...ids]));
  } catch {
    // 저장소를 못 쓰면 다음에 한 번 더 걷힌다
  }
}

export function tripMap(root: ShadowRoot, { lands, view, pick, at, visit }: TripMapOptions): TripMap {
  const style = document.createElement('style');
  style.textContent = css;
  const app = document.createElement('div');
  app.className = 'tm';
  app.innerHTML = '<div class="tm-scroll" tabindex="-1"><div class="tm-world"></div></div><div class="tm-dim"></div>';
  root.append(style, app);
  const scroll = app.querySelector<HTMLElement>('.tm-scroll')!;
  const world = app.querySelector<HTMLElement>('.tm-world')!;
  app.style.setProperty('--paper', `url(${new URL(src('map/paper'), location.href).href})`);
  app.style.setProperty('--mist', `url(${new URL(src('map/mist'), location.href).href})`);

  /** 지금 갈 곳: 열린 곳 가운데 아직 이기지 않은 마지막 곳. 모두 이겼으면 마지막 곳 */
  const opened = lands.filter((l) => l.open);
  const now = opened.filter((l) => !l.beaten).at(-1) ?? opened.at(-1);
  const seen = seenLands();
  /** 이번에 안개가 걷힐 지역 */
  const fresh = now && !seen?.has(now.id) ? now.id : null;
  saveSeen(opened.map(({ id }) => id));
  const nowAt = now ? lands.indexOf(now) : -1;

  let plan: Plan;
  let roads: { canvas: HTMLCanvasElement; pts: Pt[] }[] = [];
  let watcher: IntersectionObserver | null = null;
  let dead = false;
  let leaving = false;
  let size = '';

  const mist = (n: number, x: number, y: number, w: number, cls = '') => `<i class="tm-mist ${cls}" style="--n:${n % 2};left:${x}px;top:${y}px;width:${w}px;height:${w * 0.32}px;animation-delay:${-n * 7}s"></i>`;

  function draw() {
    const w = scroll.clientWidth;
    const h = scroll.clientHeight;
    plan = planOf(w, h, lands.length);
    const { spots, height, wide } = plan;
    world.style.height = `${height}px`;
    app.style.setProperty('--name', `${Math.round(Math.max(25, Math.min(40, spots[0].w * 0.052)))}px`);
    const pictures = lands.map((l, i) => {
      const s = spots[i];
      const far = !l.open;
      return `<div class="tm-land${far ? ' far' : ''}${l === now ? ' now' : ''}" data-i="${i}" style="left:${s.x}px;top:${s.y}px;width:${s.w}px;height:${s.h}px;z-index:${lands.length - i}"><div class="tm-pic${s.flip ? ' flip' : ''}">${l.id === fresh ? `<img class="was" src="${src(`map/far-${l.id}`)}" alt="">` : ''}<img src="${src(`map/${far ? 'far' : 'land'}-${l.id}`)}" alt="" draggable="false">${far ? '' : lifeOf(l.id)}</div></div>`;
    });
    const fogs = lands.flatMap((l, i) => {
      const s = spots[i];
      if (!l.open) return [mist(i, s.x - s.w * 0.1, s.y + s.h * 0.2, s.w * 1.2, 'thick'), mist(i + 1, s.x + s.w * 0.05, s.y + s.h * 0.48, s.w, 'thick')];
      return [mist(i, s.x + (s.flip ? 0.3 : -0.12) * s.w, s.y + s.h * 0.66, s.w * 0.8, l.id === fresh ? 'part' : ''), ...(l.id === fresh ? [mist(i + 1, s.x - s.w * 0.05, s.y + s.h * 0.24, s.w * 1.1, 'thick part')] : [])];
    });
    const top = Math.min(...spots.map((s) => s.y));
    for (let k = 0; k < 3; k++) fogs.push(mist(k, w * (k % 2 ? 0.1 : -0.25), top - w * 0.05 - k * w * 0.13, w * 1.15, 'thick'));
    const marks = lands
      .map((l, i) => {
        if (!l.open) return '';
        const s = spots[i];
        const side = s.flip ? 1 : -1;
        return `<button type="button" class="tm-go${l === now ? ' now' : ''}" data-i="${i}" aria-label="${l.name}" style="left:${s.px}px;top:${s.py}px;--w:${s.w}px;--side:${side}">${l === now ? `<i class="tm-fire"></i><img class="tm-camp" src="${src('map/camp')}" alt="" draggable="false">` : l.beaten ? `<img class="tm-flag" src="${src('map/flag')}" alt="" draggable="false">` : ''}<b class="nm">${ink('stroke', 5, '--c:var(--blood)')}<span>${l.name}</span></b></button>`;
      })
      .join('');
    world.innerHTML = `${pictures.join('')}<div class="tm-roads"></div>${fogs.join('')}${marks}`;

    // 못 읽은 그림은 빈 테두리 대신 안개만 남긴다
    for (const img of world.querySelectorAll('img')) img.onerror = () => img.remove();

    // 길: 지금 갈 곳까지는 또렷하게, 그 너머는 안개 속으로 희미하게
    const box = world.querySelector('.tm-roads')!;
    const dpr = Math.min(2, devicePixelRatio || 1);
    const stops: Pt[] = [plan.from, ...spots.map((s) => [s.px, s.py] as const)];
    roads = spots.map((_, i) => {
      const pts = curve(stops, i);
      const xs = pts.map((p) => p[0]);
      const ys = pts.map((p) => p[1]);
      const x = Math.min(...xs) - wide * 2;
      const y = Math.min(...ys) - wide * 2;
      const canvas = document.createElement('canvas');
      const cw = Math.max(...xs) - x + wide * 2;
      const ch = Math.max(...ys) - y + wide * 2;
      canvas.width = Math.ceil(cw * dpr);
      canvas.height = Math.ceil(ch * dpr);
      canvas.style.cssText = `left:${x}px;top:${y}px;width:${cw}px;height:${ch}px`;
      canvas.dataset.x = String(x);
      canvas.dataset.y = String(y);
      if (i > nowAt) canvas.className = 'dim';
      box.append(canvas);
      if (lands[i].id !== fresh || calm.matches) brush(canvas, pts, wide, i + 1);
      return { canvas, pts };
    });

    // 두 지역을 실제로 잇는 붓길 위에만 등을 건다. 들어설 때는 서버가 다시 확인한다.
    if (visit) lands.forEach((land, i) => {
      if (!land.open || !land.beaten) return;
      const road = BETWEEN_ROADS[land.id];
      const next = lands[i + 1];
      if (!road || !next?.open || next.id !== road.to) return;
      const pts = roads[i + 1].pts;
      const [x, y] = pts[Math.floor(pts.length * 0.51)];
      const lamp = document.createElement('button');
      lamp.type = 'button';
      lamp.className = 'tm-lantern';
      lamp.style.left = x + 'px';
      lamp.style.top = y + 'px';
      lamp.setAttribute('aria-label', BETWEEN_MAPS[road.stop].info.name);
      const image = document.createElement('img');
      image.alt = '';
      image.draggable = false;
      image.src = assetUrl('sprites/between/lantern.png');
      lamp.append(image);
      lamp.onclick = () => {
        if (dead || moved || leaving) return;
        leaving = true;
        sound.play('ui_click');
        visit(road.stop);
      };
      world.append(lamp);
    });

    // 화면에 보이는 것만 움직인다
    watcher?.disconnect();
    watcher = new IntersectionObserver((all) => all.forEach((e) => e.target.classList.toggle('live', e.isIntersecting)), { root: scroll, rootMargin: '10%' });
    for (const el of world.querySelectorAll('.tm-land, .tm-mist, .tm-go')) watcher.observe(el);

    for (const b of world.querySelectorAll<HTMLButtonElement>('.tm-go')) b.onclick = () => go(Number(b.dataset.i));
    for (const el of world.querySelectorAll<HTMLElement>('.tm-land:not(.far)')) el.onclick = () => go(Number(el.dataset.i));
  }

  const centre = (i: number, smooth = false) => {
    const s = plan.spots[i];
    scroll.scrollTo({ top: s.y + s.h * 0.52 - scroll.clientHeight / 2, behavior: smooth && !calm.matches ? 'smooth' : 'instant' });
  };

  /** 새로 열린 곳: 안개가 걷히고 길이 그 앞까지 그어진다 */
  async function reveal() {
    if (!fresh || calm.matches) return;
    const i = nowAt;
    const { canvas, pts } = roads[i];
    app.classList.add('hiding');
    await Promise.all([load(`map/land-${fresh}`), load('map/camp'), new Promise((r) => setTimeout(r, 350))]);
    if (dead) return;
    const t0 = performance.now();
    const ms = 850;
    const step = () => {
      if (dead || !canvas.isConnected) return;
      const t = Math.min(1, (performance.now() - t0) / ms);
      brush(canvas, pts, plan.wide, i + 1, 1 - (1 - t) ** 2);
      if (t < 1) requestAnimationFrame(step);
    };
    step();
    setTimeout(() => {
      app.classList.remove('hiding');
      app.classList.add('showing');
    }, 380);
  }

  /** 그 지역으로 다가가 풍경을 펼치고 동료 고르기로 넘긴다 */
  async function go(i: number) {
    const l = lands[i];
    if (leaving || moved || !l?.open) return;
    leaving = true;
    sound.play('ui_click');
    const back = view(l.id);
    const lord = LORDS[l.id];
    const ready = Promise.race([Promise.all([load(back), lord ? shadow(`foe-${lord}`) : null]), new Promise<null>((r) => setTimeout(() => r(null), 900))]);
    const s = plan.spots[i];
    const [cx, cy] = [s.x + s.w * (s.flip ? 0.36 : 0.64), s.y + s.h * 0.45];
    if (!calm.matches) {
      world.style.transformOrigin = `${cx}px ${cy}px`;
      const dx = scroll.clientWidth / 2 - cx;
      const dy = scroll.scrollTop + scroll.clientHeight / 2 - cy;
      world.animate([{ transform: 'none' }, { transform: `translate(${dx}px, ${dy}px) scale(2.1)` }], { duration: 380, easing: 'cubic-bezier(.5,0,.6,1)', fill: 'forwards' });
    }
    const got = await ready;
    if (dead) return;
    const scene = document.createElement('div');
    scene.className = 'tm-scene';
    scene.innerHTML = `<img class="tm-back" src="${src(back)}" alt="">${got?.[1] ? `<i class="tm-lord" style="${got[1]}"></i>` : ''}<i class="tm-veil"></i><b class="nm">${ink('stroke', i, '--c:var(--blood)')}<span>${l.name}</span></b>`;
    app.append(scene);
    stamp(scene.querySelector('.nm')!, 240, calm.matches ? 0 : 190);
    setTimeout(() => {
      if (dead) return;
      scene.classList.add('off');
      pick(l.id);
      setTimeout(destroy, 460);
    }, 1050);
  }

  // ── 끌기와 자판 ──
  let hold: { y: number; top: number } | null = null;
  let moved = false;
  scroll.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || e.button) return;
    hold = { y: e.clientY, top: scroll.scrollTop };
    moved = false;
  });
  const onMove = (e: PointerEvent) => {
    if (!hold) return;
    if (!moved && Math.abs(e.clientY - hold.y) < 6) return;
    moved = true;
    scroll.scrollTop = hold.top + hold.y - e.clientY;
  };
  const onUp = () => {
    hold = null;
    // 끌다 놓은 것은 누른 것이 아니다. click이 지나간 뒤에 푼다
    if (moved) setTimeout(() => (moved = false));
  };
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);

  let aim = nowAt;
  const onKey = (ev: Event) => {
    const e = (ev as CustomEvent<KeyboardEvent>).detail;
    if (leaving) return;
    if (e.key === 'Enter' || e.key === ' ') {
      if (root.activeElement || e.repeat) return;
      e.preventDefault();
      return void go(aim);
    }
    const to = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key];
    if (!to) return;
    e.preventDefault();
    const from = plan.spots[aim];
    // 누른 쪽에 있는 열린 지역 가운데 가장 가까운 곳. 그쪽에 없으면 길의 앞뒤로 간다
    let best = -1;
    let least = Infinity;
    lands.forEach((l, i) => {
      if (!l.open || i === aim) return;
      const [dx, dy] = [plan.spots[i].px - from.px, plan.spots[i].py - from.py];
      const along = dx * to[0] + dy * to[1];
      const off = Math.abs(dx * to[1]) + Math.abs(dy * to[0]);
      if (along > 20 && along + off * 1.4 < least) {
        least = along + off * 1.4;
        best = i;
      }
    });
    if (best < 0) return;
    aim = best;
    world.querySelector<HTMLElement>(`.tm-go[data-i="${best}"]`)?.focus({ preventScroll: true });
    centre(best, true);
  };
  root.addEventListener('trip-key', onKey);

  const onSize = new ResizeObserver(() => {
    const next = `${scroll.clientWidth}x${scroll.clientHeight}`;
    if (next === size || leaving || !scroll.clientWidth || !scroll.clientHeight) return;
    const first = !size;
    size = next;
    draw();
    const want = first && at ? lands.findIndex((l) => l.id === at) : aim;
    if (want >= 0) {
      aim = want;
      centre(want);
    }
    if (first) void reveal();
  });
  onSize.observe(scroll);

  function destroy() {
    if (dead) return;
    dead = true;
    onSize.disconnect();
    watcher?.disconnect();
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    root.removeEventListener('trip-key', onKey);
    app.remove();
    style.remove();
  }
  return { lay: (el) => app.append(el), destroy };
}

/** 그림을 그림자로 쓰는 CSS. 그림이 없으면 null */
function shadow(name: string): Promise<string | null> {
  return new Promise((r) => {
    const i = new Image();
    i.onload = () => r(`-webkit-mask-image:url(${i.src});mask-image:url(${i.src});aspect-ratio:${i.naturalWidth}/${i.naturalHeight}`);
    i.onerror = () => r(null);
    i.src = src(name);
  });
}
