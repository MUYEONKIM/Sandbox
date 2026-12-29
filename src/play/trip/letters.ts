import { heroDraw, type HeroBook, type HeroDraw, type HeroGrade } from '../../net/run';
import { TripError } from '../../net/trip';
import type { SfxKey } from '../../sound/catalog';
import { sound } from '../../sound/engine';
import { TRIP_ART as Art } from './art';
import { ink } from './ink';
import css from './letters.css?inline';
import { called, load, pictured, sealOf, src, titled, tripKit } from './kit';
import { LETTER_ART } from './letterArt';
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

/** 그림 한 조각. 자리와 크기는 굽는 도구가 쓴 표(letterArt.ts)에서 온다 */
const part = (name: string, cls = '') => {
  const [sheet, size, at, [x, y, w, h]] = LETTER_ART[name];
  return `<i class="lp ${cls}" style="left:${x}%;top:${y}%;width:${w}%;height:${h}%;background:var(--img-${sheet}) ${at[0]}% ${at[1]}% / ${size[0]}% ${size[1]}% no-repeat"></i>`;
};
/** 끈으로 묶고 봉인한 편지. 너비는 --e */
export const envelope = () => `<span class="env" aria-hidden="true">${part('shut')}<span class="wax">${part('seal')}</span></span>`;
const sheetOf = () => {
  const style = document.createElement('style');
  style.textContent = css;
  return style;
};

/** 등급의 빛은 두 곳에만 있다: 금이 간 봉인 밑(light)과 뒤에 번지는 붓 자국(marks, 높을수록 여러 겹). 흰 번쩍임은 어디에도 없다 */
export const BURST: Record<HeroGrade, { light: string; marks: string; power: number; sfx: SfxKey }> = {
  R: { light: '#8f5a34', marks: '', power: 0.8, sfx: 'equip' },
  SR: { light: '#4f8796', marks: ink('splat', 2, '--c:#24434d'), power: 1.1, sfx: 'equip' },
  SSR: { light: '#d98a2f', marks: ink('splat', 0, '--c:#6a3413') + ink('splat', 3, '--c:#9c5a1b;transform:scale(.72)'), power: 1.5, sfx: 'forge_success' },
  UR: { light: '#d4452b', marks: ink('wide', 0, '--c:#4c120d') + ink('wide', 1, '--c:#8a241a;transform:scale(1, .6)'), power: 1.9, sfx: 'forge_success' },
  UIR: { light: '#a660b4', marks: ink('wide', 0, '--c:#2d1838') + ink('claw', 1, '--c:#482b50') + ink('wide', 1, '--c:#6b3350;transform:scale(1, .5)'), power: 2.1, sfx: 'forge_success' },
  SPR: { light: '#2f9c8c', marks: ink('splat', 0, '--c:#143c3a') + ink('wide', 0, '--c:#0f2b2c') + ink('claw', 0, '--c:#7d5522') + ink('wide', 1, '--c:#1c5650;transform:scale(1, .5)'), power: 2.4, sfx: 'forge_success' },
};
/** 깨진 봉인의 다섯 조각이 저마다 가운데에서 바깥으로 가는 쪽 */
const SHARDS = [0, 1, 2, 3, 4].map((i) => {
  const [x, y, w, h] = LETTER_ART[`bit${i}`][3];
  const [dx, dy] = [x + w / 2 - 50, y + h / 2 - 50];
  const far = Math.hypot(dx, dy);
  return [dx / far, dy / far] as const;
});

/** 지도에 놓는 편지. 연 적 없는 초대장도, 보다 만 편지도 없으면 null */
export function mailOn(book: HeroBook, open: () => void): HTMLElement | null {
  const n = book.draw?.invites ?? 0;
  if (!book.draw || (!n && !stored(ASK_KEY))) return null;
  const el = document.createElement('div');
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
  root.append(app);
  const off = new AbortController();
  const $ = <T extends HTMLElement = HTMLElement>(q: string) => app.querySelector<T>(q)!;
  let left = book.draw?.invites ?? 0;
  let dead = false;
  let busy = false;
  /** 보여 주는 중이면 끝까지 넘긴다 */
  let skip: AbortController | null = null;
  for (const n of ['letter-open', 'seals', 'seals-big']) void load(n);

  const count = () => `초대장${left ? `<b>${left}</b>` : ''}`;
  function lay(came = false) {
    app.innerHTML = `<i class="night"></i><h1>${count()}</h1><div class="room"><button type="button" class="seal-up post" aria-label="편지 열기">${envelope()}</button></div>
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

  /** 1.9초에서 2.2초: 봉인의 금 사이로 등급의 빛이 새고, 깨지며 끈이 풀리고, 주머니에서 편지가 올라와 펼쳐지고, 그 사람이 걸어 나온다 */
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
    const tier = Math.max(0, Art.grades.indexOf(got.grade));
    const { light, marks, power, sfx } = BURST[got.grade] ?? BURST.R;
    const room = $('.room');
    const drawn = pictured(got.hero);
    const ready = Promise.all([load('letter-open'), load(got.hero)]);
    $('h1').innerHTML = count();

    // 봉인에 금이 가고 그 사이로 빛이 샌다
    const whole = $('.seal-up');
    const e = whole.offsetWidth;
    const wax = e * 0.36;
    room.insertAdjacentHTML('beforeend', `<div class="post wreck"><div class="wax">${ink('splat', 1, `--c:${light}`, 'lit')}<div class="broken">${SHARDS.map((_, i) => part(`bit${i}`)).join('')}</div></div></div>`);
    $('.seal-up .wax').style.opacity = '0';
    const bits = [...$('.broken').children];
    const gap = wax * (0.045 + tier * 0.008);
    bits.forEach((s, i) => act(s, [{ transform: 'none' }, { transform: `translate(${SHARDS[i][0] * gap}px, ${SHARDS[i][1] * gap}px)` }], 150 + tier * 50, 40, 'cubic-bezier(.1,.9,.2,1)'));
    act($('.lit'), [{ transform: 'scale(.55)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], 200 + tier * 50, 40, 'cubic-bezier(.2,.8,.3,1)');
    play('strike_stone');
    await wait(280 + tier * 60);
    await Promise.race([ready, wait(700)]);
    if (dead) return;

    // 깨지고, 끈이 풀리고, 뚜껑이 젖혀진다
    room.insertAdjacentHTML('afterbegin', `<div class="burst">${marks}</div><div class="post rear">${part('open', 'inside')}${part('open', 'lid')}</div><div class="sheet">${part('sheet').repeat(3)}</div><div class="post fore">${part('open', 'pocket')}${part('hangL', 'hang')}${part('hangR', 'hang')}${part('cordL', 'cord')}${part('cordR', 'cord')}${part('shut', 'lap')}</div>`);
    room.insertAdjacentHTML('beforeend', `${drawn ? `<div class="walker"><i class="shape" style="--of:url(${new URL(src(got.hero), location.href).href})"></i>${stand(got.hero)}</div>` : ''}<b class="nm ${drawn ? '' : called(name(got.hero)) === name(got.hero) ? 'penned' : 'penned full'}">${drawn ? ink('stroke', 1, '--c:var(--blood)') : ''}<span>${titled(name(got.hero))}</span>${drawn ? '' : ink('stroke', 4, '', 'under')}${sealOf(got.grade, drawn ? '' : 'big')}</b>`);
    const crumbs = 8 + tier * 3;
    $('.wreck .wax').insertAdjacentHTML('beforeend', `${part('dust', 'dust').repeat(tier > 2 ? 3 : 2)}${Array.from({ length: crumbs }, (_, i) => part(`crumb${i % 5}`, 'crumb')).join('')}`);
    whole.style.visibility = 'hidden';
    play('trip_crack');
    if (!signal.aborted && !calm.matches) shake(room, power);
    const slow = 520 + tier * 90;
    const grow = 1.05 + tier * 0.13;
    bits.forEach((s, i) => {
      const [x, y] = [SHARDS[i][0] * wax * (0.95 + tier * 0.16), SHARDS[i][1] * wax * (0.8 + tier * 0.12) - wax * 0.25];
      const turn = (i % 2 ? 1 : -1) * (38 + i * 13);
      act(s, [{ transform: `translate(${SHARDS[i][0] * gap}px, ${SHARDS[i][1] * gap}px)`, opacity: 1, easing: 'cubic-bezier(.1,.8,.4,1)' }, { transform: `translate(${x}px, ${y}px) rotate(${turn}deg) scale(${grow})`, opacity: 1, offset: 0.5, easing: 'cubic-bezier(.5,0,.9,.6)' }, { transform: `translate(${x * 1.3}px, ${y + wax * 1.7}px) rotate(${turn * 1.8}deg) scale(${grow})`, opacity: 0 }], slow + i * 40);
    });
    app.querySelectorAll('.crumb').forEach((s, i) => {
      const a = (i / crumbs) * Math.PI * 2 + (i % 3) * 0.5;
      const far = wax * (0.7 + ((i * 37) % 10) / 9 + tier * 0.12);
      const [x, y] = [Math.cos(a) * far, Math.sin(a) * far * 0.7 - wax * 0.3];
      act(s, [{ transform: 'none', opacity: 1, easing: 'cubic-bezier(.1,.8,.4,1)' }, { transform: `translate(${x}px, ${y}px) rotate(${i * 61}deg) scale(1.5)`, opacity: 1, offset: 0.4, easing: 'ease-in' }, { transform: `translate(${x * 1.2}px, ${y + wax * 1.4}px) rotate(${i * 95}deg) scale(1.4)`, opacity: 0 }], slow - 60 + (i % 5) * 50);
    });
    app.querySelectorAll('.dust').forEach((s, i) => act(s, [{ transform: `rotate(${i * 130}deg) scale(.35)`, opacity: 0.95, easing: 'cubic-bezier(.1,.8,.4,1)' }, { transform: `translateY(${wax * 0.1}px) rotate(${i * 130 + 14}deg) scale(${1.1 + i * 0.35 + tier * 0.08})`, opacity: 0.9, offset: 0.4, easing: 'ease-in' }, { transform: `translateY(${wax * 0.7}px) rotate(${i * 130 + 20}deg) scale(${1.2 + i * 0.35 + tier * 0.08})`, opacity: 0 }], slow + 120, i * 50));
    act($('.lit'), [{ transform: 'scale(1)', opacity: 1 }, { transform: `scale(${1.7 + tier * 0.12})`, opacity: 0 }], 260 + tier * 30, 0, 'cubic-bezier(.2,.7,.4,1)');
    [...$('.burst').children].forEach((k, i) => act(k, [{ scale: '.1 .7', opacity: 0 }, { scale: '.5 .9', opacity: 0.95, offset: 0.25 }, { scale: '1 1', opacity: 0.95 }], 300, i * 70, 'cubic-bezier(.1,.9,.2,1)'));
    app.querySelectorAll('.cord').forEach((c, i) => act(c, [{ transform: 'none' }, { transform: `translateY(-${e * 0.02}px) scaleX(.6) rotate(${i ? -7 : 7}deg)`, offset: 0.4 }, { transform: 'scaleX(0)' }], 190, 40, 'ease-in'));
    app.querySelectorAll('.hang').forEach((c, i) => {
      const s = i ? 1 : -1;
      act(c, [{ transform: `rotate(${s * 88}deg) scaleY(.3)`, opacity: 0 }, { transform: `rotate(${s * 74}deg)`, opacity: 1, offset: 0.2 }, { transform: `rotate(${s * -20}deg)`, opacity: 1, offset: 0.6 }, { transform: `rotate(${s * 8}deg)`, opacity: 1, offset: 0.82 }, { transform: 'none', opacity: 1 }], 480, 110, 'ease-out');
    });
    act($('.lap'), [{ transform: 'none' }, { transform: 'scaleY(0)' }], 120, 170, 'ease-in');
    act($('.lid'), [{ transform: 'scaleY(0)' }, { transform: 'none' }], 150, 290, 'cubic-bezier(.2,.8,.3,1)');

    // 편지가 주머니에서 올라오고, 봉투는 떨어지고, 접힌 곳이 차례로 펼쳐진다
    const sheet = $('.sheet');
    const k = (0.86 * e) / sheet.offsetWidth;
    const dy = whole.offsetTop + whole.offsetHeight / 2 + e * 0.08 - (sheet.offsetTop + sheet.offsetHeight * 0.166);
    act(sheet, [{ transform: `translateY(${dy}px) rotate(-3.6deg) scale(${k})` }, { transform: `translateY(${dy - e * 0.45}px) rotate(-3deg) scale(${k})`, offset: 0.45, easing: 'cubic-bezier(.3,0,.2,1)' }, { transform: 'none' }], 640, 330, 'cubic-bezier(.2,.7,.4,1)');
    const [, middle, end] = [...sheet.children];
    act(middle, [{ transform: 'scaleY(0)' }, { transform: 'none' }], 200, 560, 'cubic-bezier(.3,0,.4,1)');
    act(end, [{ transform: 'scaleY(0)' }, { transform: 'none' }], 170, 750, 'cubic-bezier(.2,.8,.3,1)');
    for (const q of ['.rear', '.fore']) act($(q), [{ transform: 'none', opacity: 1 }, { transform: 'translateY(16%) rotate(1.5deg)', opacity: 1, offset: 0.4 }, { transform: 'translateY(120%) rotate(5deg)', opacity: 0 }], 330, 590, 'ease-in');
    // 편지지에 먹으로 비친 사람이 제 빛깔을 찾으며 앞으로 나온다. 그림이 없으면 이름을 쓰고 봉인을 찍는다
    if (drawn) {
      act($('.walker'), [{ transform: 'translateY(-15%) scale(.5)' }, { transform: 'translateY(-15%) scale(.52)', offset: 0.22 }, { transform: 'translate(-2.5%, -7%) scale(.68) rotate(-1.4deg)', offset: 0.48 }, { transform: 'translate(-1%, -7%) scale(.74)', offset: 0.58 }, { transform: 'translate(2%, -1%) scale(.93) rotate(1.1deg)', offset: 0.85 }, { transform: 'none' }], 700, 900, 'ease-out');
      act($('.shape'), [{ opacity: 0 }, { opacity: 0.9, offset: 0.25 }, { opacity: 0.9, offset: 0.45 }, { opacity: 0 }], 440, 900);
      act($('.walker .pt'), [{ opacity: 0 }, { opacity: 1 }], 180, 1060);
      if (!signal.aborted) paint($('.nm'), 260, 1330);
    } else if (!signal.aborted) {
      paint($('.nm > span'), 420, 940);
      paint($('.nm > .under'), 240, 1200);
      stamp($('.nm > .seal'), 200, 1300, -9);
    }
    // 움직임을 줄인 기기: 자리를 옮기지 않으므로 봉투가 사라질 때 편지지와 이름이 떠오른다
    if (calm.matches) {
      act(sheet, [{ opacity: 0 }, { opacity: 1 }], 260, 640);
      act($('.nm'), [{ opacity: 0 }, { opacity: 1 }], 200, 1000);
    }
    await wait(330);
    play('paper');
    await wait(970);
    if (dead) return;
    play(sfx);
    if (drawn) setMood($('.walker .pt'), 'smile');
    const { cost } = book.roster[got.hero] ?? { cost: 0 };
    $('.gain').innerHTML = `<b>조각 +${got.gain}</b><small>${got.shards}${cost ? ` / ${cost}` : ''}</small>`;
    if (!signal.aborted) stamp($('.gain b'), 200);
    await wait(300);
    if (dead) return;
    skip = null;
    app.querySelectorAll('.wreck, .rear, .fore, .shape').forEach((x) => x.remove());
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
