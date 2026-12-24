import { sprite } from '../art/sprites';
import { SOUVENIR_SHEET, souvenirFrame } from '../souvenirDecor';

const icons = new Map<string, string>();
const shades = new Map<string, string>();
const SHADE = '#3b2a22';

/** 기념품 그림을 정사각형 가운데에 놓은 주소. shade면 모양만 어둡게 칠한다(찾지 않은 것). 모르는 종류면 빈 글 */
export function souvenirIcon(id: string, shade = false): string {
  const cache = shade ? shades : icons;
  let url = cache.get(id);
  if (url !== undefined) return url;
  const frame = souvenirFrame(id);
  if (!frame) return '';
  const [x, y, w, h] = frame;
  const canvas = document.createElement('canvas');
  const size = Math.max(w, h);
  canvas.width = canvas.height = size;
  const context = canvas.getContext('2d')!;
  context.drawImage(sprite(SOUVENIR_SHEET), x, y, w, h, (size - w) >> 1, (size - h) >> 1, w, h);
  if (shade) {
    context.globalCompositeOperation = 'source-in';
    context.fillStyle = SHADE;
    context.fillRect(0, 0, size, size);
  }
  url = canvas.toDataURL();
  cache.set(id, url);
  return url;
}
