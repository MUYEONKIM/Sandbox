import { gearBag, gearEquip, gearLock, gearMelt, gearUpgrade, type GearBag, type GearSlot, type RunGear } from '../../net/run';
import type { SfxKey } from '../../sound/catalog';
import { sound } from '../../sound/engine';
import { TRIP_ART as Art } from './art';
import { ink } from './ink';
import { cell, load, markOf, sealOf } from './kit';
import { paint, stamp } from './motion';

/**
 * 짐(2026-12-29): 한 사람의 장비 자리를 누르면 펼치는 천. 물건은 천 위에 그대로 놓이고, 고른 하나만 크게 보인다.
 * 값은 모두 서버의 gearBag이다. 바꾸는 부름은 늘 첫 묶음(100점)을 돌려주므로 더 읽어 둔 것과 이어 붙인다(merge).
 */

/** 장비 그림의 칸. 악세서리는 묶음에 없다(표식으로 보인다) */
const frame = (id: string) => {
  const m = /^([a-z]+)_(weapon|coat)([12])$/.exec(id);
  const land = m ? Art.gear.indexOf(m[1]) : -1;
  return land < 0 ? -1 : land * 4 + (m![2] === 'coat' ? 2 : 0) + +m![3] - 1;
};
/** size 32는 작은 그림을, 96은 큰 그림을 쓴다. 보이는 크기는 CSS의 --g(정수 배율) */
export const gearPic = (g: { id: string; slot: string }, size: 32 | 96 = 32) => {
  const n = frame(g.id);
  return n < 0 ? markOf(g.slot) : `<i class="gi g${size}" style="${cell(n, 8, 7)}"></i>`;
};

/** 이 화면이 열려 있는 동안 읽어 둔 짐 */
export interface GearStore {
  bag: GearBag | null;
}
/** 서버에 장비가 없거나 닿지 못하면 null로 남는다 */
export const readGear = async (store: GearStore) => {
  try {
    store.bag = await gearBag();
  } catch {
    store.bag = null;
  }
};
export const wornBy = (store: GearStore, who: string, slot: string) => store.bag?.worn.find((g) => g.wearer === who && g.slot === slot);

export interface BagOptions {
  store: GearStore;
  who: string;
  slot: GearSlot;
  face(who: string): string;
  name(who: string): string;
  why(e: unknown): string;
  /** 입은 것이 바뀌었다 */
  onWorn(): void;
}
export interface BagPage {
  /** 고른 것을 옮긴다(자판) */
  step(key: string): void;
  /** 한 단계 뒤로. 묻는 중이 아니면 false */
  back(): boolean;
  destroy(): void;
}

const LABEL = { weapon: '공격', coat: '체력' } as Record<string, string>;
const pct = (g: RunGear) => `+${(g.power / 10).toFixed(1).replace(/\.0$/, '')}%`;
/** 지금 등급에서 듣는 효과만. 둘째는 SSR, 셋째는 SPR부터다. 한 줄짜리(악세서리)는 늘 보인다 */
const doing = (g: RunGear) => g.description.filter((_, n) => n === 0 || (n === 1 && g.level >= 2) || (n === 2 && g.level >= 5));

export function bagPage(el: HTMLElement, o: BagOptions): BagPage {
  const { store, who, slot } = o;
  const $ = <T extends Element = HTMLElement>(q: string) => el.querySelector<T>(q)!;
  const play = (key: SfxKey) => sound.play(key);
  let dead = false;
  let busy = false;
  let reading = false;
  let sel = wornBy(store, who, slot)?.serial ?? null;
  let asking = false;
  void load('seals-small');
  el.innerHTML = `<div class="one"></div><div class="cloth"><div class="spread" role="group" aria-label="짐"></div></div><p class="rec" role="status"></p>`;
  const spread = $('.spread');

  const bag = () => store.bag!;
  /** 이 자리의 물건: 지금 입은 것이 먼저이고 나머지는 얻은 차례대로 */
  const list = () => {
    const all = new Map(bag().pieces.map((g) => [g.serial, g]));
    for (const g of bag().worn) all.set(g.serial, g);
    const mine = wornBy(store, who, slot)?.serial;
    return [...all.values()].filter((g) => g.slot === slot).sort((a, b) => Number(b.serial === mine) - Number(a.serial === mine) || (BigInt(a.serial) < BigInt(b.serial) ? 1 : -1));
  };
  const picked = () => list().find((g) => g.serial === sel);

  // ── 그리기 ──
  function item(g: RunGear) {
    return `<button type="button" class="thingy" data-s="${g.serial}" aria-label="${g.name} ${g.grade}" aria-pressed="${g.serial === sel}">${ink('splat', 1, '', 'under')}${gearPic(g)}${sealOf(g.grade, 'small')}${g.wearer ? o.face(g.wearer) : ''}${g.locked ? markOf('lock') : ''}</button>`;
  }
  function drawList() {
    const all = list();
    if (!all.some((g) => g.serial === sel)) sel = all[0]?.serial ?? null;
    spread.innerHTML = all.map(item).join('');
    drawOne();
    void more();
  }
  function choose(serial: string, look = false) {
    if (busy) return;
    sel = serial;
    asking = false;
    for (const b of spread.children as Iterable<HTMLElement> & HTMLCollection) b.setAttribute('aria-pressed', String((b as HTMLElement).dataset.s === serial));
    $('.rec').textContent = '';
    drawOne();
    stamp($('.show > *'), 160);
    if (look) (spread.querySelector(`[data-s="${serial}"]`) as HTMLElement | null)?.focus();
  }
  const button = (cls: string, n: number, text: string, off = false) => `<button type="button" class="br ${cls}" ${off ? 'disabled' : ''}>${ink('stroke', n)}<span>${text}</span></button>`;
  function drawOne() {
    const g = picked();
    const one = $('.one');
    if (!g) return void (one.innerHTML = `<p class="none">비어 있음</p>${purse()}`);
    const now = wornBy(store, who, slot);
    const mine = g.wearer === who;
    const label = LABEL[g.slot];
    const was = now && !mine && now.power !== g.power ? `<s>${pct(now)}</s>${ink('tick')}` : '';
    const up = now && !mine && now.power !== g.power ? (g.power > now.power ? 'up' : 'less') : '';
    one.innerHTML = `<div class="show">${ink('splat', 0, '', 'under')}${gearPic(g, 96)}</div>
      <div class="what"><h3>${g.name}${sealOf(g.grade, 'small')}</h3>${label ? `<p class="pw">${label} ${was}<b class="${up}">${pct(g)}</b></p>` : ''}${doing(g).map((t) => `<p>${t}</p>`).join('')}</div>
      <div class="acts">${button(mine ? '' : 'main wear', 0, mine ? '벗기기' : '입히기')}${g.cost === null ? '' : button('up', 2, `올리기 ${markOf('melt')}<em>${g.cost}</em>`, bag().scrap < g.cost)}${g.scrap === null ? '' : button('melt', 3, `녹이기 ${markOf('melt')}<em>+${g.scrap}</em>`, !!g.wearer || g.locked)}${button(`lock ${g.locked ? 'on' : ''}`, 1, g.locked ? '잠금 풀기' : '잠금')}</div>${purse()}`;
    const [wear, ...rest] = [...one.querySelectorAll<HTMLButtonElement>('.acts button')];
    wear.onclick = () => void dress(g, mine);
    for (const b of rest) b.onclick = () => (b.classList.contains('lock') ? void lock(g) : ask(g, b.classList.contains('up')));
  }
  const purse = () => `<div class="purse" role="img" aria-label="재료 ${bag().scrap}">${markOf('melt')}<b>${bag().scrap}</b></div>`;
  /** 올리기와 녹이기는 한 번 묻는다 */
  function ask(g: RunGear, up: boolean) {
    if (busy) return;
    play('ui_click');
    asking = true;
    $('.acts').innerHTML = `<div class="sure">${up ? `<span class="to">${sealOf(g.grade, 'small')}${ink('tick')}${sealOf(Art.seals[g.level + 1], 'small')}</span>` : ''}<span class="price">${markOf('melt')}<b>${up ? `−${g.cost}` : `+${g.scrap}`}</b></span>${button('main yes', 0, up ? '올리기' : '녹이기')}${button('no', 3, '그만')}</div>`;
    $<HTMLButtonElement>('.yes').onclick = () => void (up ? raise(g) : melt(g));
    $<HTMLButtonElement>('.no').onclick = () => cancel();
    $<HTMLButtonElement>('.yes').focus({ preventScroll: true });
  }
  function cancel() {
    play('ui_click');
    asking = false;
    drawOne();
    $<HTMLButtonElement>('.acts button').focus({ preventScroll: true });
  }

  // ── 바꾸기 ──
  /** 서버가 준 첫 묶음과 더 읽어 둔 것을 잇는다. 입은 사람은 늘 worn이 맞다 */
  function merge(next: GearBag, drop?: string) {
    const before = store.bag;
    const last = next.pieces.at(-1);
    const worn = new Map(next.worn.map((g) => [g.serial, g]));
    const older = before && next.next && last ? before.pieces.filter((g) => BigInt(g.serial) < BigInt(last.serial) && g.serial !== drop).map((g) => worn.get(g.serial) ?? { ...g, wearer: null }) : [];
    store.bag = { ...next, pieces: [...next.pieces, ...older], next: older.length ? before!.next : next.next };
  }
  async function change(act: () => Promise<GearBag>, done: () => void, drop?: string) {
    if (busy) return;
    busy = true;
    asking = false;
    for (const b of el.querySelectorAll<HTMLButtonElement>('.acts button')) b.disabled = true;
    try {
      merge(await act(), drop);
      if (dead) return;
      busy = false;
      done();
    } catch (e) {
      busy = false;
      if (dead) return;
      // 다른 기기에서 바뀐 짐일 수 있다
      await readGear(store).then(() => !store.bag && Promise.reject(e)).catch(() => undefined);
      if (dead) return;
      if (store.bag) drawList();
      $('.rec').innerHTML = `<span class="bad">${o.why(e)}</span>`;
      play('deny');
    }
  }
  const redraw = () => {
    const y = spread.scrollTop;
    drawList();
    spread.scrollTop = y;
  };
  function dress(g: RunGear, off: boolean) {
    return change(
      async () => {
        if (off) return gearEquip(who, slot, null);
        // 다른 사람이 입은 것은 그 사람에게서 먼저 벗긴다
        if (g.wearer) await gearEquip(g.wearer, slot, null);
        return gearEquip(who, slot, g.serial);
      },
      () => {
        play('equip');
        redraw();
        o.onWorn();
      },
    );
  }
  /** 첫 묶음 밖의 한 점은 바뀐 모습을 따로 읽는다 */
  async function renew(g: RunGear, next: GearBag) {
    if (next.pieces.some((x) => x.serial === g.serial) || next.worn.some((x) => x.serial === g.serial)) return next;
    const [now] = (await gearBag(String(BigInt(g.serial) + 1n))).pieces;
    if (store.bag && now?.serial === g.serial) store.bag.pieces = store.bag.pieces.map((x) => (x.serial === g.serial ? now : x));
    return next;
  }
  const lock = (g: RunGear) =>
    change(async () => renew(g, await gearLock(g.serial, !g.locked)), () => {
      play('ui_click');
      redraw();
    });
  const raise = (g: RunGear) =>
    change(async () => renew(g, await gearUpgrade(g.serial, g.grade)), () => {
      play('forge_success');
      redraw();
      stamp($('.show > .gi, .show > .ic'), 260);
      paint($('.show > .under'), 260);
      if (g.wearer) o.onWorn();
    });
  const melt = (g: RunGear) => {
    const all = list();
    const at = all.findIndex((x) => x.serial === g.serial);
    return change(
      () => gearMelt(g.serial, g.grade),
      () => {
        play('sk_forge');
        sel = (all[at + 1] ?? all[at - 1])?.serial ?? null;
        redraw();
        stamp($('.purse'), 220);
      },
      g.serial,
    );
  };
  /** 아래까지 내려오거나 이 자리의 물건이 적으면 다음 묶음을 읽는다 */
  async function more() {
    if (reading || dead || !bag().next) return;
    if (spread.scrollHeight - spread.scrollTop - spread.clientHeight > 200 && spread.children.length > 24) return;
    reading = true;
    try {
      const from = bag().next;
      const next = await gearBag(from);
      if (dead || bag().next !== from) return;
      const had = new Set(bag().pieces.map((g) => g.serial));
      const fresh = next.pieces.filter((g) => !had.has(g.serial));
      store.bag = { ...bag(), pieces: [...bag().pieces, ...fresh], next: next.next };
      const shown = new Set([...spread.children].map((b) => (b as HTMLElement).dataset.s));
      spread.insertAdjacentHTML('beforeend', fresh.filter((g) => g.slot === slot && !shown.has(g.serial)).map(item).join(''));
      if (!sel) drawList();
    } catch {
      return;
    } finally {
      reading = false;
    }
    void more();
  }

  spread.addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLElement>('.thingy');
    if (!b || b.dataset.s === sel) return;
    play('trip_pick');
    choose(b.dataset.s!);
  });
  spread.addEventListener('scroll', () => void more(), { passive: true });
  drawList();
  paint($('.cloth'), 260);
  return {
    step(key) {
      const all = [...spread.children] as HTMLElement[];
      if (!all.length || asking) return;
      const row = all.findIndex((b) => b.offsetTop > all[0].offsetTop + 8);
      const by = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: row < 0 ? 0 : row, ArrowUp: row < 0 ? 0 : -row }[key] ?? 0;
      const to = all[all.findIndex((b) => b.dataset.s === sel) + by];
      if (!by || !to) return;
      play('trip_pick');
      choose(to.dataset.s!, true);
      to.scrollIntoView({ block: 'nearest' });
    },
    back() {
      if (!asking) return false;
      cancel();
      return true;
    },
    destroy() {
      dead = true;
      el.innerHTML = '';
    },
  };
}
