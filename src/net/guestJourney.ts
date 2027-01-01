import type { TripRules } from '../game/tripRules';
import type { HeartLine } from './heartScene';
import { guestTasks, guestTodos, type Act, type Hand, type Point } from './landmarkEvents';
import { supabase } from './supabase';
import type { TripRunRow } from './trip';

export interface JourneyPlace {
  map: string;
  stand?: string;
  spot?: string;
  npc?: string;
  x?: number;
  y?: number;
  gate?: 'trip' | 'mine';
}

export interface JourneyGoal {
  label: string;
  kind: 'crop' | 'food' | 'fish' | 'stash' | 'ore' | 'hunt';
  id: string;
  count: number;
  have: number;
  region?: string;
  target?: JourneyPlace;
  todo?: string;
}

export interface JourneyKey {
  id: string;
  act: number;
  step: number;
}

export interface JourneyStep extends JourneyKey {
  kind: 'fetch' | 'hunt' | 'talk' | 'hand' | 'walk' | 'fight' | 'wait' | 'view';
  line: string;
  todo: string;
  place: JourneyPlace;
  end?: JourneyPlace;
  bubbles?: Record<string, string>;
  goals: JourneyGoal[];
  ready: boolean;
  time: boolean;
  started: boolean;
  wait: HeartLine[];
  before: HeartLine[];
  after: HeartLine[];
  /** 함께 걷기에서 닿은 뒤의 말. after는 떠날 때다 */
  arrive?: HeartLine[];
  lost: HeartLine[];
  speaker?: string;
  next?: boolean;
  hand?: Hand & { pairs?: [Point, Point][]; textAt?: { x: number; y: number; w: number; size: number; ink: string } };
  view?: { scene: string; shadow?: boolean; lines: HeartLine[] };
  clear?: number;
}

export interface JourneyFight {
  land: string;
  rules: TripRules;
  absent: string;
  row: TripRunRow;
}

const args = ({ id, act, step }: JourneyKey) => ({ person: id, part: act, num: step });

export async function journeyStep(key: JourneyKey, action: 'read' | 'start' | 'finish',
  choices: Record<string, string> = {}): Promise<JourneyStep | null> {
  const { data } = await supabase.rpc('guest_journey', { ...args(key), action, choices });
  if (action === 'finish' && data) guestTasks.drop(guestTasks.journeys.find(({ id, act, step }) => id === key.id && act === key.act && step === key.step)?.line);
  if (action !== 'read' || !data) await guestTodos();
  return data ?? null;
}

export async function journeyFight(key: JourneyKey): Promise<JourneyFight | null> {
  const { data } = await supabase.rpc('guest_fight', args(key));
  return data ?? null;
}

export async function journeyMoves(fight: string, after: number, picks: readonly string[]): Promise<TripRunRow | null> {
  const { data } = await supabase.rpc('guest_moves', { fight, after, picks });
  if (data?.status === 'won' || !data) await guestTodos();
  return data ?? null;
}

export async function journeyReplay(id: string): Promise<JourneyStep[]> {
  const { data } = await supabase.rpc('guest_replay', { person: id });
  return Array.isArray(data) ? data : [];
}

export interface JourneyAct extends Act {
  site: string;
  room: string;
  todo: string;
}

export async function journeyActs(id: string): Promise<JourneyAct[]> {
  const { data } = await supabase.rpc('guest_chapters', { person: id });
  return Array.isArray(data) ? data : [];
}
