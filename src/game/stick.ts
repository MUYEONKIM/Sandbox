import './stick.css';
import { element } from '../ui/dom';

/**
 * 휴대폰 조작 방식 '당기기'(2026-12-26 사용자 "조이패드처럼 화면 어딘가를 당기는 식", 크기와 거리는 에이전트가 정함).
 * 게임 화면에 댄 손가락 하나를 맡는다. 댄 자리가 가운데이고, PULL_PX 넘게 당기면 그쪽으로 걷고 RUN_PX 넘게 당기면 달린다.
 * 걸음은 셈하지 않는다: 화면 방향과 달리기만 내어 주고 키 입력(keys.ts Keys.stick)이 방향키처럼 읽는다.
 * 원 둘은 당기는 동안만 보이고, 한 프레임에 한 번 transform만 바꾼다(paint).
 * 당기는 동안 그 손가락의 움직임은 여기서 바로 받고 Phaser에 넘기지 않는다. Phaser는 움직일 때마다 elementFromPoint로 화면 배치를
 * 다시 셈하게 해서(이 PC에서 한 번에 0.34ms) 걷는 내내 값이 들었다.
 */

/** 이만큼(화면 px) 넘게 움직이면 짧게 누르기가 아니라 당기기다. */
export const PULL_PX = 12;
/** 당기던 손가락이 가운데로 이만큼 돌아오면 멈춘다(원은 그대로). */
const REST_PX = 9;
/** 이만큼 당기면 달리고, 이만큼까지 돌아오면 다시 걷는다. */
const RUN_PX = 42;
const WALK_PX = 36;
/** 큰 원과 작은 원의 지름, 작은 원이 가운데에서 떨어지는 한도(화면 px) */
const RING_PX = 104;
const KNOB_PX = 48;
const REACH_PX = 46;
/** 걸음은 바닥 마름모를 따라 가므로(변은 화면에서 약 27도) 위아래를 이만큼 키워 여덟 방향으로 나눈다. */
const FLATTEN = 1.5;
/** 방향 경계에서 떨리지 않게, 지금 방향은 이만큼(칸 하나를 1로) 더 넓게 본다. */
const STICKY = 0.12;

/** 화면 방향 여덟(오른쪽부터 시계 방향). x는 오른쪽이, y는 아래가 + */
const WAYS = [
  [1, 0],
  [1, 1],
  [0, 1],
  [-1, 1],
  [-1, 0],
  [-1, -1],
  [0, -1],
  [1, -1],
] as const;

/** 손가락 하나(Phaser Pointer에서 쓰는 것만) */
export interface Finger {
  readonly x: number;
  readonly y: number;
  /** 브라우저가 붙인 손가락 번호(Touch.identifier) */
  readonly identifier: number;
}

export class Stick {
  private readonly ring: HTMLElement;
  private readonly knob: HTMLElement;
  private finger: Finger | null = null;
  /** 손가락의 마지막 자리와 가운데(화면 px) */
  private x = 0;
  private y = 0;
  private x0 = 0;
  private y0 = 0;
  private way: number | null = null;
  private fast = false;
  private shown = false;
  private dirty = false;

  constructor(root: HTMLElement) {
    // 다른 창과 단추보다 아래에 깔리게 맨 앞에 넣는다.
    this.knob = element('stick-knob', root);
    this.ring = element('stick-ring', root);
    root.prepend(this.ring, this.knob);
    this.ring.style.backgroundImage = `url(${paintRing(RING_PX / 2)})`;
    this.knob.style.backgroundImage = `url(${paintKnob(KNOB_PX / 2)})`;
    this.ring.hidden = this.knob.hidden = true;
    // 전화가 오거나 다른 앱으로 가면 손을 뗀 것으로 본다.
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.drop();
    });
  }

  /** 당기기 시작했는지(가운데로 돌아와 멈춰 있어도 손을 떼기 전까지 true) */
  get live() {
    return this.shown;
  }

  /** 지금 당긴 화면 방향. 당기지 않았으면 null */
  get dir(): readonly [number, number] | null {
    return this.way === null ? null : WAYS[this.way];
  }

  get running() {
    return this.way !== null && this.fast;
  }

  /** 걷는 쪽의 화면 각도(바닥 마름모에 맞춤). 당기지 않았으면 null */
  get angle() {
    const dir = this.dir;
    return dir && Math.atan2(dir[1], dir[0] * (dir[1] ? 2 : 1));
  }

  /** 이 손가락을 맡았는데 아직 당기지 않았는지 */
  rests(finger: Finger) {
    return this.finger === finger && !this.shown;
  }

  /** 이 손가락으로 당기는 중인지 */
  pulls(finger: Finger) {
    return this.finger === finger && this.shown;
  }

  /** 화면에 손가락을 댔다. 이미 다른 손가락으로 당기는 중이면 맡지 않는다. */
  arm(finger: Finger) {
    if (this.shown) return;
    this.finger = finger;
    this.x = finger.x;
    this.y = finger.y;
    this.center();
  }

  /** 손가락이 움직였다. free가 false면(창, 맵을 옮기는 중) 당기기를 시작하지 않고 가운데만 옮겨 둔다. */
  move(finger: Finger, free: boolean) {
    if (finger !== this.finger) return;
    this.x = finger.x;
    this.y = finger.y;
    if (this.shown || free) this.steer();
    else this.center();
  }

  /** 당기는 손가락의 움직임. 이 손가락만 움직였으면 Phaser까지 가지 않게 여기서 끝낸다. */
  private readonly onTouchMove = (e: TouchEvent) => {
    let others = false;
    for (const touch of e.changedTouches) {
      if (touch.identifier !== this.finger?.identifier) {
        others = true;
        continue;
      }
      this.x = touch.clientX;
      this.y = touch.clientY;
      this.steer();
    }
    if (others) return;
    if (e.cancelable) e.preventDefault();
    e.stopPropagation();
  };

  /** 손가락 자리로 방향과 빠르기를 정한다. */
  private steer() {
    const dx = this.x - this.x0;
    const dy = this.y - this.y0;
    const far = Math.hypot(dx, dy);
    if (far <= (this.way === null ? PULL_PX : REST_PX)) {
      this.way = null;
    } else {
      const at = Math.atan2(dy * FLATTEN, dx) / (Math.PI / 4);
      // 지금 방향에서 벗어난 만큼(-4~4)
      const off = this.way === null ? Infinity : ((((at - this.way + 4) % 8) + 8) % 8) - 4;
      if (Math.abs(off) > 0.5 + STICKY) this.way = (Math.round(at) + 8) % 8;
      this.fast = far >= (this.fast ? WALK_PX : RUN_PX);
      if (!this.shown) this.show();
    }
    this.dirty = this.shown;
  }

  /** 손가락을 뗐다. */
  up(finger: Finger) {
    if (finger === this.finger) this.drop();
  }

  /** 맡은 손가락을 놓는다. 다시 대야 걷는다. */
  drop() {
    this.finger = null;
    this.way = null;
    this.fast = false;
    if (!this.shown) return;
    this.shown = this.dirty = false;
    window.removeEventListener('touchmove', this.onTouchMove, true);
    this.ring.hidden = this.knob.hidden = true;
  }

  /** 누르고 있던 방향을 잊는다(Keys.releaseDirections). 대기만 한 손가락은 지금 자리를 가운데로 삼아 남긴다. */
  release() {
    if (this.shown) this.drop();
    else this.center();
  }

  /** 한 프레임에 한 번: 손가락이 움직였을 때만 작은 원을 옮긴다. */
  paint() {
    if (!this.dirty) return;
    this.dirty = false;
    const dx = this.x - this.x0;
    const dy = this.y - this.y0;
    const k = Math.min(1, REACH_PX / Math.max(1, Math.hypot(dx, dy)));
    place(this.knob, this.x0 + dx * k, this.y0 + dy * k, KNOB_PX);
  }

  private center() {
    this.x0 = this.x;
    this.y0 = this.y;
  }

  private show() {
    this.shown = true;
    window.addEventListener('touchmove', this.onTouchMove, { capture: true, passive: false });
    place(this.ring, this.x0, this.y0, RING_PX);
    this.dirty = true;
    this.paint();
    this.ring.hidden = this.knob.hidden = false;
  }
}

function place(el: HTMLElement, x: number, y: number, size: number) {
  el.style.transform = `translate3d(${Math.round(x - size / 2)}px, ${Math.round(y - size / 2)}px, 0)`;
}

/** 가운데에서 바깥으로 [반지름, 색]을 채운 도트 원(점 하나가 화면 2px) */
function paintDisc(size: number, bands: readonly (readonly [number, string])[], lit?: string) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d')!;
  const c = (size - 1) / 2;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const band = bands.find(([r]) => Math.hypot(x - c, y - c) <= r);
      if (!band) continue;
      // 맨 안쪽 면의 왼쪽 위 가장자리는 밝게
      const edge = lit && band === bands[0] && Math.hypot(x - c - 1, y - c - 1) > band[0];
      g.fillStyle = edge ? lit : band[1];
      g.fillRect(x, y, 1, 1);
    }
  }
  return canvas.toDataURL();
}

function paintRing(size: number) {
  const r = size / 2;
  return paintDisc(size, [
    [r - 4, 'rgba(31, 21, 16, 0.22)'],
    [r - 3, 'rgba(31, 21, 16, 0.7)'],
    [r - 1, 'rgba(231, 201, 150, 0.8)'],
    [r, 'rgba(31, 21, 16, 0.7)'],
  ]);
}

function paintKnob(size: number) {
  const r = size / 2;
  return paintDisc(
    size,
    [
      [r - 3, 'rgba(231, 201, 150, 0.92)'],
      [r - 1, 'rgba(158, 104, 62, 0.92)'],
      [r, 'rgba(31, 21, 16, 0.9)'],
    ],
    'rgba(250, 236, 205, 0.95)',
  );
}
