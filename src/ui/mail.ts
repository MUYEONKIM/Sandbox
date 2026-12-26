import './mail.css';
import { element } from './dom';
import { assetUrl } from '../assetUrl';
import { Modal } from './modal';
import type { Economy } from '../game/economy';
import { GRADE_NAME, isCropId, type CropId } from '../game/farm';
import { formatGold, goldText, parseGold, type Gold } from '../game/gold';
import { isPotion } from '../items';
import {
  claimLetter,
  deleteLetter,
  heartLetterArrive,
  letterPeople,
  MAIL_BODY_MAX,
  MAIL_GIFTS_MAX,
  myLetters,
  readLetter,
  sendLetter,
  unreadLetters,
  type Gift,
  type Letter,
  type MailRefusal,
} from '../net/mail';

/**
 * 쪽지·선물 우편함 창(2026-12-04, PM 기획 plan-xmas-friends-1204.md 2).
 * - 계정 줄 편지 아이콘: 안 읽은 편지가 있을 때만 아이콘과 숫자. 누르면 우편함. 새 편지는 세션(letters INSERT)이 알려 바로 센다.
 * - 우편함: 받은 편지(최근 100통). 누르면 편지 창: 글(글자 그대로, HTML로 읽지 않음), 선물, [받기]·[답장]·[지우기](선물을 받은 뒤).
 * - 인물이 보낸 편지(하트 이벤트 결말 뒤, 2026-12-25)는 플레이어의 쪽지와 섞이지 않게 [쪽지] [편지] 두 묶음으로 나눈다. 인물의 편지가 하나도 없으면 묶음 단추가 없다. 답장은 없다.
 * - 쓰기: 받는 사람, 글 200자, 선물(가방의 자원·씨앗·거둔 작물·포션·펫 간식 가운데 5줄, 각 개수)과 금화. 보내기 전에 확인 창.
 * - 사람 카드(부재 중 친구·접속한 사람): 이름, 칭호, 마지막 접속(부재 중만), [쪽지 쓰기].
 * 화면 글은 숫자와 확인·오류만 쓴다(하는 법·조건 문구 없음).
 */

export interface MailHost {
  readonly economy: Economy;
  /** 칭호 id → 이름(없으면 null) */
  titleName(id: string): string | null;
  /** 창을 열 수 있는 때(전투·이동 중이 아님) */
  canOpen(): boolean;
  toast(title: string): void;
  /** 이 사람과 함께 다닐 수 있는지(쉬고 있고 막지 않음) */
  canWalk(id: string): Promise<boolean>;
  walk(id: string): void;
}

export interface Person {
  id: string;
  nickname: string;
  title: string | null;
  seenAt: number | null;
}

/** 가방에서 보낼 수 있는 한 줄(이름, 가진 수) */
interface BagRow extends Gift {
  name: string;
  have: number;
}

const MINUTE = 60_000;
function ago(at: number) {
  const minutes = Math.max(0, Math.floor((Date.now() - at) / MINUTE));
  if (minutes < 1) return '방금';
  if (minutes < 60) return `${minutes}분 전`;
  if (minutes < 24 * 60) return `${Math.floor(minutes / 60)}시간 전`;
  return `${Math.floor(minutes / (24 * 60))}일 전`;
}

const REFUSAL_TEXT: Record<MailRefusal, string> = {
  empty: '보낼 내용이 없습니다.',
  'not enough gold': '금화가 모자랍니다.',
  'not enough': '가진 개수가 모자랍니다.',
  'too long': `글이 ${MAIL_BODY_MAX}자를 넘습니다.`,
  'too fast': '잠시 후 다시 보내 주세요.',
  full: '받는 사람의 우편함이 가득 찼습니다.',
  'no recipient': '받는 사람을 찾지 못했습니다.',
  failed: '보내지 못했습니다.',
};

const hasGift = (letter: Letter) => letter.gold > 0n || letter.gifts.length > 0;

export class Mail {
  private readonly button: HTMLButtonElement;
  private readonly count: HTMLElement;
  private unread = 0;
  private letters: Letter[] = [];
  private box: Modal | null = null;
  private list: HTMLElement | null = null;
  /** 우편함의 묶음 단추 줄과 지금 묶음(인물의 편지를 보고 있으면 true) */
  private tabs: HTMLElement | null = null;
  private npcTab = false;

  constructor(
    private readonly root: HTMLElement,
    account: HTMLElement,
    private readonly host: MailHost,
  ) {
    this.button = element('account-mail', account, 'button') as HTMLButtonElement;
    this.button.type = 'button';
    this.button.hidden = true;
    this.button.setAttribute('aria-label', '우편함');
    // 편지 아이콘(디자인 세션 14 xmas/letter@2x.png, 글자 없음, 2배 그림을 반으로)
    element('mail-icon', this.button, 'span').style.backgroundImage = `url(${assetUrl('sprites/xmas/letter@2x.png')})`;
    this.count = element('mail-count', this.button, 'span');
    this.button.addEventListener('click', () => void this.openMailbox());
    // 계정 줄에서 소리 버튼 앞에 둔다(로그아웃은 맨 끝).
    const sound = account.querySelector('.account-sound') ?? account.querySelector('.account-signout');
    if (sound) account.insertBefore(this.button, sound);
  }

  /** 접속할 때 한 번 */
  async start() {
    await heartLetterArrive();
    await this.recount();
  }

  /** 안 읽은 수를 서버에서 다시 받는다 */
  private async recount() {
    const n = await unreadLetters();
    if (n !== null) this.setUnread(n);
  }

  /** 새 편지가 왔다(세션 알림) */
  arrived() {
    // 하나를 더하지 않고 다시 센다: 접속하자마자 온 편지는 start가 센 수에 이미 들어 있을 수 있다
    if (this.box) void this.reloadList();
    else void this.recount();
  }

  private setUnread(n: number) {
    this.unread = Math.max(0, n);
    this.button.hidden = this.unread === 0;
    this.count.textContent = this.unread > 99 ? '99+' : String(this.unread);
    this.onUnread?.(this.unread);
  }

  /** 안 읽은 편지 수가 바뀌었을 때(휴대폰 메뉴의 우편함 단추와 점) */
  onUnread: ((count: number) => void) | null = null;

  // ───────── 우편함 ─────────

  async openMailbox() {
    if (this.box || !this.host.canOpen()) return;
    const box = new Modal(this.root, 'mail-box', '우편함', 'paper').help('mail');
    this.box = box;
    box.whenClosed(() => {
      this.box = null;
      this.list = null;
      this.tabs = null;
    });
    const top = element('mail-top', box.box);
    this.tabs = element('mail-tabs', top);
    this.npcTab = false;
    const write = element('modal-button', top, 'button') as HTMLButtonElement;
    write.type = 'button';
    write.textContent = '쓰기';
    write.addEventListener('click', () => void this.openWrite(null));
    this.list = element('mail-list', box.box);
    box.button('닫기', () => undefined);
    await this.reloadList();
    // 안 읽은 것이 인물의 편지뿐이면 그 묶음부터 연다
    const unread = this.letters.filter((l) => l.readAt === null);
    if (unread.length && unread.every((l) => l.npc)) {
      this.npcTab = true;
      this.paintList();
    }
  }

  private async reloadList() {
    const list = await myLetters();
    if (!this.list) return;
    if (list) {
      this.letters = list;
      this.setUnread(list.filter((l) => l.readAt === null).length);
    }
    this.paintList();
  }

  private paintList() {
    const list = this.list;
    if (!list) return;
    list.replaceChildren();
    this.paintTabs();
    const letters = this.letters.filter((l) => (l.npc !== null) === this.npcTab);
    if (!letters.length) {
      element('mail-empty', list).textContent = '0통';
      return;
    }
    for (const letter of letters) {
      const row = element(`mail-row${letter.readAt === null ? ' unread' : ''}`, list, 'button') as HTMLButtonElement;
      row.type = 'button';
      element('mail-dot', row, 'span');
      element('mail-from', row, 'span').textContent = letter.senderName;
      if (hasGift(letter) && letter.claimedAt === null) element('mail-gift-mark', row, 'span');
      element('mail-when', row, 'span').textContent = ago(letter.createdAt);
      row.addEventListener('click', () => this.openLetter(letter));
    }
  }

  /** 묶음 단추: 인물의 편지가 있을 때만. 안 읽은 것이 있는 묶음에는 점 */
  private paintTabs() {
    const tabs = this.tabs;
    if (!tabs) return;
    tabs.replaceChildren();
    if (!this.letters.some((l) => l.npc)) {
      this.npcTab = false;
      return;
    }
    for (const npc of [false, true]) {
      const tab = element(`mail-tab${npc === this.npcTab ? ' on' : ''}`, tabs, 'button') as HTMLButtonElement;
      tab.type = 'button';
      tab.textContent = npc ? '편지' : '쪽지';
      tab.setAttribute('aria-pressed', String(npc === this.npcTab));
      if (this.letters.some((l) => (l.npc !== null) === npc && l.readAt === null)) element('mail-tab-dot', tab, 'span');
      tab.addEventListener('click', () => {
        this.npcTab = npc;
        this.paintList();
      });
    }
  }

  private openLetter(letter: Letter) {
    const modal = new Modal(this.root, 'mail-read', letter.senderName, 'paper');
    element('mail-when', modal.box).textContent = ago(letter.createdAt);
    const body = element('mail-body', modal.box);
    body.textContent = letter.body;
    if (!letter.body) body.hidden = true;
    const gifts = this.giftLines(modal.box, letter.gifts, letter.gold);
    const error = element('modal-error', modal.box);
    if (letter.readAt === null) {
      letter.readAt = Date.now();
      this.setUnread(this.unread - 1);
      this.paintList();
      void readLetter(letter.id);
    }
    if (hasGift(letter) && letter.claimedAt === null) {
      modal.button(
        '받기',
        async () => {
          const got = await claimLetter(letter.id);
          if (!got) {
            error.textContent = '받지 못했습니다.';
            return false;
          }
          this.applyAdded(got.gold, got.added);
          letter.claimedAt = Date.now();
          gifts?.classList.add('claimed');
          this.paintList();
          modal.close();
          this.openLetter(letter);
          return false;
        },
        true,
      );
    }
    if (letter.sender) {
      const sender = letter.sender;
      modal.button('답장', () => {
        void this.openWrite({ id: sender, nickname: letter.senderName, title: null, seenAt: null });
      });
    }
    if (!hasGift(letter) || letter.claimedAt !== null) {
      modal.button('지우기', () => {
        this.confirm('지울까요?', async () => {
          if (!(await deleteLetter(letter.id))) return false;
          this.letters = this.letters.filter((l) => l.id !== letter.id);
          this.paintList();
          modal.close();
          return true;
        });
        return false;
      });
    }
    modal.button('닫기', () => undefined);
  }

  private giftLines(parent: HTMLElement, gifts: Gift[], gold: Gold) {
    if (!gifts.length && gold === 0n) return null;
    const box = element('mail-gifts', parent);
    for (const gift of gifts) {
      const line = element('mail-gift', box);
      element('mail-gift-name', line, 'span').textContent = this.giftName(gift);
      element('mail-gift-count', line, 'span').textContent = `× ${gift.count.toLocaleString('ko-KR')}`;
    }
    if (gold > 0n) {
      const line = element('mail-gift', box);
      element('mail-gift-name', line, 'span').textContent = '금화';
      element('mail-gift-count', line, 'span').textContent = goldText(gold);
    }
    return box;
  }

  // ───────── 사람 카드 ─────────

  openCard(person: Person) {
    if (!this.host.canOpen()) return;
    const modal = new Modal(this.root, 'mail-card', person.nickname).help('friend');
    const title = person.title ? this.host.titleName(person.title) : null;
    if (title) element('mail-card-title', modal.box).textContent = title;
    if (person.seenAt !== null) element('mail-card-seen', modal.box).textContent = `마지막 접속 ${ago(person.seenAt)}`;
    const write = modal.button('쪽지 쓰기', () => void this.openWrite(person), true);
    modal.button('닫기', () => undefined);
    // 쉬고 있는 사람이면 [같이 다니기]. 되는지는 서버가 정하므로 답이 온 뒤에 단다.
    void this.host.canWalk(person.id).then((ok) => {
      if (ok && modal.isOpen) write.before(modal.button('같이 다니기', () => this.host.walk(person.id)));
    });
  }

  // ───────── 쓰기 ─────────

  async openWrite(to: Person | null) {
    const modal = new Modal(this.root, 'mail-write', '쪽지 쓰기', 'paper');
    let recipient: string | null = to?.id ?? null;
    let recipientName = to?.nickname ?? '';
    const head = element('mail-to', modal.box);
    element('mail-label', head, 'span').textContent = '받는 사람';
    if (to) element('mail-to-name', head, 'span').textContent = to.nickname;
    else {
      const select = element('mail-to-select', head, 'select') as HTMLSelectElement;
      select.disabled = true;
      void letterPeople().then((people) => {
        select.replaceChildren();
        const none = element('', select, 'option') as HTMLOptionElement;
        none.value = '';
        none.textContent = '-';
        for (const p of people ?? []) {
          const option = element('', select, 'option') as HTMLOptionElement;
          option.value = p.id;
          option.textContent = p.nickname;
        }
        select.disabled = false;
      });
      select.addEventListener('change', () => {
        recipient = select.value || null;
        recipientName = select.selectedOptions[0]?.textContent ?? '';
      });
    }

    const text = element('mail-text', modal.box, 'textarea') as HTMLTextAreaElement;
    text.maxLength = MAIL_BODY_MAX;
    text.rows = 4;
    const counter = element('mail-counter', modal.box);
    const showCount = () => (counter.textContent = `${text.value.length}/${MAIL_BODY_MAX}`);
    text.addEventListener('input', showCount);
    // 글 칸에서는 게임 키를 받지 않는다(Esc는 Modal이 받음).
    text.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') e.stopPropagation();
    });
    showCount();

    // 선물
    const picked: BagRow[] = [];
    const giftBox = element('mail-pick', modal.box);
    const giftHead = element('mail-pick-head', giftBox);
    element('mail-label', giftHead, 'span').textContent = '선물';
    const giftCount = element('mail-pick-count', giftHead, 'span');
    const addButton = element('mail-small', giftHead, 'button') as HTMLButtonElement;
    addButton.type = 'button';
    addButton.textContent = '+';
    addButton.setAttribute('aria-label', '선물 더하기');
    const chosen = element('mail-chosen', giftBox);
    const bag = element('mail-bag', giftBox);
    bag.hidden = true;
    const goldRow = element('mail-gold', giftBox);
    element('mail-label', goldRow, 'span').textContent = '금화';
    const goldInput = element('mail-gold-input', goldRow, 'input') as HTMLInputElement;
    goldInput.type = 'text';
    goldInput.inputMode = 'numeric';
    goldInput.value = '0';
    goldInput.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') e.stopPropagation();
    });
    element('mail-gold-have', goldRow, 'span').textContent = `/ ${formatGold(this.host.economy.gold)}`;

    const paintChosen = () => {
      chosen.replaceChildren();
      giftCount.textContent = `${picked.length}/${MAIL_GIFTS_MAX}`;
      addButton.disabled = picked.length >= MAIL_GIFTS_MAX;
      for (const row of picked) {
        const line = element('mail-gift', chosen);
        element('mail-gift-name', line, 'span').textContent = row.name;
        const input = element('mail-count-input', line, 'input') as HTMLInputElement;
        input.type = 'number';
        input.min = '1';
        input.max = String(row.have);
        input.value = String(row.count);
        input.addEventListener('keydown', (e) => {
          if (e.key !== 'Escape') e.stopPropagation();
        });
        input.addEventListener('change', () => {
          const n = Math.floor(Number(input.value));
          row.count = Number.isFinite(n) ? Math.min(row.have, Math.max(1, n)) : 1;
          input.value = String(row.count);
        });
        element('mail-gift-have', line, 'span').textContent = `/ ${row.have.toLocaleString('ko-KR')}`;
        const remove = element('mail-small', line, 'button') as HTMLButtonElement;
        remove.type = 'button';
        remove.textContent = '×';
        remove.setAttribute('aria-label', '빼기');
        remove.addEventListener('click', () => {
          picked.splice(picked.indexOf(row), 1);
          paintChosen();
        });
      }
    };
    const paintBag = () => {
      bag.replaceChildren();
      const rows = this.bagRows().filter((r) => !picked.some((p) => p.kind === r.kind && p.item === r.item && p.grade === r.grade));
      if (!rows.length) element('mail-empty', bag).textContent = '0';
      for (const row of rows) {
        const item = element('mail-bag-row', bag, 'button') as HTMLButtonElement;
        item.type = 'button';
        element('mail-gift-name', item, 'span').textContent = row.name;
        element('mail-gift-have', item, 'span').textContent = row.have.toLocaleString('ko-KR');
        item.addEventListener('click', () => {
          if (picked.length >= MAIL_GIFTS_MAX) return;
          picked.push({ ...row, count: 1 });
          bag.hidden = true;
          paintChosen();
        });
      }
    };
    addButton.addEventListener('click', () => {
      bag.hidden = !bag.hidden;
      if (!bag.hidden) paintBag();
    });
    paintChosen();

    const error = element('modal-error', modal.box);
    modal.button(
      '보내기',
      () => {
        error.textContent = '';
        if (!recipient) {
          error.textContent = '받는 사람을 골라 주세요.';
          return false;
        }
        const gold = parseGold(goldInput.value.trim() || '0');
        if (gold === null) {
          error.textContent = '금화는 숫자로 적어 주세요.';
          return false;
        }
        if (gold > this.host.economy.gold) {
          error.textContent = REFUSAL_TEXT['not enough gold'];
          return false;
        }
        const body = text.value;
        if (!body.trim() && gold === 0n && !picked.length) {
          error.textContent = REFUSAL_TEXT.empty;
          return false;
        }
        const gifts: Gift[] = picked.map(({ kind, item, grade, count }) => (grade ? { kind, item, grade, count } : { kind, item, count }));
        const to = recipient;
        this.confirmSend(recipientName, gifts, gold, async () => {
          const result = await sendLetter(to, body, gold, gifts);
          if (typeof result === 'string') {
            error.textContent = REFUSAL_TEXT[result];
            return;
          }
          this.applyTaken(result.gold, result.taken);
          modal.close();
          this.host.toast('보냈습니다');
        });
        return false;
      },
      true,
    );
    modal.button('닫기', () => undefined);
    text.focus();
  }

  private confirmSend(name: string, gifts: Gift[], gold: Gold, send: () => Promise<void>) {
    const modal = new Modal(this.root, 'mail-confirm', `${name}에게 보낼까요?`);
    this.giftLines(modal.box, gifts, gold);
    modal.button('보내기', async () => void (await send()), true);
    modal.button('닫기', () => undefined);
  }

  private confirm(title: string, yes: () => Promise<boolean>) {
    const modal = new Modal(this.root, 'mail-confirm', title);
    modal.button('예', async () => void (await yes()), true);
    modal.button('아니요', () => undefined);
  }

  // ───────── 가방 ─────────

  /** 보낼 수 있는 가방 줄: 자원, 씨앗, 거둔 작물(등급마다), 포션, 펫 간식. 1개 이상만 */
  private bagRows(): BagRow[] {
    const e = this.host.economy;
    const rows: BagRow[] = [];
    for (const { item, name, count } of e.entries()) rows.push({ kind: 'stash', item, name, count: 1, have: count });
    for (const { crop, count } of e.ownedSeeds) rows.push({ kind: 'seed', item: crop, name: `${e.cropInfo(crop)?.name ?? crop} 씨앗`, count: 1, have: count });
    for (const { crop, grade, count } of e.cropStock) rows.push({ kind: 'crop', item: crop.id, grade, name: `${GRADE_NAME[grade]}${crop.name}`, count: 1, have: count });
    for (const potion of e.potions) {
      const have = e.potionCount(potion.id);
      if (have > 0) rows.push({ kind: 'potion', item: potion.id, name: potion.name, count: 1, have });
    }
    if (e.petTreats > 0) rows.push({ kind: 'treat', item: 'pet_treat', name: '펫 간식', count: 1, have: e.petTreats });
    return rows;
  }

  private giftName(gift: Gift) {
    const e = this.host.economy;
    if (gift.kind === 'stash') return e.lootItem(gift.item)?.name ?? gift.item;
    if (gift.kind === 'seed') return `${(isCropId(gift.item) && e.cropInfo(gift.item)?.name) || gift.item} 씨앗`;
    if (gift.kind === 'crop') return `${GRADE_NAME[gift.grade ?? 'normal']}${(isCropId(gift.item) && e.cropInfo(gift.item)?.name) || gift.item}`;
    if (gift.kind === 'potion') return (isPotion(gift.item) && e.potion(gift.item)?.name) || gift.item;
    return '펫 간식';
  }

  /** 보낸 뒤: 서버가 돌려준 남은 개수와 금화로 내 가방을 맞춘다. */
  private applyTaken(gold: Gold, taken: { kind: Gift['kind']; item: string; grade?: Gift['grade']; left: number; leftStack?: number }[]) {
    const e = this.host.economy;
    for (const t of taken) this.setCount(t.kind, t.item, t.grade, t.left, t.leftStack);
    e.setGold(gold);
  }

  /** 받은 뒤: 서버가 돌려준 합계와 금화로 내 가방을 맞춘다. */
  private applyAdded(gold: Gold, added: { kind: Gift['kind']; item: string; grade?: Gift['grade']; total: number; totalStack?: number }[]) {
    const e = this.host.economy;
    for (const a of added) this.setCount(a.kind, a.item, a.grade, a.total, a.totalStack);
    e.setGold(gold);
  }

  private setCount(kind: Gift['kind'], item: string, grade: Gift['grade'], count: number, stack?: number) {
    const e = this.host.economy;
    if (kind === 'stash') e.setStashCount(item, count);
    else if (kind === 'seed' && isCropId(item)) e.setSeedCount(item as CropId, count);
    else if (kind === 'crop' && isCropId(item) && grade) e.setCropCount(item as CropId, grade, count, stack ?? null);
    else if (kind === 'potion' && isPotion(item)) e.setPotionCount(item, count);
    else if (kind === 'treat') e.setPetTreats(count);
  }
}
