/**
 * 타격감의 세기(2026-12-27). 멈춤, 흔들림, 조각의 수, 줌을 이 표 하나로 정한다. 부르는 쪽(fight.ts)은 이름만 고른다.
 * - small: 여러 번 때리는 것의 마지막이 아닌 한 대
 * - mid: 보통 한 대, 여러 번 때리는 보통 기술의 마지막
 * - big: 큰 기술의 마지막 한 대, 큰 공격을 끊음, 크게 맞음
 * - lord: 군주의 최후(등장은 줌만 쓴다)
 * 멈춤은 효과 층과 맞은 몸만 멈춘다. 소리와 다음 차례는 기다리지 않는다.
 */
export interface Feel {
  /** 멈춤(ms). 이어서 걸려도 vfx.ts가 STOP_MOST에서 끊는다 */
  stop: number;
  /** 흔들림(motion.ts shake의 세기) */
  quake: number;
  /** 튀는 조각의 수(배) */
  bits: number;
  /** 배경과 적이 맞은 자리로 당겨지는 크기(0.05면 5%) */
  zoom: number;
}
export type Tier = 'small' | 'mid' | 'big' | 'lord';
export const FEEL: Record<Tier, Feel> = {
  small: { stop: 28, quake: 0.6, bits: 0.75, zoom: 0 },
  mid: { stop: 55, quake: 1, bits: 1, zoom: 0 },
  big: { stop: 120, quake: 2.4, bits: 1.35, zoom: 0.055 },
  lord: { stop: 140, quake: 3, bits: 1.35, zoom: 0.07 },
};
/** 이어진 멈춤도 이보다 길지 않다 */
export const STOP_MOST = 150;
/** 당겨지는 동안과 돌아오는 동안(ms) */
export const ZOOM_IN = 60;
export const ZOOM_BACK = 260;
/** 터진 뒤 그림이 가장 커져 멈추는 때(ms). 마지막에 따로 크게 터지는 기술만 늦다 */
export const PEAK: Record<string, number> = { flurry: 150, meteor: 110 };
export const PEAK_MS = 45;
