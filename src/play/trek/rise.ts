import { sound } from '../../sound/engine';
import { ink } from '../trip/ink';
import { GLYPH, load, loadSoon, src } from '../trip/kit';
import { paint, shake, stamp } from '../trip/motion';
import { warmVfx, type Vfx } from '../trip/vfx';
import { skillMark, type Change, type Growing } from './cards';
import { artOf, ATK, figure, HP, rising, TO } from './parts';
import { calm, wait, type Stage } from './stage';

/**
 * 별이 오르는 장면(2026-12-31). 카드에 있던 그 사람이 앞으로 나오고, 별이 찍히는 순간 달라진다.
 * 별 둘: 쓰던 기술에 획이 그어지고 새 기술이 그 자리에 크게 찍힌다. 별 셋: 몸이 빛에 잠겼다가 필살기 그림으로 바뀌고 공격과 체력이 올라간다.
 * 눌러도 넘어가지 않고 스스로 끝난다. 움직이는 것은 transform과 opacity뿐이고, 불티는 전투의 효과 층(vfx.ts)을 빌려 쓴다(조각이 없으면 돌지 않는다).
 */
export const RISE_MS = { 2: 1750, 3: 2150 } as const;
/** 별이 찍히는 때 */
const HIT_MS = { 2: 380, 3: 560 } as const;
const OUT_MS = 170;
/** 불티의 색: 밝은 곳과 그늘 */
const FLAME = { hot: 0xfff6bc, cool: 0xff8412 };
const MOLTEN = { hot: 0xfff3b4, cool: 0xf0480e };

export function warmRise(who: string, tier: 2 | 3) {
  void warmVfx();
  void load(artOf({ id: who, tier }));
  if (tier === 3) void load(who);
}

/** 숫자가 앞의 값에서 뒤의 값으로 오른다. 열두 번만 고쳐 쓴다 */
function climb(el: HTMLElement, from: number, to: number, ms: number, delay: number, signal: AbortSignal) {
  const STEPS = 12;
  for (let i = 0; i <= STEPS; i++) window.setTimeout(() => !signal.aborted && (el.textContent = String(Math.round(from + (to - from) * (1 - (1 - i / STEPS) ** 2)))), delay + (ms * i) / STEPS);
}

const grew = (list: readonly Change[]) => list.slice(0, 3).map(({ mark, was, now, unit = '' }) => `<span class="tk-n w-${mark}">${GLYPH[mark]}${was ? `<b>${was}${unit}</b>${TO}` : ''}<b class="up">${now}${unit}</b></span>`).join('');

export async function riseScene(stage: Stage, page: HTMLElement, card: HTMLElement, g: Growing): Promise<void> {
  const { kit, signal } = stage;
  const three = g.tier === 3;
  const drawn = three ? await loadSoon(artOf({ id: g.who, tier: 3 }), 900) : true;
  if (signal.aborted) return;
  const el = document.createElement('div');
  el.className = `tk-up ${three ? 'three' : 'two'}`;
  el.dataset.tone = g.who;
  const mask = (name: string) => `-webkit-mask-image:url(${src(name)});mask-image:url(${src(name)})`;
  const lit = (tier: number) => figure(g.who, tier, 'lit').replace(/<img[^>]*>/, `<i style="${mask(artOf({ id: g.who, tier: tier as 1 | 3 }))}"></i>`);
  el.innerHTML = `<i class="tk-night"></i><div class="tk-hero">${rising('fire wide', 1)}${rising('fire left', 0)}${rising('fire right', 1)}${rising('', 0)}
      <span class="tk-pic was">${figure(g.who, 1)}${three ? lit(1) : ''}</span>${three ? `<span class="tk-pic now">${figure(g.who, drawn ? 3 : 1)}${drawn ? lit(3) : ''}</span>` : ''}</div>
    <div class="tk-tell">${ink('claw', 1, '--c:var(--clot)')}${ink('claw', 1, '--c:var(--clot)', 'turn')}<span class="tk-stars big">${[0, 1, 2].map((i) => `<i class="${i < g.tier ? 'on' : ''} ${i === g.tier - 1 ? 'new' : ''}"></i>`).join('')}</span><b class="nm">${kit.name(g.who)}</b>
      ${three
        ? `<span class="tk-row grown"><span class="tk-n">${ATK}<b class="up">${g.atk[0]}</b></span><span class="tk-n">${HP}<b class="up">${g.life[0]}</b></span></span><span class="tk-newskill small"><span class="mk">${skillMark(stage, g, 3)}</span><b>${g.to}</b>${grew(g.changes.slice(0, 1))}</span>`
        : `<span class="tk-oldskill"><span class="mk">${kit.icon(g.skill)}</span><b>${g.from}</b>${ink('slash', 1, '--c:var(--bone)', 'cross')}</span><span class="tk-newskill"><span class="mk">${skillMark(stage, g, 2)}</span><span><b>${g.to}</b><span class="tk-row">${g.aims ? `<em>${g.aims}</em>` : ''}${grew(g.changes)}</span></span></span>`}</div><span class="tk-air" aria-hidden="true"></span>`;
  page.append(el);
  const $ = <T extends HTMLElement>(q: string) => el.querySelector<T>(q)!;
  const all = (q: string) => [...el.querySelectorAll<HTMLElement>(q)];
  const still = calm();
  const move = (e: Element | null, frames: Keyframe[], ms: number, delay = 0, easing = 'cubic-bezier(.2,.8,.3,1)') =>
    e?.animate(still ? frames.map(({ opacity = 1, offset }) => ({ opacity, offset })) : frames, { duration: ms, delay, easing, fill: 'both' });
  const hit = HIT_MS[g.tier];

  // 카드의 자리에서 앞으로 나온다
  const hero = $('.tk-hero');
  const from = card.querySelector('.tk-pic')!.getBoundingClientRect();
  const to = $('.tk-pic.was').getBoundingClientRect();
  const k = from.height / to.height;
  move($('.tk-night'), [{ opacity: 0 }, { opacity: 1 }], 200, 0, 'linear');
  move(hero, [{ transform: `translate(${from.left + from.width / 2 - to.left - to.width / 2}px, ${from.top - to.top}px) scale(${k.toFixed(3)})` }, { transform: 'none' }], 300);
  paint($('.tk-tell'), 240, 120);
  if (!three) move($('.tk-oldskill'), [{ opacity: 0, transform: 'translateX(-24px)' }, { opacity: 1, transform: 'none' }], 200, 160);

  const vfx = still ? null : await Promise.race([warmVfx(), wait(200).then(() => null)]);
  if (signal.aborted || !el.isConnected) return;
  const air = $('.tk-air');
  if (vfx) {
    air.append(vfx.canvas);
    vfx.size(el.clientWidth, el.clientHeight);
  }
  const begun = performance.now();
  const after = (ms: number, run: () => void) => window.setTimeout(() => !signal.aborted && el.isConnected && run(), Math.max(0, ms - (performance.now() - begun)));
  const star = $('.tk-stars .new');
  // 솟는 획: 별이 찍히기 조금 앞서 오르기 시작해 찍히는 때에 다 솟는다
  all('.tk-rise').forEach((e, i) => move(e, [{ transform: 'rotate(-90deg) scaleX(0)' }, { transform: 'rotate(-90deg) scaleX(1.06)', offset: 0.7 }, { transform: 'rotate(-90deg)' }], 420, hit - 190 + (i % 3) * 40));

  if (three) {
    // 몸이 빛에 잠기고, 잠긴 채로 새 그림이 되어 커지면서 빛이 걷힌다
    move($('.was .lit'), [{ opacity: 0 }, { opacity: 1 }], 240, hit - 250, 'ease-in');
    move($('.was'), [{ transform: 'none', opacity: 1 }, { transform: 'scale(.95)', opacity: 1, offset: 0.96 }, { transform: 'scale(.95)', opacity: 0 }], 250, hit - 250, 'ease-in');
    move($('.now'), [{ transform: 'scale(.86)', opacity: 0 }, { transform: 'scale(1.045)', opacity: 1, offset: 0.34 }, { transform: 'none', opacity: 1 }], 520, hit - 10);
    if (drawn) move($('.now .lit'), [{ opacity: 1 }, { opacity: 0 }], 330, hit + 40, 'ease-out');
    all('.grown .tk-n').forEach((e, i) => {
      stamp(e, 200, hit + 330 + i * 130);
      climb(e.querySelector('b')!, [g.atk, g.life][i][0], [g.atk, g.life][i][1], 420, hit + 400 + i * 130, signal);
    });
    stamp($('.tk-newskill'), 200, hit + 640);
  } else {
    // 찍히는 순간 몸이 한 번 부풀고, 쓰던 기술이 그어져 물러난 자리에 새 기술이 찍힌다
    move($('.was'), [{ transform: 'none' }, { transform: 'scale(.975, 1.01)', offset: 0.18 }, { transform: 'scale(1.045)', offset: 0.42 }, { transform: 'none' }], 420, hit - 70);
    paint($('.cross'), 130, hit + 90);
    move($('.tk-oldskill'), [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translate(-16px, 26px) rotate(-5deg)' }], 190, hit + 270, 'ease-in');
    stamp($('.tk-newskill'), 230, hit + 400);
  }
  stamp(star, 190, hit);
  after(hit - 40, () => sound.play(three ? 'trip_great' : 'trip_star_3'));
  after(hit + (three ? 640 : 400), () => sound.play('trip_buff'));
  after(hit + 60, () => {
    shake(hero, three ? 1.5 : 0.6);
    if (vfx) sparks(vfx, el, star, hero, three);
  });
  await wait(RISE_MS[g.tier] - OUT_MS, signal);
  if (signal.aborted) return;
  // 아래에서 다음 화면이 준비되는 동안 그대로 서 있는다. 치우는 것은 창이 한다
  move($('.tk-tell'), [{ opacity: 1 }, { opacity: 0 }], OUT_MS, 0, 'linear');
  await wait(OUT_MS, signal);
  vfx?.clear();
}

/** 별에서 터지는 빛과 튀는 불티. 화면의 절반을 넘지 않게 짧고 작게 */
function sparks(vfx: Vfx, el: HTMLElement, star: Element, hero: Element, three: boolean) {
  const o = el.getBoundingClientRect();
  const s = star.getBoundingClientRect();
  const h = hero.getBoundingClientRect();
  const [x, y] = [s.left + s.width / 2 - o.left, s.top + s.height / 2 - o.top];
  const w = s.width * (three ? 5.6 : 4.2);
  vfx.add({ art: 'star', x, y, w, ms: 460, turn: 12, ...FLAME, cover: 0.2, grow: [0.5, 1.1], fade: [0.05, 0.6] });
  const throwBits = (cx: number, cy: number, n: number, far: number, size: number) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + ((i * 37) % 10) / 14;
      const v = far * (0.6 + ((i * 53) % 10) / 14);
      vfx.add({ art: 'bits', n: i % 22, x: cx, y: cy, w: size * (0.6 + ((i * 29) % 10) / 12), ms: 520 + ((i * 71) % 10) * 34, turn: i * 47, spin: 160, vx: Math.cos(a) * v, vy: Math.sin(a) * v - far * 0.35, g: far * 1.5, drag: 1.6, ...MOLTEN, cover: 0.6, fade: [0.02, 0.5] });
    }
  };
  throwBits(x, y, three ? 16 : 10, s.width * 6, s.width * 0.42);
  if (three) {
    const [cx, cy] = [h.left + h.width / 2 - o.left, h.top + h.height * 0.42 - o.top];
    vfx.add({ art: 'impact', x: cx, y: cy, w: h.height * 0.62, ms: 380, ...FLAME, cover: 0.05, a: 0.7, grow: [0.7, 1.25], fade: [0.02, 0.8] });
    throwBits(cx, cy, 14, h.height * 1.1, s.width * 0.5);
  }
}
