import { popLevel } from './levelUpAnim';
import { element } from './dom';
import { paintTitleChip } from './title/chip';
import { TILE_H, TILE_W } from '../config';

const BUBBLE_MS = 4000;
/** 이름표 반짝임 띠 한 바퀴(style.css title-shine 4초) */
const SHINE_S = 4;

/** 반짝임 시작을 사람마다 엇갈리게 하는 0~4초(id 해시 FNV-1a, 끝 글자만 다른 id도 흩어지게 한 번 더 섞음. 제가 정한 것) */
function shineDelay(id: string) {
  let hash = 0x811c9dc5;
  for (let i = 0; i < id.length; i++) hash = Math.imul(hash ^ id.charCodeAt(i), 0x01000193);
  hash = Math.imul(hash ^ (hash >>> 15), 0x2c1b3c6d);
  hash ^= hash >>> 12;
  return ((hash >>> 0) % (SHINE_S * 100)) / 100;
}

/** npc: 건물 안 NPC 이름표(2026-11-28, 플레이어 이름표와 같은 모양에 글자만 연노랑) */
export type TagKind = 'player' | 'portal' | 'sign' | 'ticker' | 'plate' | 'npc' | 'post' | 'trail' | 'lot';

/**
 * 이름이 보이는 거리(칸, 2026-12-28 "멀리 있는 사람과 장소의 이름은 숨기고 가까이 가거나 가리키면 보인다"). 거리는 제가 정한 것.
 * 말풍선과 떠오르는 글자는 멀어도 보인다. 시세판과 길 끝 이름(way-, 스스로 가까운 것만 화면 안에 붙듦)은 늘 보인다.
 */
const NAME_RANGE: Record<TagKind, number> = { player: 8, npc: 6, portal: 10, sign: 8, post: 10, plate: 6, lot: 7, trail: Infinity, ticker: Infinity };
/** 가리킨 것으로 치는 자리: 이름표 자리에서 옆으로, 위로, 아래로(월드 px) */
const POINT = { side: 20, up: 16, down: 60 };

/** NPC 이름표 위 표시: 하트, 흐린 하트(때가 아님), 부탁 꾸러미 */
export type TagMark = 'heart' | 'wait' | 'favor';

/** 표시 그림(9×8). k 테두리, p 분홍, l 밝은 분홍, w 흰 점, b 갈색, t 밝은 갈색, r 끈 */
const MARK_COLORS: Record<string, string> = { k: '#1b120d', p: '#e8507e', l: '#ff8fae', w: '#ffffff', b: '#a9713c', t: '#d9a566', r: '#f2cf6a' };
const HEART_MARK = [
  '.kk...kk.',
  'kllk.kppk',
  'klwlkpppk',
  'klppppppk',
  '.kpppppk.',
  '..kpppk..',
  '...kpk...',
  '....k....',
];
const FAVOR_MARK = [
  '..kk.kk..',
  '.krrkrrk.',
  'kkkkrkkkk',
  'kttkrkttk',
  'kkkkrkkkk',
  'kbbkrkbbk',
  'kbbkrkbbk',
  'kkkkkkkkk',
];

/** 캔버스에 표시 그림을 그린다(이름표 위, 도감의 오늘 부탁 줄) */
export function paintTagMark(icon: HTMLCanvasElement, mark: TagMark) {
  icon.className = mark === 'wait' ? 'npc-mark npc-mark-wait' : 'npc-mark';
  icon.dataset.mark = mark;
  icon.width = 9;
  icon.height = 8;
  const g = icon.getContext('2d')!;
  (mark === 'favor' ? FAVOR_MARK : HEART_MARK).forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const color = MARK_COLORS[row[x]];
      if (!color) continue;
      g.fillStyle = color;
      g.fillRect(x, y, 1, 1);
    }
  });
}

/** 이름표 말고 옆에 따로 단 이름(남의 펫). x는 왼쪽 끝, y는 가운데(화면 px). owner는 주인의 이름표 id */
export interface SideName {
  owner: string;
  text: string;
  x: number;
  y: number;
  hide: (hidden: boolean) => void;
}

/** 휴대폰의 화면 돌리기 단추(ui/phoneMenu.css .pm-turn)가 누르는 자리: 가운데에서 옆으로, 화면 위에서 아래로(px) */
const TURN_SIDE = 32;
const TURN_BOTTOM = 60;

/** 화면 끝에서 잘리지 않게 안으로 미는 이름: 문, 포탈, 장소. 화면 끝에서 띄우는 만큼과, 고리가 다 나갔다고 보는 거리(px) */
const EDGED: ReadonlySet<TagKind> = new Set<TagKind>(['portal', 'sign', 'post']);
const EDGE_GAP = 4;
const EDGE_OUT = 24;

/** 이름끼리 이만큼은 떨어져야 읽힌다(px) */
const NAME_GAP = 3;

/** 글 한 줄의 폭 어림(px): 글자 사이 한 점까지 포함 */
function lineWidth(line: string) {
  let n = 0;
  for (let i = 0; i < line.length; i++) n += line.charCodeAt(i) >= 0x1100 ? 13 : 9;
  return n;
}

/** 이름표의 크기 어림(px). 레벨, 칭호 줄, 체력과 작업 막대까지 친다. 글이 비면 폭 0. 배치를 읽지 않는다. */
function nameSize(tag: Tag) {
  const lines = tag.label.childElementCount && tag.kind === 'post' ? [...tag.label.children].map((el) => el.textContent ?? '') : [tag.label.textContent ?? ''];
  let w = 0;
  for (const line of lines) w = Math.max(w, lineWidth(line));
  let h = lines.length * (tag.kind === 'post' ? 22 : 16);
  if (tag.level && !tag.level.hidden) w += 6;
  if (tag.title && !tag.title.hidden) {
    w = Math.max(w, lineWidth(tag.title.textContent ?? '') + 24);
    h += 20;
  }
  if (tag.hp && !tag.hp.parentElement!.hidden) h += 8;
  if (tag.progress && !tag.progress.parentElement!.hidden) h += 8;
  return { w, h };
}

interface Tag {
  root: HTMLElement;
  /** 이름 줄 */
  label: HTMLElement;
  /** 플레이어 이름표의 이름 줄. 악업에 따라 빨개진다. */
  name: HTMLElement | null;
  wanted: HTMLElement | null;
  bubble: HTMLElement;
  /** 말풍선의 크기(말할 때 한 번 잰다)와, 화면 안으로 민 만큼(px) */
  said?: { w: number; h: number };
  slide?: number;
  level: HTMLElement | null;
  hp: HTMLElement | null;
  progress: HTMLElement | null;
  /** 이름 바로 위 칭호 줄(2026-11-28). 칭호가 생길 때 처음 만든다. */
  title: HTMLElement | null;
  /** 칭호 줄에 지금 그린 것(id|이름|갑부). 같으면 DOM을 고치지 않는다. */
  titleKey: string;
  timer: number;
  kind: TagKind;
  /** 화면 자리(정수 px, 도트 글자가 번지지 않게)와 DOM에 쓴 자리 */
  x: number;
  y: number;
  at: string;
  rise?: number;
  /** 화면 위 가운데의 단추에 닿는 동안 이보다 위로 올라가지 않는다(화면 px) */
  floor?: number;
  /** 화면 밖으로 잘리지 않게 옆으로 민 만큼과, 그 셈에 쓰는 글의 반 폭(px). 문과 장소의 이름만 */
  nudge: number;
  half: number;
  /** 멀어서 이름을 숨김 */
  far: boolean;
  /** 가까울수록 앞(z-index) */
  front: number;
  /** 다른 까닭으로 통째로 숨김(setHidden) */
  gone: boolean;
  /** 자리 점 아래로 늘어지는 이름표(hang) */
  hung: boolean;
  anyRange: boolean;
}

/** 플레이어마다 단 칭호 id와 갑부(이름표를 새로 만들 때도 쓴다) */
interface TitleState {
  title: string | null;
  rich: boolean;
}

/**
 * 맵에 붙은 글자(사람·NPC·포탈·건물 이름표, 머리 위 말풍선, 펫 이름표·말풍선)를 담는 층.
 * 2026-12-06 PM이 정함: 맵 위 이름표는 미니맵·창·아래 막대·단추 같은 화면 판보다 아래에 그린다.
 * #hud 맨 앞 자식이고 z-index -1(style.css .map-tags)이라 #hud의 다른 모든 것 아래, 게임 화면 위다. 처음 부를 때 만든다.
 * #hud.ui-hidden(U)은 #hud 바로 아래 자식을 숨기므로 이 층도 예전 이름표처럼 같이 숨는다.
 */
export function mapTagLayer(hud: HTMLElement): HTMLElement {
  let layer = hud.querySelector<HTMLElement>(':scope > .map-tags');
  if (!layer) {
    layer = document.createElement('div');
    layer.className = 'map-tags';
    hud.prepend(layer);
  }
  return layer;
}

/** 캐릭터 머리 위에 뜨는 닉네임과 말풍선, 포탈과 건물의 이름표 */
export class NameTags {
  private readonly tags = new Map<string, Tag>();
  /** 플레이어 id → 악업(현상범 명단). 이름표를 새로 만들 때도 쓴다. */
  private karma: ReadonlyMap<string, number> = new Map();
  /** 플레이어 id → 단 칭호. 사람 수만큼만 쌓인다. */
  private readonly titles = new Map<string, TitleState>();
  /** 칭호 id → 이름(칭호 표, main.ts가 넣음). 모르는 id면 null */
  titleName: (id: string) => string | null = () => null;

  /** 화면 폭(px). 말할 때 잰다 */
  private width = innerWidth;

  constructor(private readonly parent: HTMLElement) {}

  add(id: string, nickname: string, kind: TagKind = 'player') {
    if (this.tags.has(id)) return;
    const isPlayer = kind === 'player';
    const root = element('player-tag', this.parent);
    const bubble = element('bubble', root);
    bubble.hidden = true;
    const name = element(isPlayer ? 'player-name' : `player-name ${kind}-name`, root);
    const level = isPlayer ? element('player-level', name, 'span') : null;
    name.append(nickname);
    const wanted = isPlayer ? element('player-wanted', name, 'span') : null;
    if (wanted) wanted.textContent = ' (현상범)';
    const hp = isPlayer ? element('player-hp-fill', element('player-hp', root)) : null;
    const progress = isPlayer ? element('player-work-fill', element('player-work', root)) : null;
    if (progress) progress.parentElement!.hidden = true;
    const tag = { root, label: name, name: isPlayer ? name : null, wanted, bubble, level, hp, progress, title: null, titleKey: '', timer: 0, kind, x: 0, y: 0, at: '', nudge: 0, half: 0, far: false, front: 0, gone: false, hung: false, anyRange: false };
    this.tags.set(id, tag);
    this.paintKarma(id, tag);
    if (isPlayer) this.paintTitle(id, tag, this.titles.get(id));
    // 거리를 재기 전에는 숨겨 둔다(맵에 들어설 때 모두 번쩍 보이지 않게).
    if (Number.isFinite(NAME_RANGE[kind]) && !id.startsWith('way-')) this.setFar(tag, true);
  }

  private setFar(tag: Tag, far: boolean) {
    if (tag.far === far) return;
    tag.far = far;
    tag.root.classList.toggle('far', far);
    this.move(tag);
  }

  /**
   * 가까운 사람과 장소의 이름만 보이고, 겹치면 가까운 것을 앞에 둔다. GameScene이 1초에 다섯 번 부른다(배치를 읽지 않고, 바뀐 것만 DOM을 고침).
   * me는 내 id, pointer는 가리킨 화면 자리(없으면 null), sides는 따로 단 이름(남의 펫): 주인의 이름이 보일 때만, 다른 이름에 닿지 않으면 보인다.
   */
  range(me: string, zoom: number, pointer: { x: number; y: number } | null, sides: readonly SideName[] = []) {
    const mine = this.tags.get(me);
    if (!mine) return;
    const own = nameSize(mine);
    const turnable = this.parent.parentElement?.matches('.phone-menu.can-turn') ?? false;
    const near: { tag: Tag; rank: number }[] = [];
    for (const [id, tag] of this.tags) {
      if (tag.gone) {
        // 원정 동료는 이름을 숨겨도 말풍선은 보인다. 내 칭호까지 겹치는 만큼만 올린다.
        if (!tag.bubble.hidden && !mine.gone) {
          const { w, h } = nameSize(mine);
          const bottom = tag.y - nameSize(tag).h - 10;
          // 말풍선 최대 폭 240px, 네 줄 높이와 테두리까지 약 80px.
          const overlap = Math.abs(tag.x - mine.x) < w / 2 + 120 && bottom - 80 < mine.y;
          const lift = overlap ? Math.max(0, bottom - (mine.y - h) + 8) : 0;
          const offset = lift ? `${lift}px` : '';
          if (tag.bubble.style.bottom !== offset) tag.bubble.style.bottom = offset;
        }
        continue;
      }
      if (tag !== mine && !tag.bubble.hidden) this.clearMine(tag, mine, own);
      const dx = (tag.x - mine.x) / zoom / (TILE_W / 2);
      const dy = (tag.y - mine.y) / zoom / (TILE_H / 2);
      const tiles = Math.max(Math.abs(dx + dy), Math.abs(dy - dx)) / 2;
      const pointed =
        pointer !== null &&
        Math.abs(pointer.x - tag.x) < POINT.side * zoom &&
        pointer.y > tag.y - POINT.up * zoom &&
        pointer.y < tag.y + POINT.down * zoom;
      const always = tag === mine || id.startsWith('way-');
      const far = !always && !tag.anyRange && !pointed && tiles > NAME_RANGE[tag.kind];
      // 나, 가리킨 것, 포탈, 그다음은 가까운 차례
      if (far) this.setFar(tag, true);
      else near.push({ tag, rank: always ? -3 : pointed ? -2 : tag.kind === 'portal' ? tiles / 100 - 1 : tiles });
      const front = pointed || tag === mine ? 200 : Math.max(0, 100 - Math.round(tiles * 2));
      if (front !== tag.front) {
        tag.front = front;
        if (tag.bubble.hidden) tag.root.style.zIndex = String(front);
      }
    }
    // 바탕이 없는 글자라 겹치면 둘 다 못 읽는다. 앞의 이름에 닿는 뒤의 이름은 숨긴다. 크기는 글자 수로 어림한다(배치를 읽지 않음).
    near.sort((a, b) => a.rank - b.rank);
    const taken: { x0: number; x1: number; y0: number; y1: number }[] = [];
    const covered = (b: { x0: number; x1: number; y0: number; y1: number }) => taken.some((o) => o.x0 < b.x1 + NAME_GAP && b.x0 < o.x1 + NAME_GAP && o.y0 < b.y1 + NAME_GAP && b.y0 < o.y1 + NAME_GAP);
    for (const { tag, rank } of near) {
      const { w, h } = tag === mine ? own : nameSize(tag);
      if (!w) {
        this.setFar(tag, false);
        continue;
      }
      if (EDGED.has(tag.kind) && tag.half !== w / 2) {
        tag.half = w / 2;
        this.move(tag);
      }
      // 자리가 화면 밖으로 다 나갔으면 잘린 이름 대신 숨긴다
      if (tag.half && (tag.x < -EDGE_OUT || tag.x > innerWidth + EDGE_OUT)) {
        this.setFar(tag, true);
        continue;
      }
      const x = tag.x + tag.nudge;
      let top = tag.hung ? tag.y : tag.y - h;
      if (tag.kind === 'portal') {
        // 도착 칸에서 고리의 이름이 내 머리나 이름표를 덮지 않게 한다.
        const nearHead = Math.abs(x - mine.x) < (w + own.w) / 2 + NAME_GAP && top < mine.y + 38 * zoom;
        const rise = nearHead ? Math.max(0, tag.y - mine.y + own.h + NAME_GAP + 2) : 0;
        const floor = turnable && !rise && Math.abs(x - innerWidth / 2) < w / 2 + TURN_SIDE ? TURN_BOTTOM + h : undefined;
        if (rise !== (tag.rise ?? 0) || floor !== tag.floor) {
          tag.rise = rise;
          tag.floor = floor;
          this.move(tag);
        }
        top -= this.lifted(tag);
      }
      const box = { x0: x - w / 2, x1: x + w / 2, y0: top, y1: top + h };
      const hit = rank > -1 && covered(box);
      this.setFar(tag, hit);
      if (!hit) taken.push(box);
    }
    for (const side of sides) {
      const owner = this.tags.get(side.owner);
      const box = { x0: side.x, x1: side.x + lineWidth(side.text), y0: side.y - 8, y1: side.y + 8 };
      const hidden = !owner || owner.gone || owner.far || covered(box);
      side.hide(hidden);
      if (!hidden) taken.push(box);
    }
  }

  /** 말풍선이 내 이름표나 내 말풍선을 덮으면 그 위로 올린다 */
  private clearMine(tag: Tag, mine: Tag, own: { w: number; h: number }) {
    const { w, h } = tag.said!;
    const talk = mine.bubble.hidden ? undefined : mine.said;
    const bottom = tag.y - this.lifted(tag) - nameSize(tag).h - 8;
    const top = mine.y - own.h - (talk ? talk.h + 8 : 0);
    const over = !mine.gone && Math.abs(tag.x + (tag.slide ?? 0) - mine.x) < (w + Math.max(own.w, talk?.w ?? 0)) / 2 && bottom > top && bottom - h < mine.y;
    const offset = over ? `${Math.round(bottom - top + 10)}px` : '';
    if (tag.bubble.style.bottom !== offset) tag.bubble.style.bottom = offset;
  }

  /** 맵을 넘어가느라 화면이 어두운 동안 이름표와 말풍선을 모두 감춘다 */
  veil(on: boolean) {
    this.parent.classList.toggle('veil', on);
  }

  /** 체력 막대를 숨긴다(부재 중 친구 이름표, 2026-12-04). 이름·칭호는 그대로다. */
  hideHp(id: string) {
    const bar = this.tags.get(id)?.hp?.parentElement;
    if (bar) bar.hidden = true;
  }

  /** 단 칭호와 갑부를 이름 위 한 줄에 쓴다("명장 · 갑부"). 글이 그대로면 DOM을 고치지 않는다. */
  setTitle(id: string, title: string | null, rich: boolean) {
    const state = this.titles.get(id);
    if (state && state.title === title && state.rich === rich) return;
    this.titles.set(id, { title, rich });
    const tag = this.tags.get(id);
    if (tag?.name) this.paintTitle(id, tag, { title, rich });
  }

  /** 칭호 이름 표를 늦게 받았을 때 이름표 칭호 줄을 다시 쓴다. */
  repaintTitles() {
    for (const [id, tag] of this.tags) if (tag.name) this.paintTitle(id, tag, this.titles.get(id));
  }

  /**
   * 칭호 칸(2026-11-28 칭호 꾸밈, title-look.md 3절): [등급 아이콘][등급색 글자](+ · [금화][갑부]).
   * 윗등급은 반짝임 띠가 지나가고, 시작은 사람마다 엇갈린다(id 해시). 칭호·갑부가 그대로면 DOM을 고치지 않는다.
   */
  private paintTitle(id: string, tag: Tag, state: TitleState | undefined) {
    const title = state?.title ?? null;
    const name = title ? this.titleName(title) : null;
    const rich = state?.rich ?? false;
    const key = name || rich ? `${title}|${name}|${rich}` : '';
    if (key === tag.titleKey) return;
    tag.titleKey = key;
    if (!tag.title && tag.name) {
      tag.title = element('player-title', tag.root);
      tag.title.style.setProperty('--shine-delay', `${-shineDelay(id)}s`);
      tag.root.insertBefore(tag.title, tag.name);
    }
    if (!tag.title) return;
    paintTitleChip(tag.title, 'player-title', { id: title, name, rich }, true);
    tag.title.hidden = key === '';
  }

  /** 현상범 명단이 바뀌면 이름 색과 "(현상범)"을 다시 칠한다(2026-11-12 사용자 요청). */
  setKarma(karma: ReadonlyMap<string, number>) {
    this.karma = karma;
    for (const [id, tag] of this.tags) this.paintKarma(id, tag);
  }

  private paintKarma(id: string, { name, wanted }: Tag) {
    if (!name || !wanted) return;
    const karma = this.karma.get(id) ?? 0;
    for (let k = 1; k <= 5; k++) name.classList.toggle(`karma-${k}`, k === karma);
    wanted.hidden = karma === 0;
  }

  /**
   * 포탈 이름표를 두 줄로 쓴다(모험 입구 맵 지역 포탈, 2026-11-18 디자인 세션 시안). 이길 확률 색은 없앴다(2026-11-18 사용자).
   * 글이 그대로면 DOM을 고치지 않는다.
   */
  setLines(id: string, first: string, second: string) {
    const label = this.tags.get(id)?.label;
    if (!label) return;
    const key = `${first}|${second}`;
    if (label.dataset.lines === key) return;
    label.dataset.lines = key;
    label.replaceChildren();
    element('', label, 'span').textContent = first;
    element('portal-line2', label, 'span').textContent = second;
  }

  /** 플레이어 이름표의 닉네임(남의 펫 돌보기 창의 주인 이름). 없으면 null */
  nameOf(id: string) {
    const name = this.tags.get(id)?.name;
    const text = name && [...name.childNodes].find((node) => node.nodeType === Node.TEXT_NODE);
    return text ? text.textContent : null;
  }

  /** 플레이어 이름표의 닉네임을 바꾼다(닉네임 변경권, 2026-11-13). 같으면 그대로 둔다. */
  setName(id: string, nickname: string) {
    const name = this.tags.get(id)?.name;
    const text = name && [...name.childNodes].find((node) => node.nodeType === Node.TEXT_NODE);
    if (text && text.textContent !== nickname) text.textContent = nickname;
  }

  /** 모험 전투 중인 사람의 이름표 위에 작은 도트 칼을 띄운다(2026-11-17, 시안 6×5 2배). 처음 켤 때 한 번 그린다. */
  setFighting(id: string, on: boolean) {
    const tag = this.tags.get(id);
    if (!tag?.name) return;
    let sword = tag.root.querySelector<HTMLCanvasElement>('.player-fight');
    if (!sword && on) {
      // 6×5 칼에 검은 테두리 1칸을 둘러 8×7로 그린다(풀밭 위에서도 보이게).
      sword = document.createElement('canvas');
      sword.className = 'player-fight';
      sword.width = 8;
      sword.height = 7;
      const g = sword.getContext('2d')!;
      const pixels: [number, number, string][] = [
        [5, 0, '#e8eef4'],
        [4, 1, '#e8eef4'],
        [3, 2, '#e8eef4'],
        [2, 3, '#f2cf6a'],
        [1, 2, '#f2cf6a'],
        [3, 4, '#f2cf6a'],
        [1, 4, '#8a5a3c'],
        [0, 4, '#5a3a24'],
      ];
      g.fillStyle = '#1b120d';
      for (const [x, y] of pixels) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (!dx !== !dy) g.fillRect(x + 1 + dx, y + 1 + dy, 1, 1);
      for (const [x, y, c] of pixels) {
        g.fillStyle = c;
        g.fillRect(x + 1, y + 1, 1, 1);
      }
      tag.root.prepend(sword);
    }
    if (sword) sword.hidden = !on;
  }

  /**
   * NPC 이름표 위의 작은 표시(2026-12-24): 하트(볼 장면이 있음), 흐린 하트(때가 아님), 꾸러미(오늘 부탁한 사람). null이면 지운다.
   * 9×8 도트를 2배로 보인다. 바뀔 때만 DOM을 고치고, 이름표가 아직 없으면 아무것도 하지 않는다(부르는 쪽이 가끔 다시 부름).
   */
  setMark(id: string, mark: TagMark | null) {
    const tag = this.tags.get(id);
    if (!tag) return;
    let icon = tag.root.querySelector<HTMLCanvasElement>('.npc-mark');
    const now = icon && !icon.hidden ? icon.dataset.mark : undefined;
    if ((mark ?? undefined) === now) return;
    if (!mark) {
      if (icon) icon.hidden = true;
      return;
    }
    if (!icon) {
      icon = document.createElement('canvas');
      // 이름 바로 위에 둔다(말풍선은 그 위)
      tag.root.insertBefore(icon, tag.label);
    }
    icon.hidden = false;
    paintTagMark(icon, mark);
  }

  /** 이름 줄 내용을 바꾼다. 거래소 시세판이 가격이 바뀔 때 쓴다. */
  setLabel(id: string, ...nodes: (Node | string)[]) {
    this.tags.get(id)?.label.replaceChildren(...nodes);
  }

  /** 이름표 레벨 글. run이면 모험 판 레벨(연보라 .adv-run, 2026-11-18). 글이 비면 레벨 칸을 숨긴다. */
  setLevel(id: string, text: string, run = false) {
    const label = this.tags.get(id)?.level;
    if (!label) return;
    if (label.textContent !== text) label.textContent = text;
    label.classList.toggle('adv-run', run);
    label.hidden = text === '';
  }

  /** 레벨 업 때 레벨 글을 튀어 오르게 한다(정보 칸 숫자와 같은 CSS .lv-pop, levelUpAnim.ts). */
  popLevel(id: string) {
    const label = this.tags.get(id)?.level;
    if (label) popLevel(label);
  }

  setHp(id: string, hp: number, max: number) {
    const bar = this.tags.get(id)?.hp;
    if (bar) bar.style.width = `${Math.min(hp / max, 1) * 100}%`;
  }

  /** 작업 진행도(0~1)를 표시한다. null이면 숨긴다. */
  setProgress(id: string, ratio: number | null) {
    const bar = this.tags.get(id)?.progress;
    if (!bar) return;
    bar.parentElement!.hidden = ratio === null;
    if (ratio !== null) bar.style.width = `${Math.min(ratio, 1) * 100}%`;
  }

  /** 화면 좌표 (x, y) 위로 옮긴다. */
  place(id: string, x: number, y: number) {
    const tag = this.tags.get(id);
    if (!tag) return;
    tag.x = Math.round(x);
    tag.y = Math.round(y);
    // 숨은 이름은 자리를 셈만 해 두고 DOM은 다시 보일 때 고친다.
    if (!tag.far || !tag.bubble.hidden) this.move(tag);
  }

  private move(tag: Tag) {
    if (!tag.bubble.hidden && !tag.gone) {
      // 이름은 제자리에 두고 말풍선만 화면 안으로 민다. 꼬리는 사람 쪽에 남는다(style.css)
      const half = tag.said!.w / 2 + 6;
      const slide = Math.round(Math.max(half - tag.x, Math.min(0, this.width - half - tag.x)));
      if (slide !== (tag.slide ?? 0)) {
        tag.slide = slide;
        tag.bubble.style.setProperty('--slide', `${slide}px`);
      }
    }
    const clamp = tag.gone && !tag.bubble.hidden;
    if (tag.half) {
      const half = Math.ceil(tag.half) + EDGE_GAP;
      tag.nudge = Math.max(half - tag.x, Math.min(0, innerWidth - half - tag.x));
    }
    const x = tag.x + tag.nudge;
    const y = tag.y - this.lifted(tag);
    const at = `${x},${y}${clamp ? 'b' : ''}`;
    if (at === tag.at) return;
    tag.at = at;
    // 동료의 말풍선만 화면 안으로 당긴다. 폭은 CSS에서 정해 배치를 읽지 않는다.
    tag.root.style.left = clamp
      ? `clamp(var(--bubble-edge, 0px), ${tag.x}px, 100% - var(--bubble-edge, 0px))`
      : `${x}px`;
    tag.root.style.top = `${y}px`;
  }

  /** 제자리에서 올린 만큼(px). 단추 아래로 내렸으면 음수 */
  private lifted(tag: Tag) {
    if (tag.floor !== undefined && tag.y > 0 && tag.y < tag.floor) return tag.y - tag.floor;
    return tag.rise ?? 0;
  }

  rise(id: string) {
    const tag = this.tags.get(id);
    return tag ? this.lifted(tag) : 0;
  }

  /** 화면 안에 머물게 옆으로 민 만큼(px) */
  nudged(id: string) {
    return this.tags.get(id)?.nudge ?? 0;
  }

  /** 화면 점 (x, y)가 지금 보이는 이 이름표 위인지 */
  hit(id: string, x: number, y: number) {
    const tag = this.tags.get(id);
    if (!tag || tag.far || tag.gone) return false;
    const { w, h } = this.size(id);
    const bottom = tag.y - this.lifted(tag) + (tag.hung ? h : 0);
    return w > 0 && Math.abs(x - tag.x - tag.nudge) < w / 2 + 6 && y < bottom + 6 && y > bottom - h - 6;
  }

  /** 머리 위 말풍선. ms가 지나면 숨는다(NPC 말은 npcs.ts npcBubbleMs). */
  say(id: string, text: string, ms = BUBBLE_MS) {
    const tag = this.tags.get(id);
    if (!tag) return;
    tag.bubble.textContent = text;
    tag.bubble.hidden = false;
    this.width = this.parent.clientWidth || innerWidth;
    tag.said = { w: tag.bubble.offsetWidth, h: tag.bubble.offsetHeight };
    tag.root.style.zIndex = '300';
    this.move(tag);
    window.clearTimeout(tag.timer);
    tag.timer = window.setTimeout(() => {
      tag.bubble.hidden = true;
      tag.root.style.zIndex = String(tag.front);
      tag.bubble.style.bottom = '';
      if (tag.gone) this.move(tag);
    }, ms);
  }

  /** 머리 위로 글자가 떠올랐다가 사라진다. */
  float(id: string, text: string, kind: 'damage' | 'dodge' | 'heal') {
    const tag = this.tags.get(id);
    if (!tag) return;
    const label = element(`float-text ${kind}`, tag.root);
    label.textContent = text;
    label.addEventListener('animationend', () => label.remove());
  }

  /** 전쟁터에서 빛 밖에 있는 사람의 이름표를 숨긴다. */
  /** 전쟁터 손전등 빛 밖의 사람: 이름표를 흐리게 한다(2026-11-18, 에이전트가 정함). 바뀔 때만 DOM을 고친다. */
  setDim(id: string, dim: boolean) {
    const root = this.tags.get(id)?.root;
    if (!root || root.classList.contains('dim') === dim) return;
    root.classList.toggle('dim', dim);
  }

  /** 이름표 위 가운데를 자리 점에 둔다(아래로 늘어짐, 광장 트리 밑 이름표, 2026-12-06). 기본은 아래 가운데. */
  hang(id: string) {
    const tag = this.tags.get(id);
    if (!tag) return;
    tag.hung = true;
    tag.root.classList.add('hang');
  }

  /** 거리로는 숨기지 않는다: 보이는 거리를 부른 쪽이 setHidden으로 정하는 건물 이름표(지붕 위라 화면 거리가 실제보다 멀다). 겹치면 전처럼 숨는다. */
  ignoreRange(id: string) {
    const tag = this.tags.get(id);
    if (tag) tag.anyRange = true;
  }

  /** 과수원의 내 땅: 금빛 이름이고 멀어도 보인다. */
  setMine(id: string, mine: boolean) {
    const tag = this.tags.get(id);
    if (!tag || tag.kind !== 'lot') return;
    tag.anyRange = mine;
    tag.label.classList.toggle('mine', mine);
  }

  setHidden(id: string, hidden: boolean) {
    const tag = this.tags.get(id);
    if (!tag || tag.gone === hidden) return;
    tag.gone = hidden;
    if (!tag.bubble.hidden) this.move(tag);
    if (!hidden) tag.bubble.style.bottom = '';
    tag.root.style.visibility = hidden ? 'hidden' : '';
  }

  private readonly sizes = new WeakMap<HTMLElement, { look: string; w: number; h: number }>();

  /** 이름표의 화면 크기(px). 없으면 0. 배치를 읽으므로 칸이 바뀔 때처럼 드물게만 부른다. */
  size(id: string) {
    const root = this.tags.get(id)?.root;
    if (!root) return { w: 0, h: 0 };
    // 글과 모양이 그대로면 앞서 잰 크기를 쓴다: 걷는 칸마다 배치를 새로 셈하면 1~2ms가 든다.
    const look = `${root.className}|${root.textContent}|${root.childElementCount}|${document.fonts.status}|${innerWidth}`;
    const known = this.sizes.get(root);
    if (known?.look === look) return known;
    const size = { look, w: root.offsetWidth, h: root.offsetHeight };
    if (size.w) this.sizes.set(root, size);
    return size;
  }

  /** 이름표 층 위에 놓인 화면 판(단추, 작은 지도, 아래 막대)의 네모: x는 가운데, y는 아래 끝. 화면을 거의 덮는 창과 잠깐 뜨는 알림은 뺀다. 배치를 읽으므로 드물게만 부른다. */
  panels() {
    const boxes: { x: number; y: number; w: number; h: number }[] = [];
    const layer = this.parent;
    for (const el of layer.parentElement?.children ?? []) {
      if (el === layer || el.matches('.announce, .notices')) continue;
      const { x, bottom, width: w, height: h } = el.getBoundingClientRect();
      if (w && h && w * h < (innerWidth * innerHeight) / 4) boxes.push({ x: x + w / 2, y: bottom, w, h });
    }
    return boxes;
  }

  remove(id: string) {
    const tag = this.tags.get(id);
    if (!tag) return;
    window.clearTimeout(tag.timer);
    tag.root.remove();
    this.tags.delete(id);
  }
}
