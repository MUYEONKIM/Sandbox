import { sprite } from '../art/sprites';
import { fullHearts, HEART_COUNT } from '../game/affinityScale';
import { PET_FX } from '../game/pets';
import { element } from './dom';
import { Modal } from './modal';

/**
 * NPC 대화창(2026-12-11 NPC 생활 3단계, 구현 계획 3-2, 결정 F-23·F-31. 2026-12-12 사용자 "좌측 얼굴 → 우측 이름, 아래 대사"로
 * 기획 본 checkout docs/balance/ITS_NPC_DESIGN/CHATGPT_REPLY_NPC_DETAIL_1211.md B절 치수·색으로 다시 짰고, 같은 날 사용자
 * "대화창 행인 사진 더 크게 왼쪽 공간 전체 차지하게"로 두 칸이 됨).
 * 화면 아래 가운데(아래 상태 막대 위). 왼쪽 세로 한 칸 전체가 얼굴 칸, 오른쪽 칸에 위부터 이름(직업 NPC는 직함, 주민은 이름)과 그 오른쪽 친밀도 하트
 * (같은 날 사용자 "이름 옆에 '하트' 아이콘단계로 빈하트, 꽉찬하트")와 점수(2026-12-20 사용자 "친밀도가 몇인지 나타나게 해줘", 그 전에는 숫자를 뺐음). 점수를 모르면 둘 다 없음.
 * 점수가 바뀌면 실제로 적용된 값이 '친밀도 +1', '친밀도 -2'로 얼굴 칸의 캐릭터 옆에 작게 떠오르고(같은 날 사용자 "친밀도 오르내림은 캐릭터 디자인 옆에 뜨도록, 글자는 더 작게"), 새로 차거나 빈 하트가 한 번 커진다(같은 날 사용자 "대화선택하면 친밀도가 어떻게 됐는지 애니메이션 추가"),
 * 대사(2~6줄, 넘치면 대사 칸만 스크롤), 오른쪽 아래 단추 [대화하기](2026-12-19, AI 대화가 켜졌을 때, 누르면 사라짐)
 * [선물하기](2026-12-18, 서버가 선물을 받을 때, 누르면 내 물건 창이 따로 뜸) [업무 창으로](직업 NPC만). 휴대폰에서 단추가 셋이거나 [대화하기]를 누른 뒤면 얼굴 칸 아래에 창 폭 한 줄로 둔다.
 * 닫기는 창 오른쪽 위 X(같은 날 사용자 "닫기 버튼이 아닌, 창 우측상단에 x 표시 아이콘으로").
 * AI 대화(2026-12-18, 기획 본 checkout docs/balance/ITS_NPC_DESIGN/AI_TALK_DESIGN_1218.md 2절): 2026-12-19 사용자 "상호작용을 하면 바로 , 대화하기 로 넘어가는게 아니라,
 * 아래 선택지에 대화하기 버튼이 따로 있고 이를 누르면 넘어간다"로 [대화하기]를 눌러야 시작한다(그 전에는 서버에 부탁하지 않고 창도 AI가 꺼진 창과 같음). 시작하면 고정 대사 아래에 점 세 개, 그 대사에 대답하는 선택지.
 * 한 번에 한 마디(2026-12-20 사용자 "내가 대화를 하면 상대방은 답변을 한다음, 대화를 한번 더 하면서 나에게 질문을 한다"): 내가 한 번 말하면 NPC도 한 번만 말한다. 대답 뒤에는 선택지만 나온다.
 * 거절 대사도 새 줄로 더하지 않고 NPC의 마지막 말에 이어 붙인다(showRest).
 * 이어지는 대화(2026-12-20 사용자 "내가 계속 버튼을 눌러야, ai가 다시 질문하고 선택지 3개 나오는게 뭔가 자연스럽지 않은 느낌"): 고르면 고른 말(다른 색)과 대답이 붙고, 그때 다음 턴을 미리 부탁해
 * 읽을 틈(readMs)이 지나면 다음 선택지가 저절로 붙는다. 지난 말은 지우지 않고 위로 올라간다(LOG_MAX줄까지). 실패하면 조용히 한 번 더 부탁하고 또 실패하면 그때만 [계속],
 * 서버가 거절하면(대화 수 상한, 또는 스위치 ai.gain_cap_refuse가 1일 때 그 NPC에게서 오늘 오를 만큼 오른 뒤. 처음 값은 0이라 점수만 멈추고 대화는 이어짐, 2026-12-21 사용자 "점수는 5점에서 멈추고 대화는 계속되게 바꿔줘") NPC의 거절 대사만(오류·안내 글 없음) 붙고,
 * 선택지와 쓰는 줄이 사라지고 [대화하기]가 돌아온다. 다시 누르면 다른 거절 대사(한국 시각 0시가 지났으면 이야기). 창을 닫았다 열어 미리 만든 턴이 나오면 인사 자리에 바로 앞에 나눈 말(없으면 선택지가 대답하는 인사말)을 보인다.
 * 직접 말하기(2026-12-18, 같은 문서 11절): 대사 칸 아래에 한 줄 쓰는 칸과 [말하기]. 선택지를 고르거나 직접 쓰거나 둘 중 하나다. 다음 턴을 만드는 동안에도 보낼 수 있다(서버가 만들던 턴을 버림).
 * 대답 뒤에는 이어서 쓰는지 잠깐 보고(QUIET_MS), 쓰지 않으면 다음 턴을 부탁한다(글만 쓰는 사람에게 한 마디마다 두 번 부르지 않게).
 * 쓴 말은 고른 말과 같은 색으로, 글자로만 그린다(textContent). 실패하면 선택지와 쓴 말을 되돌린다.
 * 말한 사람 이름(2026-12-21 사용자 "1대1 대화이니깐, 말 거는 사람의 이름도 대화에 같이 나오게 할 수 있어?"): [대화하기]를 누른 뒤에는 말마다 위에 작게 이름을 둔다. 내 말은 닉네임, NPC 말은 창 위 이름과 같다.
 * 이어 붙인 거절 대사와 여러 줄 인사말은 한 번만, 선택지 단추에는 없다. 누르기 전에는 인사말 바로 위가 창의 이름이라 붙이지 않는다(제가 정한 것). NPC가 말 속에서 내 이름을 부르는 것은 서버가 닉네임으로 바꿔 보낸다(SQL 20261221200000_ai_talk_name.sql).
 * 안내·조건·다음 단계 같은 글은 넣지 않는다. 내 물건 창도 물건 그림·이름·주는 개수·가진 수만 쓴다. 선택지에 점수·효과 표시는 없다.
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

/** 대화창 얼굴 일러스트 한 장(npcPortrait.ts). image가 null이면 아직 읽는 중이고 그동안 도트 그림(NpcTalkFace)을 보인다. 읽지 못하면 load가 null을 준다 */
export interface NpcTalkPortrait {
  readonly image: HTMLImageElement | null;
  readonly load: Promise<HTMLImageElement | null>;
}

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

export interface NpcTalkOptions {
  title: string;
  /** 내 닉네임(내가 한 말 위에 적음) */
  me: string;
  /** 창을 열 때 보이는 친밀도(이번 이야기로 오르기 전). 모르면 null(하트와 점수를 숨김) */
  points: number | null;
  /** 본문 줄들 */
  lines: readonly string[];
  /** 얼굴(캐릭터 그림에서 자른 것). 없으면 빈 얼굴 칸 */
  face?: NpcTalkFace | null;
  /** 얼굴 칸에 도트 그림 대신 둘 일러스트(없으면 도트 그림) */
  portrait?: NpcTalkPortrait;
  /** [선물하기] 단추(없으면 단추 없음) */
  gift?: NpcTalkGift;
  /** AI 대화(없으면 고정 대사만) */
  ai?: NpcTalkAi;
  /** 직업 NPC: [업무 창으로]를 누르면 */
  toWork?: () => void;
  /** 닫힐 때(어느 단추든, Esc든) */
  closed: () => void;
}

export interface NpcTalkHandle {
  /** 서버 답이 오면 하트와 점수를 고친다. gain(실제로 적용된 점수)이 있으면 오르내림을 보인다 */
  setPoints(points: number | null, gain?: number): void;
  close(): void;
  readonly isOpen: boolean;
}

/** 휴대폰 치수를 쓰는 화면 폭(CSS px, style.css의 휴대폰 기준과 같음) */
const PHONE_MAX_W = 620;
/** 아래 상태 막대와 띄우는 거리(CSS px): PC, 휴대폰(기획 B-2·B-3) */
const HUD_GAP = [16, 12] as const;
/** 위쪽 HUD 칸과 띄우는 거리(제가 정한 것) */
const TOP_GAP = 8;
/** 휴대폰 자판이 올라온 것으로 보는 높이 차(CSS px, 제가 정한 것: 주소창이 접히고 펴지는 것보다 큼) */
const KEYBOARD_MIN = 120;
/** 자판이 올라왔을 때 대사 칸의 가장 낮은 높이(CSS px, 휴대폰 두 줄, 제가 정한 것) */
const BODY_MIN = 48;
/** [대화하기]를 누른 뒤 쓰는 줄이 누름을 받지 않는 시간(ms, 제가 정한 것: 두 번 누르기 간격) */
const START_GUARD_MS = 400;
/** 저절로 나타난 선택지가 누름을 받지 않는 시간(ms, style.css의 나타나는 시간과 같음) */
const CHOICE_GUARD_MS = 300;
/** 대답을 읽을 틈(ms): 글자 수에 따라 1~2.2초. 다음 선택지가 먼저 와 있어도 이만큼은 기다렸다 붙인다 */
const readMs = (text: string) => Math.min(2200, Math.max(1000, 600 + text.length * 45));
/** 직접 한 말의 대답을 읽은 뒤 이어서 쓰는지 보는 시간과, 쓰다 만 글이 있을 때 마지막 글자부터 기다리는 시간(ms) */
const QUIET_MS = 1000;
const TYPING_MS = 10_000;
/** 실패한 부탁을 조용히 다시 하기까지(ms) */
const RETRY_MS = 1000;
/** 대사 칸에 남기는 줄(NPC 말과 내 말) 수 */
const LOG_MAX = 20;
/** 맨 아래를 보고 있는 것으로 치는 거리(CSS px, 한 줄쯤) */
const STICK_PX = 28;

const sleep = (ms: number) => new Promise<void>((done) => window.setTimeout(done, ms));
/** 잠깐 떠 있는 알림 층은 자리를 정할 때 보지 않는다 */
const FLOATING = ['announce', 'toasts', 'notices', 'map-tags'];

const isPhone = () => window.innerWidth <= PHONE_MAX_W;

/**
 * 얼굴 칸 치수(제가 정한 것). 칸은 머리(주민 18×20, 직업 NPC 16×16, 모자 챙이 넓은 직업 NPC와 얼굴이 없을 때 18×20)를 정수 배율 k로 키운 크기에
 * 안쪽 여백(pad)과 테 1을 더한 폭이고, 높이는 창 안쪽 위에서 아래까지다. 몸까지의 폭(sw)이 더 넓으면 그 폭에 테만 더한다(주민 sw 20인 둘: PC 162·휴대폰 122).
 * 그림은 머리 맨 위부터 발까지를 칸 위쪽에 붙여 한 번 그리고 칸이 아래를 자른다(2026-12-19). 그래서 [대화하기]로 창이 높아지면 같은 자리에서 아래만 더 보인다.
 * k는 kMax부터 낮추며 ① 얼굴이 창 가장 낮은 안쪽 높이
 * (minH: 이름 한 줄·대사 2줄일 때 오른쪽 칸 높이, style.css와 같은 값)에 들고 ② 오른쪽 칸이 대사 한 줄 TEXT_CHARS자와 단추 줄보다 넓은 가장 큰 값이다.
 * PC 560 창: 주민 k 8(144×160, 칸 156), 직업 NPC 10(160×160, 칸 172). 휴대폰 343 창: 주민 6(108×120, 칸 116), 직업 NPC 7(112×112, 칸 120).
 * (휴대폰 직업 NPC는 [닫기]가 있던 때 단추 둘 204px 때문에 5였다.)
 * 휴대폰에서 단추가 셋([대화하기]를 누르기 전 직업 NPC)이거나 [대화하기]를 누른 뒤면 단추 줄을 얼굴 칸 아래로 내리고(npc-talk-wide) 폭을 세지 않는다.
 */
const FACE_SLOT = { w: 18, h: 20 };
/** 발끝에서 이만큼(그림 px) 위부터 칸 아래 끝까지 바닥 색을 깐다(제가 정한 것): 몸이 다 보이고도 남는 자리가 서 있는 바닥으로 보이게 */
const FLOOR_ROWS = 6;
/**
 * 하트(제가 정한 것): 펫 돌보기 하트 그림(pets/pet-fx의 heart 칸 7×6)을 그대로 꽉 찬 하트로, 안을 HEART_EMPTY 색으로 칠한 것을 빈 하트로 쓴다.
 * 배율은 이름 글자 크기 × HEART_EM ÷ 6을 반올림한 정수(PC 21px·휴대폰 18px 모두 3)이고, 화면 픽셀로도 정수배(배율 × DPR 반올림, DPR 1.5에서 5)다. 하트 사이는 그림 1px.
 * 이름·점수와 한 줄에 들지 않으면 ① 화면 픽셀 한 칸씩 작게(CSS ×2까지, 그래도 화면 픽셀로는 정수배) ② 그래도 안 들면 원래 크기로 이름 아래 줄에 둔다.
 */
const HEART_EM = 0.85;
const HEART_GAP = 1;
const HEART_EMPTY = '#cdb27a';
/** 떠오르는 '친밀도 +1'이 보이는 시간과 하트가 커졌다 돌아오는 시간(ms, style.css와 같음) */
const FLOAT_MS = 1400;
const BUMP_MS = 450;
/** 떠오르는 글이 얼굴 칸 오른쪽 밖으로 나가는 폭(CSS px). 글줄과의 틈(FACE_LAYOUT gap)보다 좁아야 대사와 이어져 보이지 않는다 */
const FLOAT_OUT = 6;
/** 떠오르는 글과 얼굴 칸 아래 테 사이(CSS px) */
const FLOAT_EDGE = 4;
/** 일러스트 높이에서 머리 아래 끝(턱)까지의 몫. 24장 모두 같은 자리로 맞춰 자른다 */
const PORTRAIT_CHIN = 0.27;
const FACE_LAYOUT = {
  pc: { kMax: 12, pad: 5, gap: 16, minH: 174 },
  phone: { kMax: 12, pad: 3, gap: 12, minH: 161 },
} as const;
/** 오른쪽 칸 대사 한 줄 글자 수 하한(사용자 지시 '10자 안팎', 제가 정한 11자) + 스크롤 막대 몫 */
const TEXT_CHARS = 11;
const SCROLLBAR = 8;

/**
 * 얼굴 칸 폭과 배율을 정해 그린다. 머리가 칸에 드는 가장 큰 정수 배율(CSS px)로 키우고, 실제 화면 픽셀로도 정수배가 되게
 * (배율 × DPR을 내림) 그림판을 만들어 칸 위쪽 가운데에 둔다. 그래서 비정수 DPR에서도 픽셀이 뭉개지지 않는다.
 * 그림판은 배율이 바뀔 때만 다시 그린다(창 높이가 바뀌는 것은 칸이 자르는 자리만 바꿈).
 * 칸 위에서 머리 아래 끝까지의 높이(CSS px)를 돌려준다.
 */
function layoutFace(box: HTMLElement, faceBox: HTMLElement, canvas: HTMLCanvasElement, body: HTMLElement, row: HTMLElement | null, face: NpcTalkFace | null | undefined) {
  const L = FACE_LAYOUT[isPhone() ? 'phone' : 'pc'];
  const wide = isPhone() && (box.classList.contains('npc-talk-ai-on') || (!!row && row.childElementCount > 2));
  box.classList.toggle('npc-talk-wide', wide);
  const cs = getComputedStyle(box);
  const inner = box.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  let buttons = 0;
  if (row && !wide) {
    const list = [...row.children].filter((c): c is HTMLElement => c instanceof HTMLElement);
    buttons = list.reduce((sum, c) => sum + c.offsetWidth, 0) + Math.max(0, list.length - 1) * parseFloat(getComputedStyle(row).columnGap || '0');
  }
  const minRight = Math.max(parseFloat(getComputedStyle(body).fontSize) * TEXT_CHARS + SCROLLBAR, buttons);
  const edge = 2 * (L.pad + 1);
  const slot = face ? { w: face.headW, h: face.headH } : FACE_SLOT;
  let k = L.kMax;
  while (k > 1 && (slot.h * k + edge > L.minH || inner - (slot.w * k + edge) - L.gap < minRight)) k--;
  const boxW = Math.max(slot.w * k + edge, (face?.sw ?? 0) * k + 2);
  faceBox.style.width = `${boxW}px`;
  // 단추 줄이 아래로 내려간 창은 칸을 머리 높이까지만 둔다
  faceBox.style.minHeight = wide ? `${slot.h * k + edge}px` : '';
  const chin = 1 + L.pad + slot.h * k;
  if (!face) {
    canvas.width = canvas.height = 0;
    return chin;
  }
  // 화면 픽셀로도 정수배(배율 × DPR 내림)
  const dpr = window.devicePixelRatio || 1;
  const kd = Math.max(1, Math.floor(k * dpr + 1e-6));
  const w = face.sw * kd;
  const h = face.sh * kd;
  canvas.style.top = `${Math.round(L.pad * dpr) / dpr}px`;
  canvas.style.left = `${Math.round(((boxW - 2) * dpr - w) / 2) / dpr}px`;
  faceBox.style.setProperty('--npc-floor', `${Math.round(L.pad * dpr + (face.sh - FLOOR_ROWS) * kd) / dpr}px`);
  if (canvas.width === w && canvas.height === h) return chin;
  canvas.width = w;
  canvas.height = h;
  canvas.style.width = `${w / dpr}px`;
  canvas.style.height = `${h / dpr}px`;
  const g = canvas.getContext('2d');
  if (!g) return chin;
  g.imageSmoothingEnabled = false;
  g.clearRect(0, 0, w, h);
  g.drawImage(face.source, face.sx, face.sy, face.sw, face.sh, 0, 0, w, h);
  return chin;
}

let heartArt: { full: HTMLCanvasElement; empty: HTMLCanvasElement } | null = null;

function hearts() {
  if (heartArt) return heartArt;
  const [sx, sy, w, h] = PET_FX.heart;
  const make = (empty: boolean) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d', { willReadFrequently: true })!;
    g.drawImage(sprite('pets/pet-fx'), sx, sy, w, h, 0, 0, w, h);
    if (empty) {
      // 테(어두운 선)는 두고 안(분홍·반짝임)만 칠한다
      const fill = [1, 3, 5].map((i) => parseInt(HEART_EMPTY.slice(i, i + 2), 16));
      const d = g.getImageData(0, 0, w, h);
      for (let i = 0; i < d.data.length; i += 4) {
        if (d.data[i + 3] && d.data[i] + d.data[i + 1] + d.data[i + 2] > 300) [d.data[i], d.data[i + 1], d.data[i + 2]] = fill;
      }
      g.putImageData(d, 0, 0);
    }
    return c;
  };
  heartArt = { full: make(false), empty: make(true) };
  return heartArt;
}

/** 이름 옆 하트와 점수 */
interface AffinityRow {
  nameRow: HTMLElement;
  title: HTMLElement;
  /** 하트와 점수를 묶은 칸 */
  group: HTMLElement;
  hearts: HTMLCanvasElement;
  score: HTMLElement;
}

/**
 * 하트와 점수를 그린다(점수를 모르면 숨김). 자리가 모자라면 하트를 한 단계 작게, 그래도 안 되면 이름 아래 줄로.
 * 휴대폰은 늘 이름 아래 줄이다(한 줄에 드는지가 점수 자릿수에 따라 바뀌어 줄이 오락가락하지 않게, 제가 정한 것).
 * 하트 하나의 배율(화면 픽셀)을 돌려준다.
 */
function layoutAffinity({ nameRow, title, group, hearts: canvas, score }: AffinityRow, points: number | null) {
  group.hidden = points === null;
  const below = isPhone();
  nameRow.classList.toggle('npc-talk-name-wrap', below);
  if (points === null) return 0;
  const full = fullHearts(points);
  score.textContent = String(points);
  group.setAttribute('aria-label', `친밀도 ${points}`);
  const [, , hw, hh] = PET_FX.heart;
  const n = HEART_COUNT;
  const artW = n * hw + (n - 1) * HEART_GAP;
  const dpr = window.devicePixelRatio || 1;
  const style = getComputedStyle(title);
  const measure = document.createElement('canvas').getContext('2d')!;
  measure.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  const nameW = Math.ceil(measure.measureText(title.textContent ?? '').width);
  const rowStyle = getComputedStyle(nameRow);
  const gap = parseFloat(rowStyle.columnGap) || 0;
  const scoreW = score.offsetWidth + (parseFloat(getComputedStyle(group).columnGap) || 0);
  // 오른쪽 위 X 자리는 이름 줄 오른쪽 여백(style.css)으로 비워 둔다
  const room = nameRow.clientWidth - parseFloat(rowStyle.paddingLeft) - parseFloat(rowStyle.paddingRight);
  // 배율은 화면 픽셀(kd) 단위로 정한다. 자리가 모자라면 화면 픽셀 한 칸씩 줄이고(CSS ×2까지), 그래도 안 되면 원래 크기로 이름 아래 줄.
  const fits = (kd: number) => (below ? 0 : nameW + gap) + (artW * kd) / dpr + scoreW <= room;
  const k0 = Math.max(1, Math.round((parseFloat(style.fontSize) * HEART_EM) / hh));
  const kd0 = Math.max(1, Math.round(k0 * dpr));
  const kdMin = Math.min(kd0, Math.max(1, Math.round(2 * dpr)));
  let kd = kd0;
  while (kd > kdMin && !fits(kd)) kd--;
  if (!below && !fits(kd)) {
    kd = kd0;
    nameRow.classList.add('npc-talk-name-wrap');
  }
  canvas.width = artW * kd;
  canvas.height = hh * kd;
  canvas.style.width = `${canvas.width / dpr}px`;
  canvas.style.height = `${canvas.height / dpr}px`;
  const g = canvas.getContext('2d');
  if (!g) return kd;
  g.imageSmoothingEnabled = false;
  g.clearRect(0, 0, canvas.width, canvas.height);
  const art = hearts();
  for (let i = 0; i < n; i++) g.drawImage(i < full ? art.full : art.empty, i * (hw + HEART_GAP) * kd, 0, hw * kd, hh * kd);
  return kd;
}

/** 새로 차거나 빈 하트(from번째부터 to번째 앞까지)를 한 번 키웠다 되돌린다: 그 자리에 같은 그림을 얹고 CSS로 움직인 뒤 치운다. */
function bumpHearts({ group, hearts: canvas }: AffinityRow, kd: number, from: number, to: number) {
  const [, , hw, hh] = PET_FX.heart;
  const dpr = window.devicePixelRatio || 1;
  for (let i = Math.min(from, to); i < Math.max(from, to); i++) {
    const one = element('npc-talk-heart-bump', group, 'canvas') as HTMLCanvasElement;
    one.width = hw * kd;
    one.height = hh * kd;
    one.style.width = `${one.width / dpr}px`;
    one.style.height = `${one.height / dpr}px`;
    one.style.left = `${canvas.offsetLeft + (i * (hw + HEART_GAP) * kd) / dpr}px`;
    one.style.top = `${canvas.offsetTop}px`;
    const g = one.getContext('2d');
    if (g) {
      g.imageSmoothingEnabled = false;
      g.drawImage(to > from ? hearts().full : hearts().empty, 0, 0, one.width, one.height);
    }
    window.setTimeout(() => one.remove(), BUMP_MS);
  }
}

/** 닫기 X: 창 오른쪽 위(보이는 네모보다 넓은 누르는 칸, style.css). Esc 등 다른 닫는 길은 그대로다. */
function addCloseX(modal: Modal) {
  const close = element('npc-talk-close', modal.box, 'button') as HTMLButtonElement;
  close.type = 'button';
  close.title = '닫기';
  close.setAttribute('aria-label', '닫기');
  element('npc-talk-close-x', close);
  close.addEventListener('click', () => modal.close());
}

/** 내 물건 창: 가방에 있는 것 가운데 줄 수 있는 물건을 한 줄씩. 누르면 바로 주고, 보내는 동안 모든 줄을 누르지 못한다. */
function openGiftList(root: HTMLElement, gift: NpcTalkGift, given: (result: NpcTalkGiven, what: string) => void) {
  const before = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  const modal = new Modal(root, 'npc-gift', '내 물건');
  addCloseX(modal);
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
  const modal = new Modal(root, 'npc-talk', options.title);
  const backdrop = modal.box.parentElement!;
  backdrop.classList.add('npc-talk-backdrop');
  // 왼쪽 얼굴 칸, 오른쪽 칸에 이름(Modal 제목을 옮겨 씀)과 하트·대사·단추
  const title = modal.box.querySelector<HTMLElement>('.modal-title')!;
  const faceBox = element('npc-talk-face', modal.box);
  modal.box.insertBefore(faceBox, title);
  const canvas = element('npc-talk-face-art', faceBox, 'canvas') as HTMLCanvasElement;
  /** 일러스트를 얼굴 칸에 넣고 도트 그림을 거둔다. 칸의 폭은 그대로라 창 크기와 글줄이 바뀌지 않는다 */
  let portrait: HTMLImageElement | null = null;
  const showPortrait = (image: HTMLImageElement | null) => {
    if (!image) return;
    portrait = image;
    image.className = 'npc-talk-portrait';
    image.alt = '';
    image.draggable = false;
    faceBox.classList.add('npc-talk-face-portrait');
    canvas.replaceWith(image);
  };
  const main = element('npc-talk-main', modal.box);
  const nameRow = element('npc-talk-name', main);
  nameRow.append(title);
  const group = element('npc-talk-affinity', nameRow);
  group.setAttribute('role', 'img');
  const affinity: AffinityRow = {
    nameRow,
    title,
    group,
    hearts: element('npc-talk-hearts', group, 'canvas') as HTMLCanvasElement,
    score: element('npc-talk-score', group, 'span'),
  };
  /** 떠 있는 '친밀도 +1' 글(창이 넘치는 것을 자르므로 창 밖 막에 둔다) */
  let float: HTMLElement | null = null;
  /** 얼굴 칸 위에서 머리 아래 끝까지(layoutFace) */
  let chin = 0;
  let points = options.points;
  const body = element('npc-talk-body', main);
  body.tabIndex = -1;
  /** 대사 칸에 보이는 대사(선물을 받아들이면 고마움 대사 한 줄로 바뀜) */
  let shown = options.lines;
  // AI 대화 칸(대사 아래, [대화하기]를 누르기 전에는 비어 있음)
  const ai = options.ai;
  const aiBox = ai ? document.createElement('div') : null;
  if (aiBox) aiBox.className = 'npc-talk-ai';
  /** 말 하나를 붙인다. name: 위에 적을 말한 사람 이름(style.css가 [대화하기]를 누른 뒤에만 보임) */
  const addLine = (parent: HTMLElement, text: string, name?: string, mine = false) => {
    const line = element(mine ? 'npc-talk-line npc-talk-chosen' : 'npc-talk-line', parent);
    if (name !== undefined) element('npc-talk-who', line).textContent = name;
    line.append(text);
    return line;
  };
  const showLines = () => {
    body.replaceChildren();
    shown.forEach((text, i) => addLine(body, text, i ? undefined : options.title));
    if (aiBox) body.append(aiBox);
  };
  showLines();

  // [선물하기](2026-12-18 사용자 "선물하기 버튼 누르면 내 아이템 리스트 팝업창으로 나오게"): 내 물건 창(openGiftList)이 대화창 위에 뜬다.
  // 물건을 누르면 서버에 보내고, 받아들이면 그 창을 닫고 고마움 대사 한 줄과 새 하트, 거절이면 그 창 위쪽에 한 줄 글.
  const gift = options.gift;
  let giftList: Modal | null = null;
  /** [대화하기]를 눌러 AI 대화를 시작했음 */
  let talking = false;
  /** 저절로 이어지는 흐름의 번호. 새 부탁을 하거나 글을 보내면 늘려 앞 흐름(늦게 온 답, 읽을 틈)을 버린다 */
  let flow = 0;
  /** 이 창에서 주고받은 말이 있음 */
  let aiGot = false;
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
  // 직접 말하기: 대사 칸 아래 한 줄(대사 칸이 스크롤되어도 늘 보임). [대화하기]를 누르면 창에 넣는다
  const sayRow = ai && ai.sayChars > 0 ? document.createElement('form') : null;
  if (sayRow) sayRow.className = 'npc-talk-say';
  const sayInput = sayRow ? (element('npc-talk-say-input', sayRow, 'input') as HTMLInputElement) : null;
  const saySend = sayRow ? (element('npc-talk-say-send', sayRow, 'button') as HTMLButtonElement) : null;
  /** 보내는 단추: 쓴 말이 있고 앞 말의 답을 기다리는 중이 아닐 때만. 쓰는 칸은 늘 쓸 수 있다(막으면 휴대폰 자판이 내려감). 더 이야기하지 못하면 줄을 지운다. */
  const sayEnd = () => {
    sayRow?.remove();
  };
  const saySync = () => {
    if (!sayInput || !saySend) return;
    if (aiDone) sayEnd();
    saySend.disabled = picking || !sayInput.value.trim();
  };
  /** AI 대화 칸을 편다: [대화하기]를 거두고 높은 대사 칸과 쓰는 줄을 둔다(이미 폈으면 그대로) */
  const enterAi = () => {
    if (start?.isConnected) {
      start.remove();
      if (row && !row.childElementCount) row.remove();
    }
    modal.box.classList.add('npc-talk-ai-on');
    if (!sayRow || sayRow.isConnected) return;
    main.insertBefore(sayRow, row?.isConnected ? row : null);
    // 휴대폰은 쓰는 줄이 이 단추가 있던 자리에 온다. 두 번 누른 둘째 누름에 자판이 올라오지 않게 잠깐 받지 않는다.
    sayRow.inert = true;
    window.setTimeout(() => (sayRow.inert = false), START_GUARD_MS);
  };
  /** NPC가 더 이야기하지 않겠다고 함: 쓰는 줄을 거두고 [대화하기]를 되돌린다 */
  const restAi = () => {
    aiDone = true;
    modal.box.classList.add('npc-talk-ai-on');
    if (!start || !row || start.isConnected) return;
    if (!row.isConnected) main.append(row);
    row.prepend(start);
  };
  const writing = () => !!sayInput?.isConnected && !!sayInput.value.trim();
  const npcLine = (text: string) => addLine(aiBox!, text, options.title);
  const myLine = (text: string) => addLine(aiBox!, text, options.me, true);
  /** 거절 대사가 든 글(한 창에 하나). 다시 누르면 이 글만 바뀐다 */
  let rest: HTMLElement | null = null;
  /** 인사말을 거둔다(그 자리에 AI 칸의 글이 온다) */
  const dropGreeting = () => {
    for (const el of [...body.children]) if (el !== aiBox) el.remove();
  };
  /** 거절 대사를 보인다: NPC의 마지막 말에 이어 붙이고(한 번에 한 마디), 나눈 말이 없으면 인사말 자리에 둔다 */
  const showRest = (text: string) => {
    const last = aiBox!.lastElementChild;
    if (!last) {
      dropGreeting();
      shown = [];
    }
    if (!rest || !last?.contains(rest)) {
      const line = last?.matches('.npc-talk-line:not(.npc-talk-chosen)') ? last : npcLine('');
      if (line === last) line.append(' ');
      rest = element('npc-talk-rest', line as HTMLElement, 'span');
    }
    rest.textContent = text;
    restAi();
  };
  const aiMore = () => {
    if (aiDone) return;
    const more = element('npc-talk-more', element('npc-talk-more-row', aiBox!), 'button') as HTMLButtonElement;
    more.type = 'button';
    more.textContent = '계속';
    more.addEventListener('click', () => void nextTurn());
  };
  // 대사 칸 스크롤: 맨 아래를 보고 있으면 새 글을 따라 내려가고, 사람이 위로 올려 지난 말을 읽는 중이면 그대로 둔다.
  let stick = true;
  /** 이때까지의 스크롤은 우리가 내린 것 */
  let autoUntil = 0;
  const atBottom = () => body.scrollHeight - body.scrollTop - body.clientHeight <= STICK_PX;
  body.addEventListener(
    'scroll',
    () => {
      if (performance.now() > autoUntil) stick = atBottom();
    },
    { passive: true },
  );
  for (const type of ['wheel', 'touchmove', 'pointerdown'] as const) body.addEventListener(type, () => (autoUntil = 0), { passive: true });
  const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const scrollTo = (top: number) => {
    autoUntil = performance.now() + (smooth ? 600 : 100);
    body.scrollTo({ top, behavior: smooth ? 'smooth' : 'auto' });
  };
  /** AI 칸이 바뀐 뒤: 오래된 줄을 지우고 창 자리를 다시 재고 맨 아래로 내린다(위를 읽는 중이면 보던 자리를 지킴) */
  const aiShown = () => {
    const lines = body.querySelectorAll('.npc-talk-line');
    if (lines.length > LOG_MAX) {
      const below = body.scrollHeight - body.scrollTop;
      for (let i = 0; i < lines.length - LOG_MAX; i++) lines[i].remove();
      body.scrollTop = body.scrollHeight - below;
    }
    place();
    if (stick) scrollTo(body.scrollHeight);
  };
  /** 점 세 개. next: 대답 뒤에 이어지는 점(대답을 읽기 시작할 만큼 늦게 나타남, style.css) */
  const aiDots = (next = false) => {
    const dots = element(next ? 'npc-talk-dots npc-talk-dots-next' : 'npc-talk-dots', aiBox!);
    dots.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < 3; i++) element('npc-talk-dot', dots);
    return dots;
  };
  const aiClear = () => {
    for (const el of aiBox!.querySelectorAll('.npc-talk-dots, .npc-talk-more-row')) el.remove();
  };
  /** 그 턴의 선택지 묶음(아직 붙이지 않음) */
  const choiceList = (turn: Extract<NpcTalkAiTurn, { kind: 'turn' }>) => {
    const list = document.createElement('div');
    list.className = 'npc-talk-choices';
    for (const choice of turn.choices) {
      const button = element('npc-talk-choice', list, 'button') as HTMLButtonElement;
      button.type = 'button';
      button.textContent = choice.text;
      button.addEventListener('click', () => void pickAi(turn.id, choice.id, choice.text, list));
    }
    return list;
  };
  /**
   * 다음 턴을 부탁해, 바로 앞 NPC 말(after)을 읽을 틈이 지나면 붙인다(now면 오는 대로). 실패하면 조용히 한 번 더 부탁하고, 또 실패하면 [계속]을 둔다.
   */
  const nextTurn = async (after?: string, now = false) => {
    if (!ai || !aiBox || aiDone || picking) return;
    const my = ++flow;
    const live = () => modal.isOpen && my === flow;
    const showAt = after === undefined || now ? 0 : performance.now() + readMs(after);
    ready = null;
    aiClear();
    aiDots(after !== undefined);
    aiShown();
    const ask = () => ai.ask(aiGot ? [] : shown, !aiGot, live);
    let result = await ask();
    if (live() && result.kind === 'fail') {
      await sleep(RETRY_MS);
      if (live()) result = await ask();
    }
    if (!live()) return;
    if (result.kind === 'turn') {
      aiGot = true;
      ready = result;
    }
    const left = showAt - performance.now();
    if (left > 0) await sleep(left);
    if (!live()) return;
    ready = null;
    aiClear();
    if (result.kind !== 'tired') enterAi();
    if (result.kind === 'turn') {
      if (result.before) {
        // 다시 연 창: 인사 자리에 닫기 전에 나눈 말을 둔다(선택지가 다른 인사말에 붙어 보이지 않게). 선택지가 대답하는 인사말이 그대로 보이면 둔다
        const { before } = result;
        if (before.mine !== undefined || before.line !== shown.join(' ')) {
          dropGreeting();
          if (before.line !== undefined) npcLine(before.line);
          if (before.mine !== undefined) {
            myLine(before.mine);
            npcLine(before.reply);
          }
        }
      }
      // 앞 대답이나 인사말이 NPC의 말이라 빈 글이다. SQL 20261220950000 전에 만들어 둔 턴만 글이 있다
      if (result.line) npcLine(result.line);
      const list = choiceList(result);
      list.inert = true;
      window.setTimeout(() => (list.inert = false), CHOICE_GUARD_MS);
      aiBox.append(list);
    } else if (result.kind === 'tired') showRest(result.line);
    else if (result.kind === 'off') aiDone = true;
    else aiMore();
    saySync();
    aiShown();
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
  /** 고르면 나머지 선택지는 바로 사라지고 고른 말이 남는다. 서버 답이 오면 대답과 하트를 보이고 다음 턴을 부탁한다. */
  const pickAi = async (turn: string, id: number, text: string, list: HTMLElement) => {
    if (!ai || !aiBox || picking) return;
    picking = true;
    stick = true;
    saySync();
    const chosen = myLine(text);
    list.replaceWith(chosen);
    aiShown();
    const result = await ai.pick(turn, id);
    if (!modal.isOpen) return;
    picking = false;
    saySync();
    if (result === 'failed') {
      // 끊김 등: 선택지를 그대로 되돌린다(서버는 한 번만 적용)
      chosen.replaceWith(list);
      aiShown();
      return;
    }
    if (result === 'gone') {
      chosen.remove();
      void nextTurn();
      return;
    }
    npcLine(result.reply);
    setPoints(result.points, result.gain);
    // 더 이야기할 수 없으면(상한) 바로 부탁해 그만하자는 말을 이 대답에 이어 붙인다(Claude를 부르지 않음)
    if (!result.more) void nextTurn(result.reply, true);
    else if (writing()) {
      aiShown();
      void whenQuiet(result.reply);
    } else void nextTurn(result.reply);
  };
  /** 직접 쓴 말을 보낸다. 떠 있던 선택지·[계속]·점은 거두고 쓴 말과 점을 둔다. 실패하면 거둔 것과 쓴 말을 되돌린다. */
  const sayAi = async () => {
    if (!ai || !aiBox || !sayInput || aiDone || picking) return;
    const text = sayInput.value.replace(/\s+/g, ' ').trim().slice(0, ai.sayChars);
    if (!text) return;
    picking = true;
    stick = true;
    // 만들던 다음 턴과 읽을 틈은 버린다(글이 먼저)
    flow++;
    const waiting = !!aiBox.querySelector('.npc-talk-dots');
    sayInput.value = '';
    saySync();
    let back = aiBox.querySelector<HTMLElement>('.npc-talk-choices, .npc-talk-more-row');
    aiClear();
    if (ready) {
      // 예전에 만들어 둔 턴의 NPC 말은 먼저 보인다(서버는 그 말을 한 것으로 친다)
      if (ready.line) npcLine(ready.line);
      back = choiceList(ready);
      ready = null;
    }
    back?.remove();
    const mine = myLine(text);
    const dots = aiDots();
    aiShown();
    const result = await ai.say(text, () => modal.isOpen);
    if (!modal.isOpen) return;
    picking = false;
    dots.remove();
    if (result.kind === 'fail' || result.kind === 'off') {
      mine.remove();
      if (back) aiBox.append(back);
      if (!sayInput.value) sayInput.value = text;
      // 직접 말하기만 꺼졌을 수 있으므로 선택지와 [계속]은 그대로 두고 쓰는 줄만 지운다
      if (result.kind === 'off') sayEnd();
      saySync();
      aiShown();
      // 거둔 선택지가 없으면 다음 턴을 이어 부탁한다(만들던 턴을 버렸거나, 쓰는지 보던 중)
      if (!back) void (waiting ? nextTurn() : whenQuiet(''));
      return;
    }
    aiGot = true;
    if (result.kind === 'said') npcLine(result.line);
    else showRest(result.line);
    if (result.kind === 'said' && result.points !== undefined) setPoints(result.points, result.gain);
    saySync();
    aiShown();
    if (result.kind !== 'said') return;
    // 더 이야기할 수 없으면(상한) 바로 부탁해 그만하자는 말을 이 대답에 이어 붙인다(Claude를 부르지 않음)
    if (result.more) void whenQuiet(result.line);
    else void nextTurn(result.line, true);
  };
  /** 대화하는 동안 선물을 주면 건넨 물건(내 말처럼)과 고마움 대사를 나눈 말 끝에 붙인다. 떠 있는 선택지와 점은 그 아래에 그대로 둔다. */
  const aiThanks = (given: string, text: string) => {
    const open = aiBox!.querySelector<HTMLElement>('.npc-talk-choices, .npc-talk-more-row, .npc-talk-dots');
    const mine = myLine(given);
    const line = npcLine(text);
    if (open) open.before(mine, line);
    typedAt = Math.max(typedAt, performance.now());
    stick = true;
    aiShown();
    // 건넨 물건부터 다 보이지 않으면 그 줄이 맨 위에 오게
    if (body.scrollHeight - (mine.offsetTop - body.offsetTop) > body.clientHeight) scrollTo(mine.offsetTop - body.offsetTop);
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
    // AI 대화를 시작한다: 창을 펴고 첫 턴을 부탁한다. 오늘 거절한 NPC면 답이 올 때까지 창과 단추를 그대로 둔다(부탁하는 동안 단추는 눌리지 않음)
    start = modal.button('대화하기', async () => {
      talking = true;
      stick = true;
      aiDone = false;
      if (ai.rested()) await nextTurn();
      else {
        enterAi();
        void nextTurn();
      }
      return false;
    });
    start.classList.add('npc-talk-start');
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
          body.scrollTop = 0;
          place();
        });
      }
      return false;
    }).classList.add('npc-talk-gift-open');
  }
  if (options.toWork) {
    const toWork = options.toWork;
    modal.button('업무 창으로', () => {
      // 대화창을 먼저 닫고(닫힐 때 GameScene이 대화 상태를 비운다) 업무 창을 연다.
      window.setTimeout(toWork, 0);
    }).classList.add('npc-talk-work');
  }
  addCloseX(modal);
  const row = modal.box.querySelector<HTMLElement>('.modal-buttons');
  if (row) main.append(row);

  // 자리: 아래 상태 막대 위(PC 16, 휴대폰 12). 창 가로 폭에 걸치는 아래쪽 HUD 칸(접은 채팅, 펫 칸)이 있으면 그 위로 올린다.
  // 그러면 위쪽 HUD 칸(접속 정보·맵 이름)과 8 안으로 닿을 때는 상태 막대 바로 위로 내리고(아래쪽 칸을 덮음), 그것도 안 되면 화면 가운데(제가 정한 순서).
  // 휴대폰 자판이 올라오면(쓰는 칸에 초점이 있고 보이는 높이가 줄어듦) 보이는 칸 맨 아래에 붙이고, 넘치는 만큼 대사 칸을 줄인다.
  const place = () => {
    placeWindow();
    placeFloat();
  };
  const placeWindow = () => {
    body.style.maxHeight = '';
    // AI 대화는 화면 높이를 다 쓸 수 있을 때의 창 높이를 잰다(앞서 잡은 자리가 창을 누르지 않게)
    backdrop.style.paddingBottom = talking ? `${TOP_GAP}px` : '';
    chin = layoutFace(modal.box, faceBox, canvas, body, row, options.face);
    if (portrait) chin = portrait.offsetHeight * PORTRAIT_CHIN;
    layoutAffinity(affinity, points);
    const bar = root.querySelector<HTMLElement>('.bottom');
    const rootBox = root.getBoundingClientRect();
    const barTop = bar && bar.offsetParent ? bar.getBoundingClientRect().top : rootBox.bottom;
    const width = modal.box.offsetWidth;
    const height = modal.box.offsetHeight;
    const left = rootBox.left + (rootBox.width - width) / 2;
    const mid = rootBox.top + rootBox.height / 2;
    let low = barTop;
    let ceiling = rootBox.top;
    for (const el of root.children) {
      if (el === backdrop || !(el instanceof HTMLElement) || !el.offsetParent || FLOATING.some((c) => el.classList.contains(c))) continue;
      const r = el.getBoundingClientRect();
      // 화면을 덮는 층과 창 가로 폭에 걸치지 않는 칸은 뺀다
      if (!r.width || !r.height || (r.width >= rootBox.width * 0.9 && r.height >= rootBox.height * 0.9)) continue;
      if (r.right <= left || r.left >= left + width) continue;
      if (r.top >= mid) low = Math.min(low, r.top);
      else ceiling = Math.max(ceiling, r.bottom);
    }
    const gap = HUD_GAP[isPhone() ? 1 : 0];
    const view = window.visualViewport;
    if (view && sayInput && document.activeElement === sayInput && window.innerHeight - view.height * view.scale > KEYBOARD_MIN) {
      const over = height - (view.height - 2 * TOP_GAP);
      if (over > 0) body.style.maxHeight = `${Math.max(BODY_MIN, body.offsetHeight - over)}px`;
      backdrop.classList.remove('npc-talk-center');
      backdrop.style.paddingBottom = `${Math.max(0, rootBox.bottom - (view.offsetTop + view.height)) + TOP_GAP}px`;
      return;
    }
    const floor = [low, barTop].find((f) => f - gap - height >= ceiling + TOP_GAP);
    // 낮은 화면의 AI 대화: 아래 막대 위에 다 들지 않으면 막대까지 덮는다(선택지 셋이 보이게)
    const cover = talking && height > barTop - rootBox.top - 2 * TOP_GAP;
    backdrop.classList.toggle('npc-talk-center', floor === undefined && !cover);
    backdrop.style.paddingBottom = cover ? `${TOP_GAP}px` : floor === undefined ? '' : `${Math.max(0, rootBox.bottom - floor) + gap}px`;
  };
  showPortrait(options.portrait?.image ?? null);
  place();
  if (options.portrait && !portrait) {
    void options.portrait.load.then((image) => {
      if (!image || !faceBox.isConnected) return;
      showPortrait(image);
      place();
    });
  }
  const onResize = () => place();
  window.addEventListener('resize', onResize);
  // 자판이 오르내리는 동안 자리를 다시 잰다(한 화면에 한 번만). 초점이 쓰는 칸에 있을 때만 듣는다.
  const view = window.visualViewport;
  let viewFrame = 0;
  const onView = () => {
    viewFrame ||= requestAnimationFrame(() => {
      viewFrame = 0;
      place();
      if (stick) {
        autoUntil = performance.now() + 100;
        body.scrollTop = body.scrollHeight;
      }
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
  });
  sayInput?.addEventListener('blur', () => {
    stopView();
    if (modal.isOpen) place();
  });
  modal.whenClosed(() => {
    window.removeEventListener('resize', onResize);
    stopView();
    giftList?.close();
    if (before?.isConnected) before.focus({ preventScroll: true });
    options.closed();
  });
  /** 뜬 글은 얼굴 칸 오른쪽 테에 걸쳐 캐릭터의 어깨 옆에서 떠오른다(글줄과의 틈까지만 나간다). 칸이 낮으면 칸 아래 끝에서. */
  function placeFloat() {
    if (!float) return;
    const box = modal.box;
    const bottom = Math.min(chin + float.offsetHeight, faceBox.offsetHeight - FLOAT_EDGE);
    float.style.left = `${box.offsetLeft + box.clientLeft + faceBox.offsetLeft + faceBox.offsetWidth + FLOAT_OUT - float.offsetWidth}px`;
    float.style.top = `${box.offsetTop + box.clientTop + faceBox.offsetTop + bottom - float.offsetHeight}px`;
  }
  /** 실제로 적용된 점수를 띄운다(0이면 옅게 짧게). 앞의 글이 남아 있으면 바꾼다. */
  function showGain(gain: number) {
    float?.remove();
    const text = element(`npc-talk-gain ${gain > 0 ? 'up' : gain < 0 ? 'down' : 'same'}`, backdrop);
    text.textContent = `친밀도 ${gain < 0 ? '-' : '+'}${Math.abs(gain)}`;
    float = text;
    placeFloat();
    window.setTimeout(() => {
      text.remove();
      if (float === text) float = null;
    }, FLOAT_MS);
  }
  function setPoints(value: number | null, gain?: number) {
    const old = points;
    points = value;
    if (value !== old) {
      // 하트와 점수가 생기거나 사라지면, 또는 점수 폭이 바뀌어 줄이 달라지면 창 높이가 바뀔 수 있어 자리부터 다시 잰다
      const wrapped = nameRow.classList.contains('npc-talk-name-wrap');
      const kd = layoutAffinity(affinity, value);
      if ((old === null) !== (value === null) || wrapped !== nameRow.classList.contains('npc-talk-name-wrap')) place();
      if (old !== null && value !== null && gain !== undefined) bumpHearts(affinity, kd, fullHearts(old), fullHearts(value));
    }
    if (value !== null && gain !== undefined) showGain(gain);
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
  const button = element('npc-talk-open', parent, 'button') as HTMLButtonElement;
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
