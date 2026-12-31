import { guestTasks, guestTodos, type Hand } from '../../net/landmarkEvents';
import type { JourneyStep } from '../../net/guestJourney';

export function guestName(person: { id: string; hand?: Hand }) {
  const value = 'guestName' in person ? person.guestName
    : person.hand && 'guestName' in person.hand ? person.hand.guestName : undefined;
  return typeof value === 'string' ? value : '???';
}

export function progress(step: JourneyStep) {
  return step.goals.map(g => g.label + '\u00a0' + Math.min(g.have, g.count) + '/' + g.count).join(' · ');
}

export function destination(step: JourneyStep, walking?: JourneyStep) {
  if (walking?.id === step.id && step.kind === 'walk' && step.end) return step.end;
  return step.goals.find(g => g.have < g.count)?.target ?? step.place;
}

export function journeyText(step: JourneyStep, all = false) {
  const missing = step.goals.find(g => g.have < g.count);
  const todo = missing?.todo || step.todo;
  if (all && step.goals.length) return todo + ' · ' + progress(step);
  return missing ? todo + '\u00a0·\u00a0' + missing.have + '/' + missing.count : todo;
}

export function refreshHunt() {
  if (guestTasks.journeys.some(step => step.goals.some(g => g.kind === 'hunt'))) void guestTodos();
}
