import { affinityStage, fullHearts, HEART_COUNT } from '../game/affinityScale';
import { element } from './dom';
import { Modal } from './modal';
import { addVnClose, createVnScreen, type VnHow, type VnMood, type VnPortrait, type VnScreen } from './vnScreen';

/**
 * NPC 대화창. 2026-12-24 사용자 "NPC 들과 대화하는것들의 의미는 소위 말하는 미소녀 연애 시뮬레이션 '미연시' 를 하려고 하는것이다 … 대화창도 … '미연시' 게임 처럼 바꿔도 된다"로
 * 화면 전체를 쓰는 미연시 화면이 됐다(그 전의 두 칸 창은 2026-12-11~12-21). 화면을 그리는 것은 vnScreen.ts(모양 vnTalk.css)이고, 이 파일은 누가 무슨 말을 하는지(고정 대사, AI 대화)와 친밀도, 선물을 맡는다.
 * 놓이는 것: 뒤에 장소 배경(없는 곳은 어둡게 깐 게임 화면), 가운데에 크게 선 인물(PC는 머리부터 허벅지까지, 휴대폰은 가슴과 허리까지), 아래에 가로로 긴 대사 창과
 * 그 위에 걸친 이름표(직업 NPC는 직함, 주민은 이름)·친밀도 하트와 점수(모르면 숨김), 오른쪽 위에 [기록]과 닫기 X, 선택지는 화면 가운데에 세로로.
 * 대사: 한 번에 한 마디만 보이고 글자가 차례로 나온다. 누르면(대사 창, 인물, Enter, Space) 한 번에 다 나오고, 다음 말이 밀려 있으면 작은 표시가 떠서 누르면 넘어간다.
 * 지난 말은 [기록](위 화살표 키, 마우스 휠 위로)에서 다시 본다(LOG_MAX까지).
 * 점수가 바뀌면 실제로 적용된 값이 '친밀도 +1'로 인물의 어깨 옆에 떠오르고, 새로 차거나 빈 하트가 한 번 커지며, 인물의 표정이 바뀐다(moodOf: 오르면 웃음,
 * 많이 오르거나 가까운 친구면 설렘, 내리면 시무룩. 다음 말을 고르면 기본 표정). 표정은 얼굴 자리에 조각 그림을 겹쳐 바꾸므로 몸이 움직이지 않는다. 조각이 없는 NPC는 한 장 그대로다.
 * 단추는 대사 창 아래 줄: [대화하기](AI 대화가 켜졌을 때, 누르면 사라짐) [선물하기](서버가 선물을 받을 때, 누르면 내 물건 창이 따로 뜸) [업무 창으로](직업 NPC만).
 * AI 대화(2026-12-18, 기획 본 checkout docs/balance/ITS_NPC_DESIGN/AI_TALK_DESIGN_1218.md 2절)의 규칙은 그대로다: [대화하기]를 눌러야 시작하고(2026-12-19), 내가 한 번 말하면
 * NPC도 한 번만 말한다(2026-12-20). 고르면 고른 말이 대사 창에 잠깐 보이고 이어서 대답이 나오며, 그때 다음 턴을 미리 부탁해 대답이 다 나오고 읽을 틈(readMs)이 지나면
 * 다음 선택지가 저절로 뜬다. 실패하면 조용히 한 번 더 부탁하고 또 실패하면 그때만 [계속].
 * 서버가 거절하면(대화 수 상한, 또는 스위치 ai.gain_cap_refuse가 1일 때) NPC의 거절 대사만(오류·안내 글 없음) 마지막 대답에 이어 붙고(showRest), 선택지와 쓰는 줄이 사라지고
 * [대화하기]가 돌아온다. 다시 누르면 다른 거절 대사(한국 시각 0시가 지났으면 이야기). 창을 닫았다 열어 미리 만든 턴이 나오면 대사 창에 바로 앞에 나눈 대답을 두고 그 앞의 말은 기록에 둔다.
 * 직접 말하기(2026-12-18, 같은 문서 11절): 대사 아래에 한 줄 쓰는 칸과 [말하기]. 선택지를 고르거나 직접 쓰거나 둘 중 하나다. 다음 턴을 만드는 동안에도 보낼 수 있다(서버가 만들던 턴을 버림).
 * 대답 뒤에는 이어서 쓰는지 잠깐 보고(QUIET_MS), 쓰지 않으면 다음 턴을 부탁한다. 쓴 말은 글자로만 그린다(textContent). 실패하면 선택지와 쓴 말을 되돌린다.
 * NPC가 말 속에서 내 이름을 부르는 것은 서버가 닉네임으로 바꿔 보낸다(SQL 20261221200000_ai_talk_name.sql).
 * 첫마디가 나에게 묻는 말이면(2026-12-27, asked) 고를 답이 바로 뜨고, 고르면 그 답에 맞는 말을 한다. 답하지 않고 [대화하기]를 누르면 AI 선택지가 그 물음에 대답한다.
 * 안내·조건·다음 단계 같은 글은 넣지 않는다. 내 물건 창도 물건 그림·이름·주는 개수·가진 수만 쓴다. 선택지에 점수·효과 표시는 없다.
 * 배경이 화면을 다 덮으면 뒤의 게임 화면을 그리지 않게 알린다(cover).
 */
export interface NpcTalkFace {
  /** 그림(캔버스·이미지)과 그 안에서 자를 칸(머리 맨 위부터 발까지, 그려진 픽셀의 바깥 네모) */
  source: CanvasImageSource;
  sx: number;
  sy: number;
  sw: number;
  sh: number;
  /** 배율을 정하는 머리 칸: 창이 가장 낮을 때도 이만큼은 보인다 */
  headW: number;
  headH: number;
}

/** 대화창 일러스트 한 장과 표정 조각(npcPortrait.ts) */
export type NpcTalkPortrait = VnPortrait;

/** 내 물건 창의 줄 하나: 그림, 물건 이름, 한 번에 주는 개수, 가진 수(주는 개수보다 적으면 누르지 못하는 모양만) */
export interface NpcTalkGiftChoice {
  id: string;
  icon: string;
  name: string;
  count: number;
  have: number;
}

/** 선물을 받아들임: 고마움 대사, 선물 뒤 점수, 이 선물로 오른 점수(모르면 없음) */
export interface NpcTalkGiven {
  line: string | null;
  points: number;
  gain?: number;
}

/** 대화창 [선물하기](2026-12-18, game/npcGift.ts가 만듦) */
export interface NpcTalkGift {
  /** 지금 가방에 있는 것 가운데 줄 수 있는 물건(창을 열 때마다 다시 셈) */
  choices(): readonly NpcTalkGiftChoice[];
  /** 준다. 거절이면 한 줄 글 */
  give(id: string): Promise<NpcTalkGiven | { error: string }>;
}

/** 다시 연 창에 미리 만든 턴이 나올 때 선택지 위에 보일 말: 마지막으로 나눈 NPC 말(없을 수 있음), 내 말, 대답. 아직 나눈 말이 없으면 선택지가 대답하는 인사말만 */
export type NpcTalkBefore = { line?: string; mine: string; reply: string } | { line: string; mine?: undefined };

/** AI 대화 턴 하나(대화창이 받는 꼴). line은 빈 글이고 선택지만 있다(NPC가 먼저 꺼내는 말은 2026-12-20에 없앰, 그 전에 만들어 둔 턴에만 있음) */
export type NpcTalkAiTurn =
  | { kind: 'turn'; id: string; line: string; choices: readonly { id: number; text: string }[]; before?: NpcTalkBefore }
  | { kind: 'tired'; line: string }
  | { kind: 'off' }
  | { kind: 'fail' };

/** 직접 한 말의 답(대화창이 받는 꼴). points 지금 점수, gain 이 말로 실제로 바뀐 점수 */
export type NpcTalkAiSaid = { kind: 'said'; line: string; more: boolean; points?: number; gain?: number } | { kind: 'tired'; line: string } | { kind: 'off' } | { kind: 'fail' };

/** 대화창 AI 대화(2026-12-18, game/npcAiTalk.ts가 만듦) */
export interface NpcTalkAi {
  /** 턴 하나를 받는다. shown: 함께 보낼 고정 대사, first: 이 창에서 주고받은 말이 아직 없음, alive: 거짓이 되면 그만 기다림 */
  ask(shown: readonly string[], first: boolean, alive: () => boolean): Promise<NpcTalkAiTurn>;
  /** 그 턴(id)의 선택지를 고른다. 받아들이면 대답과 점수, 실제로 바뀐 점수(gain), 더 이야기할 수 있는지(more), 턴이 사라졌으면(날짜가 바뀜) 'gone', 끊김 등은 'failed' */
  pick(turn: string, choice: number): Promise<{ reply: string; points: number; gain?: number; more: boolean } | 'gone' | 'failed'>;
  /** 오늘 이 NPC가 대화를 거절한 적이 있음(이때 누르면 답이 올 때까지 창을 바꾸지 않음) */
  rested(): boolean;
  /** 직접 쓰는 말의 글자 수(0이면 쓰는 칸 없음) */
  sayChars: number;
  /** 직접 쓴 말을 보내고 대답과 바뀐 점수를 받는다 */
  say(text: string, alive: () => boolean): Promise<NpcTalkAiSaid>;
}

/** 오늘 이 NPC의 부탁(2026-12-24, game/npcFavor.ts가 만듦). 인사말 대신 부탁하는 말이 나오고, 건넬 물건이 있으면 [건네기] [다음에]가 뜬다 */
export interface NpcTalkFavor {
  /** 부탁하는 말 */
  ask: string;
  /** 건넬 물건("당근 4개") */
  what: string;
  /** 건넬 만큼 가졌나 */
  can(): boolean;
  /** 건넨다. 받아들이면 고마움 말과 점수(말을 해 본 적이 없으면 null), 거절이면 한 줄 글 */
  give(): Promise<{ line: string | null; points: number | null; gain: number } | { error: string }>;
}

/** NPC가 나에게 묻는 첫마디(2026-12-27, net/npcAsks.ts). 물음은 lines에 있고, 여기에는 고를 답과 그 답을 들은 NPC의 말만 있다 */
export interface NpcTalkAsk {
  answers: readonly { text: string; reply: string }[];
  /** 몇째 답(1부터)을 골랐다 */
  chosen(answer: number): void;
}

export interface NpcTalkOptions {
  title: string;
  /** 내 닉네임(내가 한 말 위에 적음) */
  me: string;
  /** 창을 열 때 보이는 친밀도(이번 이야기로 오르기 전). 모르면 null(하트와 점수를 숨김) */
  points: number | null;
  /** 본문 줄들 */
  lines: readonly string[];
  /** 도트 캐릭터 그림에서 자른 것(일러스트가 없을 때 세움) */
  face?: NpcTalkFace | null;
  /** 도트 그림 대신 세울 일러스트(없으면 도트 그림) */
  portrait?: NpcTalkPortrait;
  /** 장소 배경 그림의 주소(없으면 게임 화면을 어둡게 깖) */
  backdrop?: string;
  /** 배경 위에 덮을 시간대 색(CSS 색, 없으면 덮지 않음) */
  tint?: string;
  /** 말을 건 자리의 게임 화면 한 장(흐리게 줄인 것). 장소 배경을 꺼 두었거나 그림이 없는 곳에 깐다 */
  still?: () => Promise<HTMLCanvasElement | null>;
  /** 배경이 화면을 다 덮었을 때 true, 닫힐 때 false: 뒤의 게임 화면을 그리지 않아도 되는 동안 */
  cover?: (on: boolean) => void;
  /** 표정 시트의 둘째 칸(설렘이나 흐뭇함)을 써도 되는 NPC인가(없으면 쓰지 않고 웃음으로 대신함) */
  fond?: () => boolean;
  /** [선물하기] 단추(없으면 단추 없음) */
  gift?: NpcTalkGift;
  /** AI 대화(없으면 고정 대사만) */
  ai?: NpcTalkAi;
  /**
   * 평소 대화보다 먼저 보일 것(하트 이벤트 장면, 2026-12-24 ui/heartScene.ts). 그동안 하트와 단추 줄을 감추고 점수 오름은 끝난 뒤에 보인다.
   * 끝나면(보일 것이 없었어도) 인물과 배경을 되돌리고 평소 대화가 이어진다. place: 선택지를 붙인 뒤 자리를 다시 잼
   */
  intro?: (screen: VnScreen, box: HTMLElement, alive: () => boolean, place: () => void) => Promise<void>;
  /** 오늘 이 NPC의 부탁(없으면 평소 인사말) */
  favor?: NpcTalkFavor;
  /** 첫마디가 나에게 묻는 말이면 고를 답(부탁이 있으면 쓰지 않음) */
  asked?: NpcTalkAsk;
  /** 친해진 NPC: [같이 다니기]를 누르면(없으면 단추 없음) */
  together?: () => void;
  /** 같이 다니는 NPC: 그 자리에 [헤어지기]를 두고 누르면 */
  part?: () => void;
  /** 직업 NPC: [업무 창으로]를 누르면 */
  toWork?: () => void;
  /** 그 단추의 이름(가게를 여는 사람은 '물건 보기'). 없으면 '업무 창으로' */
  workLabel?: string;
  /** 닫힐 때(어느 단추든, Esc든) */
  closed: () => void;
}

export interface NpcTalkHandle {
  /** 서버 답이 오면 하트와 점수를 고친다. gain(실제로 적용된 점수)이 있으면 오르내림을 보인다 */
  setPoints(points: number | null, gain?: number): void;
  close(): void;
  readonly isOpen: boolean;
}

/** 휴대폰 자판이 올라온 것으로 보는 높이 차(CSS px, 제가 정한 것: 주소창이 접히고 펴지는 것보다 큼) */
const KEYBOARD_MIN = 120;
/** [대화하기]를 누른 뒤 쓰는 줄이 누름을 받지 않는 시간(ms, 제가 정한 것: 두 번 누르기 간격) */
const START_GUARD_MS = 400;
/** 저절로 나타난 선택지가 누름을 받지 않는 시간(ms, vnTalk.css의 나타나는 시간과 같음) */
const CHOICE_GUARD_MS = 300;
/** 대답을 읽을 틈(ms): 글자 수에 따라 1~2.2초. 다음 선택지가 먼저 와 있어도 이만큼은 기다렸다 붙인다 */
const readMs = (text: string) => Math.min(2200, Math.max(1000, 600 + text.length * 45));
/** 직접 한 말의 대답을 읽은 뒤 이어서 쓰는지 보는 시간과, 쓰다 만 글이 있을 때 마지막 글자부터 기다리는 시간(ms) */
const QUIET_MS = 1000;
const TYPING_MS = 10_000;
/** 실패한 부탁을 조용히 다시 하기까지(ms) */
const RETRY_MS = 1000;
/** 다 나온 대답과 다음 선택지 사이(ms, 제가 정한 것) */
const AFTER_READ_MS = 250;

const sleep = (ms: number) => new Promise<void>((done) => window.setTimeout(done, ms));

/** 한 번에 이만큼 오르면 설렘(흐뭇함) 표정(제가 정한 것: 그날 첫인사 +3과 대화 +1은 웃음, 그보다 크게 오르는 선물부터) */
const FOND_GAIN = 4;
/** 하트가 커졌다 돌아오는 시간(ms, vnTalk.css와 같음) */
const BUMP_MS = 450;
const HEART_SVG =
  '<svg viewBox="0 0 20 18" aria-hidden="true"><path d="M10 16.6 2.5 9.4a4.5 4.5 0 0 1 6.4-6.4L10 4.1l1.1-1.1a4.5 4.5 0 0 1 6.4 6.4z"/></svg>';

/** 이번에 바뀐 점수로 고르는 표정: 내리면 시무룩, 오르면 웃음, 많이 오르거나 가까운 친구면 설렘(연애 상대가 아닌 인물은 그 자리에 흐뭇한 표정이 그려져 있다) */
function moodOf(gain: number, points: number): VnMood | null {
  if (gain < 0) return 'sad';
  if (gain > 0) return gain >= FOND_GAIN || affinityStage(points) >= 4 ? 'fond' : 'smile';
  return null;
}

/** 내 물건 창: 가방에 있는 것 가운데 줄 수 있는 물건을 한 줄씩. 누르면 바로 주고, 보내는 동안 모든 줄을 누르지 못한다. */
function openGiftList(root: HTMLElement, gift: NpcTalkGift, given: (result: NpcTalkGiven, what: string) => void) {
  const before = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  const modal = new Modal(root, 'npc-gift vn-gift', '내 물건');
  modal.box.parentElement!.classList.add('vn-gift-layer');
  addVnClose(modal.box, () => modal.close());
  const list = element('npc-gift-list', modal.box);
  list.tabIndex = -1;
  const paint = (error?: string) => {
    list.replaceChildren();
    if (error) element('npc-gift-error', list).textContent = error;
    const choices = gift.choices();
    if (!choices.length) element('npc-gift-empty', list).textContent = '줄 수 있는 물건이 없습니다.';
    for (const { id, icon, name, count, have } of choices) {
      const row = element('npc-gift-row', list, 'button') as HTMLButtonElement;
      row.type = 'button';
      row.disabled = have < count;
      const image = element('npc-gift-icon', row, 'img') as HTMLImageElement;
      image.src = icon;
      image.alt = '';
      const what = `${name} ${count.toLocaleString()}개`;
      element('npc-gift-name', row, 'span').textContent = what;
      element('npc-gift-have', row, 'span').textContent = `가진 것 ${have.toLocaleString()}개`;
      row.addEventListener('click', () => void give(id, what));
    }
  };
  let giving = false;
  const give = async (id: string, what: string) => {
    if (giving) return;
    giving = true;
    for (const row of list.querySelectorAll('button')) row.disabled = true;
    const result = await gift.give(id);
    giving = false;
    if ('error' in result) {
      if (modal.isOpen) {
        paint(result.error);
        list.focus({ preventScroll: true });
      }
      return;
    }
    modal.close();
    given(result, what);
  };
  paint();
  // 초점이 대화창 단추에 남으면 Esc가 아래 대화창부터 닫는다(Modal은 자기 막 안의 Esc를 받음)
  list.focus({ preventScroll: true });
  modal.whenClosed(() => {
    if (before?.isConnected) before.focus({ preventScroll: true });
  });
  return modal;
}

export function openNpcTalk(root: HTMLElement, options: NpcTalkOptions): NpcTalkHandle {
  const before = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  const modal = new Modal(root, 'vn-talk', options.title);
  const box = modal.box;
  box.parentElement!.classList.add('vn-talk-layer');
  // 화면(배경, 인물, 대사 창, 기록)은 vnScreen.ts가 그리고, 여기서는 누가 무슨 말을 하는지와 친밀도, 선물, AI 대화를 맡는다
  const screen = createVnScreen(root, box, {
    dot: options.face,
    portrait: options.portrait,
    backdrop: options.backdrop,
    tint: options.tint,
    still: options.still,
    cover: options.cover,
    close: () => modal.close(),
    alive: () => modal.isOpen,
  });
  const { panel, choices } = screen;

  // 이름표 옆: 친밀도 하트와 점수(모르면 숨김)
  const group = element('vn-affinity', screen.head);
  group.setAttribute('role', 'img');
  const heartRow = element('vn-hearts', group);
  const heartList = Array.from({ length: HEART_COUNT }, () => {
    const heart = element('vn-heart', heartRow, 'span');
    heart.innerHTML = HEART_SVG;
    return heart;
  });
  const score = element('vn-score', group, 'span');
  let points = options.points;
  const paintAffinity = () => {
    group.hidden = points === null;
    if (points === null) return;
    const full = fullHearts(points);
    heartList.forEach((heart, i) => heart.classList.toggle('vn-heart-full', i < full));
    score.textContent = String(points);
    group.setAttribute('aria-label', `친밀도 ${points}`);
  };
  paintAffinity();

  const npcLine = (value: string, how?: VnHow) => screen.put(options.title, value, false, how);
  const myLine = (value: string) => screen.put(options.me, value, true);
  /** 대사 창에 보이는 고정 대사(선물을 받아들이면 고마움 대사 한 줄로 바뀜). 여러 줄이면 한 줄씩 눌러 넘긴다 */
  const favor = options.favor;
  let shown = favor ? [favor.ask] : options.lines;
  const showLines = () => {
    screen.clear();
    shown.forEach((value) => npcLine(value));
  };
  /** 장면(intro)이 나오는 동안 온 점수 오름. 끝난 뒤에 보인다 */
  let intro = !!options.intro;
  let held: { points: number | null; gain?: number } | null = null;
  /** 부탁: 물건이 있으면 [건네기] [다음에]. 건네면 건넨 물건(내 말처럼)과 고마움 말, 거절이면 선택지 위에 한 줄 */
  const showFavor = () => {
    if (!favor || !favor.can()) return;
    const list = document.createElement('div');
    list.className = 'vn-choice-list';
    const error = element('vn-favor-error', list);
    error.hidden = true;
    const give = element('vn-choice', list, 'button') as HTMLButtonElement;
    give.type = 'button';
    give.textContent = '건네기';
    const later = element('vn-choice', list, 'button') as HTMLButtonElement;
    later.type = 'button';
    later.textContent = '다음에';
    later.addEventListener('click', () => {
      list.remove();
      screen.focus();
    });
    give.addEventListener('click', async () => {
      if (give.disabled) return;
      give.disabled = later.disabled = true;
      const result = await favor.give();
      if (!modal.isOpen) return;
      if ('error' in result) {
        give.disabled = later.disabled = false;
        error.textContent = result.error;
        error.hidden = false;
        place();
        return;
      }
      list.remove();
      screen.focus();
      myLine(`(${favor.what} 건넴)`);
      if (result.line) {
        shown = [result.line];
        npcLine(result.line);
      }
      if (result.points !== null) setPoints(result.points, result.gain > 0 ? result.gain : undefined);
    });
    choices.append(list);
  };
  /** 첫마디로 물은 것에 아직 답하지 않음 */
  let unanswered = !favor && !!options.asked;
  /** 물음의 답: 고르면 고른 말과 그 답을 들은 NPC의 말이 나온다. [대화하기]를 누르면 그 말에 이어진다 */
  const showAnswers = () => {
    if (!unanswered || !options.asked) return;
    const { answers, chosen } = options.asked;
    const list = document.createElement('div');
    list.className = 'vn-choice-list';
    answers.forEach(({ text, reply }, i) => {
      const button = element('vn-choice', list, 'button') as HTMLButtonElement;
      button.type = 'button';
      button.textContent = text;
      button.addEventListener('click', () => {
        if (!unanswered) return;
        unanswered = false;
        choices.replaceChildren();
        screen.focus();
        myLine(text);
        shown = [reply];
        npcLine(reply);
        screen.setMood('smile');
        chosen(i + 1);
      });
    });
    choices.append(list);
  };
  if (options.intro) {
    box.classList.add('hs-on');
    screen.setWaiting(true);
    const done = () => {
      if (!modal.isOpen) return;
      intro = false;
      box.classList.remove('hs-on');
      screen.setWaiting(false);
      choices.replaceChildren();
      screen.setMood(null);
      screen.setPortrait(options.portrait);
      screen.home();
      showLines();
      showFavor();
      showAnswers();
      place();
      if (held) setPoints(held.points, held.gain);
      held = null;
    };
    // 아래에서 자리 재는 함수(place)가 만들어진 뒤에 시작한다
    const play = options.intro;
    void Promise.resolve()
      .then(() => play(screen, box, () => modal.isOpen, () => place()))
      .then(done, done);
  } else {
    showLines();
    showFavor();
    showAnswers();
  }

  // [선물하기](2026-12-18 사용자 "선물하기 버튼 누르면 내 아이템 리스트 팝업창으로 나오게"): 내 물건 창(openGiftList)이 대화창 위에 뜬다.
  // 물건을 누르면 서버에 보내고, 받아들이면 그 창을 닫고 고마움 대사 한 줄과 새 하트, 거절이면 그 창 위쪽에 한 줄 글.
  const ai = options.ai;
  const gift = options.gift;
  let giftList: Modal | null = null;
  /** [대화하기]를 눌러 AI 대화를 시작했음 */
  let talking = false;
  /** 저절로 이어지는 흐름의 번호. 새 부탁을 하거나 글을 보내면 늘려 앞 흐름(늦게 온 답, 읽을 틈)을 버린다 */
  let flow = 0;
  /** 이 창에서 주고받은 말이 있음 */
  let aiGot = false;
  /** [대화하기]를 누른 뒤 대사 창에 놓인 말의 수 */
  let aiLines = 0;
  /** 더 부탁하지 않음(상한이나 거절, 서버에서 꺼짐) */
  let aiDone = false;
  /** [대화하기] 단추 */
  let start: HTMLButtonElement | null = null;
  /** 고른 말이나 쓴 말의 답을 기다림 */
  let picking = false;
  /** 받았지만 읽을 틈이 남아 아직 보이지 않은 다음 턴 */
  let ready: Extract<NpcTalkAiTurn, { kind: 'turn' }> | null = null;
  /** 쓰는 칸에 마지막으로 글자를 넣거나 지운 때 */
  let typedAt = -Infinity;
  // 직접 말하기: 대사 아래 한 줄. [대화하기]를 누르면 대사 창에 넣는다
  const sayRow = ai && ai.sayChars > 0 ? document.createElement('form') : null;
  if (sayRow) sayRow.className = 'vn-say';
  const sayInput = sayRow ? (element('vn-say-input', sayRow, 'input') as HTMLInputElement) : null;
  const saySend = sayRow ? (element('vn-say-send', sayRow, 'button') as HTMLButtonElement) : null;
  /** 보내는 단추: 쓴 말이 있고 앞 말의 답을 기다리는 중이 아닐 때만. 쓰는 칸은 늘 쓸 수 있다(막으면 휴대폰 자판이 내려감). 더 이야기하지 못하면 줄을 지운다. */
  const sayEnd = () => {
    sayRow?.remove();
  };
  const saySync = () => {
    if (!sayInput || !saySend) return;
    if (aiDone) sayEnd();
    saySend.disabled = picking || !sayInput.value.trim();
  };
  /** AI 대화를 편다: [대화하기]를 거두고 쓰는 줄을 둔다(이미 폈으면 그대로) */
  const enterAi = () => {
    if (start?.isConnected) {
      start.remove();
      if (row && !row.childElementCount) row.remove();
    }
    box.classList.add('vn-ai-on');
    if (sayRow && !sayRow.isConnected && !aiDone) {
      panel.insertBefore(sayRow, row?.isConnected ? row : null);
      // 쓰는 줄이 이 단추가 있던 자리 가까이에 온다. 두 번 누른 둘째 누름에 자판이 올라오지 않게 잠깐 받지 않는다.
      sayRow.inert = true;
      window.setTimeout(() => (sayRow.inert = false), START_GUARD_MS);
    }
    place();
  };
  /** NPC가 더 이야기하지 않겠다고 함: 쓰는 줄을 거두고 [대화하기]를 되돌린다 */
  const restAi = () => {
    aiDone = true;
    box.classList.add('vn-ai-on');
    if (start && row && !start.isConnected) {
      if (!row.isConnected) panel.append(row);
      row.prepend(start);
    }
    place();
  };
  const writing = () => !!sayInput?.isConnected && !!sayInput.value.trim();
  const aiNpcLine = (value: string, how?: VnHow) => {
    aiLines++;
    return npcLine(value, how);
  };
  const aiMyLine = (value: string) => {
    aiLines++;
    return myLine(value);
  };
  /** 거절 대사를 보인다: NPC의 마지막 말에 이어 붙이고(한 번에 한 마디, 다시 누르면 붙인 글만 바뀜), 나눈 말이 없거나 내 말 다음이면 새 말로 둔다 */
  const showRest = (value: string) => {
    screen.skipToLast();
    if (!aiLines) shown = [];
    const last = screen.page;
    if (aiLines && last && !last.entry.mine) screen.extend(last, value);
    else aiNpcLine(value, last?.entry.mine ? 'after' : 'replace').base = '';
    restAi();
  };
  const clearChoices = () => choices.replaceChildren();
  const aiMore = () => {
    if (aiDone) return;
    const more = element('vn-choice vn-more-button', choices, 'button') as HTMLButtonElement;
    more.type = 'button';
    more.textContent = '계속';
    more.addEventListener('click', () => void nextTurn());
  };
  /** 그 턴의 선택지 묶음(아직 붙이지 않음) */
  const choiceList = (turn: Extract<NpcTalkAiTurn, { kind: 'turn' }>) => {
    const list = document.createElement('div');
    list.className = 'vn-choice-list';
    for (const choice of turn.choices) {
      const button = element('vn-choice', list, 'button') as HTMLButtonElement;
      button.type = 'button';
      button.textContent = choice.text;
      button.addEventListener('click', () => void pickAi(turn.id, choice.id, choice.text, list));
    }
    return list;
  };
  /**
   * 다음 턴을 부탁해, 바로 앞 NPC 말(after)을 읽을 틈이 지나고 그 말이 다 나오면 선택지를 띄운다(now면 오는 대로). 실패하면 조용히 한 번 더 부탁하고, 또 실패하면 [계속]을 둔다.
   */
  const nextTurn = async (after?: string, now = false) => {
    if (!ai || aiDone || picking) return;
    const my = ++flow;
    const live = () => modal.isOpen && my === flow;
    const showAt = after === undefined || now ? 0 : performance.now() + readMs(after);
    ready = null;
    clearChoices();
    screen.setWaiting(true);
    const ask = () => ai.ask(aiGot ? [] : shown, !aiGot, live);
    let result = await ask();
    if (live() && result.kind === 'fail') {
      await sleep(RETRY_MS);
      if (live()) result = await ask();
    }
    if (!live()) return;
    if (result.kind === 'turn') {
      aiGot = true;
      unanswered = false;
      ready = result;
    }
    const left = showAt - performance.now();
    if (left > 0) await sleep(left);
    if (!live()) return;
    if (result.kind === 'turn' && !now) {
      // 앞의 말이 다 나온 뒤에 띄운다
      await screen.read();
      if (after !== undefined) await sleep(AFTER_READ_MS);
      if (!live()) return;
    }
    ready = null;
    screen.setWaiting(false);
    if (result.kind !== 'tired') enterAi();
    if (result.kind === 'turn') {
      if (result.before) {
        // 다시 연 창: 닫기 전에 나눈 말을 기록에 두고, 대사 창에는 선택지가 대답할 마지막 말을 둔다. 선택지가 대답하는 인사말이 그대로 보이면 둔다
        const { before } = result;
        if (before.mine !== undefined || before.line !== shown.join(' ')) {
          screen.log.length = 0;
          if (before.mine !== undefined) {
            if (before.line !== undefined) screen.log.push({ who: options.title, text: before.line, mine: false });
            screen.log.push({ who: options.me, text: before.mine, mine: true });
            aiNpcLine(before.reply, 'instant');
          } else aiNpcLine(before.line, 'instant');
        }
      }
      // 앞 대답이나 인사말이 NPC의 말이라 빈 글이다. SQL 20261220950000 전에 만들어 둔 턴만 글이 있다
      if (result.line) aiNpcLine(result.line);
      const list = choiceList(result);
      list.inert = true;
      window.setTimeout(() => (list.inert = false), CHOICE_GUARD_MS);
      choices.append(list);
    } else if (result.kind === 'tired') showRest(result.line);
    else {
      // AI가 쉬면 물음에 답할 말을 되돌린다
      showAnswers();
      if (result.kind === 'off') aiDone = true;
      else aiMore();
    }
    saySync();
    place();
  };
  /**
   * 직접 한 말에 대답한 뒤(또는 글을 쓰다가 고른 뒤): 읽을 틈과 QUIET_MS 동안 쓰지 않으면 다음 턴을 부탁한다. 쓰는 중이면 만들지 않고 기다린다
   * (쓰다 만 글을 TYPING_MS 동안 건드리지 않으면 부탁한다). 글을 보내면 그 글이 먼저다.
   */
  const whenQuiet = async (after: string) => {
    const my = ++flow;
    const from = performance.now() + readMs(after);
    for (;;) {
      const left = Math.max(from + QUIET_MS, typedAt + (writing() ? TYPING_MS : QUIET_MS)) - performance.now();
      if (left <= 0) break;
      // 글을 쓰거나 지우면 남은 시간이 바뀌므로 끊어서 본다
      await sleep(Math.min(left, 400));
      if (!modal.isOpen || my !== flow) return;
    }
    void nextTurn();
  };
  /** 고르면 선택지가 사라지고 고른 말이 대사 창에 보인다. 서버 답이 오면 대답과 하트, 표정을 보이고 다음 턴을 부탁한다. */
  const pickAi = async (turn: string, id: number, value: string, list: HTMLElement) => {
    if (!ai || picking) return;
    picking = true;
    saySync();
    list.remove();
    screen.setMood(null);
    const chosen = aiMyLine(value);
    screen.setWaiting(true);
    const result = await ai.pick(turn, id);
    if (!modal.isOpen) return;
    picking = false;
    screen.setWaiting(false);
    saySync();
    if (result === 'failed') {
      // 끊김 등: 선택지를 그대로 되돌린다(서버는 한 번만 적용)
      screen.unsay(chosen);
      choices.append(list);
      return;
    }
    if (result === 'gone') {
      screen.unsay(chosen);
      void nextTurn();
      return;
    }
    aiNpcLine(result.reply);
    setPoints(result.points, result.gain);
    // 더 이야기할 수 없으면(상한) 바로 부탁해 그만하자는 말을 이 대답에 이어 붙인다(Claude를 부르지 않음)
    if (!result.more) void nextTurn(result.reply, true);
    else if (writing()) void whenQuiet(result.reply);
    else void nextTurn(result.reply);
  };
  /** 직접 쓴 말을 보낸다. 떠 있던 선택지·[계속]은 거두고 쓴 말을 대사 창에 둔다. 실패하면 거둔 것과 쓴 말을 되돌린다. */
  const sayAi = async () => {
    if (!ai || !sayInput || aiDone || picking) return;
    const value = sayInput.value.replace(/\s+/g, ' ').trim().slice(0, ai.sayChars);
    if (!value) return;
    picking = true;
    // 만들던 다음 턴과 읽을 틈은 버린다(글이 먼저)
    flow++;
    const waiting = screen.waiting;
    sayInput.value = '';
    saySync();
    let back = choices.firstElementChild as HTMLElement | null;
    if (ready) {
      // 예전에 만들어 둔 턴의 NPC 말은 먼저 보인다(서버는 그 말을 한 것으로 친다)
      if (ready.line) aiNpcLine(ready.line, 'instant');
      back = choiceList(ready);
      ready = null;
    }
    clearChoices();
    screen.setMood(null);
    const mine = aiMyLine(value);
    screen.setWaiting(true);
    const result = await ai.say(value, () => modal.isOpen);
    if (!modal.isOpen) return;
    picking = false;
    screen.setWaiting(false);
    if (result.kind === 'fail' || result.kind === 'off') {
      screen.unsay(mine);
      if (back) choices.append(back);
      if (!sayInput.value) sayInput.value = value;
      // 직접 말하기만 꺼졌을 수 있으므로 선택지와 [계속]은 그대로 두고 쓰는 줄만 지운다
      if (result.kind === 'off') sayEnd();
      saySync();
      place();
      // 거둔 선택지가 없으면 다음 턴을 이어 부탁한다(만들던 턴을 버렸거나, 쓰는지 보던 중)
      if (!back) void (waiting ? nextTurn() : whenQuiet(''));
      return;
    }
    aiGot = true;
    unanswered = false;
    if (result.kind === 'said') aiNpcLine(result.line);
    else showRest(result.line);
    if (result.kind === 'said' && result.points !== undefined) setPoints(result.points, result.gain);
    saySync();
    if (result.kind !== 'said') return;
    // 더 이야기할 수 없으면(상한) 바로 부탁해 그만하자는 말을 이 대답에 이어 붙인다(Claude를 부르지 않음)
    if (result.more) void whenQuiet(result.line);
    else void nextTurn(result.line, true);
  };
  /** 대화하는 동안 선물을 주면 건넨 물건(내 말처럼)과 고마움 대사가 차례로 보인다. 떠 있는 선택지는 그대로 둔다. */
  const aiThanks = (given: string, value: string) => {
    aiMyLine(given);
    aiNpcLine(value);
    typedAt = Math.max(typedAt, performance.now());
  };
  if (sayRow && sayInput && saySend && ai) {
    sayInput.type = 'text';
    sayInput.maxLength = ai.sayChars;
    sayInput.autocomplete = 'off';
    sayInput.enterKeyHint = 'send';
    sayInput.setAttribute('aria-label', '직접 말하기');
    saySend.type = 'submit';
    saySend.textContent = '말하기';
    // 누를 때 쓰는 칸의 초점을 빼앗지 않는다(휴대폰 자판이 내려갔다 올라오지 않게)
    saySend.addEventListener('pointerdown', (e) => e.preventDefault());
    sayRow.addEventListener('submit', (e) => {
      e.preventDefault();
      void sayAi();
    });
    sayInput.addEventListener('input', () => {
      typedAt = performance.now();
      saySync();
    });
    // 쓰는 동안 키를 게임에 넘기지 않는다. Esc는 창을 닫고(Modal), 한글을 만드는 중이면 그 글자만 거둔다.
    sayInput.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape' || e.isComposing) e.stopPropagation();
      if (e.key === 'Enter' && e.isComposing) e.preventDefault();
    });
    saySync();
  }
  if (ai) {
    // AI 대화를 시작한다: 밀린 인사말은 건너뛰고 첫 턴을 부탁한다. 오늘 거절한 NPC면 답이 올 때까지 단추를 그대로 둔다(부탁하는 동안 단추는 눌리지 않음)
    start = modal.button('대화하기', async () => {
      talking = true;
      aiDone = false;
      screen.skipToLast();
      if (ai.rested()) await nextTurn();
      else {
        enterAi();
        void nextTurn();
      }
      return false;
    });
    start.classList.add('vn-start');
  }
  if (gift) {
    modal.button('선물하기', () => {
      if (!giftList?.isOpen) {
        giftList = openGiftList(root, gift, (result, what) => {
          if (!modal.isOpen) return;
          setPoints(result.points, result.gain);
          if (talking) {
            if (result.line) aiThanks(`(${what} 선물)`, result.line);
            return;
          }
          if (result.line) shown = [result.line];
          showLines();
        });
      }
      return false;
    });
  }
  if (options.together) {
    const { together } = options;
    modal.button('같이 다니기', () => {
      // 창이 닫힌 뒤에 시작한다(닫힐 때 GameScene이 대화 상태를 비운다).
      window.setTimeout(together, 0);
    });
  }
  if (options.part) {
    const { part } = options;
    modal.button('헤어지기', () => {
      window.setTimeout(part, 0);
    });
  }
  if (options.toWork) {
    const toWork = options.toWork;
    modal.button(options.workLabel ?? '업무 창으로', () => {
      // 대화창을 먼저 닫고(닫힐 때 GameScene이 대화 상태를 비운다) 업무 창을 연다.
      window.setTimeout(toWork, 0);
    });
  }
  const row = box.querySelector<HTMLElement>('.modal-buttons');
  if (row) panel.append(row);

  // 자리: 창은 화면 전체를 덮는다. 휴대폰 자판이 올라오면(쓰는 칸에 초점이 있고 보이는 높이가 줄어듦) 보이는 칸에 맞춰 대사 창과 선택지를 올린다.
  const view = window.visualViewport;
  const place = () => {
    const keyboard = !!view && !!sayInput && document.activeElement === sayInput && window.innerHeight - view.height * view.scale > KEYBOARD_MIN;
    screen.place(keyboard ? { top: view.offsetTop, height: view.height } : null);
  };
  place();
  const onResize = () => place();
  window.addEventListener('resize', onResize);
  // 자판이 오르내리는 동안 자리를 다시 잰다(한 화면에 한 번만). 초점이 쓰는 칸에 있을 때만 듣는다.
  let viewFrame = 0;
  const onView = () => {
    viewFrame ||= requestAnimationFrame(() => {
      viewFrame = 0;
      place();
    });
  };
  const stopView = () => {
    view?.removeEventListener('resize', onView);
    view?.removeEventListener('scroll', onView);
    cancelAnimationFrame(viewFrame);
    viewFrame = 0;
  };
  sayInput?.addEventListener('focus', () => {
    view?.addEventListener('resize', onView);
    view?.addEventListener('scroll', onView);
    place();
  });
  sayInput?.addEventListener('blur', () => {
    stopView();
    if (modal.isOpen) place();
  });
  screen.focus();
  modal.whenClosed(() => {
    window.removeEventListener('resize', onResize);
    stopView();
    giftList?.close();
    screen.destroy();
    if (before?.isConnected) before.focus({ preventScroll: true });
    options.closed();
  });
  /** 점수가 바뀌면 하트와 점수를 고치고, 실제로 적용된 값(gain)이 있으면 인물 옆에 띄우고 표정을 바꾼다 */
  function setPoints(value: number | null, gain?: number) {
    if (intro) {
      held = { points: value, gain: gain ?? held?.gain };
      return;
    }
    const old = points;
    points = value;
    if (value !== old) {
      paintAffinity();
      if (old !== null && value !== null && gain !== undefined) {
        const from = fullHearts(old);
        const to = fullHearts(value);
        for (let i = Math.min(from, to); i < Math.max(from, to); i++) {
          const heart = heartList[i];
          heart.classList.add('vn-heart-bump');
          window.setTimeout(() => heart.classList.remove('vn-heart-bump'), BUMP_MS);
        }
      }
    }
    if (value !== null && gain !== undefined) {
      screen.float(`친밀도 ${gain < 0 ? '-' : '+'}${Math.abs(gain)}`, gain > 0 ? 'up' : gain < 0 ? 'down' : 'same');
      const mood = moodOf(gain, value);
      screen.setMood(mood === 'fond' && !options.fond?.() ? 'smile' : mood);
    }
  }
  return {
    setPoints,
    close: () => modal.close(),
    get isOpen() {
      return modal.isOpen;
    },
  };
}

/**
 * 업무 창 11가지(상점, 대장간 모루·상점, 노동청, 농협, 꾸미기, 거래소, 사다리, 홀짝, 달팽이 경주, 카운터)의 [이야기] 단추(F-31).
 * 창 왼쪽 위 구석(? 단추 맞은편)에 붙인다. 누르면 onTalk(그 창을 연 NPC와 대화창, GameScene이 정함).
 */
export function addTalkButton(parent: HTMLElement, onTalk: () => void) {
  const head = parent.querySelector<HTMLElement>('.wood-head');
  const button = element('npc-talk-open', head ?? parent, 'button') as HTMLButtonElement;
  head?.querySelector('.office-title')?.after(button);
  button.type = 'button';
  button.tabIndex = -1;
  button.textContent = '이야기';
  button.addEventListener('pointerdown', (e) => e.preventDefault());
  button.addEventListener('click', (e) => {
    e.stopPropagation();
    onTalk();
  });
  return button;
}
