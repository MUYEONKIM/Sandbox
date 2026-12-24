import { buffText, foodIcon, loadFoodIcons } from '../game/cooking';
import type { Economy } from '../game/economy';
import { josa } from '../game/pets';
import type { Adventure } from '../game/adventure';
import { loadFarm } from '../net/auth';
import { cookBook, type Meal } from '../net/cooking';
import { fishBook } from '../net/fishing';
import { supabase } from '../net/supabase';
import { CookWindow, cookError } from './cooking';
import { element } from './dom';
import type { Hud } from './hud';
import { Modal } from './modal';

/**
 * 요리 창을 만들고 인벤토리 '음식' 탭과 가방 맞추기를 건다(2026-12-27, main.ts가 한 번 부른다).
 * 음식 탭: 먹어 둔 음식 한 줄(이름과 +%)과 가진 음식(그림, 이름, +%, 수, [먹기]). 모험 중에는 [먹기]가 눌리지 않는다.
 * 먹어 둔 음식이 있을 때 다른 것을 먹으면 확인 창이 한 번 뜬다. 열 때와 바뀔 때만 그린다.
 */
export function setupCooking(root: HTMLElement, hud: Hud, economy: Economy, adventure: Adventure): CookWindow {
  const cookWindow = new CookWindow(root);
  let eating = false;

  // 요리를 걸면 서버가 재료(자원, 작물, 물고기)를 뺐다: 가방을 서버 값으로 다시 맞춘다.
  cookBook.spent = () => {
    void supabase
      .from('stash')
      .select('item, count')
      .then(({ data, error }) => {
        if (error || !Array.isArray(data)) return;
        const left = new Map((data as { item: string; count: number }[]).map((row) => [row.item, row.count]));
        for (const { item, count } of economy.entries()) if ((left.get(item) ?? 0) !== count) economy.setStashCount(item, left.get(item) ?? 0);
      });
    void loadFarm().then(({ crops, stock }) => {
      if (crops.length) economy.setFarm(crops, stock);
    });
    void fishBook.reload();
  };

  const eat = async (food: Meal) => {
    if (eating) return;
    eating = true;
    const error = await cookBook.eat(food.id);
    eating = false;
    if (error) hud.toast(cookError(error));
    else hud.toast(food.name, buffText(food.stat, food.pct));
    hud.refreshFoodBag();
  };

  hud.setFoodRenderer((pane) => {
    pane.replaceChildren();
    const meal = adventure.view?.inRun ? cookBook.runMeal : cookBook.meal;
    if (meal) element('food-bag-meal', pane).textContent = `먹어 둔 음식 · ${meal.name} ${buffText(meal.stat, meal.pct)}`;
    const inRun = adventure.view?.inRun ?? false;
    for (const food of cookBook.stock) {
      const row = element('food-bag-row', pane);
      foodIcon(row, food.id);
      element('', row, 'span').textContent = food.name;
      element('', row, 'span').textContent = buffText(food.stat, food.pct);
      element('count', row, 'span').textContent = `${food.count.toLocaleString()}개`;
      const button = element('modal-button', row, 'button') as HTMLButtonElement;
      button.type = 'button';
      button.textContent = '먹기';
      button.disabled = inRun || eating;
      button.addEventListener('click', () => {
        const now = cookBook.meal;
        if (!now) {
          void eat(food);
          return;
        }
        const modal = new Modal(root, 'food-eat', `${food.name}${josa(food.name, '를', '을')} 드시겠습니까?`);
        element('modal-note', modal.box).textContent = `먹어 둔 ${now.name}${josa(now.name, '는', '은')} 사라집니다.`;
        modal.button('확인', () => void eat(food), true);
        modal.button('취소', () => undefined);
      });
    }
  });
  cookBook.onChange(() => hud.refreshFoodBag());

  // 판이 시작되거나 끝나면 서버가 먹어 둔 음식을 판으로 옮기거나 지웠다.
  let inRun = adventure.view?.inRun ?? false;
  adventure.onChange(() => {
    const now = adventure.view?.inRun ?? false;
    if (inRun !== now) void cookBook.refresh();
    inRun = now;
  });
  loadFoodIcons();
  void cookBook.load();
  return cookWindow;
}
