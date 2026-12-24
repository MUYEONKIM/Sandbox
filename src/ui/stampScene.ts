import './stamps.css';
import type { CityStamp } from '../net/stamps';
import { sound } from '../sound/engine';
import { element } from './dom';
import { anyModalOpen } from './modal';
import { loadStampArt, stampArt } from './stampArt';

/**
 * 도장이 찍히는 장면(2026-12-25): 화면 위쪽 가운데에 수첩 쪽지 한 장이 내려오고 도장이 찍힌 뒤 사라진다. 모두 1.9초다.
 * 누르기를 받지 않아(pointer-events 없음) 걷기와 조작을 막지 않고, HUD의 창과 단추보다 아래에 그려져 단추를 가리지 않는다. 이름만 나온다.
 * 움직임은 CSS(transform, opacity)가 맡아 매 프레임 하는 일이 없다. 여러 개가 겹치면 차례로 보인다.
 * 창이 열려 있으면(망원경 그림을 보는 중) 닫힐 때까지 기다렸다가 찍는다. 기다리는 동안만 0.25초마다 본다.
 */
const SHOW_MS = 1900;
/** 쪽지가 내려온 뒤 도장이 닿는 때(ms). stamps.css의 stamp-press와 맞춘다. */
const PRESS_MS = 430;
/** 창이 닫혔는지 다시 보기까지(ms) */
const WAIT_MS = 250;

const queue: CityStamp[] = [];
let showing = false;

function next(root: HTMLElement) {
  if (!queue.length) {
    showing = false;
    return;
  }
  showing = true;
  if (anyModalOpen()) {
    window.setTimeout(() => next(root), WAIT_MS);
    return;
  }
  const stamp = queue.shift()!;
  void loadStampArt().then(() => {
    const card = element('stamp-pop', root);
    // HUD의 창과 단추보다 아래에 그려지게 그것들 앞에 넣는다(겹치면 단추가 위에 보인다).
    root.insertBefore(card, root.querySelector(':scope > .side'));
    card.setAttribute('role', 'status');
    const pad = element('stamp-pop-pad', card);
    pad.append(stampArt(stamp.art, 2));
    element('stamp-pop-ring', pad);
    element('stamp-pop-name', card).textContent = stamp.name;
    window.setTimeout(() => sound.play('block_place', { rate: 0.7 }), PRESS_MS);
    window.setTimeout(() => {
      card.remove();
      next(root);
    }, SHOW_MS);
  });
}

export function showStamp(root: HTMLElement, stamp: CityStamp) {
  queue.push(stamp);
  if (!showing) next(root);
}
