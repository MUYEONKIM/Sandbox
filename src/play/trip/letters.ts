import { heroDraw, type HeroBook, type HeroDraw, type HeroGrade } from '../../net/run';
import { TripError } from '../../net/trip';
import type { SfxKey } from '../../sound/catalog';
import { sound } from '../../sound/engine';
import { TRIP_ART as Art } from './art';
import { ink } from './ink';
import css from './letters.css?inline';
import { load, markOf, pictured, sealOf, src, titled, tripKit } from './kit';
import { paint, rise, shake, stamp } from './motion';
import type { TripRun } from './run';

/**
 * 초대장(2026-12-29): 원정 지도 한쪽에 놓인 편지(mailOn)와, 그것을 여는 화면(lettersScreen), 군주를 이긴 뒤 한 번 나오는 합류(arrival).
 * 뽑는 일은 서버가 한다(heroDraw). 부탁의 UUID는 결과를 다 본 뒤에 지우므로, 도중에 나갔다 와도 같은 결과가 다시 온다.
 */
const calm = matchMedia('(prefers-reduced-motion: reduce)');
/** 아직 결과를 보지 못한 부탁 */
const ASK_KEY = 'trip-letter';
const stored = (key: string) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
const store = (key: string, v: string | null) => {
  try {
    if (v === null) localStorage.removeItem(key);
    else localStorage.setItem(key, v);
  } catch {
    // 저장소를 못 쓰면 이 창이 열려 있는 동안만 기억한다
  }
};

export const envelope = (cls = '') => `<span class="env ${cls}" aria-hidden="true"><i class="bk"></i><i class="fold"></i><i class="edge"></i><i class="flap"></i><span class="wax">${markOf('knot')}</span></span>`;
const paperOf = (el: HTMLElement) => el.style.setProperty('--paper', `url(${new URL(src('map/paper'), location.href).href})`);
const sheetOf = () => {
  const style = document.createElement('style');
  style.textContent = css;
  return style;
};

/** 등급마다 터지는 것: 흩어지는 조각의 수와 색, 뒤에 번지는 붓 자국. 흰 번쩍임은 어디에도 없다 */
const BURST: Record<HeroGrade, { bits: number; hues: readonly string[]; ink: string; power: number; sfx: SfxKey }> = {
  R: { bits: 9, hues: ['#cdae7c', '#a5281c'], ink: '', power: 0.8, sfx: 'equip' },
  SR: { bits: 16, hues: ['#cdae7c', '#8fb3bd', '#5e8794'], ink: ink('splat', 2, '--c:#24434d'), power: 1.1, sfx: 'equip' },
  SSR: { bits: 26, hues: ['#e9b04c', '#f08a35', '#cdae7c'], ink: ink('splat', 0, '--c:#6a3413') + ink('splat', 3, '--c:#9c5a1b;transform:scale(.72)'), power: 1.5, sfx: 'forge_success' },
  UR: { bits: 34, hues: ['#d8452f', '#f08a35', '#ffcf86'], ink: ink('wide', 0, '--c:#4c120d') + ink('wide', 1, '--c:#a3261b;transform:scale(1, .6)'), power: 1.9, sfx: 'forge_success' },
  UIR: { bits: 42, hues: ['#b78ae0', '#e98ab0', '#ffcf86'], ink: ink('wide', 0, '--c:#2d1838') + ink('claw', 1, '--c:#7a3f86') + ink('wide', 1, '--c:#a34a78;transform:scale(1, .5)'), power: 2.1, sfx: 'forge_success' },
  SPR: { bits: 54, hues: ['#ffcf86', '#7fc9b8', '#d8452f', '#b78ae0'], ink: ink('splat', 0, '--c:#143c3a') + ink('wide', 0, '--c:#0f2b2c') + ink('claw', 0, '--c:#c98a2e') + ink('wide', 1, '--c:#1f7a70;transform:scale(1, .5)'), power: 2.4, sfx: 'forge_success' },
};
const CUTS = ['0 0, 58% 0, 44% 46%, 0 38%', '58% 0, 100% 0, 100% 42%, 44% 46%', '0 38%, 44% 46%, 30% 100%, 0 100%', '44% 46%, 72% 100%, 30% 100%', '44% 46%, 100% 42%, 100% 100%, 72% 100%'];
const FLY = [[-150, -90, -60], [140, -110, 50], [-130, 120, -44], [14, 170, 30], [160, 90, 70]];

/** 지도에 놓는 편지. 연 적 없는 초대장도, 보다 만 편지도 없으면 null */
export function mailOn(book: HeroBook, open: () => void): HTMLElement | null {
  const n = book.draw?.invites ?? 0;
  if (!book.draw || (!n && !stored(ASK_KEY))) return null;
  const el = document.createElement('div');
  paperOf(el);
  el.innerHTML = `<button type="button" class="mail" aria-label="초대장${n ? ` ${n}` : ''}">${envelope().repeat(Math.max(1, Math.min(3, n)))}${n > 1 ? `<b>${n}</b>` : ''}</button>`;
  el.prepend(sheetOf());
  const b = el.querySelector('button')!;
  b.onclick = open;
  b.animate([{ transform: 'translateY(-26px) rotate(5deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: calm.matches ? 1 : 320, easing: 'cubic-bezier(.3,.1,.4,1)' });
  return el;
}

const ERRORS: Record<string, string> = { off: '지금은 열 수 없습니다.', 'no companion': '지금은 열 수 없습니다.' };

/** 편지를 여는 화면. 닫히면 closed를 부른다. 조각은 받은 편성(book)에도 바로 더해진다 */
export function lettersScreen(root: ShadowRoot, R: TripRun, book: HeroBook, closed: () => void) {
  const { name, stand, setMood } = tripKit(R, (id) => book.roster[id]?.name);
  const app = document.createElement('div');
  app.className = 'ltr';
  paperOf(app);
  root.append(app);
  const off = new AbortController();
  const $ = <T extends HTMLElement = HTMLElement>(q: string) => app.querySelector<T>(q)!;
  let left = book.draw?.invites ?? 0;
  let dead = false;
  let busy = false;
  /** 보여 주는 중이면 끝까지 넘긴다 */
  let skip: AbortController | null = null;
  for (const n of ['marks', 'seals-small', 'seals-big']) void load(n);

  const count = () => `초대장${left ? `<b>${left}</b>` : ''}`;
  function lay(came = false) {
    app.innerHTML = `<i class="night"></i><h1>${count()}</h1><div class="room"><button type="button" class="seal-up" aria-label="편지 열기">${envelope()}</button></div>
      <div class="deck">${ink('pool', 0, '', 'floor')}<div class="gain" role="status"></div><div class="acts"><button type="button" class="shut">${ink('stroke', 3)}<span>닫기</span></button></div></div>`;
    app.prepend(sheetOf());
    $<HTMLButtonElement>('.seal-up').onclick = () => void draw();
    $<HTMLButtonElement>('.shut').onclick = () => close();
    if (came) $('.seal-up').animate(calm.matches ? [{ opacity: 0 }, { opacity: 1 }] : [{ transform: 'translateY(-60vh) rotate(14deg)' }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.4,0,.7,1)' });
  }
  lay();
  rise($('.floor'), 300);
  stamp($('.seal-up'), 220);
  $('.seal-up').focus({ preventScroll: true });

  async function draw() {
    if (busy) return;
    busy = true;
    const b = $<HTMLButtonElement>('.seal-up');
    b.disabled = true;
    sound.play('ui_click');
    $('.gain').textContent = '';
    const request = stored(ASK_KEY) ?? crypto.randomUUID();
    store(ASK_KEY, request);
    const press = $('.wax').animate([{ transform: 'none' }, { transform: 'scale(.9)' }], { duration: 160, fill: 'forwards' });
    let got: HeroDraw;
    try {
      got = await heroDraw(request);
    } catch (e) {
      busy = false;
      if (dead) return;
      press.cancel();
      // 장수가 달라졌다(다른 기기에서 열었다). 남은 것이 없으면 자리를 치운다
      if (e instanceof TripError && e.message === 'no invite') {
        store(ASK_KEY, null);
        if (book.draw) book.draw = { ...book.draw, invites: 0 };
        return close();
      }
      b.disabled = false;
      $('.gain').innerHTML = `<span class="bad">${(e instanceof TripError && ERRORS[e.message]) || '서버에 닿지 못했습니다. 다시 해 주세요.'}</span>`;
      sound.play('deny');
      return;
    }
    if (dead) return;
    left = got.invites;
    book.draw = { invites: got.invites, remaining: got.remaining, eligible: got.eligible };
    const one = book.roster[got.hero];
    if (one) book.roster = { ...book.roster, [got.hero]: { ...one, shards: got.shards } };
    await show(got);
    // 여기까지 보였으면 다음에는 새 편지다
    if (dead) return;
    store(ASK_KEY, null);
    busy = false;
  }

  /** 1.3초에서 1.9초: 봉인에 등급이 떠오르고, 깨지고, 편지지가 펼쳐지고, 그 사람이 걸어 나온다 */
  async function show(got: HeroDraw) {
    skip = new AbortController();
    const { signal } = skip;
    const wait = (ms: number) => signal.aborted ? Promise.resolve() : new Promise<void>((r) => {
      const t = window.setTimeout(r, ms);
      signal.addEventListener('abort', () => (clearTimeout(t), r()), { once: true });
    });
    const act = (el: Element, frames: Keyframe[], ms: number, delay = 0, easing = 'linear') => {
      const a = el.animate(calm.matches ? frames.map(({ opacity = 1, offset }) => ({ opacity, offset })) : frames, { duration: ms, delay, easing, fill: 'both' });
      if (signal.aborted) a.finish();
      return a;
    };
    const play = (key: SfxKey) => !signal.aborted && !dead && sound.play(key);
    const tier = Art.grades.indexOf(got.grade);
    const { bits, hues, ink: marks, power, sfx } = BURST[got.grade] ?? BURST.R;
    const room = $('.room');
    void load(got.hero);
    $('h1').innerHTML = count();

    // 봉인에 등급이 떠오른다
    const env = $('.seal-up');
    env.insertAdjacentHTML('beforeend', `<span class="broken">${CUTS.map((p) => `<span style="clip-path:polygon(${p})">${sealOf(got.grade, 'big')}</span>`).join('')}</span>`);
    act($('.wax'), [{ opacity: 1 }, { opacity: 0 }], 90, 60);
    act($('.broken'), [{ transform: 'scale(1.7) rotate(-8deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], 170, 0, 'cubic-bezier(.1,.9,.2,1)');
    play('strike_stone');
    await wait(300 + tier * 60);
    if (dead) return;

    // 깨진다
    room.classList.toggle('bare', !pictured(got.hero));
    room.insertAdjacentHTML('afterbegin', `<div class="burst">${marks}</div><div class="sheet"></div>`);
    room.insertAdjacentHTML('beforeend', `<div class="who">${stand(got.hero)}</div><b class="nm">${ink('stroke', 1, '--c:var(--blood)')}<span>${titled(name(got.hero))}</span>${sealOf(got.grade)}</b><div class="bits">${Array.from({ length: bits }, (_, i) => `<i style="--c:${hues[i % hues.length]}"></i>`).join('')}</div>`);
    play('trip_crack');
    play('paper');
    if (!signal.aborted && !calm.matches) shake(room, power);
    [...$('.broken').children].forEach((s, i) => act(s, [{ transform: 'none', opacity: 1 }, { transform: `translate(${FLY[i][0]}%, ${FLY[i][1]}%) rotate(${FLY[i][2]}deg)`, opacity: 0 }], 420, 0, 'cubic-bezier(.2,.6,.6,1)'));
    act($('.flap'), [{ transform: 'none' }, { transform: 'scaleY(-.7)' }], 220, 30, 'cubic-bezier(.3,0,.5,1)');
    act(env, [{ transform: 'none', opacity: 1 }, { transform: 'translateY(16%) scale(.96)', opacity: 1, offset: 0.45 }, { transform: 'translateY(90%) scale(.8)', opacity: 0 }], 520, 60);
    [...$('.burst').children].forEach((k, i) => act(k, [{ clipPath: 'inset(-10% 50% -10% 50%)', opacity: 0.95 }, { clipPath: 'inset(-10% -10% -10% -10%)', opacity: 0.95 }], 300, i * 70, 'cubic-bezier(.1,.9,.2,1)'));
    [...$('.bits').children].forEach((s, i) => {
      const a = (i / bits) * Math.PI * 2 + (i % 3) * 0.4;
      const far = (110 + ((i * 53) % 190)) * (0.8 + power * 0.28);
      const [x, y] = [Math.cos(a) * far, Math.sin(a) * far * 0.8];
      act(s, [{ transform: 'scale(.4)', opacity: 1 }, { transform: `translate(${x}px, ${y - 40}px) rotate(${i * 47}deg)`, opacity: 1, offset: 0.45, easing: 'ease-in' }, { transform: `translate(${x * 1.15}px, ${y + 210}px) rotate(${i * 80}deg)`, opacity: 0 }], 900 + (i % 5) * 90, (i % 4) * 18, 'cubic-bezier(.1,.8,.4,1)');
    });
    act($('.sheet'), [{ transform: 'translateY(16%) scale(.42, .2)', opacity: 0 }, { transform: 'translateY(4%) scale(.7, .66)', opacity: 1, offset: 0.4 }, { transform: 'none', opacity: 1 }], 400, 90, 'cubic-bezier(.2,.8,.3,1)');
    // 두 걸음에 걸어 나온다
    act($('.who'), [{ transform: 'translateY(13%) scale(.62)', opacity: 0 }, { transform: 'translate(-2.5%, 5%) scale(.76) rotate(-1.4deg)', opacity: 1, offset: 0.35 }, { transform: 'translate(-1%, 6%) scale(.82)', opacity: 1, offset: 0.5 }, { transform: 'translate(2%, 1%) scale(.94) rotate(1.1deg)', opacity: 1, offset: 0.8 }, { transform: 'none', opacity: 1 }], 620, 300, 'ease-out');
    if (!signal.aborted) paint($('.nm'), 260, 640);
    await wait(640);
    if (dead) return;
    play(sfx);
    setMood($('.who .pt'), 'smile');
    const { cost } = book.roster[got.hero] ?? { cost: 0 };
    $('.gain').innerHTML = `<b>조각 +${got.gain}</b><small>${got.shards}${cost ? ` / ${cost}` : ''}</small>`;
    if (!signal.aborted) stamp($('.gain b'), 200);
    await wait(260);
    if (dead) return;
    skip = null;
    if (left) {
      $('.acts').insertAdjacentHTML('afterbegin', `<button type="button" class="next">${ink('stroke', 0)}<span>다음 장</span></button>`);
      $<HTMLButtonElement>('.next').onclick = () => {
        if (busy) return;
        lay(true);
        void draw();
      };
    }
    $(left ? '.next' : '.shut').focus({ preventScroll: true });
  }

  /** 보여 주는 중에 누르면 끝 모습으로 넘어간다 */
  const hasten = () => {
    if (!skip || skip.signal.aborted) return false;
    skip.abort();
    for (const a of app.getAnimations({ subtree: true })) a.finish();
    return true;
  };
  app.addEventListener('pointerdown', () => void hasten());
  function close() {
    if (dead) return;
    dead = true;
    off.abort();
    app.remove();
    closed();
  }
  window.addEventListener(
    'keydown',
    (e) => {
      if (e.key !== 'Escape') return;
      e.stopImmediatePropagation();
      e.preventDefault();
      sound.play('ui_click');
      close();
    },
    { capture: true, signal: off.signal },
  );
  // 뒤에 깔린 지도는 자판을 받지 않는다
  root.addEventListener(
    'trip-key',
    (event) => {
      event.stopImmediatePropagation();
      const e = (event as CustomEvent<KeyboardEvent>).detail;
      if ((e.key === 'Enter' || e.key === ' ') && hasten()) e.preventDefault();
      if (!e.key.startsWith('Arrow')) return;
      const all = [...app.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')];
      all[(all.indexOf(root.activeElement as HTMLButtonElement) + 1) % all.length]?.focus({ preventScroll: true });
    },
    { capture: true, signal: off.signal },
  );
  return { close };
}

/** 이 판의 합류를 이미 보였는지(판마다 한 번) */
const MET_KEY = 'trip-met';
export const arrived = (run: string) => stored(MET_KEY) === run;
/** 군주를 이긴 끝 화면에 한 번: 합류한 사람이 걸어 들어오고 얻은 초대장이 놓인다. 2초 안에 끝나고 누르면 넘어간다 */
export async function arrival(app: HTMLElement, run: string, joined: readonly { id: string; name: string }[], earned: number, R: TripRun) {
  store(MET_KEY, run);
  const { stand } = tripKit(R);
  const el = document.createElement('div');
  el.className = 'come';
  paperOf(el);
  const one = joined[0];
  el.innerHTML = `<i class="night"></i>${one ? `<div class="one">${stand(one.id, 'smile')}</div><b class="band ${pictured(one.id) ? '' : 'mid'}">${ink('stroke', 1, '--c:var(--blood)')}<span>${joined.map((p) => titled(p.name)).join('')}</span></b>` : ''}${earned ? `<div class="got ${one ? 'side' : ''}">${envelope()}<b>+${earned}</b></div>` : ''}`;
  if (one) await Promise.race([load(one.id), new Promise((r) => setTimeout(r, 500))]);
  if (!app.isConnected) return;
  app.append(el);
  const act = (q: string, frames: Keyframe[], ms: number, delay = 0, easing = 'linear') =>
    el.querySelector(q)?.animate(calm.matches ? frames.map(({ opacity = 1, offset }) => ({ opacity, offset })) : frames, { duration: ms, delay, easing, fill: 'both' });
  act('.night', [{ opacity: 0 }, { opacity: 1 }], 160);
  act('.one', [{ transform: 'translateX(-46%) scale(.9)', opacity: 0 }, { transform: 'translate(-24%, 1.5%) rotate(-1.2deg) scale(.95)', opacity: 1, offset: 0.35 }, { transform: 'translate(-9%, -1%) rotate(1deg)', opacity: 1, offset: 0.7 }, { transform: 'none', opacity: 1 }], 560, 40, 'ease-out');
  const band = el.querySelector('.band');
  if (band) {
    paint(band, 260, 420);
    sound.play('trip_wake');
  }
  const letter = one ? 760 : 160;
  act('.got', [{ transform: 'translateY(-60vh) rotate(18deg)', opacity: 1 }, { transform: 'none', opacity: 1, offset: 0.8 }, { transform: 'scale(1.05, .95)', offset: 0.9 }, { transform: 'none', opacity: 1 }], 300, letter, 'cubic-bezier(.4,0,.8,1)');
  const thud = earned ? window.setTimeout(() => el.isConnected && sound.play('item_drop'), letter + 240) : 0;
  await new Promise<void>((r) => {
    const t = window.setTimeout(r, one ? 1700 : 1200);
    const go = () => (clearTimeout(t), r());
    el.addEventListener('pointerdown', go, { once: true });
    app.getRootNode().addEventListener('trip-key', go, { once: true });
  });
  clearTimeout(thud);
  await el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: 'forwards' }).finished.catch(() => undefined);
  el.remove();
}
