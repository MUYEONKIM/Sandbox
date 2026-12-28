import type { HillMap } from '../game/hillMaps';
import type { IceWall, Outland } from '../game/outland';
import { lineGap } from '../game/rifts';
import type { HillView } from '../game/terrain';
import { ORIGIN_X, ORIGIN_Y, turnPoint } from '../iso';
import { dots, GOLD, ICE, plate, plates, shelfSide, SIDE } from './dragonLook';
import { HILL_LOOKS, type LookPoint } from './hillLook';
import { hueField } from './hueField';
import { hash2 } from './pixels';
import { mix, mul } from './terrainArt';
import { noise } from './workGround';

/**
 * 얼어붙은 산속 굴의 바깥(Outland.still.den, 2026-12-28): 찬 안개가 고인 깊은 얼음 틈, 부러진 얼음 턱, 얼음 기둥과 고드름이 달린 굴벽.
 * 벽은 보는 방향에서 뒤에 오는 변만 높이 서고 앞에 오는 변에는 턱만 남는다. 방향마다 한 번 굽고 매 프레임 하는 일은 없다.
 */
const DEEP = 0x0a111c;
/** 안개의 빛깔: 틈의 어두운 바닥에서 짙게 고인 데까지 */
const HAZE = [0x0d1521, 0x121c2a, 0x182434, 0x1f2d3f, 0x27384b, 0x314457];
const GOLDEN = 0xd8a24a;
const BLUE = 0x5a9cc8;
/** 얼음 턱의 층: 깨진 판의 가운데가 땅에서 이만큼(칸) 안이면 그 높이(px)다. */
const SHELVES = [
  [0.34, 0],
  [1.05, -11],
  [2.05, -34],
] as const;
/** 마지막 층 밑으로 보이는 옆면의 길이(px). 안개에 묻히며 사라진다. */
const SINK = 78;
const NOTHING = -999;
const PAD = 6;
const FINE = 8;
const STONE = [0x0e1521, 0x18222f, 0x222f40, 0x2d3c50, 0x3a4b61, 0x4b5e75, 0x62778e, 0x8497aa];

const pack = (c: number) => (0xff000000 | ((c & 255) << 16) | (c & 0xff00) | (c >> 16)) >>> 0;
const unpack = (v: number) => ((v & 255) << 16) | (v & 0xff00) | ((v >> 16) & 255);
const smooth = (a: number, b: number, v: number) => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** 벽의 두 끝(월드 칸)과 방 안쪽을 보는 방향 */
function wallLine({ side, at, from, to }: IceWall) {
  const upright = side === 'east' || side === 'west';
  const inward = side === 'east' || side === 'south' ? -1 : 1;
  return upright ? { a: { x: at, y: from }, b: { x: at, y: to }, dx: inward, dy: 0 } : { a: { x: from, y: at }, b: { x: to, y: at }, dx: 0, dy: inward };
}

/** 땅과 벽 밑까지의 거리(칸)를 1/8칸마다 잰 것. 네 방향이 함께 쓴다. */
const fields = new WeakMap<HillMap, { d: Float32Array; n: number }>();
function* gapField(data: HillMap, view: HillView): Generator<void, { d: Float32Array; n: number }, void> {
  const kept = fields.get(data);
  if (kept) return kept;
  const { hill } = view;
  const { size } = hill;
  const n = (size + PAD * 2) * FINE + 1;
  const d = new Float32Array(n * n).fill(9);
  const land = (x: number, y: number) => x >= 0 && y >= 0 && x < size && y < size && !hill.isOutside(x, y);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (!land(x, y)) continue;
      const far = land(x + 1, y) && land(x - 1, y) && land(x, y + 1) && land(x, y - 1) ? 0 : 3.2;
      for (let j = Math.max(0, Math.floor((y - far + PAD) * FINE)); j <= Math.min(n - 1, (y + 1 + far + PAD) * FINE); j++) {
        for (let i = Math.max(0, Math.floor((x - far + PAD) * FINE)); i <= Math.min(n - 1, (x + 1 + far + PAD) * FINE); i++) {
          const px = i / FINE - PAD;
          const py = j / FINE - PAD;
          const v = Math.hypot(Math.max(x - px, 0, px - x - 1), Math.max(y - py, 0, py - y - 1));
          if (v < d[i + j * n]) d[i + j * n] = v;
        }
      }
    }
    if ((y & 7) === 7) yield;
  }
  const made = { d, n };
  fields.set(data, made);
  return made;
}

interface Pillar {
  t: number;
  half: number;
  top: number;
  seed: number;
}

/** 벽에 기댄 금화 언덕의 높이(px). 금화가 흘러내린 자리마다 어깨가 진다. */
function pile(gold: NonNullable<IceWall['gold']>, t: number) {
  let high = 0;
  for (const [mid, half, up, lean = 0] of gold) {
    const off = (t - mid) / (half * (t > mid ? 1 + lean : 1 - lean));
    if (Math.abs(off) >= 1) continue;
    // 꼭대기는 뭉툭하고, 길게 흘러내린 쪽은 중간에 한 번 어깨가 진다.
    const k = Math.abs(off);
    const body = k < 0.16 ? 1 : (0.5 + 0.5 * Math.cos(((k - 0.16) / 0.84) * Math.PI)) ** 0.85;
    const shoulder = Math.max(0, 1 - Math.abs(k - 0.58) / 0.2) * 0.12 * (half > 3 ? 1 : 0);
    high = Math.max(high, up * (body + shoulder) * (0.88 + noise(t * 1.1 + 40, mid, 91) * 0.24));
  }
  return Math.round(high + (high > 6 ? (noise(t * 5 + 40, 3, 92) - 0.5) * 5 : 0));
}

/** 금화 한 닢(7×4px)의 글자 그림: 0 테, 1 그늘, 2 겉, 3 빛 */
const COIN = [' 00000 ', '0332210', '0222110', ' 00000 '];

/** 언덕에 반쯤 묻힌 것: 칼자루, 잔, 상자 모서리, 왕관, 방패. 글자마다 KEEP의 빛깔 */
const BURIED = [
  ['  kddl', '  haagn', '   cim', '   mmm', '    mcn', '    ncm', '     jcn   kl', '     nclnkibk', '     njabjnn', '    mabcln', '   fafnnlin', '  icnnndcgl', '  nn   gbfdn', '        bcgm', '        bagdn', '        habglj', '         aaggjc', '         ibbglj', '          dbjkn', '          dadgm', '           bbjh', '           gbdg'],
  ['           il', '         mbabl', '         mbacl', '          lfim', '         mfmn', '         fjln', '        ncfn', '        jcln', '    ddkmcjn', '   mbcadjln', '    njcabgn', '     nmcfccin', '     linnkfcgn', '     gcjinmlm', '    mabjl', '   lbbggn', '   laafgn', '   dagfm', '  maagdn', '  iafgl', ' ndagdm', ' kbcign', ' acggl', 'mabidn'],
  ['', '  mgggfggm', ' gbmmljffagm', 'iannnmjljjah', 'mbaaddfaaaam', 'ncfcccfgdgg', 'ncbacffmdmg', ' mcbcffjdnd', '  lccfjldnd', 'n njfjkmn', 'jjfnmln', '   mjfn', '   fjfn', '   jjfnl', '   lcfllm', '   fcflgl'],
  ['', '        ffjlnnnlj', '      ikkkdaaaaaddm', '     jlkaabbbbddcaad', '   iilbbadgmnnmigbcaak', '   ildadkmkjefjjlldaaa', '  ckdddmliedefffeimddad', ' cigbgnifdgefgdegflmdgak', ' jlddmjhgfeddhdeefjjkdbd', ' mddkkdfeidedgcefgefldeg', 'clddmfgeejcjjhgdfiggkgddk', 'fhdkjfeddidbbdkgkefgfkedk', 'lgdmgdgffddaaddiiegfglddh', 'mdhkfkddkgaaadgkhghgglddk', 'lgkkiiiiiidddghkgggdglddk', 'kdkihdeeikhgkiklififikgdk', ' gkhgddhkhkkkkilgdghjkdh', ' gkhghhhikgkihlkfgggikgk', ' ikihkhggllkkmljfhijkggl', '  ikhhfekiikkkiighiflhk', '   lhhhhighiiigikhcccc', '   fcfkkhghgkihikccccc', '     cllhhiiklkjfcbb', '      lkkkfcfcccfki'],
  ['', '     mkkm', '    hbbikm', '  igagnjeelm', ' lddgkceebbekm', ' eahlfecceecchlmm', 'megdbdheecefhdabgln', 'mennhbbdhhfgaagilkm', 'kdmnnnjbbbidddllnlin', 'kemnmnnnkgabgmmnllkn', 'kgmmmnmmnnkdlnlkkkkn', 'kknnmkkjkmlgkmjlklkn', 'ekmccffkkmhelmjlllkn', 'gmmcccfffldgmlklllln', 'kfccfjccckdkmlkmlkknm', 'jfbbbcnhjmckmmkjkmnkk', 'ccjjjcccfmdknklmnmkkk', '  ccmbabcigkmmnmkkk', '    nkcfmigmnmkkk', '      nnmnmnlak', '        kkkkk'],
  ['           i', '           iil', '     ii    mjf', '     iejmnlfien', ' m  nefiifilbfm', ' fnmiijiekhcejl', ' femmnnbcbcefiin', ' lccebabcbeefinijn', ' nfccbbaccbgnmlflfi', 'mkjfccbbbhnnjfjjmein', 'kkmghgknnmjfcbcckllm'],
];
const KEEP: Record<string, number> = { a: 0xc9c2a9, b: 0xa19783, c: 0x9b7d51, d: 0x717983, e: 0x77695a, f: 0x755941, g: 0x585e65, h: 0x555153, i: 0x4e4745, j: 0x4a3d38, k: 0x363940, l: 0x2d2a2e, m: 0x1e1e24, n: 0x0c0c10 };

/** 굴벽의 한 점. t: 벽을 따라 잰 px, z: 밑에서 잰 높이. warm은 스민 금빛의 세기 */
function face(t: number, z: number, high: number, pillars: readonly Pillar[], seed: number, light: number, X: number, Y: number) {
  const flick = (dots(X, Y) - 0.5) * 0.5;
  // 얼음 기둥: 위아래가 넓고 허리가 가늘다.
  for (const p of pillars) {
    const flare = 1 + Math.max(0, 1 - z / 20) ** 2 * 0.9 + Math.max(0, z / p.top - 0.55) * 0.9;
    const off = (t - p.t + Math.sin(z * 0.06 + p.seed) * 1.4) / (p.half * flare);
    if (Math.abs(off) > 1) continue;
    if (Math.abs(off) > 1 - 1 / p.half) return ICE[0];
    const rib = Math.sin(off * 7 + p.seed * 3 + Math.sin(z * 0.05) * 0.8);
    const crack = Math.abs(((z * 0.6 + off * 9 + p.seed * 7) % 31) - 15) < 0.5;
    const tone = (2.9 - off * 1.7 + rib * 0.55 + (off < -0.45 && off > -0.72 ? 1.3 : 0) + (crack ? 1.2 : 0)) * light + flick;
    return ICE[Math.max(0, Math.min(6, Math.round(tone)))];
  }
  // 처마: 벽의 가운데 높이에 튀어나온 턱에서 고드름이 이빨처럼 드리운다.
  for (const [k, part] of [[0, 0.66], [1, 0.36]] as const) {
    const eave = high * part + noise(t / 40 + 9 + k * 5, seed + 3, 81) * 22 - 11;
    if (k && noise(t / 60 + 30, seed, 82) < 0.52) continue;
    const step = 7;
    const tooth = Math.floor(t / step);
    const mid = (tooth + 0.5) * step + (hash2(tooth + 9, seed + k) - 0.5) * 2;
    const long = (6 + hash2(tooth + 31, seed * 3 + k) ** 1.6 * 30) * (k ? 0.7 : 1);
    const down = eave - z;
    if (down >= 0 && down < long) {
      const off = (t - mid) / (3.6 * (1 - down / long) + 0.35);
      if (Math.abs(off) <= 1) return ICE[Math.max(1, Math.min(6, Math.round((off < -0.25 ? 5 : off < 0.35 ? 3.8 : 2) * light + flick)))];
    }
    if (down < 0 && down > -3) return ICE[Math.max(1, Math.min(6, Math.round((down > -2 ? 4 : 5) * light)))];
    // 처마 밑의 그늘
    if (down >= 0 && down < 9) light *= 0.72 + down * 0.03;
  }
  // 바위: 각지게 갈라진 큰 면. 위를 보는 면에는 서리가 앉는다.
  const { gap, one } = plates(t / 30, z / 24 + (t / 30) * 0.35, 1, seed);
  if (gap < 0.06) return STONE[1];
  const up = noise(t / 9 + 40, z / 7 + 40, 64);
  if (one > 0.52 && gap < 0.2 && up > 0.42) return STONE[7 - (up < 0.6 ? 1 : 0)];
  return STONE[Math.max(1, Math.min(7, Math.round((2.5 + one * 1.9 + (up - 0.5) * 1.1) * light + flick)))];
}

export function* paintDenSteps(data: HillMap, out: Outland, view: HillView, frame: { left: number; top: number; width: number; height: number }, fade: (dst: Uint32Array, y: number) => void): Generator<void, HTMLCanvasElement, void> {
  const { left, top, width: W, height: H } = frame;
  const { r, hill } = view;
  const { size } = hill;
  const den = out.still!.den!;
  const seed = out.seed ?? 0;
  const back = (4 - r) % 4;
  const image = new ImageData(W, H);
  const dst = new Uint32Array(image.data.buffer);
  const blend = (X: number, Y: number, c: number, k: number) => {
    if (X < 0 || Y < 0 || X >= W || Y >= H || k <= 0) return;
    dst[X + Y * W] = pack(mix(unpack(dst[X + Y * W]), c, Math.min(1, k)));
  };
  const screen = (x: number, y: number) => {
    const v = turnPoint(x, y, r, size);
    return { x: Math.round(ORIGIN_X + (v.x - v.y) * 16 - left), y: Math.round(ORIGIN_Y + (v.x + v.y) * 8 - top) };
  };
  const { d: gaps, n } = yield* gapField(data, view);
  const gapAt = (x: number, y: number) => {
    const i = Math.round((x + PAD) * FINE);
    const j = Math.round((y + PAD) * FINE);
    return i < 0 || j < 0 || i >= n || j >= n ? 9 : gaps[i + j * n];
  };
  const hues = hueField(data, size);
  const hue = [0, 0, 0];

  // 틈: 아래로 고인 찬 안개가 옆으로 길게 눕는다.
  for (let Y = 0; Y < H; Y++) {
    for (let X = 0; X < W; X++) {
      const sx = X + left;
      const sy = Y + top;
      const v = noise(sx / 210 + 40 + seed, sy / 46 + 40, 61) * 0.62 + noise(sx / 70 + 40, sy / 15 + 40, 62) * 0.38;
      dst[X + Y * W] = pack(HAZE[Math.max(0, Math.min(5, Math.floor((v - 0.3) * 9.5 + (dots(X, Y) - 0.5) * 0.9)))]);
    }
    if ((Y & 31) === 31) yield;
  }

  // 먼 굴벽의 고드름 그림자: 무리 지어 드리우고 위는 어둠에 묻힌다.
  for (let j = 0; j < H / 170; j++) {
    for (let i = 0; i < W / 230; i++) {
      if (hash2(i * 7 + 3 + seed, j * 11 + 5) < 0.34) continue;
      const cx = (i + 0.15 + hash2(i + 9, j + 2) * 0.7) * 230;
      const cy = (j + 0.1 + hash2(i + 4, j + 60) * 0.5) * 170;
      const many = 5 + Math.floor(hash2(i + 5, j + 71) * 5);
      const tone = mix(DEEP, 0x45617a, 0.34 + hash2(i, j + 8) * 0.3);
      for (let m = 0; m < many; m++) {
        const X0 = Math.round(cx + (m - many / 2) * 17 + hash2(i * 31 + m, j) * 9);
        const long = 26 + Math.round(hash2(i * 3 + m, j + 80) ** 1.5 * 86);
        const half = 3 + long / 17;
        for (let k = 0; k < long; k++) {
          const w = half * (1 - k / long);
          const on = smooth(0, 0.5, k / long);
          for (let x = -Math.floor(w); x <= w; x++) if (on > dots(X0 + x, Math.round(cy) + k)) blend(X0 + x, Math.round(cy) + k, x < -w * 0.3 ? mul(tone, 1.28) : tone, 0.8);
        }
      }
    }
    yield;
  }

  // 얼음 턱: 화면의 땅 자리마다 높이를 정하고, 뒤에서 앞으로 윗면과 옆면을 칠한다.
  const look = HILL_LOOKS[data.look!];
  const point: LookPoint = { gx: 0, gy: 0, sx: 0, sy: 0, h: 0, level: 0, near: 1, foot: 1, path: -1, wide: 0, fine: 0, stone: false, grass: false, dirt: false, hue };
  const half = data.pathHalf + 0.0001;
  const place = (X: number, Y: number) => {
    const u = (X + left + 0.5 - ORIGIN_X) / 16;
    const v = (Y + top + 0.5 - ORIGIN_Y) / 8;
    return turnPoint((u + v) / 2, (v - u) / 2, back, size);
  };
  const shelf = (x: number, y: number) => {
    const g = gapAt(x, y);
    if (g <= 0.1) return 0;
    if (g > 3.1) return NOTHING;
    plates(x, y, 0.92, seed);
    // 길이 나가는 쪽은 턱이 더 멀리까지 남는다.
    const mid = Math.min(g, gapAt(plate.x, plate.y)) + (plate.one - 0.5) * 0.9 + (plate.gap < 0.045 ? 0.16 : 0);
    for (const [reach, high] of SHELVES) if (mid < reach) return high;
    return NOTHING;
  };
  const Y0 = Math.max(0, ORIGIN_Y - PAD * 8 - top);
  const Y1 = Math.min(H - 1, ORIGIN_Y + (size * 2 + PAD) * 8 - top);
  const high = new Int16Array(W * (Y1 - Y0 + 1));
  for (let Y = Y0; Y <= Y1; Y++) {
    for (let X = 0; X < W; X++) {
      const p = place(X, Y);
      high[X + (Y - Y0) * W] = shelf(p.x, p.y);
    }
    if ((Y & 15) === 15) yield;
  }
  for (let X = 0; X < W; X++) {
    for (let Y = Y0; Y < Y1; Y++) {
      const z = high[X + (Y - Y0) * W];
      if (z === NOTHING) continue;
      const p = place(X, Y);
      const glow = hues.read(p.x, p.y, hue);
      const at = Y - z;
      if (at < H) {
        point.gx = p.x;
        point.gy = p.y;
        point.sx = X + left;
        point.sy = Y + top;
        point.lip = z ? 0.2 : 1;
        point.path = z ? -1 : half - data.paths.reduce((best, line) => Math.min(best, lineGap(line, p.x, p.y)), 9);
        point.glow = glow;
        // 낮은 턱일수록 안개에 묻힌다.
        dst[X + at * W] = pack(mix(mul(look.ground(point), 1 + z * 0.006), HAZE[4], -z * 0.009));
      }
      const next = high[X + (Y + 1 - Y0) * W];
      if (next >= z) continue;
      const free = next === NOTHING;
      const thick = free ? SINK : z - next;
      const lean = (X > 1 ? high[X - 2 + (Y + 1 - Y0) * W] : z) < (X < W - 2 ? high[X + 2 + (Y + 1 - Y0) * W] : z) ? 1.06 : 0.8;
      for (let k = 0; k <= thick; k++) {
        const y = at + 1 + k;
        if (y >= H) break;
        const gone = free ? smooth(0.2, 1, k / SINK) : 0;
        if (gone > 0.12 && gone > dots(X, y)) continue;
        let c = mul(shelfSide(X + left, k + (z ? 1 : 0), Math.min(thick, 44)), lean * (1 + z * 0.008));
        if (glow > 0) c = mix(c, hue[2] > hue[0] * 1.5 ? BLUE : GOLDEN, Math.min(0.32, glow * 0.4) * Math.max(0, 1 - k / 40));
        dst[X + y * W] = pack(mix(c, HAZE[4], Math.min(0.8, -z * 0.009 + gone * 0.7)));
      }
    }
    if ((X & 31) === 31) yield;
  }

  // 벽 없는 변의 얼음 그루터기: 턱 위에 드문드문 선다. 앞쪽 변에서는 한 층 아래에 서서 바닥을 가리지 않는다.
  const stumps: { x: number; y: number; k: number }[] = [];
  const solid = (x: number, y: number) => x >= 0 && y >= 0 && x < size && y < size && !hill.isOutside(x, y);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (!solid(x, y)) continue;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const k = x * 7 + y * 131 + dx * 3 + dy;
        if (solid(x + dx, y + dy) || hash2(k, seed + 5) > 0.27) continue;
        const toward = turnPoint(dx, dy, r, 0);
        const off = toward.x + toward.y > 0 ? 1.05 : 0.42;
        const [px, py] = [x + 0.5 + dx * (0.5 + off), y + 0.5 + dy * (0.5 + off)];
        if (den.walls.some((q) => (dx ? Math.abs(q.at - (x + (dx > 0 ? 1 : 0))) : Math.abs(q.at - (y + (dy > 0 ? 1 : 0)))) < 0.1 && (q.side === 'east' || q.side === 'west') === !!dx && (dx ? y : x) >= q.from - 1 && (dx ? y : x) < q.to + 1)) continue;
        if (data.paths.some((line) => lineGap(line, px, py) < 1.7)) continue;
        stumps.push({ ...screen(px, py), k });
      }
    }
  }
  stumps.sort((a, b) => a.y - b.y);
  for (const { x, y, k } of stumps) {
    const drop = y >= Y0 && y <= Y1 && x >= 0 && x < W ? high[x + (y - Y0) * W] : NOTHING;
    if (drop === NOTHING) continue;
    for (let m = 0; m < 3; m++) {
      const wide = 3 + Math.floor(hash2(k + m, 7) * 4) - (m === 1 ? 0 : 1);
      const tall = Math.round((8 + hash2(k + m, 9) * 9) * (m === 1 ? 1 : 0.6));
      const mid = x + [-6, 0, 6][m];
      const foot = y - drop + [1, 0, 2][m];
      for (let i = -wide; i <= wide; i++) {
        const top1 = tall - Math.round((i + wide) * (hash2(k, m + 21) - 0.3) * 0.8);
        for (let z = 0; z < top1 + (Math.abs(i) < wide ? 1 : 0); z++) {
          const X = mid + i;
          const Y = foot - z;
          if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
          const c = Math.abs(i) === wide ? STONE[1] : z >= top1 - 1 ? ICE[5] : i < -wide * 0.3 ? SIDE[4] : i < wide * 0.4 ? SIDE[3] : SIDE[1];
          dst[X + Y * W] = pack(mix(c, HAZE[4], Math.min(0.4, -drop * 0.012)));
        }
      }
    }
  }
  yield;

  // 벽: 뒤에 오는 변만 세운다.
  const lands: { x: number; y: number }[] = [];
  for (let vy = 0; vy < size; vy++) for (let vx = 0; vx < size; vx++) if (view.at(vx, vy)) lands.push({ x: ORIGIN_X + (vx - vy) * 16 - left, y: ORIGIN_Y + (vx + vy) * 8 - top });
  const lines = den.walls
    .map((wall) => ({ wall, ...wallLine(wall) }))
    .filter(({ dx, dy }) => {
      const toward = turnPoint(dx, dy, r, 0);
      return toward.x + toward.y > 0;
    });
  for (const { wall, a, b, dx, dy } of lines) {
    const ends = [a, b].map((p) => {
      const v = turnPoint(p.x, p.y, r, size);
      return ORIGIN_X + (v.x - v.y) * 16 - left;
    });
    const open = [a, b].map((p) => !lines.some((o) => o.wall !== wall && [o.a, o.b].some((q) => Math.hypot(q.x - p.x, q.y - p.y) < 0.6)));
    const long = wall.to - wall.from;
    const own = wall.at + wall.from * 3 + (dx ? 50 : 0);
    const x0 = Math.ceil(Math.min(...ends));
    const count = Math.ceil(Math.max(...ends)) - x0;
    const at = (i: number) => wall.from + ((x0 + i + 0.5 - ends[0]) / (ends[1] - ends[0])) * long;
    const room = new Float32Array(count);
    // 벽 너머에 땅이 있으면(들어오는 길) 그 땅을 가리는 데는 벽을 세우지 않는다. 그 자리도 벽의 끝이다.
    const clear = new Uint8Array(count);
    for (let i = 0; i < count; i++) {
      const t = at(i);
      const foot = screen(dx ? wall.at : t, dx ? t : wall.at).y;
      clear[i] = lands.some((c) => Math.abs(c.x - x0 - i) < 20 && c.y + 8 < foot - 6 && foot - c.y - 30 < wall.high * 0.7) ? 0 : 1;
    }
    // 좁게 남은 조각은 벽으로 보이지 않아 뺀다.
    for (let i = 0, from = 0; i <= count; i++) {
      if (i < count && clear[i]) continue;
      if (i - from < 48) clear.fill(0, from, i);
      from = i + 1;
    }
    const first = ends[0] < ends[1] ? 0 : 1;
    const cuts: number[] = [];
    if (open[first]) cuts.push(0);
    if (open[1 - first]) cuts.push(count);
    for (let i = 1; i < count; i++) if (clear[i] !== clear[i - 1]) cuts.push(i);
    // 끝에서 안쪽으로 낮은 바위, 부러진 얼음 그루터기, 기둥 하나의 차례로 높아진다.
    const pillars: Pillar[] = [];
    for (const from of cuts) {
      const step = clear[Math.min(count - 1, from)] && from < count ? 1 : -1;
      const one = hash2(Math.round(from), own + 61);
      for (const [mid, half] of [[17 + one * 4, 7], [38 + one * 5, 9]]) pillars.push({ t: at(from + mid * step) * 16, half, top: wall.high, seed: own + mid });
    }
    for (let i = 0; i < count; i++) {
      if (!clear[i]) continue;
      const t = at(i);
      const e = cuts.reduce((best, from) => Math.min(best, Math.abs(i + 0.5 - from)), 999);
      const one = hash2(Math.round(cuts.find((from) => Math.abs(i + 0.5 - from) === e) ?? 0), own + 61);
      const full = wall.high * (0.86 + noise(t * 0.9 + 40, own, 71) * 0.28);
      const [stump, post] = [17 + one * 4, 38 + one * 5];
      const rough = noise(i / 3 + 20, own, 72) * 5;
      if (e < stump - 7) room[i] = (7 + rough) * Math.min(1, 0.4 + e / 7);
      else if (e < stump + 7) room[i] = 25 + one * 9 + (e - stump) * 0.9 + rough;
      else if (e < post - 9) room[i] = 13 + rough;
      else if (e < post + 9) room[i] = wall.high * (0.5 + one * 0.12) + (e - post) * 1.1 + rough;
      else room[i] = Math.min(full, wall.high * 0.62 + (e - post - 9) * 2.2);
    }
    // 높이가 갑자기 뛰는 데는 가파른 비탈로 잇는다.
    for (let i = 1; i < count; i++) room[i] = Math.min(room[i], room[i - 1] + 9);
    for (let i = count - 2; i >= 0; i--) room[i] = Math.min(room[i], room[i + 1] + 9);
    // 기둥은 모서리와 벽을 따라 드문드문 선다.
    for (let k = Math.ceil(wall.from / 2.7); k < wall.to / 2.7; k++) {
      if (hash2(k + 13, own + 5) < 0.24) continue;
      const t = (k + (hash2(k, own) - 0.5) * 0.5) * 2.7 * 16;
      if (pillars.some((p) => Math.abs(p.t - t) < 26)) continue;
      pillars.push({ t, half: 6 + hash2(k + 4, own + 9) * 8, top: wall.high, seed: k + own });
    }
    [a, b].forEach((_, i) => !open[i] && pillars.push({ t: (i ? wall.to : wall.from) * 16, half: 13, top: wall.high, seed: own + i }));
    for (let i = 0; i < count; i++) {
      const X = x0 + i;
      if (X < 0 || X >= W || room[i] < 3) continue;
      const t = at(i);
      const wx = dx ? wall.at : t;
      const wy = dx ? t : wall.at;
      const foot = screen(wx, wy).y;
      const glow = hues.read(wx + dx * 0.9, wy + dy * 0.9, hue);
      const corner = Math.min(open[0] ? 9 : t - wall.from, open[1] ? 9 : wall.to - t);
      const turned = turnPoint(dx, dy, r, 0);
      const side = (turned.x ? 0.84 : 1.04) * (corner < 0.8 ? 0.8 + corner * 0.25 : 1);
      const edge = Math.min(room[i - 1] ?? (corner < 1 ? 999 : 0), room[i + 1] ?? (corner < 1 ? 999 : 0));
      const top1 = Math.round(room[i]);
      for (let z = 0; z < top1; z++) {
        const Y = foot - z;
        if (Y < 0 || Y >= H) continue;
        // 위쪽은 점 무늬로 성기어지며 어둠에 묻힌다.
        const gone = smooth(0.5, 1, z / wall.high + (noise(t * 0.6 + 9, z / 18 + 9, 73) - 0.5) * 0.18);
        if (gone > dots(X, Y)) continue;
        const rim = z >= top1 - 1 || z >= edge;
        const warm = glow * Math.exp(-((z / 46) ** 2));
        let c = rim ? STONE[0] : z < 2 ? STONE[1] : z >= Math.min(top1, edge) - 3 ? ICE[4] : face(t * 16, z, wall.high, pillars, Math.floor(own), side * (1 - gone * 0.45) + warm * 0.2, X, Y);
        if (warm > 0.02) c = mix(c, hue[2] > hue[0] * 1.5 ? BLUE : GOLDEN, Math.min(0.42, Math.round(warm * 5) * 0.1));
        dst[X + Y * W] = pack(c);
      }
    }
    yield;
    // 벽 밑에 기댄 금화 언덕
    if (wall.gold) {
      const heights = Array.from(room, (_, i) => {
        // 벽이 끊기는 데서는 언덕도 낮아진다.
        const e = cuts.reduce((best, from) => Math.min(best, Math.abs(i + 0.5 - from)), 99);
        return clear[i] ? Math.min(pile(wall.gold!, at(i)), Math.round(e * 1.5)) : 0;
      });
      for (let i = 0; i < count; i++) {
        const X = x0 + i;
        const h = heights[i];
        if (X < 0 || X >= W || h < 4) continue;
        const t = at(i);
        const foot = screen(dx ? wall.at : t, dx ? t : wall.at).y;
        for (let z = 0; z < h; z++) if (foot - z >= 0 && foot - z < H) {
          // 안쪽은 어두운 덩어리다.
          const deep = noise((X + left) / 19 + 30, z / 11 + 30, 96) + (dots(X, foot - z) - 0.5) * 0.12;
          dst[X + (foot - z) * W] = pack(z >= h - 1 ? GOLD[0] : deep > 0.6 ? GOLD[2] : deep > 0.4 ? GOLD[1] : mul(GOLD[1], 0.82));
        }
      }
      yield;
      // 위에서부터 한 닢씩 겹쳐 놓는다. 능선과 발치의 닢은 테가 또렷하고 안쪽은 한 덩어리로 뭉친다.
      const peak = Math.max(...heights);
      const laid: { X: number; Y: number; tone: number }[] = [];
      for (let k = 0; k < count * peak * 0.14; k++) {
        const i = Math.floor(hash2(k + 7, own + 41) * count);
        const h = heights[i];
        const z = Math.floor(hash2(k + 91, own + 13) * peak);
        // 능선 밑과 발치에는 빽빽하고 안쪽에는 드문드문하다.
        const down = h - z;
        if (h < 5 || down < 2 || hash2(k + 3, 77) > (down < 12 ? 1 : z < 9 ? 0.8 : down < 26 ? 0.5 : 0.17)) continue;
        const t = at(i);
        const foot = screen(dx ? wall.at : t, dx ? t : wall.at).y;
        const slope = (heights[Math.min(count - 1, i + 7)] - heights[Math.max(0, i - 7)]) / 14;
        const fold = noise((x0 + i + left) / 26 + 30, z / 15 + 30, 95);
        laid.push({ X: x0 + i, Y: foot - z, tone: (fold - 0.5) * 1.8 + Math.max(-0.8, Math.min(0.8, slope * 0.7)) + (h - z < 16 ? 0.45 : z < 9 ? 0.1 : -0.35) });
      }
      laid.sort((p, q) => p.Y - q.Y);
      for (const { X, Y, tone } of laid) {
        for (let j = 0; j < 4; j++) {
          for (let i = 0; i < 7; i++) {
            const mark = COIN[j][i];
            const x = X + i - 3;
            const y = Y + j - 2;
            if (mark === ' ' || x < 0 || y < 0 || x >= W || y >= H) continue;
            const c = mark === '0' ? 0 : Number(mark) + (tone > 0.35 ? 1 : tone < -0.45 ? -1 : 0);
            dst[x + y * W] = pack(GOLD[Math.max(0, Math.min(4, c))]);
          }
        }
      }
      // 묻힌 것은 드문드문, 서로 떨어져 비탈에서 튀어나온다. 밑동은 금화 두어 닢이 덮는다.
      const put: { X: number; Y: number }[] = [];
      for (let k = 0; k < count / 9; k++) {
        const i = Math.floor(hash2(k + 3, own + 77) * count);
        const h = heights[i];
        if (h < 34) continue;
        const t = at(i);
        const X = x0 + i;
        const Y = screen(dx ? wall.at : t, dx ? t : wall.at).y - Math.round(h * (0.16 + hash2(k + 9, own + 31) * 0.56));
        if (put.some((q) => Math.hypot(q.X - X, q.Y - Y) < 46)) continue;
        put.push({ X, Y });
        const art = BURIED[Math.floor(hash2(k + 21, own + 5) * BURIED.length)];
        const wide = Math.max(...art.map((line) => line.length));
        const flip = hash2(k, own + 8) > 0.5;
        const dot = (x: number, y: number, c: number) => {
          if (x >= 0 && y >= 0 && x < W && y < H) dst[x + y * W] = pack(c);
        };
        art.forEach((line, j) => [...line].forEach((mark, n) => mark !== ' ' && dot(X + (flip ? wide - 1 - n : n) - (wide >> 1), Y + j - art.length, KEEP[mark])));
        for (let m = -(wide >> 3); m <= wide >> 3; m++) COIN.forEach((line, j) => [...line].forEach((mark, n) => mark !== ' ' && dot(X + m * 5 + n - 3, Y + j - 2 + (m ? 0 : 1), GOLD[Number(mark)])));
      }
      yield;
    }
  }

  for (let y = 0; y < H; y++) {
    fade(dst, y);
    if ((y & 63) === 63) yield;
  }
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  yield;
  for (let y = 0; y < H; y += 160) {
    ctx.putImageData(image, 0, 0, 0, y, W, Math.min(160, H - y));
    yield;
  }
  return canvas;
}
