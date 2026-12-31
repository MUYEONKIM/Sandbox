import { arrival, arrived } from '../trip/letters';
import type { Stage } from './stage';

/** 이 판에서 만난 사람이 걸어 들어오는 장면(trip/letters.ts). 한 사람에 한 번이고, 볼 것이 없으면 false */
export async function meet({ trek, R }: Stage, el: HTMLElement) {
  const { id, joined, owned } = trek.r;
  const who = joined.at(-1);
  const key = `${id}:${joined.length}`;
  if (!who || arrived(key)) return false;
  await arrival(el, key, [{ id: who, name: owned[who]?.name ?? '' }], 0, R);
  return true;
}
