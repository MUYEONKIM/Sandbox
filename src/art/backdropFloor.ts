import { hash2, type Color } from './pixels';

/**
 * 맵 바깥 풍경 그림(src/game/mapBackdrop.ts)에서 떼어 쓰는 바닥 무늬(2026-12-03 사용자 "배경에 맞게 배경을 타일로", PM 전달).
 * 맵 바닥을 배경 그림과 같은 그림체로 칠하려고, 그림 속 호수·오솔길 같은 곳의 픽셀을 그대로 가져다 쓴다.
 * - 원본은 맵에 들어갈 때 이미 읽은 배경 그림(ImageBitmap 또는 <img>)이다. 따로 받는 파일이 없다.
 * - 무늬는 배경 그림과 같은 배율(배경 그림 scale, 원본 1픽셀 = 월드 scale픽셀)로 놓는다. 그래야 맵 바닥과 배경이 한 그림처럼 이어진다.
 *   바닥 픽셀 격자를 배경 그림 픽셀과 같게 두면(workGround.ts BackdropFloorJob) Swatch는 배율 1로 원본 픽셀을 그대로 읽는다.
 * - 되풀이가 보이지 않게, 바닥을 원본 patch 크기 조각으로 나누고 조각마다 원본의 다른 자리에서 가져온다.
 *   조각 경계는 흔들고(wobble) 픽셀 단위로 섞어(dither) 이음매가 무늬 결처럼 보이게 한다.
 * 바닥을 구울 때 한 번만 쓰고(맵에 처음 들어갈 때), 매 프레임 하는 일은 없다.
 * 무늬 떼기는 Swatch.build로 조금씩 한다(픽셀을 도는 곳마다 ROWS_PER_YIELD줄씩 쉼): 4K 그림이면 물 무늬 한 벌이 40ms 넘게 걸려서다(workGround.ts BackdropFloorJob이 프레임마다 나눠 부름).
 */

/** 무늬 떼기에서 이만큼 줄을 돌 때마다 쉰다(yield). */
const ROWS_PER_YIELD = 24;

/** 이 픽셀은 칠하지 않는다(바닥 그림이 투명해서 아래의 배경 그림이 비친다). */
export const CLEAR = -1;

/** 원본 그림 픽셀 좌표 사각형 [x0, y0, x1, y1](x1·y1은 들지 않음) */
export type Box = readonly [number, number, number, number];
export type BackdropSource = ImageBitmap | HTMLImageElement;
type Keep = (r: number, g: number, b: number) => boolean;

/**
 * 원본 그림의 한 사각형 픽셀을 읽는다. ImageBitmap은 위아래를 뒤집어 만들었으므로(adventureBackdrop.ts decodeBackdrop, Phaser flipY 규칙)
 * 2D 캔버스에 그릴 때 다시 뒤집는다. <img>는 그대로다.
 */
export function readBox(source: BackdropSource, [x0, y0, x1, y1]: Box): ImageData {
  const w = x1 - x0;
  const h = y1 - y0;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  if (typeof ImageBitmap !== 'undefined' && source instanceof ImageBitmap) {
    ctx.setTransform(1, 0, 0, -1, 0, h);
    ctx.drawImage(source, x0, source.height - y1, w, h, 0, 0, w, h);
  } else {
    ctx.drawImage(source, x0, y0, w, h, 0, 0, w, h);
  }
  return ctx.getImageData(0, 0, w, h);
}

export interface SwatchSpec {
  /** 무늬를 가져올 원본 자리(여럿이면 모두에서 고른다) */
  boxes: readonly Box[];
  /** 무늬로 써도 되는 픽셀인지(원본 색). 연잎·풀·바위처럼 섞이면 안 되는 것을 뺀다. */
  keep: Keep;
  /** 조각 한 변(원본 픽셀) */
  patch: number;
  /** 조각 경계가 흔들리는 폭(원본 픽셀) */
  wobble: number;
  /** 한 조각 안에 keep이 아닌 픽셀이 이 비율까지 있어도 쓴다(오솔길처럼 좁은 곳, 기본 0) */
  allow?: number;
  /**
   * 원본의 큰 밝고 어두운 덩어리를 지울 반지름(원본 픽셀). 주면 픽셀마다 둘레 평균을 빼고 전체 평균을 더해,
   * 다른 자리에서 가져온 조각끼리 밝기가 달라 네모 조각이 보이는 것을 막는다(호수 물처럼 자잘한 결만 남김).
   */
  flatten?: number;
  /**
   * 조각 경계를 흔드는 대신 반 조각씩 어긋난 네 벌을 겹쳐 부드럽게 섞는다(조각 가운데일수록 그 벌을 많이, 경계에서는 0).
   * 섞어도 결의 세기가 줄지 않게 맞춘다. 물처럼 결이 고른 무늬에 쓴다(한 픽셀에 네 번 읽어 조금 느림).
   */
  blend?: boolean;
}

/** 넓이 (w+1)×(h+1) 누적 합에서 [x0, x1)×[y0, y1) 합 */
const boxSum = (t: Float64Array | Int32Array, w: number, x0: number, y0: number, x1: number, y1: number) =>
  t[y1 * (w + 1) + x1] - t[y0 * (w + 1) + x1] - t[y1 * (w + 1) + x0] + t[y0 * (w + 1) + x0];

/** 흔들림 표: 32×32 칸마다 무작위 두 값, 칸 사이는 부드럽게 잇는다(되풀이 주기 32칸). */
const WOBBLE_N = 32;
const WOBBLE = (() => {
  const t = new Float32Array(WOBBLE_N * WOBBLE_N * 2);
  for (let i = 0; i < WOBBLE_N * WOBBLE_N; i++) {
    t[i * 2] = hash2(i, 9131) - 0.5;
    t[i * 2 + 1] = hash2(i, 4337) - 0.5;
  }
  return t;
})();

/** 배경 그림에서 떼어 낸 바닥 무늬 한 가지 */
export class Swatch {
  private readonly regions: ImageData[] = [];
  /** 쓸 수 있는 조각 자리: [region, x, y]를 이어 붙임 */
  private readonly starts: number[] = [];
  private readonly window: number;
  /** 무늬 평균색(조각을 못 찾았을 때와 대신 칠할 때) */
  mean: Color = 0;

  private constructor(
    private readonly spec: SwatchSpec,
    /** 배경 그림 배율(월드 픽셀 / 원본 픽셀) */
    private readonly scale: number,
    private readonly seed: number,
  ) {
    // 조각 하나가 읽는 원본 범위: 흔들림 양쪽 + 섞기 1 + 두 픽셀 사이 값 1
    this.window = Math.ceil(spec.patch + spec.wobble * 2) + 3;
  }

  /** 원본에서 무늬를 떼어 낸다. 픽셀을 도는 곳마다 쉰다(yield*로 부르고, 끝나면 Swatch를 돌려줌). */
  static *build(source: BackdropSource, spec: SwatchSpec, scale: number, seed = 0): Generator<void, Swatch, void> {
    const swatch = new Swatch(spec, scale, seed);
    let sr = 0;
    let sg = 0;
    let sb = 0;
    let n = 0;
    const images: ImageData[] = [];
    for (const box of spec.boxes) {
      images.push(readBox(source, box));
      yield;
    }
    const sums: Int32Array[] = [];
    for (const { width: w, height: h, data } of images) {
      // 버릴 픽셀 누적 합(조각 자리마다 버릴 픽셀 수를 바로 센다)
      const sum = new Int32Array((w + 1) * (h + 1));
      for (let y = 0; y < h; y++) {
        let row = 0;
        for (let x = 0; x < w; x++) {
          const i = (y * w + x) * 4;
          if (spec.keep(data[i], data[i + 1], data[i + 2])) {
            sr += data[i];
            sg += data[i + 1];
            sb += data[i + 2];
            n++;
          } else row++;
          sum[(y + 1) * (w + 1) + x + 1] = sum[y * (w + 1) + x + 1] + row;
        }
        if (y % ROWS_PER_YIELD === ROWS_PER_YIELD - 1) yield;
      }
      sums.push(sum);
    }
    const mr = n ? sr / n : 128;
    const mg = n ? sg / n : 128;
    const mb = n ? sb / n : 128;
    if (spec.flatten) for (let k = 0; k < images.length; k++) yield* flattenImage(images[k], sums[k], spec.flatten, [mr, mg, mb]);
    for (let k = 0; k < images.length; k++) {
      const image = images[k];
      const sum = sums[k];
      const { width: w, height: h } = image;
      const win = swatch.window;
      const limit = Math.floor((spec.allow ?? 0) * win * win);
      const region = swatch.regions.length;
      for (let y = 0; y + win <= h; y += 2) {
        for (let x = 0; x + win <= w; x += 2) {
          const bad = sum[(y + win) * (w + 1) + x + win] - sum[y * (w + 1) + x + win] - sum[(y + win) * (w + 1) + x] + sum[y * (w + 1) + x];
          if (bad <= limit) swatch.starts.push(region, x, y);
        }
        if (y % (ROWS_PER_YIELD * 2) === ROWS_PER_YIELD * 2 - 2) yield;
      }
      swatch.regions.push(image);
    }
    swatch.mean = (Math.round(mr) << 16) | (Math.round(mg) << 8) | Math.round(mb);
    return swatch;
  }

  /** 쓸 수 있는 조각 자리 수(확인용) */
  get patches() {
    return this.starts.length / 3;
  }

  /** 바닥 그림 픽셀 (sx, sy)의 색 */
  at(sx: number, sy: number): Color {
    const count = this.starts.length / 3;
    if (!count) return this.mean;
    const { patch, wobble } = this.spec;
    // 원본 픽셀 단위 자리
    const u = sx / this.scale;
    const v = sy / this.scale;
    if (this.spec.blend) return this.blended(u, v, count);
    // 조각 경계 흔들기: 표를 조각 반 크기마다 한 칸으로 읽어 부드럽게 잇고, 픽셀마다 조금 섞는다.
    const fu = (u / patch) * 2;
    const fv = (v / patch) * 2;
    const iu = Math.floor(fu);
    const iv = Math.floor(fv);
    const tu = fu - iu;
    const tv = fv - iv;
    const a = (((iv & (WOBBLE_N - 1)) * WOBBLE_N + (iu & (WOBBLE_N - 1))) << 1) | 0;
    const b = (((iv & (WOBBLE_N - 1)) * WOBBLE_N + ((iu + 1) & (WOBBLE_N - 1))) << 1) | 0;
    const c = ((((iv + 1) & (WOBBLE_N - 1)) * WOBBLE_N + (iu & (WOBBLE_N - 1))) << 1) | 0;
    const d = ((((iv + 1) & (WOBBLE_N - 1)) * WOBBLE_N + ((iu + 1) & (WOBBLE_N - 1))) << 1) | 0;
    const su = tu * tu * (3 - 2 * tu);
    const sv = tv * tv * (3 - 2 * tv);
    const dither = hash2(sx + this.seed * 131, sy) - 0.5;
    const ju = (WOBBLE[a] + (WOBBLE[b] - WOBBLE[a]) * su + (WOBBLE[c] - WOBBLE[a]) * sv + (WOBBLE[a] - WOBBLE[b] - WOBBLE[c] + WOBBLE[d]) * su * sv) * 2 * wobble + dither;
    const jv =
      (WOBBLE[a + 1] + (WOBBLE[b + 1] - WOBBLE[a + 1]) * su + (WOBBLE[c + 1] - WOBBLE[a + 1]) * sv + (WOBBLE[a + 1] - WOBBLE[b + 1] - WOBBLE[c + 1] + WOBBLE[d + 1]) * su * sv) * 2 * wobble -
      dither;
    const cu = Math.floor((u + ju) / patch);
    const cv = Math.floor((v + jv) / patch);
    const k = Math.floor(hash2(cu * 7 + this.seed * 977, cv * 13 + this.seed) * count) * 3;
    // 조각 안 자리(흔들림만큼 앞에서 시작) → 원본 자리
    this.sample(k, wobble + 1 + (u - cu * patch), wobble + 1 + (v - cv * patch));
    const t = this.tmp;
    return (Math.round(t[0]) << 16) | (Math.round(t[1]) << 8) | Math.round(t[2]);
  }

  private readonly tmp = new Float64Array(3);

  /** 조각 k 안 (x, y)의 색을 두 픽셀 사이 값(배경 그림을 키울 때와 같은 LINEAR)으로 tmp에 */
  private sample(k: number, x: number, y: number) {
    const image = this.regions[this.starts[k]];
    const w = image.width;
    const src = image.data;
    x += this.starts[k + 1];
    y += this.starts[k + 2];
    const x0 = x | 0;
    const y0 = y | 0;
    const fx = x - x0;
    const fy = y - y0;
    const i = (y0 * w + x0) * 4;
    const j = i + w * 4;
    const r0 = src[i] + (src[i + 4] - src[i]) * fx;
    const r1 = src[j] + (src[j + 4] - src[j]) * fx;
    const g0 = src[i + 1] + (src[i + 5] - src[i + 1]) * fx;
    const g1 = src[j + 1] + (src[j + 5] - src[j + 1]) * fx;
    const b0 = src[i + 2] + (src[i + 6] - src[i + 2]) * fx;
    const b1 = src[j + 2] + (src[j + 6] - src[j + 2]) * fx;
    this.tmp[0] = r0 + (r1 - r0) * fy;
    this.tmp[1] = g0 + (g1 - g0) * fy;
    this.tmp[2] = b0 + (b1 - b0) * fy;
  }

  /** 반 조각씩 어긋난 네 벌을 섞은 색(spec.blend). 무게는 조각 안 자리의 삼각형 곱이라 네 벌 합이 늘 1이다. */
  private blended(u: number, v: number, count: number): Color {
    const P = this.spec.patch;
    const mean = this.mean;
    const mr = (mean >> 16) & 255;
    const mg = (mean >> 8) & 255;
    const mb = mean & 255;
    let r = 0;
    let g = 0;
    let b = 0;
    let ww = 0;
    for (let n = 0; n < 4; n++) {
      const pu = u / P + (n & 1) * 0.5;
      const pv = v / P + (n >> 1) * 0.5;
      const cu = Math.floor(pu);
      const cv = Math.floor(pv);
      const lu = pu - cu;
      const lv = pv - cv;
      const w = (1 - Math.abs(2 * lu - 1)) * (1 - Math.abs(2 * lv - 1));
      if (w <= 0) continue;
      const k = Math.floor(hash2(cu * 7 + n * 7919 + this.seed * 977, cv * 13 + n * 104729 + this.seed) * count) * 3;
      this.sample(k, 1 + lu * P, 1 + lv * P);
      r += w * (this.tmp[0] - mr);
      g += w * (this.tmp[1] - mg);
      b += w * (this.tmp[2] - mb);
      ww += w * w;
    }
    const f = ww > 0 ? 1 / Math.sqrt(ww) : 0;
    const cr = Math.max(0, Math.min(255, Math.round(mr + r * f)));
    const cg = Math.max(0, Math.min(255, Math.round(mg + g * f)));
    const cb = Math.max(0, Math.min(255, Math.round(mb + b * f)));
    return (cr << 16) | (cg << 8) | cb;
  }
}

/**
 * 픽셀마다 반지름 radius 안 keep 픽셀 평균을 빼고 mean을 더한다(큰 밝기 덩어리를 지우고 자잘한 결만 남김).
 * bad는 버릴 픽셀 누적 합(Swatch가 만든 것)이다. 버릴 픽셀은 평균에 넣지 않는다.
 */
function* flattenImage(image: ImageData, bad: Int32Array, radius: number, mean: readonly [number, number, number]): Generator<void, void, void> {
  const { width: w, height: h, data } = image;
  const tables: Float64Array[] = [];
  for (let c = 0; c < 3; c++) {
    const t = new Float64Array((w + 1) * (h + 1));
    for (let y = 0; y < h; y++) {
      let row = 0;
      for (let x = 0; x < w; x++) {
        const okBefore = bad[(y + 1) * (w + 1) + x + 1] - bad[(y + 1) * (w + 1) + x] - bad[y * (w + 1) + x + 1] + bad[y * (w + 1) + x] === 0;
        if (okBefore) row += data[(y * w + x) * 4 + c];
        t[(y + 1) * (w + 1) + x + 1] = t[y * (w + 1) + x + 1] + row;
      }
      if (y % ROWS_PER_YIELD === ROWS_PER_YIELD - 1) yield;
    }
    tables.push(t);
  }
  const out = new Uint8ClampedArray(data.length);
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - radius);
    const y1 = Math.min(h, y + radius + 1);
    for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - radius);
      const x1 = Math.min(w, x + radius + 1);
      const good = (x1 - x0) * (y1 - y0) - boxSum(bad, w, x0, y0, x1, y1);
      const i = (y * w + x) * 4;
      for (let c = 0; c < 3; c++) out[i + c] = good > 0 ? data[i + c] - boxSum(tables[c], w, x0, y0, x1, y1) / good + mean[c] : data[i + c];
      out[i + 3] = data[i + 3];
    }
    if (y % ROWS_PER_YIELD === ROWS_PER_YIELD - 1) yield;
  }
  data.set(out);
}

/** 원본에서 오려 낸 작은 그림(연잎 등). keep이 아닌 픽셀은 CLEAR다. */
export interface Stamp {
  w: number;
  h: number;
  pixels: Int32Array;
}

export function cutStamps(source: BackdropSource, boxes: readonly Box[], keep: Keep): Stamp[] {
  return boxes.map((box) => {
    const { width: w, height: h, data } = readBox(source, box);
    const pixels = new Int32Array(w * h);
    for (let p = 0; p < w * h; p++) {
      const i = p * 4;
      pixels[p] = keep(data[i], data[i + 1], data[i + 2]) ? (data[i] << 16) | (data[i + 1] << 8) | data[i + 2] : CLEAR;
    }
    return { w, h, pixels };
  });
}

/** 오려 낸 그림을 배경 배율로 (cx, cy)에 가운데 맞춰 놓았을 때 바닥 픽셀 (sx, sy)의 색. 그림 밖이면 CLEAR. */
export function stampAt(stamp: Stamp, scale: number, cx: number, cy: number, sx: number, sy: number): Color {
  const x = Math.floor((sx + 0.5 - cx) / scale + stamp.w / 2);
  const y = Math.floor((sy + 0.5 - cy) / scale + stamp.h / 2);
  if (x < 0 || y < 0 || x >= stamp.w || y >= stamp.h) return CLEAR;
  return stamp.pixels[y * stamp.w + x];
}
