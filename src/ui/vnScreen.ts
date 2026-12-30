import { element } from './dom';
import './vnTalk.css';

/**
 * 미연시 화면(2026-12-24): 장소 배경, 크게 선 인물과 표정, 아래 대사 창과 이름표, 가운데 선택지 칸, 기록. 누가 무슨 말을 할지는 모른다.
 * 말을 정하는 쪽이 이 화면에 말과 표정과 선택지를 넣는다. 지금은 NPC 대화창(npcTalk.ts: AI 대화, 친밀도, 선물)이 쓰고,
 * 정해 둔 대본(배경, 표정, 대사, 고르는 말의 차례)을 이어서 보이는 것도 같은 함수(setBackdrop, setMood, put, read, choices)로 만들 수 있게 나눠 두었다.
 * 모양은 vnTalk.css. 렉: 움직임은 transform과 opacity만 쓰고, 글자는 TYPE_MS마다 두어 자씩 글 두 조각만 바꾼다(매 프레임 도는 코드 없음).
 * 일을 마친 뒤의 말과 퀘스트는 빠른 흐름(setBrisk, next의 flow, setSkip)으로 보인다(2026-12-30 사용자 "대화가 빨리 진행될 수 있게 한다 … 정해진 대로 대사가 흘러가도 된다").
 */

/** 표정 조각: 웃음, 설렘(연애 상대가 아닌 인물은 흐뭇함), 시무룩 */
export type VnMood = 'smile' | 'fond' | 'sad';

/** 도트 캐릭터 그림에서 자를 칸(머리 맨 위부터 발까지). 일러스트가 없을 때 세운다 */
export interface VnDot {
  source: CanvasImageSource;
  sx: number;
  sy: number;
  sw: number;
  sh: number;
}

/** 일러스트 한 장. image가 null이면 아직 읽는 중이고 그동안 도트 그림을 보인다. 읽지 못하면 load가 null을 준다 */
export interface VnPortrait {
  readonly image: HTMLImageElement | null;
  readonly load: Promise<HTMLImageElement | null>;
  /** 표정 조각 시트를 읽는다(일러스트를 세운 뒤에 부름). 조각이 없는 인물은 이 함수가 없고, 읽지 못하면 null */
  readonly moods?: () => Promise<HTMLImageElement | null>;
}

/** 기록에 남는 말 하나 */
export interface VnEntry {
  who: string;
  text: string;
  mine: boolean;
}

/** 대사 창에 보이는 말 하나. base: 뒤에 이어 붙인 글(extend)을 뺀 글, prev: 이 말이 덮은 말(unsay가 되돌림) */
export interface VnPage {
  readonly entry: VnEntry;
  base: string;
  readonly prev: VnPage | null;
}

/** after 앞의 말 다음에(앞이 남의 말이면 눌러야 넘어감), replace 앞의 말을 밀어내고 바로(글자는 차례로), instant 바로 다 보임 */
export type VnHow = 'after' | 'replace' | 'instant';

export interface VnScreenOptions {
  /** 원정 이야기는 바깥 단추 줄과 쉼터의 인물·말 칸을 쓴다. */
  camp?: { logButton: HTMLButtonElement; skipButton?: HTMLButtonElement };
  dot?: VnDot | null;
  portrait?: VnPortrait;
  /** 장소 배경 그림의 주소(없으면 게임 화면을 어둡게 깖) */
  backdrop?: string;
  /** 배경 위에 덮을 시간대 색(CSS 색) */
  tint?: string;
  /**
   * 말을 건 자리의 게임 화면 한 장(흐리게 줄인 것). 있으면 장소 배경 그림 대신 이것을 깔고, [배경] 단추로 그림을 켜고 끈다
   * (2026-12-24 사용자 "배경 on/off 버튼을 기록버튼 왼쪽에 만들어줘. 기본값은 배경 off").
   */
  still?: () => Promise<HTMLCanvasElement | null>;
  /** 배경이 화면을 다 덮었을 때 true, 닫힐 때 false: 뒤의 게임 화면을 그리지 않아도 되는 동안 */
  cover?: (on: boolean) => void;
  /** 닫기 X를 누르면 */
  close: () => void;
  /** 화면이 아직 열려 있나(늦게 온 그림을 버림) */
  alive: () => boolean;
}

export interface VnScreen {
  /** 대사 창(이름표 줄 head, 대사 아래에 쓰는 줄과 단추를 넣는 곳) */
  readonly panel: HTMLElement;
  readonly head: HTMLElement;
  /** 이름표(말한 사람 이름이 들어감) */
  readonly name: HTMLElement;
  /** 가운데 선택지 칸(단추를 세로로 쌓음) */
  readonly choices: HTMLElement;
  /** 지난 말(오래된 것부터) */
  readonly log: VnEntry[];
  /** 지금 대사 창에 보이는 말 */
  readonly page: VnPage | null;
  /** 말 하나를 기록에 남기고 대사 창에 보인다. 내 말(mine)은 늘 바로 보이고 MINE_MS 뒤 다음 말로 저절로 넘어간다 */
  put(who: string, text: string, mine: boolean, how?: VnHow): VnPage;
  /** 보내지 못한 말을 거두고 그 앞의 말을 되돌린다 */
  unsay(page: VnPage): void;
  /** 지금 보이는 말 뒤에 글을 이어 붙인다(앞에 붙인 것이 있으면 바꿈). 앞부분은 다 보인 채로 두고 붙인 글만 차례로 나온다 */
  extend(page: VnPage, text: string): void;
  /** 대사 창을 비운다(기록은 그대로) */
  clear(): void;
  /** 지금 말이 다 나오고 밀린 말이 없을 때 풀린다 */
  read(): Promise<void>;
  /** 밀린 말을 건너뛰고 마지막 말을 다 보인다 */
  skipToLast(): void;
  /**
   * 지금 말이 다 나온 뒤 한 번 더 눌러 넘길 때 풀린다(정해 둔 대본을 한 줄씩 넘길 때, ui/heartScene.ts). 기다리는 동안 다음 말 표시가 뜬다.
   * flow를 주면 그만큼(ms) 지나 저절로 넘어간다. 기록을 펼쳤거나 다른 창을 보는 동안은 세지 않는다
   */
  next(flow?: number): Promise<void>;
  /** 빠른 흐름: 글이 더 빨리 나오고 내 말이 짧게 머문다 */
  setBrisk(on: boolean): void;
  /** 오른쪽 위에 [건너뛰기]를 두거나(누르면 부름) 거둔다. 원정 이야기에서는 camp.skipButton을 쓴다 */
  setSkip(skip: (() => void) | null): void;
  setMood(mood: VnMood | null): void;
  /** 선 인물을 바꾼다(대본에서 다른 사람이 말할 때). 일러스트가 없는 사람이면 인물을 감춘다 */
  setPortrait(portrait: VnPortrait | undefined): void;
  /** 장소 배경을 바꾼다(읽고 푼 뒤에 서서히 보임) */
  setBackdrop(url: string, tint?: string): void;
  /** 말을 건 자리의 배경으로 되돌린다: 켜 두었으면 장소 그림, 꺼 두었으면 흐린 게임 화면 */
  home(): void;
  /** 답을 기다리는 동안 대사 창 구석에 점 세 개 */
  setWaiting(on: boolean): void;
  readonly waiting: boolean;
  /** 인물의 어깨 옆에 짧은 글을 띄운다 */
  float(text: string, kind: 'up' | 'down' | 'same'): void;
  /** 자리를 다시 잰다. keyboard: 휴대폰 자판이 올라와 보이는 칸(화면 위에서의 자리와 높이), 없으면 화면 전체 */
  place(keyboard?: { top: number; height: number } | null): void;
  /** 대사 칸에 초점을 둔다(자판만으로 넘기고 고르고 닫게) */
  focus(): void;
  /** 닫힐 때: 타이머를 멈추고 게임 화면을 다시 그리게 한다 */
  destroy(): void;
}

/** 장소 배경 그림을 켰는지(이 기기에 남김, 처음에는 꺼짐) */
const BACKDROP_KEY = 'talk-backdrop';
let backdropPick: boolean | null = null;
function backdropOn() {
  if (backdropPick === null) {
    try {
      backdropPick = localStorage.getItem(BACKDROP_KEY) === '1';
    } catch {
      backdropPick = false;
    }
  }
  return backdropPick;
}
function setBackdropOn(on: boolean) {
  backdropPick = on;
  try {
    localStorage.setItem(BACKDROP_KEY, on ? '1' : '0');
  } catch {
    // 저장하지 못해도 이번에는 그대로 바뀐다
  }
}
/** 흐린 게임 화면 위에 덮는 색: 인물과 글이 또렷하게(제가 정한 것) */
const STILL_TINT = 'rgb(30 22 40 / 26%)';

/** 기록에 남기는 말 수(제가 정한 것) */
const LOG_MAX = 60;
/** 글이 나오는 간격(ms)과 한 번에 나오는 글자 수(제가 정한 것): 평소 1초에 약 70자, 빠른 흐름은 약 140자 */
const TYPE_MS = 28;
const TYPE_STEP = 2;
const BRISK_STEP = 4;
/** 내 말이 대사 창에 머무는 가장 짧은 시간(ms, 제가 정한 것). 빠른 흐름은 BRISK_MINE_MS */
const MINE_MS = 450;
export const BRISK_MINE_MS = 300;
/** 저절로 넘어가기까지 남은 시간을 보는 간격(ms) */
const FLOW_STEP_MS = 100;
/**
 * 인물 그림 자리(제가 정한 것). 그림은 머리끝 위 여유부터 허벅지까지이고 턱이 그림 높이의 CHAR_CHIN쯤에 있다(npcPortrait.ts: 720×1300, 예전 그림은 400×1040).
 * 가로로 긴 화면(PC 1280×800)은 화면 높이의 CHAR_H_PART에 맞춰 머리부터 허벅지까지 서고(아래는 대사 창 뒤), 세로로 긴 화면(휴대폰 375×812)은
 * 화면 폭을 조금 넘는 폭(CHAR_W_PART)에 맞춰 크게 서서 가슴과 허리까지 보인다. 낮은 화면(가로로 든 휴대폰)은 얼굴이 대사 창 위에 다 들게 줄인다.
 */
const CHAR_ASPECT = 1300 / 720;
const CHAR_H_PART = 0.97;
const CHAR_W_PART = 1.26;
/** 세로로 긴 화면에서 그림 높이의 상한(화면 높이에 대한 몫) */
const CHAR_TALL_PART = 1.08;
/** 이보다 좁으면(폭 ÷ 높이) 세로로 긴 화면 */
const TALL_SCREEN = 0.75;
/** 그림 높이에서 턱까지의 몫, 턱 아래 조금까지의 몫(이만큼은 대사 창 위에 보여야 한다) */
const CHAR_CHIN = 0.285;
const CHAR_FACE_PART = 0.3;
/** 선택지와 턱 사이(CSS px) */
const CHOICE_GAP = 14;
/** 도트 그림의 가장 큰 배율 */
const DOT_MAX = 10;
/** 표정 조각이 놓이는 자리(그림 폭과 높이에 대한 몫). 조각 시트는 이 칸 셋(웃음, 설렘이나 흐뭇함, 시무룩)을 가로로 이은 그림이다 */
export const MOOD_BOX = { left: 0.25, top: 0.03, width: 0.5, height: 0.3 };
export const MOODS: readonly VnMood[] = ['smile', 'fond', 'sad'];
/** 떠오르는 글이 보이는 시간(ms, vnTalk.css와 같음) */
const FLOAT_MS = 1400;
/** 배경이 서서히 다 보이기까지(ms, vnTalk.css와 같음) */
const BG_FADE_MS = 320;

/** 닫기 X */
export function addVnClose(parent: HTMLElement, close: () => void) {
  const button = element('vn-close', parent, 'button') as HTMLButtonElement;
  button.type = 'button';
  button.title = '닫기';
  button.setAttribute('aria-label', '닫기');
  button.addEventListener('click', close);
  return button;
}

/** box(화면 전체를 덮는 칸) 안에 미연시 화면을 만든다. root는 크기를 재는 HUD 칸 */
export function createVnScreen(root: HTMLElement, box: HTMLElement, options: VnScreenOptions): VnScreen {
  const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // 뒤: 장소 배경(읽은 뒤에 서서히 보임, 없으면 어둡게 깐 게임 화면), 인물, 떠오르는 글
  const { camp } = options;
  const stage = element(camp ? 'vn-stage cast' : 'vn-stage', box);
  const figure = element(camp ? 'vn-char pt' : 'vn-char', stage);
  const dot = element('vn-char-dot', figure, 'canvas') as HTMLCanvasElement;
  /** 표정 조각을 얹는 칸(조각 시트를 읽은 뒤에 생김) */
  let moodBox: HTMLElement | null = null;
  let mood: VnMood | null = null;
  const paintMood = () => {
    if (!moodBox) return;
    const at = mood ? MOODS.indexOf(mood) : -1;
    if (at >= 0) (moodBox.firstElementChild as HTMLElement).style.transform = `translateX(${(-100 * at) / MOODS.length}%)`;
    moodBox.classList.toggle('vn-mood-on', at >= 0);
  };
  /** 일러스트를 세우고 도트 그림을 거둔다. 표정 조각은 그 뒤에 미리 읽어 둔다 */
  let portrait: HTMLImageElement | null = null;
  /** 지금 세운 인물(setPortrait가 바꿈) */
  let cast = options.portrait;
  const showPortrait = (image: HTMLImageElement | null) => {
    if (!image || image === portrait) return;
    image.className = 'vn-char-art';
    image.alt = '';
    image.draggable = false;
    (portrait ?? dot).replaceWith(image);
    portrait = image;
    // 원정의 틀은 동료 그림(2:3)에 맞춰져 있다. 마을 사람 그림은 더 좁아서 그림의 비율을 넘겨 늘어나지 않게 한다(story.css --ar).
    if (camp && image.naturalHeight) figure.style.setProperty('--ar', String(image.naturalWidth / image.naturalHeight));
    moodBox?.remove();
    moodBox = null;
    const from = cast;
    void from?.moods?.().then((sheet) => {
      if (!sheet || !figure.isConnected || moodBox || from !== cast) return;
      const made = element('vn-mood', figure);
      for (const key of ['left', 'top', 'width', 'height'] as const) made.style[key] = `${MOOD_BOX[key] * 100}%`;
      sheet.className = 'vn-mood-art';
      sheet.alt = '';
      sheet.draggable = false;
      made.append(sheet);
      moodBox = made;
      paintMood();
    });
  };

  // 오른쪽 위: [배경], [기록]과 닫기
  const tools = camp ? null : element('vn-tools', box);
  if (tools && options.still && options.backdrop) {
    const toggle = element('vn-log-open vn-bg-toggle', tools, 'button') as HTMLButtonElement;
    toggle.type = 'button';
    const paint = () => {
      toggle.textContent = backdropOn() ? '배경 ON' : '배경 OFF';
      toggle.setAttribute('aria-pressed', String(backdropOn()));
    };
    toggle.addEventListener('click', () => {
      setBackdropOn(!backdropOn());
      paint();
      home();
    });
    paint();
  }
  const logOpen = camp?.logButton ?? (element('vn-log-open', tools!, 'button') as HTMLButtonElement);
  if (tools) {
    logOpen.type = 'button';
    logOpen.textContent = '기록';
    addVnClose(tools, options.close);
  }

  const choices = element('vn-choices', box);

  // 아래: 대사 창. 위에 걸친 이름표 줄, 대사, 구석의 표시(다음 말, 기다림)
  const panel = element(camp ? 'vn-panel box' : 'vn-panel', box);
  if (camp) element('mist', panel, 'i');
  const head = element(camp ? 'vn-head nm' : 'vn-head', panel);
  const name = element('vn-name', head);
  const text = element('vn-text', panel, camp ? 'p' : 'div');
  text.tabIndex = 0;
  const shownText = element('vn-text-shown', text, 'span');
  const hiddenText = element('vn-text-hidden', text, 'span');
  hiddenText.setAttribute('aria-hidden', 'true');
  const mark = element('vn-mark', panel);
  mark.setAttribute('aria-hidden', 'true');
  if (camp) {
    element('seed', mark, 'i');
    panel.append(choices);
  } else for (let i = 0; i < 3; i++) element('vn-dot', mark);

  // 대사: 한 번에 한 마디를 보이고 글자가 차례로 나온다. 누르면 한 번에 다 나오고, 다음 말이 있으면 표시(vn-more)가 뜨며 누르면 넘어간다.
  const log: VnEntry[] = [];
  const queue: VnPage[] = [];
  let page: VnPage | null = null;
  let typed = 0;
  let typeTimer = 0;
  let mineTimer = 0;
  let shownAt = 0;
  let brisk = false;
  /** 저절로 넘어가기를 세는 타이머(next의 flow) */
  let flowTimer = 0;
  const stopFlow = () => {
    window.clearInterval(flowTimer);
    flowTimer = 0;
  };
  const waiters: (() => void)[] = [];
  /** 다 나온 말에서 한 번 더 누르기를 기다리는 것(next) */
  const nexters: (() => void)[] = [];
  const paintText = () => {
    const full = page?.entry.text ?? '';
    shownText.textContent = full.slice(0, typed);
    hiddenText.textContent = full.slice(typed);
  };
  const idle = () => !typeTimer && !mineTimer && !queue.length;
  /** 다 나온 뒤: 다음 말 표시를 맞추고 기다리는 것들을 깨운다 */
  const settle = () => {
    panel.classList.toggle('vn-more', !typeTimer && (queue.length > 0 || nexters.length > 0) && !page?.entry.mine);
    if (idle()) for (const wake of waiters.splice(0)) wake();
  };
  const stopTyping = () => {
    window.clearInterval(typeTimer);
    typeTimer = 0;
    panel.classList.remove('vn-typing');
  };
  const typedOut = () => {
    if (queue.length && page?.entry.mine && !mineTimer) {
      mineTimer = window.setTimeout(
        () => {
          mineTimer = 0;
          nextPage();
        },
        Math.max(0, shownAt + (brisk ? BRISK_MINE_MS : MINE_MS) - performance.now()),
      );
    }
    settle();
  };
  const startTyping = () => {
    if (typeTimer || !page) return;
    if (typed >= page.entry.text.length) {
      typedOut();
      return;
    }
    panel.classList.add('vn-typing');
    panel.classList.remove('vn-more');
    typeTimer = window.setInterval(() => {
      const full = page?.entry.text.length ?? 0;
      typed = Math.min(full, typed + (brisk ? BRISK_STEP : TYPE_STEP));
      paintText();
      // 대사 칸보다 긴 말은 나오는 글자를 따라 내려간다
      const over = text.scrollHeight - text.clientHeight;
      if (over > 0) text.scrollTop = (over * typed) / Math.max(1, full);
      if (typed >= full) {
        stopTyping();
        typedOut();
      }
    }, TYPE_MS);
  };
  const showPage = (next: VnPage, instant = false) => {
    stopTyping();
    stopFlow();
    window.clearTimeout(mineTimer);
    mineTimer = 0;
    page = next;
    shownAt = performance.now();
    panel.classList.toggle('vn-mine', next.entry.mine);
    name.textContent = next.entry.who;
    text.scrollTop = 0;
    typed = instant || next.entry.mine || !smooth ? next.entry.text.length : 0;
    paintText();
    startTyping();
  };
  const nextPage = () => {
    const next = queue.shift();
    if (next) showPage(next);
    else settle();
  };
  /** 누르면: 나오는 중이면 한 번에 다 보이고, 다 나왔고 다음 말이 있으면 넘어간다 */
  const advance = () => {
    if (typeTimer) {
      stopTyping();
      typed = page?.entry.text.length ?? 0;
      paintText();
      text.scrollTop = text.scrollHeight;
      typedOut();
    } else if (queue.length && !mineTimer) nextPage();
    else if (nexters.length && !mineTimer) {
      stopFlow();
      for (const wake of nexters.splice(0)) wake();
      settle();
    }
  };
  const put = (who: string, value: string, mine: boolean, how: VnHow = 'after') => {
    const entry: VnEntry = { who, text: value, mine };
    log.push(entry);
    if (log.length > LOG_MAX) log.splice(0, log.length - LOG_MAX);
    const next: VnPage = { entry, base: value, prev: queue[queue.length - 1] ?? page };
    if (mine || how !== 'after' || !page) {
      queue.length = 0;
      showPage(next, how === 'instant');
    } else {
      queue.push(next);
      if (!typeTimer) typedOut();
    }
    return next;
  };
  const unsay = (mine: VnPage) => {
    const at = log.indexOf(mine.entry);
    if (at >= 0) log.splice(at, 1);
    const queued = queue.indexOf(mine);
    if (queued >= 0) queue.splice(queued, 1);
    if (page !== mine) return;
    queue.length = 0;
    if (mine.prev) showPage(mine.prev, true);
  };
  const extend = (target: VnPage, value: string) => {
    target.entry.text = target.base ? `${target.base} ${value}` : value;
    if (page !== target) return;
    stopTyping();
    typed = Math.min(target.entry.text.length, target.base.length);
    paintText();
    startTyping();
  };
  const skipToLast = () => {
    const last = queue.pop();
    queue.length = 0;
    if (last) showPage(last, true);
    else if (typeTimer) advance();
  };

  // 기록: 지난 말을 위부터 차례로. 열 때 만들고 닫을 때 지운다. Esc는 기록부터 닫는다.
  let logBox: HTMLElement | null = null;
  const closeLog = () => {
    if (!logBox) return;
    logBox.remove();
    logBox = null;
    // 둘의 그림(vnDuo.ts)이 떠 있으면 초점은 그림으로 돌아가야 자판으로 넘길 수 있다
    (box.querySelector<HTMLElement>('.joint') ?? (camp ? text : logOpen)).focus({ preventScroll: true });
  };
  const openLog = () => {
    if (logBox) return;
    const made = element('vn-log', box);
    logBox = made;
    const inner = element('vn-log-box', made);
    element('vn-log-title', inner).textContent = '기록';
    addVnClose(inner, closeLog);
    const list = element('vn-log-list', inner);
    list.tabIndex = 0;
    for (const entry of log) {
      const line = element(entry.mine ? 'vn-log-line vn-log-mine' : 'vn-log-line', list);
      element('vn-log-who', line).textContent = entry.who;
      element('vn-log-text', line).textContent = entry.text;
    }
    list.scrollTop = list.scrollHeight;
    list.focus({ preventScroll: true });
    made.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      closeLog();
    });
    // 창 밖(어두운 곳)을 누르면 닫힌다
    made.addEventListener('click', (e) => {
      if (e.target === made) closeLog();
    });
  };
  logOpen.addEventListener('click', openLog);

  // 누르기와 자판: 대사 창이나 인물을 누르면 대사가 넘어간다. Enter·Space는 대사 칸에서, 숫자 키는 그 번째 선택지를 고른다. 위 화살표는 기록.
  box.addEventListener('click', (e) => {
    if (e.target instanceof Element && e.target.closest('button, input, .vn-log, .vn-choices')) return;
    advance();
    // 초점이 화면 밖으로 빠지지 않게 대사 칸에 둔다(키가 게임으로 가지 않음)
    text.focus({ preventScroll: true });
  });
  box.addEventListener('keydown', (e) => {
    if (e.target instanceof HTMLInputElement || logBox || e.ctrlKey || e.altKey || e.metaKey) return;
    if ((e.key === 'Enter' || e.key === ' ') && e.target === text) {
      e.preventDefault();
      e.stopPropagation();
      advance();
    } else if (e.key === 'ArrowUp' || e.key === 'PageUp') {
      e.preventDefault();
      e.stopPropagation();
      openLog();
    } else if (/^[1-9]$/.test(e.key)) {
      const button = [...choices.querySelectorAll<HTMLButtonElement>('button')].filter((b) => !b.closest('[inert]'))[Number(e.key) - 1];
      if (!button) return;
      e.stopPropagation();
      button.click();
    }
  });
  // 마우스 휠을 위로 굴리면 기록이 열린다(긴 대사를 올려 읽는 중이 아닐 때)
  box.addEventListener(
    'wheel',
    (e) => {
      if (e.deltaY < 0 && !logBox && text.scrollTop <= 0 && !(e.target instanceof Element && e.target.closest('.vn-choices'))) openLog();
    },
    { passive: true },
  );

  // 장소 배경: 읽고 푼 뒤에 넣어 서서히 보인다. 다 덮인 뒤에는 뒤의 게임 화면을 그리지 않게 알린다(cover)
  let covered = false;
  let bg: HTMLElement | null = null;
  /** 마지막으로 부탁한 배경의 번호(늦게 읽힌 앞 배경을 버림) */
  let bgAsked = 0;
  let still: HTMLCanvasElement | null = null;
  const showBackdrop = (layer: HTMLElement, tint?: string) => {
    if (layer === bg) return;
    const old = bg;
    bg = layer;
    box.style.setProperty('--vn-tint', tint ?? 'transparent');
    box.classList.add('vn-has-bg');
    // 새 배경은 앞 배경 위에 서서히 덮이고, 다 덮인 뒤에 앞의 것을 지운다
    if (old) old.after(layer);
    else box.prepend(layer);
    window.setTimeout(
      () => {
        if (old !== bg) old?.remove();
        if (!options.alive() || covered) return;
        covered = true;
        options.cover?.(true);
      },
      smooth ? BG_FADE_MS : 0,
    );
  };
  const setBackdrop = (url: string, tint?: string) => {
    const asked = ++bgAsked;
    const image = new Image();
    image.className = 'vn-bg';
    image.alt = '';
    image.draggable = false;
    image.src = url;
    void image.decode().then(
      () => {
        if (options.alive() && asked === bgAsked) showBackdrop(image, tint);
      },
      () => undefined,
    );
  };
  const home = () => {
    if (options.backdrop && (backdropOn() || !options.still)) {
      setBackdrop(options.backdrop, options.tint);
      return;
    }
    if (!options.still) return;
    const asked = ++bgAsked;
    void (still ? Promise.resolve(still) : options.still()).then((made) => {
      if (!made || !options.alive() || asked !== bgAsked) return;
      still = made;
      made.className = 'vn-bg vn-still';
      showBackdrop(made, STILL_TINT);
    });
  };

  // 자리: 인물은 자판과 상관없이 같은 자리에 같은 크기로 서 있고, 대사 창과 선택지만 보이는 칸에 맞춰 올라간다.
  let dotScale = 0;
  const place = (keyboard?: { top: number; height: number } | null) => {
    const rootBox = root.getBoundingClientRect();
    box.classList.toggle('vn-keyboard', !!keyboard);
    box.style.top = keyboard ? `${Math.max(0, keyboard.top - rootBox.top)}px` : '';
    box.style.height = keyboard ? `${keyboard.height}px` : '';
    if (camp) return; // 쉼터는 가로·세로에 맞춰 CSS로 자리 잡는다.
    const W = rootBox.width;
    const H = rootBox.height;
    const under = parseFloat(getComputedStyle(panel).bottom) || 0;
    const panelH = panel.offsetHeight + under;
    const room = H - panelH;
    const aspect = portrait && portrait.naturalWidth ? portrait.naturalHeight / portrait.naturalWidth : CHAR_ASPECT;
    const fit = W < H * TALL_SCREEN ? Math.min(W * CHAR_W_PART * aspect, H * CHAR_TALL_PART) : H * CHAR_H_PART;
    const height = Math.max(120, Math.min(fit, (room - 8) / CHAR_FACE_PART));
    const top = Math.max(H - height, Math.min(H * (1 - CHAR_H_PART), 28));
    stage.style.height = `${H}px`;
    figure.style.width = `${height / aspect}px`;
    figure.style.height = `${height}px`;
    figure.style.top = `${top}px`;
    // 선택지는 턱 아래부터 대사 창 위까지의 가운데에 쌓인다. 자리가 모자라면(자판이 올라옴, 낮은 화면) 얼굴 위로 올라간다
    const chin = portrait ? top + height * CHAR_CHIN + CHOICE_GAP : 0;
    const need = (choices.firstElementChild as HTMLElement | null)?.offsetHeight ?? 0;
    const seen = keyboard ? keyboard.height : H;
    choices.style.bottom = `${panelH}px`;
    choices.style.top = `${Math.max(0, Math.min(chin, seen - panelH - need - 2 * CHOICE_GAP))}px`;
    // 일러스트가 없으면 도트 그림을 정수 배율로 키워 대사 창 위에 세운다(배율이 바뀔 때만 다시 그림)
    const face = options.dot;
    if (portrait || !face) return;
    const dpr = window.devicePixelRatio || 1;
    const k = Math.max(2, Math.min(DOT_MAX, Math.floor(((room - top) * 0.9) / face.sh)));
    const kd = Math.max(1, Math.floor(k * dpr + 1e-6));
    dot.style.width = `${(face.sw * kd) / dpr}px`;
    dot.style.height = `${(face.sh * kd) / dpr}px`;
    dot.style.top = `${Math.max(0, room - top - (face.sh * kd) / dpr)}px`;
    if (kd === dotScale) return;
    dotScale = kd;
    dot.width = face.sw * kd;
    dot.height = face.sh * kd;
    const g = dot.getContext('2d');
    if (!g) return;
    g.imageSmoothingEnabled = false;
    g.drawImage(face.source, face.sx, face.sy, face.sw, face.sh, 0, 0, dot.width, dot.height);
  };

  showPortrait(options.portrait?.image ?? null);
  if (options.portrait && !portrait) {
    void options.portrait.load.then((image) => {
      if (image && figure.isConnected && cast === options.portrait) showPortrait(image);
    });
  }
  home();

  let floating: HTMLElement | null = null;
  let skipButton: HTMLButtonElement | null = null;
  return {
    panel,
    head,
    name,
    choices,
    log,
    get page() {
      return page;
    },
    put,
    unsay,
    extend,
    clear: () => {
      stopTyping();
      stopFlow();
      window.clearTimeout(mineTimer);
      mineTimer = 0;
      queue.length = 0;
      page = null;
      typed = 0;
      paintText();
      settle();
    },
    read: () => new Promise<void>((done) => (idle() ? done() : waiters.push(done))),
    skipToLast,
    next: (flow) =>
      new Promise<void>((done) => {
        nexters.push(done);
        settle();
        if (flow === undefined) return;
        stopFlow();
        let left = flow;
        flowTimer = window.setInterval(() => {
          if (logBox || document.hidden) return;
          left -= FLOW_STEP_MS;
          if (left <= 0) advance();
        }, FLOW_STEP_MS);
      }),
    setBrisk: (on) => {
      brisk = on;
    },
    setSkip: (skip) => {
      if (!skip) {
        stopFlow();
        nexters.length = 0;
        settle();
        skipButton?.remove();
        skipButton = null;
        return;
      }
      skipButton ??= camp?.skipButton ?? null;
      if (!skipButton && tools) {
        skipButton = element('vn-log-open vn-skip', tools, 'button') as HTMLButtonElement;
        skipButton.type = 'button';
        skipButton.textContent = '건너뛰기';
        tools.prepend(skipButton);
      }
      skipButton?.addEventListener('click', () => {
        skip();
        text.focus({ preventScroll: true });
      });
    },
    setMood: (next) => {
      mood = next;
      paintMood();
    },
    setPortrait: (next) => {
      if (next === cast) return;
      cast = next;
      figure.style.visibility = next ? '' : 'hidden';
      if (!next) return;
      if (next.image) showPortrait(next.image);
      else {
        void next.load.then((image) => {
          if (image && cast === next && figure.isConnected) showPortrait(image);
        });
      }
    },
    setBackdrop,
    home,
    setWaiting: (on) => panel.classList.toggle('vn-waiting', on),
    get waiting() {
      return panel.classList.contains('vn-waiting');
    },
    float: (value, kind) => {
      floating?.remove();
      const made = element(`vn-gain ${kind}`, figure);
      made.textContent = value;
      floating = made;
      window.setTimeout(() => {
        made.remove();
        if (floating === made) floating = null;
      }, FLOAT_MS);
    },
    place,
    focus: () => text.focus({ preventScroll: true }),
    destroy: () => {
      stopTyping();
      stopFlow();
      window.clearTimeout(mineTimer);
      if (covered) options.cover?.(false);
    },
  };
}
