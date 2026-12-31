import { guided, pickGuide } from '../trip/guide';
import type { Stage } from './stage';

/** 처음 한 번의 안내 셋(기기마다): 동료를 고른다, 셋 중 하나를 고른다, 싸울 사람을 바꾼다. 모양과 글은 trip/guide.ts */
export function trekGuide({ shell, signal }: Stage, id: 'hero' | 'card' | 'swap', list: () => readonly Element[], done: () => boolean) {
  if (!guided(id) && !signal.aborted) void pickGuide(shell.root, id, list, done, signal);
}
