import { Group, Mesh, MeshBasicMaterial, PlaneGeometry, Vector3 } from 'three';
import type { Kit } from '../viewer';
import { action, draw, fine, panel, params, pictures } from './arts';
import { sound } from '../../sound/engine';

const cast = ['barista', 'chef', 'doctor', 'smith', 'stargazer', 'explorer'];
const art = pictures('theater', [...cast, 'tree', 'castle', 'bush', 'mill', 'slime', 'dragon', 'fire', 'bridge', 'boat', 'whale']);
export const loadPaper = art.load;

function sky(top: string, base: string) {
  return fine(512, 256, 2, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, top);
    g.addColorStop(1, base);
    c.fillStyle = g;
    c.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 260; i++) {
      c.fillStyle = i % 2 ? '#ffffff06' : '#26184208';
      c.beginPath();
      c.ellipse((i * 71) % 512, (i * i * 137 + i * 193) % 251, 18 + (i % 7) * 7, 3 + (i % 5) * 2, 0, 0, 7);
      c.fill();
    }
  });
}

export function paper(kit: Kit) {
  const { scene, camera } = kit;
  const q = params(),
    sample = q.get('second');
  const acts = [new Group(), new Group(), new Group()];
  scene.add(...acts);
  const backdrops = [sky('#27335f', '#ffc899'), sky('#21152e', '#a02d21'), sky('#0e1030', '#345690')];
  const cache = new Map<string, ReturnType<typeof panel>>();
  function prop(g: Group, name: string, x: number, y: number, z: number, w: number, h: number) {
    if (!cache.has(name)) cache.set(name, panel(art.image(name), 1, 1));
    const item = cache.get(name)!.clone();
    item.scale.set(w, h, 1);
    item.position.set(x, y + h / 2, z);
    g.add(item);
    return item;
  }
  const line = new PlaneGeometry(1, 1),
    paper = new MeshBasicMaterial({ color: 0xffddaa });
  function rod(g: Group, x: number, y: number, z: number, w: number, h: number) {
    const item = new Mesh(line, paper);
    item.position.set(x, y, z);
    item.scale.set(w, h, 1);
    g.add(item);
    return item;
  }
  function puppet(g: Group, name: string, x: number, z: number, w: number, h: number) {
    const actor = new Group();
    g.add(actor);
    actor.position.set(x, 1.4, z);
    if (name === 'whale') for (const dx of [-1, 1]) rod(actor, dx, 3.8, -0.018, 0.024, 5.5);
    else if (name !== 'fire') rod(actor, 0, -0.91, -0.018, 0.043, 2);
    prop(actor, name, 0, 0, 0, w, h);
    return actor;
  }
  const [field, cave, night] = acts;
  for (const [i, act] of acts.entries()) {
    const back = panel(backdrops[i], 34, 8);
    back.material.alphaTest = 0;
    back.material.alphaToCoverage = false;
    back.position.set(0, 4, -4.73);
    back.renderOrder = 2;
    act.add(back);
    const roof = new Mesh(new PlaneGeometry(34, 5.4), new MeshBasicMaterial({ color: [0x27335f, 0x21152e, 0x0e1030][i] }));
    roof.rotation.x = Math.PI / 2;
    roof.position.set(0, 7.96, -2.77);
    act.add(roof);
  }
  const hills = prop(field, 'castle', 1.2, 0.93, -3.45, 9.3, 4.19);
  const mill = prop(field, 'mill', -2, 1.05, -2.49, 3.65, 2.84);
  const bridge = prop(field, 'bridge', 0.65, 0.97, -1.14, 4.6, 1.32);
  for (const side of [-1, 1]) {
    prop(field, 'tree', side * 4.32, 0.94, -1.76, 4.38, 4.07);
    for (let j = 0; j < 3; j++) prop(field, 'bush', side * (2.96 + j * 1.47), 0.94, -0.11 - j * 0.04, 2.13, 1 + j * 0.28);
  }
  const hero = puppet(field, 'explorer', 0, -0.59, 1.06, 1.95);
  const blobs = [0, 1, 2].map((i) => puppet(field, 'slime', 0, -0.29 - i * 0.065, 1.36 - i * 0.2, 1.04 - i * 0.13));
  const moon = panel(
    fine(96, 96, 3, (c) => {
      c.fillStyle = '#ffe4a7';
      c.beginPath();
      c.arc(48, 48, 44, 0, Math.PI * 2);
      c.fill();
      c.globalCompositeOperation = 'destination-out';
      c.beginPath();
      c.arc(64, 37, 36, 0, Math.PI * 2);
      c.fill();
    }),
    1.15,
    1.15,
  );
  moon.position.set(0.22, 4.82, -2.86);
  field.add(moon);
  rod(field, 0.22, 6.49, -2.87, 0.014, 2.2);
  const cloud = panel(
    fine(144, 50, 3, (c) => {
      c.fillStyle = '#dbc4bd';
      c.strokeStyle = '#fff1ce';
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(3, 43);
      c.bezierCurveTo(0, 28, 15, 21, 36, 23);
      c.bezierCurveTo(41, -3, 84, -3, 93, 21);
      c.bezierCurveTo(117, 17, 138, 23, 141, 43);
      c.closePath();
      c.stroke();
      c.fill();
    }),
    2.18,
    0.64,
  );
  const clouds = [-3.9, -2.13, 2.72, 4.22].map((x, i) => {
    const g = new Group();
    field.add(g);
    g.position.set(x, 4.14 + (i % 2) * 0.63, -2.1 - i * 0.22);
    g.add(cloud.clone());
    rod(g, 0, 1.5, 0, 0.015, 2.54);
    return g;
  });

  const rocks = panel(
    fine(480, 220, 3, (c) => {
      for (let i = 0; i < 32; i++) {
        const x = i * 16;
        c.fillStyle = i % 2 ? '#542a36' : '#784237';
        c.strokeStyle = '#e6b07b';
        c.lineWidth = 1.3;
        c.beginPath();
        c.moveTo(x - 32, 0);
        c.lineTo(x, 12 + ((i * 137) % 44) + Math.abs(i - 15) ** 2 * 0.37);
        c.lineTo(x + 12, 0);
        c.fill();
        c.stroke();
      }
      for (let i = 0; i < 720; i++) {
        const x = (i * 277) % 480;
        c.fillStyle = ['#e8962e', '#ffdf7b', '#b76628'][i % 3];
        c.beginPath();
        c.ellipse(x, 222 - ((i * 73) % 48) * (0.65 + 0.33 * Math.sin(x / 29)), 6, 2, 0, 0, 7);
        c.fill();
      }
    }),
    14,
    5.95,
  );
  rocks.position.set(0, 3.93, -2.53);
  cave.add(rocks);
  const dragon = puppet(cave, 'dragon', 2.34, -1.67, 5.06, 3.95);
  const flame = puppet(cave, 'fire', 0.3, -1.4, 1.66, 2.28);
  const party = cast.map((name, i) => puppet(cave, name, -3.8, -0.4 - i * 0.13, 0.78, 1.55));
  const whale = puppet(night, 'whale', 0, -2, 4.66, 2.67);
  const boat = puppet(night, 'boat', 0, -0.2, 3.42, 1.3);
  for (const [i, name] of ['barista', 'stargazer'].entries()) prop(boat, name, i - 0.5, 0.7, -0.14, 0.74, 1.26);
  const stars = panel(
    fine(500, 218, 3, (c) => {
      for (let i = 0; i < 43; i++) {
        const x = (i * 139) % 500,
          y = 16 + ((i * 157) % 114);
        c.fillStyle = '#ffdc89';
        c.fillRect(x - 0.3, 0, 0.6, y);
        c.beginPath();
        for (let k = 0; k <= 10; k++) {
          const r = (k % 2 ? 2 : 5) * (1 + (i % 3) * 0.42);
          c.lineTo(x + r * Math.sin(k * 0.628), y - r * Math.cos(k * 0.628));
        }
        c.fill();
      }
      for (let i = 0; i < 4; i++) {
        c.fillStyle = ['#5379ac', '#315c8b', '#214675', '#152d58'][i];
        c.beginPath();
        c.moveTo(0, 218);
        for (let x = 0; x <= 500; x += 2) c.lineTo(x, 180 + i * 10 + 6 * Math.sin(x / 15 + i));
        c.lineTo(500, 218);
        c.fill();
      }
    }),
    15,
    6.4,
  );
  stars.position.set(0, 4.15, -3.78);
  night.add(stars);
  const drape = panel(
    fine(480, 256, 3, (c) => {
      for (let i = 0; i < 480; i += 1 / 3) {
        const a = 0.56 + 0.33 * Math.sin(i * 0.31) + 0.13 * Math.sin(i * 0.62);
        c.fillStyle = 'rgb(' + Math.floor(46 + 132 * a) + ' ' + Math.floor(11 + 16 * a) + ' ' + Math.floor(31 + 20 * a) + ')';
        c.fillRect(i, 0, 0.4, 256);
        c.fillStyle = '#d69443';
        c.fillRect(i, 243.4 + Math.abs(Math.sin(i * 0.155)) * 2, 0.4, 4);
      }
    }),
    12.86,
    6.6,
  );
  scene.add(drape);

  const flower = panel(
    fine(36, 50, 4, (c) => {
      c.fillStyle = '#84b34a';
      c.fillRect(16.6, 14, 2, 35);
      c.beginPath();
      c.ellipse(12, 31, 6.5, 2.6, 0.45, 0, 7);
      c.fill();
      c.fillStyle = '#ff5170';
      for (let i = 0; i < 6; i++) {
        c.beginPath();
        c.arc(18 + 9 * Math.cos(i * 1.047), 16 + 9 * Math.sin(i * 1.047), 6, 0, 7);
        c.fill();
      }
      c.fillStyle = '#ffdf55';
      c.beginPath();
      c.arc(18, 16, 4.6, 0, 7);
      c.fill();
    }),
    0.35,
    0.52,
  );
  scene.add(flower);
  flower.visible = false;
  let flight = 0,
    thank = 0;
  const start = new Vector3(),
    end = new Vector3();
  action(kit, '꽃 던지기', () => {
    flight = 1;
    flower.visible = true;
    start.set(0.28, -0.22, -0.72).applyMatrix4(camera.matrixWorld);
    end.set(Math.random() * 6 - 3, 1.09, 0.36);
  });
  function fx(claps: boolean) {
    const out = sound.synth();
    if (!out) return;
    const { ctx, tone } = out,
      rate = ctx.sampleRate,
      buffer = ctx.createBuffer(1, rate * 2, rate),
      data = buffer.getChannelData(0);
    for (let i = 0; i < (claps ? 92 : 1); i++) {
      const offset = claps ? Math.floor(Math.random() * rate * 1.75) : 0;
      let s = 0;
      for (let j = 0; j < (claps ? rate * 0.09 : rate * 2); j++) {
        s = s * 0.71 + Math.random() - 0.5;
        data[offset + j] += s * (claps ? 0.12 * Math.exp((-45 * j) / rate) : 0.06 * Math.sin((j / rate) * 1.57) ** 2);
      }
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(tone);
    src.start();
  }

  const screen = draw(1024, 540, () => {});
  const slide = panel(screen, 9.7, 4.78);
  scene.add(slide);
  let frame = -1,
    prev = -1,
    active = -1,
    closed = false;
  const music = ['trip_plain', 'trip_dragon', 'trip_star'] as const;
  function update(now: number, dt: number) {
    const t = (sample === null ? now / 1000 : Number(sample)) % 720;
    const act = Math.floor(t / 240),
      u = t % 240;
    const curtain = Math.min(1, Math.max(0, 1 - u / 4, (u - 176) / 4));
    if (active !== act || (prev < 180 && u >= 180)) {
      sound.overlay(u >= 180 ? 'quiet' : music[act], 0.7, 0.36);
      active = act;
    }
    if (prev >= 0 && prev < 169 && u >= 169) fx(true);
    if (prev >= 180 && u < 4) fx(false);
    prev = u;
    drape.visible = curtain > 0;
    drape.position.set(0, 10.83 - 6.55 * curtain, 0.13);
    acts.forEach((g, i) => (g.visible = i === act && curtain < 1));
    slide.visible = t > 662;
    if (slide.visible) {
      slide.position.set(0, 3.57 + 5.3 * Math.max(0, 1 - (t - 662) / 4, (t - 716) / 4), 0.24);
      const index = Math.floor((t - 662) / 15);
      if (index !== frame) {
        frame = index;
        const image = new Image();
        image.onload = () => {
          if (!closed && frame === index) {
            screen.getContext('2d')!.drawImage(image, 0, 0, 1024, 540);
            slide.material.map!.needsUpdate = true;
          }
        };
        image.src = import.meta.env.BASE_URL + 'sprites/talk-bg/' + ['hill', 'cape-morning', 'skyisle', 'lake-night'][index] + '.webp';
      }
    } else frame = -1;
    if (flight > 0) {
      flight = Math.max(0, flight - dt);
      if (!flight) thank = 1;
      flower.position.lerpVectors(end, start, flight);
      flower.position.y += Math.sin(flight * Math.PI) * 2.65;
      flower.rotation.z = flight * 6.28 + 1.06;
    }
    const beat = Math.floor(u / 34),
      f = (u % 34) / 34;
    thank = Math.max(0, thank - dt * 0.78);
    const bow = u >= 170 ? 0.46 * Math.sin((u - 170) * 2) : Math.sin(Math.PI * thank) * 0.61;
    if (act === 0) {
      // Setting out, meeting the slimes, crossing, the windmill, home and curtain call.
      hills.position.x = 2.6 - 4 * Math.min(1, u / 150);
      mill.position.x = 8 - 10 * Math.min(1, u / 120);
      bridge.position.x = 9 - 18 * Math.min(1, u / 150);
      clouds.forEach((g, i) => (g.rotation.z = 0.09 * Math.sin(u * 0.35 + i)));
      hero.position.x = beat >= 5 ? -1.25 : [-4.7, -1.7, -1.2, 1.35, -2.2][beat] + f * [3, 0.5, 2.55, -3.55, 0.95][beat];
      hero.position.y =
        1.3 + 0.14 * Math.abs(Math.sin(u * 3)) + 0.95 * Math.max(0, 1 - Math.abs(bridge.position.x - hero.position.x) / 2.6);
      hero.rotation.z = 0.07 * Math.sin(u * 3) - bow;
      blobs.forEach((g, i) => {
        g.position.x = Math.max(0.38 + i * 1.24, 7 + i * 2 - u * 0.18) + 0.34 * Math.sin(u * 0.74 + i);
        g.position.y = 1.24 + 0.57 * Math.abs(Math.cos(u * 2 + i));
        g.rotation.z = bow - 0.1 * Math.cos(u * 2 + i);
      });
    } else if (act === 1) {
      dragon.position.y = 1.03 + 0.22 * Math.sin(u * 0.9);
      dragon.rotation.z = bow - 0.14 * Math.sin(u * 0.92);
      flame.visible = beat > 0 && beat < 5 && u % 7 < 3;
      flame.position.set(0.36, 3.36, -1.42);
      flame.rotation.z = 1.86;
      flame.scale.setScalar(0.18 + 1.12 * Math.abs(Math.sin(((u % 7) * Math.PI) / 3)));
      party.forEach((g, i) => {
        g.position.x =
          beat >= 5
            ? -4.2 + i * 0.89
            : Math.min(-4 + i * 0.69, -7 - i + u * 0.45) - 0.13 * Math.sin(u * 0.75 + i) + 0.31 * Math.sin(beat);
        g.position.y = 1.2 + Math.abs(Math.sin(u * 1.7 + i)) * (beat === 3 ? 1 : 0.34);
        g.rotation.z = 0.12 * Math.cos(u + i) + bow;
      });
    } else {
      const voyage = Math.min(1, u / 170);
      boat.position.x = -4 + 8 * voyage + Math.sin(u * 0.08);
      boat.position.y = 1.1 + 0.14 * Math.cos(u);
      boat.rotation.z = bow;
      boat.rotation.z += 0.065 * Math.sin(u);
      whale.position.x = 4 * Math.cos(u * 0.071);
      whale.position.y = 2.38 + Math.min(1, u / 34) * 0.38 + 0.51 * Math.sin(0.4 * u);
      whale.rotation.z = 0.12 * Math.sin(0.52 * u) + bow;
      whale.scale.setScalar([0.45, 0.68, 0.96, 0.74, 0.55, 0.5][beat]);
      stars.position.x = 0.6 * Math.sin(u * 0.27);
    }
    return { curtain, u, act };
  }
  return {
    update,
    dispose() {
      closed = true;
      sound.overlay(null);
    },
  };
}
