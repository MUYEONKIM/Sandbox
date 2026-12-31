import { guestTasks, guestTodos, type Hand } from '../../net/landmarkEvents';
import type { JourneyStep } from '../../net/guestJourney';
import { isMapId, MAPS, type WorkId } from '../maps';
import type { QuestPlace } from '../questPlaces';

export function guestName(person: { id: string; hand?: Hand }) {
  const value = 'guestName' in person ? person.guestName
    : person.hand && 'guestName' in person.hand ? person.hand.guestName : undefined;
  return typeof value === 'string' ? value : '???';
}

export function progress(step: JourneyStep) {
  return step.goals.map(g => g.label + '\u00a0' + Math.min(g.have, g.count) + '/' + g.count).join(' · ');
}

export const missingGoal = (step: JourneyStep) => step.goals.find(g => g.have < g.count);

/** 일감이 있는 곳만 부탁과 같은 안내를 쓴다. 입구까지 가는 걸음은 따로 둔다. */
export function journeyWork(step: JourneyStep): QuestPlace | undefined {
  const goal = missingGoal(step);
  const target = goal?.target;
  if (!target || target.gate || !isMapId(target.map) || (goal.kind !== 'stash' && goal.kind !== 'fish')) return;
  const { map } = target;
  const work = MAPS[map].work ? map as WorkId : undefined;
  if (!work && goal.kind !== 'fish') return;
  return { map, name: MAPS[map].name, work, fish: goal.kind === 'fish' ? true : undefined };
}

export function destination(step: JourneyStep, walking?: JourneyStep) {
  if (walking?.id === step.id && step.kind === 'walk' && step.end) return step.end;
  return missingGoal(step)?.target ?? step.place;
}

export function journeyText(step: JourneyStep, all = false, walking = step.started, returning = false) {
  if (step.kind === 'walk' && !walking) {
    // 이름을 밝히기 전에는 할 일에 적힌 호칭을 쓰고, 시간 안내는 그대로 둔다.
    const match = step.todo.match(/^(.*?사이에 )?(.+?)[과와] 함께 /);
    const name = guestName(step);
    return (match?.[1] ?? '') + (name === '???' ? match?.[2] ?? '그 사람' : name) + (returning || step.started ? '에게 돌아가기' : '에게 가기');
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
