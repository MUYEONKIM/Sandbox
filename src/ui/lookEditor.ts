import './lookEditor.css';
import { element } from './dom';
import { Modal } from './modal';
import { addTalkButton } from './npcTalk';
import { LOOK_COLORS, LOOK_EYE, LOOK_EYE_WHITE, LOOK_RAMP_COUNT, LOOK_RAMP_NAMES, LOOK_SKIN_RAMPS } from '../art/lookPalette';
import { LOOK_HEADS, LOOK_PRESETS } from '../game/lookPresets';
import {
  composeBattle,
  composeFrameView,
  composeLook,
  copyLook,
  encodeLook,
  LOOK_BATTLE,
  LOOK_BATTLE_SHEET,
  lookBody,
  parseLook,
  presetLook,
  sameLook,
  sheetSpot,
  type Look,
  type LookFrameName,
  type LookPose,
  type LookStandFrame,
} from '../game/look';
import type { SaveLookFail } from '../net/look';

/**
 * 캐릭터 꾸미기 창(2026-12-06 캐릭터 도트 꾸미기 3단계, 계획서 plan-avatar-1205.md 4.2·6.3절 5번).
 * - 판 넷: 머리 앞·뒤(18×20, 모양까지 자유), 몸 앞·뒤(틀의 몸 칸에 색만). 판은 서 있는 장(f-idle0·b-idle0)을 합성한 그대로 보이고,
 *   머리 판이면 머리 자리만, 몸 판이면 몸 칸만 밝다(나머지는 어둡게 덮음).
 * - 도구: 펜, 지우개(머리 판만), 채우기(같은 색이 이어진 칸), 스포이트, 되돌리기·다시 하기(50번), 앞에서 가져오기(뒤 판).
 * - 팔레트 48색(램프 16 × 3단), 하의 셋, 시작 머리 11, 기본 캐릭터 7, 미리보기(네 방향 걷기 → 서기 → 앉기·눕기 6자세 → 전투).
 * - [저장]은 바뀐 것이 있을 때만. 서버가 1분에 한 번 받으므로 저장한 뒤 1분은 남은 초를 단추에 보인다.
 * 렉 방지: 판은 칸이 바뀐 때만 다음 화면 그릴 때 한 번 다시 그리고(장 하나 22×40을 1배로 만들어 한 번에 키움),
 * 미리보기는 1초에 8장(바뀐 것이 있으면 그때만 다시 합성). 창이 열린 동안 게임 루프는 부르는 쪽(GameScene)이 재운다.
 * 화면 문구는 이름·단추·숫자·오류만. 하는 법은 '?'(helpText look)에만 있다.
 */

type Board = 'hf' | 'hb' | 'bf' | 'bb';
type Tool = 'pen' | 'eraser' | 'fill' | 'pick';

const BOARDS: readonly { id: Board; name: string; frame: LookStandFrame }[] = [
  { id: 'hf', name: '머리 앞', frame: 'f-idle0' },
  { id: 'hb', name: '머리 뒤', frame: 'b-idle0' },
  { id: 'bf', name: '몸 앞', frame: 'f-idle0' },
  { id: 'bb', name: '몸 뒤', frame: 'b-idle0' },
];
const TOOLS: readonly { id: Tool; name: string }[] = [
  { id: 'pen', name: '펜' },
  { id: 'eraser', name: '지우개' },
  { id: 'fill', name: '채우기' },
  { id: 'pick', name: '스포이트' },
];
const BOTTOM_NAMES = ['바지', '반바지', '치마'] as const;

const HEAD_W = 18;
const HEAD_H = 20;
/** 서 있는 장 크기 */
const FRAME_W = 22;
const FRAME_H = 40;
/** 머리 판을 고칠 때 보이는 줄 수(머리 판 20줄 + 테두리·목) */
const HEAD_VIEW_ROWS = 22;
/** 되돌리기 최대(제가 정한 것, 계획서 6.3절 5번) */
const UNDO_MAX = 50;
/** 미리보기 한 장 시간(1초에 8장) */
const PREVIEW_MS = 125;
/** 성능 확인용: 판을 그린 수와 시간 합(ms), 미리보기 그림을 다시 합성한 수와 시간 합(ms) */
export const lookEditorStats = { boardDraws: 0, boardMs: 0, previewComposes: 0, previewMs: 0 };
/** 서버 저장 간격(save_look 60초) */
const SAVE_GAP_MS = 60_000;
/** 판 한 칸의 최소·최대 배율(CSS px) */
const SCALE_MIN = 5;
const SCALE_MAX = 16;
/** 미리보기 그림판(그림 px)과 발 자리 */
const PREVIEW_W = 48;
const PREVIEW_H = 50;
const PREVIEW_FOOT = { x: 24, y: 45 };

/** 이 창에서 마지막으로 저장한 때(창을 다시 열어도 1분 남은 초를 보이려고) */
let savedAt = -Infinity;

export interface LookEditorOptions {
  /** 시작할 꾸밈(지금 내 그림) */
  look: Look;
  /** 서버에 저장하고 새 버전을 받는다. */
  save(text: string): Promise<number | SaveLookFail>;
  /** 저장이 됐다(내 그림을 바꾸고 이동 알림에 새 버전을 싣는 것은 부르는 쪽). */
  saved(ver: number, text: string, look: Look): void;
  /** 창이 닫혔다(저장했든 아니든). */
  closed(): void;
  /** [이야기](2026-12-11 NPC 3단계): 창을 닫고(꾸민 것이 있으면 묻고) 부른다. 없으면 단추가 없다. */
  talk?: () => void;
}

/** 미리보기 차례: 네 방향 걷기, 서기, 앉기·눕기 6자세, 전투 */
const PREVIEW: readonly { frame: LookFrameName; flip: boolean }[] = (() => {
  const out: { frame: LookFrameName; flip: boolean }[] = [];
  const add = (frame: LookFrameName, ticks: number, flip = false) => {
    for (let i = 0; i < ticks; i++) out.push({ frame, flip });
  };
  for (const [side, flip] of [['f', false], ['f', true], ['b', false], ['b', true]] as const) {
    for (let round = 0; round < 3; round++) for (let k = 0; k < 4; k++) add(`${side}-walk${k}` as LookStandFrame, 1, flip);
  }
  for (let round = 0; round < 2; round++) {
    add('f-idle0', 4);
    add('f-idle1', 4);
  }
  for (const pose of ['sit', 'sitBack', 'sitFloor', 'sitFloorBack', 'lieHeadUp', 'lieHeadDown'] as const) add(pose, 8);
  for (let round = 0; round < 2; round++) {
    add('bt-idle0', 4);
    add('bt-idle1', 4);
  }
  add('bt-attack', 4);
  add('bt-hit', 4);
  add('bt-down', 8);
  return out;
})();

const css = (rgb: number) => `#${rgb.toString(16).padStart(6, '0')}`;
const isSkin = (v: number) => v > 0 && (((v - 1) / 3) | 0) < LOOK_SKIN_RAMPS;

function decodeBoard(text: string) {
  const bin = atob(text);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/** 가장 많은 값(같으면 먼저 나온 것). 없으면 0 */
function most(board: Uint8Array, keep: (v: number) => boolean) {
  const count = new Map<number, number>();
  let best = 0;
  for (const v of board) {
    if (!v || !keep(v)) continue;
    const n = (count.get(v) ?? 0) + 1;
    count.set(v, n);
    if (!best || n > count.get(best)!) best = v;
  }
  return best;
}

/** 머리 뒤 판을 앞 판에서: 얼굴(피부·눈 흰자, 피부 옆의 눈)을 가장 많은 머리색으로 덮는다. 머리카락이 없으면 피부색으로 */
function headBackFrom(front: Uint8Array) {
  const hair = most(front, (v) => !isSkin(v) && v !== LOOK_EYE && v !== LOOK_EYE_WHITE) || most(front, isSkin);
  const out = front.slice();
  const skinAt = (x: number, y: number) => x >= 0 && x < HEAD_W && y >= 0 && y < HEAD_H && isSkin(front[y * HEAD_W + x]);
  for (let i = 0; i < front.length; i++) {
    const v = front[i];
    if (!v) continue;
    const x = i % HEAD_W;
    const y = (i / HEAD_W) | 0;
    const nearSkin = skinAt(x - 1, y) || skinAt(x + 1, y) || skinAt(x, y - 1) || skinAt(x, y + 1);
    if (isSkin(v) || v === LOOK_EYE_WHITE || (v === LOOK_EYE && nearSkin)) out[i] = hair;
  }
  return out;
}

export function openLookEditor(root: HTMLElement, options: LookEditorOptions) {
  const body = lookBody();
  const original = copyLook(options.look);
  let look = copyLook(options.look);
  let board: Board = 'hf';
  let tool: Tool = 'pen';
  let color = most(look.bf, () => true) || 8;
  const undo: Look[] = [];
  const redo: Look[] = [];
  let busy = false;

  const modal = new Modal(root, 'look-editor', '캐릭터');
  modal.help('look');
  if (options.talk) {
    const talk = options.talk;
    addTalkButton(modal.box, () => leave(talk));
  }
  const main = element('look-main', modal.box);

  // ── 왼쪽: 판 탭, 판, 도구 ──
  const left = element('look-left', main);
  const tabs = element('look-tabs', left);
  const tabButtons = BOARDS.map((b) => {
    const button = element('look-tab', tabs, 'button') as HTMLButtonElement;
    button.type = 'button';
    button.textContent = b.name;
    button.addEventListener('click', () => {
      board = b.id;
      if (tool === 'eraser' && !isHead()) tool = 'pen';
      layout();
      refreshControls();
    });
    return button;
  });
  const work = element('look-work', left);
  const boardBox = element('look-board-box', work);
  const canvas = element('look-board', boardBox, 'canvas') as HTMLCanvasElement;
  const g = canvas.getContext('2d')!;
  const tools = element('look-tools', work);
  const toolButtons = TOOLS.map((t) => {
    const button = element('look-tool', tools, 'button') as HTMLButtonElement;
    button.type = 'button';
    button.textContent = t.name;
    button.addEventListener('click', () => {
      tool = t.id;
      refreshControls();
    });
    return button;
  });
  // 그리기 도구와 되돌리기·다시 하기 사이 선(휴대폰은 안 보임)
  element('look-tool-sep', tools);
  const undoButton = element('look-tool', tools, 'button') as HTMLButtonElement;
  undoButton.type = 'button';
  undoButton.textContent = '되돌리기';
  undoButton.addEventListener('click', () => step(undo, redo));
  const redoButton = element('look-tool', tools, 'button') as HTMLButtonElement;
  redoButton.type = 'button';
  redoButton.textContent = '다시 하기';
  redoButton.addEventListener('click', () => step(redo, undo));
  const copyButton = element('look-tool look-copy', tools, 'button') as HTMLButtonElement;
  copyButton.type = 'button';
  copyButton.textContent = '앞에서 가져오기';
  copyButton.addEventListener('click', () => {
    change(() => {
      if (board === 'hb') look.hb = headBackFrom(look.hf);
      else if (board === 'bb') look.bb = Uint8Array.from(backFromFront, (i) => look.bf[i]);
    });
  });

  // ── 오른쪽: 미리보기와 하의, 팔레트, 시작 머리, 기본 캐릭터(묶음 사이는 선으로 나눔, lookEditor.css) ──
  const right = element('look-right', main);
  const top = element('look-top', right);
  const stage = element('look-stage', top);
  const preview = element('look-preview', stage, 'canvas') as HTMLCanvasElement;
  preview.width = PREVIEW_W;
  preview.height = PREVIEW_H;
  const pg = preview.getContext('2d')!;
  pg.imageSmoothingEnabled = false;

  const bottoms = element('look-bottoms', top);
  const bottomButtons = BOTTOM_NAMES.map((name, i) => {
    const button = element('look-chip', bottoms, 'button') as HTMLButtonElement;
    button.type = 'button';
    button.textContent = name;
    button.addEventListener('click', () => change(() => (look.bottom = i as 0 | 1 | 2)));
    return button;
  });

  const palette = element('look-palette', right);
  const swatches: HTMLButtonElement[] = [];
  for (let n = 1; n < LOOK_COLORS.length; n++) {
    const swatch = element('look-swatch', palette, 'button') as HTMLButtonElement;
    swatch.type = 'button';
    swatch.style.background = css(LOOK_COLORS[n]);
    const ramp = ((n - 1) / 3) | 0;
    swatch.title = LOOK_RAMP_NAMES[ramp] ?? '';
    swatch.style.gridColumn = String(ramp + 1);
    swatch.style.gridRow = String(((n - 1) % 3) + 1);
    swatch.addEventListener('click', () => {
      color = n;
      if (tool === 'eraser' || tool === 'pick') tool = 'pen';
      refreshControls();
    });
    swatches[n] = swatch;
  }
  palette.style.setProperty('--ramps', String(LOOK_RAMP_COUNT));

  const headSection = element('look-sec', right);
  element('look-label', headSection).textContent = '시작 머리';
  const heads = element('look-heads', headSection);
  for (const head of LOOK_HEADS) {
    const button = element('look-thumb', heads, 'button') as HTMLButtonElement;
    button.type = 'button';
    button.title = head.name;
    const hf = decodeBoard(head.hf);
    const hb = decodeBoard(head.hb);
    thumb(button, { ...copyLook(original), hf, hb }, 0, HEAD_VIEW_ROWS);
    button.addEventListener('click', () =>
      change(() => {
        look.hf = hf.slice();
        look.hb = hb.slice();
      }),
    );
  }

  const presetSection = element('look-sec', right);
  element('look-label', presetSection).textContent = '기본 캐릭터';
  const presets = element('look-presets', presetSection);
  LOOK_PRESETS.forEach((preset, i) => {
    const button = element('look-thumb look-thumb-tall', presets, 'button') as HTMLButtonElement;
    button.type = 'button';
    button.title = preset.name;
    const start = presetLook(i, body);
    thumb(button, start, 1, FRAME_H - 1);
    button.addEventListener('click', () => change(() => (look = copyLook(start))));
  });

  // ── 아래: 오류 줄, [취소] [저장] ──
  const status = element('look-status', modal.box);
  const buttons = element('modal-buttons', modal.box);
  const cancelButton = element('modal-button', buttons, 'button') as HTMLButtonElement;
  cancelButton.type = 'button';
  cancelButton.textContent = '취소';
  cancelButton.addEventListener('click', () => cancel());
  const saveButton = element('modal-button primary', buttons, 'button') as HTMLButtonElement;
  saveButton.type = 'button';
  saveButton.textContent = '저장';
  saveButton.addEventListener('click', () => void save());

  /** 뒤 판 칸마다 가장 가까운 앞 판 칸(서 있는 장 안 자리로) */
  const backFromFront = body.spotsBack.map(([bx, by]) => {
    let best = 0;
    let bestD = Infinity;
    body.spotsFront.forEach(([fx, fy], i) => {
      const d = (fx - bx) ** 2 + (fy - by) ** 2;
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    });
    return best;
  });

  function isHead() {
    return board === 'hf' || board === 'hb';
  }
  function frameName() {
    return BOARDS.find((b) => b.id === board)!.frame;
  }
  function headSpot() {
    const head = body.frames[frameName()].head;
    return head && head !== 'lie' ? head : { x: 2, y: 0 };
  }

  // ── 판 그리기 ──
  /** 판 한 칸의 CSS 배율과 화면 픽셀 배율, 보이는 줄 수 */
  let scale = 8;
  let cell = 8;
  let rows: number = FRAME_H;
  const small = document.createElement('canvas');
  small.width = FRAME_W;
  small.height = FRAME_H;
  const sg = small.getContext('2d')!;
  /** 지금 판의 합성 결과(칸 찾기에 씀) */
  let view = composeFrameView(look, body, frameName());
  let drawQueued = 0;

  function layout() {
    rows = isHead() ? HEAD_VIEW_ROWS : FRAME_H;
    const w = boardBox.clientWidth || 320;
    const h = boardBox.clientHeight || 360;
    scale = Math.max(SCALE_MIN, Math.min(SCALE_MAX, Math.floor(Math.min(w / FRAME_W, h / rows))));
    cell = Math.max(1, Math.round(scale * (window.devicePixelRatio || 1)));
    canvas.width = FRAME_W * cell;
    canvas.height = rows * cell;
    canvas.style.width = `${FRAME_W * scale}px`;
    canvas.style.height = `${rows * scale}px`;
    drawNow();
  }

  function queueDraw() {
    if (!drawQueued) drawQueued = requestAnimationFrame(drawNow);
  }

  /** 1배 그림(바둑판 + 합성 + 고칠 수 없는 칸 어둡게)을 만들어 한 번에 키우고, 칸 줄을 한 번에 긋는다. */
  function drawNow() {
    if (drawQueued) cancelAnimationFrame(drawQueued);
    drawQueued = 0;
    const t0 = performance.now();
    view = composeFrameView(look, body, frameName());
    const out = sg.createImageData(FRAME_W, rows);
    const src = view.image.data;
    const hs = headSpot();
    const head = isHead();
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < FRAME_W; x++) {
        const i = y * FRAME_W + x;
        const o = i * 4;
        let r: number, gg: number, b: number;
        if (src[o + 3]) {
          r = src[o];
          gg = src[o + 1];
          b = src[o + 2];
        } else {
          const light = (x + y) & 1;
          r = light ? 0x4a : 0x3e;
          gg = light ? 0x40 : 0x35;
          b = light ? 0x48 : 0x3c;
        }
        const editable = head ? x >= hs.x && x < hs.x + HEAD_W && y >= hs.y && y < hs.y + HEAD_H : view.cell[i] >= 0 && !view.head[i];
        if (!editable) {
          r = (r * 0.4 + 18) | 0;
          gg = (gg * 0.4 + 12) | 0;
          b = (b * 0.4 + 10) | 0;
        }
        out.data[o] = r;
        out.data[o + 1] = gg;
        out.data[o + 2] = b;
        out.data[o + 3] = 255;
      }
    }
    sg.putImageData(out, 0, 0);
    g.imageSmoothingEnabled = false;
    g.drawImage(small, 0, 0, FRAME_W, rows, 0, 0, canvas.width, canvas.height);
    g.beginPath();
    for (let x = 1; x < FRAME_W; x++) {
      g.moveTo(x * cell + 0.5, 0);
      g.lineTo(x * cell + 0.5, canvas.height);
    }
    for (let y = 1; y < rows; y++) {
      g.moveTo(0, y * cell + 0.5);
      g.lineTo(canvas.width, y * cell + 0.5);
    }
    g.strokeStyle = 'rgb(255 255 255 / 7%)';
    g.lineWidth = 1;
    g.stroke();
    if (head) {
      g.strokeStyle = 'rgb(242 207 106 / 70%)';
      g.lineWidth = Math.max(1, Math.round(cell / 6));
      g.strokeRect(hs.x * cell, hs.y * cell, HEAD_W * cell, HEAD_H * cell);
    }
    lookEditorStats.boardDraws++;
    lookEditorStats.boardMs += performance.now() - t0;
  }

  // ── 고치기 ──
  /** 고치기 한 번(펜 한 획, 채우기, 고르기)의 시작 사본. 실제로 바뀐 때만 되돌리기에 넣는다. */
  let before: Look | null = null;

  function begin() {
    before ??= copyLook(look);
  }
  function commit() {
    if (!before) return;
    if (!sameLook(before, look)) {
      undo.push(before);
      if (undo.length > UNDO_MAX) undo.shift();
      redo.length = 0;
      changed();
    }
    before = null;
  }
  function change(apply: () => void) {
    begin();
    apply();
    commit();
  }
  function step(from: Look[], to: Look[]) {
    const back = from.pop();
    if (!back) return;
    to.push(copyLook(look));
    look = back;
    changed();
  }

  let previewDirty = true;
  function changed() {
    previewDirty = true;
    status.textContent = '';
    queueDraw();
    refreshControls();
  }

  /** 판 칸(x, y: 장 안 자리)에 값 v를 넣는다. 바뀌면 true */
  function setAt(x: number, y: number, v: number) {
    if (x < 0 || x >= FRAME_W || y < 0 || y >= rows) return false;
    if (isHead()) {
      const hs = headSpot();
      const bx = x - hs.x;
      const by = y - hs.y;
      if (bx < 0 || bx >= HEAD_W || by < 0 || by >= HEAD_H) return false;
      const plate = board === 'hf' ? look.hf : look.hb;
      const i = by * HEAD_W + bx;
      if (plate[i] === v) return false;
      plate[i] = v;
      return true;
    }
    const i = y * FRAME_W + x;
    const c = view.cell[i];
    if (c < 0 || view.head[i] || !v) return false;
    const plate = board === 'bf' ? look.bf : look.bb;
    if (plate[c] === v) return false;
    plate[c] = v;
    return true;
  }

  /** 칸(x, y)에 보이는 값: 머리 판이면 머리 칸(비었으면 그 밑 몸 칸), 몸 판이면 몸 칸 */
  function valueAt(x: number, y: number) {
    const i = y * FRAME_W + x;
    if (isHead()) {
      const hs = headSpot();
      const bx = x - hs.x;
      const by = y - hs.y;
      if (bx >= 0 && bx < HEAD_W && by >= 0 && by < HEAD_H) {
        const v = (board === 'hf' ? look.hf : look.hb)[by * HEAD_W + bx];
        if (v) return v;
      }
    }
    const c = view.cell[i];
    if (c < 0) return 0;
    return (frameName() === 'f-idle0' ? look.bf : look.bb)[c] ?? 0;
  }

  /** 같은 값이 이어진 칸(4이웃)을 칠한다. 머리 판은 판 안, 몸 판은 몸 칸 안 */
  function fillAt(x: number, y: number) {
    if (x < 0 || x >= FRAME_W || y < 0 || y >= rows) return;
    if (isHead()) {
      const hs = headSpot();
      const plate = board === 'hf' ? look.hf : look.hb;
      const sx = x - hs.x;
      const sy = y - hs.y;
      if (sx < 0 || sx >= HEAD_W || sy < 0 || sy >= HEAD_H) return;
      const from = plate[sy * HEAD_W + sx];
      const to = tool === 'eraser' ? 0 : color;
      if (from === to) return;
      const stack = [sy * HEAD_W + sx];
      while (stack.length) {
        const i = stack.pop()!;
        if (plate[i] !== from) continue;
        plate[i] = to;
        const bx = i % HEAD_W;
        if (bx > 0) stack.push(i - 1);
        if (bx < HEAD_W - 1) stack.push(i + 1);
        if (i >= HEAD_W) stack.push(i - HEAD_W);
        if (i + HEAD_W < plate.length) stack.push(i + HEAD_W);
      }
      return;
    }
    const start = y * FRAME_W + x;
    const plate = board === 'bf' ? look.bf : look.bb;
    if (view.cell[start] < 0 || view.head[start]) return;
    const v = plate[view.cell[start]];
    if (v === color) return;
    const seen = new Uint8Array(FRAME_W * FRAME_H);
    const stack = [start];
    const cells: number[] = [];
    while (stack.length) {
      const i = stack.pop()!;
      if (seen[i]) continue;
      seen[i] = 1;
      const c = view.cell[i];
      if (c < 0 || view.head[i] || plate[c] !== v) continue;
      cells.push(c);
      const px = i % FRAME_W;
      if (px > 0) stack.push(i - 1);
      if (px < FRAME_W - 1) stack.push(i + 1);
      if (i >= FRAME_W) stack.push(i - FRAME_W);
      if (i + FRAME_W < FRAME_W * FRAME_H) stack.push(i + FRAME_W);
    }
    for (const c of cells) plate[c] = color;
  }

  /** 화면 점 → 장 안 칸 */
  function cellAt(e: PointerEvent) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: Math.floor(((e.clientX - rect.left) / rect.width) * FRAME_W),
      y: Math.floor(((e.clientY - rect.top) / rect.height) * rows),
    };
  }

  /** 펜·지우개 한 획 중 마지막 칸(빠르게 그어도 사이 칸을 잇는다) */
  let last: { x: number; y: number } | null = null;
  function paintLine(to: { x: number; y: number }) {
    const from = last ?? to;
    const v = tool === 'eraser' ? 0 : color;
    const n = Math.max(Math.abs(to.x - from.x), Math.abs(to.y - from.y));
    let any = false;
    for (let k = 0; k <= n; k++) {
      const t = n ? k / n : 0;
      if (setAt(Math.round(from.x + (to.x - from.x) * t), Math.round(from.y + (to.y - from.y) * t), v)) any = true;
    }
    last = to;
    if (any) {
      previewDirty = true;
      queueDraw();
    }
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (busy || (e.pointerType === 'mouse' && e.button !== 0)) return;
    e.preventDefault();
    const at = cellAt(e);
    if (tool === 'pick') {
      const v = valueAt(at.x, at.y);
      if (v) {
        color = v;
        tool = 'pen';
        refreshControls();
      }
      return;
    }
    if (tool === 'fill') {
      change(() => fillAt(at.x, at.y));
      return;
    }
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      // 이미 끝난 손가락이면 잡지 않고 그대로 칠한다.
    }
    begin();
    last = null;
    paintLine(at);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!last || !before) return;
    paintLine(cellAt(e));
  });
  const endStroke = () => {
    if (!last) return;
    last = null;
    commit();
  };
  canvas.addEventListener('pointerup', endStroke);
  canvas.addEventListener('pointercancel', endStroke);
  canvas.addEventListener('lostpointercapture', endStroke);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  // ── 미리보기(1초 8장) ──
  let sheet: HTMLCanvasElement | null = null;
  let battle: HTMLCanvasElement | null = null;
  let tick = 0;
  function drawPreview() {
    if (previewDirty || !sheet || !battle) {
      previewDirty = false;
      const t0 = performance.now();
      sheet = composeLook(look, body);
      battle = composeBattle(look, body);
      lookEditorStats.previewComposes++;
      lookEditorStats.previewMs += performance.now() - t0;
    }
    const { frame, flip } = PREVIEW[tick % PREVIEW.length];
    tick++;
    const f = body.frames[frame];
    const k = (LOOK_BATTLE as readonly string[]).indexOf(frame);
    const source = k >= 0 ? battle : sheet;
    const sx = k >= 0 ? k * LOOK_BATTLE_SHEET.cell : sheetSpot(frame as LookStandFrame | LookPose).x;
    const sy = k >= 0 ? 0 : sheetSpot(frame as LookStandFrame | LookPose).y;
    pg.clearRect(0, 0, PREVIEW_W, PREVIEW_H);
    pg.fillStyle = 'rgb(0 0 0 / 25%)';
    pg.beginPath();
    pg.ellipse(PREVIEW_FOOT.x, PREVIEW_FOOT.y, 9, 2.5, 0, 0, Math.PI * 2);
    pg.fill();
    const ax = flip ? f.w - f.ax : f.ax;
    pg.save();
    pg.translate(PREVIEW_FOOT.x - ax, PREVIEW_FOOT.y - f.ay);
    if (flip) {
      pg.translate(f.w, 0);
      pg.scale(-1, 1);
    }
    pg.drawImage(source, sx, sy, f.w, f.h, 0, 0, f.w, f.h);
    pg.restore();
  }
  drawPreview();
  const previewTimer = window.setInterval(() => {
    if (!document.hidden) drawPreview();
  }, PREVIEW_MS);

  // ── 단추 상태 ──
  function secondsLeft() {
    return Math.max(0, Math.ceil((savedAt + SAVE_GAP_MS - performance.now()) / 1000));
  }
  function refreshControls() {
    BOARDS.forEach((b, i) => tabButtons[i].classList.toggle('chosen', b.id === board));
    TOOLS.forEach((t, i) => {
      toolButtons[i].classList.toggle('chosen', t.id === tool);
      toolButtons[i].disabled = busy || (t.id === 'eraser' && !isHead());
    });
    undoButton.disabled = busy || !undo.length;
    redoButton.disabled = busy || !redo.length;
    copyButton.hidden = board !== 'hb' && board !== 'bb';
    copyButton.disabled = busy;
    swatches.forEach((s, n) => s.classList.toggle('on', n === color));
    bottomButtons.forEach((b, i) => b.classList.toggle('chosen', i === look.bottom));
    const wait = secondsLeft();
    saveButton.textContent = wait > 0 ? `저장 ${wait}` : '저장';
    saveButton.disabled = busy || wait > 0 || sameLook(look, original);
    cancelButton.disabled = busy;
    // 꾸민 것이 있으면 Esc로 닫지 않는다(취소 단추가 묻는다).
    modal.locked = busy || !sameLook(look, original);
  }
  const clockTimer = window.setInterval(() => {
    if (secondsLeft() > 0 || saveButton.textContent !== '저장') refreshControls();
  }, 1000);

  // ── 저장·취소 ──
  async function save() {
    if (busy || secondsLeft() > 0) return;
    const text = encodeLook(look);
    const checked = parseLook(text, body);
    if (!checked) {
      status.textContent = '저장하지 못했습니다';
      return;
    }
    busy = true;
    refreshControls();
    const result = await options.save(text);
    busy = false;
    if (typeof result === 'number') {
      savedAt = performance.now();
      options.saved(result, text, checked);
      close();
      return;
    }
    if (result === 'too fast') {
      savedAt = Math.max(savedAt, performance.now() - SAVE_GAP_MS + 10_000);
      status.textContent = '잠시 뒤에 다시 저장해 주세요';
    } else status.textContent = result === 'bad look' ? '저장하지 못했습니다' : '저장하지 못했습니다. 잠시 후 다시 해 주세요.';
    refreshControls();
  }

  function cancel() {
    leave(() => undefined);
  }

  /** 창을 닫고 then. 꾸민 것이 있으면 먼저 버릴지 묻는다. */
  function leave(then: () => void) {
    if (busy) return;
    if (sameLook(look, original)) {
      close();
      then();
      return;
    }
    const ask = new Modal(root, 'look-discard', '꾸민 것을 버릴까요?');
    ask.button('계속 꾸미기', () => undefined);
    ask.button('버리기', () => {
      queueMicrotask(() => {
        close();
        then();
      });
    }, true);
  }

  let closed = false;
  function close() {
    if (closed) return;
    closed = true;
    window.clearInterval(previewTimer);
    window.clearInterval(clockTimer);
    if (drawQueued) cancelAnimationFrame(drawQueued);
    window.removeEventListener('resize', layout);
    window.removeEventListener('keydown', onKey, true);
    modal.locked = false;
    modal.close();
  }
  modal.whenClosed(() => {
    if (!closed) {
      closed = true;
      window.clearInterval(previewTimer);
      window.clearInterval(clockTimer);
      window.removeEventListener('resize', layout);
      window.removeEventListener('keydown', onKey, true);
    }
    options.closed();
  });

  /** Ctrl+Z·Ctrl+Y(Ctrl+Shift+Z), Esc는 취소 단추와 같다(꾸민 것이 있으면 묻는다). 게임 키로 넘기지 않는다. */
  function onKey(e: KeyboardEvent) {
    if (document.querySelector('.modal.look-discard')) return;
    if (e.code === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      cancel();
      return;
    }
    if (!(e.ctrlKey || e.metaKey)) return;
    if (e.code === 'KeyZ') {
      e.preventDefault();
      e.stopPropagation();
      if (e.shiftKey) step(redo, undo);
      else step(undo, redo);
    } else if (e.code === 'KeyY') {
      e.preventDefault();
      e.stopPropagation();
      step(redo, undo);
    }
  }
  window.addEventListener('keydown', onKey, true);
  window.addEventListener('resize', layout);

  layout();
  refreshControls();
  return modal;
}

/** 단추 안 작은 그림: 서 있는 앞 장의 줄 y0부터 rows줄. 기본 캐릭터(y0 = 1)는 양옆 1칸씩 잘라 20칸 너비로 보인다. */
function thumb(button: HTMLElement, look: Look, y0: number, rows: number) {
  const view = composeFrameView(look, lookBody(), 'f-idle0');
  const c = element('', button, 'canvas') as HTMLCanvasElement;
  const x0 = y0 ? 1 : 0;
  c.width = FRAME_W - x0 * 2;
  c.height = rows;
  c.getContext('2d')!.putImageData(view.image, -x0, -y0);
}
