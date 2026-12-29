import type { SpriteName } from '../art/sprites';
import { TRIP_ART } from '../play/trip/art';
import type { NpcSpec } from './npcs';

/**
 * 지역에서 만나는 동료 열넷과 랜드마크의 손님의 도트(2026-12-29). public/sprites/npc/<id>.png는 언덕 NPC와 같은 꼴(110×40, 0·1 서기, 2·3·4 짧은 동작)이다.
 * 정해 둔 맵 자리가 없어 자리는 비워 두고, 야영지(tripCamp.ts)와 같이 다니기(npcBody.ts)가 그림만 빌려 쓴다. 이름은 DB에서 온다.
 */
export const FOLK_NPCS: readonly NpcSpec[] = [...TRIP_ART.folk, ...TRIP_ART.guests].map((id) => ({
  id, name: '', x: 0, y: 0, face: '+x', row: 0, sheet: `npc/${id}` as SpriteName, action: { frames: [2, 3, 4, 3], frameMs: 240 },
}));

/** 뒷모습의 윗옷 색. 앞모습에서 뽑으면 소매나 든 물건의 색이 되는 사람만 적는다 */
export const FOLK_BACKS: Readonly<Record<string, readonly [number, number, number]>> = {
  orchardist: [74, 89, 42],
  trapper: [176, 64, 48],
  rosekeeper: [236, 208, 96],
  ringsmith: [44, 54, 112],
  cavepainter: [146, 86, 60],
  letterdiver: [190, 110, 66],
  eggkeeper: [226, 220, 210],
  glassblower: [66, 62, 76],
};
