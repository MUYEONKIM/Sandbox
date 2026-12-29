import { goodsIcon, nightClosed } from '../net/goods';
import { nightBook } from '../net/night';
import { paintNightPage } from './nightPage';
import { barnBook, type BarnTalk } from '../net/barn';
import { paintBarnPage, paintBarnTale } from './barnPage';
import './souvenirBook.css';
import { HILL_MAP_IDS, hillMap, type HillMapId } from '../game/hillMaps';
import { myMapVisits } from '../net/mapVisits';
import { souvenirBook, type Souvenir } from '../net/souvenirs';
import { fishBook, type Fish } from '../net/fishing';
import { fishIcon, fishShade, seenIcon } from '../art/fishArt';
import { heartBook, type HeartSeen } from '../net/heartScene';
import { quests } from '../net/quests';
import { favorBook } from '../net/favor';
import { stampBook } from '../net/stamps';
import { paintStampPage } from './stampPage';
import { landmarkBook } from '../net/landmarkEvents';
import { paintLandmarks } from './landmarkPage';
import { tasteBook } from '../net/stalls';
import { paintTastePage } from './tastePage';
import { foodIcon } from '../game/cooking';
import { paintTagMark } from './nametags';
import { element } from './dom';
import { anyModalOpen, Modal } from './modal';
import { souvenirIcon } from './souvenirIcon';

/**
 * 기념품 도감(2026-12-24, 사용자 "기념품과 도감"). PC는 B와 계정 줄 [도감], 휴대폰은 메뉴 [도감]으로 연다.
 * 다녀온 맵만 이름이 나오고(대륙 지도와 같은 기록) 찾지 않은 것은 모양만 어둡게 보인다. 얻는 법, 조건, 보상 글은 넣지 않는다.
 * 맵 차례와 이름은 HILL_MAPS, 종류는 서버 목록에서 나오므로 새 맵이 늘어도 고칠 것이 없다. 열 때와 도감이 바뀔 때만 그린다.
 * 물고기 묶음(2026-12-24 직접 하는 낚시): 본 적 없는 것은 빈칸, 놓친 것은 어두운 모양에 본 곳과 때의 작은 그림, 잡은 것은 그림과 잡은 수다.
 * 추억 묶음(2026-12-24 하트 이벤트): 본 장면의 제목이 사람마다 한 줄로 나오고, 누르면 도감을 닫고 그 장면을 다시 본다(아직 본 장면이 없으면 묶음이 없음).
 * 오늘의 부탁(2026-12-24): 맨 위 한 줄에 표시, 부탁한 사람 이름, 물건과 수만 쓴다. 건넨 뒤에는 흐리게 보인다.
 * 맛본 음식 묶음(2026-12-26): 도시 다음에 같은 수첩 모양 한 쪽(ui/tastePage.ts).
 * 도시 묶음(2026-12-25 도시 도장): 추억 다음에 여행 수첩 한 쪽(ui/stampPage.ts). 서버에 도장 표가 없으면 묶음이 없다.
 */
const FISH = 'fish:';
const urls = new Map<HTMLCanvasElement, string>();
/** 캔버스 그림을 img에 쓸 주소로(한 번만 만든다) */
function urlOf(canvas: HTMLCanvasElement) {
  let url = urls.get(canvas);
  if (!url) {
    url = canvas.toDataURL();
    urls.set(canvas, url);
  }
  return url;
}

export class SouvenirWindow {
  private modal: Modal | null = null;
  private body: HTMLElement | null = null;
  private visits: ReadonlySet<string> = new Set();
  private picked: string | null = null;
  /** 밤손님 묶음에서 펼친 칸 */
  private night: number | null = null;
  /** 펼쳐 읽는 축사의 이야기 */
  private tale: BarnTalk | null = null;
  /** 도감과 다녀온 맵을 한 번 읽어 봤는지. 그전에는 비워 둔다. */
  private ready = false;
  /** 목록을 내려 둔 만큼. 이야기를 읽고 돌아와도 그 자리다 */
  private kept = 0;

  constructor(
    private readonly root: HTMLElement,
    account: HTMLElement,
    private readonly canOpen: () => boolean,
    /** 추억의 장면을 다시 본다(도감을 닫은 뒤에 부름) */
    private readonly replay: (npc: string, seq: number) => void = () => undefined,
  ) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'account-sound account-book';
    button.textContent = '도감';
    button.addEventListener('click', () => this.toggle());
    account.insertBefore(button, account.querySelector('.account-sound') ?? account.querySelector('.account-signout'));
    souvenirBook.onChange(() => this.paint());
    fishBook.onChange(() => this.paint());
    heartBook.onChange(() => this.paint());
    quests.onChange(() => this.paint());
    favorBook.onChange(() => this.paint());
    stampBook.onChange(() => this.paint());
    landmarkBook.changed.add(() => this.paint());
    tasteBook.onChange(() => this.paint());
    nightBook.onChange(() => this.paint());
    barnBook.onChange(() => this.paint());
  }

  toggle() {
    if (this.modal) this.modal.close();
    else if (!anyModalOpen() && this.canOpen()) this.open();
  }

  private open() {
    const modal = new Modal(this.root, 'souvenir-book', '도감');
    this.modal = modal;
    this.body = element('sb-body', modal.box);
    modal.whenClosed(() => {
      this.modal = null;
      this.body = null;
      this.picked = null;
      this.night = null;
      this.tale = null;
      this.kept = 0;
    });
    this.paint();
    void heartBook.load();
    void favorBook.load();
    void stampBook.load();
    void tasteBook.load();
    void landmarkBook.load();
    if (!nightClosed()) void nightBook.load();
    void barnBook.load();
    void Promise.all([souvenirBook.load(), myMapVisits(), fishBook.load()]).then(([, visits]) => {
      this.visits = visits;
      this.ready = true;
      this.paint();
    });
  }

  private paint() {
    const { body } = this;
    if (!body) return;
    this.kept = body.querySelector('.sb-list')?.scrollTop ?? this.kept;
    body.replaceChildren();
    if (!this.ready) return;
    if (this.tale) {
      paintBarnTale(body, this.tale, () => this.read(null));
      return;
    }
    if (!souvenirBook.loaded) {
      element('sb-empty', body).textContent = '불러오지 못했습니다.';
      return;
    }
    // 이 화면이 모르는 맵이나 종류는 그리지도 세지도 않는다.
    const maps = new Set<string>(HILL_MAP_IDS);
    const all = souvenirBook.all.filter(({ id, map }) => maps.has(map) && souvenirIcon(id));
    const fish = fishBook.all;
    const caught = fish.filter((item) => item.caught > 0).length;
    const { seen } = heartBook;
    const stamped = stampBook.all.filter((stamp) => stamp.got).length;
    const tasted = tasteBook.all.filter((taste) => taste.count > 0).length;
    element('sb-count', body).textContent =
      `모은 기념품 ${all.filter((item) => item.found).length}${fish.length ? ` · 물고기 ${caught}` : ''}${seen.length ? ` · 추억 ${seen.length}` : ''}${stamped ? ` · 도장 ${stamped}` : ''}${tasted ? ` · 음식 ${tasted}` : ''}`;
    this.paintFavor(body);
    const list = element('sb-list', body);
    if (seen.length) this.paintMemories(list, seen);
    paintStampPage(list, stampBook.all);
    paintTastePage(list, tasteBook.all);
    paintLandmarks(list);
    paintNightPage(list, this.night, (no) => {
      this.night = no;
      this.paint();
    });
    paintBarnPage(list, (talk) => this.read(talk));
    if (fish.length) this.paintFish(list, fish);
    for (const map of HILL_MAP_IDS) {
      const items = all.filter((item) => item.map === map);
      if (items.length) this.paintMap(list, map, items);
    }
    list.scrollTop = this.kept;
    this.paintDetail(body);
  }

  private read(talk: BarnTalk | null) {
    this.tale = talk;
    this.paint();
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

  /** 오늘의 부탁: 표시, 부탁한 사람, 물건과 수. 부탁이 없으면 줄이 없다 */
  private paintFavor(body: HTMLElement) {
    const favor = quests.book ? null : favorBook.today;
    if (!favor) return;
    const line = element(favor.done ? 'sb-favor done' : 'sb-favor', body);
    paintTagMark(element('', line, 'canvas') as HTMLCanvasElement, 'favor');
    element('sb-favor-name', line, 'span').textContent = favor.name;
    // 음식 부탁은 음식 그림을 함께 보인다(2026-12-27 요리)
    if (favor.kind === 'goods') element('ranch-icon', line, 'img').setAttribute('src', goodsIcon(favor.item));
    if (favor.kind === 'food') foodIcon(line, favor.item);
    element('sb-favor-what', line, 'span').textContent = favor.what;
  }

  /** 추억 묶음: 본 장면을 사람마다 한 줄씩. 누르면 도감을 닫고 다시 본다 */
  private paintMemories(list: HTMLElement, seen: readonly HeartSeen[]) {
    const card = element('sb-map sb-memories', list);
    element('sb-map-name', card).textContent = '추억';
    const people = new Map<string, HeartSeen[]>();
    for (const item of seen) people.set(item.npc, [...(people.get(item.npc) ?? []), item]);
    for (const [, items] of people) {
      const row = element('sb-memory-row', card);
      element('sb-memory-who', row, 'span').textContent = items[0].name;
      for (const item of items) {
        const button = element(item.ending ? 'sb-memory ending' : 'sb-memory', row, 'button') as HTMLButtonElement;
        button.type = 'button';
        button.textContent = item.title;
        button.addEventListener('click', () => {
          this.modal?.close();
          this.replay(item.npc, item.seq);
        });
      }
    }
  }

  /** 물고기 묶음: 목록 맨 위에 한 줄로 둔다. */
  private paintFish(list: HTMLElement, fish: readonly Fish[]) {
    const card = element('sb-map sb-fish', list);
    element('sb-map-name', card).textContent = '물고기';
    const row = element('sb-row', card);
    for (const item of fish) {
      const cell = element('sb-cell', row, 'button') as HTMLButtonElement;
      cell.type = 'button';
      cell.disabled = !item.seen;
      const got = item.caught > 0;
      cell.classList.toggle('rare', got && (item.rarity === 'rare' || item.rarity === 'epic'));
      cell.classList.toggle('chosen', FISH + item.id === this.picked);
      cell.setAttribute('aria-label', got ? item.name : '???');
      if (!item.seen) continue;
      const icon = element('sb-icon sb-fish-icon', cell, 'img') as HTMLImageElement;
      icon.alt = '';
      icon.draggable = false;
      icon.src = urlOf(got ? fishIcon(item.id) : fishShade(item.id));
      if (got) element('sb-have', cell, 'span').textContent = String(item.caught);
      else this.paintSeen(element('sb-seen', cell), item, false);
      cell.addEventListener('click', () => {
        this.picked = FISH + item.id;
        this.paint();
      });
    }
  }

  /** 본 곳과 때의 작은 그림 */
  private paintSeen(box: HTMLElement, item: Fish, withSnow: boolean) {
    const names = [item.map, item.slot, withSnow && item.snow ? 'snow' : ''].filter(Boolean);
    for (const name of names) {
      const icon = element('sb-seen-icon', box, 'img') as HTMLImageElement;
      icon.alt = '';
      icon.draggable = false;
      icon.src = urlOf(seenIcon(name));
    }
  }

  private paintFishDetail(box: HTMLElement, item: Fish) {
    const got = item.caught > 0;
    const icon = element('sb-icon sb-fish-icon', box, 'img') as HTMLImageElement;
    icon.alt = '';
    icon.src = urlOf(got ? fishIcon(item.id) : fishShade(item.id));
    const text = element('sb-text', box);
    element('sb-name', text).textContent = got ? item.name : '???';
    if (got) element('sb-note', text).textContent = item.note;
    this.paintSeen(element('sb-seen', box), item, true);
    if (got) element('sb-left', box, 'span').textContent = `${item.caught}마리`;
  }

  /** 고른 것의 이름, 설명, 가진 수. 고르기 전에도 자리를 비워 두어 창 높이가 바뀌지 않는다. */
  private paintDetail(body: HTMLElement) {
    const box = element('sb-detail', body);
    if (this.picked?.startsWith(FISH)) {
      const fish = fishBook.get(this.picked.slice(FISH.length));
      if (fish?.seen) this.paintFishDetail(box, fish);
      return;
    }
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
