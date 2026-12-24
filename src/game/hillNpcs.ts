import type { SpriteName } from '../art/sprites';
import type { MapId } from './maps';
import type { NpcSpec } from './npcs';

/**
 * 언덕 맵의 NPC(2026-12-24). 한 맵에 한 명이고, 자기 일터 가까이에 서서 말을 걸면 돌아본다. 업무 창은 없다.
 * 이름, 성격 카드, 화제, 고정 대사, 좋아하는 선물, 설 수 있는 맵은 모두 DB에 있다(content_npcs 표와 content_* 표, SQL 20261225200000_hill_npcs.sql).
 * 화면에는 자리와 그림만 있다. DB 글을 받기 전이거나 content_npcs에서 끄면 이름표 없이 서 있기만 하고 말을 걸 수 없다(net/npcContent.ts).
 *
 * 다음 NPC를 넣을 때:
 *   1. DB: content_npcs 한 줄, content_npc_cards, content_npc_topics, content_lines, content_gift_prefs, 그 칸의 map_closed_rows를 '1'로.
 *   2. 그림: public/sprites/npc/<id>.png(110×40, 22×40 다섯 장: 0·1 서기, 2·3·4 짧은 동작), public/sprites/npc-talk/<id>.webp(720×1300)와 표정 조각 public/sprites/npc-talk/mood/<id>.webp(npcPortrait.ts). sprites.ts NAMES에 'npc/<id>'.
 *   3. 아래에 한 줄.
 * 자리는 네 방향에서 가려지지 않고 길과 계단 앞을 막지 않는 칸으로 고른다.
 */
const spot = (id: string, x: number, y: number, face: NpcSpec['face'], frames: readonly number[], frameMs: number, wide = false): NpcSpec => ({
  id, name: '', x, y, face, row: 0, sheet: `npc/${id}` as SpriteName, wide, action: { frames, frameMs },
});

export const HILL_NPCS: Partial<Record<MapId, readonly NpcSpec[]>> = {
  cape: [spot('lightkeeper', 10, 22, '+x', [2, 3, 4, 3, 4], 240, true)],
  hotspring: [spot('teahouse', 14, 49, '+x', [2, 3, 4, 3], 240)],
  glacier: [spot('explorer', 40, 77, '+y', [2, 3, 2, 4], 240, true)],
  skyisle: [spot('stargazer', 36, 15, '+y', [2, 3, 3, 4], 260)],
  oldtemple: [spot('excavator', 54, 23, '+y', [2, 3, 4, 3, 4], 200, true)],
  windisle: [spot('windmiller', 48, 23, '+y', [2, 3, 4, 3], 220)],
  mushwood: [spot('herbalist', 14, 53, '+x', [2, 3, 4, 3, 4], 220)],
  lakeside: [spot('ferryman', 11, 21, '+x', [2, 3, 4, 3, 4], 260, true)],
};

const IDS: ReadonlySet<string> = new Set(Object.values(HILL_NPCS).flatMap((list) => list.map(({ id }) => id)));

/** 대화창 일러스트가 있는 언덕 NPC인지(npcPortrait.ts) */
export const isHillNpc = (id: string) => IDS.has(id);

/** 그 맵에 들어가기 전에 읽을 NPC 그림(GameScene bakeAhead, main.ts) */
export const hillNpcSprites = (id: MapId): SpriteName[] => (HILL_NPCS[id] ?? []).flatMap(({ sheet }) => (sheet ? [sheet] : []));
