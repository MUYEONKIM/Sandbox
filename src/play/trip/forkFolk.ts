import type { Art, Spark } from './vfx';
import type { Box } from './scenes';
import type { Brush, Cast, Help, Hit, Hue, Look } from './forkScenes';

/**
 * 지역 동료의 갈래 112개가 쓸 때의 그림(2026-12-29). 본디 장면은 처음 여섯에게서 빌린 것이라, 갈래는 그 사람의 물건으로 새로 그린다.
 * 한 사람은 물건 몇(양, 사슬, 화살, 거울…)을 도우미로 두고, 갈래 한 줄은 그 물건이 어디서 와서 어떤 모양으로 닿는지만 적는다.
 * 조각의 크기는 기술의 크기(slim)만큼 줄지만 자리는 줄지 않는다. 여럿으로 짠 물건은 자리도 r(= 크기 × slim)로 재야 흩어지지 않는다.
 * look의 첫 값은 본디 장면과 여운을 물들이는 색이다. 도우미의 색은 여기 있는 것만 쓴다(scenes.ts의 색을 쓰면 함께 물든다).
 */
type Piece = Omit<Spark, 'art' | 'hot' | 'cool'>;
type Opt = Partial<Piece>;

const WOOL: Hue = [0xfffaf0, 0xc4b098];
const STRAW: Hue = [0xfff0ac, 0xc48c28];
const WOOD: Hue = [0xe8c08c, 0x744624];
const DARK: Hue = [0x5c4638, 0x20140e];
const RUST: Hue = [0xf4c09a, 0x94502c];
const STEEL: Hue = [0xf2f6fa, 0x64768a];
const CORD: Hue = [0xffe4b4, 0xa06c34];
const LINEN: Hue = [0xfff8ea, 0xc8b48c];
const AMBER: Hue = [0xfff0b0, 0xf08a1c];
const RED: Hue = [0xffc8a8, 0xd03418];
const BLUE: Hue = [0xe8f8ff, 0x2a74f0];
const PAPER: Hue = [0xfff0cc, 0xc49454];
const STONE: Hue = [0xe6e2d8, 0x706a62];
const SILVER: Hue = [0xffffff, 0x8aa6cc];
const SUN: Hue = [0xfffbe0, 0xeab83a];
const GREEN: Hue = [0xe4ffb8, 0x4c9c3c];
const VINE: Hue = [0xc4e084, 0x3e702c];
const ROSE: Hue = [0xffd8e4, 0xd83c70];
const BRASS: Hue = [0xffeab0, 0xac7a24];
const COOL: Hue = [0xe8ffff, 0x2c9cc4];
const SAND: Hue = [0xffecc4, 0xc49250];
const COAL: Hue = [0x5a4c44, 0x18100c];
const OCHRE: Hue = [0xffd498, 0xb45a24];
const CLAY: Hue = [0xe4a878, 0x8c4a2c];
const SEA: Hue = [0xdcfff8, 0x2a9890];
const IVORY: Hue = [0xfffaea, 0xc0a478];
const SCALY: Hue = [0xffdca0, 0xc04c24];
const MELT: Hue = [0xfff2a8, 0xf4641c];
const PANE: Hue = [0xf4ffff, 0x6cb8d0];
const IRON: Hue = [0xb4bcc8, 0x363c48];
const INK: Hue = [0x4c4650, 0x0e0a14];
const CINNABAR: Hue = [0xffa088, 0xb81a18];
const HIDE: Hue = [0xd8a070, 0x6c3c20];
const GLOOM: Hue = [0x141824, 0x0a0c14];

const GLINT = 0, STREAK = 2, EMBER = 3, ROCK = [4, 5], TRI = 9, DROP = 10, BEAD = 11, CURL = 13, BUBBLE = 14, SPLAT = 15, FEATHER = 17, PETAL = 18, SLIVER = 20, METAL = 21, DOT = 22, CROSS = 23;
/** fx-odds의 칸 */
const COG = 0, LINK = 1, KEY = 2, LEAF = 3, PAGE = 4, SCALE = 5;
/** foe 그림의 칸 */
const FANGS = 0, HORNS = 4, GOO = 5;
/** slash 그림의 칸 */
const THIN = 0, BOWL = 1, STROKE = 2, HOOK = 3, TWIN = 4, WING = 5, CLAW = 6, SNAKE = 7;

export function folkLooks(k: Brush, hues: readonly Hue[], at: { front(): Box; stage(): { x: number; y: number; z: number }; aims(): Box[]; me(): Box; wide(w: number): number; home(n: number, bit: number, tint: Hue, b: Box, to: Box, o?: { wait?: number; big?: number; ms?: number }): void }): Record<string, Look> {
  const { put, footOf, shade, spray, drift, gather, boom, wave, smoke, flare, fire } = k;
  const { front, stage, aims, me, wide, home } = at;
  const look = (tint: Hue, l: { cast?: Cast; hit?: Hit; help?: Help; wide?: true }): Look => ({ dye: new Map(hues.map((h) => [h, tint])), own: true, ...l });

  // ── 도우미: 무엇이든 ──
  const size = k.size;
  /** 물건의 크기 s가 화면에서 차지하는 길이 */
  const real = (s: number) => s * k.slim();
  /** 곧은 획과 밧줄은 칸의 가운데 얇은 띠에만 그려져 있다. h가 눈에 보이는 굵기에 가깝게 늘린다 */
  const thick = (art: Art, n: number | undefined, h: number) => (art === 'slash' && n === STROKE ? h * 2.1 : art === 'rope' ? h * 1.6 : h);
  const piece = (art: Art, tint: Hue, n: number, x: number, y: number, w: number, o: Opt = {}) => put(art, tint, { n, x, y, w, ms: 640, grow: [0.7, 1], fade: [0.06, 0.35], cover: 0.95, ...(art === 'bits' || art === 'odds' || art === 'foe' ? { h: w } : {}), ...o, ...(o.h ? { h: thick(art, n, o.h) } : {}) });
  const odd = (n: number, tint: Hue, x: number, y: number, w: number, o?: Opt) => piece('odds', tint, n, x, y, w, o);
  const bit = (n: number, tint: Hue, x: number, y: number, w: number, o?: Opt) => piece('bits', tint, n, x, y, w, o);
  /** 한 점에서 한 점으로 */
  const seg = (art: Art, tint: Hue, x: number, y: number, tx: number, ty: number, h: number, o: Opt = {}) => put(art, tint, { x: (x + tx) / 2, y: (y + ty) / 2, w: (Math.hypot(tx - x, ty - y) * 1.08) / k.slim(), h: thick(art, o.n, h), turn: (Math.atan2(ty - y, tx - x) * 180) / Math.PI, ms: 560, wipe: 0.25, fade: [0, 0.3], cover: 0.9, ...o });
  const stroke = (tint: Hue, x: number, y: number, tx: number, ty: number, h: number, o?: Opt) => seg('slash', tint, x, y, tx, ty, h, { n: STROKE, ...o });
  const rope = (tint: Hue, x: number, y: number, tx: number, ty: number, h: number, o?: Opt) => seg('rope', tint, x, y, tx, ty, h, { cover: 1, ...o });
  /** 촉이 tx, ty에 있는 살 */
  const arrow = (tint: Hue, x: number, y: number, tx: number, ty: number, h: number, o?: Opt) => seg('lance', tint, x, y, tx, ty, h, { flip: true, ...o });
  const wind = (tint: Hue, x: number, y: number, tx: number, ty: number, h: number, o?: Opt) => seg('gust', tint, x, y, tx, ty, h, { wipe: 0.45, ...o });
  const curve = (n: number, tint: Hue, x: number, y: number, w: number, h: number, turn: number, o?: Opt) => piece('slash', tint, n, x, y, w, { h, turn, wipe: 0.26, grow: [1, 1], fade: [0, 0.35], ...o });
  /** 둥근 테. h가 없으면 바로 선 동그라미 */
  const hoop = (tint: Hue, x: number, y: number, w: number, o?: Opt) => piece('ring', tint, 0, x, y, w, { h: w * 1.8, foot: 0.566, grow: [1.3, 1], ...o });
  /** 널: 속이 찬 네모와 붓으로 그은 결과 테 */
  const board = (tint: Hue, rim: Hue, x: number, y: number, w: number, h: number, o: Opt = {}) => {
    const [rw, rh] = [real(w), real(h)];
    put('flat', [tint[1], tint[1]], { x, y, w: rw / 3, h: rh / 3, ms: 640, fade: [0.08, 0.35], cover: 1, a: 0.88, ...o });
    // 결: 세로 붓 자국을 긴 쪽으로 눕혀 얹는다
    put('wall', rim, { x, y, w: Math.min(w, h) * 1.1, h: Math.max(w, h) * 1.1, turn: w > h ? 90 : 0, ms: 640, fade: [0.08, 0.35], ...o, a: 0.4, cover: 0.3 });
    const [dx, dy] = o.to ? [o.to[0] - x, o.to[1] - y] : [0, 0];
    for (const m of [-1, 1]) {
      const go = (px: number, py: number): Opt => (o.to ? { to: [px + dx, py + dy] } : {});
      put('slash', rim, { n: STROKE, x, y: y + (m * rh) / 2, w: w * 1.12, h: Math.min(w, h) * 0.36, ms: 640, fade: [0.08, 0.35], cover: 1, ...o, ...go(x, y + (m * rh) / 2) });
      put('slash', rim, { n: STROKE, x: x + (m * rw) / 2, y, w: h * 1.12, h: Math.min(w, h) * 0.36, ms: 640, fade: [0.08, 0.35], cover: 1, ...o, turn: 90, ...go(x + (m * rw) / 2, y) });
    }
  };
  /** 돌과 흙의 덩이 하나 */
  const slab = (tint: Hue, x: number, y: number, w: number, h: number, o?: Opt) => odd(PAGE, tint, x, y, w, { h, ...o });
  const dim = (b: Box, s: number, o: { ms?: number; a?: number } = {}) => shade(b.x, b.y, s * 1.2, s * 1.05, { ms: 560, a: 0.5, hue: GLOOM, ...o });

  // ── 도우미: 기 모으기 ──
  /** 조각 하나가 저에게서 적마다 날아간다 */
  const fling = (art: Art, n: number, tint: Hue, w: number, o: Opt = {}): Cast => (c, t, ms) => {
    for (const b of t) piece(art, tint, n, c.x, c.y - 40, w, { to: [b.x, b.y], pull: true, bow: 90, ms: ms + 20, spin: 420, grow: [0.8, 1], fade: [0.1, 0.04], ...o });
  };
  /** 저에게서 적마다 줄 하나가 뻗는다 */
  const reach = (art: Art, tint: Hue, h: number, o: Opt = {}): Cast => (c, t, ms) => {
    for (const b of t) seg(art, tint, c.x, c.y - 40, b.x, b.y, h, { ms: ms + 170, wipe: 0.45, ...o });
  };
  const draw = (n: number, tint: Hue): Cast => (c, _t, ms) => gather(7, n, tint, c.x, c.y - 10, 120, ms + 40);

  // ── 도우미: 사람마다의 물건 ──
  /** 갈라진 발굽 하나 */
  const hoof = (tint: Hue, x: number, y: number, w: number, turn = 0, o: Opt = {}) => {
    for (const m of [-1, 1]) bit(PETAL, tint, x + m * real(w) * 0.24, y, w, { w: w * 0.95, h: w * 1.6, turn: turn + m * 38, flip: m > 0, ms: 600, ...o });
  };
  /** 두 점 사이에 발굽이 차례로 찍힌다 */
  const tracks = (tint: Hue, x: number, y: number, tx: number, ty: number, n: number, w: number, wait = 60) => {
    for (let i = 0; i < n; i++) hoof(tint, x + ((tx - x) * i) / (n - 1), y + ((ty - y) * i) / (n - 1) + (i % 2 ? 12 : -12), w, 90, { wait: wait + i * 45 });
  };
  /** 양 한 마리가 달린다: 털 뭉치, 머리, 다리 */
  const sheep = (x: number, y: number, tx: number, ty: number, w: number, o: Opt = {}) => {
    const m = tx < x ? -1 : 1;
    const r = real(w);
    const part = (art: Art, tint: Hue, n: number, dx: number, dy: number, pw: number, ph: number, turn = 0) => put(art, tint, { n, x: x + dx * r * m, y: y + dy * r, to: [tx + dx * r * m, ty + dy * r], w: pw * w, h: ph * w, turn: turn * m, ms: 700, fade: [0.08, 0.25], cover: 1, ...o });
    for (const d of [-0.3, -0.12, 0.14, 0.3]) part('bits', DARK, PETAL, d, 0.42, 0.3, 0.46, -40);
    part('smoke', WOOL, 2, -0.08, 0, 1.15, 1.2);
    part('smoke', WOOL, 1, 0.12, -0.06, 0.8, 0.95);
    part('bits', DARK, PETAL, 0.52, -0.04, 0.6, 0.62, 45);
    part('bits', STRAW, METAL, 0.4, -0.16, 0.42, 0.48);
  };
  const wool = (x: number, y: number, w: number, o?: Opt) => piece('smoke', WOOL, 1, x, y, w * 1.25, { h: w * 1.5, cover: 1, ...o });
  /** 사슬: 고리가 차례로 이어진다 */
  const chain = (tint: Hue, x: number, y: number, tx: number, ty: number, w: number, o: Opt = {}) => {
    const d = Math.hypot(tx - x, ty - y);
    const n = Math.max(3, Math.min(8, Math.round(d / (real(w) * 0.62))));
    const turn = (Math.atan2(ty - y, tx - x) * 180) / Math.PI;
    for (let i = 0; i < n; i++) odd(LINK, tint, x + ((tx - x) * (i + 0.5)) / n, y + ((ty - y) * (i + 0.5)) / n, w, { h: w * (i % 2 ? 0.5 : 1), turn: turn + 14, ms: 560, ...o, wait: (o.wait ?? 0) + i * 14 });
  };
  /** 등롱: 종이 몸, 불빛, 위아래 테 */
  const lamp = (x: number, y: number, w: number, o: Opt = {}) => {
    const r = real(w);
    odd(PAGE, AMBER, x, y, w, { w: w * 0.8, ...o });
    bit(DOT, [0xffffe8, 0xffb43c], x, y, w * 1.1, { ...o, cover: 0.3 });
    for (const m of [-1, 1]) piece('slash', DARK, STROKE, x, y + m * r * 0.46, w * 0.95, { h: w * 0.24, ...o });
  };
  /** 거울: 은빛 테와 비치는 빛 */
  const mirror = (x: number, y: number, w: number, o: Opt = {}) => {
    bit(DOT, [0xeaf6ff, 0x7ea4d4], x, y, w * 0.95, { cover: 0.7, a: 0.6, ...o });
    hoop(SILVER, x, y, w, { grow: [0.8, 1], ...o });
    piece('slash', [0xffffff, 0xdcecff], STROKE, x - real(w) * 0.06, y - real(w) * 0.08, w * 0.6, { h: w * 0.12, turn: -40, ...o });
  };
  /** 가시: 줄을 따라 돋은 세모 */
  const thorns = (tint: Hue, x: number, y: number, tx: number, ty: number, n: number, w: number, wait = 80) => {
    const turn = (Math.atan2(ty - y, tx - x) * 180) / Math.PI;
    for (let i = 0; i < n; i++) bit(PETAL, tint, x + ((tx - x) * (i + 0.5)) / n, y + ((ty - y) * (i + 0.5)) / n - (i % 2 ? -1 : 1) * real(w) * 0.3, w, { h: w * 0.6, turn: turn + (i % 2 ? 70 : -110), wait: wait + i * 24, grow: [0.2, 1] });
  };
  const leaf = (tint: Hue, x: number, y: number, w: number, turn = 0, o?: Opt) => odd(LEAF, tint, x, y, w, { turn, grow: [0.3, 1], ...o });
  const cog = (tint: Hue, x: number, y: number, w: number, spin: number, o?: Opt) => odd(COG, tint, x, y, w, { spin, grow: [0.85, 1], ...o });
  /** 병: 유리 몸, 목, 마개 */
  const bottle = (x: number, y: number, w: number, o: Opt = {}) => {
    const r = real(w);
    board(SEA, PANE, x, y + r * 0.2, w * 0.56, w * 0.8, { a: 0.45, cover: 0.5, ...o });
    for (const m of [-1, 1]) {
      seg('slash', PANE, x + m * r * 0.28, y - r * 0.2, x + m * r * 0.1, y - r * 0.38, w * 0.2, { n: STROKE, wipe: 0, ms: 640, ...o });
      seg('slash', PANE, x + m * r * 0.1, y - r * 0.36, x + m * r * 0.1, y - r * 0.68, w * 0.16, { n: STROKE, wipe: 0, ms: 640, ...o });
    }
    piece('slash', WOOD, STROKE, x, y - r * 0.72, w * 0.36, { h: w * 0.3, ...o });
  };
  /** 손자국: 바닥과 손가락 다섯 */
  const palm = (tint: Hue, x: number, y: number, w: number, o: Opt = {}, near = 1) => {
    const r = real(w) * near;
    bit(DOT, tint, x, y + r * 0.2, w * 1.12, { h: w * 1.18, ...o });
    [-66, -17, -4, 9, 24].forEach((a, i) => {
      const t = (a * Math.PI) / 180;
      const l = r * [0.44, 0.52, 0.58, 0.55, 0.46][i];
      bit(DOT, tint, x + Math.sin(t) * l, y + r * 0.16 - Math.cos(t) * l, w * 0.27, { h: w * 0.92, turn: a, ...o });
    });
  };
  /** 문 한 짝: 널, 가로쇠 둘 */
  const door = (tint: Hue, x: number, y: number, w: number, h: number, o: Opt = {}) => {
    board(tint, IRON, x, y, w, h, o);
    for (const m of [-0.26, 0.26]) piece('slash', BRASS, STROKE, x, y + m * real(h), w * 0.95, { h: h * 0.1, ...o, ...(o.to ? { to: [o.to[0], o.to[1] + m * real(h)] as [number, number] } : {}) });
  };
  /** 글자 하나: 가로획 둘, 세로획, 삐침 */
  const glyph = (tint: Hue, x: number, y: number, w: number, wait = 0, o: Opt = {}) => {
    const r = real(w);
    const p = (dx: number, dy: number, l: number, turn: number, i: number) => piece('slash', tint, STROKE, x + dx * r, y + dy * r, l * w, { h: w * 0.19, turn, wipe: 0.2, grow: [1, 1], wait: wait + i * 40, cover: 1, ...o });
    p(0, -0.28, 0.8, -5, 0);
    p(0, 0.04, 1, -3, 1);
    p(0.02, 0, 1, 92, 2);
    p(-0.24, 0.3, 0.6, 128, 3);
    p(0.26, 0.3, 0.6, 48, 4);
  };
  const splat = (tint: Hue, x: number, y: number, w: number, o?: Opt) => bit(SPLAT, tint, x, y, w, { grow: [0.4, 1], fade: [0, 0.35], cover: 1, ...o });
  /** 우리 앞의 땅에 깔리는 고리 */
  const pool = (tint: Hue, w: number, o: { wait?: number; ms?: number; n?: number; a?: number } = {}) => {
    const { W, floor } = k.view();
    wave(tint, W / 2, floor + 2, wide(Math.min(W * w, floor * 1.3 * w)), { ms: 640, ...o });
  };
  /** 받은 사람마다 작은 빛 */
  const touch = (t: Box[], n: number, tint: Hue, o: { wait?: number } = {}) => t.forEach((b, i) => bit(n, tint, b.x, b.y, 190, { wait: (o.wait ?? 140) + i * 60, ms: 560, grow: [0.3, 1.1] }));

  return {
    // ── 양털, 발굽, 울타리 ──
    shepherd_1_a: look(STRAW, {
      cast: reach('rope', CORD, 60),
      hit(b) {
        const s = size(b), r = real(s);
        dim(b, s);
        // 굽은 지팡이가 목을 걸고, 끌려온 자리에 발굽이 찍힌다
        curve(HOOK, STRAW, b.x + r * 0.06, b.y - r * 0.12, s * 1.1, s * 0.75, -18, { ms: 640 });
        stroke(WOOD, b.x - r * 0.1, b.y + r * 0.1, b.x - r * 0.75, b.y + r * 0.72, s * 0.2);
        tracks(WOOL, b.x, footOf(b), stage().x - r * 0.3, footOf(b) + r * 0.36, 5, s * 0.2);
      },
    }),
    shepherd_1_b: look(WOOD, {
      hit(b) {
        const s = size(b), r = real(s);
        dim(b, s, { a: 0.4 });
        for (const x of [-0.5, 0, 0.5]) stroke(WOOD, b.x + x * r, b.y + r * 0.62, b.x + x * r, b.y - r * 0.2, s * 0.26, { ms: 680 });
        for (const y of [0.02, 0.36]) stroke(CORD, b.x - r * 0.78, b.y + y * r, b.x + r * 0.78, b.y + y * r - 8, s * 0.2, { wait: 50, ms: 640 });
        arrow(STEEL, b.x - r * 0.95, b.y + r * 0.3, b.x + r * 0.5, b.y - r * 0.02, s * 0.24, { wait: 110 });
        boom(STEEL, b.x + r * 0.3, b.y, s * 0.42, { wait: 140, ms: 280 });
      },
    }),
    shepherd_2_a: look(WOOL, {
      cast: draw(STREAK, WOOL),
      help(t) {
        const { x, y, z } = stage();
        const r = real(z);
        // 양 셋이 앞을 가로질러 몰려간다
        for (let i = 0; i < 3; i++) sheep(x - r * (0.5 + i * 0.5), y + r * (i % 2) * 0.12, x + r * (0.62 - i * 0.6), y + r * (i % 2) * 0.12, z * 0.44, { wait: i * 30 });
        tracks(WOOL, x - r * 0.8, y + r * 0.42, x + r * 0.7, y + r * 0.42, 5, z * 0.12);
        piece('foe', IVORY, FANGS, x + r * 0.95, y - r * 0.05, z * 0.44, { wait: 260, ms: 420, grow: [1.4, 0.8] });
        touch(t, SLIVER, IVORY);
      },
    }),
    shepherd_2_b: look(WOOL, {
      cast: draw(FEATHER, WOOL),
      help(t) {
        const { x, y, z } = stage();
        const r = real(z);
        // 털이 어깨에 둥글게 내려앉아 외투가 된다
        for (let i = 0; i < 7; i++) {
          const a = Math.PI * (1.08 - (i / 6) * 1.16);
          const [px, py] = [x + Math.cos(a) * r * 0.48, y - Math.sin(a) * r * 0.3];
          wool(px, py - r * 0.4, z * 0.34, { to: [px, py], wait: Math.abs(i - 3) * 35, ms: 760, turn: i * 40 });
        }
        curve(BOWL, STRAW, x, y + r * 0.2, z * 0.8, z * 0.34, 0, { wait: 160 });
        for (const b of t) for (const m of [-1, 1]) wool(b.x + m * 34, b.y - 26, 110, { wait: 160 });
      },
    }),
    shepherd_3_a: look(STRAW, {
      cast: draw(STREAK, STRAW),
      help(t) {
        const { x, y, z } = stage();
        const r = real(z);
        // 볏단이 쌓인다
        for (let i = 0; i < 5; i++) {
          const [px, py] = [x + [-0.46, 0, 0.46, -0.24, 0.24][i] * r, y + (i < 3 ? 0.22 : -0.1) * r];
          for (let j = 0; j < 2; j++) {
            const d = (j - 0.5) * r * 0.16;
            stroke(j ? CORD : STRAW, px + d, py + r * 0.24, px + d, py - r * 0.24, z * 0.3, { wait: (i < 3 ? 0 : 80) + j * 12, ms: 740, wipe: 0, cover: 1 });
          }
          stroke(WOOD, px - r * 0.11, py, px + r * 0.11, py, z * 0.08, { wait: 60, ms: 680, wipe: 0, cover: 1 });
        }
        tracks(WOOL, x - r * 0.72, y + r * 0.52, x + r * 0.72, y + r * 0.52, 4, z * 0.13, 140);
        touch(t, GLINT, STRAW);
      },
    }),
    shepherd_3_b: look(WOOD, {
      cast: draw(SLIVER, WOOD),
      help(t) {
        const { x, y, z } = stage();
        const r = real(z);
        const [a, d] = [t[0], t[t.length - 1]];
        // 통나무 둘이 앞을 막고, 가는 가로대 하나가 일행을 잇는다
        for (const m of [-1, 1]) {
          board([WOOD[0], 0x8a5c34], CORD, x, y + m * r * 0.15, z * 1.75, z * 0.2, { wait: (m + 1) * 50, ms: 760 });
          for (const e of [-0.86, 0.86]) hoop(CORD, x + e * r, y + m * r * 0.15, z * 0.2, { wait: 40 + (m + 1) * 50, ms: 640 });
        }
        for (const m of [-0.42, 0.42]) rope(CORD, x + m * r - 14, y - r * 0.32, x + m * r + 14, y + r * 0.32, z * 0.13, { wait: 160 });
        stroke(WOOD, a.x - 70, a.y - 20, d.x + 70, a.y - 20, 90, { wait: 160, ms: 620, cover: 1 });
        touch(t, GLINT, STRAW, { wait: 220 });
      },
    }),
    shepherd_4_a: look(WOOL, {
      wide: true,
      cast(c, t, ms) {
        for (const b of t) sheep(c.x + 40, c.y - 90, b.x - 60, b.y + 30, 150, { pull: true, ms: ms + 120 });
      },
      hit(b, n) {
        const s = size(b), r = real(s);
        const m = n % 2 ? -1 : 1;
        dim(b, s * 0.8);
        // 뿔 둘이 받고, 두 줄이 양옆으로 갈린다
        piece('foe', IVORY, HORNS, b.x, b.y, s * 0.95, { ms: 520, grow: [0.6, 1.05], fade: [0, 0.35] });
        for (const e of [-1, 1]) curve(THIN, WOOL, b.x + e * r * 0.4, b.y + r * 0.1, s * 0.7, s * 0.24, e * 50, { flip: e < 0, wait: 70 });
        boom(STRAW, b.x, b.y, s * 0.4, { ms: 280 });
        wool(b.x + m * r * 0.4, footOf(b) - 10, s * 0.36, { wait: 60 });
      },
    }),
    shepherd_4_b: look(BRASS, {
      cast: reach('rope', RED, 56),
      hit(b) {
        const s = size(b), r = real(s);
        dim(b, s);
        // 방울: 둥근 몸과 벌어진 아랫입, 울림이 겹쳐 번진다
        for (let i = 0; i < 3; i++) put('ring', BRASS, { n: 1, x: b.x, y: b.y, w: s * (0.8 + i * 0.32), h: s * (0.5 + i * 0.22), ms: 620, wait: i * 80, grow: [0.4, 1.1], fade: [0, 0.5], cover: 0.8 });
        bit(DOT, BRASS, b.x, b.y - r * 0.06, s * 0.85, { h: s * 0.95, ms: 660, cover: 1 });
        curve(THIN, BRASS, b.x, b.y - r * 0.2, s * 0.5, s * 0.42, 0, { wipe: 0, ms: 660, cover: 1 });
        stroke(BRASS, b.x - r * 0.3, b.y + r * 0.17, b.x + r * 0.3, b.y + r * 0.17, s * 0.13, { ms: 660, wipe: 0, cover: 1 });
        bit(BEAD, RED, b.x, b.y + r * 0.25, s * 0.15, { ms: 640 });
        rope(RED, b.x - r * 0.02, b.y - r * 0.24, b.x - r * 0.5, b.y - r * 0.62, s * 0.16);
        tracks(WOOL, b.x - r * 0.55, footOf(b) + 10, b.x + r * 0.55, footOf(b) + 10, 4, s * 0.22, 120);
      },
    }),
    // ── 톱니와 밧줄 ──
    trapper_1_a: look(CORD, {
      cast: reach('rope', CORD, 70),
      hit(b) {
        const s = size(b), r = real(s);
        dim(b, s);
        for (let i = 0; i < 2; i++) put('ring', CORD, { n: 0, x: b.x, y: b.y + r * 0.08, w: s * 1.2, h: s * 0.42, ms: 720, wait: i * 70, turn: i ? 9 : -9, grow: [1.4, 0.72], fade: [0.05, 0.3], cover: 1 });
        rope(CORD, b.x + r * 0.42, b.y + r * 0.1, b.x + r * 0.95, b.y - r * 0.75, s * 0.2, { wait: 60, ms: 640 });
        bit(DOT, CORD, b.x + r * 0.42, b.y + r * 0.1, s * 0.2, { wait: 60 });
      },
    }),
    trapper_1_b: look(STEEL, {
      cast: fling('odds', COG, RUST, 110),
      hit(b) {
        const s = size(b), r = real(s);
        dim(b, s);
        // 톱니 한 쌍이 위아래에서 맞물린다
        for (const m of [-1, 1]) {
          for (let i = 0; i < 5; i++) bit(TRI, STEEL, b.x + (i - 2) * r * 0.2 + m * r * 0.05, b.y + m * r * 0.62, s * 0.3, { to: [b.x + (i - 2) * r * 0.2 + m * r * 0.05, b.y + m * r * 0.1], ms: 560, turn: m > 0 ? -60 : 120, fade: [0.05, 0.3] });
          curve(BOWL, RUST, b.x, b.y + m * r * 0.75, s * 1.15, s * 0.34, m > 0 ? 0 : 180, { to: [b.x, b.y + m * r * 0.24], ms: 560 });
        }
        boom(STEEL, b.x, b.y, s * 0.5, { wait: 170, ms: 280 });
        spray(8, [METAL, STREAK], RUST, b.x, b.y, { wait: 170, along: true });
      },
    }),
    trapper_2_a: look(CORD, {
      wide: true,
      cast: reach('rope', CORD, 54),
      hit(b, n) {
        const s = size(b), r = real(s);
        const y = footOf(b);
        if (!n) {
          const f = front();
          for (const m of [-1, 1]) for (let i = 0; i < 4; i++) rope(CORD, f.x + (i - 1.5) * f.w * 0.26 - m * 70, footOf(f) - 70, f.x + (i - 1.5) * f.w * 0.26 + m * 70, footOf(f) + 34, 34, { wait: i * 24, ms: 720 });
        }
        piece('foe', CORD, GOO, b.x, y - r * 0.08, s, { h: s * 0.5, ms: 680, grow: [0.5, 1] });
        put('ring', RUST, { n: 0, x: b.x, y, w: s * 1.05, ms: 640, wait: 80, grow: [1.3, 0.75], fade: [0.05, 0.35], cover: 0.95 });
        boom(CORD, b.x, y - r * 0.1, s * 0.36, { ms: 260 });
      },
    }),
    trapper_2_b: look(STEEL, {
      cast: fling('bits', METAL, STEEL, 80),
      hit(b) {
        const s = size(b), r = real(s);
        const y = footOf(b);
        dim(b, s);
        // 굵은 못 셋이 발등에 박히고, 빛 하나가 손으로 돌아온다
        for (const m of [-1, 0, 1]) {
          arrow(STEEL, b.x + m * r * 0.55, y - r * 0.95, b.x + m * r * 0.26, y, s * 0.3, { wait: (m + 1) * 50, ms: 620, wipe: 0.16 });
          boom(STRAW, b.x + m * r * 0.26, y, s * 0.24, { wait: 60 + (m + 1) * 50, ms: 260 });
        }
        put('crack', RUST, { x: b.x, y: y + 6, w: s * 1.2, h: s * 0.26, ms: 660, wait: 80, grow: [0.5, 1], fade: [0, 0.5], cover: 0.9 });
        home(5, GLINT, STRAW, { ...b, y, h: 1 }, me(), { wait: 200, ms: 380 });
      },
    }),
    trapper_3_a: look(LINEN, {
      cast: draw(CURL, LINEN),
      help(t) {
        const { x, y, z } = stage();
        const [a, d] = [t[0], t[t.length - 1]];
        const [cx, w] = [(a.x + d.x) / 2, d.x - a.x + 190];
        // 흰 띠가 일행을 한 바퀴 돈다
        for (let i = 0; i < 3; i++) put('ring', i % 2 ? RUST : LINEN, { n: 0, x: cx, y: a.y + (i - 1) * 32, w: wide(w), h: wide(74), ms: 760, wait: i * 90, turn: i % 2 ? 4 : -4, grow: [1.15, 0.98], fade: [0.08, 0.3], cover: 1 });
        for (let i = 0; i < 3; i++) wind(LINEN, x - real(z) * 0.8, y + (i - 1) * 46, x + real(z) * 0.8, y + (i - 1) * 46 - 22, z * 0.24, { wait: i * 60, ms: 700, flip: i === 1 });
        touch(t, CROSS, RED);
      },
    }),
    trapper_3_b: look(CORD, {
      cast: reach('rope', CORD, 70),
      hit(b) {
        const s = size(b), r = real(s);
        dim(b, s);
        for (let i = 0; i < 3; i++) put('ring', CORD, { n: 0, x: b.x, y: b.y + (i - 1) * r * 0.24, w: s * 0.95, h: s * 0.3, ms: 660, wait: i * 45, turn: i % 2 ? 8 : -8, grow: [1.35, 0.8], fade: [0.05, 0.3], cover: 1 });
        rope(CORD, b.x, b.y, me().x, me().y - 40, s * 0.2, { wait: 40, ms: 620 });
        home(7, BEAD, GREEN, b, me(), { wait: 140 });
      },
    }),
    trapper_4_a: look(STEEL, {
      cast: (c, t) => chain(STEEL, c.x, c.y - 60, t[0].x, t[0].y, 90, { ms: 300 }),
      hit(b, n) {
        const s = size(b), r = real(s);
        const m = n % 2 ? -1 : 1;
        if (!n) dim(b, s, { ms: 700 });
        chain(n % 2 ? RUST : STEEL, b.x - m * r * 0.8, b.y - r * 0.55, b.x + m * r * 0.8, b.y + r * 0.55, s * 0.3, { ms: n ? 560 : 660 });
        boom(STEEL, b.x, b.y, s * 0.5, { wait: 60, ms: 280 });
        spray(4, [METAL, STREAK], STEEL, b.x, b.y, { wait: 60, along: true });
      },
    }),
    trapper_4_b: look(RUST, {
      cast: reach('rope', RUST, 60),
      hit(b) {
        const s = size(b), r = real(s);
        dim(b, s);
        // 갈퀴 셋이 어깨에서 아래로 걸어 당긴다
        for (let i = 0; i < 3; i++) {
          const x = b.x + (i - 1) * r * 0.36;
          curve(HOOK, STEEL, x, b.y - r * 0.5, s * 0.9, s * 0.56, 96, { to: [x - r * 0.06, b.y + r * 0.12], wait: i * 35, ms: 660, wipe: 0, fade: [0.05, 0.3] });
        }
        stroke(WOOD, b.x - r * 0.52, b.y - r * 0.4, b.x + r * 0.52, b.y - r * 0.4, s * 0.24, { ms: 660, to: [b.x, b.y - r * 0.22], wipe: 0 });
        spray(7, STREAK, RED, b.x, b.y + r * 0.2, { wait: 150, dir: 90, wide: 60, along: true });
      },
    }),
    // ── 불씨, 종이, 등롱 ──
    lamplighter_1_a: look(AMBER, {
      wide: true,
      cast: fling('odds', PAGE, PAPER, 100),
      hit(b) {
        const s = size(b), r = real(s);
        dim(b, s * 0.8);
        // 싼 종이가 찢기고 불똥이 옆으로 튄다
        for (const m of [-1, 1]) {
          odd(PAGE, PAPER, b.x, b.y, s * 0.4, { to: [b.x + m * r * 0.4, b.y - r * 0.2], spin: m * 200, ms: 520, flip: m < 0 });
          seg('comet', AMBER, b.x, b.y, b.x + m * r * 0.72, b.y + r * 0.12, s * 0.24, { ms: 460 });
        }
        boom(AMBER, b.x, b.y, s * 0.5);
        fire(AMBER, b.x, footOf(b) + 10, s * 0.46, s * 0.5, { wait: 110, ms: 620 });
      },
    }),
    lamplighter_1_b: look(STEEL, {
      cast: fling('bits', ROCK[0], STONE, 70),
      hit(b, n) {
        const s = size(b), r = real(s);
        const m = n % 2 ? 1 : -1;
        const [x, y] = [b.x + m * r * 0.2, b.y + m * r * 0.12];
        if (!n) dim(b, s, { ms: 700 });
        // 돌 두 개가 부딪고 흰 불꽃이 튄다
        for (const e of [-1, 1]) bit(ROCK[e > 0 ? 1 : 0], STONE, x + e * r * 0.5, y - r * 0.2, s * 0.36, { to: [x + e * r * 0.13, y], pull: true, ms: 380, spin: e * 160, fade: [0, 0.3] });
        flare([0xffffff, 0x9cc4ff], x, y, s * 0.72, { wait: 90, ms: 380 });
        spray(9, STREAK, AMBER, x, y, { wait: 90, along: true, dir: -90 + m * 40, wide: 120, fast: [360, 900] });
      },
    }),
    lamplighter_2_a: look(AMBER, {
      cast: draw(EMBER, AMBER),
      help(t) {
        const { x, y, z } = stage();
        const r = real(z);
        // 등롱 다섯이 줄에 매달려 차례로 켜진다
        put('slash', CORD, { n: BOWL, x, y: y - r * 0.18, w: z * 1.75, h: z * 0.4, ms: 840, wipe: 0.3, fade: [0, 0.3], cover: 0.9 });
        for (let i = 0; i < 5; i++) lamp(x + (i - 2) * r * 0.36, y + r * (0.2 - Math.abs(i - 2) * 0.1), z * 0.25, { wait: 40 + i * 60, ms: 760 - i * 40 });
        touch(t, GLINT, AMBER, { wait: 200 });
      },
    }),
    lamplighter_2_b: look(RED, {
      wide: true,
      cast: fling('bits', DROP, RED, 90, { spin: 0, along: true, flip: true }),
      hit(b, n) {
        const s = size(b), r = real(s);
        dim(b, s * 0.8);
        put('splash', RED, { x: b.x, y: b.y + r * 0.1, w: s * 0.9, h: s * 0.95, ms: 540, fade: [0, 0.25], cover: 0.9 });
        for (const m of [-1, 0, 1]) fire(RED, b.x + m * r * 0.32, footOf(b) + 8, s * 0.36, s * (m ? 0.36 : 0.52), { wait: 130 + (m + 1) * 40, ms: 640 });
        spray(6, DROP, RED, b.x, b.y, { along: true, g: 1300 });
        if (!n) home(4, BEAD, AMBER, b, me(), { wait: 160 });
      },
    }),
    lamplighter_3_a: look(AMBER, {
      cast: draw(EMBER, AMBER),
      help(t) {
        const { floor } = k.view();
        const { x, y, z } = stage();
        const r = real(z);
        // 장작 위의 낮은 불, 그 둘레를 도는 온기
        for (const m of [-1, 1]) stroke(WOOD, x - m * r * 0.34, y + r * 0.42, x + m * r * 0.34, y + r * 0.24, z * 0.24, { ms: 860, wipe: 0, cover: 1 });
        for (const m of [-1, 1, 0]) fire(m ? RED : AMBER, x + m * r * 0.17, y + r * 0.36, z * (m ? 0.36 : 0.48), z * (m ? 0.44 : 0.66), { wait: 40 + Math.abs(m) * 50, ms: 800 });
        for (let i = 0; i < 2; i++) wave(AMBER, x, Math.min(floor, y + r * 0.38), wide(z * (1.1 + i * 0.5)), { wait: 100 + i * 100, ms: 700 });
        t.forEach((b, i) => put('ring', AMBER, { n: 0, x: b.x, y: footOf(b), w: 200, ms: 680, wait: 140 + i * 50, grow: [0.5, 1], fade: [0.05, 0.45], cover: 0.9 }));
        touch(t, CROSS, AMBER, { wait: 220 });
      },
    }),
    lamplighter_3_b: look(RED, {
      cast: draw(EMBER, RED),
      help(t) {
        const { x, y, z } = stage();
        const r = real(z);
        const b = t[0];
        // 달군 돌 하나를 두 손이 감싼다
        for (const m of [-1, 1]) curve(BOWL, LINEN, x + m * r * 0.3, y + r * 0.04, z * 0.62, z * 0.36, m * -58, { flip: m < 0, ms: 760 });
        bit(BEAD, RED, x, y, z * 0.36, { ms: 800, grow: [0.6, 1.05] });
        for (let i = 0; i < 2; i++) put('halo', RED, { x, y, w: z * 0.5, ms: 560, wait: 100 + i * 130, grow: [0.6, 1.2], fade: [0.1, 0.5], cover: 0.7 });
        seg('lance', RED, x, y, b.x, b.y, 44, { wait: 160, ms: 520 });
        flare(RED, b.x, b.y, 220, { wait: 240, ms: 480 });
      },
    }),
    lamplighter_4_a: look(BLUE, {
      cast: fling('bits', SLIVER, WOOD, 110),
      hit(b) {
        const s = size(b), r = real(s);
        const y = footOf(b);
        dim(b, s);
        // 쏘시개 넷에 푸른 불이 옮겨붙어 위로 오른다
        [[-0.36, 0, 0.55], [0.34, -0.06, 0.6], [-0.12, -0.32, 0.6], [0.16, -0.58, 0.5]].forEach(([dx, dy, w], i) => {
          stroke(WOOD, b.x + (dx - 0.12) * r, y + dy * r + 10, b.x + (dx + 0.12) * r, y + dy * r - 20, s * 0.13, { wait: i * 60, ms: 600 });
          fire(BLUE, b.x + dx * r, y + dy * r, s * w, s * w * 1.15, { wait: 30 + i * 60, ms: 760 });
        });
        spray(10, EMBER, BLUE, b.x, b.y, { wait: 90, dir: -90, wide: 90, g: -200 });
      },
    }),
    lamplighter_4_b: look(BLUE, {
      cast: reach('gust', BLUE, 80),
      hit(b) {
        const s = size(b), r = real(s);
        const c = me();
        dim(b, s);
        boom(BLUE, b.x, b.y, s * 0.6);
        // 타는 심지 하나가 가슴으로 되돌아온다
        fire(BLUE, b.x, b.y + r * 0.4, s * 0.42, s * 0.85, { ms: 640 });
        for (let i = 0; i < 2; i++) wind(BLUE, b.x, b.y + i * 40, c.x, c.y - 20, s * (0.44 - i * 0.12), { wait: 80 + i * 60, ms: 640 });
        home(7, EMBER, BLUE, b, c, { wait: 120 });
        put('halo', BLUE, { x: c.x, y: c.y, w: 190, ms: 440, wait: 420, grow: [1.3, 0.6], fade: [0.1, 0.4] });
      },
    }),
    // ── 살과 돌벽 ──
    watcher_1_a: look(STRAW, {
      cast: draw(STREAK, STRAW),
      hit(b, n, last) {
        const s = size(b), r = real(s);
        const a = ([-160, -90, -20][n % 3] * Math.PI) / 180;
        if (!n) dim(b, s, { ms: 800 });
        arrow(n % 2 ? STEEL : STRAW, b.x + Math.cos(a) * r * 1.15, b.y + Math.sin(a) * r * 0.95, b.x, b.y, s * 0.3, { ms: 780 - n * 110, wipe: 0.14 });
        if (last) boom(STRAW, b.x, b.y, s * 0.6, { wait: 40 });
      },
    }),
    watcher_1_b: look(RED, {
      cast: draw(STREAK, RED),
      hit(b, n, last) {
        const s = size(b), r = real(s);
        const x = b.x + (n ? 0.16 : -0.18) * r;
        // 아래에서 쏘아 올린 살이 꼬리를 끌고, 끝에서 신호가 터진다
        arrow(STEEL, x - r * 0.4, footOf(b) + r * 0.3, x, b.y - r * (n ? 0.3 : 0), s * 0.26, { ms: 620, wipe: 0.16 });
        smoke(RED, x - r * 0.25, b.y + r * 0.35, s * 0.34, { ms: 640, a: 0.7 });
        if (!last) return void boom(STEEL, x, b.y, s * 0.36, { ms: 260 });
        flare(RED, x, b.y - r * 0.36, s * 0.85, { wait: 60, ms: 620 });
        for (let i = 0; i < 6; i++) bit(GLINT, STRAW, x, b.y - r * 0.36, s * 0.2, { to: [x + Math.cos(i * 1.05) * r * 0.44, b.y - r * 0.36 + Math.sin(i * 1.05) * r * 0.44], wait: 90, ms: 600 });
      },
    }),
    watcher_2_a: look(PANE, {
      cast: draw(STREAK, PANE),
      hit(b, n, last) {
        const s = size(b), r = real(s);
        const x = b.x + [-0.42, 0.2, -0.1, 0.44, -0.26, 0.06][n % 6] * r;
        // 가는 살이 비처럼 곧게 내린다
        for (const d of [0, 0.09]) arrow(d ? SILVER : PANE, x + d * r, b.y - r * (1.25 - d), x + d * r, footOf(b) - ((n * 37) % 60), s * 0.13, { ms: 420, wipe: 0.3, wait: d * 300 });
        boom(PANE, x, footOf(b) - 20, s * 0.24, { ms: 240 });
        if (last) wave(PANE, b.x, footOf(b), s * 1.2, { ms: 420 });
      },
    }),
    watcher_2_b: look(RUST, {
      cast: draw(METAL, RUST),
      hit(b, n) {
        const s = size(b), r = real(s);
        const x = b.x + (n - 1) * r * 0.32;
        if (!n) dim(b, s, { ms: 800 });
        // 굵은 살이 박힌 뒤 갈고리가 아래로 휜다
        curve(HOOK, RUST, x, b.y + r * (0.1 + (n % 2) * 0.1), s * 1.05, s * 0.6, 100, { ms: 640, cover: 1 });
        arrow(STEEL, x + r * 0.35, b.y - r * 0.7, x, b.y - r * 0.05, s * 0.26, { ms: 420 });
        boom(RUST, x, b.y, s * 0.36, { ms: 260 });
      },
    }),
    watcher_3_a: look(STONE, {
      cast: draw(ROCK[0], STONE),
      help(t) {
        const { x, y, z } = stage();
        const r = real(z);
        // 이 빠진 돌벽이 서고, 벽 뒤에서 짧은 살이 튄다
        board(IRON, STONE, x, y + r * 0.22, z * 1.9, z * 0.4, { ms: 760 });
        for (const i of [-1, 0, 1]) board(IRON, STONE, x + i * r * 0.74, y - r * 0.12, z * 0.42, z * 0.28, { wait: 60, ms: 700 });
        for (const m of [-1, 1]) arrow(STRAW, x + m * r * 0.36, y, x + m * r * 0.62, y - r * 0.6, z * 0.15, { wait: 190, ms: 440 });
        for (const b of t) stroke(STONE, b.x - 50, b.y, b.x + 50, b.y, 90, { wait: 120, ms: 560 });
      },
    }),
    watcher_3_b: look(CORD, {
      cast: draw(STREAK, CORD),
      help(t) {
        const { x, y, z } = stage();
        const r = real(z);
        // 난간 위에 누운 활과 팽팽히 당긴 시위
        curve(THIN, WOOD, x, y - r * 0.12, z * 1.6, z * 0.8, 0, { ms: 780, cover: 1 });
        for (const m of [-1, 1]) seg('lance', LINEN, x + m * r * 0.74, y + r * 0.06, x, y + r * 0.34, 44, { wait: 90, ms: 640 });
        arrow(STRAW, x, y + r * 0.34, x, y - r * 0.55, z * 0.16, { wait: 180, ms: 560 });
        stroke(WOOD, x - r * 0.9, y + r * 0.44, x + r * 0.9, y + r * 0.44, z * 0.2, { ms: 760, cover: 1 });
        for (const b of t) wind(LINEN, b.x - 90, b.y + 10, b.x + 90, b.y - 10, 90, { wait: 180 });
      },
    }),
    watcher_4_a: look(SILVER, {
      cast: draw(STREAK, SILVER),
      hit(b, n) {
        const s = size(b), r = real(s);
        const d = (n ? 1 : -1) * r * 0.1;
        if (!n) dim(b, s, { ms: 700 });
        // 나란한 살 둘이 옆에서 꿰뚫는다
        arrow(n ? STRAW : SILVER, b.x - r * 1.05, b.y + d + r * 0.14, b.x + r * 0.4, b.y + d, s * 0.34, { ms: 640, wipe: 0.16 });
        boom(SILVER, b.x + r * 0.32, b.y + d, s * 0.4, { wait: 40, ms: 280 });
        spray(5, SLIVER, SILVER, b.x + r * 0.35, b.y, { wait: 40, dir: 0, wide: 50, along: true });
      },
    }),
    watcher_4_b: look(RED, {
      cast: draw(EMBER, RED),
      hit(b) {
        const s = size(b), r = real(s);
        dim(b, s);
        // 불붙은 살이 긴 꼬리를 끌고 내려꽂힌다
        put('comet', RED, { x: b.x - r * 0.6, y: b.y - r * 0.52, w: s * 1.6, h: s * 0.5, turn: 41, ms: 680, wipe: 0.2, fade: [0, 0.4], cover: 0.9 });
        arrow(STEEL, b.x - r * 0.9, b.y - r * 0.78, b.x, b.y, s * 0.2, { ms: 640, wipe: 0.16 });
        boom(AMBER, b.x, b.y, s * 0.5, { wait: 50 });
        for (const m of [-1, 1]) fire(RED, b.x + m * r * 0.16, b.y + r * 0.2, s * 0.4, s * 0.55, { wait: 100 + m * 30, ms: 680 });
      },
    }),
    // ── 튀는 빛 ──
    mirrorkeeper_1_a: look(SUN, {
      cast(_c, t, ms) {
        const b = t[0];
        for (let i = 0; i < 5; i++) mirror(b.x + (i - 2) * 95, Math.max(50, b.y - b.h * 0.62 + Math.abs(i - 2) * 34), 76, { ms: ms + 380, wait: i * 14 });
      },
      hit(b) {
        const s = size(b);
        dim(b, s);
        for (let i = 0; i < 5; i++) seg('lance', i % 2 ? SILVER : SUN, b.x + (i - 2) * 95, Math.max(50, b.y - b.h * 0.62 + Math.abs(i - 2) * 34), b.x, b.y + 20, s * 0.15, { wait: i * 18, ms: 520 });
        boom(SUN, b.x, b.y + 20, s * 0.6, { wait: 70 });
        spray(8, TRI, PANE, b.x, b.y, { wait: 70, g: 900 });
      },
    }),
    mirrorkeeper_1_b: look(SUN, {
      wide: true,
      cast: (c, _t, ms) => mirror(c.x, c.y - 90, 150, { ms: ms + 300 }),
      hit(b, n) {
        const s = size(b);
        if (!n) {
          const f = front();
          const c = me();
          // 손거울에서 부채꼴로 번진 빛이 적진을 덮고 가라앉는다
          for (let i = 0; i < 5; i++) seg('lance', SUN, c.x, c.y - 90, f.x + (i - 2) * f.w * 0.24, f.y - f.h * 0.2 + Math.abs(i - 2) * 30, 74, { ms: 520, a: 0.75, cover: 0.3 });
          put('star', SUN, { x: f.x, y: f.y, w: wide(f.w * 0.95), h: wide(f.h * 0.75), ms: 620, grow: [0.7, 1], fade: [0.04, 0.7], a: 0.8, cover: 0.4 });
        }
        drift(5, [GLINT, FEATHER], SUN, { ...b, h: b.h * 0.5 }, { vy: [60, 160], wait: 100 });
        curve(BOWL, SILVER, b.x, b.y - b.h * 0.28, s * 0.5, s * 0.2, 180, { wait: 60 });
      },
    }),
    mirrorkeeper_2_a: look(SILVER, {
      cast: draw(SLIVER, SILVER),
      help(t) {
        const { x, y, z } = stage();
        const r = real(z);
        // 은박 반원 하나와 거기서 흩어지는 초록 점
        curve(THIN, SILVER, x, y, z * 1.45, z * 0.62, 0, { ms: 760 });
        curve(THIN, PANE, x, y + r * 0.12, z * 1.15, z * 0.48, 0, { ms: 760, wait: 60 });
        for (let i = 0; i < 7; i++) bit(i % 2 ? CROSS : BEAD, GREEN, x + (i - 3) * r * 0.1, y, z * 0.13, { to: [x + (i - 3) * r * 0.24, y - r * (0.52 - Math.abs(i - 3) * 0.1)], wait: 110 + i * 20, ms: 640 });
        touch(t, CROSS, GREEN);
      },
    }),
    mirrorkeeper_2_b: look(SILVER, {
      cast: draw(GLINT, SILVER),
      help(t) {
        const { x, y, z } = stage();
        const r = real(z);
        // 큰 거울 둘이 마주 서고 빛이 그 사이를 오간다
        for (const m of [-1, 1]) mirror(x + m * r * 0.46, y, z * 0.62, { to: undefined, ms: 800, wait: m > 0 ? 50 : 0 });
        for (let i = 0; i < 4; i++) seg('lance', i % 2 ? SUN : SILVER, x + (i % 2 ? 1 : -1) * r * 0.4, y + r * (0.16 - i * 0.1), x + (i % 2 ? -1 : 1) * r * 0.4, y + r * (0.06 - i * 0.1), 40, { wait: 100 + i * 60, ms: 420 });
        for (const b of t) mirror(b.x, b.y, 130, { wait: 160 });
      },
    }),
    mirrorkeeper_3_a: look(SILVER, {
      cast: (c, t, ms) => mirror(c.x, c.y - 60, 120, { to: undefined, ms: ms + 60 + t.length }),
      hit(b) {
        const s = size(b), r = real(s);
        const c = me();
        dim(b, s);
        // 둥근 테가 앞으로 튀어나가 부딪힌다
        for (let i = 0; i < 3; i++) hoop(i ? SILVER : BRASS, c.x + (b.x - c.x) * (0.35 + i * 0.22), c.y - 60 + (b.y - c.y + 60) * (0.35 + i * 0.22), s * (0.24 + i * 0.12), { wait: i * 25, ms: 320, a: 0.6 });
        hoop(BRASS, b.x, b.y, s * 0.8, { wait: 40, ms: 620, grow: [0.6, 1.05] });
        stroke(BRASS, b.x + r * 0.28, b.y + r * 0.3, b.x + r * 0.62, b.y + r * 0.68, s * 0.24, { wait: 40, ms: 600 });
        boom(SILVER, b.x, b.y, s * 0.45, { wait: 60, ms: 300 });
      },
    }),
    mirrorkeeper_3_b: look(SUN, {
      cast: draw(GLINT, SUN),
      help(t) {
        const { x, y, z } = stage();
        const r = real(z);
        // 천이 거울을 가로로 훑고, 닦인 자리에 별이 남는다
        mirror(x, y, z * 0.78, { ms: 840 });
        wind(LINEN, x - r * 0.75, y + r * 0.1, x + r * 0.75, y - r * 0.08, z * 0.36, { wait: 60, ms: 520 });
        odd(PAGE, LINEN, x - r * 0.5, y + r * 0.06, z * 0.3, { to: [x + r * 0.6, y - r * 0.06], wait: 60, ms: 460, spin: 40 });
        flare(SUN, x + r * 0.14, y - r * 0.14, z * 0.5, { wait: 330, ms: 460 });
        touch(t, GLINT, SUN, { wait: 260 });
      },
    }),
    mirrorkeeper_4_a: look(SUN, {
      wide: true,
      cast: reach('lance', SUN, 44),
      hit(b, n) {
        const s = size(b), r = real(s);
        const all = aims();
        const from = all[(n + all.length - 1) % all.length];
        const up = (n % 2 ? 1 : -1) * r * 0.2;
        // 빛이 적에서 적으로 튄다
        const [x, y] = from === b ? [b.x - r * 0.8, b.y - up * 3] : [from.x, from.y - up];
        seg('lance', n % 2 ? SILVER : SUN, x, y, b.x, b.y + up, s * 0.32, { ms: 480 });
        mirror(b.x, b.y + up, s * 0.44, { ms: 460 });
        spray(4, GLINT, SUN, b.x, b.y + up, { dir: -90, wide: 160, g: 500 });
      },
    }),
    mirrorkeeper_4_b: look(PANE, {
      wide: true,
      cast: reach('lance', PANE, 40),
      hit(b, n) {
        const s = size(b);
        const { x, y, z } = stage();
        flare(PANE, b.x, b.y, s * 0.6, { ms: 420 });
        hoop(SILVER, b.x, b.y, s * 0.5, { ms: 520 });
        // 적마다의 빛이 둥글게 휘어 우리 앞의 거울로 돌아온다
        bit(DOT, SUN, b.x, b.y, s * 0.3, { to: [x, y + real(z) * 0.2], pull: true, bow: n % 2 ? 130 : -130, wait: 60, ms: 420 });
        seg('gust', PANE, b.x, b.y, x, y + real(z) * 0.2, s * 0.32, { wait: 50, ms: 580, wipe: 0.4 });
        if (!n) mirror(x, y + real(z) * 0.2, z * 0.5, { wait: 40, ms: 720 });
      },
    }),
    // ── 덩굴과 잎 ──
    rosekeeper_1_a: look(ROSE, {
      cast: reach('lance', ROSE, 40),
      hit(b) {
        const s = size(b), r = real(s);
        dim(b, s);
        // 한 줄이 들어가 셋으로 갈라진다
        stroke(RED, b.x - r * 0.9, b.y + r * 0.3, b.x - r * 0.1, b.y, s * 0.24, { ms: 660 });
        for (const a of [-0.5, 0, 0.42]) stroke(ROSE, b.x - r * 0.14, b.y, b.x + r * 0.68, b.y + a * r, s * 0.2, { wait: 70, ms: 600 });
        thorns(VINE, b.x - r * 0.85, b.y + r * 0.28, b.x + r * 0.5, b.y - r * 0.05, 7, s * 0.2);
        spray(5, PETAL, ROSE, b.x, b.y, { wait: 60 });
      },
    }),
    rosekeeper_1_b: look(VINE, {
      cast: reach('lance', VINE, 40),
      hit(b) {
        const s = size(b), r = real(s);
        const { x, y, z } = stage();
        const q = real(z);
        boom(ROSE, b.x, b.y, s * 0.42, { ms: 300 });
        stroke(VINE, b.x - r * 0.5, b.y + r * 0.2, b.x + r * 0.2, b.y - r * 0.04, s * 0.18, { ms: 420 });
        // 몸 앞에 찔레가 엉켜 선다
        for (let i = 0; i < 3; i++) curve(SNAKE, VINE, x + (i - 1) * q * 0.34, y + q * 0.2 - (i % 2) * 24, z * 0.95, z * 0.6, i % 2 ? 14 : -12, { flip: i === 1, wait: 50 + i * 45, ms: 660, cover: 1 });
        thorns(IVORY, x - q * 0.66, y + q * 0.18, x + q * 0.66, y + q * 0.14, 8, z * 0.24, 130);
        for (const m of [-1, 0, 1]) bit(PETAL, ROSE, x + m * q * 0.36, y + q * 0.08, z * 0.18, { wait: 200, turn: m * 30, grow: [0.2, 1] });
      },
    }),
    rosekeeper_2_a: look(ROSE, {
      cast: draw(PETAL, ROSE),
      help(t) {
        const { x, y, z } = stage();
        const r = real(z);
        const b = t[0];
        // 잎에 고인 꽃물이 한 방울씩 떨어진다
        leaf(GREEN, x, y - r * 0.18, z * 0.74, 38, { ms: 820 });
        for (let i = 0; i < 3; i++) bit(DROP, ROSE, x + (i - 1) * r * 0.12, y - r * 0.02, z * 0.2, { w: z * 0.14, to: [x + (i - 1) * r * 0.05, y + r * 0.46], pull: true, wait: 60 + i * 90, ms: 380, turn: 0 });
        put('splash', ROSE, { x, y: y + r * 0.3, w: z * 0.55, h: z * 0.5, wait: 220, ms: 480, fade: [0, 0.3], cover: 0.9 });
        put('splash', ROSE, { x: b.x, y: b.y - 10, w: 190, h: 200, wait: 180, ms: 520, fade: [0, 0.3], cover: 0.9 });
        touch([b], CROSS, GREEN, { wait: 300 });
      },
    }),
    rosekeeper_2_b: look(ROSE, {
      cast: draw(CURL, ROSE),
      help(t) {
        const { W, floor } = k.view();
        const { x, y, z } = stage();
        // 분홍 바람이 왼쪽에서 오른쪽으로 일행을 쓸고 간다
        for (let i = 0; i < 4; i++) wind(i % 2 ? LINEN : ROSE, x - W * 0.46, y + (i - 1) * 62, x + Math.min(W * 0.42, z * 1.2), y + (i - 1) * 62 - 50, z * 0.3, { wait: i * 60, ms: 720 });
        for (const b of t) wind(ROSE, b.x - 80, b.y + 14, b.x + 90, b.y - 24, 110, { wait: 150 });
        drift(12, PETAL, ROSE, { x: W * 0.35, y: floor * 0.72, w: W * 0.6, h: floor * 0.35 }, { vx: [220, 420], vy: [-90, 10], big: [30, 56] });
      },
    }),
    rosekeeper_3_a: look(GREEN, {
      cast: draw(STREAK, GREEN),
      help(t) {
        const { x, y, z } = stage();
        const r = real(z);
        const b = t[0];
        // 큰 잎 하나의 잎맥이 빛나며 동료의 손까지 자란다
        leaf(GREEN, x, y, z * 1.02, 0, { ms: 840 });
        for (let i = 0; i < 4; i++) {
          const [px, py] = [x - r * (0.24 - i * 0.17), y + r * (0.24 - i * 0.17)];
          for (const m of [-1, 1]) seg('lance', SUN, px, py, px + r * (m > 0 ? 0.24 : -0.02), py - r * (m > 0 ? 0.02 : 0.24), 24, { wait: 80 + i * 50, ms: 560 });
        }
        curve(SNAKE, VINE, (x + b.x) / 2, (y + b.y) / 2, (Math.hypot(x - b.x, y - b.y) * 1.05) / k.slim(), 90, (Math.atan2(b.y - y, b.x - x) * 180) / Math.PI, { wait: 120, ms: 620 });
        touch([b], GLINT, SUN, { wait: 280 });
      },
    }),
    rosekeeper_3_b: look(VINE, {
      cast: draw(PETAL, VINE),
      help(t) {
        const { floor } = k.view();
        const { x, y, z } = stage();
        const r = real(z);
        // 발밑에서 솟은 덩굴 셋이 기둥처럼 앞을 가린다
        for (const m of [-1, 0, 1]) {
          for (const e of [-1, 1]) curve(SNAKE, e > 0 ? VINE : GREEN, x + m * r * 0.4, floor - r * (m ? 0.3 : 0.38), z * (m ? 0.72 : 0.94), z * 0.34, e * 84, { flip: e > 0, ms: 800, wait: Math.abs(m) * 60, cover: 1 });
          leaf(GREEN, x + m * r * 0.4 + r * 0.1, y - r * (m ? 0.1 : 0.3), z * 0.26, m * 30, { wait: 140 });
          for (const e of [-1, 1]) bit(PETAL, IVORY, x + m * r * 0.4 + e * r * 0.14, y + r * 0.1 * e, z * 0.16, { h: z * 0.08, turn: e > 0 ? -10 : 170, wait: 180 });
        }
        for (const b of t) leaf(VINE, b.x, b.y, 150, 0, { wait: 150 });
      },
    }),
    rosekeeper_4_a: look(STEEL, {
      cast: fling('bits', METAL, STEEL, 90),
      hit(b) {
        const s = size(b), r = real(s);
        dim(b, s);
        // 벌어진 가위 날 둘이 비스듬히 닫힌다
        for (const m of [-1, 1]) {
          const a = ((-32 + m * 34) * Math.PI) / 180;
          put('slash', STEEL, { n: STROKE, x: b.x, y: b.y, w: s * 1.5, h: s * 0.8, turn: -32 + m * 34, spin: -m * 46, ms: 640, fade: [0.03, 0.3], cover: 1 });
          hoop(RED, b.x - Math.cos(a) * r * 0.78, b.y - Math.sin(a) * r * 0.78, s * 0.28, { ms: 600, grow: [1, 1] });
        }
        bit(DOT, BRASS, b.x, b.y, s * 0.16, { ms: 600 });
        boom(STEEL, b.x + r * 0.3, b.y - r * 0.2, s * 0.42, { wait: 190, ms: 280 });
        for (let i = 0; i < 4; i++) leaf(GREEN, b.x, b.y, s * 0.18, i * 80, { to: [b.x + (i - 1.5) * r * 0.36, b.y + r * 0.5], wait: 180, ms: 560, spin: 160 });
      },
    }),
    rosekeeper_4_b: look(GREEN, {
      cast: reach('lance', GREEN, 40),
      hit(b) {
        const s = size(b), r = real(s);
        dim(b, s);
        // 잘린 선에서 새잎이 돋는다
        stroke(WOOD, b.x - r * 0.72, b.y + r * 0.46, b.x + r * 0.72, b.y - r * 0.4, s * 0.22, { ms: 720, cover: 1 });
        for (let i = 0; i < 6; i++) {
          const u = (i + 0.5) / 6 - 0.5;
          leaf(GREEN, b.x + u * r * 1.3, b.y - u * r * 0.8 + (i % 2 ? 1 : -1) * r * 0.12, s * 0.3, i % 2 ? 110 : -20, { wait: 80 + i * 40, ms: 600 });
        }
        home(6, BEAD, GREEN, b, me(), { wait: 220, ms: 360 });
      },
    }),
    // ── 톱니와 태엽 ──
    ringsmith_1_a: look(BRASS, {
      cast: fling('odds', COG, BRASS, 90),
      hit(b) {
        const s = size(b), r = real(s);
        dim(b, s);
        // 맞물려 돌던 톱니 둘에 멈춤쇠가 걸린다
        cog(BRASS, b.x - r * 0.24, b.y + r * 0.08, s * 0.62, 150, { ms: 680 });
        cog(STEEL, b.x + r * 0.29, b.y - r * 0.14, s * 0.5, -180, { ms: 680 });
        arrow(RED, b.x + r * 0.5, b.y - r * 0.85, b.x + r * 0.05, b.y - r * 0.02, s * 0.26, { wait: 150, ms: 520 });
        boom(SUN, b.x + r * 0.05, b.y, s * 0.3, { wait: 190, ms: 260 });
      },
    }),
    ringsmith_1_b: look(STEEL, {
      cast: fling('odds', COG, STEEL, 90),
      hit(b) {
        const s = size(b), r = real(s);
        dim(b, s);
        boom(STEEL, b.x, b.y, s * 0.5, { ms: 300 });
        // 조각이 부채로 튀며 가는 금을 남긴다
        for (let i = 0; i < 6; i++) {
          const a = ((-80 + i * 34) * Math.PI) / 180;
          const [x, y] = [b.x + Math.cos(a) * r * 0.68, b.y + Math.sin(a) * r * 0.62];
          stroke(i % 2 ? BRASS : STEEL, b.x, b.y, x, y, s * 0.1, { wait: i * 14, ms: 600 });
          bit(i % 2 ? METAL : TRI, i % 2 ? BRASS : STEEL, b.x, b.y, s * 0.2, { to: [x, y], wait: i * 14, ms: 600, spin: 240 });
        }
      },
    }),
    ringsmith_2_a: look(BRASS, {
      cast: draw(METAL, BRASS),
      help(t) {
        const { x, y, z } = stage();
        const r = real(z);
        // 감긴 태엽이 한 줄로 풀리며 넓어진다
        put('gust', BRASS, { x: 0, y: 0, w: z * 0.17, ms: 820, wipe: 0.35, fade: [0, 0.3], cover: 1, path: (u, a) => { const q = r * (0.08 + u * (0.28 + a * 0.28)); const g = u * 9 - a * 3; return [x + Math.cos(g) * q, y + Math.sin(g) * q * 0.8]; } });
        cog(STEEL, x, y, z * 0.2, 220, { ms: 780 });
        for (const b of t) for (let i = 0; i < 2; i++) put('ring', BRASS, { n: 0, x: b.x, y: b.y + (i ? 26 : -26), w: 190, h: 62, ms: 620, wait: 180 + i * 70, grow: [0.5, 1], fade: [0.05, 0.35], cover: 1 });
      },
    }),
    ringsmith_2_b: look(BRASS, {
      cast: draw(METAL, BRASS),
      help(t) {
        const { x, y, z } = stage();
        const r = real(z);
        // 톱니 셋이 옆으로 이를 맞대고 번갈아 돈다
        for (const m of [-1, 0, 1]) cog(m ? BRASS : STEEL, x + m * r * 0.47, y + (m ? r * 0.05 : -r * 0.05), z * 0.56, m ? 90 : -90, { wait: (m + 1) * 70, ms: 760 });
        t.forEach((b, i) => cog(i % 2 ? STEEL : BRASS, b.x, b.y, 130, i % 2 ? -120 : 120, { wait: 80 + i * 80, ms: 640 }));
        flare(SUN, x, y, z * 0.3, { wait: 260, ms: 420 });
      },
    }),
    ringsmith_3_a: look(STEEL, {
      cast: fling('bits', METAL, STEEL, 90),
      hit(b) {
        const s = size(b), r = real(s);
        dim(b, s);
        // 양쪽에서 집게가 죄고 나사가 돌며 들어간다
        for (const m of [-1, 1]) board(IRON, STEEL, b.x + m * r * 0.72, b.y, s * 0.16, s * 0.6, { to: [b.x + m * r * 0.42, b.y], ms: 680 });
        put('coil', BRASS, { x: b.x + r * 0.1, y: b.y, w: s * 0.42, h: s * 1.1, turn: 90, ms: 640, wait: 60, grow: [1.2, 0.85], fade: [0.05, 0.35], cover: 1 });
        cog(BRASS, b.x + r * 0.76, b.y, s * 0.36, 260, { ms: 660, to: [b.x + r * 0.58, b.y] });
        boom(STEEL, b.x, b.y, s * 0.34, { wait: 170, ms: 260 });
      },
    }),
    ringsmith_3_b: look(COOL, {
      cast: draw(BEAD, COOL),
      help(t) {
        const { x, y, z } = stage();
        const r = real(z);
        // 납작한 쇠테가 층층이 끼워지고 푸른 점이 뜬다
        for (let i = 0; i < 4; i++) put('ring', i % 2 ? COOL : STEEL, { n: 0, x, y: y - r * 0.7, to: [x, y + r * (0.3 - i * 0.17)], w: z * 1.05, h: z * 0.36, ms: 780 - i * 40, wait: i * 60, fade: [0.05, 0.3], cover: 1 });
        for (let i = 0; i < 6; i++) bit(BEAD, COOL, x + (i - 2.5) * r * 0.16, y + r * 0.1, z * 0.11, { to: [x + (i - 2.5) * r * 0.2, y - r * (0.42 + (i % 2) * 0.16)], wait: 220 + i * 25, ms: 520 });
        for (const b of t) put('ring', STEEL, { n: 0, x: b.x, y: b.y, w: 200, h: 70, ms: 620, wait: 160, grow: [1.3, 0.9], fade: [0.05, 0.35], cover: 1 });
        touch(t, CROSS, COOL, { wait: 260 });
      },
    }),
    ringsmith_4_a: look(BRASS, {
      cast: fling('odds', COG, BRASS, 110),
      hit(b, n, last) {
        const s = size(b), r = real(s);
        const m = n % 2 ? 1 : -1;
        if (!n) dim(b, s, { ms: 760 });
        // 톱니가 왼쪽에서, 다음에 오른쪽에서 물려 온다
        for (const d of [-1, 1]) cog(m > 0 ? STEEL : BRASS, b.x + m * r * 0.9, b.y + d * r * 0.24, s * 0.46, m * -300, { to: [b.x + m * r * 0.2, b.y + d * r * 0.24], ms: 600 });
        boom(SUN, b.x, b.y, s * 0.36, { wait: 110, ms: 260 });
        if (last) spray(8, [METAL, STREAK], BRASS, b.x, b.y, { wait: 110, along: true, dir: -90, wide: 120 });
      },
    }),
    ringsmith_4_b: look(STEEL, {
      cast: (c, t) => chain(STEEL, c.x, c.y - 60, t[0].x, t[0].y, 80, { ms: 420 }),
      hit(b) {
        const s = size(b), r = real(s);
        dim(b, s);
        // 큰 걸쇠 하나가 채워지고, 그 고리에서 빛이 돌아온다
        odd(LINK, STEEL, b.x, b.y, s * 0.95, { ms: 680, turn: 20, grow: [1.4, 1] });
        stroke(BRASS, b.x + r * 0.2, b.y - r * 0.55, b.x + r * 0.34, b.y + r * 0.26, s * 0.22, { wait: 110, ms: 560, wipe: 0.12 });
        boom(SUN, b.x + r * 0.3, b.y + r * 0.1, s * 0.34, { wait: 150, ms: 280 });
        home(6, GLINT, SUN, b, me(), { wait: 180, ms: 400 });
      },
    }),
    // ── 천과 모래 ──
    duneguide_1_a: look(SAND, {
      cast: reach('gust', SAND, 60),
      hit(b) {
        const s = size(b), r = real(s);
        const y = footOf(b);
        dim(b, s, { a: 0.4 });
        // 모랫빛 뱀이 땅을 기어 발목을 감는다
        put('gust', SAND, { x: 0, y: 0, w: s * 0.24, ms: 760, wipe: 0.4, fade: [0, 0.3], cover: 1, path: (u) => (u < 0.5 ? [b.x - r * (1 - u * 1.2), y + 26 + Math.sin(u * 20) * r * 0.09] : [b.x - Math.cos((u - 0.5) * 14) * r * 0.4, y + 20 - (u - 0.5) * r * 0.75 + Math.sin((u - 0.5) * 14) * r * 0.12]) });
        bit(DOT, OCHRE, b.x + r * 0.32, y - r * 0.4, s * 0.17, { wait: 200, ms: 520 });
        put('crest', SAND, { x: b.x, y: y + 4, w: s * 1.1, ms: 560, grow: [0.5, 1], fade: [0, 0.5], cover: 0.8 });
      },
    }),
    duneguide_1_b: look(SUN, {
      cast: reach('lance', WOOD, 50),
      hit(b) {
        const s = size(b), r = real(s);
        const y = footOf(b);
        dim(b, s, { a: 0.4 });
        // 막대가 땅에 꽂히고 팻말 둘, 끝에 별
        stroke(WOOD, b.x, y - r * 1.02, b.x, y + r * 0.06, s * 0.28, { ms: 760, wipe: 0.12, cover: 1 });
        board(WOOD, CORD, b.x + r * 0.2, y - r * 0.68, s * 0.5, s * 0.15, { wait: 90, ms: 640, turn: 0 });
        board(WOOD, CORD, b.x - r * 0.17, y - r * 0.44, s * 0.42, s * 0.14, { wait: 140, ms: 600 });
        put('crest', SAND, { x: b.x, y, w: s * 0.9, ms: 520, grow: [0.4, 1], fade: [0, 0.6], cover: 0.9 });
        flare(SUN, b.x, y - r * 1.05, s * 0.48, { wait: 180, ms: 560 });
      },
    }),
    duneguide_2_a: look(SAND, {
      cast: draw(CURL, SAND),
      help(t) {
        const { x, y, z } = stage();
        const r = real(z);
        // 장대 둘 사이의 천이 바람을 안고 부푼다
        for (const m of [-1, 1]) stroke(WOOD, x + m * r * 0.72, y + r * 0.44, x + m * r * 0.72, y - r * 0.46, z * 0.18, { ms: 780, wipe: 0.15, cover: 1 });
        for (let i = 0; i < 4; i++) curve(BOWL, i % 2 ? LINEN : SAND, x, y - r * (0.26 - i * 0.18), z * 1.62, z * 0.42, 0, { wait: 40 + i * 40, ms: 740 - i * 30, cover: 1, wipe: 0.15 });
        for (const b of t) wind(SAND, b.x - 80, b.y + 10, b.x + 80, b.y - 10, 120, { wait: 170 });
      },
    }),
    duneguide_2_b: look(COOL, {
      cast: draw(DROP, COOL),
      help(t) {
        const { x, y, z } = stage();
        const r = real(z);
        const b = t[0];
        // 가죽 주머니가 기울고 물이 한 사람에게 떨어진다
        put('splash', COOL, { x, y: y + r * 0.34, w: z * 0.6, h: z * 0.5, wait: 160, ms: 560, fade: [0, 0.3], cover: 0.9 });
        bit(DOT, HIDE, x, y - r * 0.14, z * 0.95, { h: z * 0.8, ms: 820, turn: 24 });
        piece('slash', HIDE, BOWL, x, y - r * 0.06, z * 0.56, { h: z * 0.3, ms: 820, turn: 24 });
        rope(CORD, x - r * 0.3, y - r * 0.5, x + r * 0.16, y - r * 0.28, z * 0.1, { ms: 780, wipe: 0 });
        for (let i = 0; i < 4; i++) bit(DROP, COOL, x + r * 0.16, y, z * 0.18, { w: z * 0.13, to: [x + r * (0.1 - i * 0.05), y + r * 0.44], pull: true, wait: 50 + i * 70, ms: 340 });
        put('splash', COOL, { x: b.x, y: b.y - 10, w: 190, h: 200, wait: 180, ms: 520, fade: [0, 0.3], cover: 0.9 });
      },
    }),
    duneguide_3_a: look(CORD, {
      cast: reach('rope', CORD, 50),
      hit(b) {
        const s = size(b), r = real(s);
        const y = footOf(b);
        dim(b, s, { a: 0.4 });
        // 위에서 내린 줄 넷이 발치의 말뚝에 묶여 팽팽해진다
        for (const m of [-0.7, -0.28, 0.28, 0.7]) {
          rope(CORD, b.x + m * r * 0.35, b.y - r * 0.72, b.x + m * r, y + 8, s * 0.13, { wait: Math.abs(m) * 60, ms: 680 });
          bit(TRI, WOOD, b.x + m * r, y + 8, s * 0.17, { turn: 30, wait: 90, ms: 600 });
        }
        put('ring', CORD, { n: 0, x: b.x, y: y - r * 0.08, w: s * 0.95, h: s * 0.24, ms: 600, wait: 130, grow: [1.35, 0.8], fade: [0.05, 0.3], cover: 1 });
        odd(PAGE, SAND, b.x, b.y - r * 0.64, s * 0.5, { h: s * 0.22, ms: 680 });
      },
    }),
    duneguide_3_b: look(COOL, {
      cast: draw(DROP, COOL),
      help(t) {
        const { x, y, z } = stage();
        const r = real(z);
        // 샘이 퍼지고 양옆에 야자 잎이 벌어진다
        for (let i = 0; i < 3; i++) put('ring', i % 2 ? SEA : COOL, { n: i % 2, x, y: y + r * 0.34, w: z * (0.9 + i * 0.45), h: z * (0.34 + i * 0.16), ms: 800, wait: i * 90, grow: [0.4, 1], fade: [0.04, 0.4], cover: 0.95 });
        for (const m of [-1, 1]) {
          stroke(WOOD, x + m * r * 0.62, y + r * 0.34, x + m * r * 0.5, y - r * 0.28, z * 0.18, { ms: 800, cover: 1 });
          for (const a of [-50, 0, 50]) curve(WING, GREEN, x + m * r * 0.5 + Math.sin((a * Math.PI) / 180) * r * 0.2, y - r * 0.32 - Math.cos((a * Math.PI) / 180) * r * 0.06, z * 0.42, z * 0.16, a, { wait: 90, ms: 700, flip: a < 0 });
        }
        t.forEach((b, i) => put('ring', COOL, { n: 0, x: b.x, y: footOf(b), w: 200, ms: 680, wait: 160 + i * 50, grow: [0.4, 1], fade: [0.05, 0.4], cover: 0.95 }));
        touch(t, CROSS, COOL, { wait: 230 });
      },
    }),
    duneguide_4_a: look(SAND, {
      wide: true,
      cast(_c, t, ms) {
        for (const b of t) put('ring', SAND, { n: 1, x: b.x, y: footOf(b), w: size(b) * 1.3, ms: ms + 100, grow: [1.4, 0.8], fade: [0.3, 0.3], cover: 0.8 });
      },
      hit(b, n) {
        const s = size(b), r = real(s);
        const y = footOf(b);
        // 발밑이 꺼지며 고리가 안으로 말려 든다
        for (let i = 0; i < 4; i++) put('ring', i % 2 ? OCHRE : SAND, { n: i % 2, x: b.x, y: y + i * 7, w: s * (1.6 - i * 0.32), h: s * (0.66 - i * 0.12), ms: 760, wait: i * 55, turn: (n % 2 ? -1 : 1) * 4, grow: [1.25, 0.62], fade: [0.05, 0.3], cover: 0.95 });
        for (let i = 0; i < 6; i++) bit(DOT, SAND, b.x + Math.cos(i * 1.05) * r * 0.72, y + Math.sin(i * 1.05) * r * 0.2, s * 0.13, { to: [b.x, y + 10], bow: 60, pull: true, wait: i * 30, ms: 520 });
        smoke(SAND, b.x, y - r * 0.1, s * 0.6, { ms: 700, vy: 30, a: 0.55 });
      },
    }),
    duneguide_4_b: look(SUN, {
      cast: reach('gust', SAND, 100),
      hit(b) {
        const s = size(b), r = real(s);
        const y = footOf(b);
        dim(b, s);
        // 능선 셋이 겹쳐 서고 등 너머로 빛이 샌다
        for (let i = 0; i < 5; i++) seg('lance', SUN, b.x + r * 0.1, b.y + r * 0.1, b.x + (i - 1.8) * r * 0.36, b.y - r * (0.72 - Math.abs(i - 2) * 0.12), s * 0.15, { wait: 90 + i * 24, ms: 620 });
        for (let i = 0; i < 3; i++) curve(WING, i % 2 ? OCHRE : SAND, b.x + (i - 1) * r * 0.2, y - r * (0.44 - i * 0.2), s * (1.25 + i * 0.12), s * 0.42, -6 + i * 5, { flip: i === 1, wait: i * 50, ms: 760 - i * 40, cover: 1 });
        flare(SUN, b.x + r * 0.1, b.y, s * 0.42, { wait: 160, ms: 480 });
      },
    }),
    // ── 숯과 붉은 흙 ──
    cavepainter_1_a: look(OCHRE, {
      cast: reach('slash', COAL, 40, { n: STROKE }),
      hit(b) {
        const s = size(b), r = real(s);
        smoke(LINEN, b.x, b.y, s, { ms: 620, a: 0.4, vy: 0 });
        // 같은 획의 그림자가 어긋나 포개진다
        for (let i = 0; i < 4; i++) curve(TWIN, i % 2 ? OCHRE : COAL, b.x + (i - 1.5) * r * 0.1, b.y + (i - 1.5) * r * 0.13, s * 1.3, s * 0.4, -30, { wait: i * 45, ms: 680 - i * 40, a: 1 - i * 0.1, cover: 1 });
        spray(6, ROCK, COAL, b.x, b.y, { g: 1200 });
      },
    }),
    cavepainter_1_b: look(OCHRE, {
      wide: true,
      cast: draw(DOT, OCHRE),
      hit(b, n) {
        const s = size(b), r = real(s);
        smoke(LINEN, b.x, b.y, s * 0.72, { ms: 660, a: 0.5, vy: 0 });
        smoke(OCHRE, b.x, b.y, s * 0.64, { ms: 700, a: 0.6, vy: 0 });
        palm(COAL, b.x + (n % 2 ? 8 : -8), b.y, s * 0.78, { ms: 700 });
        spray(4, DOT, COAL, b.x, b.y + r * 0.3, { dir: 90, wide: 90 });
      },
    }),
    cavepainter_2_a: look(RED, {
      cast: reach('slash', OCHRE, 50, { n: STROKE }),
      hit(b) {
        const s = size(b), r = real(s);
        dim(b, s);
        // 붉은 흙의 긴 자취, 그 끝에서 불티가 흩어진다
        curve(SNAKE, OCHRE, b.x - r * 0.1, b.y, s * 1.45, s * 0.5, -14, { ms: 700, cover: 1 });
        for (let i = 0; i < 3; i++) fire(RED, b.x + r * (0.34 + i * 0.15), b.y + r * (0.02 - i * 0.12), s * 0.3, s * (0.34 + i * 0.05), { wait: 110 + i * 45, ms: 620 });
        spray(12, [EMBER, DOT], AMBER, b.x + r * 0.55, b.y - r * 0.2, { wait: 110, dir: -40, wide: 110, g: 100 });
      },
    }),
    cavepainter_2_b: look(OCHRE, {
      cast: reach('slash', COAL, 40, { n: STROKE }),
      hit(b, n) {
        const s = size(b), r = real(s);
        const m = n % 2 ? -1 : 1;
        if (!n) smoke(LINEN, b.x, b.y, s, { ms: 720, a: 0.4, vy: 0 });
        // 가는 두 줄이 한 번은 이쪽, 한 번은 저쪽에서 엇갈린다
        for (const d of [-0.12, 0.12]) stroke(d < 0 ? COAL : OCHRE, b.x - m * r * 0.72, b.y - r * (0.5 - d), b.x + m * r * 0.72, b.y + r * (0.5 + d), s * 0.17, { wait: d > 0 ? 45 : 0, ms: 640, cover: 1 });
        boom(OCHRE, b.x, b.y, s * 0.34, { ms: 260 });
      },
    }),
    cavepainter_3_a: look(CLAY, {
      cast: draw(ROCK[1], CLAY),
      help(t) {
        const { x, y, z } = stage();
        const r = real(z);
        // 바른 흙벽 한 장, 덜 마른 자리에 큰 손자국
        board(CLAY, OCHRE, x, y + r * 0.1, z * 1.36, z * 0.74, { ms: 760 });
        smoke(OCHRE, x, y + r * 0.1, z * 0.7, { wait: 110, ms: 640, a: 0.5, vy: 0 });
        palm(COAL, x, y + r * 0.08, z * 0.84, { wait: 150, ms: 600 }, 0.68);
        for (const b of t) stroke(CLAY, b.x - 50, b.y, b.x + 50, b.y, 100, { wait: 160, ms: 560 });
      },
    }),
    cavepainter_3_b: look(OCHRE, {
      cast: draw(DOT, CLAY),
      help(t) {
        const { x, y, z } = stage();
        const r = real(z);
        // 진흙에 큰 발굽 둘이 찍히고 뿔 난 그림자가 일어선다
        for (const m of [-1, 1]) {
          splat(CLAY, x + m * r * 0.4, y + r * 0.22, z * 0.6, { ms: 800, wait: m > 0 ? 90 : 0 });
          hoof(COAL, x + m * r * 0.4, y + r * 0.22, z * 0.34, 0, { ms: 720, wait: m > 0 ? 130 : 40 });
        }
        piece('foe', OCHRE, HORNS, x, y - r * 0.32, z * 0.56, { wait: 170, ms: 580, grow: [0.6, 1] });
        for (const b of t) hoof(OCHRE, b.x, b.y, 100, 0, { wait: 160 });
      },
    }),
    cavepainter_4_a: look(OCHRE, {
      cast: draw(ROCK[0], OCHRE),
      hit(b) {
        const s = size(b), r = real(s);
        dim(b, s);
        // 벽이 갈라지고 가지 친 뿔이 솟는다
        put('crack', CLAY, { x: b.x, y: footOf(b), w: s * 1.4, h: s * 0.3, ms: 700, grow: [0.5, 1], fade: [0, 0.5], cover: 0.9 });
        for (const m of [-1, 1]) {
          // 굵은 줄기가 밖으로 휘었다가 위로 서고, 가지 셋이 위를 본다
          [[0.06, 0.4, 0.4, -0.06, 0.3], [0.38, -0.02, 0.44, -0.66, 0.26], [0.2, 0.2, 0.2, -0.24, 0.18], [0.4, -0.08, 0.72, -0.42, 0.18], [0.42, -0.3, 0.24, -0.6, 0.15]].forEach(([x0, y0, x1, y1, h], i) =>
            stroke(i % 2 ? CLAY : OCHRE, b.x + m * r * x0, b.y + r * y0, b.x + m * r * x1, b.y + r * y1, s * h, { wait: i * 32, ms: 700 - i * 20, cover: 1 }));
        }
        boom(OCHRE, b.x, b.y + r * 0.1, s * 0.5, { wait: 60, ms: 320 });
        spray(8, ROCK, CLAY, b.x, footOf(b), { dir: -90, wide: 130, g: 1600 });
      },
    }),
    cavepainter_4_b: look(GREEN, {
      cast: draw(DOT, VINE),
      help(t) {
        const { x, y, z } = stage();
        const r = real(z);
        // 큰 바위 셋에 이끼가 번진다
        for (const m of [-1, 1, 0]) {
          const [px, w] = [x + m * r * 0.42, z * (m ? 0.85 : 1.1)];
          slab(STONE, px, y + r * (m ? 0.2 : 0.1), w * 0.56, w * 0.46, { ms: 820, turn: m * 14, flip: m < 0 });
          splat(VINE, px - r * 0.06, y + r * (m ? 0.1 : -0.04), w * 0.46, { wait: 90 + Math.abs(m) * 50, ms: 700 });
          splat(GREEN, px + r * 0.1, y + r * (m ? 0.2 : 0.12), w * 0.36, { wait: 150 + Math.abs(m) * 50, ms: 640, turn: 70 });
        }
        t.forEach((b, i) => splat(GREEN, b.x, b.y, 170, { wait: 160 + i * 50, ms: 620, turn: i * 50 }));
      },
    }),
    // ── 병과 방울 ──
    letterdiver_1_a: look(SEA, {
      cast: fling('bits', BUBBLE, SEA, 100),
      hit(b) {
        const s = size(b), r = real(s);
        const { x, y, z } = stage();
        const neck = y - real(z) * 0.2;
        dim(b, s);
        boom(SEA, b.x, b.y, s * 0.4, { ms: 280 });
        put('ring', SEA, { n: 0, x: b.x, y: b.y, w: s * 0.9, h: s * 0.9, ms: 480, grow: [1.1, 0.3], fade: [0.05, 0.3], cover: 0.8 });
        // 빠져나온 기운이 빈 병의 목으로 빨려 든다
        bottle(x - real(z) * 0.2, y + real(z) * 0.2, z * 0.56, { ms: 720 });
        for (let i = 0; i < 9; i++) bit(i % 3 ? BEAD : DROP, COOL, b.x + ((i % 3) - 1) * r * 0.24, b.y + ((i % 4) - 1.5) * r * 0.14, s * 0.2, { to: [x - real(z) * 0.2, neck], pull: true, bow: (i % 2 ? 1 : -1) * 70, wait: 40 + i * 24, ms: 420 });
      },
    }),
    letterdiver_1_b: look(PANE, {
      cast: fling('bits', TRI, PANE, 90),
      hit(b, n) {
        const s = size(b), r = real(s);
        const m = n % 2 ? 1 : -1;
        const c = me();
        if (!n) dim(b, s, { ms: 760 });
        // 깨진 조각이 크게 베고 되돌아 날아온다
        curve(THIN, PANE, b.x, b.y, s * 1.05, s * 0.32, m * 38, { ms: 460, flip: m > 0 });
        bit(TRI, SEA, b.x - m * r * 0.5, b.y - r * 0.4, s * 0.75, { to: [b.x + m * r * 0.4, b.y + r * 0.3], ms: 300, spin: m * 500 });
        bit(TRI, PANE, b.x + m * r * 0.4, b.y + r * 0.3, s * 0.62, { to: [c.x, c.y], bow: m * 120, wait: 200, ms: 420, spin: 500, pull: true });
        spray(4, DROP, COOL, b.x, b.y, { along: true });
      },
    }),
    letterdiver_2_a: look(SEA, {
      wide: true,
      cast: draw(BUBBLE, SEA),
      hit(b, n) {
        const s = size(b), r = real(s);
        const f = front();
        // 방울이 적마다 부풀었다가 한 점으로 모인다
        for (let i = 0; i < 6; i++) {
          const a = i * 1.05 + n;
          bit(BUBBLE, i % 2 ? COOL : SEA, b.x + Math.cos(a) * r * 0.36, b.y + Math.sin(a) * r * 0.36, s * (0.22 + (i % 3) * 0.1), { to: [f.x, f.y], pull: true, bow: 40, wait: i * 24, ms: 600, grow: [0.5, 1], fade: [0.08, 0.08] });
        }
        bit(BUBBLE, SEA, b.x, b.y, s * 0.8, { ms: 420, grow: [0.5, 1.1], fade: [0, 0.4] });
        if (!n) boom(SEA, f.x, f.y, s * 0.5, { wait: 500, ms: 280 });
      },
    }),
    letterdiver_2_b: look(CINNABAR, {
      cast: (c, _t, ms) => bottle(c.x + 30, c.y - 110, 100, { ms: ms + 240 }),
      hit(b) {
        const s = size(b), r = real(s);
        const c = me();
        dim(b, s);
        // 봉한 편지가 곧게 날아와 박히고 붉은 봉인이 터진다
        wind(SEA, c.x + 30, c.y - 200, b.x, b.y, s * 0.26, { ms: 440 });
        odd(PAGE, PAPER, b.x, b.y, s * 0.72, { h: s * 0.52, turn: -14, ms: 680, grow: [0.5, 1] });
        for (const m of [-1, 1]) stroke(HIDE, b.x + m * r * 0.26, b.y - r * 0.16 - m * 8, b.x, b.y + r * 0.03, s * 0.07, { wait: 50, ms: 600 });
        bit(DOT, CINNABAR, b.x, b.y + r * 0.04, s * 0.36, { wait: 90, ms: 580, cover: 1 });
        bit(METAL, CINNABAR, b.x, b.y + r * 0.04, s * 0.14, { wait: 110, ms: 540 });
        boom(CINNABAR, b.x, b.y, s * 0.5, { wait: 100, ms: 300 });
      },
    }),
    letterdiver_3_a: look(LINEN, {
      cast: draw(DROP, SEA),
      help(t) {
        const { x, y, z } = stage();
        const r = real(z);
        // 줄사다리가 위에서 펴지며 내려온다
        for (const m of [-1, 1]) rope(LINEN, x + m * r * 0.24, y - r * 0.85, x + m * r * 0.24, y + r * 0.48, z * 0.13, { ms: 820, wipe: 0.3 });
        for (let i = 0; i < 6; i++) stroke(WOOD, x - r * 0.3, y + r * (-0.72 + i * 0.22), x + r * 0.3, y + r * (-0.72 + i * 0.22) + (i % 2 ? 6 : -6), z * 0.15, { wait: 30 + i * 45, ms: 720 - i * 30, cover: 1 });
        rope(LINEN, t[0].x - 70, t[0].y - 10, t[t.length - 1].x + 70, t[0].y - 10, 46, { wait: 160, ms: 620 });
        touch(t, BEAD, COOL, { wait: 200 });
      },
    }),
    letterdiver_3_b: look(STEEL, {
      cast: reach('rope', LINEN, 54),
      hit(b) {
        const s = size(b), r = real(s);
        dim(b, s);
        // 닻이 걸리고 줄이 물방울을 끌어온다
        stroke(STEEL, b.x, b.y - r * 0.52, b.x, b.y + r * 0.44, s * 0.26, { ms: 700, wipe: 0.12, cover: 1 });
        curve(BOWL, STEEL, b.x, b.y + r * 0.3, s * 0.95, s * 0.42, 0, { ms: 700, wipe: 0, cover: 1 });
        stroke(STEEL, b.x - r * 0.22, b.y - r * 0.3, b.x + r * 0.22, b.y - r * 0.3, s * 0.18, { ms: 700, wipe: 0 });
        hoop(STEEL, b.x, b.y - r * 0.58, s * 0.24, { ms: 700 });
        rope(LINEN, b.x, b.y - r * 0.58, me().x, me().y - 30, s * 0.16, { wait: 60, ms: 620 });
        home(7, DROP, COOL, b, me(), { wait: 130 });
      },
    }),
    letterdiver_4_a: look(COOL, {
      cast: draw(BUBBLE, COOL),
      hit(b) {
        const s = size(b), r = real(s);
        dim(b, s);
        // 종 모양의 막이 씌워지고 물결이 안으로 오므라든다
        curve(THIN, SEA, b.x, b.y - r * 0.3, s * 1.05, s * 0.62, 0, { ms: 740, wipe: 0.15 });
        for (const m of [-1, 1]) stroke(SEA, b.x + m * r * 0.5, b.y - r * 0.14, b.x + m * r * 0.56, b.y + r * 0.44, s * 0.18, { ms: 720 });
        stroke(BRASS, b.x - r * 0.64, b.y + r * 0.46, b.x + r * 0.64, b.y + r * 0.46, s * 0.22, { ms: 720, cover: 1 });
        for (let i = 0; i < 3; i++) put('ring', COOL, { n: i % 2, x: b.x, y: b.y + r * 0.1, w: s * 1.1, h: s * 0.5, wait: i * 90, ms: 480, grow: [1.1, 0.2], fade: [0.1, 0.2], cover: 0.8 });
        flare(COOL, b.x, b.y + r * 0.1, s * 0.6, { wait: 330, ms: 420 });
        home(5, BEAD, COOL, b, me(), { wait: 260, ms: 360 });
      },
    }),
    letterdiver_4_b: look(SEA, {
      cast: reach('gust', SEA, 80),
      hit(b, n, last) {
        const s = size(b), r = real(s);
        const y = b.y + (n - 1) * r * 0.32;
        const m = n % 2 ? -1 : 1;
        // 노가 물을 밀 때마다 물결 하나가 비껴간다
        curve(WING, n % 2 ? COOL : SEA, b.x, y, s * 1.4, s * 0.42, m * -10, { flip: n % 2 > 0, ms: 620 });
        stroke(WOOD, b.x - m * r * 0.7, y - r * 0.32, b.x + m * r * 0.24, y + r * 0.08, s * 0.16, { ms: 420, cover: 1 });
        spray(5, DROP, COOL, b.x + m * r * 0.4, y, { dir: m > 0 ? -30 : -150, wide: 60, along: true, g: 1200 });
        if (last) home(4, DROP, COOL, b, me(), { wait: 100 });
      },
    }),
    // ── 비늘과 작은 용 ──
    eggkeeper_1_a: look(SCALY, {
      cast: reach('lance', STEEL, 44, { flip: true }),
      hit(b) {
        const s = size(b), r = real(s);
        dim(b, s, { a: 0.4 });
        arrow(STEEL, b.x - r * 0.9, b.y + r * 0.42, b.x + r * 0.1, b.y, s * 0.26, { ms: 600 });
        // 창끝을 따라 짧은 발톱 셋
        curve(CLAW, SCALY, b.x + r * 0.16, b.y - r * 0.06, s * 0.8, s * 0.42, -50, { wait: 90, ms: 580 });
        for (const m of [-1, 1]) curve(WING, SCALY, b.x - r * 0.42 + m * r * 0.1, b.y - r * 0.06 + (m > 0 ? 0 : r * 0.1), s * 0.44, s * 0.24, m > 0 ? -20 : -70, { flip: m < 0, wait: 30, ms: 520, cover: 1 });
        for (let i = 0; i < 3; i++) odd(SCALE, SCALY, b.x, b.y, s * 0.15, { to: [b.x + (i - 1) * r * 0.45, b.y + r * 0.42], wait: 110, ms: 520, spin: 200 });
      },
    }),
    eggkeeper_1_b: look(STEEL, {
      cast: reach('lance', WOOD, 40),
      hit(b) {
        const s = size(b);
        const { x, y, z } = stage();
        const r = real(z);
        boom(STEEL, b.x, b.y, s * 0.42, { ms: 300 });
        arrow(STEEL, x, y - r * 0.2, b.x, b.y, s * 0.18, { ms: 360 });
        // 앞에 가로든 창대가 휘었다 펴진다
        put('slash', WOOD, { n: STROKE, x, y: y + r * 0.1, w: z * 1.7, h: z * 0.24, ms: 700, fade: [0.05, 0.3], cover: 1 });
        curve(THIN, STEEL, x, y, z * 1.55, z * 0.42, 0, { wait: 60, ms: 560 });
        for (const m of [-1, 1]) bit(PETAL, m > 0 ? STEEL : RED, x + m * r * 0.86, y + r * 0.1, z * 0.22, { turn: m > 0 ? 45 : -135, ms: 680 });
        flare(STEEL, x, y - r * 0.06, z * 0.34, { wait: 160, ms: 380 });
      },
    }),
    eggkeeper_2_a: look(IVORY, {
      cast: draw(SLIVER, IVORY),
      hit(b) {
        const s = size(b), r = real(s);
        dim(b, s);
        piece('foe', IVORY, FANGS, b.x, b.y, s * 1.05, { ms: 600, grow: [1.35, 0.85], fade: [0.03, 0.3] });
        // 위에서 큰 송곳니 둘이 내려온다
        for (const m of [-1, 1]) curve(HOOK, IVORY, b.x + m * r * 0.24, b.y - r * 0.6, s * 0.56, s * 0.28, 80, { to: [b.x + m * r * 0.2, b.y - r * 0.06], flip: m > 0, ms: 580, wipe: 0, cover: 1 });
        spray(6, STREAK, RED, b.x, b.y + r * 0.1, { wait: 130, dir: 90, wide: 110, along: true });
      },
    }),
    eggkeeper_2_b: look(RED, {
      cast: fling('odds', SCALE, SCALY, 80),
      hit(b) {
        const s = size(b), r = real(s);
        dim(b, s);
        // 비늘이 둥글게 들리고 그 틈마다 불씨가 남는다
        fire(RED, b.x, b.y + r * 0.3, s * 0.55, s * 0.72, { wait: 60, ms: 700 });
        for (let i = 0; i < 7; i++) {
          const a = (i / 7) * Math.PI * 2 - 1.57;
          odd(SCALE, i % 2 ? SCALY : RUST, b.x + Math.cos(a) * r * 0.22, b.y + Math.sin(a) * r * 0.22, s * 0.32, { to: [b.x + Math.cos(a) * r * 0.42, b.y + Math.sin(a) * r * 0.42], turn: (a * 180) / Math.PI + 45, ms: 660 });
          if (i % 2 === 0) bit(EMBER, RED, b.x + Math.cos(a + 0.45) * r * 0.36, b.y + Math.sin(a + 0.45) * r * 0.36, s * 0.16, { wait: 130 + i * 20, ms: 620 });
        }
      },
    }),
    eggkeeper_3_a: look(HIDE, {
      cast: draw(SLIVER, WOOD),
      help(t) {
        const { x, y, z } = stage();
        const r = real(z);
        // 잔가지로 엮은 둥지, 바깥으로 돋는 가시
        for (let i = 0; i < 3; i++) curve(BOWL, i % 2 ? CORD : WOOD, x, y + r * (0.08 + i * 0.09), z * (1.4 - i * 0.12), z * 0.46, i % 2 ? 4 : -4, { wait: i * 45, ms: 760, cover: 1, flip: i === 1 });
        put('ring', WOOD, { n: 0, x, y: y - r * 0.04, w: z * 1.3, h: z * 0.3, ms: 760, wait: 40, fade: [0.05, 0.3], cover: 1 });
        for (let i = 0; i < 9; i++) {
          const a = Math.PI * (0.02 + (i / 8) * 0.96);
          bit(PETAL, IVORY, x + Math.cos(a) * r * 0.66, y + Math.sin(a) * r * 0.32, z * 0.2, { h: z * 0.1, turn: (a * 180) / Math.PI - 45, wait: 150 + i * 16, ms: 560, grow: [0.2, 1] });
        }
        touch(t, SLIVER, IVORY);
      },
    }),
    eggkeeper_3_b: look(SUN, {
      cast: draw(GLINT, SUN),
      help(t) {
        const { x, y, z } = stage();
        const r = real(z);
        // 알이 갈라지고 껍질 사이로 빛과 날개가 나온다
        flare(SUN, x, y - r * 0.08, z * 0.85, { wait: 200, ms: 620 });
        bit(DOT, IVORY, x, y, z * 0.95, { h: z * 1.2, ms: 420, grow: [0.9, 1], fade: [0.05, 0.15], cover: 1 });
        bit(BEAD, IVORY, x, y, z * 0.6, { h: z * 0.78, ms: 420, grow: [0.9, 1], fade: [0.05, 0.15], cover: 1 });
        put('crack', RUST, { x, y, w: z * 0.46, h: z * 0.16, wait: 90, ms: 320, grow: [0.5, 1], fade: [0, 0.2], cover: 1 });
        for (const m of [-1, 1]) {
          curve(WING, SCALY, x + m * r * 0.3, y - r * 0.2, z * 0.62, z * 0.3, m * -24, { flip: m > 0, wait: 260, ms: 560, cover: 1 });
          curve(BOWL, IVORY, x, y + r * 0.1, z * 0.5, z * 0.3, m > 0 ? 0 : 180, { to: [x + (m > 0 ? 0 : r * 0.34), y + (m > 0 ? r * 0.26 : -r * 0.44)], wait: 220, ms: 560, wipe: 0, cover: 1 });
        }
        touch(t, GLINT, SUN, { wait: 260 });
      },
    }),
    eggkeeper_4_a: look(SCALY, {
      cast: draw(FEATHER, SCALY),
      help(t) {
        const { x, y, z } = stage();
        const r = real(z);
        // 큰 날개 둘이 좌우로 펴져 일행을 덮는다
        for (const m of [-1, 1]) for (let i = 0; i < 3; i++) curve(WING, i === 1 ? RUST : SCALY, x + m * r * (0.5 - i * 0.04), y - r * (0.2 - i * 0.2), z * (1.05 - i * 0.16), z * 0.42, m * (-26 + i * 18), { flip: m > 0, wait: i * 50, ms: 780 - i * 40, cover: 1 });
        for (const m of [-1, 1]) wind(LINEN, x + m * r * 0.2, y + r * 0.4, x + m * r * 1.05, y + r * 0.3, z * 0.2, { wait: 160 });
        t.forEach((b, i) => odd(SCALE, SCALY, b.x, b.y, 140, { wait: 150 + i * 50, turn: 45 }));
      },
    }),
    eggkeeper_4_b: look(SCALY, {
      cast: draw(EMBER, SCALY),
      help(t) {
        const { x, y, z } = stage();
        const r = real(z);
        // 벌린 입과 어깨 높이에서 번지는 울음
        piece('foe', SCALY, FANGS, x, y - r * 0.05, z * 0.52, { ms: 760, grow: [0.6, 1.05] });
        for (let i = 0; i < 3; i++) for (const m of [-1, 1]) curve(THIN, i % 2 ? SUN : SCALY, x + m * r * (0.4 + i * 0.17), y - r * 0.05, z * (0.5 + i * 0.16), z * 0.18, m * 90, { wait: 60 + i * 80, ms: 560, wipe: 0.1 });
        for (const b of t) put('halo', SCALY, { x: b.x, y: b.y, w: 190, ms: 600, wait: 160, grow: [0.5, 1.1], fade: [0.05, 0.45] });
      },
    }),
    // ── 녹은 구슬 ──
    glassblower_1_a: look(MELT, {
      cast: fling('bits', BEAD, MELT, 100, { spin: 0 }),
      hit(b) {
        const s = size(b), r = real(s);
        dim(b, s);
        // 늘어진 유리가 몸에 들러붙어 흘러내린다
        piece('foe', MELT, GOO, b.x, b.y - r * 0.1, s, { ms: 700, grow: [0.6, 1] });
        for (let i = 0; i < 4; i++) {
          const x = b.x + (i - 1.5) * r * 0.24;
          stroke(MELT, x, b.y - r * 0.1, x + 4, b.y + r * (0.36 + (i % 2) * 0.16), s * 0.15, { wait: 90 + i * 40, ms: 620 });
          bit(BEAD, MELT, x + 4, b.y + r * (0.36 + (i % 2) * 0.16), s * 0.14, { wait: 170 + i * 40, ms: 520 });
        }
      },
    }),
    glassblower_1_b: look(PANE, {
      cast: fling('bits', BEAD, PANE, 80, { spin: 0 }),
      hit(b, n) {
        const s = size(b), r = real(s);
        const m = n % 2 ? 1 : -1;
        const [x, y] = [b.x + m * r * 0.24, b.y + m * r * 0.14];
        if (!n) dim(b, s, { ms: 720 });
        // 유리알이 튀어 다음 자리로 뛴다
        bit(BEAD, PANE, x, y, s * 0.34, { to: [x + (n ? r * 0.5 : r * 0.48), y + (n ? -r * 0.6 : r * 0.28)], bow: -90, ms: 460, grow: [1, 0.9] });
        hoop(n ? AMBER : PANE, x, y, s * 0.6, { ms: 460, grow: [0.3, 1.1], fade: [0, 0.5] });
        flare(n ? AMBER : PANE, x, y, s * 0.5, { ms: 360 });
        spray(6, [BEAD, GLINT], n ? AMBER : PANE, x, y, { g: 1200 });
      },
    }),
    glassblower_2_a: look(MELT, {
      cast(c, t, ms) {
        const b = t[0];
        // 쇠대롱 끝에서 숨이 곧게 뻗는다
        stroke(IRON, c.x, c.y - 30, c.x + (b.x - c.x) * 0.42, c.y - 30 + (b.y - c.y + 30) * 0.42, 60, { ms: ms + 420, cover: 1 });
        gather(6, EMBER, MELT, c.x + (b.x - c.x) * 0.42, c.y - 30 + (b.y - c.y + 30) * 0.42, 90, ms);
      },
      hit(b) {
        const s = size(b), r = real(s);
        const c = me();
        const [px, py] = [c.x + (b.x - c.x) * 0.42, c.y - 30 + (b.y - c.y + 30) * 0.42];
        dim(b, s);
        seg('comet', MELT, px, py, b.x + r * 0.2, b.y - r * 0.1, s * 0.62, { ms: 640, wipe: 0.2 });
        seg('lance', SUN, px, py, b.x, b.y, s * 0.24, { ms: 560, flip: true });
        bit(BEAD, MELT, b.x, b.y, s * 0.6, { ms: 660, grow: [0.3, 1.1], wait: 40 });
        boom(MELT, b.x, b.y, s * 0.6, { wait: 60 });
        spray(10, [EMBER, STREAK], MELT, b.x, b.y, { wait: 60, along: true, dir: -40, wide: 120 });
      },
    }),
    glassblower_2_b: look(PANE, {
      wide: true,
      cast: fling('bits', TRI, PANE, 90),
      hit(b) {
        const s = size(b), r = real(s);
        dim(b, s * 0.8);
        // 흰 파편이 위에서 비껴 쏟아진다
        for (let i = 0; i < 7; i++) {
          const [x, y] = [b.x + ((i % 4) - 1.5) * r * 0.24, b.y + ((i % 3) - 1) * r * 0.26];
          bit(TRI, i % 3 ? PANE : MELT, x - r * 0.45, y - r * 0.6, s * (0.2 + (i % 3) * 0.06), { to: [x, y], wait: i * 22, ms: 560, spin: 160, turn: i * 60 });
        }
        for (const d of [-0.14, 0.14]) stroke(SILVER, b.x - r * 0.4, b.y + (d - 0.3) * r, b.x + r * 0.42, b.y + (d + 0.3) * r, s * 0.1, { wait: 90, ms: 440 });
        spray(6, EMBER, MELT, b.x, b.y, { wait: 80, g: -100 });
      },
    }),
    glassblower_3_a: look(PANE, {
      cast: draw(DROP, COOL),
      help(t) {
        const { x, y, z } = stage();
        const r = real(z);
        // 식어 굳은 유리판 셋, 그 사이로 하얀 김
        for (const m of [-1, 1, 0]) {
          board(COOL, PANE, x + m * r * 0.44, y + (m ? r * 0.06 : 0), z * 0.4, z * (m ? 0.6 : 0.74), { wait: Math.abs(m) * 50, ms: 780, a: 0.5, cover: 0.7 });
          if (!m) stroke(SILVER, x + m * r * 0.44 - r * 0.1, y + r * 0.12, x + m * r * 0.44 + r * 0.1, y - r * 0.2, z * 0.09, { wait: 150, ms: 560 });
        }
        smoke(LINEN, x, y + r * 0.3, z * 0.6, { wait: 100, ms: 760, vy: -170, a: 0.6 });
        touch(t, GLINT, PANE, { wait: 160 });
      },
    }),
    glassblower_3_b: look(COOL, {
      cast: draw(DROP, COOL),
      help(t) {
        const { x, y, z } = stage();
        const r = real(z);
        // 잔이 기울고 푸른 물결이 발치로 번진다
        for (const m of [-1, 1]) stroke(PANE, x + m * r * 0.26, y - r * 0.4, x + m * r * 0.18, y + r * 0.16, z * 0.12, { ms: 760, wipe: 0.12 });
        put('ring', PANE, { n: 0, x, y: y - r * 0.4, w: z * 0.6, h: z * 0.16, ms: 760, fade: [0.05, 0.3], cover: 0.95 });
        stroke(PANE, x - r * 0.2, y + r * 0.17, x + r * 0.2, y + r * 0.17, z * 0.13, { ms: 760, wipe: 0.12 });
        put('splash', COOL, { x, y: y - r * 0.2, w: z * 0.5, h: z * 0.5, wait: 90, ms: 560, fade: [0, 0.3], cover: 0.9 });
        for (let i = 0; i < 3; i++) pool(i % 2 ? PANE : COOL, 0.5 + i * 0.2, { wait: 130 + i * 90, ms: 640, n: i % 2 });
        t.forEach((b, i) => put('ring', COOL, { n: 0, x: b.x, y: footOf(b), w: 200, ms: 640, wait: 170 + i * 50, grow: [0.4, 1], fade: [0.05, 0.4], cover: 0.95 }));
        touch(t, DROP, COOL, { wait: 230 });
      },
    }),
    glassblower_4_a: look(MELT, {
      cast: fling('bits', BEAD, MELT, 110, { spin: 0 }),
      hit(b) {
        const s = size(b), r = real(s);
        dim(b, s * 1.1, { a: 0.6 });
        // 꽃잎 여덟이 벌어지고 한가운데에서 불꽃이 핀다
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          bit(PETAL, i % 2 ? MELT : RED, b.x + Math.cos(a) * r * 0.1, b.y + Math.sin(a) * r * 0.1, s * 0.78, { h: s * 0.58, to: [b.x + Math.cos(a) * r * 0.5, b.y + Math.sin(a) * r * 0.5], turn: (a * 180) / Math.PI + 45, wait: (i % 2) * 50, ms: 860, grow: [0.3, 1] });
        }
        fire(SUN, b.x, b.y + r * 0.26, s * 0.55, s * 0.8, { wait: 120, ms: 820 });
        boom(MELT, b.x, b.y, s * 0.6, { wait: 40 });
        spray(18, EMBER, MELT, b.x, b.y, { wait: 80, dir: -90, wide: 200, g: 300 });
      },
    }),
    glassblower_4_b: look(RED, {
      cast: fling('bits', PETAL, RED, 110),
      hit(b, n, last) {
        const s = size(b), r = real(s);
        const m = n % 2 ? -1 : 1;
        if (!n) {
          dim(b, s * 1.1, { ms: 900, a: 0.6 });
          for (let i = 0; i < 5; i++) bit(PETAL, RED, b.x + Math.cos(i * 1.257) * r * 0.24, b.y + Math.sin(i * 1.257) * r * 0.24, s * 0.5, { turn: i * 72 + 45, ms: 420 });
        }
        // 가윗날이 한 번씩 그어 십자로 가른다
        stroke(STEEL, b.x - m * r * 0.8, b.y - r * 0.7, b.x + m * r * 0.8, b.y + r * 0.7, s * 0.3, { ms: 700, cover: 1 });
        for (const e of [-1, 1]) bit(PETAL, MELT, b.x, b.y, s * 0.46, { to: [b.x + e * r * 0.55, b.y - e * m * r * 0.4], spin: e * 180, wait: 50, ms: 640 });
        boom(RED, b.x, b.y, s * 0.55, { ms: 300 });
        if (last) spray(14, [EMBER, TRI], RED, b.x, b.y, { fast: [300, 900] });
      },
    }),
    // ── 쇠와 자물쇠 ──
    gatekeeper_1_a: look(BRASS, {
      cast: fling('odds', KEY, BRASS, 110),
      hit(b) {
        const s = size(b), r = real(s);
        dim(b, s);
        // 네모난 몸 위로 고리가 내려와 채워진다
        curve(THIN, STEEL, b.x, b.y - r * 0.62, s * 0.56, s * 0.5, 0, { to: [b.x, b.y - r * 0.22], ms: 660, wipe: 0, cover: 1 });
        board(BRASS, SUN, b.x, b.y + r * 0.16, s * 0.72, s * 0.52, { ms: 680 });
        bit(DOT, DARK, b.x, b.y + r * 0.1, s * 0.2, { wait: 40, ms: 620 });
        stroke(DARK, b.x, b.y + r * 0.08, b.x, b.y + r * 0.3, s * 0.14, { wait: 40, ms: 620, wipe: 0 });
        boom(SUN, b.x, b.y - r * 0.1, s * 0.36, { wait: 150, ms: 260 });
      },
    }),
    gatekeeper_1_b: look(IRON, {
      wide: true,
      cast: fling('odds', KEY, IRON, 100),
      hit(b, n) {
        const s = size(b), r = real(s);
        if (!n) {
          const f = front();
          const w = Math.min(f.w * 1.1, k.view().W * 0.95);
          // 열쇠 뭉치가 굵은 호를 그리며 앞줄을 훑는다
          curve(WING, STEEL, f.x, f.y + r * 0.1, wide(w), s * 0.72, 4, { ms: 620, cover: 1 });
          for (let i = 0; i < 5; i++) odd(KEY, i % 2 ? STEEL : BRASS, f.x + (i - 2) * w * 0.19, f.y + r * 0.1 - (4 - (i - 2) ** 2) * r * 0.05, s * 0.52, { turn: 70 + i * 14, wait: 30 + i * 35, ms: 540, spin: 60 });
        }
        boom(STEEL, b.x, b.y, s * 0.44, { ms: 300 });
        spray(5, METAL, IRON, b.x, b.y, { dir: 0, wide: 90 });
      },
    }),
    gatekeeper_2_a: look(CINNABAR, {
      cast: reach('lance', IRON, 50),
      hit(b) {
        const s = size(b), r = real(s);
        dim(b, s);
        // 문고리가 손목을 걸고, 붉은 점이 끌려 온다
        hoop(IRON, b.x, b.y + r * 0.1, s * 0.72, { ms: 700, cover: 1, grow: [1.35, 0.95] });
        hoop(STEEL, b.x, b.y + r * 0.1, s * 0.58, { ms: 700, grow: [1.35, 0.95] });
        board(IRON, STEEL, b.x, b.y - r * 0.3, s * 0.3, s * 0.2, { ms: 700 });
        home(9, BEAD, CINNABAR, b, me(), { wait: 90, ms: 480 });
        boom(CINNABAR, b.x, b.y + r * 0.1, s * 0.36, { wait: 60, ms: 280 });
      },
    }),
    gatekeeper_2_b: look(WOOD, {
      cast: draw(METAL, WOOD),
      hit(b) {
        const s = size(b), r = real(s);
        dim(b, s);
        // 나무문이 닫히고 그 앞에 쇠문이 한 겹 더 닫힌다
        for (const m of [-1, 1]) door(WOOD, b.x + m * r * 0.85, b.y, s * 0.46, s * 0.86, { to: [b.x + m * r * 0.23, b.y], ms: 740 });
        for (const m of [-1, 1]) door(IRON, b.x + m * r * 0.75, b.y + r * 0.12, s * 0.36, s * 0.6, { to: [b.x + m * r * 0.18, b.y + r * 0.12], wait: 130, ms: 600 });
        boom(SUN, b.x, b.y, s * 0.34, { wait: 220, ms: 260 });
      },
    }),
    gatekeeper_3_a: look(IRON, {
      cast: draw(METAL, IRON),
      hit(b) {
        const s = size(b), r = real(s);
        dim(b, s);
        // 돌쩌귀를 축으로 문짝이 반 바퀴 돌아 친다
        for (let i = 0; i < 3; i++) stroke(i < 2 ? WOOD : IRON, b.x - r * 0.62, b.y + r * 0.4, b.x - r * 0.62 + Math.cos(-1.5 + i * 0.6) * r * 1.05, b.y + r * 0.4 + Math.sin(-1.5 + i * 0.6) * r * 1.05, s * 0.6, { wait: i * 50, ms: 420 + i * 100, a: 0.5 + i * 0.25, wipe: 0, cover: 1 });
        curve(THIN, STEEL, b.x + r * 0.02, b.y - r * 0.2, s * 1.15, s * 0.42, 38, { wait: 40, ms: 560 });
        for (const d of [-0.1, 0.1]) bit(DOT, BRASS, b.x - r * 0.62, b.y + r * (0.4 + d), s * 0.17, { ms: 640 });
        boom(STEEL, b.x + r * 0.28, b.y + r * 0.1, s * 0.5, { wait: 130, ms: 300 });
      },
    }),
    gatekeeper_3_b: look(GREEN, {
      cast: draw(BEAD, GREEN),
      help(t) {
        const { x, y, z } = stage();
        const r = real(z);
        // 기둥 둘과 들보, 그 아래에서 초록빛이 오른다
        for (const m of [-1, 1]) board(WOOD, IRON, x + m * r * 0.5, y + r * 0.02, z * 0.17, z * 0.86, { ms: 800, wait: m > 0 ? 40 : 0 });
        board(IRON, BRASS, x, y - r * 0.46, z * 1.28, z * 0.15, { wait: 80, ms: 760 });
        put('wall', GREEN, { x, y: y + r * 0.46, foot: 0.95, w: z * 0.78, h: z * 0.74, wait: 120, ms: 700, grow: [0.8, 1], fade: [0.1, 0.45], cover: 0.6 });
        for (let i = 0; i < 2; i++) bit(CROSS, GREEN, x + (i - 0.5) * r * 0.36, y + r * 0.34, z * 0.16, { to: [x + (i - 0.5) * r * 0.36, y - r * (0.12 + i * 0.14)], wait: 180 + i * 40, ms: 560 });
        touch(t, CROSS, GREEN, { wait: 200 });
      },
    }),
    gatekeeper_4_a: look(IRON, {
      cast: reach('slash', IRON, 60, { n: STROKE }),
      hit(b) {
        const s = size(b), r = real(s);
        dim(b, s, { a: 0.35 });
        // 검은 가로대 하나가 옆에서 밀려 들어와 걸쇠에 걸린다
        for (const m of [-1, 1]) board(BRASS, SUN, b.x + m * r * 0.56, b.y + r * 0.02, s * 0.14, s * 0.4, { ms: 740 });
        board(IRON, STEEL, b.x - r * 1.2, b.y, s * 1.5, s * 0.2, { to: [b.x, b.y], ms: 740 });
        boom(SUN, b.x + r * 0.56, b.y, s * 0.38, { wait: 170, ms: 280 });
        spray(8, [METAL, STREAK], STEEL, b.x + r * 0.5, b.y, { wait: 170, along: true, dir: -20, wide: 120 });
      },
    }),
    gatekeeper_4_b: look(STEEL, {
      cast: (c, t, ms) => put('shield', STEEL, { x: c.x, y: c.y - 40, to: [t[0].x, t[0].y], pull: true, w: 150, h: 170, ms: ms + 40, fade: [0.08, 0.05], cover: 1 }),
      hit(b) {
        const s = size(b), r = real(s);
        dim(b, s);
        // 방패가 넓어져 쇠문이 되어 밀친다
        put('shield', STEEL, { x: b.x, y: b.y, w: s * 0.8, h: s * 0.92, ms: 340, grow: [0.6, 1.2], fade: [0, 0.4], cover: 1 });
        door(IRON, b.x, b.y, s * 0.86, s * 1.04, { wait: 110, ms: 620, grow: [0.75, 1.02] });
        for (const m of [-1, 1]) bit(DOT, SUN, b.x + m * r * 0.08, b.y + r * 0.02, s * 0.12, { wait: 140, ms: 560 });
        put('crest', STONE, { x: b.x, y: footOf(b), w: s * 1.35, ms: 520, wait: 110, grow: [0.4, 1.05], fade: [0, 0.6], cover: 0.8 });
      },
    }),
    // ── 붓글씨의 획 ──
    namekeeper_1_a: look(CINNABAR, {
      cast: fling('bits', DROP, CINNABAR, 90, { spin: 0, along: true, flip: true }),
      hit(b) {
        const s = size(b), r = real(s);
        smoke(PAPER, b.x, b.y, s * 0.9, { ms: 600, a: 0.4, vy: 0 });
        // 붉은 점이 찍혔다가 반으로 갈라진다
        bit(DOT, CINNABAR, b.x, b.y, s * 0.6, { ms: 300, grow: [0.3, 1], fade: [0, 0.2], cover: 1 });
        for (const m of [-1, 1]) curve(BOWL, CINNABAR, b.x + m * r * 0.08, b.y, s * 0.6, s * 0.36, m * -90, { to: [b.x + m * r * 0.36, b.y - m * r * 0.06], wait: 150, ms: 560, wipe: 0, cover: 1 });
        splat(CINNABAR, b.x, b.y, s * 0.44, { ms: 460 });
        home(6, DROP, CINNABAR, b, me(), { wait: 200, ms: 380 });
      },
    }),
    namekeeper_1_b: look(INK, {
      wide: true,
      cast: fling('bits', DROP, INK, 90, { spin: 0, along: true, flip: true }),
      hit(b, n) {
        const s = size(b), r = real(s);
        smoke(PAPER, b.x, b.y, s * 0.95, { ms: 700, a: 0.55, vy: 0 });
        if (!n) glyph(INK, b.x, b.y, s * 0.6, 0, { ms: 640 });
        else splat(INK, b.x, b.y, s * 0.62, { ms: 640 });
        // 먹이 좌우로 번진다
        for (const m of [-1, 1]) splat(INK, b.x, b.y + m * 8, s * 0.42, { to: [b.x + m * r * 0.46, b.y + m * r * 0.08], wait: 70, ms: 640, w: s * 0.6 });
      },
    }),
    namekeeper_2_a: look(PAPER, {
      cast: draw(CURL, PAPER),
      help(t) {
        const { x, y, z } = stage();
        const r = real(z);
        // 긴 두루마리에 이름이 차례로 적힌다
        for (const m of [-1, 1]) slab(PAPER, x + m * r * 0.34, y, z * 0.98, z * 0.56, { ms: 860, flip: m < 0 });
        for (const m of [-1, 1]) stroke(WOOD, x + m * r * 0.86, y - r * 0.32, x + m * r * 0.86, y + r * 0.32, z * 0.2, { ms: 860, wipe: 0, cover: 1 });
        for (let i = 0; i < 3; i++) glyph(i === 1 ? CINNABAR : INK, x + (i - 1) * r * 0.5, y, z * 0.3, 90 + i * 90, { ms: 620 - i * 40 });
        t.forEach((b, i) => stroke(SUN, b.x - 44, b.y + 8, b.x + 44, b.y - 8, 64, { wait: 160 + i * 90, ms: 560 }));
      },
    }),
    namekeeper_2_b: look(SUN, {
      cast: draw(GLINT, SUN),
      help(t) {
        const { x, y, z } = stage();
        const r = real(z);
        const b = t[0];
        // 글자 하나가 작은 물결을 타고 귓가로 간다
        glyph(SUN, x, y - r * 0.08, z * 0.74, 0, { ms: 760 });
        for (let i = 0; i < 3; i++) curve(THIN, ROSE, x + (b.x - x) * (0.3 + i * 0.22), y + (b.y - y) * (0.3 + i * 0.22), z * (0.5 - i * 0.08), z * 0.24, -120, { wait: 150 + i * 70, ms: 480 });
        flare(SUN, b.x + 34, b.y - 40, 170, { wait: 320, ms: 480 });
        touch([b], BEAD, ROSE, { wait: 280 });
      },
    }),
    namekeeper_3_a: look(HIDE, {
      cast: draw(FEATHER, PAPER),
      help(t) {
        const { x, y, z } = stage();
        const r = real(z);
        // 책장이 덮이고 가죽 표지 두 짝이 앞을 가린다
        for (const m of [-1, 1]) odd(PAGE, PAPER, x + m * r * 0.3, y, z * 0.66, { ms: 440, flip: m < 0, w: z * 0.56 });
        for (const m of [-1, 1]) board(HIDE, BRASS, x + m * r * 0.66, y, z * 0.44, z * 0.72, { to: [x + m * r * 0.23, y], wait: 80, ms: 720 });
        stroke(WOOD, x, y - r * 0.38, x, y + r * 0.38, z * 0.2, { wait: 180, ms: 600, cover: 1 });
        glyph(SUN, x + r * 0.23, y, z * 0.2, 240, { ms: 480 });
        for (const b of t) board(HIDE, BRASS, b.x, b.y, 104, 128, { wait: 180 });
      },
    }),
    namekeeper_3_b: look(CINNABAR, {
      cast: draw(CURL, CINNABAR),
      help(t) {
        const { x, y, z } = stage();
        const r = real(z);
        const b = t[0];
        // 붉은 갈피끈이 풀려 나와 손에 감긴다
        put('gust', CINNABAR, { x: 0, y: 0, w: z * 0.2, ms: 820, wipe: 0.5, fade: [0, 0.3], cover: 1, path: (u) => [x + r * 0.5 + (b.x - x - r * 0.5) * u + Math.sin(u * 9) * r * 0.2, y - r * 0.4 + (b.y - y + r * 0.4) * u + Math.cos(u * 9) * r * 0.1] });
        odd(PAGE, PAPER, x + r * 0.36, y - r * 0.3, z * 0.5, { ms: 760, turn: 8 });
        for (let i = 0; i < 2; i++) put('ring', CINNABAR, { n: 0, x: b.x, y: b.y - 14 + i * 30, w: 170, h: 54, wait: 280 + i * 60, ms: 520, grow: [1.4, 0.9], fade: [0.05, 0.3], cover: 1 });
        flare(SUN, b.x, b.y, 190, { wait: 380, ms: 420 });
      },
    }),
    namekeeper_4_a: look(INK, {
      cast: draw(DROP, INK),
      hit(b) {
        const s = size(b), r = real(s);
        smoke(PAPER, b.x, b.y, s * 1.1, { ms: 680, a: 0.55, vy: 0 });
        // 굵은 한 획, 붉은 빛이 그 끝에서 돌아온다
        stroke(CINNABAR, b.x - r * 0.88, b.y + r * 0.14, b.x + r * 0.88, b.y - r * 0.04, s * 0.72, { ms: 700, wipe: 0.2 });
        stroke(INK, b.x - r * 0.86, b.y + r * 0.08, b.x + r * 0.86, b.y - r * 0.1, s * 0.62, { ms: 720, cover: 1, wipe: 0.2 });
        splat(INK, b.x + r * 0.72, b.y - r * 0.06, s * 0.3, { wait: 90, ms: 560 });
        home(8, DROP, CINNABAR, b, me(), { wait: 160, ms: 420 });
      },
    }),
    namekeeper_4_b: look(INK, {
      cast: draw(DROP, INK),
      hit(b, n) {
        const s = size(b), r = real(s);
        const y = b.y + (n % 2 ? 0.26 : -0.24) * r;
        if (!n) smoke(PAPER, b.x, b.y, s * 1.1, { ms: 780, a: 0.55, vy: 0 });
        stroke(INK, b.x - r * 0.72, y + 8, b.x + r * 0.72, y - 14, s * 0.32, { ms: n ? 660 : 760, cover: 1 });
        splat(CINNABAR, b.x + (n % 2 ? 0.6 : -0.6) * r, y, s * 0.24, { ms: 560, wait: 40 });
        spray(5, DOT, INK, b.x + r * 0.5, y, { dir: 0, wide: 60, along: true });
      },
    }),
  };
}
