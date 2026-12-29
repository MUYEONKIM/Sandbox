import type { SignKind } from './landmarkEvents';

const KINDS: readonly SignKind[] = ['beam', 'bell', 'window', 'ghost', 'spring', 'breath'];
export const isSignKind = (kind: unknown): kind is SignKind => KINDS.includes(kind as SignKind);
/** 랜드마크의 손님이 나타나는 모습(game/landmarkGuests/appear.ts). 모르는 사람이면 undefined */
export const guestKind = (id: string): SignKind | undefined => KINDS[Number(/^visitor_0(\d)$/.exec(id)?.[1]) - 1];
