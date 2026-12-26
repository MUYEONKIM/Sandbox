/**
 * 손가락으로 쓰는 화면(휴대폰)인지. 처음 한 번만 본다(2026-11-18 휴대폰 고치기).
 * 키보드가 없어 글에서 키 이름(F, I, Tab, Esc)을 빼고, 휴대폰에만 있는 버튼은 touch.css가 같은 조건으로 보인다.
 */
export const TOUCH = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

/** 키 안내가 붙은 글: 휴대폰이면 phone, 아니면 pc */
export function byInput(pc: string, phone: string) {
  return TOUCH ? phone : pc;
}

/** 휴대폰 조작 방식(2026-12-26 사용자 "조작방식 바꿀수있도록"): 누르기(누른 곳으로 걷기, 기본)와 당기기(game/stick.ts). 이 기기에 남긴다. */
export type TouchMode = 'tap' | 'pull';
const MODE_KEY = 'touch-mode';
let mode: TouchMode = loadMode();

function loadMode(): TouchMode {
  try {
    return localStorage.getItem(MODE_KEY) === 'pull' ? 'pull' : 'tap';
  } catch {
    return 'tap';
  }
}

export function touchMode() {
  return mode;
}

export function setTouchMode(next: TouchMode) {
  mode = next;
  try {
    localStorage.setItem(MODE_KEY, next);
  } catch {
    // 저장하지 못해도 지금 화면에서는 바뀐다.
  }
}
