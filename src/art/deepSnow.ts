import { hash2 } from './pixels';

/**
 * 눈이 깊은 맵(2026-12-20 눈 고원, hillMaps.ts deepSnow)에 서는 나무·소품에 두꺼운 눈을 얹은 사본. 새 그림 파일은 없고, 그림마다 한 번 만들어 텍스처로 쓴다.
 * 크리스마스의 눈(xmas.ts snowCapTexture, 가장자리 2px)과 달리 잎의 밝은 자리와 오두막 지붕까지 덮는다. 크리스마스와 상관없이 쓴다.
 * 대표 장소와 유적(land/, ruin/)은 다른 언덕 맵에서도 크리스마스에 이 눈을 얹는다(GameScene snowyTexture).
 */

/** 그늘진 눈부터 볕 받은 눈까지 */
const SNOW = [0xb4c5da, 0xcddaea, 0xe2ebf5, 0xf3f8fd, 0xffffff];
/** 지붕을 통째로 덮는 집 그림: 지붕 안의 한 점. 여기서 이어진 이엉 빛깔을 모두 눈으로 바꾼다(들보에서 멈춰 벽과 박공은 그대로). */
const ROOFS: Record<string, readonly [number, number]> = { cabin: [40, 40], 'cabin-x': [88, 40], 'cabin-back': [40, 40], 'cabin-x-back': [88, 40] };
/** 지붕 면(art px 다각형)에 두껍게 쌓이는 집 그림(2026-12-29 목장). 처마 쪽은 군데군데 지붕이 비친다. '-x'는 거울이고 skip은 굴뚝과 탑이 선 네모 자리다. */
const BARN_ROOF = { face: [[50, 19], [160, 58], [148, 61], [138, 74], [126, 90], [120, 106], [112, 134], [1, 96], [10, 72], [17, 54], [31, 34]], skip: [75, 0, 110, 45] } as const;
const KEEPER_ROOF = { face: [[37, 6], [72, 18], [88, 34], [90, 38], [82, 52], [70, 72], [1, 50], [9, 32], [24, 20]], skip: [70, 0, 92, 34] } as const;
const SNOW_ROOFS: Record<string, { face: readonly (readonly [number, number])[]; skip?: readonly [number, number, number, number] }> = {
  barn: BARN_ROOF,
  'barn-back': BARN_ROOF,
  keeper: KEEPER_ROOF,
  'keeper-back': KEEPER_ROOF,
  coop: { face: [[82, 1], [115, 28], [73, 48], [46, 18]] },
  'coop-back': { face: [[56, 1], [91, 28], [49, 48], [22, 18]] },
};
/** 잎에 눈이 얹히는 그림의 이름 */
const LEAFY = /fir|pine|oak|tree|bush/;

/** name: 텍스처 이름이나 블록 프레임 이름. 나무인지와 오두막 지붕인지를 이것으로 안다. */
export function deepSnowArt(source: CanvasImageSource, width: number, height: number, name = ''): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(source, 0, 0);
  const pixels = ctx.getImageData(0, 0, width, height);
  const { data } = pixels;
  const from = data.slice();
  const light = (i: number) => from[i] * 0.3 + from[i + 1] * 0.59 + from[i + 2] * 0.11;
  const solid = (x: number, y: number) => y < height && from[(y * width + x) * 4 + 3] > 128;
  const put = (x: number, y: number, tone: number, alpha = 1) => {
    const i = (y * width + x) * 4;
    const c = SNOW[Math.max(0, Math.min(SNOW.length - 1, Math.round(tone)))];
    data[i] = data[i] * (1 - alpha) + ((c >> 16) & 255) * alpha;
    data[i + 1] = data[i + 1] * (1 - alpha) + ((c >> 8) & 255) * alpha;
    data[i + 2] = data[i + 2] * (1 - alpha) + (c & 255) * alpha;
  };

  // 잎: 밝은 절반이 눈이다(가지마다 얹힌 것처럼 보임).
  if (LEAFY.test(name)) {
    const leaf = (i: number) => from[i + 3] > 128 && from[i + 1] >= from[i] && from[i + 1] > from[i + 2] - 24 && from[i + 1] > 46;
    const lights: number[] = [];
    for (let i = 0; i < from.length; i += 4) if (leaf(i)) lights.push(light(i));
    lights.sort((a, b) => a - b);
    const mid = lights[Math.floor(lights.length * 0.56)] ?? 255;
    const top = lights[Math.floor(lights.length * 0.97)] ?? 255;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4;
        if (leaf(i) && light(i) >= mid + (hash2(x, y) - 0.5) * 8) put(x, y, 1.4 + ((light(i) - mid) / Math.max(1, top - mid)) * 2.6);
      }
    }
  }

  const roof = ROOFS[name];
  if (roof) {
    const straw = (i: number) => from[i + 3] > 128 && from[i] > 112 && from[i] - from[i + 2] > 72;
    const seen = new Uint8Array(width * height);
    const todo = [roof[0] + roof[1] * width];
    while (todo.length) {
      const at = todo.pop()!;
      if (seen[at] || !straw(at * 4)) continue;
      seen[at] = 1;
      const x = at % width;
      const y = (at - x) / width;
      put(x, y, light(at * 4) < 130 ? 1 : hash2(x >> 1, y >> 1) > 0.86 ? 2 : light(at * 4) > 200 ? 4 : 3);
      if (x > 0) todo.push(at - 1);
      if (x < width - 1) todo.push(at + 1);
      if (y > 0) todo.push(at - width);
      if (y < height - 1) todo.push(at + width);
    }
  }
  // 집과 등 밑에 그려진 모래 바닥도 눈이다.
  if (roof || name === 'work-lantern') {
    for (let i = 0; i < from.length; i += 4) {
      if (from[i + 3] > 40 && from[i] > 150 && from[i] - from[i + 1] < 34 && from[i] - from[i + 2] > 36 && i > from.length * 0.6) put((i / 4) % width, Math.floor(i / 4 / width), 2);
    }
  }

  // 큰 돌 수호상: 어두운 돌이라 옷 주름·칼·받침의 밝은 턱마다 눈을 얹는다(두건 안의 얼굴은 빼고).
  if (name.startsWith('land/guardian')) {
    const at = (x: number, y: number) => (x >= 0 && x < width && solid(x, y) ? light((y * width + x) * 4) : -1);
    for (let y = 42; y < height - 2; y++) {
      for (let x = 0; x < width; x++) {
        const over = at(x, y - 1);
        const here = at(x, y);
        if (over < 0 || over >= 62 || here <= 58 || here - over <= 20) continue;
        if ([-2, -1, 1, 2].filter((i) => at(x + i, y) - at(x + i, y - 1) > 14).length < 2) continue;
        put(x, y, 4);
        if (solid(x, y + 1)) put(x, y + 1, 2);
      }
    }
  }

  const place = name.startsWith('ranch/place/') ? name.slice(12) : '';
  const cover = SNOW_ROOFS[place.replace('-x', '')];
  if (cover) {
    const { face, skip } = cover;
    const mirror = place.includes('-x');
    const inside = (x: number, y: number) => {
      let on = false;
      for (let i = 0, j = face.length - 1; i < face.length; j = i++) {
        const [ax, ay] = face[i];
        const [bx, by] = face[j];
        if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) on = !on;
      }
      return on;
    };
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const px = mirror ? width - 1 - x : x;
        const i = (y * width + x) * 4;
        if (from[i + 3] < 129 || !inside(px, y)) continue;
        // 탑과 굴뚝 자리에서는 지붕 빛깔(붉은 기와, 짚)만 덮는다.
        if (skip && px >= skip[0] && px <= skip[2] && y < skip[3] && (y < skip[3] * 0.5 || !(from[i] > from[i + 1] * 1.18 && from[i] - from[i + 2] > 44))) continue;
        // 처마까지 남은 길이: 가까울수록 듬성듬성하다.
        let eave = 0;
        while (eave < 14 && inside(px, y + eave)) eave += 2;
        const clump = hash2(px >> 3, (y - (px >> 1)) >> 2) * 0.6 + hash2(px >> 1, y >> 1) * 0.4;
        if (eave < 12 && clump > 0.42 + eave * 0.035) continue;
        const l = light(i);
        put(x, y, l < 60 ? 1 : l < 92 ? 2 : hash2(px >> 2, y >> 1) > 0.8 ? 2 : 3, l < 60 ? 0.7 : 0.95);
      }
    }
  }

  // 위를 향한 가장자리마다 두꺼운 눈. 얇은 것(밧줄, 막대)은 반만 덮어 무엇인지 알아보게 한다.
  const most = name.startsWith('camp/tent') ? 7 : width > 40 ? 4 : 3;
  for (let x = 0; x < width; x++) {
    const thick = most + Math.floor(hash2(x >> 1, 7) * 2.4);
    for (let y = 0; y < height; y++) {
      if (!solid(x, y)) continue;
      let end = y + 1;
      while (end < height && solid(x, end)) end++;
      const n = Math.min(thick, Math.ceil((end - y) / 2.5));
      for (let k = 0; k < n; k++) put(x, y + k, n > 1 && k === n - 1 ? 1 : k ? 3 : 4, n > 1 && k === n - 1 ? 0.75 : 1);
      y = end;
    }
  }
  ctx.putImageData(pixels, 0, 0);
  return canvas;
}
