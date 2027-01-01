import './help.css';
import { element } from './dom';
import { sound } from '../sound/engine';
import { helpOf, type HelpId, type HelpText } from './helpText';

/**
 * 콘텐츠 '?' 단추와 설명 판(2026-12-05, 공유 노트 plan-help-1205.md). 글은 helpText.ts 한 파일이다.
 * 펫 창 ?(petPanel.ts)와 같은 동작이다: 누르면 그 창 바로 위에 설명 판이 뜨고(위가 모자라면 ? 단추 아래로 창 위에 겹침),
 * ?를 다시 누르거나 설명이나 바깥을 누르면 닫힌다. 판은 #hud에 하나만 두고 처음 누를 때 만들며 글만 바꿔 끼운다(매 프레임 일 없음).
 * 펫 창 ?와 이 판은 하나만 열린다(onOtherHelp·closeHelp).
 */

/** 글 id, 또는 누른 순간의 글 id를 주는 함수(모험 창 탭·인벤토리 큰 탭처럼 지금 보이는 것에 따라 글이 바뀌는 곳). null이면 아무것도 하지 않는다. */
export type HelpSource = HelpId | (() => HelpId | { id: HelpId; text: HelpText } | null);

/**
 * 단추 자리(help.css):
 * - corner: 가운데 창(.office, .modal)·모험 판의 오른쪽 위 구석
 * - fold: 늘 떠 있는 창의 접기(−/+)·닫기(×) 단추 왼쪽(펫 창 ?와 같은 자리)
 * - inline: 줄 안의 맨 뒤(I 창 탭 줄, 모험 맵 위 단추 줄, 트리 창 제목 줄)
 */
export type HelpPlace = 'corner' | 'fold' | 'inline';

let panel: HTMLElement | null = null;
let titleEl: HTMLElement | null = null;
/** 판 밑에 깔리는 투명한 막. 바깥을 눌러 닫을 때 그 누름이 아래의 지도나 창에 닿지 않는다 */
let shield: HTMLElement | null = null;
let bodyEl: HTMLElement | null = null;
let shownBy: HTMLButtonElement | null = null;
let shownId: HelpId | null = null;
let anchorEl: HTMLElement | null = null;
let watch = 0;
const others: (() => void)[] = [];

/** 이 판이 열릴 때 닫을 다른 설명 창(펫 창 ?) */
export function onOtherHelp(close: () => void) {
  others.push(close);
}

/** 설명 판이 열리고 닫힐 때 알린다(챕터 원정의 싸움이 그동안 멈춘다). 돌려준 것을 부르면 그만 듣는다 */
const watchers = new Set<(open: boolean) => void>();
export function watchHelp(told: (open: boolean) => void) {
  watchers.add(told);
  return () => void watchers.delete(told);
}

function hudRoot() {
  return document.getElementById('hud') ?? document.body;
}

function ensurePanel() {
  if (panel) return panel;
  const root = hudRoot();
  panel = element('help-panel', root);
  panel.hidden = true;
  shield = element('help-shield', root);
  shield.hidden = true;
  shield.addEventListener('click', () => closeHelp());
  const head = element('help-panel-title', panel);
  titleEl = document.createElement('span');
  // 제목 줄은 글이 길어 넘겨도 위에 붙어 있으므로 닫기도 늘 보인다. 누르면 판의 누름이 닫는다
  const shut = document.createElement('button');
  shut.type = 'button';
  shut.className = 'help-shut';
  shut.tabIndex = -1;
  shut.textContent = '×';
  shut.setAttribute('aria-label', '설명 닫기');
  shut.addEventListener('pointerdown', (e) => e.preventDefault());
  head.append(titleEl, shut);
  bodyEl = element('help-panel-body', panel);
  // 휴대폰에서는 설명이 ? 단추를 덮을 수 있어 설명을 눌러도 닫힌다(펫 창 ?와 같음).
  panel.addEventListener('click', () => closeHelp());
  window.addEventListener('resize', () => {
    if (!panel || panel.hidden || !shownBy || !anchorEl) return;
    if (!anchorEl.getClientRects().length) return closeHelp(true);
    place(panel, shownBy.isConnected ? shownBy : anchorEl, anchorEl);
  });
  document.addEventListener(
    'pointerdown',
    (e) => {
      if (!panel || panel.hidden) return;
      const target = e.target instanceof Element ? e.target : null;
      if (target && (panel.contains(target) || target === shield || target.closest('.help-btn'))) return;
      closeHelp();
    },
    true,
  );
  // Esc는 설명 판만 먼저 닫는다(창은 그대로).
  document.addEventListener(
    'keydown',
    (e) => {
      if (e.key !== 'Escape' || !panel || panel.hidden) return;
      e.stopPropagation();
      e.preventDefault();
      closeHelp();
    },
    true,
  );
  return panel;
}

/** 설명 판을 닫는다. 열려 있지 않으면 아무것도 하지 않는다. */
export function closeHelp(quiet = false) {
  if (!panel || panel.hidden) return;
  panel.hidden = true;
  shield!.hidden = true;
  for (const told of watchers) told(false);
  shownBy = null;
  shownId = null;
  anchorEl = null;
  window.clearInterval(watch);
  watch = 0;
  if (!quiet) sound.play('ui_close');
}

/** 그 단추로 연 설명이 떠 있으면 닫는다(미니맵 맵이 바뀔 때 등). */
export function closeHelpFrom(button: HTMLElement) {
  if (shownBy === button) closeHelp(true);
}

function place(p: HTMLElement, button: HTMLElement, anchor: HTMLElement) {
  const hud = hudRoot().getBoundingClientRect();
  const at = anchor.getBoundingClientRect();
  const by = button.getBoundingClientRect();
  p.style.maxHeight = `${Math.max(120, hud.height - 16)}px`;
  const w = p.offsetWidth;
  const h = p.offsetHeight;
  // 가로: 창 오른쪽 끝에 맞추고 화면 안으로
  const left = Math.min(Math.max(8, at.right - hud.left - w), Math.max(8, hud.width - w - 8));
  // 세로: 창 바로 위. 위가 모자라면 ? 단추 아래로 창 위에 겹치고, 화면 안에 다 들어오게
  let top = at.top - hud.top - 10 - h;
  if (top < 8) top = Math.min(Math.max(8, by.bottom - hud.top + 6), Math.max(8, hud.height - 8 - h));
  p.style.left = `${Math.round(left)}px`;
  p.style.top = `${Math.round(top)}px`;
}

/** 설명 위에 두는 단추 하나. 설명이 길어도 찾을 수 있게 맨 위에 둔다 */
export interface HelpMore {
  text: string;
  run: () => void;
}

function open(button: HTMLButtonElement, id: HelpId, anchor: HTMLElement, more?: HelpMore, text = helpOf(id)) {
  const p = ensurePanel();
  for (const close of others) close();
  titleEl!.textContent = text.title;
  bodyEl!.replaceChildren(
    ...text.lines.map((line) => {
      const row = document.createElement('p');
      row.textContent = line;
      return row;
    }),
  );
  if (more) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'help-more';
    b.textContent = more.text;
    // 누른 것이 판까지 올라가 판도 함께 닫힌다
    b.addEventListener('click', more.run);
    bodyEl!.prepend(b);
  }
  const wasHidden = p.hidden;
  p.hidden = false;
  shield!.hidden = false;
  for (const told of watchers) told(true);
  p.scrollTop = 0;
  place(p, button, anchor);
  shownBy = button;
  shownId = id;
  anchorEl = anchor;
  if (wasHidden) sound.play('ui_open');
  // 창이 닫히거나 지워지면(Esc, 걸어 나감, 맵 옮김) 설명도 닫는다. 열려 있는 동안만 0.3초마다 본다.
  if (!watch) {
    watch = window.setInterval(() => {
      if (!anchorEl || !anchorEl.isConnected || anchorEl.getClientRects().length === 0) closeHelp(true);
    }, 300);
  }
}

/**
 * '?' 단추를 parent 끝에 단다. anchor는 설명 판 자리를 잴 창(없으면 parent).
 * 눌러도 초점을 가져가지 않아 Space(점프)·Enter(채팅)가 단추를 다시 누르지 않는다(접기 단추와 같음).
 */
export function helpButton(parent: HTMLElement, source: HelpSource, { place: at = 'corner', anchor, more }: { place?: HelpPlace; anchor?: HTMLElement; more?: HelpMore } = {}) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = `help-btn help-${at}`;
  button.tabIndex = -1;
  button.textContent = '?';
  button.setAttribute('aria-label', '설명');
  button.addEventListener('pointerdown', (e) => e.preventDefault());
  button.addEventListener('click', (e) => {
    // 접힌 제목 줄·창 바깥 누름으로 넘기지 않는다.
    e.stopPropagation();
    const topic = typeof source === 'function' ? source() : source;
    if (!topic) return;
    const id = typeof topic === 'string' ? topic : topic.id;
    const target = anchor ?? parent;
    // 같은 단추(다시 그려 새로 만든 같은 자리 단추 포함)를 다시 누르면 닫는다.
    if (panel && !panel.hidden && (shownBy === button || (shownId === id && anchorEl === target))) {
      closeHelp();
      return;
    }
    open(button, id, target, more, typeof topic === 'string' ? undefined : topic.text);
  });
  parent.append(button);
  return button;
}
