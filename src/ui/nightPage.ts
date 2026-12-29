import { NIGHT_BITS, nightBit } from '../art/nightGuests';
import { ORCHARD_FRUITS } from '../art/orchardTrees';
import { nightBook, type NightHome } from '../net/night';
import { element } from './dom';
import { nightArt } from './nightScene';
import './night.css';

const COLUMNS = 4;
/** 발자국 한 칸을 키우는 배율 */
const PRINT = 5;
const ZOOM = 1.02;

/** 도감의 밤손님 묶음: 따라온 손님은 카드와 이름(누르면 먹여 본 모습들), 오다 만 손님은 발자국, 아직 못 본 손님은 빈칸(누르면 귀띔 한 줄) */
export function paintNightPage(list: HTMLElement, picked: number | null, pick: (no: number | null) => void) {
  const { home } = nightBook;
  if (!home) return;
  const card = element('sb-map night-page', list);
  element('sb-map-name', card).textContent = '밤손님';
  const grid = element('night-grid', card);
  const cells: (NightHome['mine'][number] | NightHome['met'][number] | NightHome['unmet'][number])[] = [...home.mine, ...home.met, ...home.unmet];
  cells.forEach((item, i) => {
    const cell = element('sb-cell night-cell', grid, 'button') as HTMLButtonElement;
    cell.type = 'button';
    cell.classList.toggle('chosen', i === picked);
    cell.addEventListener('click', () => pick(i === picked ? null : i));
    if ('looks' in item) {
      const name = item.name ?? item.label;
      const image = element('', cell, 'img') as HTMLImageElement;
      image.src = nightArt('card', item.guest);
      image.alt = '';
      image.loading = 'lazy';
      element('night-cell-name', cell, 'span').textContent = name;
    } else {
      cell.setAttribute('aria-label', '???');
      if ('guest' in item) {
        const at = nightBit('print', item.guest);
        const { url, width, height } = NIGHT_BITS;
        Object.assign(element('night-print', cell).style, {
          width: `${width * PRINT}px`, height: `${height * PRINT}px`, backgroundImage: `url("${import.meta.env.BASE_URL}${url}")`,
          backgroundSize: `${width * PRINT * 4}px auto`, backgroundPosition: `${-(at % 4) * width * PRINT}px ${-Math.floor(at / 4) * height * PRINT}px`,
        });
      }
    }
    // 고른 칸이 든 줄 바로 아래에 펼친다.
    const chosen = picked !== null && i === Math.min(cells.length - 1, Math.floor(picked / COLUMNS) * COLUMNS + COLUMNS - 1) ? cells[picked] : undefined;
    if (!chosen) return;
    if (!('looks' in chosen)) {
      element('night-hint', grid).textContent = chosen.hint;
      return;
    }
    const looks = element('night-looks', grid);
    ORCHARD_FRUITS.forEach((fruit, n) => {
      const look = element('', looks);
      if (!chosen.looks.includes(fruit)) return;
      // 한 장에 3×4. 칸 사이의 어두운 줄이 보이지 않게 조금 키워 자른다.
      const [x, y] = [((n % 3) * ZOOM + ZOOM / 2 - 0.5) / (3 * ZOOM - 1), (Math.floor(n / 3) * ZOOM + ZOOM / 2 - 0.5) / (4 * ZOOM - 1)];
      look.style.background = `url("${nightArt('looks', chosen.guest)}") ${x * 100}% ${y * 100}% / ${300 * ZOOM}% ${400 * ZOOM}%`;
    });
  });
}
