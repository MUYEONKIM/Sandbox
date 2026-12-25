import type { PlayContext, PlayWindow } from '../game/plays';
import { playShell } from './shell';

export function openBook(ctx: PlayContext): PlayWindow {
  return playShell(ctx, 'book', ctx.spot.name);
}
