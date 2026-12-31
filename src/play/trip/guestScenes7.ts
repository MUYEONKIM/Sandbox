import { TRIP_ART } from './art';
import type { Brush, Hue } from './forkScenes';
import type { GuestCast, GuestHost, PropStep } from './guestScenes';

export const CAST7: Record<string, number> = {
  g7_stand: 120, g7_aid: 220, g7_gale: 330, g7_ray: 170, g7_pour: 170, g7_rope: 300, g7_point: 170, g7_gs_geyser: 250,
  g7_scoop: 190, g7_sack: 260, g7_mill: 200, g7_axle: 230, g7_hill: 720,
  g7_pod: 180, g7_seed: 240, g7_leaf: 220, g7_jar: 260, g7_spring: 620,
  g7_gull: 210, g7_reef: 260, g7_beacon: 700, g7_thread: 180, g7_star: 300,
  g7_ring: 260, g7_galaxy: 760, g7_key: 190, g7_cups: 280, g7_tray: 160,
  g7_chair: 240, g7_organ: 680, g7_staff: 200, g7_grab: 280, g7_rib: 180,
  g7_print: 220, g7_giant: 780, g7_push: 170, g7_hold: 260, g7_arrow: 210,
  g7_mitten: 240, g7_roof: 300, g7_moonbow: 740,
};
export const GAP7: Record<string, number> = {
  g7_point: 130, g7_ray: 140, g7_mill: 140, g7_key: 55, g7_print: 90, g7_hold: 180, g7_hill: 75,
  g7_galaxy: 90, g7_roof: 80, g7_moonbow: 60,
};
export const VOICE7: Record<string, string> = {
  g7_stand: 'stand', g7_aid: 'aid', g7_gale: 'gale', g7_ray: 'ray', g7_pour: 'pour', g7_rope: 'rope', g7_point: 'point', g7_gs_geyser: 'pour',
  g7_scoop: 'hammer', g7_sack: 'pour', g7_mill: 'anvil', g7_axle: 'forge', g7_hill: 'gale',
  g7_pod: 'point', g7_seed: 'dose', g7_leaf: 'aid', g7_jar: 'meal', g7_spring: 'aid',
  g7_gull: 'cut', g7_reef: 'hammer', g7_beacon: 'ray', g7_thread: 'cut', g7_star: 'chart',
  g7_ring: 'rope', g7_galaxy: 'chart', g7_key: 'anvil', g7_cups: 'cup', g7_tray: 'stand',
  g7_chair: 'aid', g7_organ: 'anvil', g7_staff: 'hammer', g7_grab: 'rope', g7_rib: 'stand',
  g7_print: 'hammer', g7_giant: 'dose', g7_push: 'hammer', g7_hold: 'rope', g7_arrow: 'shot',
  g7_mitten: 'aid', g7_roof: 'shot', g7_moonbow: 'rope',
};
export const SLIM7: Record<string, number> = {
  g7_hill: .72, g7_spring: .72, g7_beacon: .72, g7_galaxy: .72, g7_organ: .72,
  g7_giant: .72, g7_moonbow: .72,
};
export const DYES7: Record<string, readonly [Hue, Hue]> = {
  visitor_07: [[0xfff2c4, 0xe0a83c], [0xfffaf0, 0xc8a878]], visitor_08: [[0xffe4ee, 0xe86a9c], [0xecffd0, 0x62b048]], visitor_09: [[0xffe0c8, 0xe8582c], [0xffffff, 0x7c9cc8]], visitor_10: [[0xdce8ff, 0x3c64d8], [0xfff2b8, 0xdca034]], visitor_11: [[0xffd8dc, 0xb0283c], [0xf6f8ff, 0x8c94b0]],
  visitor_12: [[0xfff6dc, 0xa88c5c], [0xf0ffb8, 0x94c81c]], visitor_13: [[0xffffff, 0xb8a8d0], [0xffe0dc, 0xe85c5c]],
};

const ink = (h: number) => '#' + h.toString(16).padStart(6, '0');
const tools: Record<string, string> = {
  scoop: 'scoop', sack: 'sack', mill: 'millstone', axle: 'axle', pod: 'pod', seed: 'pod',
  leaf: 'leaf', jar: 'jar', gull: 'gull', reef: 'gull', ring: 'cuff', key: 'key',
  cups: 'goblet', tray: 'tray', chair: 'chair', staff: 'staff', grab: 'claws', rib: 'rib',
  print: 'print', push: 'bow', hold: 'arrow', arrow: 'arrow', mitten: 'mitten', roof: 'arrow',
};
const owners: Record<string, string> = {
  g7_scoop: 'visitor_07', g7_sack: 'visitor_07', g7_mill: 'visitor_07', g7_axle: 'visitor_07', g7_hill: 'visitor_07',
  g7_pod: 'visitor_08', g7_seed: 'visitor_08', g7_leaf: 'visitor_08', g7_jar: 'visitor_08', g7_spring: 'visitor_08',
  g7_gull: 'visitor_09', g7_reef: 'visitor_09', g7_beacon: 'visitor_09',
  g7_thread: 'visitor_10', g7_star: 'visitor_10', g7_ring: 'visitor_10', g7_galaxy: 'visitor_10',
  g7_key: 'visitor_11', g7_cups: 'visitor_11', g7_tray: 'visitor_11', g7_chair: 'visitor_11', g7_organ: 'visitor_11',
  g7_staff: 'visitor_12', g7_grab: 'visitor_12', g7_rib: 'visitor_12', g7_print: 'visitor_12', g7_giant: 'visitor_12',
  g7_push: 'visitor_13', g7_hold: 'visitor_13', g7_arrow: 'visitor_13', g7_mitten: 'visitor_13', g7_roof: 'visitor_13', g7_moonbow: 'visitor_13',
};
export const forkTints: Record<string, Hue> = {
  '칼': [0xffe6ce, 0xd8492a], '별': [0xfff8b4, 0xc77a16], '시계': [0xf2daff, 0x846bd8],
  '하트': [0xffdfef, 0xd1427c], '방패': [0xd9f2ff, 0x3172ae], '바람': [0xccffe7, 0x318664],
};
const bits = [11, 18, 10, 1, 0, 4, 16];

export function scenes7(k: Brush, host: GuestHost, current: () => GuestCast) {
  const casts: Brush['casts'] = {}, hits: Brush['hits'] = {}, helps: Brush['helps'] = {};
  for (const id of Object.keys(owners)) {
    const name = id.slice(3);
    const n = Number(owners[id].slice(-2)) - 7;
    const [main, side] = DYES7[owners[id]];
    casts[id] = (c, targets, ms) => {
      const us = current(), slot = Number(us.skill?.split('_').at(-1));
      const tint = ink((us.fork && forkTints[us.fork] || main)[0]);
      const { W, floor } = k.view();
      const friends = name === 'spring' || name === 'organ' || name === 'jar';
      const list = friends ? us.all : targets.length ? targets : [c];
      const middle = list.reduce((x, b) => x + b.x, 0) / list.length;
      const ratio = TRIP_ART.guestUlts[id]?.[5];
      if (ratio) {
        const w = Math.min(W * .72, floor * .76 * ratio, 570, 510 * ratio) * k.lens();
        const h = w / ratio;
        const x = name === 'moonbow' ? W * .38 : W * .5;
        const y = Math.min(floor - h * .51, Math.max(h * .52, floor * .47));
        const turn = name === 'hill' || name === 'galaxy' ? -180 : 0;
        const flight = name === 'beacon', fall = name === 'giant';
        const up = fall ? -h * .4 : h * .17;
        const duration = ms + 420, at = ms / duration;
        host.pic(id, { x, y, w, ours: true }, duration, [
          [0, flight ? -w * .65 : 0, up, .56, turn, 0, friends ? .25 : 1],
          [.22, flight ? -w * .35 : 0, up * .68, .88, turn * .87, 1, friends ? .6 : 1],
          [at - .16, 0, 0, 1, 0, 1], [at, 0, 0, 1, 0, 1],
          [at + .1, flight ? w * .27 : 0, fall ? h * .15 : -h * .06, .87, 0, .62, name === 'moonbow' ? .76 : 1],
          [1, flight ? w * .55 : 0, flight || fall ? -h * .5 : -h * .1, .84, fall ? 30 : 0, 0],
        ]);
        if (name === 'organ') for (const sign of [-1, 1]) host.prop('goblet', tint, { x: x + sign * w * .46, y: c.y, w: c.h * .55 }, ms + 180,
          [[0, 0, 0, .2, 0, 0], [.6, 0, 0, 1, 0, 1], [1, 0, 0, 1, 0, 0]]);
      }
      for (const [i, b] of list.entries()) {
        const friend = friends || Math.abs(b.y - c.y) < c.h * .5;
        const w = friend ? Math.min(b.h * .87, b.w, 112) : Math.min(b.w * .62, b.h * .62, 220) * k.lens();
        const x = b.x, y = b.y, dx = c.x - x, dy = c.y - y, foot = b.h * .32;
        const wait = i * (GAP7[id] ?? 55);
        const paint = (steps: PropStep[], tool = tools[name], scale = 1, late = wait, duration = ms + 130, color = tint) =>
          host.prop(tool, color, { x, y, w: w * scale, wait: late }, duration, steps);
        const stroke = (sx: number, sy: number, turn: number, ex = 0, ey = 0, stop = 0, tool = tools[name], scale = 1, late = wait) =>
          paint([[0, sx, sy, .58, turn, 0], [.23, sx * .88, sy * .9, .84, turn, 1],
            [.67, ex, ey, 1, stop, 1], [1, ex, ey, .9, stop, 0]], tool, scale, late);
        switch (name) {
          case 'scoop': stroke(-w * .46, w * .55, -65, w * .08, -w * .18, 22); break;
          case 'sack': {
            const end = i || slot === 6 ? b : us.energy ?? c;
            stroke(dx, dy, -26, end.x - x, end.y - y, 18, 'sack', friend ? .86 : .45);
            if (slot === 6 && us.energy) stroke(dx, dy, 12, us.energy.x - x, us.energy.y - y, -12, 'sack', .67);
            k.line(main, c.x, c.y, x, y, 9, { ms });
            break;
          }
          case 'mill':
            for (const d of [-1, 1]) stroke(w * d * .6, 0, 330 * d, -w * d * .2, 0, 0, 'millstone', .88, wait + (d + 1) * 70);
            break;
          case 'axle': paint([[0, 0, -w, .9, 0, 0], [.14, 0, -w, 1, 0, 1], [.4, 0, -w, 1, 0, 1], [.68, 0, foot, 1, 0, 1], [1, 0, foot, 1, 0, 0]]); break;
          case 'hill': k.line(main, x - w * .6, y + foot, x + w * .6, y - foot, 14, { wait: ms + wait - 150, ms: 260 }); break;
          case 'pod': paint([[0, dx, dy, .5, -720, 1], [.37, dx * .5, -w * .3, .85, -360, 1], [.68, 0, 0, 1, 0, 1], [1, 0, 0, .4, 0, 0]], 'pod', .64); break;
          case 'spring':
          case 'seed':
            stroke(dx, 0, -320, w * .24, 0, 0, 'pod', .79, i * 80);
            paint([[0, 0, 0, .12, -40, 0], [.42, 0, 0, 1, 0, 1], [1, 0, 0, .82, 12, 0]], 'leaf', .7, ms - 85, 340, ink(side[0]));
            break;
          case 'leaf':
          case 'rib':
            for (const d of [-1, 1]) paint([[0, d * w, 0, .6, 45 * d, 0, d], [.58, d * w * .22, 0, 1, 12 * d, 1, d], [1, d * w * .16, 0, 1, 0, 0, d]], tools[name], .77);
            break;
          case 'jar':
            if (i === 0) stroke(middle - x, 0, 0, middle - x, 0, 75);
            k.drift(5, 18, main, b, { wait: ms - 60, vy: [30, 66], big: [12, 22], ms: [180, 320] }); break;
          case 'gull':
            paint([[0, dx, dy, .45, -10, 0], [.24, dx * .72, dy * .72 + (slot === 1 ? w * .3 : 0), .8, -22, 1], [.65, 0, 0, 1, -10, 1], [1, w * .65, -w * .28, .83, -24, 0]], 'gull', slot === 1 ? .85 : 1); break;
          case 'reef':
            k.spray(6, [4, 5], side, x, y, { wait: 115 }); stroke(0, foot, 24, 0, -w * .32, -22); break;
          case 'thread':
            paint([[0, 0, 0, .2, -38, 0], [.32, 0, 0, 1, -38, 1], [.68, 0, 0, 1, -38, 1], [1, 0, 0, .2, -38, 0]], 'thread', 1, 0, 325, '#ffe076');
            for (const d of [-1, 1]) paint([[0, 0, 0, .3, -25, 0],
              [.34, w * .39 * d, -w * .31 * d, 1, 0, 1],
              [.73, w * .39 * d, -w * .31 * d, 1, 18, 1], [1, w * .5 * d, -w * .4 * d, .4, 40, 0]], 'send', .39, 0, 320, '#fff0ac');
            k.line(side, x - w * .48, y + foot, x + w * .48, y - foot, 6, { ms });
            for (const d of [-1, 1]) k.flare(side, x + w * .48 * d, y - foot * d, w * .26, { ms });
            break;
          case 'star': {
            const a = slot === 6 ? x : c.x, z = slot === 6 ? y - b.h * .45 : c.y;
            paint([[0, a - x, z - y, .42, -28, 1], [.42, (a - x) * .47, -w * .16, 1, 0, 1],
              [.74, 0, 0, .9, 14, 1], [1, 0, 0, .28, 20, 0]], 'send', .79, 0, ms + 110, '#ffe583');
            k.line(side, a, z, x, y, 4, { ms });
            k.put('comet', side, { x: a, y: z, to: [x, y], w: 40, h: 28, ms, along: true });
            break;
          }
          case 'ring': paint([[0, 0, -w, .6, 0, 0], [.45, 0, foot, 1, 0, 1], [.74, 0, foot, .94, 0, 1, .6], [1, 0, foot, .6, 0, 0]]); break;
          case 'galaxy': k.drift(8, 1, side, { ...b, y: y + foot, h: 18, w: w * .5 }, { wait: ms + wait - 260, vy: [-350, -240], big: [14, 32], ms: [360, 510] }); break;
          case 'key': {
            const count = slot === 4 ? 7 : 1;
            for (let j = i; j < count; j += list.length) stroke((j - 3) * w * .09, 0, 0, count === 1 ? 0 : (j - 3) * w * .09, foot, 0, 'key', count === 1 ? .92 : .35, j * 55);
            break;
          }
          case 'cups':
            if (friend) k.line(main, c.x, c.y, x, y, 5, { ms });
            for (const d of [-1, 1]) {
              const a = friend ? d < 0 ? dx : 0 : d * w * .18;
              stroke(a + d * w * .33, 0, 20 * d, a, 0, friend ? 0 : -20 * d, 'goblet', .68);
            }
            break;
          case 'tray': stroke(0, w * .32, 65, 0, 0, 16, 'tray', 1, 0);
            paint([[0, 0, 0, .4, 0, 0], [.4, 0, 0, 1, 0, 1], [1, 0, 0, .8, 0, 0]], 'goblet', .54, 30, 285, '#fff5e5'); break;
          case 'chair': stroke(w, 0, -12, 0, 0, 0, 'chair', 1, 0); break;
          case 'staff': stroke(-w * .44, -w * .58, -55, 0, foot, 10); break;
          case 'grab': paint([[0, dx, dy, .32, -35, 0], [.46, 0, 0, 1, 10, 1], [.63, 0, 0, .86, 0, 1, .66], [1, dx, dy, .33, -12, 0]], 'claws', slot === 6 ? 1 : .8, wait, ms + 220); break;
          case 'print':
            for (const f of slot === 8 ? [.75, .5, .25, 0] : [1, 0]) stroke(dx * f, dy * f, 12, dx * f, dy * f, 0, 'print', .77 - f * .5, (1 - f) * ms);
            break;
          case 'push': stroke(-w * .5, 0, -10, w * .12); break;
          case 'moonbow':
          case 'hold':
          case 'arrow': {
            const pin = name !== 'arrow', angle = Math.atan2(-dy, -dx) * 180 / Math.PI;
            const fly = pin ? slot === 6 ? 180 : 260 : ms;
            const late = wait + (name === 'moonbow' ? ms - fly : slot === 6 ? 210 : 0);
            if (slot === 6) stroke(dx, dy, angle, 0, 0, angle, 'arrow', .75);
            const end = pin ? -b.w * .35 : 0, down = pin ? -b.h * .02 : slot === 5 ? foot : 0;
            if (!pin) k.line(side, c.x, c.y, x, y + down, 5, { ms });
            const turn = pin ? 0 : angle;
            const size = pin ? Math.min(1, Math.max(52, Math.min(W * .11, 104)) / (w * .76)) : 1;
            paint([[0, dx, dy, .65, angle, 1], [fly / (fly + 70), end, down, size, turn, 1], [1, end, down, size, turn, pin ? 1 : 0]], 'arrow', .76, late, fly + 70);
            break;
          }
          case 'mitten': stroke(dx, 0, -28, 0, 0, 18); break;
          case 'roof':
            if (!i) stroke(dx, dy, -45, dx, -y, -45, 'arrow', .7);
            k.smoke(main, x, y - w, w, { wait: wait + 120, vy: 310, ms: 360 }); break;
        }
      }
    };
    hits[id] = b => {
      const w = Math.min(b.w, b.h, 220);
      k.spray(6, bits[n], side, b.x, b.y, { big: [12, 26], ms: [180, 355] });
      if (name === 'key' || name === 'mill') k.wave(main, b.x, b.y, w, { ms: 280 });
      else k.flare(main, b.x, b.y, w * .55, { ms: 195 });
    };
    helps[id] = targets => {
      if (name === 'hold') return;
      for (const b of targets) {
        k.wave(side, b.x, b.y, b.h, { ms: 290 });
        if (name === 'seed' || name === 'spring') host.prop('leaf', ink(side[0]), { x: b.x, y: b.y, w: b.h * .45 }, 325,
          [[0, 0, 0, .2, 0, 0], [.44, 0, 0, 1, 0, 1], [1, 0, 0, 1, 0, 0]]);
      }
    };
  }
  // 빌려 쓰는 기술도 한 칸씩 그린다.
  const borrowed = ['stand', 'aid', 'gale', 'ray', 'pour', 'rope', 'point', 'gs_geyser'];
  for (const base of borrowed) {
    const id = 'g7_' + base;
    const palette = () => DYES7[current().who] ?? DYES7.visitor_07;
    casts[id] = (c, targets, ms) => {
      const [main, side] = palette();
      const list = targets.length ? targets : [c];
      list.forEach((b, i) => {
        const { x, y } = b, wait = i * 45;
        const w = Math.min(b.w * .62, b.h * .62, 220);
        switch (base) {
          case 'stand':
            k.put('shield', main, { x, y, w: b.h, ms: 340, wait, grow: [.48, 1] });
            k.wave(side, x, y, b.h, { wait, ms: 320 }); break;
          case 'aid':
            k.drift(5, 18, side, { ...b, h: b.h * .46 }, { wait, vy: [25, 55], ms: [240, 310], big: [16, 26] });
            k.flare(main, x, y, b.h * .75, { wait, ms }); break;
          case 'gale':
            for (const d of [-1, 1]) k.arc(0, main, x, y, w * 1.25, d * 25, { wait, flip: d < 0, ms });
            k.smoke(side, x, y, w, { wait, ms }); break;
          case 'ray':
            k.line(main, x - w * .4, y + w * .5, x + w * .4, y - w * .5, 18, { wait, ms: ms + 90 }); break;
          case 'pour':
            k.drift(12, 11, main, { ...b, y: y - w * .4, w: w * .42, h: 10 }, { wait, vy: [140, 295], g: 750, ms: [250, 400], big: [9, 24] }); break;
          case 'rope':
            for (const d of [-1, 1]) k.arc(0, side, x, y, w, d * 15, { wait, flip: d < 0, ms }); break;
          case 'point': k.flare(side, x, y, w, { wait, ms: ms + 60 }); break;
          case 'gs_geyser':
            k.drift(10, [4, 5], side, { x, y: y + w * .4, w: w * .72, h: 10 }, { wait, vy: [-420, -210], g: 620, ms: [290, 430], big: [25, 48] }); break;
        }
      });
    };
    hits[id] = b => k.spray(6, 0, palette()[1], b.x, b.y, { ms: [190, 310], big: [16, 28] });
    helps[id] = targets => targets.forEach(b => k.wave(palette()[0], b.x, b.y, b.h * .86, { ms: 220 }));
  }
  return { casts, hits, helps };
}
