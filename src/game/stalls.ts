import { spriteUrl } from '../art/sprites';
import type { StallId } from '../net/stalls';

/**
 * 가게에서 사 먹는 음식의 그림과 주인(2026-12-26). 파는 자리는 plays.ts PLAY_SPOTS의 kind 'stall', 차림표와 값은 서버 표(net/stalls.ts).
 * 음식을 더할 때: 서버 foods와 content_stall_items에 줄, public/sprites/snack/foods.png(28×28씩 가로로)와 held.png(16×16, 한 줄에 네 단계)에 그림, 아래 SNACKS에 한 줄.
 * 가게를 더할 때: 서버 content_stalls에 줄, net/stalls.ts StallId, plays.ts PLAY_SPOTS에 자리, 사람이 지키면 아래 KEEPERS.
 */
export interface Snack {
  id: string;
  /** 베어 먹는 것, 집어 먹는 것, 그릇에 든 것(소리와 드는 높이가 다르다) */
  how: 'bite' | 'pick' | 'bowl';
  /** 김이 나는지 */
  hot: boolean;
}

/** 그림 차례(foods.png의 칸, held.png의 줄) */
export const SNACKS: readonly Snack[] = [
  { id: 'st_fishcake', how: 'bite', hot: true },
  { id: 'st_tteokbokki', how: 'pick', hot: true },
  { id: 'st_sundae', how: 'pick', hot: true },
  { id: 'st_fishbread', how: 'bite', hot: true },
  { id: 'st_hotteok', how: 'bite', hot: true },
  { id: 'st_janchi', how: 'bowl', hot: true },
  { id: 'st_bibim', how: 'bowl', hot: false },
  { id: 'st_kalguksu', how: 'bowl', hot: true },
  { id: 'st_mandu', how: 'pick', hot: true },
  { id: 'st_popcorn', how: 'pick', hot: false },
  { id: 'st_hotdog', how: 'bite', hot: true },
  { id: 'st_churros', how: 'bite', hot: false },
  { id: 'st_icecream', how: 'bite', hot: false },
  { id: 'st_cotton_pink', how: 'bite', hot: false },
  { id: 'st_cotton_sky', how: 'bite', hot: false },
  { id: 'st_cotton_cloud', how: 'bite', hot: false },
];

/** 그 음식의 그림 차례. 모르는 음식이면 -1 */
export const snackAt = (id: string) => SNACKS.findIndex((snack) => snack.id === id);

/** 음식 그림 칸(창과 도감). 모르는 음식이면 빈 칸 */
export function snackIcon(parent: HTMLElement, id: string) {
  const icon = document.createElement('i');
  icon.className = 'snack-icon';
  const at = snackAt(id);
  if (at >= 0) {
    icon.style.backgroundImage = `url(${spriteUrl('snack/foods')})`;
    icon.style.backgroundPosition = `${(at * 100) / (SNACKS.length - 1)}% 0`;
  }
  parent.append(icon);
  return icon;
}

/** 가게를 지키는 사람(NPC id). 그 사람이 맵에 서 있으면 대화창에 [차림표]가 생긴다(hillNpcs.ts가 opens를 붙인다). */
export const KEEPERS: Readonly<Record<string, StallId>> = {
  pojangkeeper: 'pojang',
  noodlecook: 'noodle',
  fairsnack: 'snack',
  cottoncandy: 'cotton',
};
