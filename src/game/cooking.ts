import { spriteUrl } from '../art/sprites';
import type { CookPlace, CookStation, FoodStat } from '../net/cooking';
import { KITCHEN_STATIONS } from './kitchenRoom';

/**
 * 요리 설비 칸과 음식 그림(2026-12-27). 주방 안 설비(kitchenRoom.ts KITCHEN_PROPS·KITCHEN_STATIONS)와 캠프파이어 석쇠(campfire.ts CAMP_PROPS) 자리에 맞춘다.
 * 설비를 옮기면 여기 칸도 함께 옮긴다.
 */
type Box = [x0: number, y0: number, x1: number, y1: number];

/** 설비가 놓인 칸(끝 칸 포함). 맞닿은 칸에 서서 F(휴대폰은 설비를 누름)로 요리 창을 연다. */
const STATIONS: Record<CookPlace, Box[]> = {
  kitchen: KITCHEN_STATIONS, // 화구, 오븐, 조리대(kitchenRoom.ts)
  campfire: [[28, 23, 29, 23]], // 석쇠
};

const inBox = (x: number, y: number, [x0, y0, x1, y1]: Box) => x >= x0 && x <= x1 && y >= y0 && y <= y1;
/** 설비와 변이 맞닿은 칸인지 */
const besideBox = (x: number, y: number, [x0, y0, x1, y1]: Box) => (x >= x0 && x <= x1 && (y === y0 - 1 || y === y1 + 1)) || (y >= y0 && y <= y1 && (x === x0 - 1 || x === x1 + 1));

const placeOf = (map: string): CookPlace | null => (map === 'kitchen' || map === 'campfire' ? map : null);

/** 이 칸에 서면 쓸 수 있는 요리 자리. 없으면 null */
export function cookPlaceAt(map: string, x: number, y: number): CookPlace | null {
  const place = placeOf(map);
  return place && STATIONS[place].some((box) => besideBox(x, y, box)) ? place : null;
}

/** 맞닿은 설비 칸 가운데 가장 가까운 것(GameScene.handier: 사람보다 가까우면 F는 설비가 먼저) */
export function cookTileNear(map: string, { x, y }: { x: number; y: number }) {
  const place = placeOf(map);
  const box = place && STATIONS[place].find((b) => besideBox(x, y, b));
  return box ? { x: Math.min(box[2], Math.max(box[0], x)), y: Math.min(box[3], Math.max(box[1], y)) } : undefined;
}

/** 불을 쓰는 설비가 놓인 칸(익는 동안 김이 오르는 곳). 조리대처럼 불이 없으면 null */
export function cookSpot(map: string, station: CookStation | undefined): Box | null {
  if (map === 'campfire') return station === 'campfire' ? STATIONS.campfire[0] : null;
  return station === 'stove' ? STATIONS.kitchen[0] : station === 'oven' ? STATIONS.kitchen[1] : null;
}

/** 선 칸에서 누른 칸이 맞닿은 설비인지(휴대폰) */
export function cookPlaceTapped(map: string, me: { x: number; y: number }, goal: { x: number; y: number }): CookPlace | null {
  const place = placeOf(map);
  return place && STATIONS[place].some((box) => inBox(goal.x, goal.y, box) && besideBox(me.x, me.y, box)) ? place : null;
}

/** 음식 그림 한 장(kitchen/foods.png, 16×16씩 가로로)에서의 차례. 서버 foods.sort와 같다. */
const FOOD_ORDER = [
  'baked_potato',
  'grilled_crucian',
  'mushroom_skewer',
  'grilled_corn',
  'fish_skewer',
  'veggie_salad',
  'carrot_stirfry',
  'fish_chips',
  'potato_soup',
  'braised_crucian',
  'eggplant_stirfry',
  'corn_soup',
  'clear_fish_soup',
  'tomato_stew',
  'veggie_gratin',
  'set_meal',
  'tomato_fish_stew',
  'sweetfish_plate',
  'octopus_salad',
  'sea_stew',
  'fisher_table',
  'berry_salad',
  'starbean_soup',
  'moon_gratin',
  'chili_carp',
  'wheat_sweetfish',
];
const ICON = 16;
const ranchFoods = new Set(['omelet', 'milk_soup', 'cream_stew', 'truffle_omelet', 'pudding', 'ranch_meal']);
const orchardFoods = new Set(['apple_pie', 'tangerine_tea', 'cherry_cake', 'pear_salad', 'peach_tart', 'dried_persimmon']);

function productIcon(id: string) {
  const kind = ranchFoods.has(id) ? 'ranch' : orchardFoods.has(id) ? 'orchard' : '';
  return kind && import.meta.env.BASE_URL + 'sprites/' + kind + '/goods/' + id + '.webp';
}

/** 음식 그림을 보이는 칸(배경 한 장에서 자리만 옮긴다). 모르는 음식이면 빈 칸 */
export function foodIcon(parent: HTMLElement, id: string) {
  const icon = document.createElement('i');
  icon.className = 'food-icon';
  const at = FOOD_ORDER.indexOf(id);
  const product = productIcon(id);
  if (product) {
    icon.style.backgroundImage = 'url("' + product + '")';
    icon.style.backgroundSize = '100%';
  } else if (at >= 0) {
    icon.style.backgroundImage = `url(${spriteUrl('kitchen/foods')})`;
    icon.style.backgroundPosition = `${(at * 100) / (FOOD_ORDER.length - 1)}% 0`;
  }
  parent.append(icon);
  return icon;
}

const urls = new Map<string, string>();
let sheet: HTMLImageElement | null = null;
/** 음식 그림을 읽어 둔다(선물 창이 img 주소를 쓴다). */
export function loadFoodIcons() {
  if (sheet) return;
  sheet = new Image();
  sheet.src = spriteUrl('kitchen/foods');
}

/** 음식 그림 한 칸을 img 주소로(선물 창). 그림을 아직 읽지 못했으면 빈 글 */
export function foodIconUrl(id: string) {
  const product = productIcon(id);
  if (product) return product;
  const at = FOOD_ORDER.indexOf(id);
  if (at < 0) return '';
  const known = urls.get(id);
  if (known) return known;
  loadFoodIcons();
  if (!sheet?.complete || !sheet.naturalWidth) return '';
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = ICON;
  canvas.getContext('2d')!.drawImage(sheet, at * ICON, 0, ICON, ICON, 0, 0, ICON, ICON);
  const url = canvas.toDataURL();
  urls.set(id, url);
  return url;
}

const STAT_NAMES: Record<FoodStat, string> = { hp: 'HP', atk: 'ATK', def: 'DEF', agi: 'AGI', luc: 'LUC', all: '모든 스텟' };
/** 버프 글: 스텟 이름과 +%만 */
export const buffText = (stat: FoodStat, pct: number) => `${STAT_NAMES[stat]} +${pct}%`;
