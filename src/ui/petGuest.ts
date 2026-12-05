import './pet.css';
import { formatNumber } from '../game/level';
import { CARE_LINES, careLine, guestTalkLine, isPraiseText, replyTo, ZERO_LINES, type TalkContext } from '../game/petLines';
import { PET_KINDS, PET_MOODS, petNameOf, type PetFood, type PetKind, type SentMood } from '../game/pets';
import { ACT_GAP_S } from '../game/petCare';
import { petGuestAct, type PetAct, type PetGuestResult } from '../net/pets';
import type { Grade } from '../game/farm';
import { sound } from '../sound/engine';
import { element } from './dom';
import { helpButton } from './help';
import { petFace, setPetArtVars, type PetFoodRow } from './petPanel';

/**
 * 남의 펫 돌보기 창(2026-11-30 ③, 사용자 "다른사람의 펫에도 상호작용을 할 수 있도록한다." → 고른 것 "돌보기 그대로, 친밀도만 빼고").
 * 맵 위 남의 펫을 누르면 뜬다. 얼굴·이름·주인 이름, 돌보기 넷(쓰다듬기·칭찬하기·먹이주기·놀아주기), 마지막 말, 말 칸.
 * 내 펫 창(petPanel.ts)과 같은 모양이고 막대·친밀도는 없다(친밀도가 오르지 않음). 창 하나만 뜨고 다른 펫을 누르면 그 펫으로 바뀐다.
 * 자리: 내 펫 창 왼쪽, 자리가 모자라면(휴대폰) 그 위. 그 펫이 맵에서 사라지면 닫는다(1초에 한 번 봄). 매 프레임 하는 일은 없다.
 */
export interface PetGuestHost {
  /** 돌볼 수 있는 때(쓰러짐·맵 옮김·모험 전투가 아님) */
  canCare(): boolean;
  /** 지금 맵에 보이는 그 사람의 펫. 없으면 null */
  pet(owner: string): { kind: PetKind; mood: SentMood | null; name: string | null; nickname: string; asleep: boolean } | null;
  /** 내 펫 창(보이는 것). 없으면 null */
  myPanel(): HTMLElement | null;
  /** 그 펫의 돌보기 동작(내 화면, 하트 없음) */
  playCare(owner: string, kind: 'pat' | 'praise' | 'feed' | 'shake' | 'shakeOnly' | 'play'): void;
  /** 그 펫 머리 위 말풍선 */
  say(owner: string, line: string): void;
  talkContext(): Pick<TalkContext, 'place' | 'hour'>;
  /** 내가 가진 먹이 가운데 그 종류가 먹는 것(1개 이상) */
  foods(kind: PetKind): PetFoodRow[];
  /** 먹이를 줬다: 내 가진 수를 서버 값으로 맞춘다. */
  fed(food: PetFood, grade: Grade | null, left: number | null): void;
  /** 돌보기가 됐다(같은 맵에 알림) */
  cared(owner: string, act: PetAct): void;
  /** 내가 그 펫에게 한 말(채팅 [펫] 탭, 펫이 답할 때만) */
  said(text: string): void;
}

const ACTS = [
  ['pat', '쓰다듬기'],
  ['praise', '칭찬하기'],
  ['feed', '먹이주기'],
  ['play', '놀아주기'],
] as const;
const CHECK_MS = 1000;
/** 남의 펫이 고르는 말의 가장 높은 단계(ctx) */
const GUEST_STAGE_MAX = 2;
/** 휴대폰에서 줄일 때 가장 좁은 폭(px, 단추 두 줄에 '쓰다듬기'가 들어가는 폭) */
const GUEST_MIN_W = 150;

/** 눌러도 초점을 가져가지 않는 단추(펫 창과 같음) */
function noFocus<T extends HTMLElement>(button: T) {
  button.tabIndex = -1;
  button.addEventListener('pointerdown', (e) => e.preventDefault());
  return button;
}

export class PetGuestPanel {
  private readonly box: HTMLElement;
  private readonly face: HTMLElement;
  private readonly name: HTMLElement;
  private readonly owner: HTMLElement;
  private readonly buttons = new Map<PetAct, HTMLButtonElement>();
  private readonly log: HTMLElement;
  private readonly input: HTMLInputElement;
  private readonly food: HTMLElement;
  /** 지금 돌보는 펫의 주인 id */
  private who: string | null = null;
  private kind: PetKind | null = null;
  private petName = '';
  private busy = false;
  private lastLine = '';
  private drawn = '';
  private placed = '';
  private timer = 0;
  /** 주인마다 내가 한 행동 시각(서버 초)과 서버 시계 − 화면 시계(ms). 이 접속 동안만 */
  private readonly acts = new Map<string, Partial<Record<PetAct, number>>>();
  private clockSkew = 0;
  private readonly coolTimers = new Map<PetAct, number>();

  constructor(
    private readonly root: HTMLElement,
    private readonly host: PetGuestHost,
  ) {
    setPetArtVars();
    this.box = element('pet-skin pet-status pet-guest', root);
    const close = noFocus(element('pet-guest-close', this.box, 'button') as HTMLButtonElement);
    close.type = 'button';
    close.textContent = '×';
    close.setAttribute('aria-label', '닫기');
    close.addEventListener('click', () => this.close());
    // 콘텐츠 설명 ?(2026-12-05): × 왼쪽(펫 창 ?와 같은 자리)
    helpButton(this.box, 'petGuest', { place: 'fold' });
    const head = element('pet-head', this.box);
    this.face = petFace(head, 40);
    this.face.addEventListener('click', () => void this.doAct('pat'));
    const right = element('', head);
    this.name = element('pet-name', right);
    this.owner = element('pet-guest-owner', right);
    const acts = element('pet-acts', this.box);
    for (const [act, label] of ACTS) {
      const button = noFocus(element('', acts, 'button') as HTMLButtonElement);
      button.type = 'button';
      button.textContent = label;
      button.addEventListener('click', () => (act === 'feed' ? this.toggleFood() : void this.doAct(act)));
      this.buttons.set(act, button);
    }
    const talk = element('pet-talk', this.box);
    this.log = element('pet-talk-log', talk);
    const entry = element('pet-talk-entry', talk);
    this.input = element('', entry, 'input') as HTMLInputElement;
    this.input.type = 'text';
    this.input.maxLength = 40;
    this.input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        void this.talk();
      } else if (e.key === 'Escape') this.input.blur();
      e.stopPropagation();
    });
    const talkButton = noFocus(element('', entry, 'button') as HTMLButtonElement);
    talkButton.type = 'button';
    talkButton.textContent = '말 걸기';
    talkButton.addEventListener('click', () => void this.talk());
    this.buttons.set('talk', talkButton);
    this.food = element('pet-skin pet-food', this.box);
    this.food.hidden = true;
    this.box.hidden = true;
    document.addEventListener('pointerdown', (e) => {
      const target = e.target instanceof Node ? e.target : null;
      if (!this.food.hidden && target && !this.food.contains(target) && target !== this.buttons.get('feed')) this.closeFood();
    });
    window.addEventListener('resize', () => this.place());
  }

  get isOpen() {
    return !this.box.hidden;
  }

  /** 그 사람의 펫 창을 연다(이미 열려 있으면 그 펫으로 바꿈). */
  open(owner: string) {
    const pet = this.host.pet(owner);
    if (!pet || !this.host.canCare()) return;
    const wasOpen = this.isOpen;
    if (this.who !== owner) {
      this.who = owner;
      this.lastLine = '';
      this.input.value = '';
      this.closeFood();
      for (const act of this.buttons.keys()) this.markCool(act);
    }
    this.render(pet);
    this.box.hidden = false;
    this.placed = '';
    this.place();
    if (!wasOpen) sound.play('ui_open');
    window.clearInterval(this.timer);
    this.timer = window.setInterval(() => this.check(), CHECK_MS);
  }

  close() {
    if (!this.isOpen) return;
    this.closeFood();
    this.input.blur();
    this.box.hidden = true;
    this.who = null;
    window.clearInterval(this.timer);
    this.timer = 0;
    sound.play('ui_close');
  }

  /** 1초마다(열려 있을 때만): 그 펫이 맵에 있는지, 얼굴·이름·자는지, 내 펫 창 자리가 바뀌었는지 */
  private check() {
    const owner = this.who;
    const pet = owner ? this.host.pet(owner) : null;
    if (!pet) return this.close();
    this.render(pet);
    this.place();
  }

  /** 바뀐 것만 고친다. */
  private render(pet: NonNullable<ReturnType<PetGuestHost['pet']>>) {
    this.kind = pet.kind;
    this.petName = petNameOf(pet.kind, pet.name);
    const mood = pet.mood ?? 'normal';
    const key = `${pet.kind}|${mood}|${this.petName}|${pet.nickname}|${pet.asleep}|${this.lastLine}`;
    if (key === this.drawn) return;
    this.drawn = key;
    this.face.style.setProperty('--fk', String(PET_KINDS.indexOf(pet.kind)));
    this.face.style.setProperty('--fe', String(PET_MOODS.indexOf(mood)));
    this.name.textContent = this.petName;
    this.owner.textContent = pet.nickname;
    this.buttons.get('feed')!.disabled = pet.asleep;
    this.buttons.get('play')!.disabled = pet.asleep;
    if (pet.asleep) this.closeFood();
    this.log.replaceChildren();
    if (this.lastLine) {
      element('', this.log, 'b').textContent = this.petName;
      this.log.append(`: ${this.lastLine}`);
      this.log.title = this.lastLine;
    }
  }

  /**
   * 내 펫 창 왼쪽에, 바닥을 맞춰 둔다. 왼쪽에 자리가 모자라면(휴대폰) 화면 왼쪽 끝에 같은 바닥으로 두고 남는 폭에 맞춰 줄인다.
   * 휴대폰에서 내 펫 창 위에 쌓으면 화면 가운데의 나와 펫을 가리기 때문이다(제가 정한 것). 자리가 그대로면 고치지 않는다.
   */
  private place() {
    if (!this.isOpen) return;
    const hud = this.root.getBoundingClientRect();
    const mine = this.host.myPanel()?.getBoundingClientRect() ?? null;
    const key = mine ? `${Math.round(mine.left)},${Math.round(mine.bottom)},${Math.round(hud.width)},${Math.round(hud.height)}` : `none,${Math.round(hud.width)},${Math.round(hud.height)}`;
    if (key === this.placed) return;
    this.placed = key;
    const style = this.box.style;
    if (!mine) {
      style.left = '';
      style.right = '';
      style.bottom = '';
      return;
    }
    style.bottom = `${hud.bottom - mine.bottom}px`;
    style.width = '';
    const room = mine.left - hud.left - 16;
    if (room >= this.box.offsetWidth) {
      style.left = '';
      style.right = `${hud.right - mine.left + 8}px`;
    } else {
      style.left = '8px';
      style.right = 'auto';
      style.width = `${Math.max(GUEST_MIN_W, Math.round(room))}px`;
    }
  }

  // ── 간격 ──
  private cooldown(act: PetAct) {
    const last = this.who ? this.acts.get(this.who)?.[act] : undefined;
    if (last === undefined) return 0;
    return Math.max(0, last * 1000 + ACT_GAP_S[act] * 1000 - (Date.now() + this.clockSkew));
  }

  private markCool(act: PetAct) {
    const button = this.buttons.get(act);
    if (!button) return;
    window.clearTimeout(this.coolTimers.get(act));
    const left = this.cooldown(act);
    button.classList.toggle('cool', left > 0);
    if (left > 0) this.coolTimers.set(act, window.setTimeout(() => button.classList.remove('cool'), left + 50));
  }

  // ── 돌보기 ──
  private async send(act: PetAct, food?: PetFood): Promise<PetGuestResult | null> {
    const owner = this.who;
    if (!owner || this.busy || !this.host.canCare() || !this.host.pet(owner)) return null;
    this.busy = true;
    const r = await petGuestAct(owner, act, food).finally(() => (this.busy = false));
    if (typeof r === 'string') {
      if (r !== 'failed') this.close();
      return null;
    }
    this.acts.set(owner, r.acts);
    this.clockSkew = r.now - Date.now();
    if (this.who === owner) this.markCool(act);
    if (r.ok) this.host.cared(owner, act);
    return this.who === owner ? r : null;
  }

  /**
   * 말 고르기: 그 펫의 지금 값. 단계는 2단계까지만 쓴다(3단계부터의 말 '보고 싶었어요!'·'기다렸어요!'·'사랑해요!'는 주인에게 하는 말이라서, 제가 정한 것).
   */
  private ctx(r: PetGuestResult): TalkContext {
    const v = { fullness: Math.ceil(r.fullness - 1e-9), energy: Math.min(100, Math.floor(r.energy + 1e-9)), company: Math.ceil(r.company - 1e-9) };
    return { stage: Math.min(r.stage, GUEST_STAGE_MAX), zero: v.fullness === 0 || v.company === 0, greet: false, ...v, ...this.host.talkContext() };
  }

  private say(line: string) {
    if (!this.who) return;
    this.lastLine = line;
    this.host.say(this.who, line);
    const pet = this.host.pet(this.who);
    if (pet) this.render(pet);
  }

  private async doAct(act: 'pat' | 'praise' | 'play', reply?: string, said?: string) {
    const pet = this.who ? this.host.pet(this.who) : null;
    if (!pet || (act === 'play' && pet.asleep) || this.cooldown(act) > 0) return;
    const r = await this.send(act);
    if (!r) return;
    if (said) this.host.said(said);
    this.react(act, r, reply);
  }

  /** 서버 답에 맞춰 그 펫의 동작과 말(내 펫 창과 같은 말, 하트 없음) */
  private react(act: PetAct, r: PetGuestResult, reply?: string) {
    const owner = this.who;
    if (!owner) return;
    if (!r.ok) {
      if (r.reason === 'full') {
        this.host.playCare(owner, 'shake');
        this.say(CARE_LINES.full);
      } else if (r.reason === 'tired') {
        this.host.playCare(owner, 'shakeOnly');
        this.say(CARE_LINES.tired);
      } else if (r.reason === 'zero') this.say(ZERO_LINES[2]);
      return;
    }
    if (act === 'feed') {
      this.host.playCare(owner, 'feed');
      this.say(careLine(r.favorite ? 'favorite' : 'feed', r.stage));
    } else if (act === 'pat' || act === 'praise' || act === 'play') {
      this.host.playCare(owner, act);
      this.say(reply ?? careLine(act, r.stage));
    }
  }

  private async talk() {
    const text = this.input.value.trim();
    // 칭찬 낱말은 칭찬하기로 친다(내 펫 창과 같음).
    if (text && isPraiseText(text)) {
      if (this.cooldown('praise') > 0) return;
      this.input.value = '';
      this.input.blur();
      await this.doAct('praise', undefined, text);
      return;
    }
    if (this.cooldown('talk') > 0) return;
    const r = await this.send('talk');
    if (!r?.ok) return;
    this.input.value = '';
    this.input.blur();
    const ctx = this.ctx(r);
    if (text) this.host.said(text);
    this.say(text ? replyTo(text, ctx) : guestTalkLine(ctx));
  }

  // ── 먹이(내 것을 준다) ──
  private toggleFood() {
    if (!this.food.hidden) return this.closeFood();
    const pet = this.who ? this.host.pet(this.who) : null;
    if (!pet || pet.asleep || !this.host.canCare()) return;
    const rows = this.host.foods(pet.kind);
    this.food.replaceChildren();
    if (!rows.length) element('pet-food-empty', this.food).textContent = '가진 먹이 없음';
    for (const row of rows) {
      const button = noFocus(element('pet-food-row', this.food, 'button') as HTMLButtonElement);
      button.type = 'button';
      const icon = element('', button, 'img') as HTMLImageElement;
      icon.src = row.icon;
      icon.alt = '';
      element('', button, 'span').textContent = row.name;
      element('count', button, 'span').textContent = `${formatNumber(row.count)}개`;
      element(row.favorite ? 'plus fav' : 'plus', button, 'span').textContent = `+${row.full}`;
      button.addEventListener('click', () => void this.feed(row.food));
    }
    this.food.hidden = false;
    sound.play('ui_open');
  }

  private closeFood() {
    if (this.food.hidden) return;
    this.food.hidden = true;
    sound.play('ui_close');
  }

  private async feed(food: PetFood) {
    this.closeFood();
    const r = await this.send('feed', food);
    if (!r) return;
    if (r.ok) this.host.fed(food, r.grade, r.left);
    this.react('feed', r);
  }

  /** 지금 펫(시험용) */
  get current() {
    return this.who ? { owner: this.who, kind: this.kind, name: this.petName } : null;
  }

  /** 창(시험·자리 확인용) */
  get element() {
    return this.box;
  }
}
