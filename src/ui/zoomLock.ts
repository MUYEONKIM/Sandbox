/**
 * 브라우저가 화면을 키우고 줄이는 것을 막는다(2026-12-30 사용자 "핸드폰으로 접속하면 손가락 확장 드래그 등으로 확대 및 축소 안되게 막기").
 * index.html의 viewport로는 아이폰에서 막히지 않아 손짓도 막는다. 두 번 눌러 키우기는 style.css의 html touch-action이 막는다.
 * 한 손가락으로 창을 미는 것은 그대로다. 게임 화면의 배율은 휴대폰 메뉴의 '화면 크기'로 바꾼다(ui/phoneMenu.ts).
 */
export function lockZoom() {
  const stop = (e: Event) => {
    if (e.cancelable) e.preventDefault();
  };
  window.addEventListener('touchmove', (e) => e.touches.length > 1 && stop(e), { capture: true, passive: false });
  for (const type of ['gesturestart', 'gesturechange']) window.addEventListener(type, stop, { capture: true, passive: false });
}
