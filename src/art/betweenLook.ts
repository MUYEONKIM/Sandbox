import type { HillLook } from './hillLook';
import { lanes } from './cityLook';
import { marshIsle } from './marshLook';
import { soft } from './plainLook';
import { hash2 } from './pixels';

function mix(a: number, b: number, t: number) {
  const f = Math.max(0, Math.min(1, t));
  const ch = (s: number) => Math.round(((a >> s) & 255) * (1 - f) + ((b >> s) & 255) * f) << s;
  return ch(16) | ch(8) | ch(0);
}

/** 바람에 밀린 가는 모래 능선. 넓은 그늘과 이를 가로지르는 물결을 따로 칠한다. */
export const starSand: HillLook = {
  ...lanes,
  ground({ gx, gy, sx, sy, h, path, gravel }) {
    const wide = soft(gx, gy, 4, 40);
    const fine = soft(gx, gy, 1.5, 59);
    const billow = soft(gx, gy, 5.8, 77);
    const dune = gy * 1.46 + gx * 0.61 + billow * 4 + fine * 0.68;
    const lip = dune - Math.floor(dune);
    const grain = hash2(sx >> 1, sy);
    const shine = (lip < 0.1 ? 0.18 : lip < 0.31 ? -0.11 : 0) * Math.min(1, wide * 1.28);
    const t = 0.16 + billow * 0.42 + (wide - 0.5) * 0.49 + (h - 0.5) * 0.09 + (grain - 0.5) * 0.05;
    const pathLight = Math.max(0, Math.min(1, path + (fine - 0.5) * 0.64));
    const c = mix(0x242651, 0xcbd2ef, t + shine * (1 - pathLight * 0.8) + pathLight * 0.21);
    if (gravel && h > 0.965) return mix(c, 0x151833, 0.54);
    return h > 0.997 ? 0xe1deec : c;
  },
  rim: [0x646899, 0x7179a6],
};

/** 얼어붙은 앞바다. 금에만 빛이 모이고, 판자 사이로 서리가 번진다. */
export const frozenPier: HillLook = {
  ...marshIsle,
  plank: { boards: [0x56627b, 0x444f64, 0x646f88, 0x525b72], gap: 0x1a2339, rim: 0x95afc3, side: [0x202942, 0x344460], leg: 0x283148 },
  ground(p) {
    return mix(0x1d2846, 0xb9d2ea, p.wide * 0.41 + p.fine * 0.24 + p.h * 0.12 + (p.path < 0 ? 0.18 : 0));
  },
  water: {
    shallow: 0x476685, mid: 0x1a395b, deep: 0x0b1e38, foam: 0x9fbacd, foamWide: 0.06, ripple: 0x31516c,
    bed(p) {
      const ice = soft(p.gx, p.gy, 2.7, 29);
      // 바깥 바다에 닿기 전에 얼음이 불규칙하게 끊기고 물결이 이어진다.
      const edge = Math.min(p.gx, p.gy, 24 - p.gx, 24 - p.gy);
      const width = edge - 0.35 - 2.4 * ice - 0.45 * p.fine;
      if (width <= 0) return p.c;
      p.dry = true;
      const ridge = Math.abs(ice + p.fine * 0.123 + soft(p.gx, p.gy, 0.46, 7) * 0.04 - 0.49);
      const shine = ridge < 0.006 ? 0.22 : ridge < 0.014 ? 0.09 : 0;
      const frost = Math.max(0, 0.29 - p.at * 0.24);
      const glint = width < 0.065 ? 0.07 * p.h : 0;
      return mix(p.c, 0xc8edff, glint + Math.min(1, width) * (shine + frost * p.h + ice * 0.15 + (p.h > 0.994 ? 0.35 : 0)));
    },
  },
  rim: [0x54728e, 0x46667e],
};

/** 잔돌 골목의 이음새와 이끼는 남기고, 낮게 고인 물에만 푸른 빛이 남는다. */
export const unlitLane: HillLook = {
  ...lanes,
  ground(p) {
    const stone = lanes.ground(p);
    const light = ((stone >> 8) & 255) / 255;
    const wet = p.fine * 0.39 + p.wide * 0.5 + p.h * 0.11;
    const base = p.path > 0 ? mix(0x18152b, 0xb0817b, light * light + 0.12) : mix(0x080e22, 0x645678, light * 0.7);
    return mix(base, 0x8dabcf, wet > 0.6 ? 0.17 + hash2(p.sx >> 3, p.sy) * 0.18 : wet * 0.16);
  },
  rim: [0x1d1e39, 0x282843],
};
