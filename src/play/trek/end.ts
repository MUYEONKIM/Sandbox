import type { TrekView } from '../../net/trek';
import { sound } from '../../sound/engine';
import { gearPic, LABEL, pct } from '../trip/bag';
import { ink } from '../trip/ink';
import { hpLine, load, maskAt, sealOf, src } from '../trip/kit';
import { paint, press, stamp } from '../trip/motion';
import { arrows } from '../trip/road';
import { brush, readyBrush, type Point } from '../trip/roadInk';
import type { TripRun } from '../trip/run';
import { raised, shardBar } from './cards';
import type { TrekRise } from './client';
import { meet } from './meet';
import { lined } from './team';
import { tellThings, tipHtml } from './things';
import { act, ATK, figure, HP, named, rising, shard, stat } from './parts';
import { click, pageOf, type Page, type Stage } from './stage';

/** 머리글: 어디서 이기고 졌는지. 야영지에서 스스로 돌아온 판만 '돌아왔습니다'다 */
function titleOf({ rules }: TripRun, run: TrekView, foe: string): string {
  if (run.status === 'quit') return '그만두었습니다';
  const at = run.road.find((n) => n.id === run.at);
  const names = (at?.kind === 'boss' && at.foes ? at.foes : []).map((id) => rules.foes[id]?.name ?? '');
  const lord = names.find((name) => name.endsWith('군주')) ?? (at?.kind === 'boss' ? '군주' : '');
  const other = foe || (at?.kind === 'elite' ? (rules.foes[at.foes?.[0] ?? '']?.name ?? '') : '');
  if (run.status === 'lost' && !lord && other) return `${other}에게 졌습니다`;
  if (run.status === 'lost') return lord ? `${lord}에게 졌습니다` : '전투에서 졌습니다';
  return lord && at!.land === run.lands.at(-1) ? `${lord}를 이겼습니다` : '돌아왔습니다';
}
/** way-marks.webp(3×2)의 칸 */
const MARK = { fight: 0, elite: 1, boss: 2, rest: 3, chest: 4, odd: 5 } as const;
/** 한 땅의 자리 일곱: 여섯 층과 군주 */
const SLOTS = 7;
/** 결과가 열린 뒤 누르기를 받기까지. 단추도 그때 나온다 */
const HOLD_MS = 1500;
/** 길이 오르내리는 높이(띠 높이의 비율) */
const WAVE = [0.63, 0.72, 0.66, 0.52, 0.47, 0.58, 0.5];
const slotOf = (floor: number) => (floor >= 8 ? SLOTS - 1 : floor - 1);

/** 판의 끝(2026-12-31, 이김, 짐, 그만둠이 같다): 두 땅을 이은 길에 이번에 온 곳과 가장 멀리 간 곳이 보이고, 그 아래에서 조각이 사람마다 찬다. [다시 떠나기]는 이 창에서 바로 다음 판을 연다 */
export function endPage(stage: Stage): Page {
  const { trek, shell, kit, signal } = stage;
  const run = trek.r;
  const end = run.end!;
  const { best, lands } = run;
  const wide = SLOTS * lands.length;
  const at = (land: string, floor: number) => Math.max(0, lands.indexOf(land)) * SLOTS + slotOf(floor);
  const trail = run.trail.map((t) => ({ ...t, slot: at(t.land, t.floor) }));
  const last = trail.at(-1)?.slot ?? -1;
  const known = new Map(trail.map((t) => [t.slot, t.kind]));
  const flag = best && best.wins > 0 ? at(best.land, best.floor) : -1;
  const spot = (slot: number) => {
    const kind = known.get(slot) ?? (slot % SLOTS === SLOTS - 1 ? 'boss' : null);
    if (slot === last) return `<span class="tk-stop here" data-slot="${slot}">${ink('splat', 2, '--c:var(--blood)', 'far')}${ink('splat', 0)}<b>${run.wins}<small>번 이김</small></b></span>`;
    if (!kind) return `<span class="tk-stop ahead" data-slot="${slot}"><i class="dot"></i></span>`;
    return `<span class="tk-stop ${slot < last && known.has(slot) ? 'past' : 'ahead'} ${kind}" data-slot="${slot}"><i class="wm" style="${maskAt(MARK[kind], 3, 2)}"></i></span>`;
  };
  const mates = lined(trek).slice(1);
  // 진 싸움에 남은 적: 이름을 적은 적의 체력, 나머지는 더해서
  const foes = run.status === 'lost' && trek.left?.run === run.id ? trek.left.foes : [];
  const foe = foes[0]?.hp > 0 ? foes[0] : foes.find((f) => f.hp > 0);
  const rest = foes.reduce((n, f) => n + (f === foe ? 0 : Math.max(0, f.hp)), 0);
  const left = foe ? `<span class="tk-left"><small>남은 체력</small>${hpLine(foe.hp / foe.max)}<b>${foe.hp}</b>${rest ? `<small>다른 적</small><b>${rest}</b>` : ''}</span>` : '';
  // 아직 못 만난 사람의 막대는 이번에 밟은 땅의 것만
  const bars = run.bars.filter((b) => run.trail.some((t) => t.land === b.land));
  const goalsOf = (who: string) => end.goals.filter((g) => g.who === who);
  const column = (who: string, tier: number, i: number) => {
    const own = trek.owned[who];
    const s = end.shards[who] ?? { was: own?.shards ?? 0, got: 0, whole: 0 };
    const goals = goalsOf(who);
    const more = goals.reduce((n, g) => n + g.shards, 0);
    const now = s.was + s.got + more;
    return `<div class="tk-one" data-id="${who}" style="--i:${i}">${rising('', i)}<span class="tk-pic">${figure(who, tier)}</span><b class="nm">${own ? sealOf(own.grade, 'small') : ''}<span>${kit.short(who)}</span></b><span class="tk-fill" data-was="${s.was}" data-now="${now}">${shardBar(now, own?.cost ?? 0, s.was)}</span><span class="tk-plus ${s.got + more ? '' : 'none'}">${shard}${s.got + more ? `<b>+${s.got + more}</b>` : ''}</span><span class="tk-done">${goals.map((g) => `<em>${ink('tick', 0, '--c:var(--gold)')}${g.text}</em>`).join('')}</span></div>`;
  };
  // 이번에 만난 사람은 그림자 대신 얼굴과 이름으로 선다
  const meetBar = (b: (typeof run.bars)[number], i: number) => `<div class="tk-one unknown" style="--i:${mates.length + i}">${rising('', i + 1)}${run.joined.includes(b.who) ? `<span class="tk-pic">${figure(b.who, 1)}</span>` : '<i class="shade"></i><i class="ask"></i>'}<b class="nm"><span>${run.joined.includes(b.who) ? (trek.owned[b.who]?.name ?? kit.short(b.who)) : trek.landName(b.land)}</span></b><span class="tk-fill" data-was="${b.was}" data-now="${b.n}">${shardBar(b.n, b.need, b.was)}</span><span class="tk-plus ${b.n > b.was ? '' : 'none'}"><b>+${b.n - b.was}</b></span></div>`;
  const el = pageOf(
    'tk-end',
    `<div class="tk-strip"><div class="tk-paper">${lands.map((l) => `<i class="land" data-land="${l}" style="background-image:url(${src(`ink-map-${l}`)})"></i>`).join('')}</div><canvas aria-hidden="true"></canvas>${lands.map((l, i) => `<h2 data-i="${i}">${named(trek.landName(l), i * 2 + 1)}${!i && end.fresh && run.wins ? `<span class="tk-fresh">${named('새 기록', 3, '--c:var(--clot)')}</span>` : ''}</h2>`).join('')}${Array.from({ length: wide }, (_, i) => spot(i)).join('')}${flag >= 0 ? `<span class="tk-flag" data-slot="${flag}"><img src="${src('map/flag')}" alt="가장 멀리 간 곳"><b>${best!.wins}</b></span>` : ''}</div>
    <h1 class="tk-title">${named(titleOf(stage.R, run, foe ? (stage.R.rules.foes[foe.kind]?.name ?? '') : ''), 1, run.status === 'won' ? '--c:var(--blood)' : '')}${left}</h1>
    <div class="tk-sum"><div class="tk-ones n${mates.length + bars.length}">${mates.map((m, i) => column(m.id, m.tier, i)).join('')}${bars.map(meetBar).join('')}</div>
    <div class="tk-acts">${end.gear.length ? `<span class="tk-gears"><small>얻은 장비</small>${end.gear.slice(0, 6).map((g, i) => `<button type="button" class="tk-thing" data-i="${i}" aria-label="${g.name}">${gearPic(g, 96)}</button>`).join('')}${tipHtml}</span>` : ''}${act('again red', '다시 떠나기', 5)}${act('town', '마을로', 2)}</div></div>`,
  );
  tellThings(el, shell.root, (b) => {
    const g = end.gear[+b.dataset.i!];
    return { name: g.name, text: LABEL[g.slot] ? `${LABEL[g.slot]} ${pct(g)}` : g.description.join(' ') };
  }, signal);
  el.classList.toggle('beaten', !!left);
  el.classList.toggle('early', last < 2);
  const strip = el.querySelector<HTMLElement>('.tk-strip')!;
  const canvas = el.querySelector('canvas')!;
  const again = el.querySelector<HTMLButtonElement>('.again')!;

  /** 자리를 잡고 길을 한 번 긋는다. 좁으면 땅마다 한 줄이다 */
  function size() {
    const [W, H] = [strip.clientWidth, strip.clientHeight];
    const rows = W < 640 && H > 210 ? lands.length : 1;
    strip.classList.toggle('rows', rows > 1);
    const per = rows > 1 ? SLOTS : wide;
    const step = W / (per + 0.5);
    const tall = H / rows;
    const place = (slot: number): Point => [step * ((rows > 1 ? slot % SLOTS : slot) + 0.72), tall * ((rows > 1 ? Math.floor(slot / SLOTS) : 0) + WAVE[slot % SLOTS])];
    const size = Math.min(step * 0.82, tall * 0.24, 74);
    strip.style.setProperty('--s', `${size.toFixed(1)}px`);
    for (const s of strip.querySelectorAll<HTMLElement>('[data-slot]')) {
      const [x, y] = place(+s.dataset.slot!);
      s.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    }
    const k = Math.min(2, devicePixelRatio || 1);
    canvas.width = Math.round(W * k);
    canvas.height = Math.round(H * k);
    const g = canvas.getContext('2d')!;
    g.setTransform(k, 0, 0, k, 0, 0);
    for (let r = 0; r < rows; r++) {
      const mine = Array.from({ length: per }, (_, i) => r * per + i);
      const all = [[-step, place(mine[0])[1] - 6] as Point, ...mine.map(place), [W + step, place(mine.at(-1)!)[1] + 8] as Point];
      const line = curve(all).map(([x, y]) => [x, y + size * 0.42] as Point);
      const w = Math.max(9, size * 0.34);
      const reach = last < mine[0] ? 0 : last >= mine.at(-1)! ? (last > mine.at(-1)! ? 1 : (per + 0.5) / (per + 1)) : (last - mine[0] + 1) / (per + 1);
      g.globalAlpha = 0.24;
      brush(g, line, '#14100e', w * 0.8, w * 0.8, 2 + r);
      g.globalAlpha = 1;
      if (reach > 0) brush(g, line, '#14100e', w, w, 1 + r, 0, reach);
    }
  }

  let busy = false;
  click(el, '.again', async (b) => {
    if (busy) return;
    busy = true;
    sound.play('run_take');
    press(b);
    b.classList.add('on');
    if (await stage.ask(() => trek.start())) return stage.next();
    b.classList.remove('on');
    busy = false;
  });
  click(el, '.town', (b) => {
    if (busy) return;
    busy = true;
    sound.play('ui_click');
    press(b);
    void trek.done().catch(() => undefined);
    stage.close();
  });
  arrows(shell.root, () => (el.isConnected ? [again, ...el.querySelectorAll<HTMLButtonElement>('.tk-rank, .town')] : []));

  /** 등급이 오른 자리에 오른 공격과 체력, 새로 배운 것의 이름 */
  function grew(one: HTMLElement, who: string, { level, opened }: TrekRise) {
    const { atk, life } = raised(trek, who, level);
    const name = one.querySelector('.nm')!;
    name.querySelector('.tk-grew')?.remove();
    name.insertAdjacentHTML('beforeend', `<span class="tk-grew">${ink('claw', 1)}${ink('claw', 1, '', 'turn')}<span class="tk-row">${atk ? `<span>${stat(atk.strike ? ATK : kit.icon(atk.skill), `${atk.now}${atk.hits}`, `${atk.next}${atk.hits}`)}</span>` : ''}${stat(HP, ...life)}</span>${opened.map((n) => `<em><small>새로 배움</small>${n}</em>`).join('')}</span>`);
    name.querySelectorAll('.tk-grew > :not(.k)').forEach((x, i) => stamp(x, 240, 120 + i * 140));
  }
  /** 조각이 모이면 그 자리에서 등급을 올린다 */
  function offers() {
    for (const one of el.querySelectorAll<HTMLElement>('.tk-one[data-id]')) {
      const who = one.dataset.id!;
      const own = trek.owned[who];
      one.querySelector('.tk-rank')?.remove();
      if (!own?.cost || own.shards < own.cost) continue;
      one.querySelector('.nm')!.insertAdjacentHTML('beforeend', `<button type="button" class="tk-rank">${ink('stroke', 3)}<span>등급 올리기</span></button>`);
      const b = one.querySelector<HTMLButtonElement>('.tk-rank')!;
      stamp(b, 200);
      b.onclick = async () => {
        if (busy) return;
        busy = true;
        sound.play('ui_click');
        press(b);
        let rose: TrekRise | null = null;
        if (await stage.ask(async () => void (rose = await trek.promote(who)))) {
          const { grade, shards, cost } = trek.owned[who];
          one.querySelector('.nm > .seal')!.outerHTML = sealOf(grade, 'small');
          one.querySelector('.tk-fill')!.innerHTML = shardBar(shards, cost);
          sound.play('trip_star_3');
          stamp(one.querySelector('.nm > .seal')!, 260);
          offers();
          grew(one, who, rose!);
        }
        busy = false;
      };
    }
  }

  return {
    el,
    ready: Promise.all([readyBrush(), ...['map-paper', 'map-edge', 'map/flag', 'gear-96', ...lands.map((l) => `ink-map-${l}`), ...run.joined, ...mates.map((m) => (m.tier >= 3 ? `${m.id}-great` : m.id))].map(load)]),
    size,
    async shown() {
      sound.play(run.status === 'won' ? 'trip_win' : 'paper');
      stage.hold(HOLD_MS);
      // 만나는 장면을 넘긴 누름도 결과의 단추에 닿지 않는다
      if (await meet(stage, el)) stage.hold(HOLD_MS);
      if (signal.aborted) return;
      el.classList.add('told');
      const here = strip.querySelector('.here > b');
      if (here) stamp(here, 240, 200);
      ['.tk-title', '.tk-fresh'].forEach((q, i) => el.querySelector(q) && paint(el.querySelector(q)!, 240, 80 + i * 160));
      el.querySelectorAll('.tk-acts > button').forEach((b, i) => paint(b, 240, HOLD_MS - 200 + i * 60));
      el.querySelectorAll('.tk-plus').forEach((x, i) => stamp(x, 200, 420 + i * 110));
      window.setTimeout(() => !signal.aborted && offers(), HOLD_MS);
    },
  };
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
