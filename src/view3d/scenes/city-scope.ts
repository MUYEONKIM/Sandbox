import { BufferGeometry, Color, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, PlaneGeometry, Points, PointsMaterial, Vector3 } from 'three';
import { SNOW } from '../../game/season';
import { seed, tau } from '../kit/model';
import type { Kit } from '../viewer';
import { draw, kitArts, panel, params } from './arts';
import { cutouts, sheet } from './city-art';

export const view = 'scope';
const sides = [...'nesw'];
const town = sheet('city-scope', 'gable terrace rail pines maple boat tram wheel cat line kite', {
  ...Object.fromEntries(sides.map(key => [key, 'view3d/city-scope/' + key + '.avif'])),
  birds: 'sprites/land/cv-m-birds.png',
  balloon: 'sprites/land/c-balloon.png',
  cart: 'sprites/city/fr-balloons.png',
  cabin: 'sprites/city/tw-cabin.png',
  walker: 'sprites/npc/walker.png',
});
export const load = town.load;
const arc = tau / 4;
const depth = (v: number) => 145 - 70 * Math.min(1, v * 3.6) - 44 * Math.max(0, v - 0.3) / 0.7;
const height = 1.36;

// Each quadrant wraps around the same axis. The skyline, buildings and river
// recede at different distances while still meeting along every shared edge.
function quadrant(kit: Kit, i: number, random: () => number, lit: number[]) {
  const source = town.image(sides[i]), next = town.image(sides[(i + 1) % 4]);
  const w = source.width, h = source.height;
  const overlap = Math.round(w * 0.054);
  const canvas = draw(w - overlap, h, (c) => {
    c.drawImage(source, -overlap, 0);
    for (let j = 0; j < overlap; j++) {
      c.globalAlpha = j / overlap;
      c.drawImage(next, j, 0, 1, h, w - 2 * overlap + j, 0, 1, h);
    }
    c.globalAlpha = 1;
    const width = c.canvas.width;
    const light = c.createLinearGradient(0, 0, 0, h);
    const colors = kit.night ? ['#071443', '#49588b', '#524a74']
      : kit.phase === 'sunset' ? ['#cd7696', '#ffcc85', '#e49a87']
      : kit.phase === 'dawn' ? ['#545882', '#c0abd3', '#7882ae'] : ['#ffffff', '#ffffff', '#ffffff'];
    colors.forEach((color, j) => light.addColorStop([0, 0.26, 1][j], color));
    const night = kit.night || kit.phase === 'dawn';
    const pixels = night ? c.getImageData(0, 0, width, h).data : undefined;
    c.globalCompositeOperation = 'multiply';
    c.fillStyle = light;
    c.fillRect(0, 0, width, h);
    c.globalCompositeOperation = 'source-over';
    if (pixels) {
      c.fillStyle = '#24367744';
      c.fillRect(0, 0, width, h);
      for (let k = 0; k < 140; k++) {
        c.fillStyle = k % 3 ? '#a7cbf482' : '#ffffda';
        c.fillRect(random() * width, random() * h * 0.16, 1.5, 1.5);
      }
      // A little dark recess surrounded by pale plaster can hold a window.
      for (let y = 140; y < h * 0.83; y += 4) for (let x = 4; x < width - 4; x += 4) {
        const p = (x + y * width) * 4;
        if (pixels[p] > 114 || pixels[p - 16] < 178 || pixels[p + 16] < 170 || random() > 0.52) continue;
        c.fillStyle = '#ffbd4433';
        c.fillRect(x - 3, y - 3, 7, 9);
        c.fillStyle = random() > 0.35 ? '#ffbc53' : '#fff0ab';
        c.fillRect(x - 1, y - 1, 2.5, y > 210 ? 4 : 2);
        if (random() < 0.17) {
          const a = arc * (i + x / width - 0.5), r = depth(y / h) - 1;
          lit.push(Math.sin(a) * r, (0.5 - y / h) * height * r, -Math.cos(a) * r);
        }
      }
    }
    if (kit.night && i === 0) {
      for (const x of [0.29, 0.41, 0.58, 0.715]) {
        for (let j = 0; j < 58; j++) {
          c.fillStyle = j % 4 ? '#ffbc544a' : '#ffe59a99';
          c.fillRect(width * x + random() * 16 - 8, h * 0.56 + random() * 94, 1 + random() * 6, 1);
        }
      }
    }
    if (SNOW) {
      c.fillStyle = kit.night ? '#86b4ff15' : '#c8e7ff16';
      c.fillRect(0, h * 0.21, width, h * 0.79);
    }
  });
  const mesh = panel(canvas, 1, 1);
  mesh.geometry.dispose();
  mesh.geometry = new PlaneGeometry(1, 1, 84, 42);
  const { position, uv } = mesh.geometry.attributes;
  for (let n = 0; n < position.count; n++) {
    const a = arc * (i + uv.getX(n) - 0.5), v = 1 - uv.getY(n), r = depth(v);
    position.setXYZ(n, Math.sin(a) * r, height * (0.5 - v) * r, -Math.cos(a) * r);
  }
  kit.scene.add(mesh);
}

// Same half-second launch schedule, pauses, colors and start time as fairPark.
function display(kit: Kit) {
  const canvas = draw(480, 230, () => {}), ctx = canvas.getContext('2d')!;
  const sparks = panel(canvas, 33, 15.8);
  sparks.material.alphaTest = 0;
  sparks.material.transparent = true;
  sparks.material.depthWrite = false;
  sparks.position.set(-19, 18.8, -44);
  sparks.rotation.y = 0.4;
  kit.scene.add(sparks);
  const colors = ['#ffbd4c', '#f96f86', '#6de9ec', '#ffefa6', '#d6a3ff', '#88ffad'];
  const now = kitArts(kit)?.now ?? Date.now;
  const demo = import.meta.env.DEV && params().has('fire');
  let last = -1;
  return (t: number) => {
    const ms = demo ? (t + 8) * 1000 : (now() + 32400000) % 86400000 - 75600000;
    sparks.visible = ms >= 0 && ms < 180000;
    if (!sparks.visible || Math.floor(ms / 40) === last) return;
    last = Math.floor(ms / 40);
    ctx.clearRect(0, 0, 480, 230);
    for (let n = Math.floor(ms / 500); n >= 0 && ms - n * 500 < 3000; n--) {
      if (n > 354 || n % 13 === 9 || n % 13 === 10) continue;
      const age = ms - n * 500, x = 80 + n * 137 % 325, y = 66 + n * 67 % 73;
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#fffaaf';
      if (age < 650) {
        ctx.fillRect(240 + (x - 240) * age / 650, 223 + (y - 223) * age / 650, 3, 8);
        continue;
      }
      const k = (age - 650) / 2350;
      const radius = 52 + n % 4 * 8;
      ctx.strokeStyle = colors[n % 6];
      ctx.lineWidth = 2.2;
      for (let j = 0; j < 21; j++) {
        const a = j * 2.4 + n, speed = radius * (0.49 + 0.51 * ((j * 17 + n) % 23) / 22);
        const dx = speed * Math.cos(a), dy = speed * Math.sin(a);
        let px = x, py = y;
        for (let step = 0; step <= 4; step++) {
          const f = Math.max(0, k - (4 - step) * 0.085), distance = 1 - (1 - f) ** 4;
          const tx = x + dx * distance, ty = y + dy * distance + 72 * f * f;
          if (step) {
            ctx.globalAlpha = (1 - k * k) * step / 4;
            ctx.beginPath();
            ctx.moveTo(px, py);
            ctx.lineTo(tx, ty);
            ctx.stroke();
          }
          px = tx; py = ty;
        }
        ctx.fillStyle = '#fffacb';
        ctx.fillRect(px - 1.6, py - 1.6, 3.2, 3.2);
      }
    }
    sparks.material.map!.needsUpdate = true;
  };
}

export function build(kit: Kit) {
  const { camera, scene, layer } = kit;
  const opts = kitArts(kit), query = params();
  const low = opts?.low ?? query.has('low');
  const random = seed(1240), lights: number[] = [];
  const lens = document.createElement('div');
  layer.classList.add('scope');
  lens.className = 'view3d-lens';
  layer.insertBefore(lens, layer.querySelector('button'));
  scene.background = new Color(kit.night ? 0x14245b : 0x7abcef);
  for (let i = 0; i < 4; i++) quadrant(kit, i, random, lights);
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(lights, 3));
  const glow = new Points(geometry, new PointsMaterial({ size: 0.31, color: 0xffef9a }));
  scene.add(glow);
  const { place, dispose } = cutouts(kit, town.image);
  const displayFire = display(kit);
  const look = new Vector3();
  const direction = opts?.work ?? (Number(query.get('start')) || 0);
  kit.yaw = -direction * arc + (direction === 0 ? 0.235 : 0);
  kit.zoom = Math.max(1, Math.min(10, Number(query.get('zoom')) || 1));

  // Angular widths keep the painted roofs and nearby railing in proportion.
  const ring = new Group();
  scene.add(ring);
  const railing = new Group();
  ring.add(railing);
  function position(a: number, v: number, radius: number, mesh: Mesh) {
    mesh.position.set(Math.sin(a) * radius, (0.5 - v) * height * radius, -Math.cos(a) * radius);
    mesh.rotation.y = -a;
  }
  function prop(name: string, a: number, v: number, r: number, size: number, h?: number) {
    const mesh = place(ring, name, 0, 0, 0, size * r, h && h * r);
    position(a, v, r, mesh);
    return mesh;
  }
  for (let i = 0; i < 4; i++) {
    const a = arc * i;
    prop('pines', a + arc / 2, 0.715, 20, 0.54, 0.89);
    prop('maple', a + 0.63, 0.76, 18, 0.4);
    prop('pines', a - 0.52, 0.82, 17, 0.39, 0.56);
    prop('gable', a - 0.34, low ? 0.74 : 0.84, 14, 0.46);
    prop('terrace', a + 0.3, low ? 0.79 : 0.87, 12.5, 0.48);
    for (const d of [-0.5236, 0, 0.5236]) {
      const near = prop(low ? 'maple' : 'rail', a + d, low ? 0.975 : 0.94, 6.8, 0.556, low ? 0.5 : 0.33);
      if (!low) railing.add(near);
    }
  }
  const wheel = prop('wheel', -0.344, 0.238, 66, 0.137);
  const frame = panel(draw(112, 108, c => {
    for (const side of [-1, 1]) {
      c.beginPath();
      c.moveTo(56, 48);
      c.lineTo(56 + side * 33, 107);
      c.strokeStyle = '#5f3022';
      c.lineWidth = 7;
      c.stroke();
      c.strokeStyle = '#ecae4f';
      c.lineWidth = 3;
      c.stroke();
    }
    c.fillStyle = '#873e27';
    c.fillRect(17, 104, 78, 4);
  }), 9.8, 9.8);
  position(-0.344, 0.243, 66.15, frame);
  scene.add(frame);
  if (kit.night) wheel.material.color.set(0xffdfa5);
  const boat = prop('boat', 0, 0.68, 43, 0.124);
  const wake = panel(draw(152, 36, c => {
    for (let n = 0; n < 84; n++) {
      c.fillStyle = kit.night ? '#ffd27c' : '#d7f6fa';
      c.fillRect(random() * 142, random() * 31, 1 + random() * 10, 2);
    }
  }), 6.6, 0.87);
  boat.add(wake);
  wake.position.set(-0.4, -1.56, 0.01);
  const tram = prop('tram', Math.PI, 0.678, 44, 0.114);
  const flock = Array.from({ length: 8 }, () => prop('birds', 0, 0, 29, 0.035));
  let elapsed = 0;
  const secrets: (() => void)[] = [];
  function hide(name: string, a: number, v: number, distance: number, size: number, response: 'hop' | 'fly' | 'flutter' | 'glide') {
    const mesh = prop(name, a, v, distance, size);
    mesh.name = name;
    const center = mesh.position.clone();
    const direction = new Vector3(Math.cos(a), 0, Math.sin(a));
    const target = new Mesh(new PlaneGeometry(distance * 0.11, distance * 0.11), new MeshBasicMaterial({ visible: false }));
    mesh.add(target);
    let begin = -10;
    kit.press(target, () => { if (mesh.visible) begin = elapsed; });
    secrets.push(() => {
      mesh.visible = kit.zoom >= 1.65;
      if (!mesh.visible) return;
      const t = Math.min(1, (elapsed - begin) / 2.3), wave = Math.sin(t * Math.PI);
      const bob = Math.sin(elapsed * 3 + a);
      mesh.position.copy(center);
      mesh.rotation.z = 0.035 * bob + (response === 'flutter' ? 0.21 * Math.sin(t * 23) * wave : 0);
      if (response === 'glide') mesh.position.addScaledVector(direction, wave * distance * 0.12);
      if (response === 'fly') mesh.position.y += distance * (0.005 * bob + wave * 0.13);
      if (response === 'hop') mesh.position.y += distance * (0.001 * bob + Math.abs(Math.sin(t * tau)) * 0.025);
      mesh.scale.y = 1 + (response === 'flutter' ? 0.33 : 0.12) * Math.sin(t * 19) * wave;
    });
    return mesh;
  }
  hide('cat', -0.34, low ? 0.692 : 0.792, 13.6, 0.07, 'hop');
  hide('balloon', 0.22, 0.21, 46, 0.06, 'fly');
  const kite = hide('kite', arc - 0.03, 0.34, 36, 0.047, 'fly');
  const walker = town.image('walker');
  const child = panel(draw(walker.width / 5, walker.height, c => c.drawImage(walker, 0, 0)), 0.67, 1.25);
  position(arc - 0.005, 0.413, 36, child);
  const thread = new Mesh(new PlaneGeometry(0.028, 1), new MeshBasicMaterial({ color: 0xffefcf }));
  thread.rotation.order = 'YXZ';
  thread.rotation.y = -arc;
  const wire = new Mesh(new PlaneGeometry(23, 0.069), new MeshBasicMaterial({ color: 0x3b3029 }));
  position(3 * arc - 0.12, 0.489, 26.1, wire);
  ring.add(wire, child, thread);
  secrets.push(() => {
    wire.visible = child.visible = thread.visible = kite.visible;
    if (!kite.visible) return;
    thread.position.lerpVectors(kite.position, child.position, 0.5);
    const rise = kite.position.y - child.position.y;
    thread.rotation.z = Math.atan2(child.position.z - kite.position.z, rise);
    thread.scale.y = kite.position.distanceTo(child.position);
  });
  hide('cart', arc + 0.321, 0.573, 29, 0.046, 'hop');
  hide('line', Math.PI + 0.28, low ? 0.735 : 0.815, 12.1, 0.129, 'flutter');
  hide('cabin', 3 * arc - 0.12, 0.51, 26, 0.054, 'glide');
  return {
    update(_t: number, dt: number) {
      elapsed += dt * kit.motion;
      const z = kit.zoom, a = -kit.yaw;
      railing.position.y = -10 * (z - 1);
      railing.visible = z < 1.5;
      const max = 0.52 - 0.48 / z;
      kit.pitch = Math.max(-max, Math.min(max, kit.pitch));
      camera.fov = 360 / Math.PI * Math.atan(0.616 * Math.max(1, 1 / camera.aspect) / z);
      camera.updateProjectionMatrix();
      camera.rotation.set(kit.pitch, kit.yaw, 0, 'YXZ');
      camera.position.set(Math.sin(a) * 0.62, low ? -0.65 : 0, -Math.cos(a) * 0.62);
      camera.position.addScaledVector(camera.getWorldDirection(look), (1 - 1 / z) * 2.45);
      wheel.rotation.z = -elapsed * tau / 120;
      wake.scale.x = 1.08 + 0.09 * Math.sin(elapsed * 4);
      position(-0.025 + 0.239 * Math.sin(elapsed * 0.088), 0.677 + 0.002 * Math.sin(elapsed * 3), 43, boat);
      position(Math.PI + 0.68 - 1.36 * ((elapsed / 22 + 0.32) % 1), 0.689, 44, tram);
      for (let i = 0; i < flock.length; i++) {
        const bird = flock[i];
        position(0.08 + elapsed * 0.071 - Math.abs(i - 4) * 0.045, 0.079 + i * 0.012 + 0.015 * Math.sin(elapsed + i), 29, bird);
        bird.scale.y = 0.42 + 0.54 * Math.sin(elapsed * 7 + i * 3);
      }
      geometry.setDrawRange(0, Math.floor(lights.length / 3 * (0.7 + 0.29 * Math.sin(elapsed * 0.31))));
      for (const step of secrets) step();
      displayFire(elapsed);
    },
    dispose,
  };
}
