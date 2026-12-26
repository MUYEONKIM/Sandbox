import { assetUrl } from '../../assetUrl';
import { TRIP_ART as Art } from './art';
import { ink } from './ink';
import type { TripRun } from './run';

/** 원정 화면들이 같이 쓰는 조각(2026-12-27 ui.ts에서 나눔): 얼굴, 서 있는 그림, 기술과 물건의 그림, 말 칸. 글자(HTML)로 돌려준다. */
const G = (d: string) => `<svg class="g" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const FLAME = G('M13 0c1 5 7 7 7 14a8 8 0 0 1-16 0c0-4 3-5 3-9 2 1 3 2.500 3.500 4.500C13 7 13.500 4 13 0z');
export const GLYPH: Record<string, string> = {
  hit: G('M21 3l-1 5L9.500 18.500l-4-4L16 4zM4.500 13.500l6 6-1.800 1.800-1.700-1.700L4.500 22 2 19.500l2.500-2.500-1.700-1.700z'),
  all: G('M3 1h4l1.500 13L5 21 1.500 14zM10 3h4l1.500 13L12 23l-3.500-7zM17 1h4l1.500 13L19 21l-3.500-7z'),
  big: G('M12 0l3 7 7-3-3 7 5 3-6 2 2 7-6-4-4 5-1-6-8 1 5-5-5-5 7 0-2-6z'),
  guard: G('M12 1l9 3.500V12c0 5.500-4 9-9 11-5-2-9-5.500-9-11V4.500z'),
  up: G('M12 1l10 11h-6v11H8V12H2z'),
  burn: FLAME,
  brk: G('M13 0L3 13h7L8 24l13-15h-8z'),
  mark: G('M12 1a11 11 0 1 0 0 22 11 11 0 0 0 0-22zm0 4a7 7 0 1 1 0 14 7 7 0 0 1 0-14zm0 4a3 3 0 1 0 0 6 3 3 0 0 0 0-6z'),
  weak: G('M12 23L2 12h6V1h8v11h6z'),
  heal: G('M9 2h6v7h7v6h-7v7H9v-7H2V9h7z'),
  boost: G('M12 1l9 9-3 3-6-6-6 6-3-3zM12 11l9 9-3 3-6-6-6 6-3-3z'),
  cover: G('M12 1l9 3.500V12c0 5.500-4 9-9 11-5-2-9-5.500-9-11V4.500zm0 4.500L7 7.500V12c0 3 2 5 5 6.500z'),
  energy: FLAME,
};

/** 전투의 명령 넷. 사람마다 기술 셋이 앞의 셋에 하나씩 맞는다 */
export const COMMANDS = ['공격', '스킬', '방어', '아이템'];
const SKILLS: Record<string, string[]> = {
  me: ['cut', 'flurry', 'stand'],
  barista: ['pour', 'shot', 'cup'],
  smith: ['hammer', 'forge', 'anvil'],
  doctor: ['point', 'dose', 'aid'],
  stargazer: ['ray', 'meteor', 'chart'],
  explorer: ['pick', 'rope', 'gale'],
  chef: ['pan', 'flame', 'meal'],
};
/** 공격, 스킬, 방어 차례의 기술. 표에 없는 사람은 규칙의 차례대로 */
export const commandsOf = (R: TripRun, who: string) => {
  const all = R.rules.heroes[who].skills;
  const mine = SKILLS[who];
  return mine?.every((id) => all.includes(id)) ? mine : all;
};

/** 서 있는 그림에서 얼굴의 자리: 가운데, 머리 위, 턱(그림 너비와 높이의 비율) */
const HEADS: Record<string, [number, number, number]> = {
  me: [0.47, 0.03, 0.27],
  barista: [0.52, 0.012, 0.285],
  smith: [0.5, 0.045, 0.285],
  doctor: [0.48, 0.02, 0.28],
  stargazer: [0.53, 0.05, 0.295],
  explorer: [0.54, 0.02, 0.285],
  chef: [0.52, 0, 0.28],
};

export type Hp = { hp: number; max: number };

export const src = (name: string) => assetUrl(`${import.meta.env.BASE_URL}sprites/trip/${name}.webp`);

/** 그림을 읽는다(한 번 읽은 것은 다시 읽지 않는다) */
const loaded = new Map<string, Promise<void>>();
export const load = (n: string) => {
  let p = loaded.get(n);
  if (!p) {
    p = new Promise<void>((r) => {
      const i = new Image();
      i.onload = () => void i.decode().catch(() => undefined).then(() => r());
      i.onerror = () => {
        loaded.delete(n);
        r();
      };
      i.src = src(n);
    });
    loaded.set(n, p);
  }
  return p;
};

/** 그림 묶음에서 한 칸을 고르는 CSS */
export const cell = (i: number, cols: number, rows: number) => `background-position:${cols > 1 ? ((i % cols) / (cols - 1)) * 100 : 0}% ${rows > 1 ? (Math.floor(i / cols) / (rows - 1)) * 100 : 0}%`;

export type TripKit = ReturnType<typeof tripKit>;
export function tripKit(R: TripRun) {
  const CREW = R.rules.crew;
  const name = (id: string) => R.rules.heroes[id].name;
  const icon = (id: string) => `<i class="ic" style="${cell(Art.icons[id] ?? 0, Art.iconCols, Art.iconRows)}"></i>`;
  const giftIcon = (id: string) => {
    const g = R.gift(id);
    return g.skill ? `<span class="plus">${icon(g.skill)}${GLYPH.boost}</span>` : icon(id);
  };
  const itemIcon = (id: string) => `<i class="ic item" style="${cell(Art.items[id] ?? 0, 2, 1)}"></i>`;
  /** mood: 0 보통, 1 웃음, 2 힘듦 */
  const face = (id: string, mood = 0) => (id === 'me' ? '<i class="face me" data-tone="me"></i>' : `<i class="face" data-tone="${id}" style="${cell(CREW.indexOf(id) + mood * 6, 6, 3)}"></i>`);
  const stand = (id: string, mood = '') => `<div class="pt" data-id="${id}"><img src="${src(id)}" alt="" draggable="false">${id === 'me' ? '' : `<i class="mood" ${mood ? `data-mood="${mood}" style="background-image:url(${src(`mood-${id}`)})"` : ''}></i>`}</div>`;
  /** 얼굴이 크게 보이는 칸의 그림. 머리 높이는 CSS의 --hh */
  const bust = (id: string) => {
    const [x, top, chin] = HEADS[id] ?? HEADS.doctor;
    const k = 1 / ((chin - top) * 1.5);
    return `<span class="bust" style="--w:calc(var(--hh) * ${k.toFixed(3)});--x:${(x * 100).toFixed(1)}%;--y:${((top / (chin - top)) * -1).toFixed(3)}">${stand(id)}</span>`;
  };
  const setMood = (pt: HTMLElement | null, mood: string) => {
    const m = pt?.querySelector<HTMLElement>('.mood');
    if (!m || (m.dataset.mood ?? '') === mood) return;
    if (mood) {
      m.style.backgroundImage = `url(${src(`mood-${pt!.dataset.id}`)})`;
      m.dataset.mood = mood;
    } else delete m.dataset.mood;
  };
  const low = (h: Hp) => h.hp / h.max < 0.35;
  const bar = (h: Hp) => `<div class="hp"><i style="transform:scaleX(${h.hp / h.max})"></i></div>`;


  /** 기술 한 줄: 그림 글자와 숫자. 넓은 화면에서는 낱말도 보인다 */
  function words(id: string) {
    const k = R.skill(id);
    const out: string[] = [];
    const add = (g: string, n: number | string, w: string) => out.push(`<span class="w w-${g}">${GLYPH[g]}<em>${w}</em>${n === '' ? '' : `<b>${n}</b>`}</span>`);
    if (k.to === 'foes' || k.to === 'allies') out.push('<span class="w">모두</span>');
    if (k.dmg) add('hit', k.hits > 1 ? `${k.dmg}×${k.hits}` : k.dmg, '피해');
    if (k.vs_burn) add('burn', `+${k.vs_burn}`, '불에');
    if (k.brk) add('brk', `+${k.brk}`, '끊기');
    if (k.burn) add('burn', k.burn, '불');
    if (k.mark) add('mark', '', '틈');
    if (k.weak) add('weak', k.weak, '힘 빠짐');
    if (k.heal) add('heal', k.heal, '회복');
    if (k.shield) add('guard', k.shield, '방패');
    if (k.boost) add('boost', `+${k.boost}`, '다음 피해');
    if (k.energy) add('energy', `+${k.energy}`, '기력');
    if (k.cover) add('cover', '', '대신 맞기');
    return out.join('');
  }


  const box = (id: string, text: string, opts: readonly string[]) => `<div class="box">${ink('pool', 0, '', 'floor')}<b class="nm">${ink('stroke', 1)}<span>${name(id)}</span></b><p>${text}</p>${opts.length ? `<div class="opts">${opts.map((t, i) => `<button class="br" data-v="${i}">${ink('stroke', i * 2 + 3)}<span>${t}</span></button>`).join('')}</div>` : ''}</div>`;

  return { name, icon, giftIcon, itemIcon, face, stand, bust, setMood, low, bar, words, box };
}
