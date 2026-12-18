import { sprite } from '../art/sprites';
import { PET_FX } from '../game/pets';
import { AFFINITY_HEARTS, fullHearts } from '../net/npcAffinity';
import { element } from './dom';
import { Modal } from './modal';

/**
 * NPC 대화창(2026-12-11 NPC 생활 3단계, 구현 계획 3-2, 결정 F-23·F-31. 2026-12-12 사용자 "좌측 얼굴 → 우측 이름, 아래 대사"로
 * 기획 본 checkout docs/balance/ITS_NPC_DESIGN/CHATGPT_REPLY_NPC_DETAIL_1211.md B절 치수·색으로 다시 짰고, 같은 날 사용자
 * "대화창 행인 사진 더 크게 왼쪽 공간 전체 차지하게"로 두 칸이 됨).
 * 화면 아래 가운데(아래 상태 막대 위). 왼쪽 세로 한 칸 전체가 얼굴 칸, 오른쪽 칸에 위부터 이름(직업 NPC는 직함, 주민은 이름)과 그 오른쪽 친밀도 하트
 * (같은 날 사용자 "이름 옆에 '하트' 아이콘단계로 빈하트, 꽉찬하트", 숫자는 보이지 않음, 점수를 모르면 하트 없음),
 * 대사(2~6줄, 넘치면 대사 칸만 스크롤), 오른쪽 아래 단추 [선물하기](2026-12-18, 서버가 선물을 받을 때, 누르면 내 물건 창이 따로 뜸) [업무 창으로](직업 NPC만).
 * 닫기는 창 오른쪽 위 X(같은 날 사용자 "닫기 버튼이 아닌, 창 우측상단에 x 표시 아이콘으로").
 * 안내·조건·다음 단계 같은 글은 넣지 않는다. 내 물건 창도 물건 그림·이름·주는 개수·가진 수만 쓴다.
 */
export interface NpcTalkFace {
  /** 그림(캔버스·이미지)과 그 안에서 자를 칸 */
  source: CanvasImageSource;
  sx: number;
  sy: number;
  sw: number;
  sh: number;
}

/** 내 물건 창의 줄 하나: 그림, 물건 이름, 한 번에 주는 개수, 가진 수(주는 개수보다 적으면 누르지 못하는 모양만) */
export interface NpcTalkGiftChoice {
  id: string;
  icon: string;
  name: string;
  count: number;
  have: number;
}

/** 대화창 [선물하기](2026-12-18, game/npcGift.ts가 만듦) */
export interface NpcTalkGift {
  /** 지금 가방에 있는 것 가운데 줄 수 있는 물건(창을 열 때마다 다시 셈) */
  choices(): readonly NpcTalkGiftChoice[];
  /** 준다. 받아들이면 고마움 대사(없으면 null)와 점수, 거절이면 한 줄 글 */
  give(id: string): Promise<{ line: string | null; points: number } | { error: string }>;
}

export interface NpcTalkOptions {
  title: string;
  /** 이번 이야기 뒤 친밀도. 모르면 null(하트를 숨김) */
  points: number | null;
  /** 본문 줄들 */
  lines: readonly string[];
  /** 얼굴(캐릭터 그림에서 자른 것). 없으면 빈 얼굴 칸 */
  face?: NpcTalkFace | null;
  /** [선물하기] 단추(없으면 단추 없음) */
  gift?: NpcTalkGift;
  /** 직업 NPC: [업무 창으로]를 누르면 */
  toWork?: () => void;
  /** 닫힐 때(어느 단추든, Esc든) */
  closed: () => void;
}

export interface NpcTalkHandle {
  /** 서버 답이 오면 하트를 고친다 */
  setPoints(points: number | null): void;
  close(): void;
  readonly isOpen: boolean;
}

/** 휴대폰 치수를 쓰는 화면 폭(CSS px, style.css의 휴대폰 기준과 같음) */
const PHONE_MAX_W = 620;
/** 아래 상태 막대와 띄우는 거리(CSS px): PC, 휴대폰(기획 B-2·B-3) */
const HUD_GAP = [16, 12] as const;
/** 위쪽 HUD 칸과 띄우는 거리(제가 정한 것) */
const TOP_GAP = 8;
/** 잠깐 떠 있는 알림 층은 자리를 정할 때 보지 않는다 */
const FLOATING = ['announce', 'toasts', 'notices', 'map-tags'];

const isPhone = () => window.innerWidth <= PHONE_MAX_W;

/**
 * 얼굴 칸 치수(제가 정한 것). 칸은 얼굴(주민·행인 머리 판 18×20, 직업 NPC 머리 16×16, 얼굴이 없으면 18×20)을 정수 배율 k로 키운 크기에
 * 안쪽 여백(pad)과 테 1을 더한 폭이고, 높이는 창 안쪽 위에서 아래까지다. k는 kMax부터 낮추며 ① 얼굴이 창 가장 낮은 안쪽 높이
 * (minH: 이름 한 줄·대사 2줄일 때 오른쪽 칸 높이, style.css와 같은 값)에 들고 ② 오른쪽 칸이 대사 한 줄 TEXT_CHARS자와 단추 줄보다 넓은 가장 큰 값이다.
 * PC 560 창: 주민 k 8(144×160, 칸 156), 직업 NPC 10(160×160, 칸 172). 휴대폰 343 창: 주민 6(108×120, 칸 116), 직업 NPC 7(112×112, 칸 120).
 * (휴대폰 직업 NPC는 [닫기]가 있던 때 단추 둘 204px 때문에 5였다.)
 */
const FACE_SLOT = { w: 18, h: 20 };
/**
 * 하트(제가 정한 것): 펫 돌보기 하트 그림(pets/pet-fx의 heart 칸 7×6)을 그대로 꽉 찬 하트로, 안을 HEART_EMPTY 색으로 칠한 것을 빈 하트로 쓴다.
 * 배율은 이름 글자 크기 × HEART_EM ÷ 6을 반올림한 정수(PC 21px·휴대폰 18px 모두 3)이고, 화면 픽셀로도 정수배(배율 × DPR 반올림, DPR 1.5에서 5)다. 하트 사이는 그림 1px.
 * 이름과 한 줄에 들지 않으면 ① 화면 픽셀 한 칸씩 작게(CSS ×2까지, 그래도 화면 픽셀로는 정수배) ② 그래도 안 들면 원래 크기로 이름 아래 줄에 둔다.
 */
const HEART_EM = 0.85;
const HEART_GAP = 1;
const HEART_EMPTY = '#cdb27a';
const FACE_LAYOUT = {
  pc: { kMax: 12, pad: 5, gap: 16, minH: 174 },
  phone: { kMax: 12, pad: 3, gap: 12, minH: 161 },
} as const;
/** 오른쪽 칸 대사 한 줄 글자 수 하한(사용자 지시 '10자 안팎', 제가 정한 11자) + 스크롤 막대 몫 */
const TEXT_CHARS = 11;
const SCROLLBAR = 8;

/**
 * 얼굴 칸 폭과 얼굴 배율을 정해 그린다. 얼굴은 칸에 드는 가장 큰 정수 배율(CSS px)로 키우고, 실제 화면 픽셀로도 정수배가 되게
 * (배율 × DPR을 내림) 그림판을 만들어 가운데에 둔다. 그래서 비정수 DPR에서도 픽셀이 뭉개지지 않는다.
 */
function layoutFace(box: HTMLElement, faceBox: HTMLElement, canvas: HTMLCanvasElement, body: HTMLElement, row: HTMLElement | null, face: NpcTalkFace | null | undefined) {
  const L = FACE_LAYOUT[isPhone() ? 'phone' : 'pc'];
  const cs = getComputedStyle(box);
  const inner = box.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  let buttons = 0;
  if (row) {
    const list = [...row.children].filter((c): c is HTMLElement => c instanceof HTMLElement);
    buttons = list.reduce((sum, c) => sum + c.offsetWidth, 0) + Math.max(0, list.length - 1) * parseFloat(getComputedStyle(row).columnGap || '0');
  }
  const minRight = Math.max(parseFloat(getComputedStyle(body).fontSize) * TEXT_CHARS + SCROLLBAR, buttons);
  const edge = 2 * (L.pad + 1);
  const slot = face ? { w: face.sw, h: face.sh } : FACE_SLOT;
  let k = L.kMax;
  while (k > 1 && (slot.h * k + edge > L.minH || inner - (slot.w * k + edge) - L.gap < minRight)) k--;
  faceBox.style.width = `${slot.w * k + edge}px`;
  if (!face) {
    canvas.width = canvas.height = 0;
    return;
  }
  // 화면 픽셀로도 정수배(배율 × DPR 내림)
  const dpr = window.devicePixelRatio || 1;
  const kd = Math.max(1, Math.floor(k * dpr + 1e-6));
  const w = face.sw * kd;
  const h = face.sh * kd;
  canvas.width = w;
  canvas.height = h;
  canvas.style.width = `${w / dpr}px`;
  canvas.style.height = `${h / dpr}px`;
  const g = canvas.getContext('2d');
  if (!g) return;
  g.imageSmoothingEnabled = false;
  g.clearRect(0, 0, w, h);
  g.drawImage(face.source, face.sx, face.sy, face.sw, face.sh, 0, 0, w, h);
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

/** 이름 옆 하트를 그린다(점수를 모르면 숨김). 자리가 모자라면 한 단계 작게, 그래도 안 되면 이름 아래 줄로. */
function layoutHearts(nameRow: HTMLElement, title: HTMLElement, canvas: HTMLCanvasElement, points: number | null) {
  canvas.hidden = points === null;
  nameRow.classList.remove('npc-talk-name-wrap');
  if (points === null) return;
  const full = fullHearts(points);
  canvas.setAttribute('aria-label', `친밀도 하트 ${full}개`);
  const [, , hw, hh] = PET_FX.heart;
  const n = AFFINITY_HEARTS.count;
  const artW = n * hw + (n - 1) * HEART_GAP;
  const dpr = window.devicePixelRatio || 1;
  const style = getComputedStyle(title);
  const measure = document.createElement('canvas').getContext('2d')!;
  measure.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  const nameW = Math.ceil(measure.measureText(title.textContent ?? '').width);
  const rowStyle = getComputedStyle(nameRow);
  const gap = parseFloat(rowStyle.columnGap) || 0;
  // 오른쪽 위 X 자리는 이름 줄 오른쪽 여백(style.css)으로 비워 둔다
  const room = nameRow.clientWidth - parseFloat(rowStyle.paddingLeft) - parseFloat(rowStyle.paddingRight);
  // 배율은 화면 픽셀(kd) 단위로 정한다. 자리가 모자라면 화면 픽셀 한 칸씩 줄이고(CSS ×2까지), 그래도 안 되면 원래 크기로 이름 아래 줄.
  const fits = (kd: number) => nameW + gap + (artW * kd) / dpr <= room;
  const k0 = Math.max(1, Math.round((parseFloat(style.fontSize) * HEART_EM) / hh));
  const kd0 = Math.max(1, Math.round(k0 * dpr));
  const kdMin = Math.min(kd0, Math.max(1, Math.round(2 * dpr)));
  let kd = kd0;
  while (kd > kdMin && !fits(kd)) kd--;
  if (!fits(kd)) {
    kd = kd0;
    nameRow.classList.add('npc-talk-name-wrap');
  }
  canvas.width = artW * kd;
  canvas.height = hh * kd;
  canvas.style.width = `${canvas.width / dpr}px`;
  canvas.style.height = `${canvas.height / dpr}px`;
  const g = canvas.getContext('2d');
  if (!g) return;
  g.imageSmoothingEnabled = false;
  g.clearRect(0, 0, canvas.width, canvas.height);
  const art = hearts();
  for (let i = 0; i < n; i++) g.drawImage(i < full ? art.full : art.empty, i * (hw + HEART_GAP) * kd, 0, hw * kd, hh * kd);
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
function openGiftList(root: HTMLElement, gift: NpcTalkGift, given: (result: { line: string | null; points: number }) => void) {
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
      element('npc-gift-name', row, 'span').textContent = `${name} ${count.toLocaleString()}개`;
      element('npc-gift-have', row, 'span').textContent = `가진 것 ${have.toLocaleString()}개`;
      row.addEventListener('click', () => void give(id));
    }
  };
  let giving = false;
  const give = async (id: string) => {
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
    given(result);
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
  const main = element('npc-talk-main', modal.box);
  const nameRow = element('npc-talk-name', main);
  nameRow.append(title);
  const heartRow = element('npc-talk-hearts', nameRow, 'canvas') as HTMLCanvasElement;
  heartRow.setAttribute('role', 'img');
  let points = options.points;
  const body = element('npc-talk-body', main);
  body.tabIndex = -1;
  /** 대사 칸에 보이는 대사(선물을 받아들이면 고마움 대사 한 줄로 바뀜) */
  let shown = options.lines;
  const showLines = () => {
    body.replaceChildren();
    for (const line of shown) element('npc-talk-line', body).textContent = line;
  };
  showLines();

  // [선물하기](2026-12-18 사용자 "선물하기 버튼 누르면 내 아이템 리스트 팝업창으로 나오게"): 내 물건 창(openGiftList)이 대화창 위에 뜬다.
  // 물건을 누르면 서버에 보내고, 받아들이면 그 창을 닫고 고마움 대사 한 줄과 새 하트, 거절이면 그 창 위쪽에 한 줄 글.
  const gift = options.gift;
  let giftList: Modal | null = null;
  if (gift) {
    modal.button('선물하기', () => {
      if (!giftList?.isOpen) {
        giftList = openGiftList(root, gift, (result) => {
          if (!modal.isOpen) return;
          if (result.line) shown = [result.line];
          showLines();
          body.scrollTop = 0;
          setPoints(result.points);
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
  const place = () => {
    layoutFace(modal.box, faceBox, canvas, body, row, options.face);
    layoutHearts(nameRow, title, heartRow, points);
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
    const floor = [low, barTop].find((f) => f - gap - height >= ceiling + TOP_GAP);
    backdrop.classList.toggle('npc-talk-center', floor === undefined);
    backdrop.style.paddingBottom = floor === undefined ? '' : `${Math.max(0, rootBox.bottom - floor) + gap}px`;
  };
  place();
  const onResize = () => place();
  window.addEventListener('resize', onResize);
  modal.whenClosed(() => {
    window.removeEventListener('resize', onResize);
    giftList?.close();
    if (before?.isConnected) before.focus({ preventScroll: true });
    options.closed();
  });
  function setPoints(value: number | null) {
    if (value === points) return;
    const wasHidden = points === null;
    points = value;
    // 하트가 생기거나 사라지면 창 높이가 바뀔 수 있어 자리부터 다시 잰다
    if (wasHidden !== (value === null)) place();
    else layoutHearts(nameRow, title, heartRow, points);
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
