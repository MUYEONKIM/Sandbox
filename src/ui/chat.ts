import type { ChatMessage } from '../net/session';
import { element } from './dom';
import { helpButton } from './help';
import { foldButton, isFolded, saveFolded, showFoldButton } from './fold';
import { TOUCH } from './touch';
import { sound } from '../sound/engine';
import { splitTitleLabel, titleLabel } from '../game/titles';
import { paintTitleChip } from './title/chip';

const MAX_MESSAGES = 50;
/** 입력창에서 Tab으로 바꾸는 채팅 모드. 일반은 같은 맵, 전체는 모든 맵이다(2026-11-12 사용자 요청). */
const MODES = {
  map: { label: '일반', placeholder: '같은 맵에만 보입니다 (Tab: 전체)', everyone: false },
  all: { label: '전체', placeholder: '모든 맵에 보입니다 (Tab: 일반)', everyone: true },
} as const;
// 휴대폰은 키보드가 없어 채팅을 여는 버튼과 보내기 버튼을 따로 둔다(에이전트가 정함, touch.css).
type Mode = keyof typeof MODES;

/** 새로고침해도 남기는 채팅 기록 한 줄(2026-11-12 사용자 요청). 브라우저에 계정별로 저장한다. tag는 칭호 글("명장 · 갑부", 2026-11-28) */
type Saved = { author: string; text: string; everyone: boolean; tag?: string } | { system: string };
/** [펫] 탭 기록 한 줄(2026-11-30 ⑥): 펫 이름(없으면 종류 이름)과 말, mine이면 내가 펫에게 한 말(name은 내 닉네임) */
type PetSaved = { name: string; text: string; mine?: boolean };
type Tab = 'all' | 'pet';
const MAX_LENGTH = 100;
/** 맨 아래에서 이만큼 안이면 맨 아래를 보고 있는 것으로 친다. */
const BOTTOM_SLACK = 24;
/** 접힌 칸의 새 메시지 수는 여기까지 쓰고 넘으면 "99+" */
const UNREAD_MAX = 99;

/**
 * 채팅 기록과 입력창. 기록 위에 탭 [전체] [펫](2026-11-30 ⑥, 사용자 "좌하단 채팅에 '펫' 탭도 추가한다." → "내 펫·내가 돌본 펫", "펫 탭에만").
 * [전체]는 사람 말·알림 그대로, [펫]은 내 펫의 말과 내가 펫에게 한 말, 내가 돌보거나 말을 건 남의 펫의 답(남의 펫 혼잣말은 넣지 않음).
 * 펫 기록도 계정별로 브라우저에 50줄까지 남는다. 보지 않는 탭에 새 줄이 오면 그 탭에 작은 점.
 */
export class ChatBox {
  private readonly log: HTMLElement;
  private readonly petLog: HTMLElement;
  private readonly tabButtons: Record<Tab, HTMLButtonElement>;
  private tab: Tab = 'all';
  private petHistory: PetSaved[] = [];
  private readonly input: HTMLInputElement;
  private readonly entry: HTMLElement;
  private readonly modeBadge: HTMLElement;
  /** 휴대폰: 입력창이 닫혀 있을 때 보이는 '채팅' 버튼 */
  private readonly opener: HTMLButtonElement;
  /** 마지막에 쓴 모드를 기억해 다음에 열 때도 그대로 쓴다. */
  private mode: Mode = 'map';
  private stuckToBottom = true;
  private history: Saved[] = [];
  private readonly box: HTMLElement;
  private readonly unread: HTMLElement;
  private folded: boolean;
  /** 접혀 있는 동안 받은 사람의 채팅 수(입장·처치 같은 알림 줄과 내 채팅은 세지 않음) */
  private unreadCount = 0;
  /** 칭호 이름 → id(칭호 표, main.ts가 넣음). 채팅은 칭호 이름만 받아 이것으로 등급을 정한다. 모르면 null */
  titleId: (name: string) => string | null = () => null;
  /** 남의 사람 채팅이 왔을 때(내 말·알림 줄·펫 줄은 빼고). 휴대폰 메뉴(phoneMenu.ts)가 채팅 창이 닫혀 있으면 잠깐 띄우고 센다. */
  onPeople: ((author: string, text: string, everyone: boolean) => void) | null = null;

  /** storageKey는 계정마다 다른 이름이라 같은 브라우저에서 다른 계정의 기록이 섞이지 않는다. me는 내 id(내 채팅은 새 메시지로 세지 않음). */
  constructor(
    root: HTMLElement,
    private readonly send: (text: string, everyone: boolean) => void,
    private readonly storageKey: string,
    private readonly me = '',
  ) {
    const box = element('chat', root);
    this.box = box;
    const tabs = element('chat-tabs', box);
    const tabButton = (tab: Tab, label: string) => {
      const button = element('chat-tab', tabs, 'button') as HTMLButtonElement;
      button.type = 'button';
      button.tabIndex = -1;
      element('', button, 'span').textContent = label;
      element('chat-tab-dot', button, 'i');
      button.addEventListener('pointerdown', (e) => e.preventDefault());
      button.addEventListener('click', () => this.setTab(tab));
      return button;
    };
    this.tabButtons = { all: tabButton('all', '전체'), pet: tabButton('pet', '펫') };
    this.log = element('chat-log', box);
    this.petLog = element('chat-log chat-pet-log', box);
    this.petLog.hidden = true;
    // 접으면 기록 대신 왼쪽 아래 작은 칸 "채팅 [새 메시지 수] +"가 남는다(ui-minimize.md). 칸 아무 데나 눌러도 편다.
    box.classList.add('foldable');
    const chip = element('chat-chip', box);
    element('chat-chip-label', chip, 'span').textContent = '채팅';
    this.unread = element('chat-unread', chip, 'span');
    showFoldButton(
      foldButton(chip, () => this.setFolded(false)),
      true,
    );
    chip.addEventListener('click', () => this.setFolded(false));
    foldButton(box, () => this.setFolded(true)).classList.add('chat-fold');
    // 콘텐츠 설명 ?(2026-12-05): 접기 단추 왼쪽. 접으면 함께 숨는다(help.css).
    helpButton(box, 'chat', { place: 'fold' });
    this.folded = isFolded('chat');
    box.classList.toggle('folded', this.folded);
    this.entry = element('chat-entry', box);
    this.entry.hidden = true;
    this.modeBadge = element('chat-mode', this.entry, 'button');
    (this.modeBadge as HTMLButtonElement).type = 'button';
    this.modeBadge.addEventListener('pointerdown', (e) => e.preventDefault());
    this.modeBadge.addEventListener('click', () => this.toggleMode());
    this.input = element('chat-input', this.entry, 'input') as HTMLInputElement;
    this.input.maxLength = MAX_LENGTH;
    this.input.hidden = true;
    this.input.enterKeyHint = 'send';
    // 휴대폰 화면 키보드의 Enter가 keydown으로 안 올 때도 있어 보내기 버튼을 둔다. 마우스 화면에서는 숨긴다(style.css).
    const sendButton = element('chat-send', this.entry, 'button') as HTMLButtonElement;
    sendButton.type = 'button';
    sendButton.textContent = '보내기';
    sendButton.addEventListener('pointerdown', (e) => e.preventDefault());
    sendButton.addEventListener('click', () => this.submit());
    this.opener = element('chat-open', box, 'button') as HTMLButtonElement;
    this.opener.type = 'button';
    this.opener.textContent = '채팅';
    this.opener.addEventListener('click', () => this.open());
    // 휴대폰에서는 채팅 기록을 눌러도 입력창이 열린다(기록을 밀어 올려 읽을 때는 열리지 않는다).
    if (TOUCH) this.log.addEventListener('click', () => this.open());
    this.renderMode();

    this.input.addEventListener('keydown', (e) => this.onKey(e));
    window.addEventListener('pointerdown', (e) => {
      const target = e.target instanceof Node ? e.target : null;
      // 입력줄(입력창, 모드 표시, 보내기)과 여는 버튼, 휴대폰의 채팅 기록을 누를 때는 닫지 않는다.
      const keep = target && (this.entry.contains(target) || target === this.opener || (TOUCH && this.log.contains(target)));
      if (!keep) this.close();
    });
    this.restore();
    this.restorePets();
    this.renderTabs();
  }

  /** 탭 바꾸기: 고른 탭의 기록만 보이고 그 탭의 점을 지운다. */
  private setTab(tab: Tab) {
    if (tab === this.tab) return;
    this.tab = tab;
    this.tabButtons[tab].classList.remove('unread');
    this.renderTabs();
    const log = tab === 'pet' ? this.petLog : this.log;
    log.scrollTop = log.scrollHeight;
  }

  private renderTabs() {
    this.log.hidden = this.tab !== 'all';
    this.petLog.hidden = this.tab !== 'pet';
    for (const tab of ['all', 'pet'] as const) this.tabButtons[tab].classList.toggle('on', tab === this.tab);
  }

  /** 보지 않는 탭(또는 접힌 채팅)에 새 줄이 왔다: 그 탭에 작은 점 */
  private markUnread(tab: Tab) {
    if (tab !== this.tab || this.folded) this.tabButtons[tab].classList.add('unread');
  }

  /** [펫] 탭에 한 줄(펫의 말, mine이면 내가 펫에게 한 말). 새로고침해도 남는다. */
  petLine(name: string, text: string, mine = false) {
    const entry: PetSaved = mine ? { name, text, mine } : { name, text };
    this.drawPet(entry);
    this.petHistory.push(entry);
    if (this.petHistory.length > MAX_MESSAGES) this.petHistory.shift();
    try {
      localStorage.setItem(this.petKey, JSON.stringify(this.petHistory));
    } catch {
      // 저장소를 못 쓰면 기록만 안 남는다.
    }
    this.markUnread('pet');
  }

  private get petKey() {
    return `${this.storageKey}:pet`;
  }

  private drawPet(entry: PetSaved) {
    const line = this.addLine('chat-line', this.petLog);
    element(entry.mine ? 'chat-author' : 'chat-pet-name', line, 'span').textContent = entry.name;
    element('chat-text', line, 'span').textContent = entry.text;
    this.settle(this.petLog);
  }

  private restorePets() {
    let saved: unknown = null;
    try {
      saved = JSON.parse(localStorage.getItem(this.petKey) ?? 'null');
    } catch {
      return;
    }
    if (!Array.isArray(saved)) return;
    const isText = (v: unknown) => typeof v === 'string' && v.length > 0 && v.length <= 200;
    for (const entry of saved.slice(-MAX_MESSAGES)) {
      const e = entry as Partial<{ name: unknown; text: unknown; mine: unknown }> | null;
      if (!e || !isText(e.name) || !isText(e.text)) continue;
      this.petHistory.push(e.mine === true ? { name: e.name as string, text: e.text as string, mine: true } : { name: e.name as string, text: e.text as string });
    }
    for (const entry of this.petHistory) this.drawPet(entry);
  }

  get isOpen() {
    return !this.input.hidden;
  }

  open() {
    // 사람에게 말하려고 여는 것이라 [전체] 기록을 보인다(제가 정한 것).
    this.setTab('all');
    this.entry.hidden = false;
    this.input.hidden = false;
    this.opener.hidden = true;
    this.input.focus();
  }

  close() {
    this.input.value = '';
    this.entry.hidden = true;
    this.input.hidden = true;
    this.opener.hidden = false;
    this.input.blur();
  }

  /** 쓴 글을 보내고 입력창을 닫는다(Enter, 휴대폰은 보내기 버튼). */
  private submit() {
    const text = this.input.value.trim();
    if (text) {
      sound.play('chat_send');
      this.send(text, MODES[this.mode].everyone);
    }
    this.close();
  }

  private toggleMode() {
    this.mode = this.mode === 'map' ? 'all' : 'map';
    this.renderMode();
  }

  private renderMode() {
    const mode = MODES[this.mode];
    this.modeBadge.textContent = mode.label;
    this.modeBadge.className = `chat-mode ${this.mode}`;
    // 휴대폰에는 Tab 키가 없어 모드 안내를 빼고 쓴다(모드는 왼쪽 표시를 눌러 바꾼다).
    this.input.placeholder = TOUCH ? mode.placeholder.replace(/ \(Tab: .+\)$/, '') : mode.placeholder;
    this.entry.classList.toggle('all', this.mode === 'all');
  }

  private onKey(e: KeyboardEvent) {
    // 한글 조합 중에 누른 Enter는 글자를 확정할 뿐이고, 전송은 뒤따르는 keydown에서 처리한다.
    if (e.isComposing) return;
    if (e.code === 'Escape') {
      this.close();
    } else if (e.code === 'Tab') {
      // 브라우저가 다른 칸으로 초점을 옮기지 않게 막고 모드만 바꾼다.
      e.preventDefault();
      this.toggleMode();
    } else if (e.code === 'Enter' || e.code === 'NumpadEnter' || e.key === 'Enter') {
      // 휴대폰 화면 키보드는 code를 비워 보낼 때가 있어 key도 본다.
      this.submit();
    }
  }

  show({ id, author, text, everyone, title, rich }: ChatMessage) {
    const tag = titleLabel(title, rich);
    const entry: Saved = tag ? { author, text, everyone, tag } : { author, text, everyone };
    this.draw(entry);
    this.remember(entry);
    if (id !== this.me) this.markUnread('all');
    if (id !== this.me) this.onPeople?.(author, text, everyone);
    if (this.folded && id !== this.me) {
      this.unreadCount++;
      this.unread.textContent = this.unreadCount > UNREAD_MAX ? `${UNREAD_MAX}+` : String(this.unreadCount);
    }
  }

  /** 휴대폰 메뉴에서 채팅을 열 때: 접혀 있으면 펴고 [전체] 기록을 맨 아래로 내린다. */
  reveal() {
    this.setFolded(false);
    this.setTab('all');
    this.log.scrollTop = this.log.scrollHeight;
  }

  /** 접기·펴기. 펴면 새 메시지 수를 지우고 기록을 맨 아래로 내린다. */
  private setFolded(value: boolean) {
    if (value === this.folded) return;
    this.folded = value;
    this.box.classList.toggle('folded', value);
    saveFolded('chat', value);
    if (value) return;
    this.unreadCount = 0;
    this.unread.textContent = '';
    this.stuckToBottom = true;
    this.log.scrollTop = this.log.scrollHeight;
    this.petLog.scrollTop = this.petLog.scrollHeight;
    this.tabButtons[this.tab].classList.remove('unread');
  }

  /** 입장, 처치 같은 전체 알림을 채팅 기록에도 남긴다. */
  system(text: string) {
    this.draw({ system: text });
    this.remember({ system: text });
  }

  private draw(entry: Saved) {
    if ('system' in entry) {
      this.addLine('chat-line chat-system').textContent = entry.system;
    } else {
      const line = this.addLine(entry.everyone ? 'chat-line chat-all' : 'chat-line');
      if (entry.everyone) element('chat-tag', line, 'span').textContent = '[전체]';
      // 칭호: "[아이콘]명장 닉네임: 말", 전체 채팅은 "[전체] [아이콘]명장 닉네임: 말"(growth-1127.md 8-1, 칭호 꾸밈 title-look.md 4절: 대괄호 없이 등급 아이콘과 색 글자, 움직임 없음)
      if (entry.tag) this.paintTitle(element('chat-title', line, 'span'), entry.tag);
      element('chat-author', line, 'span').textContent = entry.author;
      element('chat-text', line, 'span').textContent = entry.text;
    }
    this.settle(this.log);
  }

  /** 칭호 칸: 남긴 칭호 글("명장 · 갑부")을 이름과 갑부로 나눠 칭호 표에서 등급을 찾는다. */
  private paintTitle(span: HTMLElement, tag: string) {
    span.dataset.tag = tag;
    const { name, rich } = splitTitleLabel(tag);
    paintTitleChip(span, 'chat-title', { id: name ? this.titleId(name) : null, name, rich });
  }

  /** 칭호 이름 표를 늦게 받았을 때(기록은 표보다 먼저 그린다) 칭호 칸의 등급을 다시 칠한다. 접속할 때 한 번 */
  repaintTitles() {
    for (const span of this.log.querySelectorAll<HTMLElement>('.chat-title')) if (span.dataset.tag) this.paintTitle(span, span.dataset.tag);
  }

  private remember(entry: Saved) {
    this.history.push(entry);
    if (this.history.length > MAX_MESSAGES) this.history.shift();
    try {
      localStorage.setItem(this.storageKey, JSON.stringify(this.history));
    } catch {
      // 저장소를 못 쓰는 브라우저(사생활 보호 모드 등)면 기록만 안 남는다.
    }
  }

  /** 지난번에 남긴 기록을 다시 그린다. 이상한 값은 건너뛴다. */
  private restore() {
    let saved: unknown = null;
    try {
      saved = JSON.parse(localStorage.getItem(this.storageKey) ?? 'null');
    } catch {
      return;
    }
    if (!Array.isArray(saved)) return;
    const isText = (v: unknown) => typeof v === 'string' && v.length <= 200;
    for (const entry of saved.slice(-MAX_MESSAGES)) {
      const e = entry as Partial<{ author: unknown; text: unknown; everyone: unknown; system: unknown; tag: unknown }> | null;
      if (e && isText(e.system)) this.history.push({ system: e.system as string });
      else if (e && isText(e.author) && isText(e.text)) {
        const line: Exclude<Saved, { system: string }> = { author: e.author as string, text: e.text as string, everyone: e.everyone === true };
        if (typeof e.tag === 'string' && e.tag.length > 0 && e.tag.length <= 30) line.tag = e.tag;
        this.history.push(line);
      }
    }
    for (const entry of this.history) this.draw(entry);
  }

  /**
   * 줄을 붙이기 전에 맨 아래를 보고 있었는지 기억한다. 위로 올려 읽는 중이면 끌어내리지 않는다.
   * 숨은 탭의 기록은 높이가 0이라 늘 맨 아래로 친다(탭을 바꿀 때 맨 아래로 내림).
   */
  private addLine(className: string, log = this.log) {
    this.stuckToBottom = log.hidden === true || log.scrollHeight - log.scrollTop - log.clientHeight < BOTTOM_SLACK;
    return element(className, log);
  }

  private settle(log: HTMLElement) {
    if (log.childElementCount > MAX_MESSAGES) log.firstElementChild?.remove();
    if (this.stuckToBottom) log.scrollTop = log.scrollHeight;
  }
}
