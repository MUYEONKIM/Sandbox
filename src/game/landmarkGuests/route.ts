import { guestTasks, guestTodos } from '../../net/landmarkEvents';
import type { JourneyStep } from '../../net/guestJourney';

export function progress(step: JourneyStep) {
  return step.goals.map(g => g.label + ' ' + Math.min(g.have, g.count) + '/' + g.count).join(' · ');
}

export function destination(step: JourneyStep, walking?: JourneyStep) {
  if (walking?.id === step.id && step.kind === 'walk' && step.end) return step.end;
  return step.goals.find(g => g.have < g.count)?.target ?? step.place;
}

export function journeyText(step: JourneyStep) {
  const missing = step.goals.find(g => g.have < g.count);
  const todo = missing?.todo || step.todo;
  return step.goals.length ? todo + ' · ' + progress(step) : todo;
}

export function refreshHunt() {
  if (guestTasks.journeys.some(step => step.goals.some(g => g.kind === 'hunt'))) void guestTodos();
}
