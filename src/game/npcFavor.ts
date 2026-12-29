import { goodsCount, goodsLeft } from '../net/goods';
import { favorBook, type Favor, type FavorError } from '../net/favor';
import { cookBook } from '../net/cooking';
import { fishBook } from '../net/fishing';
import type { NpcAffinity } from '../net/npcAffinity';
import type { NpcTalkFavor } from '../ui/npcTalk';
import type { Economy } from './economy';
import { isCropId, type CropId } from './farm';
import { parseGold } from './gold';

/**
 * 대화창에 넘기는 오늘의 부탁(2026-12-24, 사용자 "NPC의 하루 부탁", net/favor.ts).
 * 부탁한 NPC에게 말을 걸면 인사말 대신 부탁하는 말이 나오고, 건넬 만큼 가졌으면 [건네기] [다음에]가 뜬다.
 * 서버(favor_give)가 물건을 빼고 골드와 친밀도를 준다. 화면은 서버가 돌려준 남은 수와 골드로 가방을 맞춘다.
 */

/** 거절됐을 때 선택지 위에 한 줄로 보이는 글(제가 정한 것, 결과만) */
const ERRORS: Record<FavorError, string> = {
  'not enough': '물건이 모자랍니다.',
  'not here': '여기서는 건넬 수 없습니다.',
  done: '오늘은 이미 건넸습니다.',
  failed: '건네지 못했습니다. 잠시 후 다시 해 주세요.',
};

/** 가진 수(작물은 일반 등급만: 서버가 일반 등급에서 뺀다) */
export function favorHave(e: Economy, favor: Favor) {
  if (favor.kind === 'stash') return e.stashCount(favor.item);
  if (favor.kind === 'crop') return isCropId(favor.item) ? e.cropGradeCount(favor.item, 'normal') : 0;
  if (favor.kind === 'goods') return goodsCount(favor.item);
  if (favor.kind === 'food') return cookBook.count(favor.item);
  return fishBook.get(favor.item)?.count ?? 0;
}

/** npc(서버 id)가 오늘 부탁한 사람이고 아직 받지 못했으면 대화창에 넘길 것, 아니면 undefined. given: 건넨 뒤(점수와 골드가 바뀜) 부름 */
export function npcFavor(affinity: NpcAffinity, economy: Economy, npc: string, given?: (earned: number) => void): NpcTalkFavor | undefined {
  const favor = favorBook.open(npc);
  if (!favor) return undefined;
  return {
    ask: favor.ask,
    what: favor.what,
    can: () => favorHave(economy, favor) >= favor.count,
    give: async () => {
      // 처음 만난 날이면 친밀도 줄이 생긴 뒤에 건넨다(점수가 오르게)
      await affinity.settled(npc);
      const result = await favorBook.give();
      if (typeof result === 'string') return { error: ERRORS[result] };
      const { kind, item, left, leftStack } = result.taken;
      if (kind === 'stash') economy.setStashCount(item, left);
      else if (kind === 'crop' && isCropId(item)) economy.setCropCount(item as CropId, 'normal', left, leftStack ?? null);
      else if (kind === 'fish') fishBook.setCount(item, left);
      else if (kind === 'goods') goodsLeft(item, left);
      else if (kind === 'food') cookBook.setCount(item, left);
      const gold = parseGold(result.gold);
      if (gold !== null) economy.setGold(gold);
      if (result.points !== null) affinity.setPoints(npc, result.points);
      given?.(result.earned);
      return { line: result.line, points: result.points, gain: result.gain };
    },
  };
}
