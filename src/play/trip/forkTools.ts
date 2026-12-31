import { DYES7, forkTints } from './guestScenes7';
import type { Brush, ForkOf, Hue, Look } from './forkScenes';
import type { Box } from './scenes';
import type { Spark } from './vfx';

/** 셋째 묶음. fx-tools.webp의 칸은 위에서부터 여덟 개씩, 여섯째 줄은 fx-odds에서 가져왔다. */
const pieces = [
  'sword', 'shield', 'flask', 'beans', 'cup', 'tray', 'pot', 'ice',
  'hammer', 'anvil', 'tongs', 'stone', 'tube', 'needle', 'scope', 'roll',
  'drip', 'splint', 'hawk', 'bird', 'hook', 'rope', 'boot', 'coat',
  'cleaver', 'pepper', 'stew', 'lid', 'spoon', 'bell', 'broom', 'tile',
  'lamp', 'ticket', 'gun', 'ball', 'sail', 'spade', 'bucket', 'well',
  'page', 'leaf', 'scale', 'mirror', 'link', 'spear', 'glass', 'ribbon',
  'prism', 'lens', 'comet', 'sextant', 'crescent', 'moon', 'quill', 'satchel',
  'bellows', 'nail', 'apron', 'whistle', 'icicle', 'claw', 'wing', 'vial',
] as const;
type Tool = typeof pieces[number];
const silver: Hue = [0xffffff, 0x44619a];
const brass: Hue = [0xfff1b4, 0x8a4514];
const ember: Hue = [0xffdb8a, 0xc52812];
const mint: Hue = [0xe8fff9, 0x0b9476];
const blue: Hue = [0xcefdff, 0x2365cf];
const plum: Hue = [0xffe3fe, 0x8341ba];
const red: Hue = [0xffcccc, 0xbf163c];
const jade: Hue = [0xfaffac, 0x47841e];
const night: Hue = [0xffefb2, 0x42319d];
const iron: Hue = [0xe0edff, 0x332b42];
const dipper = [[-0.64, 0.12], [-0.48, -0.06], [-0.28, -0.08], [-0.08, -0.15], [0.06, 0.1], [0.4, 0.08], [0.46, -0.22]];

type Motion = 'swing' | 'thrust' | 'brace' | 'pour' | 'cross' | 'tip' | 'spin' | 'hang' | 'close' | 'drop' | 'plant' | 'rush' | 'soar' | 'trail' | 'split' | 'sweep';
type Trace = 'cut' | 'crack' | 'sparks' | 'shield' | 'wings' | 'plume' | 'flame' | 'mist' | 'frost' | 'drops' | 'rush' | 'beam' | 'crescent' | 'stars' | 'shine' | 'heal' | 'pulse' | 'wrap' | 'chips' | 'echo' | 'wake' | 'lash';
type Stroke = readonly [Tool, Motion, Trace, Hue, Tool?];
type Pair = readonly [Stroke, Stroke];

/** 왼쪽과 오른쪽의 물건, 움직임, 닿은 뒤의 흔적. 마지막 물건은 조금 늦게 따라온다. */
const moves: Record<string, Pair> = {
  push: [['sword', 'sweep', 'crack', silver], ['shield', 'rush', 'shield', brass]],
  breathe: [['sword', 'tip', 'crescent', blue], ['flask', 'pour', 'drops', mint]],
  bash: [['shield', 'thrust', 'cut', iron, 'sword'], ['shield', 'spin', 'wrap', silver, 'ribbon']],
  clearway: [['shield', 'brace', 'cut', brass, 'sword'], ['sword', 'split', 'rush', blue]],
  orderup: [['beans', 'spin', 'flame', ember], ['page', 'drop', 'crack', brass]],
  icecup: [['ice', 'split', 'chips', blue], ['cup', 'pour', 'mist', mint, 'ice']],
  tray: [['tray', 'brace', 'heal', mint, 'cup'], ['tray', 'tip', 'shine', silver]],
  groupcup: [['pot', 'pour', 'plume', brass], ['cup', 'plant', 'shield', silver]],
  spark: [['tongs', 'close', 'flame', ember], ['apron', 'brace', 'shield', brass]],
  clang: [['hammer', 'drop', 'sparks', brass, 'nail'], ['anvil', 'plant', 'pulse', iron]],
  temper: [['hammer', 'tip', 'flame', ember], ['stone', 'sweep', 'sparks', silver, 'sword']],
  bellows: [['bellows', 'thrust', 'beam', ember], ['bellows', 'sweep', 'mist', iron]],
  sample: [['tube', 'tip', 'crack', red], ['needle', 'cross', 'drops', red]],
  rounds: [['scope', 'hang', 'pulse', mint], ['satchel', 'plant', 'wrap', silver]],
  wrap: [['splint', 'close', 'shine', brass], ['roll', 'split', 'heal', mint]],
  care: [['drip', 'hang', 'shield', blue], ['vial', 'pour', 'stars', brass]],
  beam: [['prism', 'split', 'beam', plum], ['lens', 'close', 'crack', night]],
  guide: [['comet', 'trail', 'flame', ember], ['sextant', 'sweep', 'stars', night]],
  halo: [['crescent', 'soar', 'crescent', night], ['moon', 'hang', 'heal', brass]],
  bird: [['bird', 'rush', 'crack', brass], ['quill', 'soar', 'stars', plum]],
  hook: [['hook', 'trail', 'wings', brass, 'hawk'], ['hook', 'plant', 'chips', iron]],
  snare: [['rope', 'close', 'wrap', mint], ['rope', 'soar', 'shine', brass]],
  windcoat: [['coat', 'brace', 'plume', brass], ['coat', 'spin', 'rush', silver]],
  leap: [['boot', 'drop', 'frost', blue], ['hawk', 'soar', 'cut', brass]],
  chop: [['cleaver', 'swing', 'flame', ember, 'pepper'], ['cleaver', 'sweep', 'cut', silver]],
  simmer: [['stew', 'plant', 'shield', brass], ['stew', 'pour', 'stars', mint]],
  lid: [['lid', 'tip', 'echo', brass], ['lid', 'soar', 'sparks', ember]],
  taste: [['spoon', 'trail', 'heal', brass], ['spoon', 'spin', 'shine', silver]],

  visitor_01_1: [['glass', 'cross', 'cut', plum], ['mirror', 'spin', 'shine', silver]],
  visitor_01_2: [['mirror', 'brace', 'shield', silver], ['mirror', 'close', 'beam', plum]],
  visitor_01_3: [['mirror', 'sweep', 'wrap', plum], ['mirror', 'tip', 'beam', silver]],
  visitor_01_4: [['glass', 'drop', 'mist', plum], ['glass', 'thrust', 'chips', silver]],
  visitor_02_1: [['broom', 'swing', 'echo', brass, 'bell'], ['broom', 'sweep', 'rush', jade]],
  visitor_02_2: [['bell', 'swing', 'sparks', brass], ['bell', 'hang', 'shield', jade]],
  visitor_02_3: [['bell', 'brace', 'echo', brass], ['tile', 'spin', 'chips', iron]],
  visitor_02_4: [['leaf', 'soar', 'echo', jade, 'bell'], ['leaf', 'trail', 'flame', ember]],
  visitor_03_1: [['lamp', 'thrust', 'pulse', red], ['lamp', 'tip', 'flame', ember]],
  visitor_03_2: [['ticket', 'trail', 'cut', brass], ['ticket', 'spin', 'heal', mint]],
  visitor_03_3: [['lamp', 'soar', 'beam', red], ['lamp', 'split', 'shield', brass]],
  visitor_03_4: [['whistle', 'swing', 'plume', mint], ['whistle', 'sweep', 'mist', silver]],
  visitor_04_1: [['gun', 'tip', 'plume', ember, 'ball'], ['ball', 'rush', 'sparks', iron]],
  visitor_04_2: [['spear', 'thrust', 'crack', blue], ['link', 'spin', 'wrap', silver]],
  visitor_04_3: [['sail', 'brace', 'rush', blue], ['sail', 'rush', 'wake', silver]],
  visitor_04_4: [['ball', 'drop', 'pulse', iron, 'gun'], ['gun', 'sweep', 'flame', ember]],
  visitor_05_1: [['spade', 'drop', 'wake', blue], ['spade', 'swing', 'chips', brass]],
  visitor_05_2: [['bucket', 'pour', 'drops', mint, 'well'], ['well', 'plant', 'chips', brass]],
  visitor_05_3: [['well', 'brace', 'drops', blue], ['well', 'split', 'shield', iron]],
  visitor_05_4: [['well', 'spin', 'wake', blue], ['bucket', 'sweep', 'drops', mint]],
  visitor_06_1: [['claw', 'thrust', 'cut', mint], ['scale', 'split', 'mist', blue]],
  visitor_06_2: [['icicle', 'soar', 'stars', mint], ['scale', 'spin', 'plume', silver]],
  visitor_06_3: [['wing', 'hang', 'heal', mint], ['wing', 'brace', 'wings', blue]],
  visitor_06_4: [['ribbon', 'spin', 'shield', mint], ['ribbon', 'split', 'shine', silver]],
};
const other: Record<string, Pair> = {
  visitor_06_1: [['claw', 'cross', 'lash', silver], ['claw', 'plant', 'frost', blue]],
  visitor_06_2: [['icicle', 'drop', 'frost', blue], ['icicle', 'sweep', 'crack', mint]],
  visitor_06_3: [['wing', 'close', 'wings', blue], ['wing', 'swing', 'lash', silver]],
  visitor_06_4: [['ribbon', 'sweep', 'mist', blue], ['ribbon', 'cross', 'lash', mint]],
};
export const hasTool = (id: string) => Object.hasOwn(moves, id);

type Opt = Partial<Omit<Spark, 'art' | 'hot' | 'cool'>>;
type Point = { x: number; y: number };
type Stage = () => Point & { z: number };

export function toolLooks(k: Brush, stage: Stage, hues: Hue[]) {
  const { put, flare, wave, arc, spray, fire, smoke, beam, boom } = k;
  /** 물건 하나가 주인공이다. 같은 자리에 거듭 맞는 타격은 흔적만 이어 그린다. */
  function show([what, path, , hue, next]: Stroke, x: number, y: number, z: number) {
    const w = Math.min(218, z * 0.65);
    const d = w * k.slim() * k.lens();
    // 이 두 물건은 본디 장면도 두 조각이다. 큰 강화는 빛을 더 붙이지 않고 궤적을 바꾼다.
    const bend = current?.fine && (what === 'spear' || what === 'link');
    const paint = (o: Opt, tool = what) => put('tools', hue, {
      n: pieces.indexOf(tool), x, y, w, ms: 510, cover: 1, fade: [0.06, 0.32], dry: 0.15, ...o,
    });
    switch (path) {
      case 'swing': paint({ x: x - d * 0.3, y: y - d * 0.25, turn: -65, spin: 270, vx: w, vy: w, drag: 2 }); break;
      case 'thrust': paint({ x: x - d * 0.6, y: y + d * 0.28, to: [x, y], bow: bend ? -d * 0.32 : 0, turn: what === 'spear' ? -20 : 60, grow: [0.55, 1.1] }); break;
      case 'brace': paint({ y: y + d * 0.4, to: [x, y], grow: [0.55, 1.16], ms: 470 }); break;
      case 'pour': paint({ x: x - d * 0.22, y: y - d * 0.19, turn: 5, spin: 148, vy: -w * 0.25 }); break;
      case 'cross':
        for (const i of [-1, 1]) paint({ x: x + i * d * 0.55, y: y - d * 0.45, to: [x - i * d * 0.14, y], flip: i < 0, turn: -i * 32, w: w * 0.76, wait: i > 0 ? 60 : 0 });
        break;
      case 'tip': paint({ turn: -27, spin: 110, vy: -w * 0.46, grow: [0.75, 1.05] }); break;
      case 'spin': paint({ x: x - d * 0.36, to: [x + d * 0.16, y], bow: bend ? d * 0.22 : -d * 0.32, turn: -90, spin: bend ? -450 : 330 }); break;
      case 'hang': paint({ y: y - d * 0.42, to: [x, y], turn: -12, spin: 48, ms: 590 }); break;
      case 'close':
        for (const i of [-1, 1]) paint({ x: x + i * d * 0.68, to: [x + i * d * 0.16, y], turn: -i * 18, flip: i < 0, w: w * 0.77 });
        break;
      case 'drop': paint({ y: y - d * 0.8, to: [x, y + d * 0.09], turn: -18, spin: 62, grow: [0.7, 1.16] }); break;
      case 'plant': paint({ y: y - d * 0.32, to: [x, y + d * 0.11], grow: [1.25, 0.96], ms: 510 }); break;
      case 'rush': paint({ x: x - d * 0.85, y: y + d * 0.2, to: [x + d * 0.15, y], turn: 22, grow: [0.56, 1.17] }); break;
      case 'soar': paint({ x: x - d * 0.5, y: y + d * 0.16, to: [x + d * 0.4, y - d * 0.48], bow: -d * 0.3, turn: -20, spin: 60, ms: 560 }); break;
      case 'trail': paint({ x: x - d * 0.8, to: [x + d * 0.21, y], bow: -d * 0.52, turn: -28, spin: 126 }); break;
      case 'split':
        for (const i of [-1, 1]) paint({ to: [x + i * d * 0.4, y - d * 0.2], spin: i * 95, flip: i < 0, w: w * 0.72, grow: [0.6, 1.18] });
        break;
      case 'sweep': paint({ x: x - d * 0.65, to: [x + d * 0.42, y], bow: d * 0.29, turn: -48, spin: 195 }); break;
    }
    if (next) paint({ x: x + d * 0.3, y: y - d * 0.3, wait: 95, w: w * 0.66, turn: 12, vy: w * 0.32, ms: 400 }, next);
  }

  function trace([tool, , effect, hue]: Stroke, b: Point, w: number, fine: boolean) {
    const { x, y } = b;
    const d = w * k.slim() * k.lens();
    const bits = (n: number | number[], dir = -90, g = 580) =>
      spray(fine ? 5 : 4, n, hue, x, y, { dir, wide: 114, fast: [w * 0.68, w * 1.65], big: [w * 0.08, w * 0.18], g, ms: [250, 370], wait: 42 });
    switch (effect) {
      case 'cut': arc(0, hue, x, y, w * 1.28, -38, { bare: true, ms: 310 }); bits(2, 25); break;
      case 'crack':
        put('crack', hue, { x, y, w, ms: 420, grow: [0.4, 1.1], dry: 0.65 });
        if (tool !== 'spear') flare(hue, x, y, w * 0.66);
        break;
      case 'sparks': boom(hue, x, y, w); bits([2, 3, 21]); break;
      case 'shield': put('shield', hue, { x, y, w: w * 0.95, ms: 440, grow: [0.4, 1.06], fade: [0.13, 0.55] }); bits(0, -90, 0); break;
      case 'wings':
        for (const i of [-1, 1]) arc(1, hue, x + i * d * 0.27, y, w * 0.82, i * 38, { bare: true, flip: i < 0 });
        bits(17); break;
      case 'plume': smoke(hue, x, y, w * 0.74, { vy: -w * 0.85, ms: 520, a: 0.72 }); bits(13, -90, -140); break;
      case 'flame': fire(hue, x, y + d * 0.27, w * 0.9, w * 1.25, { ms: 510 }); bits(3, -90, -110); break;
      case 'mist':
        for (const i of [-1, 1]) smoke(hue, x, y, w * 0.87, { ms: 460, vx: i * w, vy: -w * 0.24, a: 0.64 });
        bits(16, 70); break;
      case 'frost': put('ice', hue, { x, y: y + d * 0.23, foot: 0.94, w, ms: 520, grow: [0.35, 1], dry: 0.5 }); bits([6, 7]); break;
      case 'drops': put('splash', hue, { x, y: y + d * 0.19, w, ms: 470 }); bits(10); break;
      case 'rush': put('gust', hue, { x, y, w: w * 1.45, h: w * 0.64, ms: 410, wipe: 0.52, turn: -18 }); bits(2, -25, 0); break;
      case 'beam': beam(0, hue, x, y, w * 0.55, { ms: 380, a: 0.72 }); flare(hue, x, y, w * 0.85); break;
      case 'crescent': arc(2, hue, x, y, w * 1.18, -65, { bare: true }); bits(0, -135, -90); break;
      case 'stars':
        if (tool === 'sextant') {
          dipper.forEach(([dx, dy], i) => put('bits', hue, { n: 1, x: x + dx * d, y: y + dy * d, w: w * 0.27, wait: 30 * i, ms: 370, spin: 105 }));
        } else {
          for (let i = 0; i < 5; i++) put('bits', hue, { n: 1, x: x + (i - 2) * d * 0.22, y: y + Math.sin(i * 1.7) * d * 0.16, w: w * (i === 2 ? 0.5 : 0.3), wait: 46 * i, ms: 350, spin: 112, vy: -w * 0.6 });
        }
        break;
      case 'shine': flare(hue, x, y, w, { spin: 120 }); bits(0, -55, -50); break;
      case 'heal': put('halo', hue, { x, y, w, ms: 560, grow: [0.38, 1.13], a: 0.65 }); bits(23, -90, -60); break;
      case 'pulse': wave(hue, x, y, w, { ms: 310 }); wave(hue, x, y, w * 1.24, { wait: 130, ms: 370 }); break;
      case 'wrap': put('coil', hue, { x, y, w, h: w, ms: 540, turn: -16, wipe: 0.67, grow: [1.35, 0.85] }); break;
      case 'chips': boom(hue, x, y, w * 0.7); bits([4, 5, 7]); break;
      case 'echo':
        for (let i = 0; i < 3; i++) put('ring', hue, { n: 0, x, y: y + d * i * 0.12, w: w * (0.7 + i * 0.21), h: w * 0.23, wait: i * 65, ms: 390, grow: [0.32, 1.1] });
        break;
      case 'wake': put('spray', hue, { x, y, w: w * 1.24, h: w * 0.56, ms: 460, turn: -22, wipe: 0.65 }); bits(10, -36); break;
      case 'lash':
        for (const i of [-1, 0, 1]) arc(0, hue, x + i * d * 0.12, y, w, 46, { bare: true, wait: (i + 1) * 35, tall: 0.45 });
        break;
    }
    // 본디 두 조각으로 끝나는 장면은 큰 강화에서도 물건과 자국만 남긴다.
    if (fine && tool !== 'spear' && tool !== 'link') put('bits', silver, { n: 0, x: x + d * 0.2, y: y - d * 0.15, w: w * 0.43, ms: 240, wait: 105, spin: 160 });
  }

  /** 한 번 쓸 때만 고른다. 같은 타격의 여러 조각이 같은 물건과 방향을 쓴다. */
  let current: ForkOf | undefined;
  let active: Stroke;
  const look: Look = {
    own: 'both',
    cast(c, t, ms) {
      const { x, y, z } = stage();
      if (!t.length) {
        const here = { x: c.x, y: c.y - c.h * 0.68 };
        show(active, here.x, here.y, Math.min(z, 250));
        if (active[0] === 'mirror') {
          // 물건을 세우는 자리에는 본디 수정 세 조각과 빛 하나만큼만 쓴다.
          if (active[1] === 'brace') put('shield', silver, { ...here, w: 144, ms: 390, grow: [0.6, 1.1] });
          else put('lance', plum, { ...here, w: 172, h: 38, turn: -72, ms: 360, wipe: 0.52 });
          if (current?.fine) put('bits', silver, { ...here, n: 0, w: 76, wait: 130, ms: 260, spin: 90 });
        } else trace(active, here, 140, !!current?.fine);
        return;
      }
      const aim = t[0];
      const friend = aim.y > y + z * 0.36;
      const end = friend ? { x, y } : aim;
      put('bits', active[3], { n: 2, x: c.x, y: c.y - c.h * 0.3, to: [end.x, end.y], w: 96, h: 32, ms, along: true, bow: -36, fade: [0.08, 0.13] });
    },
    hit(b, n) {
      const z = Math.min(k.size(b), k.view().W * 0.63, 340);
      if (!n) {
        // 피해 숫자가 덮는 가운데를 비우고 물건이 화면 안쪽에서 들어온다.
        const side = b.x > k.view().W / 2 ? -1 : 1;
        show(active, b.x + side * z * k.lens() * 0.32, b.y - z * 0.22, z);
      }
      trace(active, b, z * (n ? 0.64 : 0.84), !!current?.fine);
    },
    help(t: Box[]) {
      const { x, y, z } = stage();
      const at = { x: t.length === 1 ? x * 0.67 + t[0].x * 0.33 : x, y };
      show(active, at.x, at.y, z);
      trace(active, at, z * 0.8, !!current?.fine);
      for (const b of t) {
        put('bits', active[3], { n: active[2] === 'heal' ? 23 : 0, ...at, w: 64, wait: 72, ms: 380, to: [b.x, b.y - b.h * 0.22], bow: (b.x - at.x) * 0.14, spin: 80 });
      }
    },
  };
  const shades = new Map<string, Look>();
  return (f: ForkOf): Look | undefined => {
    if (current === f) return look;
    const skill = f.id.slice(0, -2);
    const palette = DYES7[skill.slice(0, -2)];
    if (palette) {
      let shade = shades.get(f.id);
      if (!shade) {
        const tint = forkTints[f.sign] ?? palette[1];
        shade = { dye: new Map([...hues, ...palette].map(h => [h, h === palette[1] ? palette[0] : tint])) };
        shades.set(f.id, shade);
      }
      return shade;
    }
    const pair = (f.other && other[skill]) || moves[skill];
    if (!pair) return;
    current = f;
    active = pair[f.id.endsWith('_b') ? 1 : 0];
    return look;
  };
}
