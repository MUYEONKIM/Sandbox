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
/** 부탁에 나오는 몬스터가 사는 원정 지역. 서버는 이름만 준다 */
const FOE_LANDS: Record<string, string> = {
  '독 슬라임': '평원',
  '굶주린 들개': '평원',
  '피모기 떼': '유령 늪',
  '빛비늘 뱀': '일곱 빛 들판',
  '별 갉는 벌레': '별 하늘',
  '뼈 자칼': '뼈 사막',
};

const at = (map: MapId, work?: WorkId): QuestPlace => ({ name: MAPS[map].name, map, work });

function placeOf({ kind, id = '', what = '', map, label }: Goal, economy: Economy): QuestPlace | undefined {
  if (kind === 'visit') return isMapId(map) ? at(map) : undefined;
  if (kind === 'hunt' || kind === 'run') {
    const land = kind === 'run' ? label.replace(/ (층|군주)$/, '') : FOE_LANDS[label];
    return { name: land ? `${land} 원정` : '원정', map: DEFAULT_MAP, trip: true };
  }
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
