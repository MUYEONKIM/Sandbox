import { BufferGeometry, Color, Float32BufferAttribute, PlaneGeometry, Points, PointsMaterial, Vector3 } from 'three';
import type { Kit } from '../viewer';
import { SNOW } from '../../game/season';
import { seed, tau } from '../kit/model';
import { cutouts, sheet, windows } from './city-art';
import { draw, panel, params } from './arts';
import { flake } from './river-light';

export const view = 'scope';
const art = sheet('homes-scope', 'train fir maple visitor town-a town-b town-c', {}, 'avif');
export const load = art.load;
const arc = tau / 4,
  high = 1.16;
const clamp = (x: number, m: number) => Math.min(m, Math.max(-m, x));
const depth = (v: number) => 118 - 59 * Math.min(1, v * 2.7) - (33 * Math.max(0, v - 0.38)) / 0.62;
const xyz = (a: number, v: number, d: number, target: Vector3) => target.set(Math.sin(a) * d, (0.5 - v) * high * d, -Math.cos(a) * d);

export function build(kit: Kit) {
  const { scene, camera, layer } = kit;
  const lens = document.createElement('div');
  lens.className = 'view3d-lens';
  layer.classList.add('scope');
  layer.insertBefore(lens, layer.querySelector('button'));
  kit.zoomMax = 4.5;
  const paper = cutouts(kit, art.image);
  const rand = seed(945),
    sunset = kit.phase === 'sunset',
    dawn = kit.phase === 'dawn';
  const night = kit.night;
  const tint = night
    ? ['#0e1d49', '#575896', '#655881']
    : sunset
      ? ['#ed80a9', '#ffd19e', '#ff9472']
      : dawn
        ? ['#535996', '#d6c4ee', '#888fc0']
        : ['#ffffff', '#ffffff', '#ffffff'];
  const colors = night ? ['#091130', '#293974'] : sunset ? ['#a05894', '#ffbe79'] : dawn ? ['#604d89', '#fbc6b8'] : ['#4397e8', '#b8e8ff'];
  const overlap = 0.046;
  // The road, balcony and smoke use the same angular coordinates as the painted facades.
  function angle(u: number, index = 0) {
    return arc * (index - 0.5 + (u - overlap / 2) / (1 - overlap));
  }
  for (const [i, key] of ['c', 'a', 'b'].entries()) {
    const source = art.image('town-' + key);
    const { width: w, height: h } = source;
    const canvas = draw(w, h, (c) => {
      c.drawImage(source, 0, 0);
      const pixels = c.getImageData(0, 0, w, h).data;
      const light = c.createLinearGradient(0, 0, 0, h);
      tint.forEach((color, j) => light.addColorStop([0, 0.24, 1][j], color));
      c.globalCompositeOperation = 'multiply';
      c.fillStyle = light;
      c.fillRect(0, 0, w, h);
      c.globalCompositeOperation = 'source-over';
      if (night || dawn) {
        // Across the road we can distinguish the actual upper-floor panes.
        c.save();
        if (key === 'a') {
          c.beginPath();
          c.rect(0, 0, w, (320 * h) / 704);
          c.clip();
        }
        windows(c, pixels, rand, dawn);
        c.restore();
        if (key === 'a') {
          c.save();
          c.scale(w / 1056, h / 704);
          for (const [x, y] of [
            [132, 386],
            [140, 386],
            [354, 401],
            [388, 402],
            [477, 435],
            [542, 362],
            [647, 432],
            [757, 404],
            [800, 399],
            [953, 437],
            [984, 437],
          ]) {
            c.fillStyle = '#ffb64a3d';
            c.fillRect(x - 4, y - 4, 14, 21);
            c.fillStyle = '#ffe597ab';
            c.fillRect(x, y, 5, 13);
          }
          c.restore();
        }
      }
      // Feather the sky colour into the snowy ridge. The tower rises above it.
      const sky = c.createLinearGradient(0, 0, 0, h * 0.264);
      sky.addColorStop(0, colors[0]);
      sky.addColorStop(0.65, colors[1]);
      sky.addColorStop(1, colors[1] + '00');
      c.fillStyle = sky;
      c.globalAlpha = night ? 0.81 : sunset ? 0.72 : dawn ? 0.58 : 0;
      if (key === 'c') {
        for (let y = 0; y < h * 0.264; y++) {
          let start = -1;
          for (let x = 0; x <= w; x++) {
            const n = (y * w + x) * 4;
            const clear = x < w && pixels[n + 2] > 165 && pixels[n + 2] > pixels[n] + 25;
            if (clear && start < 0) start = x;
            else if (!clear && start >= 0) {
              c.fillRect(start, y, x - start, 1);
              start = -1;
            }
          }
        }
      } else c.fillRect(0, 0, w, h * 0.264);
      c.globalAlpha = 1;
      if (night) {
        for (let j = 0; j < 155; j++) {
          c.fillStyle = j % 5 ? '#dfdeffaa' : '#fff2b5';
          c.fillRect(rand() * w, rand() * h * 0.184, 1.5, 1.5);
        }
      }
      if (key === 'a' && (night || sunset)) {
        c.save();
        c.scale(w / 1056, h / 704);
        const x = 0.61 * 1056,
          y = 0.153 * 704;
        const halo = c.createRadialGradient(x, y, 0, x, y, 83);
        halo.addColorStop(0, '#ffea9eba');
        halo.addColorStop(1, '#ffe6aa00');
        c.fillStyle = halo;
        c.fillRect(x - 85, y - 85, 170, 170);
        c.fillStyle = night ? '#fffada' : '#fff9b0';
        c.beginPath();
        c.arc(x, y, night ? 16 : 23, 0, tau);
        c.fill();
        c.restore();
      }
      if (key === 'a') {
        c.save();
        c.scale(1, h / 704);
        for (const y of [480, 489]) {
          c.fillStyle = '#351a2677';
          c.fillRect(0, y, w, 2);
          c.fillStyle = '#fbd7a580';
          c.fillRect(0, y, w, 1);
        }
        c.restore();
      }
      if (i > 0) {
        c.globalCompositeOperation = 'destination-in';
        const seam = c.createLinearGradient(0, 0, w * overlap, 0);
        seam.addColorStop(0, '#0000');
        seam.addColorStop(1, '#000');
        c.fillStyle = seam;
        c.fillRect(0, 0, w, h);
      }
    });
    const panorama = panel(canvas, 1, 1);
    panorama.geometry.dispose();
    panorama.geometry = new PlaneGeometry(1, 1, 112, 56);
    const { position, uv } = panorama.geometry.attributes;
    const pos = new Vector3();
    for (let j = 0; j < position.count; j++) {
      const v = 1 - uv.getY(j);
      xyz(angle(uv.getX(j), i - 1), v, depth(v) - i * 0.25, pos);
      position.setXYZ(j, pos.x, pos.y, pos.z);
    }
    if (i > 0) {
      panorama.material.transparent = true;
      panorama.material.alphaTest = 0;
    }
    panorama.renderOrder = -5 + i;
    scene.add(panorama);
  }
  const place = (key: string, a: number, v: number, d: number, w: number) => {
    const obj = paper.place(scene, key, 0, 0, 0, w * d);
    xyz(a, v, d, obj.position);
    obj.rotation.y = -a;
    return obj;
  };
  for (const side of [-1, 1]) {
    for (let i = -2; i <= 2; i++) {
      place('fir', (side * arc) / 2 + i * 0.054, 0.69 + Math.abs(i) * 0.073, 21 + i, 0.229);
    }
    for (let i = 0; i < 10; i++) {
      place(i % 3 ? 'fir' : 'maple', side * (0.26 + 0.22 * i), 0.973 + rand() * 0.08, 8 + rand() * 6, 0.36);
    }
  }
  const tram = place('train', 0, 0.66, 34, 0.098);
  const visitor = art.image('visitor');
  const person = place('visitor', angle(390 / 1056), 410 / 704, 43, 0.03 * visitor.width / visitor.height);
  const cloud = panel(
    draw(40, 40, (c) => {
      const g = c.createRadialGradient(20, 20, 0, 20, 20, 20);
      g.addColorStop(0, '#fff6e6');
      g.addColorStop(1, '#f4e9de00');
      c.fillStyle = g;
      c.fillRect(0, 0, 40, 40);
    }),
    1,
    1,
  );
  const wisps = Array.from({ length: 10 }, (_, i) => {
    const dot = i ? cloud.clone() : cloud;
    if (i) dot.material = cloud.material.clone();
    // Wisps fade continuously. Material.clone drops the cutout shader hook.
    dot.material.onBeforeCompile = cloud.material.onBeforeCompile;
    dot.material.alphaToCoverage = false;
    dot.material.transparent = true;
    dot.material.depthWrite = false;
    dot.material.alphaTest = 0;
    scene.add(dot);
    return dot;
  });
  const snowGeo = new BufferGeometry();
  const flakes = new Float32Array(1350 * 3);
  const point = new Vector3();
  for (let i = 0; i < flakes.length; i += 3) {
    xyz((rand() - 0.5) * arc * 3, rand() * 1.45 - 0.2, 4 + rand() * 16, point).toArray(flakes, i);
  }
  snowGeo.setAttribute('position', new Float32BufferAttribute(flakes, 3));
  const round = flake();
  const snow = new Points(
    snowGeo,
    new PointsMaterial({ map: round, color: 0xfff9f3, transparent: true, opacity: 0.75, size: 0.05, depthWrite: false }),
  );
  scene.add(snow);
  snow.visible = SNOW;
  const query = params();
  if (import.meta.env.DEV) {
    kit.yaw = -Number(query.get('angle') || 0);
    kit.pitch = Number(query.get('tilt') || 0);
    kit.zoom = Math.min(kit.zoomMax, Math.max(1, Number(query.get('zoom') || 1)));
  }
  scene.background = new Color(colors[0]);
  const dir = new Vector3();
  let elapsed = 0;
  return {
    update(_: number, dt: number) {
      elapsed += dt * kit.motion;
      const z = kit.zoom;
      const aperture = 0.53 / z;
      camera.fov = (360 / Math.PI) * Math.atan(aperture * Math.max(1, 1 / camera.aspect));
      camera.updateProjectionMatrix();
      kit.pitch = clamp(kit.pitch, 0.516 - Math.atan(aperture * 0.94));
      kit.yaw = clamp(kit.yaw, arc * 1.46 - Math.atan(aperture));
      camera.rotation.set(kit.pitch, kit.yaw, 0, 'YXZ');
      camera.position.copy(camera.getWorldDirection(dir)).multiplyScalar((1 - 1 / z) * 1.9);
      const a = angle(1 - ((elapsed / 22 + 0.36) % 1));
      xyz(a, 0.667, 34, tram.position);
      tram.rotation.y = -a;
      person.rotation.y = -angle(390 / 1056) + Math.sin(elapsed * 1.1) * 0.14;
      wisps.forEach((dot, i) => {
        const t = (elapsed * 0.34 + i / 10) % 1;
        const a = angle(674 / 1056) + t * t * 0.053 + Math.sin(t * 9 + elapsed) * 0.006;
        xyz(a, 377 / 704 - t * 0.125, 41, dot.position);
        dot.scale.setScalar(0.54 + t * 1.6);
        dot.material.opacity = (1 - t) * 0.88;
        dot.rotation.y = -a;
      });
      if (snow.visible) {
        const points = snowGeo.attributes.position;
        for (let i = 0; i < points.count; i++) {
          const y = points.getY(i) - dt * (0.52 + (i % 9) * 0.08) * kit.motion;
          points.setY(i, y < -12 ? 12 : y);
        }
        points.needsUpdate = true;
        snow.rotation.y = Math.sin(elapsed * 0.32) * 0.03;
      }
    },
    dispose() {
      round.dispose();
      paper.dispose();
    },
  };
}
