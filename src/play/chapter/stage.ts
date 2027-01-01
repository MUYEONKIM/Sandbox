import type { Hunt } from '../../game/landmarkGuests/route';
import type { HeartScene } from '../../net/heartScene';
import type { TripShell } from '../trip/shell';
import type { Page as TrekPage } from '../trek/stage';
import type { At, Saga } from './client';

export { calm, click, failText, pageOf, wait } from '../trek/stage';

export type Page = TrekPage;

/** 판이 없을 때의 화면 */
export type Place = 'book' | 'mate' | 'team' | 'tales';
/** 화면이 창에서 쓰는 것(창은 window.ts) */
export interface Stage {
  readonly saga: Saga;
  readonly shell: TripShell;
  /** 싸움을 멈추는 까닭들(설명, 물음, 안내, 가려진 탭). 바뀌면 shell.root에 TRIP_HALT를 보낸다 */
  readonly halts: ReadonlySet<string>;
  halt(why: string, on: boolean): void;
  /** 이 화면이 치워지면 끊긴다 */
  readonly signal: AbortSignal;
  /** 서버에 부탁하는 동안 누르기를 막는다. 거절되면 알리고 false */
  ask(work: () => Promise<unknown>): Promise<boolean>;
  /** 이만큼 동안 누르기를 받지 않는다 */
  hold(ms: number): void;
  /** 지금 판의 화면으로(판이 없으면 to) */
  next(to?: Place, who?: string): void;
  say(text: string, ms?: number): void;
  /** 남아 있는 사냥 부탁의 적이 나오는 에피소드 */
  asked(): readonly At[];
  /** 이 싸움들에 나오는 부탁의 적. 같은 적은 가장 많이 남은 것 하나 */
  hunts(fights: readonly (readonly string[])[]): readonly Hunt[];
  /** 이야기 한 편을 지금의 이야기 창으로. 닫았으면 null */
  tell(scene: HeartScene): Promise<Record<string, string> | null>;
  /** 갈림길 원정으로 */
  crossroads(): void;
  close(): void;
}
