import type { PlayContext, PlayWindow } from '../game/plays';
import { playShell } from './shell';

export function openTrack(ctx: PlayContext): PlayWindow {
  return playShell(ctx, 'track', ctx.spot.name);
}
