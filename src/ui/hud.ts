import { paintMemoPadIcon } from '../art/drops';
import { FURNITURE_KIND_IDS, FURNITURE_KINDS, type FurnitureKind } from '../game/furnitureKinds';
import { HOTBAR_SIZE, MEMO_SLOT, TABS, type Inventory, type TabId } from '../game/inventory';
import { formatNumber, levelNeed } from '../game/level';
import { goldText, type Gold } from '../game/gold';
import { isRegionCrop } from '../game/farm';
import { cropOfSeed, isPotion, isSeed, isWeapon, paintItem, paintWeaponIcon, type GearRef, type ItemId, type PotionId, type SeedId } from '../items';
import { goldTier } from '../art/goldArt';
import { element } from './dom';
import { foldButton } from './fold';
import { helpButton } from './help';
import type { MyStatus } from './info';
import { pixelIcon } from './pixelIcon';
import { COUNT, countUp, type Counting } from './countUp';
import { LevelBar, type LevelPlayOptions } from './levelUpAnim';
import './touch.css';
import { sound } from '../sound/engine';

/**
 * 아이콘 그림 주소. 처음 보일 때 한 번 그려 둔다(2026-11-27 코드 세션 7: 블록이 1,500개를 넘어 Hud를 만들 때 모두 그리면 1.7초 걸려서).
 * 그림을 읽은 뒤(Hud를 만든 뒤)에만 부른다.
 */
const iconCache = new Map<string, string>();
/** level은 자루의 강화 단계(2026-11-28 무기 금빛): +20부터 금빛 아이콘이고 캐시 키는 '종류:금빛 단계'다. */
function iconUrl(id: Exclude<ItemId, GearRef>, level = 0) {
  const tier = isWeapon(id) ? goldTier(level) : 0;
  const key = tier ? `${id}:${tier}` : id;
  let url = iconCache.get(key);
  if (!url) {
    url = (isWeapon(id) ? paintWeaponIcon(id, level) : paintItem(id)).toDataURL();
    iconCache.set(key, url);
  }
  return url;
}

const TOAST_MS = 3500;

/** 띄운 알림 하나. 떠 있는 동안 글을 바꿀 수 있다. */
export interface Toast {
  readonly alive: boolean;
  /** 글을 바꾸고 사라지는 때를 다시 센다. 이미 사라졌으면 false */
  retitle(text: string): boolean;
}

/** 한 장에 모을 알림. add는 앞의 것에 더해지는 수들이고 title은 더한 수로 제목을 쓴다 */
export interface ToastSame {
  key: string;
  add: readonly number[];
  title(sum: readonly number[]): string;
}

/** 한 번에 보이는 알림의 수 */
const TOAST_SHOWN = 2;
/** 자리를 내줄 때 이보다 오래 본 알림은 다시 띄우지 않고, 그보다 짧게 본 것만 뒤에 다시 띄운다 */
const TOAST_SEEN_MS = 2000;

interface ToastCard {
  box: HTMLElement;
  key: string;
  stay: boolean;
  ms: number;
  sum: readonly number[];
  timer: number;
  /** 지금 글이 화면에 보인 시간(ms). since는 이번에 뜬 때 */
  seen: number;
  since: number;
}

/** 왼쪽 위 조작 안내: [이름, 키들, 덧붙임] */
const HELP_ROWS: [string, string[], string?][] = [
  ['이동', ['WASD', '방향키'], '두 키는 대각선'],
  ['달리기 · 점프', ['Shift', 'Space']],
  ['선택', ['1~9'], '메모장 0'],
  ['인벤토리 · 채팅', ['I', 'Enter']],
  ['도감', ['B']],
  ['말걸기 · 줍기 · 작업', ['F']],
  ['가구 쓰기', ['F']],
  ['설치 · 공격', ['좌클릭']],
  ['회수', ['우클릭']],
  ['재장전 · 가구 돌리기', ['R']],
  ['맵 이동', ['귀퉁이 포탈']],
  ['인터페이스 숨기기', ['U']],
  ['이 안내 닫기', ['H']],
];

/** 조작 안내를 한 번 보였는지 브라우저에 남기는 이름(2026-11-13 사용자 요청 "단축키 화면은 H로 여닫기") */
const HELP_CLOSED_KEY = 'help-closed';

/** 인벤토리 창의 작은 탭: 블록과 무기 탭(inventory.ts의 TABS)과 주운 메모 탭 */
type BagTab = TabId | 'memo' | 'petfood' | 'food';
const BAG_TABS: Record<BagTab, string> = { ...TABS, memo: '메모', petfood: '먹이', food: '음식' };
/**
 * 큰 탭과 그 안의 작은 탭(2026-11-25 사용자 "꾸미기 탭, 전투(무기, 포션) 탭, 농사 탭, 메모 탭 이렇게 나뉘면 괜찮다").
 * 꾸미기 안 차례(타일·장식품·가구·벽·벽지, 벽지는 2026-11-25 사용자 "따로 '벽지' 탭으로")와 전투 안 차례(무기·포션)는 PM이 정했다. 작은 탭이 하나뿐인 큰 탭은 작은 탭 줄을 숨긴다.
 */
type BagGroup = 'build' | 'battle' | 'farm' | 'memo' | 'pet';
const BAG_GROUPS: { id: BagGroup; label: string; tabs: BagTab[] }[] = [
  { id: 'build', label: '꾸미기', tabs: ['tile', 'decor', 'furniture', 'wall', 'paper'] },
  // 음식(2026-12-27 요리): 먹어 두면 다음 모험에 붙는다. 그리는 것은 main.ts(setFoodRenderer)다.
  { id: 'battle', label: '전투', tabs: ['weapon', 'potion', 'food'] },
  { id: 'farm', label: '농사', tabs: ['seed'] },
  { id: 'memo', label: '메모', tabs: ['memo'] },
  // 펫(2026-11-28): 가진 펫 간식과 먹이(작물·붕어·풀). 단축키 칸에는 넣지 않고 펫 상태 창 [먹이주기]로 준다.
  { id: 'pet', label: '펫', tabs: ['petfood'] },
];

/** 끌고 있는 것: 단축키 칸에서 집었으면 칸 번호, 인벤토리 목록에서 집었으면 그 물건 */
type Drag = { from: number } | { item: ItemId };

/** I 창의 탭(2026-11-12 사용자 요청 "정보창, 인벤토리 탭으로 나뉜다"). 처음엔 정보창, 그 뒤로는 마지막에 본 탭이 열린다. */
const VIEWS = { info: '정보창', bag: '인벤토리' } as const;
type View = keyof typeof VIEWS;

/** 화면 위 UI: 단축키 칸, 인벤토리 창, 조작 안내 */
/** 정보 칸에 보일 판 값(글은 부르는 쪽이 bigText로 만든다) */
export interface RunStatus {
  level: string;
  exp: string;
  need: string;
  /** 다음 판 레벨까지 찬 몫(0~1) */
  ratio: number;
  hp: string;
}

export class Hud {
  private readonly panel: HTMLElement;
  /** 화면 왼쪽 위에 세로로 쌓는 칸(조작 안내, 현상범 명단) */
  readonly topLeft: HTMLElement;
  private help!: HTMLElement;
  private helpClosed!: HTMLButtonElement;
  /** 정보창 탭의 내용이 들어가는 칸. 그리는 것은 InfoView다. */
  readonly infoPane: HTMLElement;
  private readonly bagPane: HTMLElement;
  private readonly viewButtons = new Map<View, HTMLButtonElement>();
  private view: View = 'info';
  private renderInfo: (() => void) | null = null;
  /** 정보창에 보일 레벨, 경험치, 체력. setLevel, setHp가 고친다. */
  readonly status: MyStatus = { level: 1n, exp: 0, hp: 0, maxHp: 0 };
  private readonly pickedName: HTMLElement;
  private readonly pickedIcon: HTMLImageElement;
  /** 휴대폰에서 인벤토리를 여닫는 버튼 */
  private readonly bagButton: HTMLButtonElement;
  /** 든 총의 남은 탄("12 / 12", 재장전 중). 든 것 이름 옆에 쓴다. */
  private ammo: string | null = null;
  private readonly levelText: HTMLElement;
  /** 레벨 글 안의 숫자(.lv-num). 레벨 업 때 숫자만 튀어 오른다. 글 모양(마을, 모험, 쉬는 중)이 바뀔 때 새로 만든다. */
  private levelNum!: HTMLElement;
  private labelMode: 'town' | 'run' | 'none' | '' = '';
  /** 정보 칸 막대에 지금 보이는(애니메이션이 끝나면 보일) 레벨과 몫. 레벨 업 애니메이션이 여기서 시작한다. 글 모양이 바뀌면 비운다. */
  private shownBar: { level: bigint; ratio: number } | null = null;
  /** 정보 칸 EXP 막대와 레벨 업 애니메이션(levelUpAnim.ts). onLevel은 GameScene이 내 이름표에 잇는다. */
  readonly bar: LevelBar;
  private readonly statusBox: HTMLElement;
  /**
   * 모험 맵에 있는 동안 정보 칸에 보일 판 값(2026-11-18 사용자 "게임에 들어가면 인게임 레벨이 나오도록", 디자인 adventure-ui.md 14절).
   * null이면 마을 값, 'none'이면 모험 맵이지만 판이 없음. 마을 값은 그동안에도 status에 모아 두었다가 돌아오면 다시 그린다.
   */
  private run: RunStatus | 'none' | null = null;
  private shownRun = '';
  private readonly expFill: HTMLElement;
  private readonly expText: HTMLElement;
  private readonly dragIcon: HTMLImageElement;
  private readonly slots: HTMLElement[] = [];
  /** 0번 키 칸: 언제나 메모장(inventory.ts의 MEMO_SLOT) */
  private readonly memoSlot: HTMLElement;
  private readonly memoIcon = paintMemoPadIcon().toDataURL();
  private readonly bag: HTMLElement;
  private readonly bagHint: HTMLElement;
  /** 인벤토리의 '메모' 탭 내용. 그리는 것은 GroundUi다. */
  private readonly memoPane: HTMLElement;
  private renderMemos: ((pane: HTMLElement) => void) | null = null;
  private readonly petPane: HTMLElement;
  private renderPet: ((pane: HTMLElement) => void) | null = null;
  private readonly foodPane: HTMLElement;
  private renderFood: ((pane: HTMLElement) => void) | null = null;
  private readonly bagGold: HTMLElement;
  private readonly tabButtons = new Map<BagTab, HTMLButtonElement>();
  private readonly groupButtons = new Map<BagGroup, HTMLButtonElement>();
  private readonly subTabs: HTMLElement;
  /** 가구 탭 안의 작은 분류 줄(2026-11-27 사용자 "가구도 내부에 탭이 나뉘어 지면 좋겠다", 분류는 PM이 정함) */
  private readonly kindTabs: HTMLElement;
  private readonly kindButtons = new Map<FurnitureKind, HTMLButtonElement>();
  /** 가구 탭에서 고른 분류(이번 접속 동안 기억, 처음은 침대) */
  private kind: FurnitureKind = FURNITURE_KIND_IDS[0];
  private tab: BagTab = 'tile';
  private group: BagGroup = 'build';
  /** 큰 탭마다 마지막에 본 작은 탭(이번 접속 동안, PM이 정함) */
  private readonly lastTab = new Map<BagGroup, BagTab>();
  /** 가진 포션 개수(main에서 economy로 이음) */
  potionCount: (id: PotionId) => number = () => 0;
  /** 가진 씨앗 개수(main에서 economy로 이음) */
  seedCount: (id: SeedId) => number = () => 0;
  /** 휴대폰에서 고른 포션 칸을 한 번 더 눌렀다 */
  onUsePotion?: () => void;
  /** 아래 막대를 쓰는 중(칸을 고름, 놓기, 싸움, 다침): 접혀 있으면 잠깐 편다(barFold.ts) */
  onBarUse?: () => void;
  /** 놓을 자리를 고르거나 물건을 끄는 중: 펴진 아래 막대를 펴 둔다(접힌 것을 펴지는 않음) */
  onBarKeep?: () => void;
  private shownSelected = -1;
  /** 고른 칸을 한 번 더 눌렀을 때(포션 말고): 총은 재장전, 가구는 돌리기. 없으면 가구만 돌린다. */
  onReselect?: () => void;
  /** 인벤토리의 골드 '버리기' 버튼을 누르면 부른다(main.ts가 정한다). */
  onDropGold: (() => void) | null = null;
  private readonly connection: HTMLElement;
  private readonly hpFill: HTMLElement;
  private readonly hpText: HTMLElement;
  private readonly downNotice: HTMLElement;
  private readonly gold: HTMLElement;
  /** 계정 줄 골드: 보이는(오르기가 끝나면 보일) 값, 받은 값, 오르는 중, 붙잡음(모험 결과 화면 동안, 마을에 서면 오름) */
  private goldShown: Gold | null = null;
  private goldTarget: Gold | null = null;
  private goldCount: Counting | null = null;
  private goldHeld = false;
  /** 정보 칸 EXP 글이 오르는 중(마을 경험치가 같은 레벨에서 늘 때) */
  private expCount: Counting | null = null;
  private readonly toastBox: HTMLElement;
  private readonly shownToasts: ToastCard[] = [];
  private readonly waitingToasts: ToastCard[] = [];
  private readonly announceBox: HTMLElement;
  private readonly accountName: HTMLElement;
  /** 계정 줄의 접속자 수(모든 맵을 합친 수). 수가 바뀔 때만 고친다. */
  private readonly online: HTMLElement;
  private popupBox: HTMLElement | null = null;
  private drag: Drag | null = null;

  constructor(
    root: HTMLElement,
    side: HTMLElement,
    private readonly inventory: Inventory,
    nickname: string,
    onSignOut: () => void,
  ) {
    // 계정 줄(2026-12-28 평소 화면 비우기): 골드와 접속 수만 두고, 닉네임과 단추들은 메뉴 단추로 여는 판(.account-more)에 둔다.
    // 휴대폰에서는 휴대폰 메뉴가 통째로 가져가 한 줄로 편다(phoneMenu.css).
    const account = element('account', side);
    this.gold = element('account-gold', account, 'span');
    this.online = element('account-online', account, 'span');
    this.online.hidden = true;
    const more = element('account-more', account);
    this.accountName = element('account-name', more, 'span');
    this.accountName.textContent = nickname;
    accountMenu(account, more);
    const signOut = element('account-signout', more, 'button') as HTMLButtonElement;
    signOut.type = 'button';
    signOut.textContent = '로그아웃';
    signOut.addEventListener('click', onSignOut);

    this.toastBox = element('toasts', root);
    this.announceBox = element('announce', root);

    this.connection = element('connection', root);
    this.connection.textContent = '서버에 연결하는 중입니다';

    /** 왼쪽 위 칸: 조작 안내와 그 아래 현상범 명단 */
    this.topLeft = element('top-left', root);
    // 항목마다 한 줄, 키는 키보드 단추 모양(2026-11-13 사용자 "글자만 이어져 있어 가독성이 떨어진다").
    const help = element('help', this.topLeft);
    this.help = help;
    for (const [label, keys, note] of HELP_ROWS) {
      element('help-label', help, 'span').textContent = label;
      const row = element('help-keys', help, 'span');
      keys.forEach((key, i) => {
        if (i) element('help-or', row, 'span').textContent = '/';
        element('help-key', row, 'kbd').textContent = key;
      });
      if (note) element('help-note', row, 'span').textContent = note;
    }
    // 열린 안내 오른쪽 위의 접기 버튼(2026-11-16 창 접기, ui-minimize.md). H와 같은 일을 한다.
    help.classList.add('foldable');
    foldButton(help, () => this.toggleHelp());
    // 닫아 두면 화면 표시 단추 옆의 '?' 하나만 남는다.
    this.helpClosed = element('help-open', this.topLeft, 'button') as HTMLButtonElement;
    this.helpClosed.type = 'button';
    this.helpClosed.tabIndex = -1;
    this.helpClosed.textContent = '?';
    this.helpClosed.title = '조작 안내 (H)';
    this.helpClosed.setAttribute('aria-label', '조작 안내');
    this.helpClosed.addEventListener('pointerdown', (e) => e.preventDefault());
    this.helpClosed.addEventListener('click', () => this.toggleHelp());
    // 처음 온 사람에게 한 번만 열린다(2026-12-28). 연 것을 바로 남겨 다음부터는 닫힌 채로 시작한다.
    let first = false;
    try {
      first = localStorage.getItem(HELP_CLOSED_KEY) === null;
      if (first) localStorage.setItem(HELP_CLOSED_KEY, '1');
    } catch {
      // 저장소를 못 쓰면 닫힌 채로 시작한다.
    }
    this.showHelp(first);

    this.panel = element('panel', root);
    this.panel.hidden = true;
    const views = element('panel-views', this.panel);
    for (const [id, label] of Object.entries(VIEWS) as [View, string][]) {
      const button = element('panel-view', views, 'button') as HTMLButtonElement;
      button.type = 'button';
      button.textContent = label;
      button.addEventListener('click', () => {
        this.view = id;
        this.render();
      });
      this.viewButtons.set(id, button);
    }
    // 콘텐츠 설명 ?(2026-12-05): 탭 줄 오른쪽 끝. 정보창이면 정보창 글, 인벤토리면 큰 탭(꾸미기·전투·그 밖)에 따른 글.
    helpButton(views, () => (this.view === 'info' ? 'info' : this.group === 'build' ? 'build' : this.group === 'battle' ? 'combat' : 'bag'), {
      place: 'inline',
      anchor: this.panel,
    });
    // 휴대폰 메뉴(2026-12-22)에서는 '인벤토리' 단추가 메뉴 안으로 들어가 창을 닫는 ×를 탭 줄 끝에 둔다. 마우스 화면에서는 숨긴다(phoneMenu.css).
    const closeBag = element('panel-close', views, 'button') as HTMLButtonElement;
    closeBag.type = 'button';
    closeBag.setAttribute('aria-label', '닫기');
    closeBag.addEventListener('click', () => this.close());
    this.infoPane = element('panel-pane', this.panel);
    this.bagPane = element('panel-pane', this.panel);
    // 가진 골드와 버리기 버튼(2026-11-13 사용자 요청 "인벤토리에서 나의 골드 옆에 '버리기' 버튼")
    const goldRow = element('bag-gold', this.bagPane);
    element('bag-gold-label', goldRow, 'span').textContent = '골드';
    this.bagGold = element('bag-gold-amount', goldRow, 'span');
    const dropGold = element('bag-gold-drop', goldRow, 'button') as HTMLButtonElement;
    dropGold.type = 'button';
    dropGold.textContent = '버리기';
    dropGold.addEventListener('click', () => this.onDropGold?.());
    const groups = element('bag-tabs bag-groups', this.bagPane);
    for (const { id, label, tabs } of BAG_GROUPS) {
      const button = element('bag-tab bag-group', groups, 'button') as HTMLButtonElement;
      button.type = 'button';
      button.textContent = label;
      button.addEventListener('click', () => {
        this.group = id;
        this.tab = this.lastTab.get(id) ?? tabs[0];
        this.render();
      });
      button.dataset.group = id;
      this.groupButtons.set(id, button);
    }
    this.subTabs = element('bag-tabs bag-subtabs', this.bagPane);
    for (const { id: group, tabs } of BAG_GROUPS) {
      for (const id of tabs) {
        const button = element('bag-tab bag-subtab', this.subTabs, 'button') as HTMLButtonElement;
        button.type = 'button';
        button.textContent = BAG_TABS[id];
        button.addEventListener('click', () => {
          this.tab = id;
          this.lastTab.set(group, id);
          this.render();
        });
        this.tabButtons.set(id, button);
      }
    }
    // 가구 탭 안의 작은 분류: 받침 아래에 붙은 서랍 모양 줄(제가 정한 모양). 가구 탭일 때만 보인다.
    this.kindTabs = element('bag-kinds', this.bagPane);
    this.kindTabs.dataset.group = 'build';
    for (const kind of FURNITURE_KIND_IDS) {
      const button = element('bag-kind', this.kindTabs, 'button') as HTMLButtonElement;
      button.type = 'button';
      button.textContent = FURNITURE_KINDS[kind];
      button.addEventListener('click', () => {
        this.kind = kind;
        this.render();
      });
      this.kindButtons.set(kind, button);
    }
    this.bag = element('slots bag', this.bagPane);
    this.memoPane = element('memo-bag', this.bagPane);
    this.petPane = element('pet-bag', this.bagPane);
    this.petPane.hidden = true;
    this.foodPane = element('food-bag', this.bagPane);
    this.foodPane.hidden = true;
    this.bagHint = element('bag-hint', this.bagPane);
    this.bagHint.textContent =
      '아래 단축키 칸으로 끌어다 놓거나, 누르면 지금 고른 칸에 들어갑니다. 단축키 칸에서 이 창으로 끌면 칸이 비워집니다. 가구는 R(휴대폰은 고른 칸을 한 번 더 누름)로 방향을 돌립니다.';

    this.downNotice = element('down-notice', root);
    this.downNotice.textContent = '쓰러졌습니다. 잠시 후 포탈 앞에서 다시 시작합니다.';
    this.downNotice.hidden = true;

    const bottom = element('bottom', root);

    const status = (this.statusBox = element('status', bottom));
    this.levelText = element('status-level', status);
    const exp = element('exp', status);
    this.expFill = element('exp-fill', exp);
    const flash = element('lv-flash', exp);
    this.expText = element('exp-text', exp);
    this.bar = new LevelBar(exp, this.expFill, flash);
    this.labelFor('town');
    const hp = element('hp', status);
    this.hpFill = element('hp-fill', hp);
    this.hpText = element('hp-text', hp);

    const picked = element('picked', bottom);
    this.pickedIcon = element('picked-icon', picked, 'img') as HTMLImageElement;
    this.pickedIcon.alt = '';
    this.pickedName = element('picked-name', picked);

    // 휴대폰에는 I 키가 없어 아래 막대에 인벤토리를 여닫는 버튼을 둔다(에이전트가 정함). 마우스 화면에서는 숨긴다(style.css).
    this.bagButton = element('bag-button', bottom, 'button') as HTMLButtonElement;
    this.bagButton.type = 'button';
    this.bagButton.textContent = '인벤토리';
    this.bagButton.addEventListener('click', () => this.toggle());

    const hotbar = element('slots hotbar', bottom);

    for (let i = 0; i < HOTBAR_SIZE; i++) this.slots.push(this.createSlot(i, hotbar));
    this.memoSlot = element('slot memo-slot', hotbar);
    this.memoSlot.title = '메모장: 좌클릭하면 쪽지를 써서 선 자리에 놓습니다';
    const memoIcon = element('slot-icon', this.memoSlot, 'img') as HTMLImageElement;
    memoIcon.draggable = false;
    memoIcon.alt = '';
    memoIcon.src = this.memoIcon;
    element('slot-key', this.memoSlot).textContent = '0';

    this.dragIcon = element('drag-icon', root, 'img') as HTMLImageElement;
    this.dragIcon.hidden = true;

    root.addEventListener('pointerdown', (e) => this.onPointerDown(e));
    window.addEventListener('pointermove', (e) => this.moveDragIcon(e));
    window.addEventListener('pointerup', (e) => this.onPointerUp(e));

    inventory.onChange(() => this.render());
    this.render();
  }

  get isOpen() {
    return !this.panel.hidden;
  }

  /** 끊겼으면 이유를 문구 옆에 작게 쓴다. 원인을 알아보는 데 쓴다. */
  setConnected(connected: boolean, reason: string | null = null) {
    // 이어져 있다가 끊긴 때만(처음 붙는 중에는 내지 않는다)
    if (!connected && this.connection.hidden) sound.play('disconnect');
    this.connection.hidden = connected;
    this.connection.textContent = reason ? `서버에 연결하는 중입니다 (${reason})` : '서버에 연결하는 중입니다';
  }

  setHp(hp: number, max: number) {
    if (hp < this.status.hp) this.onBarUse?.();
    this.status.hp = hp;
    this.status.maxHp = max;
    this.refreshInfo();
    if (this.run) return;
    this.hpFill.style.width = `${Math.min(hp / max, 1) * 100}%`;
    this.writeHp(formatNumber(hp), formatNumber(max));
  }

  /** 숫자가 길면 한 줄의 글씨를 줄이고, 일곱 자리부터는 현재와 최대를 두 줄로 나눈다. */
  private writeHp(hp: string, max = '') {
    const pair = max.length > 7;
    const line = hp ? `HP ${hp}` : '';
    const text = max ? line + (pair ? '\n/ ' : ' / ') + max : line;
    const length = pair ? Math.max(line.length, max.length + 2) : text.length;
    const size = length > 21 ? 9 : length > 18 ? 10 : 11;
    this.hpText.parentElement!.classList.toggle('hp-pair', pair);
    this.hpText.style.font = pair || length > 16 ? `700 ${size}px/${pair ? 11 : 12}px 'Malgun Gothic', sans-serif` : '';
    this.hpText.textContent = text;
  }

  /**
   * 마을 레벨과 경험치. leveled면 막대가 차고 번쩍이며 숫자가 오르는 애니메이션을 돌리고 true를 준다
   * (그때 내 이름표 숫자는 bar.onLevel이 같은 때에 바꾼다). 모험 맵에 있으면 값만 모아 둔다.
   */
  setLevel(level: bigint, exp: number, leveled = false, options?: LevelPlayOptions) {
    const before = this.status;
    const grew = !leveled && this.labelMode === 'town' && level === before.level && exp > before.exp;
    const fromExp = before.exp;
    this.status.level = level;
    this.status.exp = exp;
    this.refreshInfo();
    if (this.run) return false;
    const need = levelNeed(level);
    const needText = formatNumber(need);
    const expText = (n: bigint) => `EXP ${formatNumber(n)} / ${needText}`;
    this.expCount?.finish();
    this.expCount = null;
    // 같은 레벨에서 경험치가 늘면(일·노동) EXP 글도 450ms 동안 오른다(PM 2026-11-18 "마을 일·노동으로 얻는 골드·경험치에도 같은 오르기").
    this.expText.style.font = expFont(expText(BigInt(exp)));
    if (grew) this.expCount = countUp([{ el: this.expText, from: BigInt(fromExp), to: BigInt(exp), fmt: expText }], COUNT.gold);
    else this.expText.textContent = expText(BigInt(exp));
    return this.showBar('town', level, Math.min(exp / need, 1), leveled, options);
  }

  /**
   * 모험 맵에서는 정보 칸을 모험 값으로 바꾼다: "모험" 보라 표 + 연보라 "Lv 1,234", 보라 EXP 막대(다음 모험 레벨까지), 늘 가득인 모험 HP.
   * 'none'(모험 중이 아님)이면 "쉬는 중"과 빈 막대, null이면 마을 값으로 돌아간다. 글이 바뀔 때만 DOM을 고친다.
   * leveled면 레벨 업 애니메이션을 돌리고 true를 준다(setLevel과 같음).
   */
  setRun(run: RunStatus | 'none' | null, leveled = false, options?: LevelPlayOptions) {
    const key = run === null || run === 'none' ? String(run) : `${run.level}|${run.exp}|${run.hp}`;
    if (key === this.shownRun && !leveled) return false;
    const wasRun = this.run !== null;
    this.shownRun = key;
    this.run = run;
    this.statusBox.classList.toggle('adv-run', run !== null);
    if (run === null) {
      if (wasRun) {
        // 마을 값으로 다시 그린다.
        const { level, exp, hp, maxHp } = this.status;
        this.setLevel(level, exp);
        if (maxHp) this.setHp(hp, maxHp);
      }
      return false;
    }
    this.expCount?.finish();
    this.expCount = null;
    if (run === 'none') {
      this.bar.finish();
      this.shownBar = null;
      this.labelFor('none');
      this.bar.set(0);
      this.expText.textContent = '';
      this.expText.style.font = '';
      this.hpFill.style.width = '0%';
      this.writeHp('');
      return false;
    }
    this.expText.textContent = `EXP ${run.exp} / ${run.need}`;
    this.expText.style.font = expFont(this.expText.textContent);
    this.hpFill.style.width = '100%';
    this.writeHp(run.hp);
    let level = 1n;
    try {
      level = BigInt(run.level);
    } catch {
      // 글자가 이상하면 1로 둔다.
    }
    return this.showBar('run', level, run.ratio, leveled, options);
  }

  /** 정보 칸 레벨 글의 지금 모양(마을, 모험, 쉬는 중) */
  get barMode() {
    return this.labelMode;
  }

  /** 레벨 업 애니메이션이 끝날 때(건너뛰어도) 풀린다. 돌고 있지 않으면 바로. */
  levelShown() {
    return this.bar.done();
  }

  /** 레벨 업 애니메이션을 곧바로 끝 모습으로(다음 전투를 시작할 때) */
  finishLevel() {
    this.bar.finish();
  }

  /** 정보 칸의 레벨 숫자와 막대. 같은 글 모양에서 레벨이 올랐으면 애니메이션, 아니면 바로(막대는 CSS transition 0.15s). */
  private showBar(mode: 'town' | 'run', level: bigint, ratio: number, leveled: boolean, options?: LevelPlayOptions) {
    const before = this.labelMode === mode ? this.shownBar : null;
    this.shownBar = { level, ratio };
    this.bar.finish();
    this.labelFor(mode);
    this.levelText.style.font = levelFont(formatNumber(level));
    if (leveled && before && level > before.level) {
      this.bar.play(before.level, level, before.ratio, ratio, { label: this.levelNum, fmt: formatNumber }, options);
      return true;
    }
    this.levelNum.textContent = formatNumber(level);
    this.bar.set(ratio);
    return false;
  }

  /** 레벨 글의 모양: 마을 "Lv. 숫자", 모험 [모험] "Lv. 숫자", 모험 중이 아님 [모험] "쉬는 중". 모양이 바뀔 때만 다시 만든다. */
  private labelFor(mode: 'town' | 'run' | 'none') {
    if (this.labelMode === mode) return;
    this.labelMode = mode;
    this.levelText.style.font = '';
    this.levelText.replaceChildren();
    this.levelText.classList.toggle('empty', mode === 'none');
    if (mode !== 'town') {
      const badge = document.createElement('span');
      badge.className = 'adv-run-badge';
      badge.textContent = '모험';
      this.levelText.append(badge);
    }
    if (mode === 'none') {
      this.levelText.append('쉬는 중');
      return;
    }
    this.levelText.append('Lv. ');
    this.levelNum = document.createElement('span');
    this.levelNum.className = 'lv-num';
    this.levelText.append(this.levelNum);
  }

  /** 숨은 장소를 찾았을 때 화면 위쪽 가운데에 이름을 크게 띄웠다가 지운다. */
  announce(text: string) {
    this.announceBox.textContent = text;
    // 클래스를 뗀 상태를 브라우저가 한 번 계산하게 해야 다시 붙일 때 애니메이션이 처음부터 돈다.
    this.announceBox.classList.remove('show');
    void this.announceBox.offsetWidth;
    this.announceBox.classList.add('show');
  }

  /** 화면 가운데 작은 팝업창. 누르거나 8초가 지나면 닫힌다. 숨은 방에 들어간 사람에게만 띄운다. */
  popup(text: string) {
    this.popupBox?.remove();
    const box = element('popup', this.announceBox.parentElement!);
    element('popup-text', box).textContent = text;
    const close = element('popup-close', box, 'button') as HTMLButtonElement;
    close.type = 'button';
    close.textContent = '확인';
    const dismiss = () => {
      box.remove();
      if (this.popupBox === box) this.popupBox = null;
    };
    box.addEventListener('click', dismiss);
    window.setTimeout(dismiss, 8000);
    this.popupBox = box;
  }

  /** 맵을 떠난다: 그 방에서 띄운 큰 이름과 팝업을 닫는다. 새 방의 것은 이 뒤에 뜬다. */
  clearMapNotices() {
    this.announceBox.classList.remove('show');
    this.popupBox?.remove();
    this.popupBox = null;
  }

  showDown(down: boolean) {
    this.downNotice.hidden = !down;
  }

  /** 계정 줄의 접속자 수. null이면(연결이 끊김) 숨긴다. */
  setOnline(count: number | null) {
    this.online.hidden = count === null;
    if (count !== null) this.online.textContent = `접속 ${count}명`;
  }

  /** 닉네임을 바꾸면 오른쪽 위 계정 줄의 이름도 바꾼다. */
  setNickname(nickname: string) {
    this.accountName.textContent = nickname;
  }

  /**
   * 계정 줄 골드. 늘면 앞 값에서 새 값으로 450ms 동안 오르고 튄다(디자인 adventure-ui.md 16절, 사용자 "숫자 오르는 애니메이션은 골드도 마찬가지").
   * 줄면(사고 버림) 바로 바뀐다(에이전트가 정함). 붙잡혀 있으면(holdGold) 값만 받아 두었다가 releaseGold에서 오른다. 인벤토리 골드 줄은 늘 바로.
   */
  setGold(gold: Gold) {
    this.bagGold.textContent = goldText(gold);
    if (gold === this.goldTarget) return;
    this.goldTarget = gold;
    if (!this.goldHeld) this.showGold(COUNT.gold);
  }

  /** 모험 결과 화면 동안 계정 줄 골드를 앞 값에 붙잡아 둔다(가져온 골드는 마을에 선 뒤 오른다). */
  holdGold() {
    this.goldHeld = true;
  }

  /** 붙잡은 골드를 풀어 앞 값에서 새 값으로 ms 동안 올린다(마을에 서면 600ms). 붙잡지 않았으면 아무것도 안 한다. */
  releaseGold(ms = COUNT.village) {
    if (!this.goldHeld) return;
    this.goldHeld = false;
    this.showGold(ms);
  }

  private showGold(ms: number) {
    const to = this.goldTarget;
    if (to === null) return;
    this.goldCount?.finish();
    this.goldCount = null;
    const from = this.goldShown;
    this.goldShown = to;
    if (from === null || to <= from) {
      this.gold.textContent = goldText(to);
      return;
    }
    sound.play('gold_get');
    this.goldCount = countUp([{ el: this.gold, from, to, fmt: (n) => goldText(n) }], ms, { lockWidth: true, pop: true });
  }

  /** 인벤토리 '메모' 탭을 그리는 함수를 받는다. */
  setMemoRenderer(render: (pane: HTMLElement) => void) {
    this.renderMemos = render;
    this.refreshMemos();
  }

  /** 인벤토리 '펫' 탭(가진 먹이)을 그리는 함수를 받는다. */
  setPetRenderer(render: (pane: HTMLElement) => void) {
    this.renderPet = render;
  }

  /** 먹이 수가 바뀌면 부른다. '펫' 탭이 보이고 있으면 다시 그린다. */
  refreshPetBag() {
    if (this.isOpen && this.view === 'bag' && this.tab === 'petfood') this.renderPet?.(this.petPane);
  }

  /** 인벤토리 '음식' 탭을 그리는 함수를 받는다. */
  setFoodRenderer(render: (pane: HTMLElement) => void) {
    this.renderFood = render;
  }

  /** 음식이 바뀌면 부른다. '음식' 탭이 보이고 있으면 다시 그린다. */
  refreshFoodBag() {
    if (this.isOpen && this.view === 'bag' && this.tab === 'food') this.renderFood?.(this.foodPane);
  }

  /** 주운 메모가 바뀌면 부른다. '메모' 탭이 보이고 있으면 다시 그린다. */
  refreshMemos() {
    if (this.isOpen && this.view === 'bag' && this.tab === 'memo') this.renderMemos?.(this.memoPane);
  }

  /** 정보창 탭을 그리는 함수를 받는다. */
  setInfoRenderer(render: () => void) {
    this.renderInfo = render;
    this.refreshInfo();
  }

  /** 정보창이 보이고 있으면 다시 그린다. 골드, 자원, 주식이 바뀔 때 부른다. */
  refreshInfo() {
    if (this.isOpen && this.view === 'info') this.renderInfo?.();
  }

  /**
   * 화면 아래쪽에 잠깐 뜨는 알림. 오래 두는 것(ms)은 뒤에 온 것보다 아래에 남는다.
   * 두 장까지 보인다. 새것은 바로 보이고, 밀린 것은 잠깐만 보였으면 자리가 날 때 다시 보인다(오래 보였으면 버린다).
   * 오래 두는 것이 자리를 다 쓰면 새것은 한 장 더 뜬다. 같은 것(same의 key, 없으면 같은 글)은 한 장에 모은다.
   */
  toast(title: string, detail = '', rare = false, ms = TOAST_MS, same?: ToastSame): Toast {
    const key = same?.key ?? `${title}\n${detail}`;
    let card = [...this.shownToasts, ...this.waitingToasts].find((c) => c.key === key);
    const old = !!card;
    if (!card) {
      const box = document.createElement('div');
      box.className = rare ? 'toast rare' : 'toast';
      const stay = ms > TOAST_MS;
      if (stay) box.classList.add('stay');
      element('toast-title', box);
      card = { box, key, stay, ms, sum: [], timer: 0, seen: 0, since: 0 };
    }
    card.sum = same?.add.map((n, i) => n + (card.sum[i] ?? 0)) ?? [];
    this.writeToast(card, same?.title(card.sum) ?? title);
    let line = card.box.querySelector('.toast-detail');
    if (detail) (line ?? element('toast-detail', card.box)).textContent = detail;
    else line?.remove();
    if (old) this.retimeToast(card);
    else this.showToast(card);
    const mine = card;
    const alive = () => this.shownToasts.includes(mine) || this.waitingToasts.includes(mine);
    return {
      get alive() {
        return alive();
      },
      // 떠 있는 알림의 글만 바꾸고 사라지는 때를 다시 센다(2026-11-28 농장 거둔 알림 묶기).
      retitle: (text: string) => {
        if (!alive()) return false;
        this.writeToast(mine, text);
        mine.ms = TOAST_MS;
        this.retimeToast(mine);
        return true;
      },
    };
  }

  private writeToast(card: ToastCard, text: string) {
    const head = card.box.firstElementChild!;
    if (head.textContent === text) return;
    head.textContent = text;
    // 바뀐 글은 아직 안 본 것이다
    card.seen = 0;
    card.since = performance.now();
  }

  /** 기다리는 것이 있으면 때를 다시 세지 않는다. 같은 것이 잇달아 와도 차례가 돌아온다 */
  private retimeToast(card: ToastCard) {
    if (this.shownToasts.includes(card) && !this.waitingToasts.length) this.timeToast(card);
  }

  /** 지금 보이는 자리 수. 낮은 마우스 창에 큰 행동 단추가 떠 있으면 CSS가 맨 아래 한 장만 남긴다(ui/wood.css) */
  private toastRoom() {
    const low = matchMedia('(pointer: fine) and (max-height: 690px)').matches && this.toastBox.parentElement?.querySelector(':scope > .pickup-hint:not([hidden])');
    return low ? 1 : TOAST_SHOWN;
  }

  private showToast(card: ToastCard) {
    const room = this.toastRoom();
    if (this.shownToasts.length >= room) {
      const oldest = this.shownToasts.find((c) => !c.stay);
      if (oldest) {
        this.hideToast(oldest);
        if (oldest.seen <= TOAST_SEEN_MS) this.waitingToasts.push(oldest);
      }
    }
    // 오래 두는 것이 자리를 다 쓰고 있으면 새것은 한 장 더, 맨 아래(CSS가 남기는 자리)에 둔다
    const extra = this.shownToasts.length >= room;
    this.shownToasts.push(card);
    const last = this.toastBox.lastElementChild;
    if (!extra && !card.stay && last?.classList.contains('stay')) last.before(card.box);
    else this.toastBox.append(card.box);
    card.since = performance.now();
    this.timeToast(card);
  }

  private hideToast(card: ToastCard) {
    window.clearTimeout(card.timer);
    card.seen += performance.now() - card.since;
    card.box.remove();
    this.shownToasts.splice(this.shownToasts.indexOf(card), 1);
  }

  private timeToast(card: ToastCard) {
    window.clearTimeout(card.timer);
    card.timer = window.setTimeout(() => {
      this.hideToast(card);
      if (this.shownToasts.length >= this.toastRoom()) return;
      const next = this.waitingToasts.shift();
      if (next) this.showToast(next);
    }, card.ms);
  }

  /** 포션 개수가 바뀌면 칸의 숫자를 다시 쓴다. */
  refreshCounts() {
    this.render();
  }

  toggle() {
    this.panel.hidden = !this.panel.hidden;
    sound.play(this.panel.hidden ? 'ui_close' : 'ui_open');
    this.cancelDrag();
    this.render();
  }

  close() {
    if (!this.panel.hidden) sound.play('ui_close');
    this.panel.hidden = true;
    this.cancelDrag();
    this.bagButton.classList.remove('chosen');
  }

  /** H: 왼쪽 위 조작 안내를 열고 닫는다. */
  toggleHelp() {
    this.showHelp(this.help.hidden === true);
  }

  private showHelp(open: boolean) {
    this.help.hidden = !open;
    this.helpClosed.hidden = open;
  }

  private createSlot(index: number, parent: HTMLElement) {
    const slot = element('slot', parent);
    slot.dataset.slot = String(index);
    const icon = element('slot-icon', slot, 'img') as HTMLImageElement;
    icon.draggable = false;
    icon.alt = '';
    element('slot-key', slot).textContent = String(index + 1);
    element('slot-count', slot);
    return slot;
  }

  /** 단축키 칸 번호. 단축키 칸이 아니면 null */
  private slotFrom(target: EventTarget | null) {
    const el = target instanceof Element ? target.closest<HTMLElement>('.slot[data-slot]') : null;
    return el ? Number(el.dataset.slot) : null;
  }

  /** 인벤토리 목록의 물건. 목록이 아니면 null */
  private itemFrom(target: EventTarget | null) {
    const el = target instanceof Element ? target.closest<HTMLElement>('.slot[data-item]') : null;
    return el ? (el.dataset.item as ItemId) : null;
  }

  private onPointerDown(e: PointerEvent) {
    if (e.target instanceof Element && e.target.closest('.memo-slot')) {
      this.inventory.select(MEMO_SLOT);
      return;
    }
    const index = this.slotFrom(e.target);
    const item = this.itemFrom(e.target);
    if (index !== null) {
      const stack = this.inventory.slots[index];
      if (this.isOpen && stack) this.startDrag({ from: index }, stack.id, e);
      // 고른 칸을 한 번 더 누르면 R처럼 총은 재장전하고 가구는 돌리며(휴대폰에는 R 키가 없어서), 포션이면 마신다.
      else if (index === this.inventory.selected && stack && isPotion(stack.id)) this.onUsePotion?.();
      else if (index === this.inventory.selected) (this.onReselect ?? (() => this.inventory.rotateSelected()))();
      else this.inventory.select(index);
    } else if (item && this.isOpen) {
      this.startDrag({ item }, item, e);
    }
  }

  private startDrag(drag: Drag, id: ItemId, e: PointerEvent) {
    this.drag = drag;
    this.dragIcon.src = this.iconOf(id);
    this.dragIcon.hidden = false;
    this.moveDragIcon(e);
    this.render();
  }

  private moveDragIcon(e: PointerEvent) {
    if (this.drag === null) return;
    this.onBarKeep?.();
    this.dragIcon.style.left = `${e.clientX}px`;
    this.dragIcon.style.top = `${e.clientY}px`;
  }

  private onPointerUp(e: PointerEvent) {
    const drag = this.drag;
    if (drag === null) return;
    const target = document.elementFromPoint(e.clientX, e.clientY);
    const to = this.slotFrom(target);
    this.cancelDrag();
    if ('from' in drag) {
      if (to !== null && to !== drag.from) this.inventory.move(drag.from, to);
      else if (to === drag.from) this.inventory.select(drag.from);
      else if (target?.closest('.panel')) this.inventory.clear(drag.from);
    } else if (to !== null) {
      this.inventory.put(to, drag.item);
    } else if (this.itemFrom(target) === drag.item) {
      // 끌지 않고 누르기만 했으면 지금 고른 단축키 칸에 넣는다.
      this.inventory.put(this.inventory.selected, drag.item);
    }
    this.render();
  }

  private cancelDrag() {
    this.drag = null;
    this.dragIcon.hidden = true;
  }

  /** 끌기를 멈추고 칸을 다시 그린다. 휴대폰에서 무기를 길게 눌러 정보를 띄웠을 때 손을 떼도 넣기·옮기기를 하지 않게 한다. */
  stopDrag() {
    if (this.drag === null) return;
    this.cancelDrag();
    this.render();
  }

  /** 지금 탭의 목록. 단축키 칸에 들어 있는 것은 칸 번호를 붙인다. */
  private renderBag() {
    const group = BAG_GROUPS.find((g) => g.id === this.group)!;
    for (const [id, button] of this.groupButtons) button.classList.toggle('chosen', id === this.group);
    // 지금 큰 탭의 작은 탭만 보인다.
    for (const [id, button] of this.tabButtons) {
      button.hidden = !group.tabs.includes(id);
      button.classList.toggle('chosen', id === this.tab);
    }
    // 받침은 늘 보이고 큰 탭 색을 따른다. 작은 탭이 하나뿐이면 띠만 남는다(디자인 세션 5 inventory-tabs.md).
    this.subTabs.dataset.group = this.group;
    this.subTabs.classList.toggle('bare', group.tabs.length < 2);
    const kinds = this.tab === 'furniture';
    this.kindTabs.hidden = !kinds;
    this.subTabs.classList.toggle('with-kinds', kinds);
    for (const [kind, button] of this.kindButtons) button.classList.toggle('chosen', kind === this.kind);
    this.bag.replaceChildren();
    const memo = this.tab === 'memo';
    const pet = this.tab === 'petfood';
    const food = this.tab === 'food';
    this.bag.hidden = memo || pet || food;
    this.bagHint.hidden = memo || pet || food;
    this.memoPane.hidden = !memo;
    this.petPane.hidden = !pet;
    this.foodPane.hidden = !food;
    if (this.tab === 'food') {
      this.renderFood?.(this.foodPane);
      return;
    }
    if (this.tab === 'memo') {
      this.renderMemos?.(this.memoPane);
      return;
    }
    if (this.tab === 'petfood') {
      this.renderPet?.(this.petPane);
      return;
    }
    for (const id of kinds ? this.inventory.furnitureOf(this.kind) : this.inventory.catalog(this.tab)) {
      if (isSeed(id) && isRegionCrop(cropOfSeed(id)) && !this.seedCount(id)) continue;
      const cell = element('slot', this.bag);
      cell.dataset.item = id;
      cell.title = this.inventory.nameOf(id);
      const icon = element('slot-icon', cell, 'img') as HTMLImageElement;
      icon.draggable = false;
      icon.alt = '';
      icon.src = this.iconOf(id);
      const at = this.inventory.hotbarIndexOf(id);
      if (at >= 0) {
        cell.classList.add('in-hotbar');
        element('slot-key', cell).textContent = String(at + 1);
      }
      if (isPotion(id)) element('slot-count', cell).textContent = String(this.potionCount(id));
      if (isSeed(id)) element('slot-count', cell).textContent = String(this.seedCount(id));
      const gear = this.inventory.gearOf(id);
      if (gear) element('slot-count', cell).textContent = `+${gear.level}`;
    }
  }

  private render() {
    if (this.inventory.selected !== this.shownSelected) {
      if (this.shownSelected >= 0) this.onBarUse?.();
      this.shownSelected = this.inventory.selected;
    }
    this.bagButton.classList.toggle('chosen', this.isOpen);
    for (const [id, button] of this.viewButtons) button.classList.toggle('chosen', id === this.view);
    this.infoPane.hidden = this.view !== 'info';
    this.bagPane.hidden = this.view !== 'bag';
    if (this.isOpen && this.view === 'bag') this.renderBag();
    this.refreshInfo();
    this.slots.forEach((slot, i) => {
      const stack = this.inventory.slots[i];
      const icon = slot.querySelector<HTMLImageElement>('.slot-icon')!;
      const count = slot.querySelector<HTMLElement>('.slot-count')!;
      const dragged = this.drag !== null && 'from' in this.drag && this.drag.from === i;
      icon.hidden = !stack || dragged;
      if (stack) icon.src = this.iconOf(stack.id);
      // 블록은 무제한이고 무기는 하나라 개수를 쓰지 않는다. 포션과 씨앗은 가진 개수, 대장간 무기는 강화 단계를 쓴다.
      count.textContent = !stack ? '' : this.countText(stack.id);
      slot.classList.toggle('selected', i === this.inventory.selected);
    });
    this.memoSlot.classList.toggle('selected', this.inventory.memoSelected);
    if (this.inventory.memoSelected) {
      this.pickedName.textContent = '메모장';
      this.pickedIcon.hidden = false;
      this.pickedIcon.src = this.memoIcon;
      return;
    }
    const selected = this.inventory.selectedStack;
    this.showPickedName();
    this.pickedIcon.hidden = !selected;
    if (selected) this.pickedIcon.src = this.iconOf(selected.id);
  }

  private iconOf(id: ItemId) {
    return iconUrl(this.inventory.iconKey(id), this.inventory.gearOf(id)?.level ?? 0);
  }

  private countText(id: ItemId) {
    if (isPotion(id)) return String(this.potionCount(id));
    if (isSeed(id)) return String(this.seedCount(id));
    const gear = this.inventory.gearOf(id);
    return gear ? `+${gear.level}` : '';
  }

  private showPickedName() {
    if (this.inventory.memoSelected) return;
    const selected = this.inventory.selectedStack;
    const name = selected ? this.inventory.nameOf(selected.id) : '빈손';
    this.pickedName.textContent = this.ammo ? `${name} · ${this.ammo}` : name;
  }

  /** 든 총의 남은 탄. 쏠 때와 재장전이 끝날 때만 부른다. 총이 아니면 null */
  setAmmo(text: string | null) {
    if (text === this.ammo) return;
    this.ammo = text;
    this.showPickedName();
  }
}

/** 메뉴 단추의 막대 셋(칸 하나가 2px) */
const MENU_ICON = ['########', '........', '........', '########', '........', '........', '########'];

/** 계정 줄의 메뉴 단추: 닉네임, 도감, 우편함, 소리, 로그아웃이 든 판을 여닫는다. 판 밖을 누르면 닫힌다. */
function accountMenu(account: HTMLElement, more: HTMLElement) {
  const button = element('account-menu', account, 'button') as HTMLButtonElement;
  button.type = 'button';
  button.tabIndex = -1;
  button.setAttribute('aria-label', '메뉴');
  button.innerHTML = pixelIcon(MENU_ICON);
  const set = (open: boolean) => {
    more.classList.toggle('open', open);
    button.classList.toggle('chosen', open);
  };
  button.addEventListener('pointerdown', (e) => e.preventDefault());
  button.addEventListener('click', () => set(!more.classList.contains('open')));
  window.addEventListener(
    'pointerdown',
    (e) => {
      if (more.classList.contains('open') && e.target instanceof Node && !account.contains(e.target)) set(false);
    },
    { capture: true },
  );
}

/**
 * 정보 칸(190px)의 EXP 글과 레벨 글은 숫자를 줄여 쓰지 않아(2026-11-18 사용자 "Lv. 15,000 이렇게 표기로") 모험 레벨 B안(2026-11-21, 판 레벨 120억대)에서
 * 한 줄을 넘는다. 글자 수로 글씨를 줄여 한 줄에 넣는다(제가 정한 것). 글이 바뀔 때만 부른다.
 * - EXP: 도트 글꼴 12px로 EXP_DOTS자까지. 그보다 길면 도트를 줄일 수 없어 맑은 고딕 8~11px로 바꾼다(37자 9px, 41자 8px).
 * - 레벨: 본문 크기로 15자까지, 그보다 길면 작은 글("모험" 표와 "Lv. "를 더해 190px 안).
 */
const EXP_FIT = 354;
const EXP_DOTS = 24;
function expFont(text: string) {
  if (text.length <= EXP_DOTS) return '';
  return `700 ${Math.max(8, Math.min(11, Math.floor(EXP_FIT / text.length)))}px/12px 'Malgun Gothic', sans-serif`;
}
function levelFont(num: string) {
  return num.length <= 15 ? '' : 'var(--t-small)';
}
