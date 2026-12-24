import './souvenirBook.css';
import { HILL_MAP_IDS, hillMap, type HillMapId } from '../game/hillMaps';
import { myMapVisits } from '../net/mapVisits';
import { souvenirBook, type Souvenir } from '../net/souvenirs';
import { element } from './dom';
import { anyModalOpen, Modal } from './modal';
import { souvenirIcon } from './souvenirIcon';

/**
 * 기념품 도감(2026-12-24, 사용자 "기념품과 도감"). PC는 B와 계정 줄 [도감], 휴대폰은 메뉴 [도감]으로 연다.
 * 다녀온 맵만 이름이 나오고(대륙 지도와 같은 기록) 찾지 않은 것은 모양만 어둡게 보인다. 얻는 법, 조건, 보상 글은 넣지 않는다.
 * 맵 차례와 이름은 HILL_MAPS, 종류는 서버 목록에서 나오므로 새 맵이 늘어도 고칠 것이 없다. 열 때와 도감이 바뀔 때만 그린다.
 */
export class SouvenirWindow {
  private modal: Modal | null = null;
  private body: HTMLElement | null = null;
  private visits: ReadonlySet<string> = new Set();
  private picked: string | null = null;
  /** 도감과 다녀온 맵을 한 번 읽어 봤는지. 그전에는 비워 둔다. */
  private ready = false;

  constructor(
    private readonly root: HTMLElement,
    account: HTMLElement,
    private readonly canOpen: () => boolean,
  ) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'account-sound account-book';
    button.textContent = '도감';
    button.addEventListener('click', () => this.toggle());
    account.insertBefore(button, account.querySelector('.account-sound') ?? account.querySelector('.account-signout'));
    souvenirBook.onChange(() => this.paint());
  }

  toggle() {
    if (this.modal) this.modal.close();
    else if (!anyModalOpen() && this.canOpen()) this.open();
  }

  private open() {
    const modal = new Modal(this.root, 'souvenir-book', '도감');
    this.modal = modal;
    this.body = element('sb-body', modal.box);
    modal.button('닫기', () => undefined);
    modal.whenClosed(() => {
      this.modal = null;
      this.body = null;
      this.picked = null;
    });
    this.paint();
    void Promise.all([souvenirBook.load(), myMapVisits()]).then(([, visits]) => {
      this.visits = visits;
      this.ready = true;
      this.paint();
    });
  }

  private paint() {
    const { body } = this;
    if (!body) return;
    const kept = body.querySelector('.sb-list')?.scrollTop ?? 0;
    body.replaceChildren();
    if (!this.ready) return;
    if (!souvenirBook.loaded) {
      element('sb-empty', body).textContent = '불러오지 못했습니다.';
      return;
    }
    // 이 화면이 모르는 맵이나 종류는 그리지도 세지도 않는다.
    const maps = new Set<string>(HILL_MAP_IDS);
    const all = souvenirBook.all.filter(({ id, map }) => maps.has(map) && souvenirIcon(id));
    element('sb-count', body).textContent = `모은 기념품 ${all.filter((item) => item.found).length}`;
    const list = element('sb-list', body);
    for (const map of HILL_MAP_IDS) {
      const items = all.filter((item) => item.map === map);
      if (items.length) this.paintMap(list, map, items);
    }
    list.scrollTop = kept;
    this.paintDetail(body);
  }

  private paintMap(list: HTMLElement, map: HillMapId, items: Souvenir[]) {
    const card = element('sb-map', list);
    const known = this.visits.has(map) || items.some((item) => item.found);
    element('sb-map-name', card).textContent = known ? hillMap(map).info.name : '???';
    const row = element('sb-row', card);
    for (const item of items) {
      const cell = element('sb-cell', row, 'button') as HTMLButtonElement;
      cell.type = 'button';
      cell.disabled = !item.found;
      cell.classList.toggle('rare', item.found && item.rare);
      cell.classList.toggle('chosen', item.id === this.picked);
      cell.setAttribute('aria-label', item.found ? item.name : '???');
      const icon = element('sb-icon', cell, 'img') as HTMLImageElement;
      icon.alt = '';
      icon.draggable = false;
      icon.src = souvenirIcon(item.id, !item.found);
      if (!item.found) continue;
      if (item.count > 0) element('sb-have', cell, 'span').textContent = String(item.count);
      cell.addEventListener('click', () => {
        this.picked = item.id;
        this.paint();
      });
    }
  }

  /** 고른 것의 이름, 설명, 가진 수. 고르기 전에도 자리를 비워 두어 창 높이가 바뀌지 않는다. */
  private paintDetail(body: HTMLElement) {
    const box = element('sb-detail', body);
    const item = this.picked ? souvenirBook.get(this.picked) : undefined;
    if (!item?.found) return;
    const icon = element('sb-icon', box, 'img') as HTMLImageElement;
    icon.alt = '';
    icon.src = souvenirIcon(item.id);
    const text = element('sb-text', box);
    element('sb-name', text).textContent = item.name;
    element('sb-note', text).textContent = item.note;
    element('sb-left', box, 'span').textContent = `${item.count}개`;
  }
}
