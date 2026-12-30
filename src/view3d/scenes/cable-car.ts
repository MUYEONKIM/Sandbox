import {
  BufferGeometry, Color, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, PlaneGeometry,
  Points, PointsMaterial, Vector3 as V,
} from 'three';
import { SNOW } from '../../game/season';
import { Model, gold, iron, seed } from '../kit/model';
import type { Kit } from '../viewer';
import { draw, panel } from './arts';
import { cutouts, sheet, windows } from './city-art';
import { loadTrees, outdoors, progress } from './city-land';
import { rideSound } from './city-sound';
import { flake } from './river-light';

export const view = 'ride';
const art = sheet('cable-car', 'cab panel seat other oak lamp tower', {
  row: 'view3d/river-boat/row.webp', spire: 'view3d/river-boat/spire.webp',
  gable: 'view3d/city-scope/gable.webp', south: 'view3d/city-scope/s.avif',
});
export async function load() { await Promise.all([art.load(), loadTrees()]); }

export function build(kit: Kit) {
  const { scene, camera } = kit, landscape = outdoors(kit);
  const { m, light, rand, tree } = landscape;
  const { place, dispose } = cutouts(kit, art.image);
  const down = kit.angle === Math.PI || (import.meta.env.DEV && new URLSearchParams(location.search).has('down'));
  const audio = rideSound(), cabin = new Group(), inside = new Model(light);
  scene.add(cabin);
  cabin.add(camera);
  const floor = place(cabin, 'oak', 0, -1.1, 0, 3.9, 3.5);
  const ceiling = place(cabin, 'oak', 0, 1.39, 0, 3.9, 3.5);
  floor.rotation.x = ceiling.rotation.x = Math.PI / 2;
  for (const side of [-1, 1]) {
    for (const axis of [0, 1]) {
      const x = side * axis * 1.82, z = side * (1 - axis) * 1.55, a = axis * Math.PI / 2;
      place(cabin, 'cab', x, 0.065, z, axis ? 3.2 : 3.76, 2.78, a);
      place(cabin, 'panel', x * 0.989, -0.942, z * 0.989, axis ? 3.17 : 3.68, 0.65, a);
    }
    for (const end of [-1, 1]) {
      inside.post(0x613320, side * 1.753, 0.13, end * 1.49, 0.16, 2.64);
      for (const y of [-0.72, 0.84, 1.25]) inside.post(gold, side * 1.753, y, end * 1.49, 0.19, 0.075);
    }
    place(cabin, 'seat', side * 1.51, -0.74, 0, 2.97, 0.54, Math.PI / 2);
    inside.box(0x713722, side * 1.6, -0.82, 0, 0.67, 0.54, 2.98, 0, false, 'wood');
    inside.box(gold, side * 1.25, -0.59, 0, 0.06, 0.07, 2.95);
  }
  inside.box(0x672b17, 0, -0.63, -1.41, 3.58, 0.105, 0.28, 0, false, 'wood');
  inside.box(0xebad51, 0, -0.594, -1.275, 3.58, 0.026, 0.018);
  cabin.add(inside.group());
  const lamp = place(cabin, 'lamp', 1.11, 0.83, -1.29, 0.29);
  const placeColor = lamp.material.color.clone();
  lamp.material.color.set(0xffffff);
  const sash = new Group();
  sash.name = 'sash';
  cabin.add(sash);
  const pane = new Mesh(new PlaneGeometry(3.1, 1.66), new MeshBasicMaterial({
    color: 0xa8e0fd, transparent: true, opacity: 0.13, depthWrite: false,
  }));
  pane.position.set(0, 0.075, -1.56);
  sash.add(pane);
  inside.box(0x763321, 0, -0.55, -1.53, 2.8, 0.078, 0.067);
  for (const side of [-1, 1]) {
    const x = side * 0.14;
    inside.box(0x703819, x, -0.52, -1.47, 0.089, 0.103, 0.06);
    inside.post(gold, x, -0.459, -1.46, 0.033, 0.164);
    inside.ball(0xffdc86, x, -0.39, -1.46, 0.062, true);
  }
  inside.rope(0xd18635, new V(-0.14, -0.391, -1.46), new V(0.14, -0.391, -1.46), 0.046);
  sash.add(inside.group());
  const tap = new Mesh(pane.geometry, new MeshBasicMaterial({ visible: false }));
  tap.position.set(0, 0.06, -1.44);
  cabin.add(tap);
  let open = false;
  kit.press(tap, () => { open = !open; });

  const lineY = (s: number) => 6.8 + s * 0.197;
  const ground = (s: number) => lineY(s) - 4.9 - 9 * Math.sin(Math.PI * Math.max(0, Math.min(1, s / 106)));
  const hillside = new PlaneGeometry(190, 170, 24, 68);
  const p = hillside.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = -p.getY(i), y = ground(53 - z) - 0.06 * Math.abs(x);
    p.setXYZ(i, x, y, z);
  }
  const trail = (j: number) => 512 + 29 * Math.sin(j * 0.051) + 6 * Math.cos(j * 0.017);
  const snow = draw(1536, 1536, c => {
    c.scale(1.5, 1.5);
    const fleck = (x: number, y: number, w: number, h: number) => { c.beginPath(); c.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2); c.fill(); };
    c.fillStyle = SNOW ? '#b4ccdc' : '#85a56b';
    c.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 8000; i++) {
      c.fillStyle = i % 2 ? '#f4f8ff40' : '#384b7224';
      fleck(rand() * 1024, rand() * 1024, 3 + rand() * 17, 1 + rand() * 4);
    }
    for (let j = 0; j < 1024; j += 2) {
      const x = trail(j);
      c.fillStyle = '#938b87';
      c.fillRect(x - 9, j, 18, 2);
      c.fillStyle = SNOW ? '#e4e8e6' : '#c6a580';
      c.fillRect(x - 7, j, 14, 2);
      if (!(j % 4)) {
        c.fillStyle = '#817b7677';
        c.fillRect(x + (j % 8 ? 1 : -2), j, 1.7, 2.8);
      }
    }
    for (let i = 0; i < 2500; i++) {
      const z = rand() * 1024, x = 512 + (rand() - 0.5) * 420;
      if (Math.abs(x - trail(z)) < 10) continue;
      c.fillStyle = '#46557d42';
      fleck(x - 4, z, 9, 3);
      if (i % 4) {
        c.fillStyle = SNOW ? '#92784b' : '#516339';
        for (let j = -2; j < 3; j++) c.fillRect(x + j, z, 1, -1 - rand() * 4);
      } else {
        c.fillStyle = '#676c81';
        fleck(x - 2, z - 4, 8, 6);
        c.fillStyle = '#949eb0';
        fleck(x - 3, z - 5, 6, 5);
        c.fillStyle = SNOW ? '#ecf4ff' : '#b4b2a3';
        fleck(x - 2, z - 6, 7, 3);
      }
    }
  });
  const hill = panel(snow, 1, 1);
  hill.geometry.dispose();
  hill.geometry = hillside;
  hill.material.color.copy(placeColor);
  if (kit.night) hill.material.color.set(0x586088);
  else if (kit.phase === 'sunset') hill.material.color.set(0xffc08e);
  else if (kit.phase === 'dawn') hill.material.color.set(0xb6bee0);
  const shade = snow.getContext('2d')!;
  function shadow(x: number, s: number, size: number) {
    const u = 512 + x * 1024 / 190, v = 512 + (53 - s) * 1024 / 170;
    shade.fillStyle = '#394a733c';
    shade.beginPath();
    shade.ellipse(u - size, v, size * 3.1, size * 1.6, -0.35, 0, Math.PI * 2);
    shade.fill();
  }
  scene.add(hill);
  for (let i = 0; i < 182; i++) {
    const s = rand() * 101, x = (rand() - 0.5) * 22;
    const h = 1.2 + rand() * Math.min(4.9, 1 + Math.abs(x) * 0.74);
    shadow(x, s, h);
    tree(i % 5 ? 1 : 0, x, ground(s) - 0.43, 53 - s, h * 0.9, h);
  }
  for (let i = 0; i < 970; i++) {
    const x = (rand() - 0.5) * 145, s = rand() * 148 - 12;
    if (Math.abs(x) < 4.4) continue;
    const h = 3.2 + rand() * 5.7;
    shadow(x, s, h);
    tree(i % 5 ? 1 : 3, x, ground(s) - Math.abs(x) * 0.06 - 0.3, 53 - s, h * 0.9, h);
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 14; i++) {
      const s = rand() * 76, x = side * (6 + rand() * 41);
      const g = ground(s) + 2;
      place(scene, i % 4 ? 'row' : 'spire', x, g, 53 - s, 13.2, 8.4);
      if (kit.night || kit.phase === 'sunset') for (let j = -3; j <= 3; j += kit.night ? 1 : 2) {
        m.ball(0xffc775, x + j * 1.45, g, 52.87 - s, 0.28, true);
      }
    }
  }
  const bulbs: number[] = [], glint = flake();
  const bulb = (x: number, y: number) => bulbs.push((x / 1088 - 0.5) * 248, (0.5 - y / 622) * 83, 0.1);
  const south = art.image('south'), k = south.width / 1088;
  const city = panel(draw(south.width, south.height, c => {
    c.scale(k, k);
    c.drawImage(south, 0, 0, 1088, 622);
    if (kit.night || kit.phase === 'sunset') {
      const pixels = c.getImageData(0, 0, south.width, south.height).data;
      c.globalCompositeOperation = 'multiply';
      c.fillStyle = placeColor.getStyle();
      c.fillRect(0, 0, 1088, 622);
      c.globalCompositeOperation = 'source-over';
      c.setTransform(1, 0, 0, 1, 0, 0);
      windows(c, pixels, seed(1230), !kit.night, (x, y) => {
        if (x > 150 * k && x < 938 * k) bulb(x / k, y / k);
      });
      c.scale(k, k);
      // Light spills through the arched market hall, along its glass roof and avenue.
      c.globalCompositeOperation = 'screen';
      c.fillStyle = kit.night ? '#ffac465c' : '#ffb85432';
      c.beginPath();
      c.moveTo(710, 325);
      c.lineTo(710, 270);
      c.bezierCurveTo(719, 217, 906, 169, 957, 180);
      c.lineTo(979, 213);
      c.lineTo(791, 292);
      c.lineTo(759, 320);
      c.fill();
      for (const [x, y] of [[461, 325], [730, 348], [861, 263]]) {
        const lamp = c.createRadialGradient(x, y, 0, x, y, 58);
        lamp.addColorStop(0, kit.night ? '#ffbf4899' : '#ffbf4844');
        lamp.addColorStop(1, 'transparent');
        c.fillStyle = lamp;
        c.fillRect(x - 58, y - 58, 116, 116);
      }
      for (let x = 75; x < 1040; x += kit.night ? 48 : 96) {
        c.fillStyle = '#ffb13955';
        c.fillRect(x - 5, 380, 12, 15);
        c.fillStyle = '#ffe688';
        c.fillRect(x - 2, 384, 6, 6);
        if (x > 150 && x < 938) bulb(x, 387);
      }
    }
    // Trace the skyline of the southern panorama. The sky comes from the shared horizon.
    c.globalCompositeOperation = 'destination-in';
    c.beginPath();
    c.moveTo(0, 622);
    const ridge = [109,109,102,94,103,111,104,101,94,106,111,106,112,103,99,109,110,105,110,102,107,103,96,104,111,110,103,109];
    ridge.forEach((y, i) => c.lineTo(i * 40.3, y + 2));
    c.lineTo(1088, 622);
    c.fill();
    const mask = c.createLinearGradient(0, 0, 1088, 0);
    mask.addColorStop(0, 'transparent');
    mask.addColorStop(0.22, 'white');
    mask.addColorStop(0.78, 'white');
    mask.addColorStop(1, 'transparent');
    c.fillStyle = mask;
    c.fillRect(0, 0, 1088, 622);
  }), 248, 83);
  city.position.set(0, -8, 92);
  city.rotation.y = Math.PI;
  city.material.transparent = true;
  city.material.alphaToCoverage = false;
  city.material.alphaTest = 0.025;
  if (!kit.night && kit.phase !== 'sunset') city.material.color.copy(placeColor);
  city.renderOrder = -5;
  city.material.depthWrite = false;
  scene.add(city);
  // Keep the light at each window legible after the distant roofs are minified.
  if (bulbs.length) {
    const lights = new BufferGeometry();
    lights.setAttribute('position', new Float32BufferAttribute(bulbs, 3));
    city.add(new Points(lights, new PointsMaterial({ color: 0xffd375, size: 0.95, map: glint, transparent: true, depthWrite: false })));
  }
  place(scene, 'tower', 0, 37, -68, 13, 26);
  const stations = [0, 17, 48, 79, 106];
  for (const s of stations) {
    const y = lineY(s), z = 53 - s;
    const base = ground(s) - 0.23;
    shadow(-1.92, s, 6);
    m.box(0x93502d, -1.92, (y + base + 2) / 2, z, 0.5, y - base + 2.3, 0.5, 0, false, 'wood');
    m.box(0x86736a, -1.92, base + 0.21, z, 2.32, 2.25, 2.65, 0, false, 'stone');
    m.box(0xb8a292, -1.92, base + 1.33, z, 2.54, 0.28, 2.87, 0, false, 'stone');
    for (const level of [base + 1.59, y - 0.58, y + 1.72]) {
      m.box(0x573327, -1.92, level, z, 0.56, 0.32, 0.58);
      m.box(gold, -1.92, level, z, 0.61, 0.163, 0.61);
      for (const side of [-1, 1]) m.ball(0xffdc81, -1.92, level, z + side * 0.32, 0.127, true);
    }
    for (const side of [-1, 1]) m.beam(iron, new V(-1.92 + side * 0.91, base + 0.62, z), new V(-1.92, y - 1, z), 0.19);
    m.box(0x875033, -1.92, y + 2.2, z, 6.13, 0.36, 0.57, 0, false, 'wood');
    m.box(gold, -1.92, y + 2.38, z, 6.14, 0.05, 0.59);
    for (const side of [-1, 1]) {
      m.beam(0xb65535, new V(-1.92, y + 0.3, z), new V(-1.92 + side * 2.32, y + 2.2, z), 0.18);
      m.ball(gold, -1.92 + side * 2.86, y + 2.51, z, 0.32, true);
    }
    if (s === 0 || s === 106) {
      m.box(0x81503a, 0, y - 1.67, z, 12, 0.5, 8, 0, false, 'wood');
      const back = z + (s ? -3.2 : 3.2);
      m.box(0x794627, 0, (y - 1.59 + base) / 2, z, 11.72, y - 1.59 - base, 7.79, 0, false, 'stone');
      place(scene, 'panel', 0, y - 0.19, back, 11.92, 2.81);
      place(scene, 'gable', 0, y + 3.39, back + (s ? 0.08 : -0.08), 13, 5.6);
      for (const side of [-1, 1]) {
        m.box(0x854833, side * 5.22, y + 0.48, z, 0.49, 4.78, 0.49, 0, false, 'wood');
        for (const h of [-1.1, 1.87, 2.33]) m.box(gold, side * 5.22, y + h, z, 0.58, 0.18, 0.58);
        place(scene, 'lamp', side * 3.49, y + 0.47, back + (s ? 0.14 : -0.14), 0.83);
      }
    }
  }
  for (const x of [0, -3.84]) m.beam(iron, new V(x, lineY(0) + 2, 53), new V(x, lineY(106) + 2, -53), 0.064);
  const other = place(scene, 'other', -3.84, 0, 0, 2.9, 4.1);
  landscape.finish();
  const mist = new Color(kit.night ? 0x8aa5cd : 0xf8fcff);
  const veil = panel(draw(256, 128, c => {
    for (let j = 0; j < 280; j++) {
      c.fillStyle = '#ffffff2b';
      c.beginPath();
      c.ellipse(rand() * 256, rand() * 128, 7 + rand() * 28, 3 + rand() * 10, 0, 0, Math.PI * 2);
      c.fill();
    }
  }), 10, 5);
  veil.material.color.copy(mist);
  veil.material.transparent = true;
  veil.material.alphaToCoverage = false;
  veil.material.alphaTest = 0;
  veil.material.depthWrite = false;
  veil.position.z = -2.1;
  camera.add(veil);
  let last = -1;
  return {
    update(_t: number, dt: number) {
      const time = progress(kit), s = (down ? 1 - time : time) * 106;
      const hit = Math.min(Math.abs(s - 17), Math.abs(s - 48), Math.abs(s - 79));
      if (hit < 0.58 && last >= 0.58) audio.clack();
      last = hit;
      const bounce = Math.exp(-hit * 1.5) * Math.cos(hit * 10) * kit.motion;
      cabin.position.set(0, lineY(s) + bounce * 0.09, 53 - s);
      cabin.rotation.set(0, down ? Math.PI : 0, 0.016 * Math.sin(time * 27) * kit.motion + bounce * 0.016, 'YXZ');
      other.position.set(-3.84, lineY(106 - s), s - 53);
      kit.pitch = Math.max(-0.85, Math.min(0.84, kit.pitch));
      camera.position.z = camera.aspect < 0.75 ? 0.63 : 0;
      camera.rotation.set(kit.pitch + (down ? -0.088 : 0.054), kit.yaw, 0, 'YXZ');
      sash.position.y += ((open ? 1.35 : 0) - sash.position.y) * (1 - Math.exp(-dt * 6));
      const cloud = Math.exp(-(((s - 83) / 7) ** 2));
      veil.position.x = (s - 83) * 0.23;
      veil.material.opacity = cloud * 0.86;
      audio.air(0.055 + sash.position.y * 0.12, 240 + sash.position.y * 320 + cloud * 70);
    },
    pause: audio.stop,
    dispose() { glint.dispose(); audio.stop(); dispose(); landscape.dispose(); },
  };
}
