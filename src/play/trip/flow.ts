import { signOf } from './forks';
import { ink } from './ink';
import type { TripKit } from './kit';
import { paint, press } from './motion';
import type { TripRun } from './run';

/**
 * 스스로 흘러가는 싸움(2027-01-01, 챕터 원정만). 안 누르면 host가 고른 것을 틈마다 하나씩 쓰고, 누른 스킬은 줄(Orders)에 담겨 그보다 먼저 나간다.
 * 여기에는 줄과 시계와 아래 칸이 있다. 언제 무엇을 쓰는지는 fight.ts의 run()이 정한다.
 */
export interface FlowHost {
  /** 누른 스킬의 줄. 화면을 다시 그려도 남는다 */
  orders: Orders;
  /** 스스로 할 것 하나('a:hammer:0', 'a:forge', 't'). last('a:ram:0')가 있으면 그것을 맨 뒤에 쓸 수 있게 남겨 두고 짠다 */
  next(last?: string): string;
  /** 지금 계획대로 다 움직여도 이번 차례에 쉬게 되는 사람들. 이기는 차례면 없다 */
  resting(soon: string | null): readonly string[];
  /** 다음 명령을 꺼내기 전의 남은 계획. 표시는 이 줄을 바꾸지 않는다. */
  plan(): readonly string[];
  /** 사람이 눌러 판이 달라졌다. 미리 확인한 수가 없으면 남은 차례를 다시 짠다. */
  again(after?: string[]): void;
  /** 멈춰 있는지(설명, 물음, 안내, 가려진 탭, 꾹 누르기). 바뀌면 root에 TRIP_HALT가 온다 */
  halted(): boolean;
  halt(why: string, on: boolean): void;
  /** 스킬이 하는 일 한 줄 */
  deed(id: string): string;
  /** 이기면 이어지는 싸움이 없는지. 있으면 '승리' 대신 다음 싸움을 말한다 */
  last: boolean;
}
export const TRIP_HALT = 'trip-halt';

/** 때(ms). 늘린 것은 틈과 숫자가 머무는 동안이고, 움직임의 빠르기는 다른 원정과 같다 */
export const PACE = {
  /** 내 차례가 시작되고 첫 사람이 스스로 움직일 때까지. 싸움의 첫 차례는 조금 더 */
  turn: 2000,
  first: 2500,
  /** 한 사람의 시작에서 다음 사람의 시작까지. 긴 필살기 뒤에는 rest만큼 쉰다 */
  step: 2000,
  rest: 500,
  /** 받아 둔 것이 앞의 움직임 뒤에 나갈 때까지, 차례의 띠가 지나갈 때까지 */
  stored: 220,
  sign: 660,
  /** 별자리가 뜬 차례: 읽고 누를 동안 첫 사람이 더 기다린다 */
  star: 3400,
  /** '적의 차례' 띠에서 첫 적까지, 적 하나의 시작에서 다음 적의 시작까지, 마지막 적의 시작에서 내 차례까지 */
  foes: 950,
  foe: 1900,
  last: 1300,
  /** 피해와 회복의 숫자 */
  num: 1200,
  /** 이긴 뒤 마지막 숫자를 볼 동안 */
  won: 800,
  /** 이만큼 누르고 있으면 하는 일이 뜬다 */
  hold: 400,
} as const;

/** 누른 스킬은 한 사람에 하나씩 둔다. 맨 뒤에 쓸 것은 기력을 먼저 떼어 둔다. */
export class Orders {
  private list: { who: string; id: string; end?: boolean; first?: boolean }[] = [];
  get size() {
    return this.list.length;
  }
  /** 담았으면 true, 같은 것을 다시 눌러 거뒀으면 false. 같은 사람의 다른 것은 그 자리에서 바뀐다 */
  press(who: string, id: string, end = false, first = false): boolean {
    const i = this.list.findIndex((x) => x.who === who);
    if (!first && this.list[i]?.id === id) {
      this.list.splice(i, 1);
      return false;
    }
    if (i < 0) this.list.push({ who, id, end, first });
    else this.list[i] = { who, id, end, first };
    // 비늘을 누른 순서대로 먼저, 평소 예약, 메아리 순이다.
    this.list.sort((a, b) => +!!a.end - +!!b.end || +!!b.first - +!!a.first);
    return true;
  }
  /** 몇 번째인지(1부터). 없으면 0 */
  at(id: string) {
    return this.list.findIndex((x) => x.id === id) + 1;
  }
  /** 다시는 쓸 수 없게 된 것을 거둔다 */
  tidy(alive: (id: string) => boolean) {
    this.list = this.list.filter((x) => alive(x.id));
  }
  /** 차례의 맨 뒤에 쓸 것(메아리) */
  get last() {
    return this.list.find((x) => x.end)?.id;
  }
  ordinary() {
    for (const x of this.list) x.end = false;
  }
  /** 맨 뒤에 둔 것을 쓴 뒤에 누르면 기력이 돌아와도 다음 차례에 쓴다. */
  closing = false;
  /** 먼저 남겨 둔 몫과 앞에서 나갈 것들을 빼고도 이번 차례에 쓸 수 있는가 */
  thisTurn(R: TripRun, id: string) {
    if (this.closing || R.over || !R.canUse(id)) return false;
    const last = this.last;
    if (last === id) return true;
    const held = last && R.canUse(last) ? R.skill(last) : null;
    // 짝 기술도 맨 뒤에 움직일 사람의 차례를 쓰지 못한다.
    const pair = R.rules.pair;
    const later = held && pair?.who.includes(held.who) ? pair.id : undefined;
    if (id === later) return false;
    let left = R.fight!.energy - (held?.cost ?? 0);
    for (const x of this.list) {
      if (x.id === id) break;
      if (x.end || x.id === later) continue;
      const cost = R.skill(x.id).cost;
      if (cost <= left && R.canUse(x.id)) left -= cost;
    }
    return R.skill(id).cost <= left;
  }
  /** 지금 쓸 수 있는 첫 번째. 못 쓰는 것과 맨 뒤에 쓸 것은 남아 기다린다 */
  first(can: (id: string) => boolean) {
    return this.list.find((x) => !x.end && can(x.id))?.id;
  }
  drop(id: string) {
    this.list = this.list.filter((x) => x.id !== id);
  }
  clear() {
    this.list = [];
  }
  /** 누른 차례대로 */
  get ids(): readonly string[] {
    return this.list.map((x) => x.id);
  }
  of(who: string) {
    return this.list.find((x) => x.who === who)?.id;
  }
}

/** 멈추면 같이 멈추는 시계. 때는 모두 이 시계의 것(now)이다 */
export function flowClock(host: FlowHost, root: ShadowRoot, stop: AbortSignal) {
  let lost = 0;
  /** 멈춘 때. 가고 있으면 0 */
  let since = 0;
  let timer = 0;
  const due = new Map<() => void, number>();
  const turned = new Set<(halted: boolean) => void>();
  const now = () => (since || performance.now()) - lost;
  function arm() {
    clearTimeout(timer);
    if (since || !due.size || stop.aborted) return;
    timer = window.setTimeout(() => {
      const t = now();
      for (const [fn, at] of [...due])
        if (at <= t + 2) {
          due.delete(fn);
          fn();
        }
      arm();
    }, Math.max(0, Math.min(...due.values()) - now()));
  }
  function sync() {
    const halted = host.halted();
    if (halted === !!since) return;
    if (halted) since = performance.now();
    else {
      lost += performance.now() - since;
      since = 0;
    }
    for (const fn of turned) fn(halted);
    arm();
  }
  root.addEventListener(TRIP_HALT, sync, { signal: stop });
  stop.addEventListener('abort', () => clearTimeout(timer), { once: true });
  sync();
  return {
    now,
    get halted() {
      return !!since;
    },
    at(when: number, fn: () => void) {
      due.set(fn, when);
      arm();
    },
    off(fn: () => void) {
      if (due.delete(fn)) arm();
    },
    until: (when: number) => new Promise<void>((r) => (when <= now() && !since ? r() : (due.set(r, when), arm()))),
    turned: (fn: (halted: boolean) => void) => void turned.add(fn),
  };
}

/** 칸에 놓을 스킬: 스킬이 앞, 방어가 뒤. 기본 공격은 스스로만 하고 칸이 없다 */
export function cellsOf(R: TripRun, who: string): string[] {
  const { skills } = R.rules.heroes[who];
  const kind = (id: string) => ['skill', 'guard'].indexOf(R.act(id) ?? '');
  const rest = skills.filter((id) => R.act(id) !== 'attack');
  // 갈래가 적히지 않은 판이면 첫째가 기본 공격이다
  return rest.length === skills.length ? skills.slice(1) : rest.sort((a, b) => kind(a) - kind(b));
}
const TILT = [-0.7, 0.6, -0.4];
/** 얼굴(face)의 옆에 놓이는 한 사람의 칸들 */
export const manHtml = (R: TripRun, who: string, n: number, face: string) =>
  `<div class="ch-man">${face}<div class="ch-cells">${cellsOf(R, who)
    .map((id, k) => `<button type="button" class="ch-cell" data-skill="${id}" style="--tilt:${TILT[(n + k) % 3]}deg">${ink('stroke', n * 3 + k * 2 + 1, '', 'lay')}${ink('stroke', n * 3 + k * 2 + 1, '', 'lay red')}<span class="c"></span><i class="ch-mark"></i><em class="ch-ord"></em></button>`)
    .join('')}</div></div>`;
/** 다음에 스스로 움직일 사람의 테. 틈이 지나는 동안 아래에서 차오른다 */
export const ringHtml = (n: number, turn: number) => `<i class="ch-ring" aria-hidden="true"><i>${ink('face', n, `transform:rotate(${turn}deg)`)}</i></i>`;

export interface PanelView {
  R: TripRun;
  kit: TripKit;
  host: FlowHost;
  stop: AbortSignal;
  hud: HTMLElement;
  placeNote(): void;
  /** 적의 차례(판은 이미 다음 차례다) */
  theirs(): boolean;
  /** 기술의 비용만큼 점 */
  price(cost: number, bound: number, mired: number, lack: number): string;
  /** 바람과 수압까지 셈할지 */
  blown: boolean;
  /** 이 지역의 규칙에 드는 스킬의 표시(별자리의 다음 별, 번개를 튕기는 방패, 맨 뒤에서 울릴 것). 없으면 빈 글 */
  mark(id: string): string;
  press(id: string): void;
}
/** 아래 칸: 그리기, 누르기, 꾹 누르기 */
export function flowPanel(v: PanelView) {
  const { R, kit, host, stop, hud } = v;
  const cells = [...hud.querySelectorAll<HTMLElement>('.ch-cell')];
  const tip = document.createElement('p');
  tip.className = 'ch-tip';
  tip.setAttribute('role', 'status');
  hud.append(tip);
  const drawn = new Map<Element, string>();
  const set = (el: Element, html: string) => {
    if (drawn.get(el) === html) return;
    drawn.set(el, html);
    el.innerHTML = html;
  };
  const flag = (el: Element, cls: string, on: boolean) => {
    if (el.classList.contains(cls) !== on) el.classList.toggle(cls, on);
  };
  const nameOf = (id: string) => R.forkOf(id)?.name ?? R.skill(id).name;

  /** 받아 둔 것의 붉은 칸과 차례 수 */
  function lit() {
    for (const b of cells) {
      const at = host.orders.at(b.dataset.skill!);
      if (at && !b.classList.contains('kept')) paint(b.querySelector('.red')!, 130);
      flag(b, 'kept', at > 0);
      b.setAttribute('aria-pressed', String(at > 0));
      const later = at > 0 && (v.theirs() || !host.orders.thisTurn(R, b.dataset.skill!));
      flag(b, 'later', later);
      set(b.querySelector('.ch-ord')!, later ? '다음 차례' : at && host.orders.size > 1 ? String(at) : '');
    }
  }
  /** 지역 규칙의 표시. 적의 차례에는 없다 */
  function marks() {
    const off = v.theirs() || !!R.over;
    for (const b of cells) set(b.querySelector('.ch-mark')!, off ? '' : v.mark(b.dataset.skill!));
  }
  function draw() {
    if (!holding) tell(null);
    lit();
    marks();
    const theirs = v.theirs();
    for (const b of cells) {
      const id = b.dataset.skill!;
      const k = R.skill(id);
      const h = R.s.party.find((p) => p.id === k.who)!;
      flag(b, 'no', h.hp <= 0 || (!theirs && !R.over && !R.canUse(id)));
      // 적의 차례에는 판이 이미 다음 차례라, 다 보인 뒤에 쓴다
      if (theirs && drawn.has(b.querySelector('.c')!)) continue;
      const fork = R.forkOf(id);
      const name = nameOf(id);
      const lack = theirs || R.over || h.acted || h.hp <= 0 ? 0 : Math.max(0, k.cost - R.fight!.energy);
      b.setAttribute('aria-label', name);
      flag(b, 'long', name.replace(/ /g, '').length > 5);
      set(b.querySelector('.c')!, `${kit.icon(id)}${fork ? signOf(fork.sign!, fork.fine) : ''}<b class="ch-skn">${name}</b><span class="ch-skv">${kit.numbers(id, h.boost, v.blown).main}</span><span class="cost" aria-label="기력 ${k.cost}">${v.price(k.cost, h.bound ? 1 : 0, h.sunk ? (R.rules.steps[R.s.step].sand ?? 0) : 0, lack)}</span>`);
    }
  }

  // ── 하는 일 한 줄: 꾹 누르면 싸움도 멈추고, 마우스를 올리면 글만 ──
  let told: HTMLElement | null = null;
  function tell(b: HTMLElement | null) {
    if (b === told) return;
    told = b;
    tip.classList.toggle('on', !!b);
    if (!b) return;
    const id = b.dataset.skill!;
    const n = kit.numbers(id, R.s.party.find((p) => p.id === R.skill(id).who)!.boost, v.blown);
    tip.innerHTML = `<span><b>${nameOf(id)}</b>${n.all}${n.main}${n.rest}</span><span>${host.deed(id)}</span>`;
    const [a, c] = [hud.getBoundingClientRect(), b.getBoundingClientRect()];
    const w = tip.offsetWidth;
    v.placeNote();
    tip.style.left = `${Math.round(Math.min(a.width - w - 6, Math.max(6, c.left + c.width / 2 - a.left - w / 2)))}px`;
  }
  let timer = 0;
  let holding = false;
  /** 꾹 눌렀다 뗀 것은 쓰지 않는다 */
  let swallow = false;
  const cellAt = (e: Event) => (e.target as Element).closest<HTMLElement>('.ch-cell');
  let downAt = 0;
  const release = (e?: Event) => {
    clearTimeout(timer);
    if (!holding) return;
    // 화면이 바빠 뗀 것이 늦게 왔을 뿐이면 꾹 누른 것이 아니다: 손가락이 닿고 떨어진 때로 가른다
    if (e?.type === 'pointerup' && e.timeStamp - downAt < PACE.hold) swallow = false;
    holding = false;
    tell(null);
    host.halt('hold', false);
  };
  hud.addEventListener('pointerdown', (e) => {
    swallow = false;
    downAt = e.timeStamp;
    const b = cellAt(e);
    clearTimeout(timer);
    if (!b) return;
    timer = window.setTimeout(() => {
      holding = swallow = true;
      tell(b);
      host.halt('hold', true);
    }, PACE.hold);
  }, { signal: stop });
  for (const type of ['pointerup', 'pointercancel', 'blur']) window.addEventListener(type, release, { signal: stop });
  stop.addEventListener('abort', () => release(), { once: true });
  hud.addEventListener('contextmenu', (e) => cellAt(e) && e.preventDefault(), { signal: stop });
  /** 방금 누른 칸: 마우스가 나갔다가 다시 올 때까지 글을 띄우지 않는다. 글이 기력을 가린다 */
  let shut: HTMLElement | null = null;
  hud.addEventListener('pointerover', (e) => {
    if (e.pointerType !== 'mouse' || holding) return;
    const b = cellAt(e);
    if (b !== shut) shut = null;
    tell(shut ? null : b);
  }, { signal: stop });
  hud.addEventListener('pointerleave', () => {
    shut = null;
    if (!holding) tell(null);
  }, { signal: stop });
  hud.addEventListener('click', (e) => {
    const b = cellAt(e);
    if (!b) return;
    if (swallow) return void (swallow = false);
    shut = b;
    tell(null);
    press(b);
    v.press(b.dataset.skill!);
  }, { signal: stop });

  return {
    draw,
    lit,
    marks,
    marked: (id: string) => !!cells.find((b) => b.dataset.skill === id)?.querySelector('.ch-mark:not(:empty)'),
    /** 할 수 없는 누름: 칸이 고개를 젓는다 */
    refuse: (id: string) => cells.find((b) => b.dataset.skill === id)?.animate([0, -7, 6, -4, 3, 0].map((x) => ({ translate: `${x}px 0` })), 260),
    /** 자판의 1~9 */
    nth: (n: number) => cells[n]?.dataset.skill,
    cells,
  };
}
