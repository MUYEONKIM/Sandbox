import type { Brush, Hue } from './forkScenes';
import type { GuestCast, GuestHost, PropStep } from './guestScenes';

export const CAST7: Record<string, number> = {
  g7_scoop: 190, g7_sack: 260, g7_mill: 200, g7_axle: 230, g7_hill: 720,
  g7_pod: 180, g7_seed: 240, g7_leaf: 220, g7_jar: 260, g7_spring: 620,
  g7_gull: 210, g7_reef: 260, g7_beacon: 700, g7_thread: 180, g7_star: 300,
  g7_ring: 260, g7_galaxy: 760, g7_key: 190, g7_cups: 280, g7_tray: 160,
  g7_chair: 240, g7_organ: 680, g7_staff: 200, g7_grab: 280, g7_rib: 180,
  g7_print: 220, g7_giant: 780, g7_push: 170, g7_hold: 260, g7_arrow: 210,
  g7_mitten: 240, g7_roof: 300, g7_moonbow: 740,
};
export const GAP7: Record<string, number> = {
  g7_mill: 140, g7_key: 55, g7_print: 90, g7_hold: 180, g7_hill: 75,
  g7_galaxy: 90, g7_roof: 80, g7_moonbow: 60,
};
export const VOICE7: Record<string, string> = {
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
const ratios: Record<string, number> = { hill: 720/505, spring: 1.5, beacon: 810/543, galaxy: 510/840, organ: 900/634, giant: 900/652, moonbow: 900/676 };
const bits = [11, 18, 10, 1, 0, 4, 16];

export function scenes7(k: Brush, host: GuestHost, current: () => GuestCast) {
  const casts: Brush['casts'] = {}, hits: Brush['hits'] = {}, helps: Brush['helps'] = {};
  for (const id of Object.keys(CAST7)) {
    const name = id.slice(3);
    const n = Number(owners[id].slice(-2)) - 7;
    const [main, side] = DYES7[owners[id]];
    casts[id] = (c, targets, ms) => {
      const us = current(), slot = Number(us.skill?.split('_').at(-1));
      const tint = ink((us.fork && forkTints[us.fork] || main)[0]);
      const { W, H, floor } = k.view();
      const friends = name === 'spring' || name === 'organ' || name === 'jar';
      const list = friends ? us.all : targets.length ? targets : [c];
      const middle = list.reduce((x, b) => x + b.x, 0) / list.length;
      if (ratios[name]) {
        const ratio = ratios[name];
        const w = Math.min(W * .42, H * .5 * ratio, floor * (friends ? .4 : .68) * ratio, 600) * k.lens();
        const h = w / ratio, x = Math.max(w / 2, Math.min(W - w / 2, middle));
        const y = friends ? c.y - h * .5 : Math.min(floor - h * .5, Math.max(h * .5, list[0].y));
        const turn = name === 'hill' || name === 'galaxy' ? -180 : 0;
        const flight = name === 'beacon', fall = name === 'giant';
        const up = fall ? -h * .6 : h * .26;
        const duration = ms + 370, at = ms / duration;
        host.pic(id, { x, y, w, back: true }, duration, [
          [0, flight ? -w * .65 : 0, up, .56, turn, 0, friends ? .25 : 1],
          [.22, flight ? -w * .35 : 0, up * .68, .88, turn * .87, 1, friends ? .6 : 1],
          [at, 0, 0, 1, 0, 1], [at + .07, 0, 0, .98, 0, 1, name === 'moonbow' ? .86 : 1],
          [1, flight ? w * .55 : 0, flight || fall ? -h * .5 : -h * .1, .84, fall ? 30 : 0, 0],
        ]);
        if (name === 'organ') for (const sign of [-1, 1]) host.prop('goblet', tint, { x: x + sign * w * .46, y: c.y, w: c.h * .55 }, ms + 180,
          [[0, 0, 0, .2, 0, 0], [.6, 0, 0, 1, 0, 1], [1, 0, 0, 1, 0, 0]]);
      }
      for (const [i, b] of list.entries()) {
        const friend = friends || Math.abs(b.y - c.y) < c.h * .5;
        const w = friend ? Math.min(b.h * .81, b.w, 86) : Math.min(b.w * .62, b.h * .62, 220) * k.lens();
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
          case 'seed': stroke(dx, 0, -320, w * .35, 0, 0, 'pod', .52, i * 80); break;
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
            k.line(side, x - w * .48, y + foot, x + w * .48, y - foot, 6, { ms });
            for (const d of [-1, 1]) k.flare(side, x + w * .48 * d, y - foot * d, w * .26, { ms });
            break;
          case 'star': {
            const a = slot === 6 ? x : c.x, z = slot === 6 ? y - b.h * .45 : c.y;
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
          case 'tray': stroke(0, w * .32, 65, 0, 0, 16); break;
          case 'chair': stroke(w * 1.3, 0, -12); break;
          case 'staff': stroke(-w * .44, -w * .58, -55, 0, foot, 10); break;
          case 'grab': paint([[0, dx, dy, .32, -35, 0], [.46, 0, 0, 1, 10, 1], [.63, 0, 0, .86, 0, 1, .66], [1, dx, dy, .33, -12, 0]], 'claws', slot === 6 ? 1 : .8, wait, ms + 220); break;
          case 'print':
            for (const f of slot === 8 ? [.75, .5, .25, 0] : [1, 0]) stroke(dx * f, dy * f, 12, dx * f, dy * f, 0, 'print', .77 - f * .5, (1 - f) * ms);
            break;
          case 'push': stroke(-w * .5, 0, -10, w * .12); break;
          case 'moonbow':
          case 'hold':
          case 'arrow': {
            const pin = name !== 'arrow', angle = Math.atan2(-dy, -dx) * 180 / Math.PI + 45;
            const fly = pin ? 260 : ms;
            const late = wait + (name === 'moonbow' ? ms - fly : slot === 6 ? 170 : 0);
            if (slot === 6) stroke(dx, dy, angle, 0, 0, angle, 'arrow', .75);
            const end = pin ? -w * .45 : 0, down = slot === 5 ? foot : 0;
            if (!pin) k.line(side, c.x, c.y, x, y + down, 5, { ms });
            paint([[0, dx, dy, .65, angle, 1], [.74, end, down, 1, pin ? 45 : angle, 1], [1, end, down, 1, pin ? 45 : angle, pin ? 1 : 0]], 'arrow', .76, late, fly + (pin ? 240 : 70));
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
  return { casts, hits, helps };
}
