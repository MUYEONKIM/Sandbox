import { spriteUrl } from '../art/sprites';
import { isPotion, paintCrop, paintItem } from '../items';
import type { GiftBundle, GiftError, GiftResult, NpcAffinity } from '../net/npcAffinity';
import { souvenirBook } from '../net/souvenirs';
import { cookBook } from '../net/cooking';
import { goodsCount, goodsIcon, goodsLabel, goodsLeft } from '../net/goods';
import { foodIconUrl } from './cooking';
import { souvenirIcon } from '../ui/souvenirIcon';
import type { NpcTalkGift } from '../ui/npcTalk';
import { PLACE_ICONS } from '../ui/office';
import type { Economy } from './economy';
import { isCropId, type CropId } from './farm';
import type { WorkId } from './maps';

/**
 * 대화창 [선물하기](2026-12-18, 사용자 "NPC가 좋아하는 물건을 추가하고, 해당 물건을 줄 시 호감도가 조금 씩 오르도록 한다.", PM 전달).
 * 내 물건 창(같은 날 사용자 "내 아이템 리스트 팝업창으로")에는 선물 묶음 가운데 가방에 있는 물건만 나온다.
 * 그림·이름·주는 개수·가진 수만 쓴다(누가 무엇을 좋아하는지, 점수, 하루 횟수는 보이지 않음). 가진 수가 모자란 물건은 누르지 못하는 모양만.
 * 서버(npc_gift)가 가방에서 빼고 점수를 올린다. 화면은 받아들인 뒤 서버가 돌려준 남은 수로 가방을 맞춘다.
 */

/** 거절됐을 때 대화창에 한 줄로 보이는 글(제가 정한 것, 하는 법·조건 설명 없이 결과만) */
const GIFT_ERRORS: Record<GiftError, string> = {
  limit: '오늘은 더 줄 수 없습니다.',
  'not enough': '물건이 모자랍니다.',
  'not here': '여기서는 줄 수 없습니다.',
  off: '지금은 줄 수 없습니다.',
  failed: '주지 못했습니다. 잠시 후 다시 해 주세요.',
};

/** 묶음의 물건 이름(인벤토리·우편과 같은 이름. 일반 작물은 등급 말이 없다) */
function giftName(e: Economy, b: GiftBundle) {
  if (b.kind === 'stash') return e.lootItem(b.item)?.name ?? b.item;
  if (b.kind === 'crop') return (isCropId(b.item) && e.cropInfo(b.item)?.name) || b.item;
  if (b.kind === 'potion') return (isPotion(b.item) && e.potion(b.item)?.name) || b.item;
  if (b.kind === 'souvenir') return souvenirBook.get(b.item)?.name || b.item;
  if (b.kind === 'goods') return goodsLabel(b.item);
  if (b.kind === 'food') return cookBook.name(b.item) || b.item;
  return '펫 간식';
}

const icons = new Map<string, string>();
/** 물건 그림: 작물은 다 자란 모습, 자원은 상점 도구처럼 일터 그림, 포션·펫 간식은 가방 그림(모두 이미 쓰던 그림) */
export function giftIcon(e: Economy, b: Pick<GiftBundle, 'kind' | 'item'>) {
  if (b.kind === 'souvenir') return souvenirIcon(b.item);
  if (b.kind === 'goods') return goodsIcon(b.item);
  if (b.kind === 'food') return foodIconUrl(b.item);
  let url = icons.get(b.item);
  if (url === undefined) {
    if (b.kind === 'crop') url = isCropId(b.item) ? paintCrop(b.item).toDataURL() : '';
    else if (b.kind === 'potion') url = isPotion(b.item) ? paintItem(b.item).toDataURL() : '';
    else if (b.kind === 'treat') url = spriteUrl('pets/pet-treat-32');
    else {
      const place = PLACE_ICONS[e.lootItem(b.item)?.workplace as WorkId];
      url = place ? spriteUrl(place) : '';
    }
    icons.set(b.item, url);
  }
  return url;
}

/** 가진 수(작물은 일반 등급만) */
function giftHave(e: Economy, b: GiftBundle) {
  if (b.kind === 'stash') return e.stashCount(b.item);
  if (b.kind === 'crop') return isCropId(b.item) ? e.cropGradeCount(b.item, 'normal') : 0;
  if (b.kind === 'potion') return isPotion(b.item) ? e.potionCount(b.item) : 0;
  if (b.kind === 'souvenir') return souvenirBook.count(b.item);
  if (b.kind === 'goods') return goodsCount(b.item);
  if (b.kind === 'food') return cookBook.count(b.item);
  return e.petTreats;
}

/** 서버가 돌려준 남은 수로 가방을 맞춘다(우편 보내기와 같은 셈) */
function applyTaken(e: Economy, taken: GiftResult['taken']) {
  const { kind, item, left } = taken;
  if (kind === 'stash') e.setStashCount(item, left);
  else if (kind === 'crop' && isCropId(item)) e.setCropCount(item as CropId, taken.grade ?? 'normal', left, taken.leftStack ?? null);
  else if (kind === 'potion' && isPotion(item)) e.setPotionCount(item, left);
  else if (kind === 'treat') e.setPetTreats(left);
  else if (kind === 'souvenir') souvenirBook.setCount(item, left);
  else if (kind === 'goods') goodsLeft(item, left);
  else if (kind === 'food') cookBook.setCount(item, left);
}

/**
 * 대화창에 넘길 선물 기능. 선물 묶음을 받지 못했거나 서버에서 꺼졌거나 이 NPC 종류가 받지 않으면 undefined([선물하기] 단추 없음).
 * npc는 서버 id(직업 NPC는 talkId, 주민은 resident_NN). given은 받아들인 뒤(점수가 바뀜) 부른다.
 */
export function npcGift(affinity: NpcAffinity, economy: Economy, npc: string, kind: 'job' | 'resident', given?: () => void): NpcTalkGift | undefined {
  const menu = affinity.giftMenu;
  if (!menu || (menu.target !== 'both' && menu.target !== kind)) return undefined;
  return {
    choices: () =>
      menu.bundles.flatMap((b) => {
        const have = giftHave(economy, b);
        return have > 0 ? [{ id: b.id, icon: giftIcon(economy, b), name: giftName(economy, b), count: b.count, have }] : [];
      }),
    give: async (id) => {
      const result = await affinity.gift(npc, id);
      if (typeof result === 'string') return { error: GIFT_ERRORS[result] };
      applyTaken(economy, result.taken);
      given?.();
      return { line: result.line, points: result.points, gain: result.gain };
    },
  };
}
