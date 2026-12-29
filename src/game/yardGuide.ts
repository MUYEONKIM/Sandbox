import type { Hall } from '../net/ranch';
import type { Grove } from '../net/orchard';
import { element } from '../ui/dom';
import '../ui/yard.css';

/**
 * 처음 한 바퀴(2026-12-29): 지금 할 일 하나. 서버의 상태만 보고 정하므로 도중에 나갔다 와도 이어진다. 한 번 팔고 나면(taught) 늘 비어 있다.
 * target이 가리키는 것 위에 화살표가 선다(todoMarks.ts guide).
 */
export interface YardStep<T extends string> {
  title: string;
  line: string;
  target: T;
}

/** 보리, 빈 구역, 여물통, 물통, 동물 */
export type RanchTarget = 'keeper' | 'sector' | 'trough' | 'water' | 'animal';
/** 다래, 빈 땅, 빈 자리, 나무 */
export type OrchardTarget = 'keeper' | 'lot' | 'slot' | 'tree';

const due = (at: string | null | undefined, now: number) => !!at && Date.parse(at) <= now;

/** met: 보리의 첫 이야기를 보았는지. 구역이 있으면 본 것이다 */
export function ranchGuide(state: Hall | null | undefined, now: number, met: boolean): YardStep<RanchTarget> | null {
  if (!state || state.me.taught) return null;
  const step = (line: string, target: RanchTarget) => ({ title: '목장', line, target });
  const mine = state.sectors.find((s) => s.mine);
  if (!mine) return met ? step('빈 구역 고르기', 'sector') : step('보리와 이야기하기', 'keeper');
  if (state.stock.goods.some((g) => g.count > 0 && state.shop.species.some((s) => s.good === g.item))) {
    const good = state.stock.goods.find((g) => g.count > 0 && state.shop.species.some((s) => s.good === g.item))!.item;
    return step(`보리에게 ${state.stock.catalog.find((c) => c.id === good)?.label ?? '달걀'} 팔기`, 'keeper');
  }
  const pet = mine.animals[0];
  if (!pet) return null;
  const feed = () => (state.me.feed < (state.shop.species.find((s) => s.id === pet.species)?.ration ?? 1) ? step('보리에게 사료 사기', 'keeper') : step('사료 주기', 'trough'));
  // 돌보기는 저마다 한 번이면 된다: 셋을 다 한 뒤에는 여섯 시간이 지나 또 할 수 있게 되어도 되돌아가지 않는다.
  if (pet.bonus < 3) {
    if (due(pet.feedAt, now)) return feed();
    if (due(pet.waterAt, now)) return step('물 주기', 'water');
    if (due(pet.petAt, now)) return step('닭 쓰다듬기', 'animal');
  }
  if (due(pet.readyAt, now)) return step('달걀 거두기', 'animal');
  if (due(pet.feedAt, now)) return feed();
  return null;
}

export function orchardGuide(state: Grove | null | undefined, now: number): YardStep<OrchardTarget> | null {
  if (!state || state.me.taught) return null;
  const step = (line: string, target: OrchardTarget) => ({ title: '과수원', line, target });
  const label = (kind: string) => state.shop.kinds.find((k) => k.id === kind)?.label ?? '사과';
  if (!state.me.started) return step('다래와 이야기하기', 'keeper');
  const fruit = state.stock.goods.find((g) => g.count > 0 && state.shop.kinds.some((k) => k.id === g.item));
  if (fruit) return step(`다래에게 ${label(fruit.item)} 팔기`, 'keeper');
  if (!state.me.lots.length) return step('빈 땅 고르기', 'lot');
  const trees = state.lots.filter((l) => l.mine).flatMap((l) => l.trees).filter((t) => t.picked < 5);
  if (!trees.length) return Object.values(state.bag).some((n) => n > 0) ? step('사과나무 심기', 'slot') : step('다래에게 묘목 사기', 'keeper');
  const ripe = trees.find((t) => due(t.grown, now) && due(t.ripe, now));
  if (ripe) return step(`${label(ripe.kind)} 거두기`, 'tree');
  const young = trees.filter((t) => !due(t.grown, now));
  if (young.some((t) => due(t.waterAt, now))) return step('물 주기', 'tree');
  if (state.me.soil > 0 && young.some((t) => due(t.soilAt, now))) return step('거름 주기', 'tree');
  return null;
}

let row: HTMLElement | null = null;
let shown = '';

/** 작은 지도 아래에 지금 할 일 한 줄을 올린다. 없으면(null) 지운다. 퀘스트 줄이 다시 그려져도 남게 그 위에 따로 선다. */
export function showYardStep(step: { title: string; line: string } | null) {
  const key = step ? step.title + '\n' + step.line : '';
  if (key === shown) return;
  shown = key;
  row?.remove();
  row = null;
  if (!step) return;
  const map = document.querySelector<HTMLElement>('#hud .minimap');
  if (!map?.parentElement) return;
  row = element('q-strip yard-guide', map.parentElement);
  map.after(row);
  const line = element('q-row', row);
  element('q-name', line).textContent = step.title;
  element('q-count', line).textContent = step.line;
}
