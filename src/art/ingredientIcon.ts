import { sprite } from './sprites';

/** 재료 그림 한 칸의 크기(px) */
export const INGREDIENT_ICON = 24;

/** 시트(shop/ingredients.png)의 칸 차례. 작물 id(farm.ts)와 주운 물건 id(drops.ts) 그대로다 */
const ORDER = ['onion', 'tomato', 'eggplant', 'corn', 'unknown_mushroom', 'roadside_grass', 'chicken_radish', 'rebel_carp'] as const;
const CELL: ReadonlyMap<string, number> = new Map(ORDER.map((id, i) => [id, i]));
const made = new Map<string, string>();

/** 그 재료의 그림이 있는지 */
export const hasIngredientIcon = (id: string) => CELL.has(id);

/**
 * 재료 하나의 작은 도트 그림(24×24)을 주소(data URL)로 준다. 그림이 없는 재료는 null.
 * 가게 창, 요리 창처럼 재료를 줄로 보이는 곳에서 <img>의 src로 쓴다. 한 번 만든 것은 다시 만들지 않는다.
 */
export function ingredientIconUrl(id: string): string | null {
  const cell = CELL.get(id);
  if (cell === undefined) return null;
  let url = made.get(id);
  if (!url) {
    const canvas = document.createElement('canvas');
    canvas.width = INGREDIENT_ICON;
    canvas.height = INGREDIENT_ICON;
    canvas.getContext('2d')!.drawImage(sprite('shop/ingredients'), cell * INGREDIENT_ICON, 0, INGREDIENT_ICON, INGREDIENT_ICON, 0, 0, INGREDIENT_ICON, INGREDIENT_ICON);
    url = canvas.toDataURL();
    made.set(id, url);
  }
  return url;
}
