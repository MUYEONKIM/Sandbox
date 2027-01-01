import { cookBook } from '../net/cooking';
import { goodsKind } from '../net/goods';
import type { Entry, Goal } from '../net/quests';
import type { Economy } from './economy';
import { DEFAULT_MAP, MAPS, isMapId, type MapId, type WorkId } from './maps';

/** 부탁의 목표를 하러 가는 곳 */
export interface QuestPlace {
  name: string;
  map: MapId;
  /** 걸어서 이어지지 않으면 노동청 창에서 고르는 작업장 */
  work?: WorkId;
  /** 물고기: 자원이 아니라 낚싯대를 던져 잡는다 */
  fish?: true;
  /** 원정: 그 맵의 돌문 앞까지 */
  trip?: true;
}

/** 낚시터에서 나오지 않는 물고기 */
const FISH_MAPS: Record<string, MapId> = { horse_mackerel: 'cape', octopus: 'cape', sea: 'cape' };
const at = (map: MapId, work?: WorkId): QuestPlace => ({ name: MAPS[map].name, map, work });

function placeOf({ kind, id = '', what = '', map }: Goal, economy: Economy): QuestPlace | undefined {
  if (kind === 'visit') return isMapId(map) ? at(map) : undefined;
  // 문 앞의 안내 상자는 큰 단추와 같은 이름으로 부른다
  if (kind === 'hunt' || kind === 'run') return { name: '동료 원정', map: DEFAULT_MAP, trip: true };
  return kind === 'item' ? itemPlace(what, id, economy) : undefined;
}

/** 그 물건을 구하거나 만드는 곳 */
export function itemPlace(what: string, id: string, economy: Economy): QuestPlace | undefined {
  if (what === 'crop') return at('farm');
  if (what === 'fish') return { ...(Object.hasOwn(FISH_MAPS, id) ? at(FISH_MAPS[id]) : at('fishing', 'fishing')), fish: true };
  if (what === 'food') return at(cookBook.foods.find((food) => food.id === id)?.station === 'campfire' ? 'campfire' : 'kitchen');
  if (what === 'goods') {
    const yard = goodsKind(id);
    return yard === 'ranch' || yard === 'orchard' ? at(yard) : undefined;
  }
  const work = what === 'stash' ? economy.workplace(economy.lootItem(id)?.workplace ?? '')?.id : undefined;
  return work && at(work, work);
}

/** 아직 안 한 첫째 목표. 다 했으면 없다 */
export const questGoal = (quest: Entry) => (quest.ready ? undefined : quest.goals.find((g) => g.have < g.count));

/** 첫째 목표를 하러 가는 곳. 다 했거나 정해진 곳이 없으면 없다 */
export function questPlace(quest: Entry, economy: Economy) {
  const goal = questGoal(quest);
  return goal && placeOf(goal, economy);
}
