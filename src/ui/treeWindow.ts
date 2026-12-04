import './treeWindow.css';
import { element } from './dom';
import { Modal } from './modal';
import { bakeTree, onTree, ornamentArt, ornamentBox, ORNAMENTS, TREE_CROP } from '../game/xmas';
import type { XmasTreeView } from '../game/xmasTree';

/**
 * 트리 꾸미기 창(2026-12-04, PM 기획 6, 디자인 세션 14 2판): 트리를 크게 보이고, 장식 24종 가운데 하나를 고른 뒤 트리 위를 누르면 단다.
 * 내가 단 장식을 누르면 고른 것이 되고(테두리), 트리 위 다른 곳을 누르면 그리로 옮기며 [떼기]로 뗀다. 공짜, 개수 제한 없음.
 * 다른 사람이 단 것도 Realtime으로 바로 보인다(트리 목록이 바뀔 때만 다시 그림). 화면 글은 숫자와 버튼만.
 * 2026-12-04 사용자 "트리사진 왼쪽, 밑으로 빈공간이 너무 많다. 사진을 더 크게 해라.": 트리 그림의 빈 가장자리를 잘라(TREE_CROP) 판을 트리 비율로 하고,
 * 창 안에 남는 자리에 맞는 가장 큰 배율로 그린다. 배율은 화면 픽셀(devicePixelRatio)로 정수라 도트가 또렷하다(휴대폰 화면 밀도 2~3이면 1.5배 같은 배율도 됨).
 */
/** 캔버스 한 그림 px의 화면 픽셀 수 최대(창이 아주 클 때 캔버스가 너무 커지지 않게) */
const MAX_DEVICE_SCALE = 8;

export function openTreeWindow(root: HTMLElement, tree: XmasTreeView) {
  const modal = new Modal(root, 'tree-window', '트리');
  const body = element('tree-body', modal.box);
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

  const buttons = new Map<string, HTMLButtonElement>();
  for (const def of ORNAMENTS) {
    const button = element('tree-kind', palette, 'button') as HTMLButtonElement;
    button.type = 'button';
    const art = ornamentArt(def);
    const icon = element('', button, 'canvas') as HTMLCanvasElement;
    icon.width = art.width;
    icon.height = art.height;
    icon.getContext('2d')!.drawImage(art, 0, 0);
    button.addEventListener('click', () => {
      kind = kind === def.id ? null : def.id;
      picked = null;
      paint();
    });
    buttons.set(def.id, button);
  }

  const paint = () => {
    bakeTree(canvas, tree.ornaments, scale, picked, TREE_CROP);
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

  canvas.addEventListener('click', async (e) => {
    if (busy) return;
    const rect = canvas.getBoundingClientRect();
    const x = TREE_CROP.x + ((e.clientX - rect.left) / rect.width) * TREE_CROP.w;
    const y = TREE_CROP.y + ((e.clientY - rect.top) / rect.height) * TREE_CROP.h;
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
   * 판 크기: 캔버스를 비운 창 높이·너비를 재서 남는 자리에 맞는 가장 큰 배율(화면 픽셀 정수)을 고른다. 열 때와 창 크기가 바뀔 때만.
   * 트리 옆에 장식 칸과 버튼이 있다(좁은 화면 600px 이하는 장식 칸 3열, CSS).
   */
  const fit = () => {
    if (!canvas.isConnected) return;
    canvas.style.width = canvas.style.height = '0px';
    // 여는 애니메이션(크기 0.94 → 1) 동안에도 맞게 변형의 영향을 받지 않는 offset 크기로 잰다.
    const area = modal.box.parentElement!;
    const areaStyle = getComputedStyle(area);
    const availH = Math.min(area.clientHeight, window.innerHeight) - parseFloat(areaStyle.paddingTop) - parseFloat(areaStyle.paddingBottom);
    const boxH = modal.box.offsetHeight;
    const bodyH = body.offsetHeight;
    const gap = parseFloat(getComputedStyle(body).columnGap || '0') || 0;
    const roomH = availH - (boxH - bodyH);
    const roomW = body.clientWidth - side.offsetWidth - gap;
    const dpr = window.devicePixelRatio || 1;
    const css = Math.max(0, Math.min(roomW / TREE_CROP.w, roomH / TREE_CROP.h));
    const device = Math.max(1, Math.min(MAX_DEVICE_SCALE, Math.floor(css * dpr + 1e-6)));
    scale = device;
    canvas.width = TREE_CROP.w * device;
    canvas.height = TREE_CROP.h * device;
    canvas.style.width = `${(TREE_CROP.w * device) / dpr}px`;
    canvas.style.height = `${(TREE_CROP.h * device) / dpr}px`;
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
  });
  // 창이 화면에 한 번 놓인 뒤 잰다(같은 프레임 안이라 깜빡이지 않음).
  paint();
  requestAnimationFrame(fit);
  return modal;
}
