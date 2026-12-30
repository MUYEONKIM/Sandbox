import './treeWindow.css';
import { assetUrl } from '../assetUrl';
import { element } from './dom';
import { Modal } from './modal';
import { helpButton } from './help';
import { bakeTree, onTree, ornamentArt, ornamentBox, ORNAMENTS, TREE_CROP } from '../game/xmas';
import type { XmasTreeView } from '../game/xmasTree';

/**
 * 트리 꾸미기 창(2026-12-04, PM 기획 6, 디자인 세션 14 2판·7판): 트리를 크게 보이고, 장식 72종 가운데 하나를 고른 뒤 트리 위를 누르면 단다.
 * 내가 단 장식을 누르면 고른 것이 되고(테두리), 트리 위 다른 곳을 누르면 그리로 옮기며 [떼기]로 뗀다. 공짜, 개수 제한 없음.
 * 다른 사람이 단 것도 Realtime으로 바로 보인다(트리 목록이 바뀔 때만 다시 그림).
 * 2026-12-04 사용자 "트리사진 왼쪽, 밑으로 빈공간이 너무 많다. 사진을 더 크게 해라.": 트리 그림의 빈 가장자리를 잘라(TREE_CROP) 판을 트리 비율로 하고,
 * 창 안에 남는 자리에 맞는 가장 큰 배율로 그린다. 배율은 화면 픽셀(devicePixelRatio)로 정수라 도트가 또렷하다(휴대폰 화면 밀도 2~3이면 1.5배 같은 배율도 됨).
 * 2026-12-04 배포 뒤 사용자 의견:
 * - "컴퓨터로는 마우스 드래그를 통해 트리위에 꾸미도록 한다": 마우스로 장식 칸에서 트리 위로 끌어다 놓으면 달고, 내 장식은 끌어서 옮긴다(누르기도 그대로 됨, 휴대폰은 누르기).
 * - "'트리' 이렇게 제목 하나만 써두는게 아니라, 아래의 간단한 멘트 한 두줄도 붙인다": 제목 아래 두 줄(NOTE, 하는 법·조건이 아닌 분위기 문장).
 * - "트리와 장식품 사이가 너무 가깝다. 서로 양끝으로 붙여서 살짝 띄워둔다": 창 너비를 내용에 맞춰 트리 판은 왼쪽 끝, 제목·장식 칸은 오른쪽 끝, 사이 24px(CSS).
 *   PC는 제목·두 줄이 장식 칸 위(트리 옆)라 트리 높이를 줄이지 않고, 좁은 화면(600px 이하)은 제목·두 줄이 맨 위이고 그 아래 트리와 장식 칸이다.
 * - "꾸미는 창의 배경이 너무 안예쁘다. … 테두리 모서리 등에 장식도 있고 이쁘게 한다": 디자인 7판 창 틀(xmas/ui/deco-frame.png 9조각), 밤하늘 배경과 눈 무늬,
 *   장식 칸(deco-slot), 제목 옆 호랑가시 가지, 트리 밑 눈 둔덕. 틀 배율은 트리 배율을 먼저 지키는 안에서 가장 크게(화면 픽셀 정수, PC 2배까지) 고른다(fit).
 */
/** 제목 아래 두 줄(디자인 7판 견본 문장, PM 확인 2026-12-04) */
const NOTE = ['올 한 해도 수고 많았어요.', '따뜻한 연말 보내세요.'];
/** 창 꾸밈 그림(디자인 7판). 배포 캐시를 피하는 주소(assetUrl)를 문서 기준 절대 주소로 바꿔 CSS 변수로 넘긴다. */
const DECO = {
  '--deco-frame': 'sprites/xmas/ui/deco-frame.png',
  '--deco-bg': 'sprites/xmas/ui/deco-bg.png',
  '--deco-slot': 'sprites/xmas/ui/deco-slot.png',
  '--deco-slot-on': 'sprites/xmas/ui/deco-slot-on.png',
  '--deco-sprig': 'sprites/xmas/ui/deco-sprig.png',
} as const;
/** 창 틀 그림 한 조각(그림 px)과 배경 무늬 한 장(그림 px) */
const FRAME_SLICE = 32;
const BG_TILE = 64;
/** 장식 칸 그림의 테두리 조각(그림 px) */
const SLOT_SLICE = 8;
/** 창 틀 배율 최대(CSS px, 디자인 PC 2배) */
const FRAME_MAX = 2;
/** 장식 칸 안 그림 최대(CSS px) */
const ICON_MAX = 32;
/** 캔버스 한 그림 px의 화면 픽셀 수 최대(창이 아주 클 때 캔버스가 너무 커지지 않게) */
const MAX_DEVICE_SCALE = 8;
/** 이만큼(화면 px) 움직여야 끌기로 본다. 덜 움직이고 떼면 누르기 */
const DRAG_START = 4;

/** 끄는 중인 것: 장식 칸의 종류(kind) 또는 내가 단 장식(id). grab은 잡은 점에서 매단 점까지(그림 px) */
interface Drag {
  kind: string | null;
  id: number | null;
  art: HTMLCanvasElement;
  anchor: readonly [number, number];
  grab: { x: number; y: number };
  start: { x: number; y: number };
  ghost: HTMLCanvasElement | null;
}

export function openTreeWindow(root: HTMLElement, tree: XmasTreeView) {
  const modal = new Modal(root, 'tree-window', '트리');
  for (const [name, path] of Object.entries(DECO)) modal.box.style.setProperty(name, `url("${new URL(assetUrl(path), document.baseURI).href}")`);
  const body = element('tree-body', modal.box);
  const head = element('tree-head', body);
  const titleRow = element('tree-title', head);
  element('tree-sprig', titleRow, 'span');
  titleRow.append(modal.box.querySelector('.modal-title')!);
  // 콘텐츠 설명 ?(2026-12-05): 제목 오른쪽(왼쪽 가지와 짝)
  helpButton(titleRow, 'tree', { place: 'inline', anchor: modal.box });
  for (const line of NOTE) element('tree-note', head).textContent = line;
  const canvas = element('tree-canvas', body, 'canvas') as HTMLCanvasElement;
  /** 캔버스 한 그림 px = 화면 픽셀 scale개 */
  let scale = 2;
  canvas.width = TREE_CROP.w * scale;
  canvas.height = TREE_CROP.h * scale;
  const side = element('tree-side', body);
  const palette = element('tree-palette', side);
  const count = element('tree-count', side);
  let kind: string | null = null;
  let picked: number | null = null;
  let busy = false;
  let drag: Drag | null = null;
  /** 끌기가 끝난 바로 뒤의 click은 버린다(누르기로 다시 처리하지 않게) */
  let swallowClick = false;

  /** 화면 점 → 트리 그림 px */
  const artAt = (clientX: number, clientY: number) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: TREE_CROP.x + ((clientX - rect.left) / rect.width) * TREE_CROP.w,
      y: TREE_CROP.y + ((clientY - rect.top) / rect.height) * TREE_CROP.h,
      inside: clientX >= rect.left && clientX < rect.right && clientY >= rect.top && clientY < rect.bottom,
    };
  };

  const buttons = new Map<string, HTMLButtonElement>();
  for (const def of ORNAMENTS) {
    const button = element('tree-kind', palette, 'button') as HTMLButtonElement;
    button.type = 'button';
    const art = ornamentArt(def);
    const icon = element('', button, 'canvas') as HTMLCanvasElement;
    icon.width = art.width;
    icon.height = art.height;
    icon.getContext('2d')!.drawImage(art, 0, 0);
    // 칸 안에 들어가는 가장 큰 정수 배율(작은 장식 2배, 줄 장식 1배)
    const zoom = Math.max(1, Math.floor(Math.min(ICON_MAX / art.width, ICON_MAX / art.height)));
    icon.style.width = `${art.width * zoom}px`;
    icon.style.height = `${art.height * zoom}px`;
    button.addEventListener('click', () => {
      if (swallowClick) {
        swallowClick = false;
        return;
      }
      kind = kind === def.id ? null : def.id;
      picked = null;
      paint();
    });
    button.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse' || e.button !== 0 || busy) return;
      e.preventDefault();
      beginDrag({ kind: def.id, id: null, art, anchor: def.anchor, grab: { x: 0, y: 0 }, start: { x: e.clientX, y: e.clientY }, ghost: null });
    });
    buttons.set(def.id, button);
  }

  const paint = () => {
    const hidden = drag?.ghost && drag.id !== null ? drag.id : null;
    // 창은 밤하늘이라 트리 전구와 불 들어오는 장식이 은은하게 빛난다(진하기 0.55, 제가 정한 것).
    bakeTree(canvas, hidden === null ? tree.ornaments : tree.ornaments.filter((o) => o.id !== hidden), scale, picked, TREE_CROP, true, 0.55);
    for (const [id, button] of buttons) button.classList.toggle('on', id === kind);
    remove.disabled = picked === null || busy;
    const mine = tree.ornaments.filter((o) => o.owner === tree.myId).length;
    count.textContent = `${tree.ornaments.length.toLocaleString('ko-KR')} · ${mine.toLocaleString('ko-KR')}`;
  };

  /** 누른 점(트리 그림 px)에 있는 내 장식(위에 그린 것 먼저) */
  const mineAt = (x: number, y: number) => {
    const list = [...tree.ornaments].filter((o) => o.owner === tree.myId).sort((a, b) => b.createdAt - a.createdAt);
    return list.find((o) => {
      const box = ornamentBox(o);
      return box && x >= box.left - 1 && x <= box.left + box.w + 1 && y >= box.top - 1 && y <= box.top + box.h + 1;
    });
  };

  // ───────── 마우스 끌어다 놓기(PC) ─────────

  /** 끄는 그림: 트리 판과 같은 크기로 매단 점이 마우스(내 장식은 잡은 점)에 오게. 화면 맨 위에 떠서 마우스를 막지 않는다. */
  const placeGhost = (d: Drag, clientX: number, clientY: number) => {
    const cssScale = canvas.getBoundingClientRect().width / TREE_CROP.w;
    if (!d.ghost) {
      const ghost = document.createElement('canvas');
      ghost.className = 'tree-ghost';
      ghost.width = d.art.width * scale;
      ghost.height = d.art.height * scale;
      const g = ghost.getContext('2d')!;
      g.imageSmoothingEnabled = false;
      g.drawImage(d.art, 0, 0, ghost.width, ghost.height);
      ghost.style.width = `${d.art.width * cssScale}px`;
      ghost.style.height = `${d.art.height * cssScale}px`;
      document.body.append(ghost);
      d.ghost = ghost;
      // 내 장식을 끌기 시작하면 트리에서 빼고 그린다(끄는 그림만 보임).
      if (d.id !== null) paint();
    }
    d.ghost.style.left = `${clientX - (d.grab.x + d.anchor[0]) * cssScale}px`;
    d.ghost.style.top = `${clientY - (d.grab.y + d.anchor[1]) * cssScale}px`;
  };

  const onMove = (e: PointerEvent) => {
    const d = drag;
    if (!d) return;
    if (!d.ghost && Math.hypot(e.clientX - d.start.x, e.clientY - d.start.y) < DRAG_START) return;
    placeGhost(d, e.clientX, e.clientY);
  };

  const endDrag = async (e: PointerEvent | null) => {
    const d = drag;
    if (!d) return;
    drag = null;
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', onCancel);
    if (!d.ghost) return;
    d.ghost.remove();
    swallowClick = true;
    window.setTimeout(() => (swallowClick = false), 0);
    const at = e ? artAt(e.clientX, e.clientY) : null;
    const x = at ? at.x - d.grab.x : 0;
    const y = at ? at.y - d.grab.y : 0;
    if (!at || !at.inside || !onTree(x, y) || busy) {
      paint();
      return;
    }
    busy = true;
    if (d.id !== null) await tree.move(d.id, x, y);
    else if (d.kind) await tree.add(d.kind, x, y);
    busy = false;
    paint();
  };
  const onUp = (e: PointerEvent) => void endDrag(e);
  const onCancel = () => void endDrag(null);

  const beginDrag = (d: Drag) => {
    if (drag) return;
    drag = d;
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
  };

  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || e.button !== 0 || busy) return;
    const at = artAt(e.clientX, e.clientY);
    const own = mineAt(at.x, at.y);
    if (!own) return;
    const def = ORNAMENTS.find((o) => o.id === own.kind);
    if (!def) return;
    e.preventDefault();
    beginDrag({ kind: null, id: own.id, art: ornamentArt(def), anchor: def.anchor, grab: { x: at.x - own.x, y: at.y - own.y }, start: { x: e.clientX, y: e.clientY }, ghost: null });
  });

  // ───────── 누르기(휴대폰, PC 누르기) ─────────

  canvas.addEventListener('click', async (e) => {
    if (busy || swallowClick) {
      swallowClick = false;
      return;
    }
    const { x, y } = artAt(e.clientX, e.clientY);
    const own = mineAt(x, y);
    if (own && kind === null && own.id !== picked) {
      picked = own.id;
      paint();
      return;
    }
    if (!onTree(x, y)) return;
    busy = true;
    if (picked !== null) await tree.move(picked, x, y);
    else if (kind) await tree.add(kind, x, y);
    busy = false;
    paint();
  });

  const remove = modal.button(
    '떼기',
    async () => {
      if (picked === null) return false;
      busy = true;
      await tree.remove(picked);
      busy = false;
      picked = null;
      paint();
      return false;
    },
  );
  modal.button('닫기', () => undefined);
  // 버튼은 장식 칸 아래(트리 옆)에 둔다: 창 위아래를 줄여 트리를 크게(아래 HUD 막대를 피한 높이 안에서).
  side.append(modal.box.querySelector('.modal-buttons')!);

  /**
   * 판 크기: 캔버스를 비운 창의 위아래·양옆 차지분을 재서 남는 자리에 맞는 가장 큰 배율(화면 픽셀 정수)을 고른다. 열 때와 창 크기가 바뀔 때만.
   * 창 너비는 내용에 맞으므로 남는 너비는 화면(창 바탕) 너비에서 잰다. 장식 칸 높이는 트리 판에 맞춰 넘치면 스크롤.
   */
  const fit = () => {
    if (!canvas.isConnected) return;
    canvas.style.width = canvas.style.height = '0px';
    side.style.height = '';
    modal.box.style.borderWidth = '0px';
    // 여는 애니메이션(크기 0.94 → 1) 동안에도 맞게 변형의 영향을 받지 않는 offset 크기로 잰다. 틀은 0으로 두고 재서 배율마다 더한다.
    const area = modal.box.parentElement!;
    const as = getComputedStyle(area);
    const availH = Math.min(area.clientHeight, window.innerHeight) - parseFloat(as.paddingTop) - parseFloat(as.paddingBottom);
    const availW = Math.min(area.clientWidth, window.innerWidth) - parseFloat(as.paddingLeft) - parseFloat(as.paddingRight);
    const bs = getComputedStyle(body);
    const colGap = parseFloat(bs.columnGap) || 0;
    const rowGap = parseFloat(bs.rowGap) || 0;
    const narrow = bs.getPropertyValue('--tree-compact') === '1';
    const headH = narrow ? head.offsetHeight + rowGap : 0;
    const baseH = availH - (modal.box.offsetHeight - body.offsetHeight) - headH;
    const baseW = availW - (modal.box.offsetWidth - body.clientWidth) - side.offsetWidth - colGap;
    const dpr = window.devicePixelRatio || 1;
    const treeDevice = (frameCss: number) => {
      const frame = FRAME_SLICE * frameCss * 2;
      const css = Math.max(0, Math.min((baseW - frame) / TREE_CROP.w, (baseH - frame) / TREE_CROP.h));
      // 한 배도 안 들어가는 화면은 비율을 지켜 줄인다. 한 배로 올려 계산하면 더 두꺼운 틀까지 들어간다고 잘못 본다.
      const fit = css * dpr;
      return fit < 1 ? fit : Math.min(MAX_DEVICE_SCALE, Math.floor(fit + 1e-6));
    };
    // 틀 배율: 화면 픽셀 정수(frameDevice / dpr), 트리 배율을 줄이지 않는 것 가운데 가장 큰 것(PC 2배까지, 적어도 화면 픽셀 1배).
    const best = treeDevice(Math.max(1, Math.floor(dpr)) / dpr);
    let frameDevice = Math.max(1, Math.floor(dpr));
    for (let k = Math.floor(FRAME_MAX * dpr); k > frameDevice; k--) {
      if (treeDevice(k / dpr) >= best) {
        frameDevice = k;
        break;
      }
    }
    const frameCss = frameDevice / dpr;
    const device = treeDevice(frameCss);
    scale = Math.max(1, device);
    modal.box.style.borderWidth = `${FRAME_SLICE * frameCss}px`;
    modal.box.style.setProperty('--deco-tile', `${BG_TILE * frameCss}px`);
    modal.box.style.setProperty('--deco-slot-b', `${SLOT_SLICE * frameCss}px`);
    modal.box.style.setProperty('--deco-sprig-w', `${26 * frameCss}px`);
    modal.box.style.setProperty('--deco-sprig-h', `${16 * frameCss}px`);
    canvas.width = TREE_CROP.w * scale;
    canvas.height = TREE_CROP.h * scale;
    const cssH = (TREE_CROP.h * device) / dpr;
    canvas.style.width = `${(TREE_CROP.w * device) / dpr}px`;
    canvas.style.height = `${cssH}px`;
    side.style.height = `${Math.max(0, narrow ? cssH : cssH - head.offsetHeight - rowGap)}px`;
    paint();
  };
  let resizeTimer = 0;
  const onResize = () => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(fit, 150);
  };
  window.addEventListener('resize', onResize);
  const stop = tree.onChange(() => paint());
  modal.whenClosed(() => {
    stop();
    window.removeEventListener('resize', onResize);
    window.clearTimeout(resizeTimer);
    if (drag?.ghost) drag.ghost.remove();
    drag = null;
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', onCancel);
  });
  // 창이 화면에 한 번 놓인 뒤 잰다(같은 프레임 안이라 깜빡이지 않음).
  paint();
  requestAnimationFrame(fit);
  return modal;
}
