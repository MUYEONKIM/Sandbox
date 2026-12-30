/** 점 하나를 찍는다. 진하기는 일곱 계단으로 끊는다(bakeWorker.ts) */
export type Put = (color: number, alpha: number) => void;
/** (x, y)는 장 안의 점, t는 한 바퀴의 0~1 */
export type Plot = (x: number, y: number, t: number, put: Put) => void;

export const TAU = Math.PI * 2;
export const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
/** a에서 b까지 부드럽게 0→1 */
export const ease = (v: number, a: number, b: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
/** t(0~1)가 at에서 솟았다 width 만에 가라앉는 봉우리. 한 바퀴를 돌아 이어진다 */
export const swell = (t: number, at: number, width: number) => {
  const d = Math.abs(((((t - at) % 1) + 1.5) % 1) - 0.5) / width;
  return d >= 1 ? 0 : (1 + Math.cos(d * Math.PI)) / 2;
};
/** 번호마다 늘 같은 0~1 */
export const lot = (n: number) => {
  const v = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return v - Math.floor(v);
};
