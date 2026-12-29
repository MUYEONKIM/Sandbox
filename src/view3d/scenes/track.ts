import { CatmullRomCurve3, Vector3 as V, Matrix4, Quaternion } from 'three';

const path = [[6,1,59],[6,1,54],[6,2,51],[6,14,35],[7,15,32],[10,15,31],
  [13,14.9,32],[17,12,34],[25,3,34],[31,1.5,39],[32,4,46],[32,7,50],
  [31,3,55],[30,2,58],[26,5,63],[22,4,63],[20,1.5,58],[20,1.4,54]];
const loop = path.length;
for (let i = 0; i <= 24; ++i) {
  const a = i * Math.PI / 12;
  path.push([20 - i / 8, 5.4 - 4 * Math.cos(a), 51.5 - 4 * Math.sin(a)]);
}
for (let i = 0; i <= 36; ++i) {
  const a = i * Math.PI / 12;
  path.push([22.5 - 5.5 * Math.cos(a), 2.6 + i * .19, 41 - 5.5 * Math.sin(a)]);
}
path.push([27,8,50],[23,5,55],[13,1.4,62],[9,1,63]);
const curve = new CatmullRomCurve3(path.map(p => new V(...p)), true);
curve.arcLengthDivisions = 3000;
const N = 1200;
const length = curve.getLength();
const points = curve.getSpacedPoints(N);
const timings: number[] = [];
const frames = points.map((p, i) => {
  const next = points[(i + 1) % N], prev = points[(i + N - 1) % N];
  const dir = next.clone().sub(prev).normalize();
  const idx = curve.getUtoTmapping(i / N, 0) * path.length;
  const inLoop = idx >= loop - 1 && idx <= loop + 25;
  const right = inLoop ? new V(1,0,0).addScaledVector(dir, -dir.x).normalize()
    : dir.clone().cross(new V(0,1,0)).normalize();
  const up = right.clone().cross(dir);
  const speed = idx < 6 ? 1.65 : Math.sqrt(4 + 3 * (15 - p.y)) * Math.min(1, Math.max(.28, (length * (1 - i/N)) / 24));
  const bend = next.clone().add(prev).addScaledVector(p,-2).dot(right) * (N / length) ** 2;
  const bank = inLoop ? 0 : -Math.atan(bend * speed * speed / 13) * .56;
  const q = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(right, up, dir.negate()));
  timings.push(i ? timings[i-1] + length / N / speed : 0);
  return { p, q, bank, speed, idx };
});
const low = points.filter((p, i) => i % 3 === 0 && p.y < 7);
/** 열차가 키 h, 반지름 r인 것을 스치며 지나가는 자리인가 */
export const onTrack = (x: number, z: number, r: number, h: number) =>
  x < 40 && z > 24 && low.some(p => p.y < h + .4 && (p.x - x) ** 2 + (p.z - z) ** 2 < r * r);
const peak = frames.findIndex(f => f.idx >= 6);
const duration = timings[N];
export function pose(u: number, motion = 1) {
  const i = Math.min(N - 1, Math.floor(u * N)), f = u * N - i;
  const a = frames[i], b = frames[i + 1];
  const q = a.q.clone().slerp(b.q,f);
  q.multiply(new Quaternion().setFromAxisAngle(new V(0,0,1), (a.bank + (b.bank-a.bank)*f) * motion));
  return { p: a.p.clone().lerp(b.p,f), q, speed: a.speed, idx: a.idx };
}
export function ride(t: number, motion: number) {
  const time = t * 70, pause = timings[peak] * 69 / duration;
  const elapsed = (time - Math.min(1, Math.max(0,time - pause))) * duration / 69;
  let lo = 0, hi = N;
  while (hi - lo > 1) {
    const m = (hi + lo) >> 1;
    if (timings[m] > elapsed) hi = m;
    else lo = m;
  }
  return pose((lo + (elapsed - timings[lo]) / (timings[hi] - timings[lo])) / N, motion);
}
