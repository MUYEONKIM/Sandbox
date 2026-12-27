import type { HillMap } from '../game/hillMaps';
import { OUT_PAD } from '../game/outland';
import { lineGap } from '../game/rifts';
import { soft } from './plainLook';

/**
 * 땅에 고인 빛깔(HillMap.hues): 자리마다 빨강·초록·파랑의 세기(0~1쯤)를 한 번 셈해 두고 바닥, 물, 맵 밖 땅을 구울 때 읽는다.
 * 가운데가 밝고 둘레로 갈수록 부드럽게 어두워진다. 굽는 때만 쓰므로 매 프레임 하는 일은 없다.
 */
const STEP = 2;

export class HueField {
  readonly span: number;
  private readonly rgb: Float32Array;

  constructor({ hues = [] }: Pick<HillMap, 'hues'>, size: number) {
    const span = (this.span = (size + OUT_PAD * 2) * STEP + 1);
    const rgb = (this.rgb = new Float32Array(span * span * 3));
    for (const { color, power, half, ring, line = [] } of hues) {
      const part = [(color >> 16) / 255, ((color >> 8) & 255) / 255, (color & 255) / 255].map((v) => v * power);
      const [cx, cy, r] = ring ?? [0, 0, 0];
      const xs = ring ? [cx - r, cx + r] : line.map(([x]) => x);
      const ys = ring ? [cy - r, cy + r] : line.map(([, y]) => y);
      // 가장자리는 짙은 데의 두 배 남짓까지 번진다.
      const reach = half * 2.2;
      const from = (v: number) => Math.max(0, Math.floor((v - reach + OUT_PAD) * STEP));
      const to = (v: number) => Math.min(span - 1, Math.ceil((v + reach + OUT_PAD) * STEP));
      for (let j = from(Math.min(...ys)); j <= to(Math.max(...ys)); j++) {
        for (let i = from(Math.min(...xs)); i <= to(Math.max(...xs)); i++) {
          const x = i / STEP - OUT_PAD;
          const y = j / STEP - OUT_PAD;
          const gap = ring ? Math.abs(Math.hypot(x - cx, y - cy) - r) : lineGap(line, x, y);
          const d = (gap / half) * (0.82 + soft(x + 90, y + 90, 3.4, 7) * 0.42);
          if (d > 2.2) continue;
          const glow = Math.exp(-d * d * 1.05) * (1 - d / 2.2);
          const at = (i + j * span) * 3;
          rgb[at] += part[0] * glow;
          rgb[at + 1] += part[1] * glow;
          rgb[at + 2] += part[2] * glow;
        }
      }
    }
  }

  /** (x, y) 칸 자리의 빛깔을 out에 채우고 그 세기(가장 센 빛깔)를 돌려준다. */
  read(x: number, y: number, out: number[]) {
    const gx = Math.max(0, Math.min(this.span - 1.001, (x + OUT_PAD) * STEP));
    const gy = Math.max(0, Math.min(this.span - 1.001, (y + OUT_PAD) * STEP));
    const i = Math.floor(gx);
    const j = Math.floor(gy);
    const a = gx - i;
    const b = gy - j;
    const at = (i + j * this.span) * 3;
    const down = this.span * 3;
    let most = 0;
    for (let c = 0; c < 3; c++) {
      const v = (this.rgb[at + c] * (1 - a) + this.rgb[at + 3 + c] * a) * (1 - b) + (this.rgb[at + down + c] * (1 - a) + this.rgb[at + down + 3 + c] * a) * b;
      out[c] = v;
      if (v > most) most = v;
    }
    return most;
  }
}

const made = new WeakMap<object, HueField>();
/** 맵 자료마다 한 번 셈한다. */
export function hueField(data: HillMap, size: number) {
  const field = made.get(data) ?? new HueField(data, size);
  made.set(data, field);
  return field;
}
