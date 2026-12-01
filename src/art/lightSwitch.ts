import { Pixels } from './pixels';
import type { Art } from './props';

const OUTLINE = 0x2a2420;

/**
 * 바닥에 서는 전등 스위치(2026-12-02): 작은 받침, 가는 기둥, 위에 스위치 판. on이면 흔들 스위치 위쪽이 눌리고 작은 등이 노랗게,
 * off면 아래쪽이 눌리고 등이 꺼진다. 두 그림은 크기와 발 자리가 같아 텍스처만 바꿔 끼운다. 발 자리(ax, ay)가 칸 가운데다.
 */
export function paintLightSwitch(on: boolean): Art {
  const p = new Pixels(20, 46);
  const cx = 10;
  const cy = 40;
  // 받침: 납작한 마름모
  for (let dy = -2; dy <= 2; dy++) {
    const half = 6 - Math.abs(dy) * 2;
    for (let dx = -half; dx <= half; dx++) p.set(cx + dx, cy + dy, dy < 0 ? 0x6b6f76 : 0x4f535a);
  }
  // 기둥
  p.rect(cx - 1, 17, 3, cy - 18, 0x7d828a);
  p.rect(cx - 1, 17, 1, cy - 18, 0x9aa0a8);
  // 스위치 판
  p.rect(cx - 5, 1, 11, 17, 0xb9b2a2);
  p.rect(cx - 4, 2, 9, 15, 0xf1ece0);
  // 흔들 스위치: 눌린 쪽은 밝고 들린 쪽은 그늘
  p.rect(cx - 2, 4, 5, 9, 0xa59e8e);
  const top = on ? 0xfdfcf8 : 0xd9d3c4;
  const bottom = on ? 0xd9d3c4 : 0xfdfcf8;
  p.rect(cx - 1, 5, 3, 3, top);
  p.rect(cx - 1, 9, 3, 3, bottom);
  p.rect(cx - 1, 8, 3, 1, 0xa59e8e);
  // 작은 등
  if (on) {
    p.rect(cx - 1, 14, 3, 2, 0xffc34d);
    p.set(cx, 14, 0xffe9a8);
  } else {
    p.rect(cx - 1, 14, 3, 2, 0x6b6f76);
  }
  p.outlineOuter(OUTLINE);
  return { canvas: p.toCanvas(), ax: cx, ay: cy };
}
