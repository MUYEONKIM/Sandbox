import { cookBook, type Food } from '../net/cooking';
import { fishBook } from '../net/fishing';
import { goodsCount } from '../net/goods';
import type { Goal } from '../net/quests';
import type { JourneyGoal, JourneyPlace } from '../net/guestJourney';
import type { Economy } from './economy';
import { formatLeft, isCropId, landPrice, ripeAt, type CropId, type Plot } from './farm';
import { josa } from '../ui/notice';
import { goldText } from './gold';
import { itemPlace, type QuestPlace } from './questPlaces';

/**
 * 구해 오기(2026-12-31): 이야기와 부탁의 '…을 구해 오기'에서 지금 어디서 무엇을 할지 정한다.
 * 음식은 재료부터, 작물은 땅과 씨앗부터 거슬러 올라가 지금 할 수 있는 일 하나를 고른다. 여기서는 셈만 하고 걷거나 여는 것은 GameScene.errandJob이다.
 * 가진 수는 화면이 아는 지금 값을 쓴다(목록의 수는 서버에 다시 물을 때까지 늦다).
 */
export interface Want {
  kind: 'crop' | 'food' | 'fish' | 'stash' | 'ore' | 'goods';
  id: string;
  label: string;
  count: number;
  have: number;
}

/** 밭에서 할 일. plots는 그 일을 할 수 있는 칸들 */
export type FarmStep =
  | { act: 'harvest'; plots: Plot[]; name: string }
  | { act: 'plant'; plots: Plot[]; crop: CropId; name: string; cells: number }
  | { act: 'seed'; crops: { id: CropId; name: string; n: number }[] }
  | { act: 'land'; cells: number; price: string }
  | { act: 'wait' };

export type CookStep = { act: 'take' | 'start' | 'wait'; food: string; name: string; amount: number };

export interface Errand {
  kind: Exclude<Want['kind'], 'food'> | 'cook' | 'hunt';
  /** 가는 곳. 원정은 없고 target이 있다 */
  place?: QuestPlace;
  target?: JourneyPlace;
  /** 이 일로 채우는 목표 */
  goal: Goal | JourneyGoal;
  /** 지금 구하는 것들. 음식의 재료면 of가 그 음식의 이름이다 */
  wants: Want[];
  of?: string;
  /** 이때(ms)까지는 기다리는 일이다. what이 자라거나 익는 것 */
  until?: number;
  what?: string;
  farm?: FarmStep;
  cook?: CookStep;
}

export interface Stock {
  economy: Economy;
  /** 광산의 수(가방까지). 모르면 undefined */
  ore(id: string): number | undefined;
  /** 내 밭. 아직 모르면 null */
  plots: Plot[] | null;
  /** 블록이 놓여 심을 수 없는 칸 */
  blocked(plot: Plot): boolean;
}

const isWant = (kind: string | undefined): kind is Want['kind'] => ['crop', 'food', 'fish', 'stash', 'ore', 'goods'].includes(kind ?? '');

/** 그 목표를 지금 가진 수로 다시 센 것. 작물은 등급을 가리지 않는다. 물건을 구하는 목표가 아니면 서버의 수 그대로 */
function countOf(goal: Goal | JourneyGoal, { economy, ore }: Stock): number {
  const kind = goal.kind === 'item' ? (goal as Goal).what : goal.kind;
  const { id = '', have } = goal;
  return kind === 'crop' ? (isCropId(id) ? economy.cropCount(id) : have)
    : kind === 'food' ? (cookBook.loaded ? cookBook.count(id) : have)
    : kind === 'fish' ? (fishBook.get(id)?.count ?? have)
    : kind === 'stash' ? economy.stashCount(id)
    : kind === 'ore' ? (ore(id) ?? have) : have;
}

/** 아직 모자란 목표 */
function wantOf(goal: Goal | JourneyGoal, stock: Stock): Want | undefined {
  const kind = goal.kind === 'item' ? (goal as Goal).what : goal.kind;
  const { id = '', label, count, have } = goal;
  return isWant(kind) && have < count ? { kind, id, label, count, have: countOf(goal, stock) } : undefined;
}

/** 퀘스트 칸과 위쪽 한 줄이 같은 수와 말을 쓰게 하는 것. stock은 GameScene이 넣는다(광산 가방까지 센다) */
export const live = {
  stock: undefined as (() => Stock) | undefined,
  have(goal: Goal | JourneyGoal) {
    return goal.have >= goal.count || !live.stock ? goal.have : countOf(goal, live.stock());
  },
  /** 작물이 다 자랐거나 자라는 중이면 그 말. 자라는 중이면 다 자라는 때(until)도 준다. 칸은 매분 고치지 않으므로 남은 시간은 적지 않는다 */
  crop(goals: readonly (Goal | JourneyGoal)[]) {
    if (!live.stock || !goals.some((goal) => goal.have < goal.count)) return undefined;
    const errand = pickErrand(errandsOf(goals, live.stock(), false), '');
    if (errand?.kind !== 'crop') return undefined;
    const text = errand.until ? errand.what : cropLine(errand);
    return text ? { text, until: errand.until } : undefined;
  },
};

/** 작물 여럿을 한 번에: 거두기, 땅, 씨앗, 심기 차례. 모자란 만큼 다 자라는 중이면 기다린다 */
function farmStep(wants: Want[], { economy, plots, blocked }: Stock, now: number): Pick<Errand, 'farm' | 'until' | 'what'> {
  if (!plots) return {};
  const ripe = (plot: Plot) => {
    const crop = plot.crop && economy.cropInfo(plot.crop);
    return !!crop && now >= ripeAt(plot, crop);
  };
  const lacks: { id: CropId; name: string; cells: number }[] = [];
  const growing: Plot[] = [];
  for (const { id, count, have } of wants) {
    const info = isCropId(id) ? economy.cropInfo(id) : undefined;
    if (!info) continue;
    const own = plots.filter((plot) => plot.crop === id);
    const ready = own.filter(ripe);
    if (ready.length) return { farm: { act: 'harvest', plots: ready, name: info.name } };
    growing.push(...own);
    const cells = Math.ceil((count - have) / info.yield) - own.length;
    if (cells > 0) lacks.push({ id: info.id, name: info.name, cells });
  }
  const soon = (list: Plot[]) => {
    const [first] = list.map((plot) => ({ plot, at: ripeAt(plot, economy.cropInfo(plot.crop!)!) })).sort((a, b) => a.at - b.at);
    return first && { farm: { act: 'wait' } as const, until: first.at, what: `${economy.cropInfo(first.plot.crop!)!.name} 자라는 중` };
  };
  if (!lacks.length) return soon(growing) ?? {};
  const free = plots.filter((plot) => !plot.crop && !blocked(plot));
  if (!free.length) {
    const done = plots.filter(ripe);
    if (done.length) return { farm: { act: 'harvest', plots: done, name: economy.cropInfo(done[0].crop!)!.name } };
    const cost = (n: number) => economy.discounts.each('land', Array.from({ length: n }, (_, i) => landPrice(plots.length + 1 + i)));
    let cells = lacks.reduce((sum, lack) => sum + lack.cells, 0);
    while (cells > 1 && cost(cells) > economy.gold) cells--;
    const price = cost(cells);
    const busy = soon(plots.filter((plot) => plot.crop && economy.cropInfo(plot.crop)));
    // 땅을 살 골드가 없으면 심어 둔 것이 자라 칸이 빌 때까지 기다린다
    if (busy && economy.gold < price) return busy;
    return { farm: { act: 'land', cells, price: goldText(price) } };
  }
  const seeds = lacks.map(({ id, name, cells }) => ({ id, name, n: cells - economy.seedCount(id) })).filter(({ n }) => n > 0);
  if (seeds.length) return { farm: { act: 'seed', crops: seeds } };
  const [{ id, name, cells }] = lacks;
  return { farm: { act: 'plant', plots: free, crop: id, name, cells: Math.min(cells, free.length) } };
}

/** 음식 한 가지: 걸어 둔 것이 있으면 그것, 모자란 재료가 있으면 그 재료들, 다 있으면 만들기 */
function foodErrands(want: Want, goal: Errand['goal'], stock: Stock, now: number): Errand[] {
  const food = cookBook.foods.find(({ id }) => id === want.id);
  if (!food) return [];
  const { economy } = stock;
  const place = itemPlace('food', want.id, economy);
  if (!place) return [];
  const where = food.station === 'campfire' ? 'campfire' : 'kitchen';
  const pot = cookBook.at(where);
  const mine = pot?.food === want.id ? pot.count : 0;
  const left = want.count - want.have - mine;
  const list: Errand[] = [];
  const cook = (step: CookStep, until?: number) => list.push({ kind: 'cook', place, goal, wants: [want], cook: step, until, what: until ? `${step.name} 익는 중` : undefined });
  const wants = left > 0 ? lacking(food, left, stock) : [];
  const skew = cookBook.now() - now;
  if (pot) {
    const until = pot.doneAt - skew;
    const step = { food: pot.food, name: cookBook.name(pot.food), amount: pot.count };
    if (mine || !wants.length) {
      if (until > now) cook({ act: 'wait', ...step }, until);
      else cook({ act: 'take', ...step });
    }
  } else if (!wants.length) cook({ act: 'start', food: food.id, name: food.name, amount: Math.min(20, left) });
  const crops = wants.filter(({ kind }) => kind === 'crop');
  if (crops.length) list.push({ kind: 'crop', place: itemPlace('crop', '', economy), goal, wants: crops, of: food.name, ...farmStep(crops, stock, now) });
  for (const need of wants) {
    if (need.kind === 'crop') continue;
    const to = itemPlace(need.kind, need.id, economy);
    if (to) list.push({ kind: need.kind as Errand['kind'], place: to, goal, wants: [need], of: food.name });
  }
  return list;
}

/** left개를 만들 때 모자란 재료. count와 have는 모두에서 필요한 수와 가진 수 */
function lacking({ needs }: Food, left: number, { economy }: Stock): Want[] {
  return needs.flatMap(({ k, id, name, n, have }) => {
    const kind = k === 'fishgroup' ? 'fish' : k;
    if (!isWant(kind)) return [];
    const now = kind === 'crop' && isCropId(id) ? economy.cropCount(id)
      : kind === 'stash' ? economy.stashCount(id)
      : k === 'fish' ? (fishBook.get(id)?.count ?? have)
      : k === 'fishgroup' && id === 'any' ? fishBook.stock.reduce((sum, fish) => sum + fish.count, 0)
      : kind === 'goods' ? goodsCount(id) : have;
    const count = n * left;
    return now < count ? [{ kind, id, label: k === 'fishgroup' ? '물고기' : name, count, have: now }] : [];
  });
}

/** 다 모았는데 서버의 목록이 아직 예전 수인 동안인지 */
export const gathered = (goals: readonly (Goal | JourneyGoal)[], stock: Stock) => goals.every((goal) => {
  if (goal.have >= goal.count) return true;
  const want = wantOf(goal, stock);
  return !!want && want.have >= want.count;
});

export function errandsOf(goals: readonly (Goal | JourneyGoal)[], stock: Stock, inMine: boolean, now = Date.now()): Errand[] {
  const list: Errand[] = [];
  const crops: { want: Want; goal: Errand['goal'] }[] = [];
  for (const goal of goals) {
    if (goal.kind === 'hunt' && 'target' in goal && goal.have < goal.count) list.push({ kind: 'hunt', target: goal.target, goal, wants: [] });
    const want = wantOf(goal, stock);
    // 광석은 광산에서 나와야 내 것이 된다: 다 캤어도 나올 때까지 그 일이다
    if (!want || (want.have >= want.count && !(want.kind === 'ore' && inMine))) continue;
    if (want.kind === 'food') list.push(...foodErrands(want, goal, stock, now));
    else if (want.kind === 'crop') crops.push({ want, goal });
    else if (want.kind === 'ore') list.push({ kind: 'ore', place: { name: '광산', map: inMine ? 'mine' : 'quarry', work: 'quarry' }, goal, wants: [want] });
    else {
      const place = itemPlace(want.kind, want.id, stock.economy);
      if (place) list.push({ kind: want.kind, place, goal, wants: [want] });
    }
  }
  if (crops.length) {
    const wants = crops.map(({ want }) => want);
    list.push({ kind: 'crop', place: itemPlace('crop', '', stock.economy), goal: crops[0].goal, wants, ...farmStep(wants, stock, now) });
  }
  return list;
}

export const errandKey = ({ kind, place, wants }: Errand) => `${kind}:${place?.name ?? ''}:${kind === 'crop' ? '' : wants[0]?.id ?? ''}`;

/** 지금 이 맵에서 할 수 있는 것, 하러 가던 것, 할 수 있는 첫째, 그다음이 기다리는 것이다 */
export function pickErrand(list: readonly Errand[], map: string, kept?: string) {
  const at = (errand: Errand) => (errand.place?.map ?? errand.target?.map) === map;
  const free = list.filter(({ until }) => until === undefined);
  return free.find((errand) => at(errand) && errandKey(errand) === kept) ?? free.find((errand) => errandKey(errand) === kept) ?? free.find(at) ?? free[0] ?? list.find(at) ?? list[0];
}

const lack = ({ count, have }: Want) => Math.max(1, count - have);

/** 재료를 구하러 가는 한 줄: "감자 수프 재료 · 감자 2개, 양파 1개 기르기" */
export function needLine({ of, wants, kind }: Errand) {
  const verb = kind === 'crop' ? '기르기' : kind === 'fish' ? '잡기' : '구하기';
  const [first] = wants;
  const what = wants.length > 2 ? `작물 ${wants.length}가지` : kind === 'fish' ? `${first.label} ${lack(first)}마리${first.have ? ' 더' : ''}` : wants.map((want) => `${want.label} ${lack(want)}개`).join(', ');
  return `${of} 재료 · ${what} ${verb}`;
}

/** 기다리는 한 줄: "옥수수 자라는 중 · 3시간 12분" */
export const waitLine = ({ what, until }: Errand, now = Date.now()) => `${what} · ${formatLeft(until! - now)}`;

/** 밭에 다 자란 것이 있으면 거두라는 말, 자라는 중이면 남은 시간 */
export function cropLine(errand: Errand) {
  if (errand.farm?.act === 'harvest') return `${josa(errand.farm.name, '이', '가')} 다 자랐습니다 · 농장에서 거두기`;
  return errand.until ? waitLine(errand) : undefined;
}

/** 밭에서 할 일의 글과 단추 */
export function farmWords(errand: Errand): { verb: string; button: string } | undefined {
  const { farm } = errand;
  if (!farm || farm.act === 'wait') return undefined;
  if (farm.act === 'harvest') return { verb: `다 자란 ${farm.name} 거두기`, button: '거두기' };
  if (farm.act === 'plant') return { verb: `빈 밭${farm.cells > 1 ? ` ${farm.cells}칸` : ''}에 ${farm.name} 심기`, button: '심기' };
  if (farm.act === 'land') return { verb: `땅 ${farm.cells}칸 사기 · ${farm.price}`, button: '땅 사기' };
  const { crops } = farm;
  const what = crops.length > 2 ? `씨앗 ${crops.length}가지` : crops.map(({ name, n }) => `${name} 씨앗 ${n}개`).join(', ');
  return { verb: `${what} 사기`, button: '씨앗 사기' };
}
