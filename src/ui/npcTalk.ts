import { element } from './dom';
import { Modal } from './modal';

/**
 * NPC 대화창(2026-12-11 NPC 생활 시스템 3단계, 구현 계획 3-2, 결정 F-23·F-31).
 * 제목은 이름표와 같은 이름("직함 이름", 주민은 이름), 그 아래 작은 글씨로 "친밀도 23"(숫자만, 모르면 줄을 비움), 본문 1~4문장.
 * 단추는 [닫기], 직업 NPC는 [업무 창으로]도 있다. 안내·조건·다음 단계 같은 글은 넣지 않는다.
 */
export interface NpcTalkOptions {
  title: string;
  /** 이번 이야기 뒤 친밀도. 모르면 null(숫자 줄을 비움) */
  points: number | null;
  /** 본문 줄들 */
  lines: readonly string[];
  /** 직업 NPC: [업무 창으로]를 누르면 */
  toWork?: () => void;
  /** 닫힐 때(어느 단추든, Esc든) */
  closed: () => void;
}

export interface NpcTalkHandle {
  /** 서버 답이 오면 숫자를 고친다 */
  setPoints(points: number | null): void;
  close(): void;
  readonly isOpen: boolean;
}

export function openNpcTalk(root: HTMLElement, options: NpcTalkOptions): NpcTalkHandle {
  const modal = new Modal(root, 'npc-talk', options.title);
  const points = element('npc-talk-points', modal.box);
  const body = element('npc-talk-body', modal.box);
  for (const line of options.lines) element('npc-talk-line', body).textContent = line;
  const show = (value: number | null) => {
    points.textContent = value === null ? '' : `친밀도 ${value}`;
  };
  show(options.points);
  if (options.toWork) {
    const toWork = options.toWork;
    modal.button('업무 창으로', () => {
      // 대화창을 먼저 닫고(닫힐 때 GameScene이 대화 상태를 비운다) 업무 창을 연다.
      window.setTimeout(toWork, 0);
    });
  }
  modal.button('닫기', () => undefined, true);
  modal.whenClosed(options.closed);
  return {
    setPoints: show,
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
