import type Phaser from 'phaser';
import { assetUrl } from '../../assetUrl';
import { ferryMist, waterLight } from '../../art/ferryMist';
import { ensureSprites, sprite, type SpriteName } from '../../art/sprites';
import { depthOf, gridToWorld, viewTurn } from '../../iso';
import { supabase } from '../../net/supabase';
import type { RunHost } from '../runTrip';
import type { BetweenMap } from './betweenMaps';

type Picture = Phaser.GameObjects.Image;
type Memory = Record<string, string>;
export interface BetweenVisit {
  center(): void;
  destroy(): void;
}


const stops = {
  marshrun_fog: { choice: '나루', person: 'npc/boatclerk', art: ['skiff', 'lamp', 'waiting', 'reed', 'posts', 'roots', 'sign', 'lantern'], build: landing },
  starrun_starfall: { choice: '별', person: 'npc/excavator', art: ['crater', 'blanket', 'roof', 'rock', 'star'], build: starfall },
  abyssrun_harbor: { choice: '답장', person: 'npc/postman', art: ['ship', 'warehouse', 'door', 'mail', 'posts'], build: harbor },
  hellrun_darktown: { choice: '부름', person: 'npc/librarian', art: ['table', 'anvil', 'pot', 'streetlamp', 'star', 'cafe', 'forge', 'farm', 'wall'], build: darktown },
} as const;

interface Stage {
  host: RunHost;
  memory: Memory;
  guest: Picture;
  put(art: string, x: number, y: number, anchor?: number, mirror?: boolean): Picture;
  layouts: (() => void)[];
  block(x: number, y: number, w?: number, h?: number): void;
}
interface SetPiece {
  center(): void;
  saved(): void;
  destroy(): void;
}
async function prepare(host: RunHost, map: BetweenMap) {
  const { textures } = host.scene;
  await Promise.all(stops[map].art.map(async (name) => {
    const key = 'between/' + name;
    if (textures.exists(key)) return;
    const image = new Image();
    image.src = assetUrl('sprites/' + key + '.png');
    await image.decode();
    if (!textures.exists(key)) textures.addImage(key, image);
  }));
}

/** 원정과 같은 땅과 걷기를 쓴다. 그림의 자리는 처음 들어올 때와 화면을 돌린 뒤에만 다시 잰다. */
export async function openVisit(host: RunHost, map: BetweenMap, here: () => boolean): Promise<BetweenVisit | null> {
  const { choice, person, build } = stops[map];
  const sprites: SpriteName[] = [person];
  if (map === 'hellrun_darktown') sprites.push('ruin/pl-dead-a', 'ruin/k-pine');
  if (map === 'abyssrun_harbor') sprites.push('ruin/i-spike');
  const [state] = await Promise.all([
    supabase.rpc('between_view', { spot: map }), prepare(host, map), ensureSprites(sprites),
  ]);
  if (!here() || state.error || !state.data) return null;
  const memory: Memory = state.data.memory ?? {};
  const { scene } = host;
  const objects: Picture[] = [];
  const layouts: (() => void)[] = [];
  function put(art: string, x: number, y: number, anchor = 1, mirror = false) {
    const pic = scene.add.image(0, 0, art).setOrigin(0.5, anchor);
    objects.push(pic);
    const place = () => {
      const p = gridToWorld(x + 0.5, y + 0.5);
      pic.setPosition(Math.round(p.x), Math.round(p.y)).setDepth(depthOf(x, y) + 0.5);
      if (mirror) pic.setFlipX(viewTurn() % 2 === 1);
    };
    layouts.push(place);
    place();
    return pic;
  }


  // 전용 도트가 확정되기 전에는 기존 인물로 자리를 잡는다.
  if (!scene.textures.exists(person)) scene.textures.addSpriteSheet(person, sprite(person), { frameWidth: 22, frameHeight: 40 });
  const guest = put(person, 12, 11, 39 / 40, true).setFrame(0);
  const blocked: { x: number; y: number }[] = [];
  const block = (x: number, y: number, w = 1, h = 1) => {
    for (let i = x; i < x + w; i++) for (let j = y; j < y + h; j++) blocked.push({ x: i, y: j });
  };
  const set = build({ host, memory, guest, put, layouts, block });
  if (map !== 'marshrun_fog') {
    const key = '__distant-' + map;
    if (!scene.textures.exists(key)) {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 192;
      const ctx = canvas.getContext('2d')!;
      const c = map === 'starrun_starfall' ? '#151941' : map === 'abyssrun_harbor' ? '#101f38' : '#0a0a1a';
      const night = ctx.createRadialGradient(96, 96, 12, 96, 96, 55);
      night.addColorStop(0, c + '00');
      night.addColorStop(0.37, c + '4a');
      night.addColorStop(0.66, c + 'd4');
      night.addColorStop(1, c + 'f6');
      ctx.fillStyle = night;
      ctx.fillRect(0, 0, 192, 192);
      scene.textures.addCanvas(key, canvas);
    }
    const p = gridToWorld(12, 12);
    objects.push(scene.add.image(p.x, p.y, key).setDepth(50000.01).setScale(8, 4));
  }
  const obstacles = () => host.world().setMonsterTiles(guest.visible ? [...blocked, { x: 12, y: 11 }] : blocked);
  obstacles();
  const { center } = set;
  center();
  scene.scale.on('resize', center);
  host.onTurn(() => {
    if (!here()) return;
    layouts.forEach((place) => place());
    center();
  });

  let talking = false;
  const talk = async () => {
    if (talking || !here() || memory[choice]) return;
    talking = true;
    host.halt();
    host.face(0, -1);
    try {
      await host.story('between', null, (saved) => {
        if (!here() || !saved[choice]) return;
        Object.assign(memory, saved);
        set.saved();
        obstacles();
      });
    } finally {
      talking = false;
    }
  };
  host.addUse({ id: 'between-talk', kind: 'camp', name: '', hint: state.data.name, cells: [[12, 11]], stand: [12, 12],
    live: () => here() && !talking && !memory[choice], run: () => void talk() });
  return {
    center,
    destroy() {
      scene.scale.off('resize', center);
      set.destroy();
      objects.forEach((pic) => pic.destroy());
      host.look(0, 0);
    },
  };
}

function landing({ host, memory, put, layouts }: Stage): SetPiece {
  const { scene } = host;
  const stopFog = ferryMist(scene);
  for (const [x, y, scale, side] of [
    [5.6, 11, 1.22, 0], [8.3, 12.4, 1, 1], [9, 14.7, 1, 1], [4.3, 11.5, 0.74, 1],
    [2, 14.7, 1.08, 1], [3.3, 17.7, 1, 0], [6.6, 21, 0.83, 0], [13.6, 22.8, 1.2, 1], [12, 23.5, 0.95, 0], [9.7, 23.2, 1, 1], [15, 15.9, 1, 0],
    [16.8, 15.6, 1, 1], [19.2, 15.7, 1.2, 0], [21, 17, 0.86, 0], [19.4, 19.8, 1, 1],
  ]) {
    const root = put('between/roots', x, y, 0.67).setTint(0x80999d).setScale(scale);
    const turn = () => root.setFlipX((viewTurn() + side) % 2 === 1);
    layouts.push(turn);
    turn();
  }
  for (const [x, y, scale] of [[5, 11, 1.25], [6.2, 10.8, 0.8], [8.5, 13.1, 1.15], [2.6, 13, 0.9],
    [16, 15.9, 1.2], [19.3, 15.7, 0.7], [20.1, 15.8, 1.1], [4.3, 18, 1.2], [6.4, 20.4, 1], [10.4, 23.3, 1.2], [13.2, 23.35, 1.4], [14, 22.5, 0.8]]) {
    put('between/reed', x, y, 0.85, true).setScale(scale);
  }
  put('between/reed', 9.5, 15.4);
  put('between/reed', 16.2, 15.4).setFlipX(true);
  put('between/posts', 10.85, 14.2, 0.86, true);
  put('between/posts', 13.3, 13.7, 0.86, true).setScale(0.75);
  const lamp = put('between/lamp', 14.95, 12, 0.92, true);
  const wick = () => ({ x: lamp.x + (lamp.flipX ? -8 : 8), y: lamp.y });
  const light = host.lamp(wick());
  const sign = put('between/sign', 14, 12.6, 0.93).setScale(0.73).setCrop(0, 0, 65, 37);
  const lettering = scene.add.text(0, 0, '이름을 대고\n타시오.', { fontFamily: 'Malgun Gothic, sans-serif',
    fontSize: '8px', fontStyle: 'bold', color: '#ffdd94', align: 'center', stroke: '#422216', strokeThickness: 1 })
    .setOrigin(0.5).setResolution(2);
  for (const wake of [false, true]) {
    const key = wake ? '__wake' : '__gleam';
    if (!scene.textures.exists(key)) scene.textures.addCanvas(key, waterLight(wake));
  }
  const path = put('__gleam', 14, 12, 0).setBlendMode('ADD');
  const pier = () => {
    light.moveTo(wick());
    path.setPosition(wick().x, lamp.y + 3).setDepth(90);
    const offset = [9, 7, -9, -7][viewTurn()];
    // 등 너머에 사람이 서는 방향에서는 기둥 위에 걸어 이름표를 비킨다.
    const above = viewTurn() === 3;
    sign.setPosition(lamp.x + offset, lamp.y + (above ? -42 : 10)).setDepth(above ? 50000.04 : lamp.depth + 1);
    lettering.setPosition(sign.x, sign.y - 20).setDepth(sign.depth + 0.01);
  };
  layouts.push(pier);
  pier();
  put('between/waiting', 7.95, 11.75, 0.8, true).setTint(0x9ceaff).setAlpha(0.88).setBlendMode('ADD');

  const boat = put('between/skiff', 11, 7, 0.64, true);
  const reflection = put('between/skiff', 11, 7, 0.27, true).setFlipY(true).setTint(0x6e85ac).setAlpha(0.12);
  const haze = put('__ferry-boat', 11, 7, 0.5, true);
  const lantern = put('between/lantern', 11, 7, 0.9);
  const shimmer = put('__gleam', 11, 7, 0).setBlendMode('ADD').setScale(0.65);
  const wakes = [put('__wake', 11, 7, 0.5), put('__wake', 11, 7, 0.5)];
  const approach = { t: memory.나루 ? 1 : 0 };
  const position = () => {
    const compact = scene.cameras.main.width / scene.cameras.main.zoom < 230;
    const scale = compact ? 0.74 : 1;
    const t = approach.t;
    const x = 10.85 + t * (memory.나루 === '함께 쓴 이름' ? 1.3 : 0.6);
    const y = (compact ? 7.5 : 6.35) + t * (compact ? 1.65 : 2.8);
    const p = gridToWorld(x + 0.5, y + 0.5);
    const slide = compact ? [12, 45, -12, -42][viewTurn()] * (1 - 0.73 * t) : 0;
    const out = compact ? [-9, 22, 9, -22][viewTurn()] : 0;
    boat.setPosition(Math.round(p.x - slide), Math.round(p.y + out)).setDepth(depthOf(x, y)).setScale(scale).setAlpha(0.8 + 0.2 * t);
    boat.setAngle(Math.sin(t * Math.PI * 2) * (memory.나루 === '함께 쓴 이름' ? 3 : 2));
    haze.setPosition(boat.x, boat.y).setDepth(boat.depth + 0.75).setScale(scale, scale * 0.71)
      .setAlpha((1 - t) * (viewTurn() === 1 || viewTurn() === 2 ? 0.85 : 0.35));
    reflection.setPosition(boat.x, boat.y + 8).setDepth(boat.depth - 1).setAngle(-boat.angle).setScale(scale, scale * 0.69);
    const bow = (boat.flipX ? -71 : 71) * scale;
    lantern.setPosition(boat.x + bow, boat.y + 4 * scale + bow * Math.sin(boat.rotation)).setDepth(boat.depth + 1);
    shimmer.setPosition(lantern.x, lantern.y + 6).setDepth(90);
    wakes.forEach((wake, i) => {
      const phase = (t * 2 + i / 2) % 1;
      wake.setPosition(boat.x, boat.y + 13).setScale((1 + phase / 2) * scale, scale * (1 + phase))
        .setAlpha(Math.sin(t * Math.PI) * Math.sin(phase * Math.PI)).setDepth(boat.depth - 0.5);
    });
  };
  const center = () => {
    const me = host.tile();
    const p = gridToWorld(me.x, me.y);
    const cam = scene.cameras.main;
    const compact = cam.width / cam.zoom < 230;
    const q = compact ? gridToWorld(11.75, 8.8) : gridToWorld(11.5, 10.1);
    host.look(Math.round((p.x - q.x) * 0.61), Math.round((p.y - q.y) * 0.54 + 3));
    position();
  };
  return {
    center,
    saved() {
      scene.tweens.add({ targets: approach, t: 1, duration: 1900, ease: 'Sine.inOut', onUpdate: position });
    },
    destroy() {
      scene.tweens.killTweensOf(approach);
      stopFog();
      lettering.destroy();
    },
  };
}

// 카메라는 입구에서 두 사람과 그 너머의 물건이 함께 보일 만큼만 비킨다.
function frame(host: RunHost, x: number, y: number, up: number) {
  const me = host.tile();
  const p = gridToWorld(me.x, me.y);
  const q = gridToWorld(x, y);
  const cam = host.scene.cameras.main;
  const cap = Math.max(0, cam.width / cam.zoom / 2 - 39);
  host.look(Math.round(Math.min(cap, Math.max(-cap, (p.x - q.x) * 0.65))), Math.round((p.y - q.y) * 0.6 + up));
}

function starfall({ host, put, memory, block, layouts }: Stage): SetPiece {
  const { scene } = host;
  for (const [x, y, k] of [[4, 9, 1.15], [5, 10, 0.76], [6, 9, 0.42], [6, 15, 0.65], [14, 4, 1.1],
    [15, 5, 0.52], [17, 15, 0.84], [16, 16, 0.53], [7, 21, 1.1], [16, 20, 1.3]]) {
    put('between/rock', x, y, 0.84, true).setTint(0x888cc6).setScale(k);
    block(x, y);
  }
  const pit = put('between/crater', 10.5, 7.6, 0.5, true);
  const star = put('between/star', 10.5, 7.6, 0.7, true);
  const roof = put('between/roof', 10.5, 7.6, 0.84, true);
  put('between/blanket', 13.45, 9.3, 0.73, true);
  const light = host.lamp(pit, 7);
  const place = () => {
    pit.setDepth(1);
    roof.setDepth(star.depth + 1);
    light.moveTo(pit);
  };
  layouts.push(place);
  place();
  block(10, 7, 2, 2);
  block(14, 9);
  let phase = 0;
  const pulse = () => {
    const cam = scene.cameras.main;
    if (!star.visible || document.hidden || !cam.visible || !cam.worldView.contains(star.x, star.y)) return;
    phase += 0.18;
    light.setStrength(1.28 + 0.32 * Math.sin(phase));
  };
  const show = () => {
    const gone = memory.별 === '품음';
    star.setVisible(!gone);
    pit.setTint(gone ? 0x909bce : 0xcabde0);
    roof.setVisible(memory.별 === '둠');
    light.setStrength(gone ? 0 : 1.4);
  };
  show();
  const beat = scene.time.addEvent({ delay: 140, loop: true, callback: pulse });
  return {
    center() {
      frame(host, 11, 10, 6);
      const slim = scene.cameras.main.width / scene.cameras.main.zoom < 230;
      pit.setScale(slim ? 0.81 : 1.18);
      const p = gridToWorld(11, 8.1);
      const slide = slim && viewTurn() % 2 === 1 ? (viewTurn() === 1 ? -41 : 41) : 0;
      for (const image of [pit, star, roof]) image.x = Math.round(p.x) + slide;
      light.moveTo(pit);
    },
    saved: show,
    destroy: () => beat.remove(),
  };
}

function harbor({ host, put, memory, block, layouts }: Stage): SetPiece {
  const { scene } = host;
  for (const [x, y, scale] of [[2.8, 10, 1.18], [8, 6, 0.92], [9, 6.2, 0.63], [5.6, 14.3, 1.1],
    [16.4, 6, 1], [16.9, 6, 0.52], [18, 14, 0.95], [15.6, 16, 0.8], [9, 16, 0.85]]) {
    put(host.texture('ruin/i-spike'), x, y, 0.83, true).setScale(scale * 0.69).setTint(0x729fca);
  }
  put('between/ship', 4.2, 2.1, 0.87, true).setTint(0x6986aa).setAlpha(0.64).setScale(0.73);
  put('between/posts', 9.6, 13, 0.9, true).setTint(0xc9d7ff);
  put('between/posts', 14.5, 15.8, 0.9, true).setTint(0xc9d7ff);
  put('between/posts', 11, 16.6, 0.9, true).setTint(0xbac5eb);
  put('between/posts', 13.9, 16.35, 0.9, true).setTint(0xbac5eb);
  const ship = put('between/ship', 7.3, 12.6, 0.86, true);
  const store = put('between/warehouse', 14.7, 9.5, 0.92, true);
  const door = put('between/door', 14.7, 9.5, 0.94, true);
  const letters = put('between/mail', 14.3, 12.2, 0.85, true);
  const windowLight = host.lamp(store, 46);
  const fold = { t: 0 };
  const swing = () => door.setScale(store.scaleX * 0.92 * (1 - fold.t * 0.97), store.scaleY * 0.83);
  const set = () => {
    const slim = scene.cameras.main.width / scene.cameras.main.zoom < 230;
    const facing = viewTurn();
    const front = facing === 1 || facing === 2;
    const k = slim ? 0.6 : 1;
    const side = facing < 2 ? 1 : -1;
    const p = gridToWorld(12.5, 11.5);
    // 잔교와 창고 사이를 비우고 좁은 화면에서 돛과 지붕을 엇갈려 놓는다.
    ship.setPosition(p.x - side * (slim ? 57 : 104), p.y - (front ? 95 : 17)).setScale(slim ? 0.77 : 1);
    store.setPosition(p.x + side * (slim ? 46 : 79), p.y + (front ? 22 : 11)).setScale(k).setFlipX(side < 0);
    door.setFlipX(store.flipX);
    const d = store.flipX ? -1 : 1;
    door.setOrigin(store.flipX ? 1 : 0, 0.94).setPosition(store.x - 40 * d * k, store.y - 5 * k).setDepth(store.depth + 1);
    windowLight.moveTo({ x: store.x - 23 * d * k, y: store.y - 52 * k + 46 });
    letters.setPosition(store.x - 7 * d * k, store.y + 5).setDepth(store.depth + 2).setScale(k);
    swing();
  };
  block(10, 6, 6, 4);
  block(14, 10, 4, 2);
  block(14, 12);
  letters.setVisible(!memory.답장);
  layouts.push(set);
  return {
    center() {
      frame(host, 12, 11.85, 32);
      set();
    },
    saved() {
      scene.tweens.add({ targets: fold, t: 1, ease: 'Sine.inOut', duration: 520, hold: 300, yoyo: true,
        onUpdate: swing, onYoyo: () => letters.setVisible(false) });
    },
    destroy() { scene.tweens.killTweensOf(fold); },
  };
}

function darktown({ host, guest, put, memory, layouts, block }: Stage): SetPiece {
  const { scene } = host;
  for (const [art, x, y, k] of [['cafe', 6, 12, 1], ['forge', 17, 12, 1], ['farm', 8, 4, 0.9],
    ['farm', 6, 19, 0.92], ['cafe', 18, 18, 0.85], ['wall', 8, 15, 1], ['wall', 15, 7, 0.93]] as const) {
    const home = put('between/' + art, x, y, 0.85, true).setScale(k);
    block(x - 1, y - 1, 3, 3);
    const dim = () => {
      const player = gridToWorld(12.5, 16.5);
      const obstructs = home.depth > guest.depth && Math.abs(home.x - guest.x) < 80 ||
        home.y > player.y && Math.abs(home.x - player.x) < 82;
      home.setAlpha(obstructs ? 0.22 : 1);
    };
    layouts.push(dim);
    dim();
  }
  for (const [x, y] of [[4, 11], [6, 9], [9, 6], [10, 6], [17, 15], [18, 14], [7, 17],
    [6, 16], [18, 20], [7, 21], [8, 22]]) {
    put(host.texture(x % 2 ? 'ruin/pl-dead-a' : 'ruin/k-pine'), x, y, 0.94, true).setTint(0x504b76);
    block(x, y);
  }
  for (const [name, x, y] of [['table', 9, 13], ['anvil', 15, 13], ['pot', 9, 17]] as const) {
    put('between/' + name, x, y, 0.89, true).setTint(0xb8badf);
    block(x, y);
  }
  const lamps = [[15, 15], [9, 10], [13, 8], [9, 7]].map(([x, y]) => {
    const pole = put('between/streetlamp', x, y, 0.94, true).setScale(0.8);
    const light = host.lamp(pole, 62);
    layouts.push(() => light.moveTo(pole));
    block(x, y);
    return { pole, light };
  });
  const star = put('between/star', 8.5, 6.5, 0.5);
  const gleam = host.lamp(star, 0);
  const place = () => {
    const sky = memory.별 === '둠';
    const p = sky ? gridToWorld(12.5, 11.5) : gridToWorld(12.5, 14.5);
    star.setPosition(p.x - (sky ? 29 : 0), p.y - (sky ? 138 : 0)).setScale(0.48).setDepth(50000.05).setVisible(sky);
    gleam.moveTo(star);
    gleam.setStrength(memory.별 ? (sky ? 0.29 : 0.33) : 0);
  };
  layouts.push(place);
  place();
  guest.setFrame(4).setTint(0xffedc3).setVisible(!memory.부름);
  const show = (i: number, lit: boolean) => {
    const { pole, light } = lamps[i];
    pole.setTint(lit ? 0xffe0ac : 0x9386b7);
    light.setStrength(lit ? 0.98 : 0);
  };
  lamps.forEach((_, i) => show(i, !!memory.부름));
  const timers: Phaser.Time.TimerEvent[] = [];
  return {
    center() { frame(host, 12, 11, 14); },
    saved() {
      guest.setVisible(false);
      const order = memory.부름 === '없이' ? [0, 1, 2, 3] : memory.부름 === '불' ? [2, 1, 0, 3] : [1, 0, 2, 3];
      order.forEach((lamp, i) => timers.push(scene.time.delayedCall(320 * i, () => show(lamp, true))));
    },
    destroy() { timers.forEach((timer) => timer.remove()); },
  };
}
