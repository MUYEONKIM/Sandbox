import type { SignKind } from './landmarkEvents';

const KINDS: readonly SignKind[] = ['beam', 'bell', 'window', 'ghost', 'spring', 'breath', 'v07', 'v08', 'v09', 'v10', 'v11', 'v12', 'v13'];
export const isSignKind = (kind: unknown): kind is SignKind => KINDS.includes(kind as SignKind);
/** 랜드마크의 손님이 나타나는 모습(game/landmarkGuests/appear.ts). 모르는 사람이면 undefined */
export const guestKind = (id: string): SignKind | undefined => KINDS[Number(/^visitor_(\d{2})$/.exec(id)?.[1]) - 1];
