import './quests.css';
import { journeyText } from '../game/landmarkGuests/route';
import { guestTasks, guestTodos } from '../net/landmarkEvents';
import { storyPortrait } from '../game/npcPortrait';
import { giftIcon } from '../game/npcGift';
import { fishIcon } from '../art/fishArt';
import type { Economy } from '../game/economy';
import { MAPS, isMapId } from '../game/maps';
import { assetUrl } from '../assetUrl';
import { quests, type Entry, type Goal } from '../net/quests';
import { TOUCH } from './touch';
import { element } from './dom';
import { anyModalOpen, Modal } from './modal';

function button(parent: HTMLElement, cls: string, label: string, action: () => void) {
  const b = element(cls, parent, 'button');
  b.textContent = label;
  b.onclick = action;
  return b;
}
export function task(g: Goal) {
  if (g.kind === 'visit' && isMapId(g.map)) return MAPS[g.map].name + ' ' + g.have + '/1';
  if (g.kind === 'run' && g.floor) return g.label.replace(/ 층$/, '') + ' ' + g.have + '/' + g.count + '층';
  return g.label + (['talk','carry'].includes(g.kind) ? '' : ' ' + g.have + '/' + g.count);
}

/** 할 일 한 줄: 다 모았으면 찾아갈 사람, 아니면 서버가 준 말 뒤에 센 것. 예전 서버면 없다 */
export function todoLine(q: Entry) {
  if (q.ready) return q.cast[q.next] && `${q.cast[q.next]}에게 가기`;
  if (!q.todo) return undefined;
  const counted = q.goals.filter((g) => !['talk', 'carry', 'visit'].includes(g.kind));
  const counts = counted.some((g) => g.count > 1) ? counted.map((g) => `${g.have}/${g.count}`).join(' · ') : '';
  return counts ? `${q.todo} ${counts}` : q.todo;
}

export function questHud(root: HTMLElement, side: HTMLElement, player: string, economy: Economy) {
  const key = 'quest-fold:' + player + ':' + TOUCH;
  let folded = (localStorage.getItem(key) ?? String(TOUCH)) === 'true';
  const strip = element('q-strip', side);
  side.querySelector('.minimap')?.after(strip);
  const menu = button(side.querySelector('.account-more')!, 'account-sound', '퀘스트', () => toggle());
  let modal: Modal | null = null;
  let done = false;
  let selected = '';
  let confirm = '';
  function toggle(id = '') {
    if (modal) return modal.close();
    if ((!quests.book && !guestTasks.lines.length) || anyModalOpen()) return;
    selected = id;
    done = false;
    confirm = '';
    modal = new Modal(root, 'q-book', '퀘스트', 'paper').whenClosed(() => { modal = null; });
    paint();
    void quests.load();
  }
  async function icon(parent: HTMLElement, q: Entry) {
    const g = q.goals[0];
    const box = element('q-icon', parent);
    if (q.ready || !g || g.kind === 'talk' || g.kind === 'carry') {
      const image = await storyPortrait(q.ready ? q.next : g?.to ?? Object.keys(q.cast)[0])?.load;
      if (image) {
        box.classList.add('portrait');
        (element('', box, 'img') as HTMLImageElement).src = image.src;
      }
    } else if (g.kind === 'hunt' || g.kind === 'run') {
      box.style.mask = 'url(' + assetUrl('sprites/trip/way-marks.webp') + ') 0 0 / 300% 200% no-repeat';
      box.style.background = 'currentColor';
    } else if (g.kind === 'visit' || g.kind === 'work') {
      box.style.mask = 'url(' + assetUrl('sprites/trip/way-marks.webp') + ') 0 100% / 300% 200% no-repeat';
      box.style.background = 'currentColor';
    } else if (g.kind === 'item' && g.id) {
      if (g.what === 'fish') {
        box.append(fishIcon(g.id));
      } else if (g.what === 'crop' || g.what === 'stash' || g.what === 'food') {
        const url = giftIcon(economy, { kind: g.what, item: g.id });
        if (url) (element('', box, 'img') as HTMLImageElement).src = url;
      }
    }
  }
  /** 좁은 화면에서는 줄을 누르면 목록을 접는다: 가는 길의 한 줄과 화살표가 목록에 가리지 않게 */
  const narrow = matchMedia('(max-width: 640px)');
  function away() {
    if (folded || !narrow.matches) return;
    folded = true;
    paint();
  }
  function row(parent: HTMLElement, q: Entry) {
    const b = button(parent, 'q-row' + (q.ready ? ' ready' : '') + (q.id === selected && modal ? ' q-selected' : ''), '', () => {
      if (!modal) {
        if (!q.ready || !quests.aim) return toggle(q.id);
        away();
        return quests.aim(q.next);
      }
      selected = q.id;
      confirm = '';
      paint();
    });
    b.classList.toggle('hunt', q.goals.some(g => g.kind === 'hunt'));
    if (parent !== strip || !folded || b.classList.contains('hunt')) void icon(b, q);
    const todo = todoLine(q);
    element('q-name', b).textContent = todo ?? q.title;
    if (todo) {
      if (parent !== strip) element('q-count', b).textContent = q.title;
    } else if (q.goals.length) element('q-count', b).textContent = q.ready ? q.cast[q.next] : q.goals.map(task).join(' · ');
    if (parent === strip && b.classList.contains('hunt')) element('q-hunt-count', b).textContent = q.goals.filter(g => g.kind === 'hunt').map(task).join(' · ');
  }
  function extras(parent: HTMLElement) {
    for (const line of guestTasks.lines) {
      const b = button(parent, 'q-row q-story', '', () => {
        modal?.close();
        away();
        guestTasks.aim(line);
      });
      const step = guestTasks.journeys.find(s => s.line === line);
      element('q-name', b).textContent = step ? journeyText(step) : guestTasks.now?.line === line ? guestTasks.now.text : line;
    }
  }
  function paint() {
    const book = quests.book ?? (guestTasks.lines.length ? { active: [], done: [] } : null);
    menu.hidden = !book;
    const count = (book?.active.length ?? 0) + guestTasks.lines.length;
    strip.hidden = !count;
    strip.replaceChildren();
    if (!book) return modal?.close();
    strip.classList.toggle('fold', folded);
    const fold = button(strip, 'q-fold', '', () => {
      folded = !folded;
      localStorage.setItem(key, String(folded));
      paint();
    });
    element('q-caption', fold, 'span').textContent = '퀘스트 ';
    fold.append(count + (folded ? ' ▼' : ' ▲'));
    fold.setAttribute('aria-label', '퀘스트 ' + count);
    fold.setAttribute('aria-expanded', String(!folded));
    extras(strip);
    for (const q of book.active) row(strip, q);
    if (!modal) return;
    modal.box.querySelector('.q-pages')?.remove();
    const pages = element('q-pages', modal.box);
    const tabs = element('q-tabs', pages);
    for (const end of [false,true]) button(tabs, end === done ? 'q-selected' : '', (end ? '끝낸 것 ' + book.done.length : '하는 중 ' + count), () => {
      done = end;
      selected = confirm = '';
      paint();
    });
    const list = done ? book.done : book.active;
    const current = list.find(q => q.id === selected) ?? list[0];
    const cards = element('q-list', pages);
    if (!done) extras(cards);
    if (!current) return;
    selected = current.id;
    for (const q of list) row(cards, q);
    void import('./questDetail').then(({ questDetail }) => {
      if (pages.isConnected) questDetail(pages, current, done, confirm === selected, () => {
        if (confirm === selected) void quests.quit(selected);
        else { confirm = selected; paint(); }
      }, () => {
        modal?.close();
        away();
        quests.aim?.(current.next);
      });
    });
  }
  guestTasks.addEventListener('change', paint);
  void guestTodos();
  quests.onChange(paint);
  paint();
  void quests.start();
  return toggle;
}
