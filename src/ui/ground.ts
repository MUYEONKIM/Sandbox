import { paintMemoPadIcon, paintNoteIcon } from '../art/drops';
import type { DropFail, HeldMemo } from '../net/session';
import { element } from './dom';
import { FarmPanel } from './farmPanel';
import { Modal } from './modal';
import { byInput } from './touch';
import './tips.css';
import { goldText, type Gold } from '../game/gold';

/** 한 번에 버릴 수 있는 골드. 서버 drop_gold의 amount(integer)와 땅의 골드 칸이 integer라 약 21억이다(2026-11-15 에이전트가 정함). */
const DROP_MAX = 2_147_483_647;
/** 큰 단추를 누른 뒤 이만큼(ms) 안의 다음 누름은 이어 누르는 것이다 */
const SLIP_MS = 1500;

/** 메모 한 장에 쓸 수 있는 글자 수. SQL memos.body와 같다. */
export const MEMO_MAX = 200;

export function dropFailText(reason: DropFail) {
  if (reason === 'wrong-map') return '맵을 옮기는 중입니다. 잠시 뒤 다시 해 보세요.';
  if (reason === 'too-many') return '땅에 둔 것이 벌써 20개입니다. 몇 개는 주워 오세요.';
  if (reason === 'gold') return '골드가 모자랍니다.';
  if (reason === 'not-enough') return '가진 것보다 많이 버릴 수는 없습니다.';
  return '놓지 못했습니다. 잠시 뒤 다시 해 보세요.';
}

/**
 * 메모와 골드를 땅에 놓고 줍는 화면(2026-11-13 사용자 요청): 메모 쓰기와 읽기 창, 골드 버리기 창,
 * 지금 F로 할 수 있는 일을 알리는 안내(줍기, 말걸기, 타기 등, GameScene.nextUse), 골드에 마우스를 올리면 뜨는 액수, 인벤토리의 주운 메모 목록.
 * 땅의 그림과 서버 호출은 GameScene이 하고, 여기는 화면만 맡는다.
 */
export class GroundUi {
  readonly memoPadIcon = paintMemoPadIcon().toDataURL();
  private readonly noteIcon = paintNoteIcon().toDataURL();
  private memos: HeldMemo[] = [];
  private readonly listeners: (() => void)[] = [];
  private readonly hint: HTMLElement;
  private readonly hintText: HTMLElement;
  private hintShown: string | null = null;
  /** 큰 단추 곁의 작은 단추(살펴보기) */
  private readonly look: HTMLButtonElement;
  private lookShown: string | null = null;
  private readonly tip: HTMLElement;
  /** 골드 액수 칸에 마지막으로 쓴 자리(같으면 다시 쓰지 않는다) */
  private tipX = Number.NaN;
  private tipY = Number.NaN;
  /** 땅의 메모 위에 서면 캐릭터 위에 뜨는 쓴 사람과 글(2026-11-18 사용자 요청). 지난번 넣은 메모 */
  private readonly peek: HTMLElement;
  private readonly peekAuthor: HTMLElement;
  private readonly peekBody: HTMLElement;
  private peekShown: { author: string; body: string } | null = null;
  /** 들고 있는 메모를 지금 선 자리에 놓는다. 실패하면 까닭 문구. GameScene이 정한다. */
  placeHeld: ((memo: HeldMemo) => Promise<string | null>) | null = null;
  /** 안내를 누르면 F를 누른 것과 같다(휴대폰에는 F 키가 없다). GameScene이 정한다. */
  onHintClick: (() => void) | null = null;
  /** 작은 단추를 눌렀다. GameScene이 정한다. */
  onLookClick: (() => void) | null = null;
  /** 농장에서 작물 곁에 서면 뜨는 안내 창. 줍기 안내와 같은 자리다. */
  readonly farm: FarmPanel;

  constructor(private readonly root: HTMLElement) {
    this.hint = element('pickup-hint', root, 'button');
    (this.hint as HTMLButtonElement).type = 'button';
    element('pickup-key', this.hint, 'span').textContent = 'F';
    this.hintText = element('pickup-text', this.hint, 'span');
    this.hint.hidden = true;
    this.hint.addEventListener('click', () => {
      // 눌린 채로 두면 Space(점프)가 이 단추를 다시 누른다.
      this.hint.blur();
      this.pressed = { box: this.hint.getBoundingClientRect(), at: performance.now() };
      this.onHintClick?.();
    });
    this.look = element('look-hint', root, 'button') as HTMLButtonElement;
    this.look.type = 'button';
    this.look.hidden = true;
    this.look.addEventListener('click', () => {
      this.look.blur();
      this.onLookClick?.();
    });
    this.tip = element('ground-tip', root);
    this.tip.hidden = true;
    this.farm = new FarmPanel(root);
    this.peek = element('memo-peek', root);
    this.peekAuthor = element('memo-peek-author', this.peek);
    this.peekBody = element('memo-peek-body', this.peek);
    this.peek.hidden = true;
  }

  /** 땅의 메모 위에 서 있으면 쓴 사람과 글을 띄우고(memo), 벗어나면 숨긴다(null). 지난번과 같은 메모면 아무것도 하지 않는다. */
  setPeek(memo: { author: string; body: string } | null) {
    if (memo === this.peekShown) return;
    this.peekShown = memo;
    this.peek.hidden = memo === null;
    if (!memo) return;
    this.peekAuthor.textContent = memo.author;
    this.peekBody.textContent = memo.body;
  }

  get held(): readonly HeldMemo[] {
    return this.memos;
  }

  onChange(fn: () => void) {
    this.listeners.push(fn);
  }

  private changed() {
    for (const fn of this.listeners) fn();
  }

  setHeld(memos: HeldMemo[]) {
    this.memos = memos;
    this.changed();
  }

  addHeld(memo: HeldMemo) {
    this.memos = [memo, ...this.memos.filter((m) => m.id !== memo.id)];
    this.changed();
  }

  removeHeld(id: number) {
    this.memos = this.memos.filter((m) => m.id !== id);
    this.changed();
  }

  /** 메모 쓰기 창. place가 실패 문구를 돌려주면 창을 닫지 않고 그 문구를 보인다. */
  openWriter(place: (body: string) => Promise<string | null>) {
    const modal = new Modal(this.root, 'memo-writer', '메모 쓰기', 'paper').help('drop');
    element('modal-note', modal.box).textContent = '지금 선 자리에 놓습니다. 주운 사람이 읽고 가져갑니다.';
    const area = element('memo-input', modal.box, 'textarea') as HTMLTextAreaElement;
    area.maxLength = MEMO_MAX;
    area.rows = 5;
    area.placeholder = '남길 말을 쓰세요';
    const foot = element('memo-foot', modal.box);
    const error = element('modal-error', foot);
    const count = element('memo-count', foot);
    const update = () => (count.textContent = `${area.value.length} / ${MEMO_MAX}`);
    area.addEventListener('input', update);
    update();
    modal.button('취소', () => undefined);
    modal.button(
      '여기에 놓기',
      async () => {
        const body = area.value.trim();
        if (!body) {
          error.textContent = '빈 쪽지는 놓을 수 없습니다.';
          return false;
        }
        const fail = await place(body);
        if (fail) error.textContent = fail;
        return fail ? false : undefined;
      },
      true,
    );
    window.setTimeout(() => area.focus(), 0);
  }

  /** 메모를 읽는 창. 막 주웠으면 picked, 인벤토리에서 열었으면 '여기에 놓기' 버튼을 단다. */
  showMemo(memo: HeldMemo, picked: boolean) {
    const modal = new Modal(this.root, 'memo-reader', `${memo.author}의 메모`, 'paper');
    element('memo-body', modal.box).textContent = memo.body;
    if (picked) element('modal-note', modal.box).textContent = '주운 메모는 인벤토리 "메모" 탭에 들어갔습니다.';
    const error = element('modal-error', modal.box);
    const place = this.placeHeld;
    if (!picked && place) {
      modal.button('여기에 놓기', async () => {
        const fail = await place(memo);
        if (fail) error.textContent = fail;
        return fail ? false : undefined;
      });
    }
    modal.button('확인', () => undefined, true);
  }

  /** 골드 버리기 창. 얼마를 버릴지 적는다. */
  openGoldDrop(gold: Gold, drop: (amount: number) => Promise<string | null>) {
    const modal = new Modal(this.root, 'gold-drop', '골드 버리기').help('drop');
    element('modal-note', modal.box).textContent = `가진 골드 ${goldText(gold)}. 지금 선 자리에 떨어뜨리고, 먼저 줍는 사람이 임자입니다. 한 번에 ${goldText(DROP_MAX)}까지 버립니다.`;
    const input = element('gold-drop-input', modal.box, 'input') as HTMLInputElement;
    input.type = 'number';
    input.min = '1';
    input.max = String(gold < BigInt(DROP_MAX) ? gold : DROP_MAX);
    input.step = '1';
    input.inputMode = 'numeric';
    input.placeholder = '버릴 골드';
    const error = element('modal-error', modal.box);
    modal.button('취소', () => undefined);
    const ok = modal.button(
      '버리기',
      async () => {
        const amount = Number(input.value);
        if (!Number.isSafeInteger(amount) || amount < 1) {
          error.textContent = '1G 이상 정수로 적어 주세요.';
          return false;
        }
        if (BigInt(amount) > gold) {
          error.textContent = '가진 것보다 많이 버릴 수는 없습니다.';
          return false;
        }
        if (amount > DROP_MAX) {
          error.textContent = `한 번에 ${goldText(DROP_MAX)}까지 버릴 수 있습니다.`;
          return false;
        }
        const fail = await drop(amount);
        if (fail) error.textContent = fail;
        return fail ? false : undefined;
      },
      true,
    );
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') ok.click();
    });
    window.setTimeout(() => input.focus(), 0);
  }

  /** 거둔 작물·붕어·풀 버리기 창(2026-11-30 ②). 몇 개를 버릴지 적는다. */
  openStuffDrop(name: string, have: number, drop: (count: number) => Promise<string | null>) {
    const modal = new Modal(this.root, 'gold-drop', `${name} 버리기`).help('drop');
    element('modal-note', modal.box).textContent = `가진 ${name} ${have.toLocaleString()}개`;
    const input = element('gold-drop-input', modal.box, 'input') as HTMLInputElement;
    input.type = 'number';
    input.min = '1';
    input.max = String(have);
    input.step = '1';
    input.inputMode = 'numeric';
    input.placeholder = '버릴 개수';
    const error = element('modal-error', modal.box);
    modal.button('취소', () => undefined);
    const ok = modal.button(
      '버리기',
      async () => {
        const count = Number(input.value);
        if (!Number.isSafeInteger(count) || count < 1) {
          error.textContent = '1개 이상 정수로 적어 주세요.';
          return false;
        }
        if (count > have) {
          error.textContent = '가진 것보다 많이 버릴 수는 없습니다.';
          return false;
        }
        const fail = await drop(count);
        if (fail) error.textContent = fail;
        return fail ? false : undefined;
      },
      true,
    );
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') ok.click();
    });
    window.setTimeout(() => input.focus(), 0);
  }

  /** 큰 단추의 화면 네모. 숨었으면 없다 */
  get hintBox() {
    return this.hint.hidden ? undefined : this.hint.getBoundingClientRect();
  }

  /** 마지막으로 누른 큰 단추의 네모와 그때 */
  private pressed?: { box: DOMRect; at: number };

  /** 큰 단추를 이어 누르는 중에 단추가 잠깐 숨어 바닥에 닿은 누름인지(문을 지나는 동안). 그 누름은 바닥의 것이 아니다 */
  slipped(x: number, y: number) {
    const now = performance.now();
    const { pressed } = this;
    if (!pressed || now - pressed.at > SLIP_MS) return false;
    const { left, right, top, bottom } = pressed.box;
    if (x < left || x > right || y < top || y > bottom) return false;
    pressed.at = now;
    return true;
  }

  /** 지금 F로 할 수 있는 일('말걸기 · 요리사', '줍기 · 120G' 같은 말)을 띄운다. null이면 숨긴다. look은 곁에 함께 띄울 작은 단추의 말이다. */
  setHint(what: string | null, look: string | null = null) {
    if (what === this.hintShown && look === this.lookShown) return;
    if (what !== this.hintShown) {
      this.hintShown = what;
      this.hint.hidden = what === null;
      if (what !== null) this.hintText.textContent = what;
    }
    this.lookShown = look;
    this.look.hidden = look === null;
    if (look === null) return;
    this.look.textContent = look;
    // 마우스 화면에서는 큰 단추의 오른쪽에 붙는다. 띄울 때 한 번만 잰다
    this.look.style.setProperty('--beside', `${Math.ceil(this.hint.offsetWidth / 2) + 8}px`);
  }

  /**
   * 골드에 마우스를 올리면 커서 옆에 액수를 띄운다. (x, y)는 화면 좌표다.
   * 매 프레임 불리므로 바뀐 값만 DOM에 쓴다(2026-12-22, 같은 값을 다시 써도 DOM 변경이 생겨 1초 60번 쓰고 있었다).
   */
  setTip(text: string | null, x = 0, y = 0) {
    const hidden = text === null;
    if (this.tip.hidden !== hidden) this.tip.hidden = hidden;
    if (text === null) return;
    if (this.tip.textContent !== text) this.tip.textContent = text;
    if (x !== this.tipX) {
      this.tipX = x;
      this.tip.style.left = `${x}px`;
    }
    if (y !== this.tipY) {
      this.tipY = y;
      this.tip.style.top = `${y}px`;
    }
  }

  /** 인벤토리 '메모' 탭: 주운 메모 목록. 누르면 읽는 창이 열린다. */
  renderBag(pane: HTMLElement) {
    pane.replaceChildren();
    if (!this.memos.length) {
      element('memo-empty', pane).textContent = byInput('주운 메모가 없습니다. 땅에서 반짝이는 쪽지를 찾아 F로 주워 보세요.', '주운 메모가 없습니다. 땅에서 반짝이는 쪽지를 찾아 주워 보세요.');
      return;
    }
    for (const memo of this.memos) {
      const row = element('memo-row', pane, 'button') as HTMLButtonElement;
      row.type = 'button';
      const icon = element('memo-row-icon', row, 'img') as HTMLImageElement;
      icon.src = this.noteIcon;
      icon.alt = '';
      element('memo-row-author', row, 'span').textContent = memo.author;
      element('memo-row-body', row, 'span').textContent = memo.body;
      row.addEventListener('click', () => this.showMemo(memo, false));
    }
  }
}
