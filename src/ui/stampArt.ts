import { assetUrl } from '../assetUrl';

/**
 * 도시 도장 그림(2026-12-25): 시트 한 장(public/stamps/city-stamps.png)에 한 칸 64×64, 한 줄에 다섯 칸이다.
 * 서버 표의 art가 칸 번호(왼쪽 위부터 0)다. 구역이 늘면 시트 아래에 줄을 더한다.
 * 도감을 열거나 도장이 찍힐 때 처음 읽는다.
 */
const CELL = 64;
const COLS = 5;
const URL = assetUrl(`${import.meta.env.BASE_URL}stamps/city-stamps.png`);

let ready: Promise<boolean> | null = null;

/** 시트를 받아 둔다. 받지 못하면 false(다음에 다시 받는다). */
export function loadStampArt(): Promise<boolean> {
  ready ??= new Promise<boolean>((done) => {
    const image = new Image();
    image.onload = () => done(true);
    image.onerror = () => {
      ready = null;
      done(false);
    };
    image.src = URL;
  });
  return ready;
}

/** 그 칸의 그림을 scale배로 보이는 요소 */
export function stampArt(art: number, scale = 1) {
  const el = document.createElement('span');
  el.className = 'stamp-art';
  const size = CELL * scale;
  el.style.width = `${size}px`;
  el.style.height = `${size}px`;
  el.style.backgroundImage = `url("${URL}")`;
  el.style.backgroundSize = `${COLS * size}px auto`;
  el.style.backgroundPosition = `${-(art % COLS) * size}px ${-Math.floor(art / COLS) * size}px`;
  return el;
}
