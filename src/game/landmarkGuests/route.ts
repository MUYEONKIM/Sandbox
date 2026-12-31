import { guestTasks, guestTodos, type Hand } from '../../net/landmarkEvents';
import type { JourneyStep } from '../../net/guestJourney';
import { quests } from '../../net/quests';
import { live } from '../errand';

export function guestName(person: { id: string; hand?: Hand }) {
  const value = 'guestName' in person ? person.guestName
    : person.hand && 'guestName' in person.hand ? person.hand.guestName : undefined;
  return typeof value === 'string' ? value : '???';
}

export function progress(step: JourneyStep) {
  return step.goals.map(g => g.label + '\u00a0' + Math.min(live.have(g), g.count) + '/' + g.count).join(' · ');
}

export const missingGoal = (step: JourneyStep) => step.goals.find(g => g.have < g.count);

export function destination(step: JourneyStep, walking?: JourneyStep) {
  if (walking?.id === step.id && step.kind === 'walk' && step.end) return step.end;
  return missingGoal(step)?.target ?? step.place;
}

/** 함께하는 걸음의 할 일에 적힌 호칭과 그 앞의 시간 안내 */
const calling = (step: JourneyStep) => step.todo.match(/^(.*?사이에 )?(?:.*에서 )?(.+?)[과와] 함께 /);

/** 이름도 호칭도 없을 때 */
export const UNNAMED = '그 사람';

/** 이름을 밝히기 전에는 할 일에 적힌 호칭 */
export function calledName(step: JourneyStep) {
  const name = guestName(step);
  return name === '???' ? calling(step)?.[2] ?? UNNAMED : name;
}

export function journeyText(step: JourneyStep, all = false, walking = step.started, returning = false) {
  if (step.kind === 'walk' && !walking) {
    // 시간 안내는 그대로 둔다.
    return (calling(step)?.[1] ?? '') + calledName(step) + (returning || step.started ? '에게 돌아가기' : '에게 가기');
  }
  const missing = missingGoal(step);
  const todo = missing?.todo || step.todo;
  if (all && step.goals.length) return todo + ' · ' + progress(step);
  return missing ? todo + '\u00a0·\u00a0' + missing.have + '/' + missing.count : todo;
}

export function journeyHunts(land: string) {
  return guestTasks.journeys.flatMap(step => step.goals
    .filter(goal => goal.kind === 'hunt' && goal.region === land)
    .map(goal => ({ step, goal })));
}

/** 부탁과 이야기의 사냥 하나 */
export interface Hunt {
  /** 적의 id. 마을 부탁은 이름만 안다 */
  id: string;
  label: string;
  have: number;
  count: number;
  /** 부탁을 다 채워 찾아갈 수 있게 된 사람 */
  to?: string;
}

/** 하는 부탁과 이야기의 사냥 모두. 다 이긴 것도 알리러 갈 때까지 남아 있다 */
export const huntsNow = (): Hunt[] => [...(quests.book?.active ?? []), ...guestTasks.journeys].flatMap(q => q.goals.filter(g => g.kind === 'hunt')
  .map(({ id, label, have, count }) => ({ id: id ?? '', label, have: Math.min(have, count), count, to: 'cast' in q && q.ready ? q.cast[q.next] : undefined })));

/** 싸움에 이겼다: 사냥이 있는 부탁과 이야기의 수를 새로 받는다. 다 받으면 끝난다 */
export function refreshHunt(): Promise<unknown> {
  return Promise.all([
    guestTasks.journeys.some(step => step.goals.some(g => g.kind === 'hunt')) && guestTodos(),
    quests.book?.active.some(q => q.goals.some(g => g.kind === 'hunt' || g.kind === 'run')) && quests.load(),
  ]);
}
