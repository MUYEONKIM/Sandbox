import { guestTasks, guestTodos, type Hand } from '../../net/landmarkEvents';
import type { JourneyStep } from '../../net/guestJourney';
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

export function refreshHunt() {
  if (guestTasks.journeys.some(step => step.goals.some(g => g.kind === 'hunt'))) void guestTodos();
}
