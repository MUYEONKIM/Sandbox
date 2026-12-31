import { brush, readyBrush, type Point } from '../trip/roadInk';

/** 붓으로 그은 둥근 획(2026-12-31). 마스크로 쓰는 그림의 주소를 준다. 처음 한 번만 그린다 */
async function ring(w: number, h: number, thick: number, from: number, turn: number) {
  await readyBrush();
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const [rx, ry] = [(w - thick) / 2 - 1, (h - thick) / 2 - 1];
  const line = Array.from({ length: 97 }, (_, i): Point => {
    const a = (from + (turn * i) / 96) * Math.PI * 2;
    return [w / 2 + Math.cos(a) * rx, h / 2 + Math.sin(a) * ry];
  });
  brush(c.getContext('2d')!, line, '#14100e', thick, thick * 0.6, 1);
  return `url(${c.toDataURL()})`;
}
let foot: Promise<string> | null = null;
let spin: Promise<string> | null = null;
/** 고른 적의 발밑 */
export const footRing = () => (foot ??= ring(480, 120, 26, 0.3, 0.97));
/** 켜진 저절로의 도는 표식. 한쪽이 트여 있어 도는 것이 보인다 */
export const spinRing = () => (spin ??= ring(60, 60, 15, 0, 0.74));
