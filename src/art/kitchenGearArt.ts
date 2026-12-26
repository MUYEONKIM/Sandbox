import { Pixels, type Color } from './pixels';

/** 주방 설비 그림(2026-12-26): 요리사에게서 사는 창(ui/kitchenGear.ts)과 요리책의 자물쇠(ui/cooking.ts). 처음 쓸 때 한 번씩 그린다. */
const OUTLINE = 0x2a1f26;
const SIZE = 24;

/** 가로로 납작한 타원을 채우고 왼쪽 위를 밝게, 오른쪽 아래를 어둡게 한다 */
function dish(p: Pixels, cx: number, cy: number, rx: number, ry: number, base: Color, light: Color, dark: Color) {
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++) {
    for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      const u = (x + 0.5 - cx) / rx;
      const v = (y + 0.5 - cy) / ry;
      if (u * u + v * v > 1) continue;
      p.set(x, y, u + v < -0.7 ? light : u + v > 0.75 ? dark : base);
    }
  }
}

/** 기둥 몸통: 왼쪽에 빛, 오른쪽에 그늘 */
function barrel(p: Pixels, x: number, y: number, w: number, h: number, base: Color, light: Color, dark: Color) {
  p.rect(x, y, w, h, base);
  p.rect(x + 2, y, 2, h, light);
  p.rect(x + w - 4, y, 4, h, dark);
}

const PAINT: Record<string, (p: Pixels) => void> = {
  // 구리 팬: 비스듬히 본 둥근 팬과 오른쪽 위로 뻗은 자루
  copper_pan: (p) => {
    for (let i = 0; i < 8; i++) p.rect(14 + i, 9 - i, 2, 3, i > 5 ? 0x8a5a34 : 0x5b3a28);
    dish(p, 10, 14, 9, 6.5, 0xb8602e, 0xe08a50, 0x8a4220);
    dish(p, 10, 13, 7.5, 4.8, 0xe8a060, 0xffc890, 0xc87840);
    p.rect(6, 11, 3, 1, 0xffe2ba);
  },
  // 무쇠 솥: 검은 몸통, 뚜껑, 양쪽 손잡이
  iron_pot: (p) => {
    p.rect(1, 11, 3, 3, 0x4a4e58);
    p.rect(20, 11, 3, 3, 0x33363e);
    barrel(p, 3, 9, 18, 9, 0x454954, 0x6c7280, 0x2e3139);
    p.rect(5, 18, 14, 2, 0x33363e);
    dish(p, 12, 8, 9, 3, 0x5a5f6c, 0x8a909e, 0x3c404a);
    p.rect(10, 3, 4, 3, 0x7a4a2c);
    p.rect(10, 3, 2, 1, 0xa86c44);
  },
  // 은식기: 포크, 나이프, 숟가락
  silver_ware: (p) => {
    const steel = 0xc6ced8;
    const shine = 0xf4f8fc;
    const dim = 0x8d97a6;
    for (const x of [2, 4, 6]) p.rect(x, 2, 1, 6, x === 2 ? shine : steel);
    p.rect(2, 7, 5, 3, steel);
    p.rect(4, 10, 1, 11, steel);
    p.rect(3, 17, 3, 4, dim);
    p.rect(11, 2, 3, 11, steel);
    p.rect(11, 3, 1, 9, shine);
    p.rect(11, 14, 3, 7, dim);
    dish(p, 19.5, 6, 2.6, 4, steel, shine, dim);
    p.rect(19, 10, 1, 11, steel);
    p.rect(18, 17, 3, 4, dim);
  },
};

const urls = new Map<string, string>();

/** 설비 그림 주소. 모르는 설비면 빈 글 */
export function kitchenGearUrl(gear: string) {
  const known = urls.get(gear);
  if (known !== undefined) return known;
  const paint = PAINT[gear];
  let url = '';
  if (paint) {
    const p = new Pixels(SIZE, SIZE);
    paint(p);
    p.outlineOuter(OUTLINE);
    url = p.toCanvas(true).toDataURL();
  }
  urls.set(gear, url);
  return url;
}

let lock = '';
/** 작은 자물쇠(11 × 12) */
export function lockUrl() {
  if (!lock) {
    const p = new Pixels(11, 12);
    p.rect(3, 1, 5, 1, 0xb8bcc8);
    p.rect(3, 1, 1, 4, 0xb8bcc8);
    p.rect(7, 1, 1, 4, 0x8a8f9c);
    p.rect(2, 5, 7, 5, 0xe0b040);
    p.rect(2, 9, 7, 1, 0xb08428);
    p.rect(5, 6, 1, 2, 0x5a3a18);
    p.outlineOuter(OUTLINE);
    lock = p.toCanvas(true).toDataURL();
  }
  return lock;
}
