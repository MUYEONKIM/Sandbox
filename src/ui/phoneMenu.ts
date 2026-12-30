import { guestTasks } from '../net/landmarkEvents';
import { quests } from '../net/quests';
import { element } from './dom';
import { sound } from '../sound/engine';
import { helpButton } from './help';
import { pixelIcon } from './pixelIcon';
import { setTouchMode, touchMode, type TouchMode } from './touch';
import './phoneMenu.css';

/**
 * 휴대폰 메뉴(2026-12-22 사용자 "핸드폰으로 해당 볼때 화면이 최대한 넓어지도록 대부분의 창들은 우측 상단의 메뉴를 클릭해서 누르면 나올 수 있도록 한다.",
 * 시안과 정한 것은 공유 노트 code-hud-menu-1222.md, PM 전달 사용자 "추천대로").
 * 손가락 화면(touch.ts TOUCH, 태블릿 포함)에서만 만든다. PC 화면은 그대로다.
 * - 늘 떠 있던 계정 줄·미니맵·채팅·펫 창·현상범·인벤토리 단추를 오른쪽 위 메뉴 단추 하나로 모은다. 닫혀 있을 때 화면에 남는 것은
 *   메뉴 단추, 왼쪽 위 화면 표시 단추(uiToggle.ts), 아래 막대, 위 가운데의 화면 돌리기 단추와 모험 줄·[귀환하기], 왼쪽 아래 '채팅' 단추다.
 * - 화면 돌리기 단추(2026-12-27 사용자 "젤 윗부분 중앙에 회전 아이콘 조그만하게"): 돌릴 수 있는 맵에서만 보이고, 누를 때마다 E처럼 90도 돈다.
 * - '채팅' 단추(2026-12-27 사용자 "채팅은 기본으로 인터페이스 좌하단에 버튼이 빠져있도록"): 메뉴 목록에서 뺐다. 화면 맨 왼쪽 아래이고
 *   (같은 날 사용자 "제일 좌측하단으로"), 채팅 창은 아래 막대 위에 열린다.
 * - 목록 맨 위는 계정 줄(닉네임·골드·접속 수), 그 아래 단추: 지도, 대륙 지도(언덕 맵과 시작마을에서, 2026-12-22), 인벤토리(모험 맵에서는 숨김), 펫,
 *   우편함(안 읽은 편지가 있을 때), 현상범(현상범이 있을 때), 소리, 로그아웃. 맨 아래 두 줄은 조작 방식(2026-12-26, 누르기·당기기)과 화면 크기(2026-12-30, 두 손가락 확대 대신 −·+).
 * - 지도·펫·현상범은 누르면 원래 자리에 열리고, 다시 누르거나 그 창의 접기 단추로 닫는다. 열어 둔 창은 이 기기에 남긴다(처음에는 모두 닫힘).
 * - 채팅 창이 닫혀 있으면 남의 사람 채팅을 아래 막대 위 왼쪽에 두 줄까지 5초 띄우고, '채팅' 단추의 숫자로 센다(펫 줄은 띄우지 않음).
 * - 목록이 열린 동안 목록 밖을 누르면 목록만 닫히고 그 누름은 게임에 가지 않는다(투명한 막). 게임은 멈추지 않는다.
 * 창을 보이고 숨기는 것은 #hud의 클래스(pm-open-*)와 phoneMenu.css가 한다. 바뀔 때만 DOM을 고친다.
 */

type Pane = 'map' | 'chat' | 'pet' | 'wanted';
const PANES: readonly Pane[] = ['map', 'chat', 'pet', 'wanted'];
/** 열어 둔 창 목록을 남기는 이름(이 브라우저, 계정 구분 없음) */
const STORAGE_KEY = 'phone-menu-open';
/** 들어온 채팅을 띄워 두는 시간과 줄 수(제가 정한 것) */
const FLASH_MS = 5000;
const FLASH_LINES = 2;
const COUNT_MAX = 99;
/** 돌리기를 누른 뒤 다 돌았는지 보는 간격(ms) */
const TURN_CHECK_MS = 150;
/** 도는 화살표(칸 하나가 2px) */
const TURN_ICON = [
  '...#####....',
  '.##.....##.#',
  '.#.......###',
  '#.......####',
  '#...........',
  '#...........',
  '#..........#',
  '#..........#',
  '.#........#.',
  '.##......##.',
  '...######...',
];

/** 창 상자. 휴대폰 메뉴에서는 그 안의 접기 단추가 창을 닫는다. */
const PANE_BOX: Record<Pane, string> = {
  map: '.minimap',
  chat: '.chat',
  pet: '.pet-status:not(.pet-guest), .pet-chip',
  wanted: '.wanted',
};

export interface PhoneMenuHost {
  /** 계정 줄(.account). 목록 맨 위로 옮긴다. 안의 우편함·소리·로그아웃 단추는 숨기고 목록 단추가 대신한다. */
  account: HTMLElement;
  /** 창을 열 때 부른다(접혀 있으면 편다, 미니맵은 다시 그린다). */
  reveal: Record<Pane, () => void>;
  /** 미니맵을 숨겼다(숨긴 동안 그리지 않는다). */
  hideMap(): void;
  /** 대륙 지도(2026-12-22): 열고 닫기, 열려 있는지, 지금 맵에서 여는지(언덕 맵과 시작마을) */
  toggleWorldMap(): void;
  worldMapOpen(): boolean;
  /** 이 맵에서 여는 지도의 이름(대륙 지도나 도시 지도). 없으면 null */
  worldMapHere(): string | null;
  /** 기념품 도감(2026-12-24) */
  toggleQuests(): void;
  toggleBook(): void;
  toggleBag(): void;
  bagOpen(): boolean;
  openMail(): void;
  toggleSound(): void;
  soundOpen(): boolean;
  /** 목록의 '소리' 단추를 소리 판이 여는 단추로 알게 한다(누를 때 판 밖 누름으로 닫히지 않게). */
  soundOpener(button: HTMLElement): void;
  signOut(): void;
  /** 화면을 90도 돌린다. 도는 중이거나 그 방향 그림을 기다리는 동안 turning이 true */
  turn(): void;
  turning(): boolean;
  /** 게임 화면 배율을 한 단계 키우거나(1) 줄인다(-1), 그럴 단계가 남았는지 */
  zoom(step: 1 | -1): void;
  canZoom(step: 1 | -1): boolean;
}

export class PhoneMenu {
  private readonly button: HTMLButtonElement;
  private readonly dot: HTMLElement;
  private readonly backdrop: HTMLElement;
  private readonly list: HTMLElement;
  private readonly items = new Map<string, HTMLButtonElement>();
  private readonly counts = new Map<string, HTMLElement>();
  private readonly flash: HTMLElement;
  private readonly turnButton: HTMLButtonElement;
  private turnTimer = 0;
  private readonly open = new Set<Pane>();
  private readonly paintZoom: () => void;
  private chatUnread = 0;
  private mailUnread = 0;

  constructor(
    private readonly root: HTMLElement,
    private readonly host: PhoneMenuHost,
  ) {
    root.classList.add('phone-menu');

    this.flash = element('pm-flash', root);
    this.chatButton();
    this.turnButton = this.makeTurnButton();

    this.backdrop = element('pm-backdrop', root);
    this.backdrop.hidden = true;
    // 목록 밖 누름: 목록만 닫는다. 막이 게임 화면을 덮고 있어 누름이 게임에 가지 않는다.
    this.backdrop.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.setList(false);
    });

    this.button = element('pm-button', root, 'button') as HTMLButtonElement;
    this.button.type = 'button';
    this.button.setAttribute('aria-label', '메뉴');
    for (let i = 0; i < 3; i++) element('pm-bar', this.button, 'span');
    this.dot = element('pm-dot', this.button, 'i');
    this.dot.hidden = true;
    this.button.addEventListener('click', () => this.setList(!this.listOpen));

    this.list = element('pm-list', root);
    this.list.hidden = true;
    this.list.append(host.account);
    const grid = element('pm-grid', this.list);
    const item = (id: string, label: string, onClick: () => void) => {
      const button = element(`pm-item pm-item-${id}`, grid, 'button') as HTMLButtonElement;
      button.type = 'button';
      button.textContent = label;
      const count = element('pm-count', button, 'span');
      count.hidden = true;
      button.addEventListener('click', onClick);
      this.items.set(id, button);
      this.counts.set(id, count);
      return button;
    };
    const pane = (id: Pane) => () => {
      this.toggle(id);
      this.setList(false);
    };
    item('map', '지도', pane('map'));
    // 대륙 지도는 지도 바로 옆(언덕 맵과 시작마을에서만 보임). 도시 구역과 그 건물 안에서는 이름이 '도시 지도'로 바뀐다.
    item('world', '대륙 지도', () => {
      this.setList(false);
      host.toggleWorldMap();
    }).hidden = true;
    item('bag', '인벤토리', () => {
      host.toggleBag();
      this.setList(false);
    });
    const quest = item('quests', '퀘스트', () => {
      this.setList(false);
      host.toggleQuests();
    });
    const updateQuests = () => { quest.hidden = !quests.book && !guestTasks.lines.length; };
    updateQuests();
    quests.onChange(updateQuests);
    guestTasks.addEventListener('change', updateQuests);
    item('book', '도감', () => {
      this.setList(false);
      host.toggleBook();
    });
    item('pet', '펫', pane('pet'));
    item('mail', '우편함', () => {
      this.setList(false);
      host.openMail();
    }).hidden = true;
    item('wanted', '현상범', pane('wanted')).hidden = true;
    // 소리 판은 목록 안 계정 줄 아래에 열리고 목록은 그대로 둔다.
    host.soundOpener(
      item('sound', '소리', () => {
        host.toggleSound();
        this.mark('sound', host.soundOpen());
      }),
    );
    item('signout', '로그아웃', () => host.signOut());
    this.controlRow();
    this.paintZoom = this.zoomRow();

    // 창의 접기 단추(−/+)는 휴대폰 메뉴에서는 그 창을 닫는다. 창 자신의 단추 처리보다 먼저 받는다.
    root.addEventListener(
      'click',
      (e) => {
        const fold = e.target instanceof Element ? e.target.closest('.fold-btn') : null;
        if (!fold) return;
        const id = PANES.find((p) => this.open.has(p) && fold.closest(PANE_BOX[p]));
        if (!id) return;
        e.stopPropagation();
        this.hide(id);
      },
      { capture: true },
    );

    const saved = loadOpen();
    for (const id of PANES) {
      if (saved.has(id)) this.show(id, false);
      else if (id === 'map') host.hideMap();
    }
  }

  get listOpen() {
    return !this.list.hidden;
  }

  closeList() {
    this.setList(false);
  }

  /** 왼쪽 아래 '채팅' 단추. 채팅 창이 열려 있는 동안에는 숨는다(phoneMenu.css). */
  private chatButton() {
    const button = element('pm-chat', this.root, 'button') as HTMLButtonElement;
    button.type = 'button';
    button.textContent = '채팅';
    const count = element('pm-count', button, 'span');
    count.hidden = true;
    this.counts.set('chat', count);
    button.addEventListener('click', () => this.show('chat'));
  }

  private makeTurnButton() {
    const button = element('pm-turn', this.root, 'button') as HTMLButtonElement;
    button.type = 'button';
    button.hidden = true;
    button.setAttribute('aria-label', '화면 돌리기');
    button.innerHTML = pixelIcon(TURN_ICON);
    button.addEventListener('click', () => {
      this.host.turn();
      // 처음 가 보는 방향은 그림을 준비하느라 바로 돌지 않을 수 있다. 다 돌 때까지 아이콘을 돌려 눌린 것을 보인다.
      if (this.turnTimer) return;
      const check = () => {
        const on = this.host.turning();
        button.classList.toggle('turning', on);
        this.turnTimer = on ? window.setTimeout(check, TURN_CHECK_MS) : 0;
      };
      check();
    });
    return button;
  }

  /** 맵에 들어갈 때: 돌릴 수 있는 맵에서만 단추를 보인다. */
  setTurnable(on: boolean) {
    this.turnButton.hidden = !on;
    this.root.classList.toggle('can-turn', on);
  }

  /** 조작 방식: 고른 단추를 눌린 모양으로 보인다. */
  private controlRow() {
    const row = element('pm-control', this.list);
    element('pm-control-label', row, 'span').textContent = '조작 방식';
    const options: readonly (readonly [TouchMode, string])[] = [
      ['tap', '누르기'],
      ['pull', '당기기'],
    ];
    const buttons = options.map(([mode, label]) => {
      const button = element(`pm-mode pm-mode-${mode}`, row, 'button') as HTMLButtonElement;
      button.type = 'button';
      button.textContent = label;
      button.addEventListener('click', () => {
        setTouchMode(mode);
        paint();
      });
      return { mode, button };
    });
    const paint = () => {
      for (const { mode, button } of buttons) {
        const on = mode === touchMode();
        button.classList.toggle('chosen', on);
        button.setAttribute('aria-pressed', String(on));
      }
    };
    paint();
    helpButton(row, 'control', { place: 'inline', anchor: this.list });
  }

  /** 화면 크기: 더 키우거나 줄일 수 없으면 그 단추를 끈다. 목록을 열 때 부를 함수를 돌려준다. */
  private zoomRow() {
    const row = element('pm-control', this.list);
    element('pm-control-label', row, 'span').textContent = '화면 크기';
    const options: readonly (readonly [1 | -1, string, string])[] = [
      [-1, '−', '화면 작게'],
      [1, '+', '화면 크게'],
    ];
    const buttons = options.map(([step, label, name]) => {
      const button = element('pm-mode pm-zoom', row, 'button') as HTMLButtonElement;
      button.type = 'button';
      button.textContent = label;
      button.setAttribute('aria-label', name);
      button.addEventListener('click', () => {
        this.host.zoom(step);
        paint();
      });
      return { step, button };
    });
    const paint = () => {
      for (const { step, button } of buttons) button.disabled = !this.host.canZoom(step);
    };
    return paint;
  }

  /** 남의 사람 채팅 한 줄(ChatBox.onPeople). 채팅 창이 닫혀 있으면 띄우고 센다. */
  chatLine(author: string, text: string, everyone: boolean) {
    if (this.open.has('chat')) return;
    this.chatUnread++;
    this.paintCounts();
    const line = element('pm-flash-line', this.flash);
    if (everyone) element('pm-flash-tag', line, 'span').textContent = '[전체]';
    element('pm-flash-author', line, 'span').textContent = author;
    element('pm-flash-text', line, 'span').textContent = text;
    while (this.flash.childElementCount > FLASH_LINES) this.flash.firstElementChild?.remove();
    window.setTimeout(() => line.remove(), FLASH_MS);
  }

  /** 안 읽은 편지 수(Mail.onUnread) */
  setMail(count: number) {
    if (count === this.mailUnread) return;
    this.mailUnread = count;
    this.items.get('mail')!.hidden = count === 0;
    this.paintCounts();
  }

  /** 현상범 수(WantedPanel.onChange). 없으면 '현상범' 단추를 숨긴다(PC에서도 명단이 숨음). */
  setWanted(count: number) {
    const button = this.items.get('wanted')!;
    if (button.hidden !== (count === 0)) button.hidden = count === 0;
  }

  private toggle(id: Pane) {
    if (this.open.has(id)) this.hide(id);
    else this.show(id);
  }

  private show(id: Pane, save = true) {
    if (this.open.has(id)) return;
    this.open.add(id);
    this.root.classList.add(`pm-open-${id}`);
    this.host.reveal[id]();
    if (id === 'chat') {
      this.chatUnread = 0;
      this.flash.replaceChildren();
      this.paintCounts();
    }
    if (save) this.save();
  }

  private hide(id: Pane) {
    if (!this.open.delete(id)) return;
    this.root.classList.remove(`pm-open-${id}`);
    if (id === 'map') this.host.hideMap();
    this.save();
  }

  private setList(open: boolean) {
    if (open === !this.list.hidden) return;
    this.list.hidden = !open;
    this.backdrop.hidden = !open;
    this.button.classList.toggle('chosen', open);
    sound.play(open ? 'ui_open' : 'ui_close');
    if (!open) return;
    // 열려 있는 창의 단추는 고른 모양(바뀔 때만 고침)
    for (const id of PANES) this.mark(id, this.open.has(id));
    this.mark('bag', this.host.bagOpen());
    this.mark('sound', this.host.soundOpen());
    this.paintZoom();
    const world = this.items.get('world')!;
    const chart = this.host.worldMapHere();
    if (world.hidden === (chart !== null)) world.hidden = !world.hidden;
    // 단추 이름은 그 맵에서 여는 지도 이름(글자는 첫 자식, 뒤는 숫자 표시)
    if (chart && world.firstChild && world.firstChild.nodeValue !== chart) world.firstChild.nodeValue = chart;
    this.mark('world', this.host.worldMapOpen());
  }

  private mark(id: string, on: boolean) {
    const button = this.items.get(id);
    if (button && button.classList.contains('chosen') !== on) button.classList.toggle('chosen', on);
  }

  /** '채팅'·'우편함' 단추의 숫자와 메뉴 단추의 점(안 읽은 편지) */
  private paintCounts() {
    this.paintCount('chat', this.chatUnread);
    this.paintCount('mail', this.mailUnread);
    const dot = this.mailUnread === 0;
    if (this.dot.hidden !== dot) this.dot.hidden = dot;
  }

  private paintCount(id: string, n: number) {
    const count = this.counts.get(id)!;
    const text = n > COUNT_MAX ? `${COUNT_MAX}+` : String(n);
    if (count.hidden !== (n === 0)) count.hidden = n === 0;
    if (n && count.textContent !== text) count.textContent = text;
  }

  private save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify([...this.open]));
    } catch {
      // 저장하지 못해도 지금 화면에서는 바뀐다.
    }
  }
}

function loadOpen(): Set<Pane> {
  try {
    const list: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
    return new Set(Array.isArray(list) ? PANES.filter((id) => list.includes(id)) : []);
  } catch {
    return new Set();
  }
}
