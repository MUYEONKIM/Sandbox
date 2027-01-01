import css from './guide.css?inline';
import type { TripRun } from './run';
import { src } from './kit';
import { josa } from '../../ui/notice';

/**
 * 처음 안내(2026-12-30): 첫 전투, 첫 지도, 첫 고르기에서 기기마다 한 번. 볼 곳 하나만 밝히고 글 한 줄을 적는다.
 * 판은 건드리지 않는다: 누르는 것은 모두 사람이 하고, 여기서는 밝힌 곳 밖의 누르기를 막을 뿐이다. 할 수 없는 걸음은 건너뛴다.
 */
const KEYS = { fight: 'trip-guide-fight', brk: 'trip-guide-brk', road: 'trip-guide-road', gift: 'trip-guide-gift', pal: 'trip-guide-pal', flow: 'chapter-guide-fight', flowBrk: 'chapter-guide-brk', flowSwap: 'chapter-guide-swap', flowFly: 'chapter-guide-fly', flowLight: 'chapter-guide-light', flowBolt: 'chapter-guide-bolt', flowSign: 'chapter-guide-sign', flowComet: 'chapter-guide-comet', flowSand: 'chapter-guide-sand', flowEcho: 'chapter-guide-echo', flowDeep: 'chapter-guide-deep', flowScale: 'chapter-guide-scale', flowHeat: 'chapter-guide-heat', flowBrand: 'chapter-guide-brand', flowLeech: 'chapter-guide-leech', hero: 'trek-guide-hero', card: 'trek-guide-card', swap: 'trek-guide-swap' } as const;
export type GuideId = keyof typeof KEYS;
/** 이 기기에서 이미 보았는지. 저장소가 막힌 기기에서는 매번 나오지 않게 본 것으로 친다 */
export function guided(id: GuideId) {
  try {
    return localStorage.getItem(KEYS[id]) === '1';
  } catch {
    return true;
  }
}
function keep(ids: readonly GuideId[], seen: boolean) {
  try {
    for (const id of ids) seen ? localStorage.setItem(KEYS[id], '1') : localStorage.removeItem(KEYS[id]);
  } catch {
    // 적지 못해도 안내는 그대로 된다
  }
}
const ALL = Object.keys(KEYS) as GuideId[];
/** 창의 ? 단추에서 다시 보기를 누르면 그 창의 root에 오는 신호 */
export const GUIDE_AGAIN = 'trip-guide';

interface Step {
  /** 밝힌 곳을 누르면 그 일도 바로 된다 */
  through?: boolean;
  /** 밝힐 곳. 비면 이 걸음을 건너뛴다 */
  at: () => readonly (Element | null | undefined)[];
  text: string;
  /** 칸이 아니라 그 안에 든 것만큼만 밝힌다(넓은 화면의 기력 줄은 칸이 훨씬 길다) */
  snug?: boolean;
  /** 글이 가리지 않을 것 */
  clear?: () => readonly Element[];
  /** 아래로 더 밝힐 만큼(높이의 배). 지도의 칸은 이름이 칸 아래에 있다 */
  low?: number;
  /** 밝힌 곳에서 할 일을 마치면 넘어간다 */
  until?: () => boolean;
  /** 밝힌 곳을 대신 누르는 자판. Enter는 늘 밝힌 첫 단추를 누른다 */
  keys?: (key: string) => boolean;
}
/** 다음으로 넘기는 누르기를 받기까지: 앞에서 연달아 누르던 것이 글을 넘기지 않게 한다 */
const SETTLE_MS = 350;

/** 든 것의 테두리 */
function within(e: Element) {
  const all = document.createRange();
  all.selectNodeContents(e);
  return all;
}
/** 어둠과 구멍, 글, 화살표. stop이 끊기면 스스로 치운다 */
class Lamp {
  private readonly el = document.createElement('div');
  private readonly dark: HTMLElement;
  private readonly say: HTMLElement;
  private readonly arrow: HTMLElement;
  private readonly ends = new AbortController();
  private step: Step | null = null;
  private open: (ok: boolean) => void = () => undefined;
  private since = 0;
  private frame = 0;
  private drawn = '';
  /** 막는 중: 밝힌 곳이 없어도(움직임을 기다리는 동안) 누르기를 받지 않는다 */
  private shut = true;

  constructor(
    private readonly root: ShadowRoot,
    id: GuideId,
    stop: AbortSignal,
  ) {
    this.el.className = 'tutor';
    this.el.style.setProperty('--lamp-arrow', `url(${new URL(src('lamp-arrow'), location.href).href})`);
    this.el.innerHTML = `<i class="tutor-dark"></i><b class="tutor-say" role="status"></b><span class="tutor-arrow"><i></i></span><button type="button" class="tutor-quit">안내 그만 보기</button>`;
    const style = document.createElement('style');
    style.textContent = css;
    this.el.append(style);
    [this.dark, this.say, this.arrow] = [...this.el.children] as HTMLElement[];
    this.el.querySelector('button')!.onclick = () => {
      keep(ALL, true);
      this.close();
    };
    root.append(this.el);
    stop.addEventListener('abort', () => this.close(), { once: true });
    if (stop.aborted) this.close();
    const signal = this.ends.signal;
    for (const type of ['pointerdown', 'click'] as const) root.addEventListener(type, (e) => this.touch(e), { capture: true, signal });
    root.addEventListener('trip-key', (e) => this.key(e), { capture: true, signal });
    this.id = id;
    this.el.dataset.id = id;
  }
  private readonly id: GuideId;
  get closed() {
    return this.ends.signal.aborted;
  }
  get signal() {
    return this.ends.signal;
  }
  private targets() {
    return (this.step?.at() ?? []).filter((e): e is Element => !!e?.isConnected);
  }
  private touch(e: Event) {
    const path = e.composedPath();
    if (path.includes(this.el) || (!this.step && !this.shut)) return;
    if (this.step?.until && this.targets().some((t) => path.includes(t))) return;
    if (this.step?.through && this.targets().some((t) => path.includes(t))) {
      if (e.type === 'click') this.finish(true);
      return;
    }
    e.stopImmediatePropagation();
    e.preventDefault();
    if (e.type === 'click') this.next();
  }
  private next() {
    if (!this.step) return;
    if (this.step.until || this.step.through) {
      for (const el of this.targets()) el.animate([{}, { filter: 'brightness(2) drop-shadow(0 0 8px #ffcd6e)', offset: .35 }, {}], 380);
      return;
    }
    if (performance.now() - this.since > SETTLE_MS) this.finish(true);
  }
  private key(event: Event) {
    if (!this.step && !this.shut) return;
    const e = (event as CustomEvent<KeyboardEvent>).detail;
    if (this.step?.until && this.step.keys?.(e.key)) return;
    event.stopImmediatePropagation();
    // 그만 보기 단추에 있으면 그 단추가 눌리게 둔다
    if (this.root.activeElement?.classList.contains('tutor-quit') && (e.key === 'Enter' || e.key === ' ')) return;
    if (e.key !== 'Tab') e.preventDefault();
    if (e.repeat || (e.key !== 'Enter' && e.key !== ' ')) return;
    if (!this.step?.until && !this.step?.through) return this.next();
    const b = this.targets()[0];
    if (e.key === 'Enter') (b?.closest('button') as HTMLElement | null)?.click();
  }
  private finish(ok: boolean) {
    const done = this.open;
    this.step = null;
    this.open = () => undefined;
    cancelAnimationFrame(this.frame);
    this.el.classList.remove('lit');
    done(ok);
  }
  /** 한 걸음을 보인다. 넘어가면 참, 밝힐 것이 없거나 안내가 끝났으면 거짓 */
  show(step: Step): Promise<boolean> {
    if (this.closed) return Promise.resolve(false);
    this.step = step;
    if (!this.targets().length) {
      this.step = null;
      return Promise.resolve(false);
    }
    this.since = performance.now();
    this.drawn = '';
    this.say.textContent = step.text;
    this.el.classList.toggle('press', !!step.until || !!step.through);
    this.el.classList.toggle('next', !step.until && !step.through);
    this.el.classList.add('lit');
    return new Promise((r) => {
      this.open = r;
      this.follow();
    });
  }
  /** 밝힌 곳을 따라간다. 자리가 바뀐 때에만 다시 그린다 */
  private follow() {
    const { step } = this;
    if (!step) return;
    if (step.until?.()) return this.finish(true);
    const list = this.targets();
    if (!list.length) return this.finish(false);
    this.frame = requestAnimationFrame(() => this.follow());
    const o = this.el.getBoundingClientRect();
    const all = list.map((e) => (step.snug ? within(e) : e).getBoundingClientRect()).map((r) => [r.left - o.left, r.top - o.top, r.right - o.left, r.bottom - o.top].map(Math.round));
    const now = `${o.width},${o.height},${all.join()}`;
    if (now === this.drawn) return;
    this.drawn = now;
    this.draw(all, o.width, o.height);
  }
  private draw(all: number[][], W: number, H: number) {
    // 고르기는 카드마다 뚫지 않고 온 폭을 한 띠로 밝힌다: 붓 자국이 카드 끝에 적힌 숫자를 덮는다
    const band = this.id === 'gift';
    const holes = all.map(([l, t, r, b]) => {
      const [w, h] = [r - l, b - t];
      const [px, py] = band ? [0, 8] : [Math.max(10, w * (this.id === 'swap' ? 0.22 : 0.07)), Math.max(10, h * (w > h * 1.7 ? 0.13 : 0.2))];
      return { x: l - px, y: t - py, w: w + px * 2, h: h * (1 + (this.step?.low ?? 0)) + py * 2 };
    });
    const top = Math.min(...holes.map((q) => q.y));
    const bottom = Math.max(...holes.map((q) => q.y + q.h));
    const url = (n: string) => `url(${new URL(src(n), location.href).href})`;
    // 구멍마다 한 겹, 맨 아래에 온 화면 한 겹. 겹치는 곳만 빼면 구멍이 남는다
    const css1: Record<string, string> = band
      ? { 'mask-image': `linear-gradient(#000 ${top - 22}px, transparent ${top}px, transparent ${bottom}px, #000 ${bottom + 22}px)`, 'mask-position': '0 0', 'mask-size': '100% 100%', 'mask-repeat': 'no-repeat' }
      : {
          'mask-image': [...holes.map((q) => url(q.w > q.h * 1.7 ? 'lamp-wide' : 'lamp-round')), 'linear-gradient(#000, #000)'].join(),
          'mask-position': [...holes.map((q) => `${q.x}px ${q.y}px`), '0 0'].join(),
          'mask-size': [...holes.map((q) => `${q.w}px ${q.h}px`), '100% 100%'].join(),
          'mask-repeat': 'no-repeat',
        };
    for (const k in css1) for (const pre of ['-webkit-', '']) this.dark.style.setProperty(pre + k, css1[k]);
    this.dark.style.setProperty('-webkit-mask-composite', 'xor');
    this.dark.style.setProperty('mask-composite', 'exclude');
    // 글은 밝힌 곳의 위나 아래, 넓은 쪽에 놓는다
    const press = !!this.step?.until || !!this.step?.through;
    const [aw, ah] = [this.arrow.offsetWidth, this.arrow.offsetHeight];
    const [w, h] = [this.say.offsetWidth, this.say.offsetHeight];
    const up = top > H - bottom;
    // 화살표는 글 쪽 끝의 것을 가리킨다: 위아래로 쌓인 칸에서 첫 칸을 가리키면 다음 칸을 가린다
    const first = holes.find((q) => (up ? q.y < top + 12 : q.y + q.h > bottom - 12))!;
    const ax = Math.min(W - aw - 6, Math.max(6, first.x + first.w / 2 - aw / 2));
    // 밝은 테두리 안의 실제 단추에 화살촉이 닿도록 한다.
    const [, t, , b] = all[holes.indexOf(first)];
    const inset = Math.min(ah * 0.42, (b - t) / 2);
    const ay = up ? t + inset - ah : b - inset;
    this.arrow.style.transform = `translate(${ax}px, ${ay}px)${up ? '' : ' rotate(180deg)'}`;
    const x = Math.min(W - w - 16, Math.max(16, (holes.length > 1 ? (Math.min(...holes.map((q) => q.x)) + Math.max(...holes.map((q) => q.x + q.w))) / 2 : first.x + first.w / 2) - w / 2));
    // 위가 모자라면 화면 위 끝이나, 그만 보기 단추와 겹치면 그 아래까지만 올라간다
    const quit = this.el.querySelector<HTMLElement>('.tutor-quit')!;
    const under = x < quit.offsetLeft + quit.offsetWidth + 8 ? 54 : 8;
    const at = (gap: number) => (up ? Math.max(under, top - gap - h) : Math.min(H - h - 12, bottom + gap));
    let y = at(press ? ah + 14 : 14);
    // 칸이 화면에 꽉 차 놓을 데가 없거나 글과 겹치면(휴대폰의 고르기) 화살표를 두지 않는다
    const full = press && (up ? ay < y + h : ay + ah > y);
    if (full) y = at(14);
    this.arrow.style.opacity = full ? '0' : '';
    // 옆 적의 할 일을 가리면 그 너머로 비킨다
    const o = this.el.getBoundingClientRect();
    for (const e of this.step?.clear?.() ?? []) {
      const r = e.getBoundingClientRect();
      const [l, t, b] = [r.left - o.left, r.top - o.top, r.bottom - o.top];
      if (r.width && x < l + r.width && x + w > l && y < b && y + h > t) y = up ? Math.max(8, t - h - 10) : Math.min(H - h - 12, b + 10);
    }
    this.say.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
  }
  /** 움직임을 기다리는 동안 누르기를 받을지 */
  hold(on: boolean) {
    this.shut = on;
  }
  /** ok가 참이 될 때까지. 안내가 끝나면 거짓 */
  async wait(ok: () => boolean) {
    while (!this.closed) {
      if (ok()) return true;
      await new Promise((r) => setTimeout(r, 60));
    }
    return false;
  }
  /** 끝까지 보았다 */
  done() {
    if (!this.closed) keep([this.id], true);
    this.close();
  }
  close() {
    if (this.closed) return;
    this.ends.abort();
    this.finish(false);
    this.el.remove();
  }
}

/** 고르는 안내의 글. hero, card, swap은 깊은 원정(play/trek)의 것이다 */
const PICKS = { road: '줄로 이어진 칸으로 갑니다.', gift: '하나를 고릅니다. 이번 원정이 끝날 때까지 갑니다.', hero: '함께 떠날 한 사람을 고릅니다.', card: '셋 중 하나를 고릅니다.', swap: '쉬는 사람을 누르고, 바꿀 사람을 누르면 자리가 바뀝니다.' };
/** 지도와 고르기: 고를 수 있는 것만 밝히고, 고르면 끝난다 */
export async function pickGuide(root: ShadowRoot, id: keyof typeof PICKS, list: () => readonly Element[], picked: () => boolean, stop: AbortSignal) {
  if (guided(id)) return;
  const text = PICKS[id];
  const lamp = new Lamp(root, id, stop);
  if (await lamp.show({ at: list, text, low: id === 'road' ? 0.26 : 0, until: picked, keys: (k) => /^(Arrow(Left|Right)|Enter)$/.test(k) })) lamp.done();
  else lamp.close();
}

/** 길동무와 처음 떠난 첫 지도: 글 없이 단추만 한 번 비춘다 */
export async function palGuide(root: ShadowRoot, button: Element, stop: AbortSignal) {
  if (guided('pal')) return;
  const lamp = new Lamp(root, 'pal', stop);
  if (await lamp.show({ at: () => [button], text: '', through: true })) lamp.done();
  else lamp.close();
}
/** 주황 눈금이 처음 보일 때 */
export async function breakGuide(root: ShadowRoot, row: Element, stop: AbortSignal, id: 'brk' | 'flowBrk' = 'brk') {
  if (guided(id)) return;
  const lamp = new Lamp(root, id, stop);
  if (await lamp.show({ at: () => [row], text: '이 눈금을 모두 없애면 휘청하고, 큰 공격이 멈춥니다.' })) lamp.done();
  else lamp.close();
}
/** 싸움과 싸움 사이에 처음 섰을 때(챕터 원정): 자리를 바꿀 수 있는 두 사람 */
export async function swapGuide(root: ShadowRoot, two: () => readonly Element[], stop: AbortSignal) {
  if (guided('flowSwap')) return;
  const lamp = new Lamp(root, 'flowSwap', stop);
  if (await lamp.show({ at: two, text: '두 사람을 차례로 누르면 자리가 바뀝니다.', through: true })) lamp.done();
  else lamp.close();
}
/** 스스로 흘러가는 싸움의 첫 안내(챕터 원정, 2027-01-01): 적의 예고와 스킬 칸, 둘뿐이다 */
export async function flowGuide(root: ShadowRoot, plan: Element | null, cells: readonly Element[], stop: AbortSignal) {
  const lamp = new Lamp(root, 'flow', stop);
  if (plan) await lamp.show({ at: () => [plan], text: '이번 차례에 받을 공격입니다.' });
  if (await lamp.show({ at: () => cells, text: '스킬을 누르면 바로 씁니다. 누르지 않으면 스스로 싸웁니다.', through: true })) lamp.done();
  else lamp.close();
}
export type LandGuide = 'flowFly' | 'flowLight' | 'flowBolt' | 'flowSign' | 'flowComet' | 'flowSand' | 'flowEcho' | 'flowDeep' | 'flowScale' | 'flowHeat' | 'flowBrand' | 'flowLeech';
export type LandStep = Pick<Step, 'at' | 'text'>;
/** 지역의 규칙이 처음 보일 때(챕터 원정). 밝힌 곳을 누르면 그 일도 바로 된다 */
export async function landGuide(root: ShadowRoot, id: LandGuide, steps: readonly LandStep[], stop: AbortSignal) {
  const lamp = new Lamp(root, id, stop);
  let shown = false;
  // 앞 걸음은 설명, 마지막 걸음만 직접 눌러 본다.
  for (const step of steps) shown = (await lamp.show({ ...step, through: step === steps.at(-1) })) || shown;
  if (shown) lamp.done();
  else lamp.close();
}
/** 전투 화면이 안내에 보여 주는 것(fight.ts) */
export interface FightView {
  R: TripRun;
  root: ShadowRoot;
  stop: AbortSignal;
  /** 지금 누를 수 있는지(움직임도 적의 차례도 아니다) */
  still(): boolean;
  /** 고른 사람 */
  cur(): string;
  pick(id: string): void;
  canMove(id: string): boolean;
  /** 받을 사람을 고르는 중이면 그 사람 */
  asking(): string | undefined;
  skills(id: string): readonly string[];
  name(id: string): string;
  plan(i: number): Element;
  /** 그 적이 노리는 사람 */
  aim(i: number): string;
  mate(id: string): Element;
  /** 얼굴 위의 붉은 수. 없으면 0 */
  sore(id: string): number;
  energy: Element;
  cmds: readonly HTMLElement[];
  end: Element;
}
const TIMES = ['', '', '두', '세', '네', '다섯', '여섯'];

/** 적의 할 일 한 줄. 수는 화면에 보이는 것과 같다 */
function planText(v: FightView, i: number) {
  const f = v.R.fight!.foes[i];
  const m = v.R.moveOf(f);
  const [, n, hits] = /^(\d+)(?:×(\d+))?/.exec([...v.plan(i).querySelectorAll('b')].map((b) => b.textContent!.trim()).find((t) => /^\d/.test(t)) ?? '') ?? [];
  if (!n || !['hit', 'big', 'all'].includes(m.t)) return '적이 이번에 할 일입니다.';
  const whom = m.t === 'all' ? '모두를' : josa(v.name(v.aim(i)), '을', '를');
  return `적이 이번에 할 일입니다. ${whom} ${+hits > 1 ? `${n}씩 ${TIMES[+hits] ?? hits} 번 때립니다.` : `${n}만큼 때립니다.`}`;
}

/** 첫 전투의 안내. 시작하면 바로 누르기를 막고, 판이 멎으면 첫 걸음을 보인다 */
export function fightGuide(v: FightView, delay = 0): { close(): void } {
  const lamp = new Lamp(v.root, 'fight', v.stop);
  const { R } = v;
  const people = () => R.s.party.map((p) => p.id);
  const over = () => !!R.over || !R.fight;
  const still = () => lamp.wait(() => over() || v.still());
  const movable = () => people().filter(v.canMove);
  const usable = (id: string) => v.skills(id).filter((k) => R.canUse(k));
  const cmd = (k: string) => v.cmds[v.skills(v.cur()).indexOf(k)];
  const moved = () => R.s.party.filter((p) => p.acted).length;
  /** 그 사람을 고른 채로 기술 하나를 쓰게 한다. 썼으면 참 */
  const use = async (k: string, text: string) => {
    const was = moved();
    const turn = R.fight!.turn;
    const used = () => over() || moved() !== was || R.fight!.turn !== turn;
    // 받을 사람을 골라야 하는 기술은 명령, 얼굴 차례로 밝힌다
    const ok = await lamp.show({ at: () => [v.asking() ? v.mate(v.asking()!) : cmd(k)], text, until: used, keys: (key) => key === String(v.skills(v.cur()).indexOf(k) + 1) });
    return ok && (await still());
  };
  const run = async () => {
    await new Promise((r) => setTimeout(r, delay));
    if (!(await still()) || over()) return;
    // 도중에 차례가 넘어가면(세 사람이 다 움직인 뒤의 다시 보기) 남은 걸음을 건너뛰고 ⑧로 간다
    const round = R.fight!.turn;
    const same = () => !over() && R.fight!.turn === round;
    // ① 적의 할 일
    const alive = R.fight!.foes.flatMap((f, i) => (f.hp > 0 && !f.broken ? [i] : []));
    const foe = alive.find((i) => ['hit', 'big', 'all'].includes(R.moveOf(R.fight!.foes[i]).t)) ?? alive[0];
    if (foe !== undefined && v.plan(foe).childElementCount) await lamp.show({ at: () => [v.plan(foe)], text: planText(v, foe), clear: () => alive.filter((i) => i !== foe).map(v.plan) });
    // ② 이대로 두면 받을 피해
    const sore = () => people().filter((id) => v.sore(id));
    if (sore().length) await lamp.show({ at: () => sore().map(v.mate), text: '그대로 두면 이만큼 다칩니다.' });
    // ③ 기력
    await lamp.show({ at: () => [v.energy], snug: true, text: '기술을 쓰는 힘입니다. 차례마다 다시 찹니다.' });
    // ④ 공격: 고른 사람부터, 기력을 가장 적게 쓰는 것
    const hits = (id: string) =>
      usable(id)
        .filter((k) => R.skill(k).dmg && /^(foe|foes|random)$/.test(R.skill(k).to))
        .sort((a, b) => R.skill(a).cost - R.skill(b).cost);
    const first = [v.cur(), ...movable()].find((id) => v.canMove(id) && hits(id).length);
    if (first) {
      if (v.cur() !== first) v.pick(first);
      await use(hits(first)[0], '눌러서 때려 보세요.');
    }
    if (over()) return;
    // ⑤ 다음 사람. 방패를 드는 사람이 있으면 그 사람부터
    const guards = (id: string) => usable(id).filter((k) => R.skill(k).shield).sort((a, b) => +(R.skill(a).to === 'ally') - +(R.skill(b).to === 'ally'));
    const nextOne = [v.cur(), ...movable()].filter(v.canMove);
    const second = nextOne.find((id) => guards(id).length) ?? nextOne[0];
    if (same() && second && R.s.party.some((p) => p.acted)) {
      const text = `한 사람은 한 차례에 한 번 움직입니다. 이번에는 ${v.name(second)}입니다.`;
      if (v.cur() === second) await lamp.show({ at: () => [v.mate(second)], text });
      else await lamp.show({ at: () => [v.mate(second)], text, until: () => v.cur() === second });
    }
    // ⑥ 방어와 줄어든 수
    if (same() && second && v.cur() === second && guards(second).length) {
      const was = new Map(people().map((id) => [id, v.sore(id)]));
      await use(guards(second)[0], '방패가 피해를 대신 받습니다.');
      if (over()) return;
      const less = people().filter((id) => v.sore(id) < was.get(id)!);
      if (same() && less.length) await lamp.show({ at: () => less.map(v.mate), text: '받을 피해가 줄었습니다.' });
    }
    // ⑦ 남은 기력으로 하나 더
    if (same() && movable().length && R.s.party.some((p) => p.acted)) {
      if (!v.canMove(v.cur())) v.pick(movable()[0]);
      const was = moved();
      await lamp.show({
        at: () => (v.asking() ? people().filter((id) => R.s.party.find((p) => p.id === id)!.hp > 0).map(v.mate) : v.cmds.filter((b) => !b.classList.contains('no'))),
        text: '남은 기력으로 하나 더 고르세요.',
        until: () => !same() || moved() !== was,
        keys: (k) => /^([1-4]|Tab)$/.test(k),
      });
    }
    lamp.hold(false);
    if (!(await still()) || over()) return;
    // 아이템이 남아 차례가 저절로 넘어가지 않을 때
    if (same() && !movable().length) await lamp.show({ at: () => [v.end], text: '차례를 마치면 적이 움직입니다.', until: () => !same() || !v.still(), keys: (k) => k === ' ' });
    // ⑧ 적의 움직임을 다 보고 새 차례에
    if (!(await lamp.wait(() => over() || (!same() && v.still()))) || over()) return;
    await lamp.show({ at: () => [v.energy], snug: true, text: '기력이 다시 찼습니다.' });
  };
  void run().then(
    () => lamp.done(),
    () => lamp.close(),
  );
  return lamp;
}
/** 다시 보기: 지도와 고르기의 안내도 다음에 한 번 더 나온다 */
export const forgetGuides = () => keep(ALL, false);
