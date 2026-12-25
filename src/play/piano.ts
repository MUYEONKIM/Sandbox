import type { PlayContext, PlayWindow } from '../game/plays';
import { playShell } from './shell';

export function openPiano(ctx: PlayContext): PlayWindow {
  return playShell(ctx, 'piano', ctx.spot.name);
}
