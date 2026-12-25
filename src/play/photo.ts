import type { PlayContext, PlayWindow } from '../game/plays';
import { playShell } from './shell';

export function openPhoto(ctx: PlayContext): PlayWindow {
  return playShell(ctx, 'photo', ctx.spot.name);
}
