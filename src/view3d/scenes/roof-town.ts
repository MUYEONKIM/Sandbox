import {
  BufferGeometry, CanvasTexture, CircleGeometry, Color, DoubleSide, Float32BufferAttribute, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial,
  PlaneGeometry, SRGBColorSpace, ShaderMaterial, Vector3 as V,
} from 'three';
import { SNOW } from '../../game/season';
import { atlas, canvas } from '../kit/art';
import { cutout, cutoutPaint, gritMap, RIPPLE } from '../kit/clear';
import { gold, iron, loadGrain, Model, seed, tau, type Pattern } from '../kit/model';
import type { Kit } from '../viewer';
import { cutouts, sheet, windows } from './city-art';
import { bulbs, lamps } from './lamps';
import { seatmate } from './seatmate';

/**
 * 백화점 옥상과 그 둘레의 시내. 한 칸이 1이고 (0, 0, 0)은 회전목마 한가운데, x와 z는 맵의 x와 y다.
 * 옥상의 자리는 game/rooms/store.ts의 down_roof와 같다. 먼 시내는 전망대와 주택가 망원경의 그림을 이어 쓴다.
 */
const CENTER = [16, 15] as const;
export const STREET = -17;
/** 시계탑이 선 곳 */
export const CLOCK = [30, 59] as const;
const town = sheet('river-boat', 'row shops spire', {
  ...Object.fromEntries(['clock', 'shell', 'tea', 'gazebo', 'bench', 'swing'].map((key) => [key, 'view3d/roof/' + key + '.webp'])),
  peaks: 'view3d/homes-scope/town-b.avif', homes: 'view3d/homes-scope/town-a.avif', river: 'view3d/city-scope/n.avif', park: 'view3d/homes-scope/town-c.avif',
  trees: 'view3d/trees.webp', streets: 'view3d/fair/streets.webp', props: 'view3d/fair/props.webp', guests: 'view3d/fair/guests.webp',
});
const blank = atlas([]);
export const load = async () => { await Promise.all([town.load(), loadGrain()]); };

/** 방 안쪽 칸을 이 장면의 자리로 */
const cell = (x: number, y: number) => [x - CENTER[0], y - CENTER[1]] as const;

/** 바닥: 돌판, 잔디밭, 나무 마루, 자갈길, 연못. 저마다 그린 무늬를 입은 납작한 판이다. */
function floor(m: Model, rand: () => number) {
  const slab = (color: number, x: number, y: number, w: number, h: number, up: number, pattern: Pattern) => {
    const [u, v] = cell(x + w / 2, y + h / 2);
    m.box(color, u, up - 0.1, v, w, 0.2, h, 0, false, pattern);
  };
  slab(0x8f7f6a, 0, 0, 32, 28, 0, 'stone');
  const stone = [0xd8cbb6, 0xcdbfa8, 0xe2d6c2, 0xd3c5ae];
  for (let y = 0; y < 28; y += 2) for (let x = 0; x < 32; x += 2) slab(stone[Math.floor(rand() * 4)], x + 0.025, y + 0.025, 1.95, 1.95, 0.02, 'stone');
  for (const [x, y, w, h] of [[0, 0, 12, 10], [0, 12, 9, 16], [23, 10, 9, 12]]) {
    slab(0xe5d8bf, x, y, w, h, 0.05, 'stone');
    slab(SNOW ? 0x8fb072 : 0x7ba653, x + 0.14, y + 0.14, w - 0.28, h - 0.28, 0.08, 'grass');
  }
  for (const [x, y, w, h] of [[13, 0, 14, 8], [9, 22, 10, 6]]) {
    slab(0x5d3f2b, x, y, w, h, 0.04, 'wood');
    for (let i = 0; i < h * 2; i++) for (let k = -1, at = -rand() * 3; at < w; k++) {
      const long = 2.6 + rand() * 1.6, a = Math.max(0, at), b = Math.min(w, at + long);
      if (b > a + 0.05) slab([0xb07f54, 0xa4744b, 0xbb8b5e][(i + k + 3) % 3], x + a + 0.015, y + i / 2 + 0.015, b - a - 0.03, 0.47, 0.09, 'wood');
      at += long;
    }
  }
  slab(0xe4d3ad, 2, 13, 4, 15, 0.1, 'brick');
  const disc = (color: number, x: number, y: number, r: number, up: number, pattern: Pattern, deep = r) => {
    const [u, v] = cell(x, y);
    m.add('tube', color, new V(u, up - 0.1, v), r * 2, 0.2, deep * 2, undefined, false, pattern);
  };
  disc(0xd9c9a8, 5.5, 5, 3.9, 0.16, 'stone', 3.36);
  disc(0x8d785c, 16, 15, 6, 0.06, 'stone'); disc(0xeadfc8, 16, 15, 5.8, 0.09, 'stone'); disc(0xa68f70, 16, 15, 4.9, 0.11, 'stone'); disc(0xf0e6d2, 16, 15, 4.7, 0.13, 'stone');
}

/** 불 켜진 창과 등만 남기고 어둡게 한다. 크림색 벽은 창보다 덜 노랗다 */
function lamplit(image: HTMLImageElement) {
  const c = canvas(image.width, image.height);
  c.drawImage(image, 0, 0);
  const all = c.getImageData(0, 0, image.width, image.height), p = all.data;
  for (let i = 0; i < p.length; i += 4) {
    const lit = p[i] > 180 && p[i + 1] > 112 && p[i] - p[i + 1] < 92 ? Math.min(1, Math.max(0, (p[i] - p[i + 2] - 108) / 36)) : 0;
    [0.3, 0.34, 0.6].forEach((k, j) => { p[i + j] *= k + (1 - k) * lit; });
  }
  c.putImageData(all, 0, 0);
  return c.canvas;
}

/** 네 방향을 이은 먼 시내와 하늘. 옥상에서는 먼 쪽만 보이므로 그림의 위쪽만 쓴다. 한 장이 90도이고 오른쪽 끝에 다음 그림을 겹쳐 잇는다. */
const SIDES = ['peaks', 'homes', 'river', 'park'];
const FAR = 200, WIDE = 1408, BODY = 430, UP = 330, SKYLINE = 0.222;
function panorama(kit: Kit, rand: () => number) {
  const tint = kit.night ? ['#0e1d49', '#575896', '#655881'] : kit.phase === 'sunset' ? ['#ed80a9', '#ffd19e', '#ff9472'] : kit.phase === 'dawn' ? ['#535996', '#d6c4ee', '#888fc0'] : undefined;
  const above = kit.night ? '#050b28' : kit.phase === 'sunset' ? '#804e92' : kit.phase === 'dawn' ? '#383c89' : '#348ad6';
  const lap = 76;
  return SIDES.map((name, i) => {
    const c = canvas(WIDE, UP + BODY);
    const lay = (key: string, x: number) => {
      const image = town.image(key), k = (WIDE + lap) / image.width;
      // 그림마다 다른 하늘 높이를 맞춘다: 지평선이 모두 같은 줄에 온다
      c.drawImage(image, x, UP, WIDE + lap, image.height * k);
    };
    lay(name, -lap);
    c.save();
    const next = canvas(lap, BODY), image = town.image(SIDES[(i + 1) % 4]), k = (WIDE + lap) / image.width;
    next.drawImage(image, 0, 0, WIDE + lap, image.height * k);
    next.globalCompositeOperation = 'destination-in';
    const seam = next.createLinearGradient(0, 0, lap, 0);
    seam.addColorStop(0, '#0000'); seam.addColorStop(1, '#000');
    next.fillStyle = seam; next.fillRect(0, 0, lap, BODY);
    c.drawImage(next.canvas, WIDE - lap, UP);
    c.restore();
    if (tint) {
      const pixels = c.getImageData(0, UP, WIDE, BODY), light = c.createLinearGradient(0, UP, 0, UP + BODY);
      tint.forEach((color, j) => light.addColorStop([0, 0.5, 1][j], color));
      c.globalCompositeOperation = 'multiply'; c.fillStyle = light; c.fillRect(0, UP, WIDE, BODY);
      c.globalCompositeOperation = 'source-over';
      if (kit.night || kit.phase === 'dawn') {
        const lit = canvas(WIDE, BODY);
        windows(lit, pixels.data, rand, kit.phase === 'dawn');
        c.drawImage(lit.canvas, 0, UP);
      }
    }
    // 그림 위로 하늘을 잇고, 맨 위는 하늘 상자에 스며들게 한다
    const [r, g, b] = c.getImageData(WIDE / 2, UP + 2, 1, 1).data, sky = c.createLinearGradient(0, 0, 0, UP + 46);
    sky.addColorStop(0, above); sky.addColorStop(UP / (UP + 46), `rgb(${r} ${g} ${b})`); sky.addColorStop(1, `rgba(${r},${g},${b},0)`);
    c.fillStyle = sky; c.fillRect(0, 0, WIDE, UP + 46);
    c.globalCompositeOperation = 'destination-in';
    const veil = c.createLinearGradient(0, 0, 0, UP);
    veil.addColorStop(0, '#0000'); veil.addColorStop(0.75, '#000');
    c.fillStyle = veil; c.fillRect(0, 0, WIDE, UP + BODY);
    return c.canvas;
  });
}

/** inClock: 시계탑 안에서 보는 중이면 탑을 그리지 않는다 */
export function roofTown(kit: Kit, material: ShaderMaterial, inClock = false) {
  const { scene } = kit;
  // 시계탑에서 보면 하늘 상자의 모서리가 기본 거리(320)보다 멀다
  kit.camera.far = 640;
  if (kit.night) {
    material.uniforms.shade.value.setRGB(0.2, 0.26, 0.49);
    material.uniforms.sun.value.setRGB(0.58, 0.42, 0.36);
  } else if (!kit.phase || kit.phase === 'morning') material.uniforms.shade.value.setRGB(0.82, 0.76, 0.72);
  const glow = kit.night || kit.phase === 'sunset' || kit.phase === 'dawn';
  const m = new Model(material), rand = seed(411);
  m.add('sky', 0xffffff, new V(0, 0, 0), 420, 420, 420);
  const stuff: { dispose(): void }[] = [];
  const texture = (image: HTMLCanvasElement | HTMLImageElement) => {
    const map = cutout(new CanvasTexture(image as HTMLCanvasElement));
    map.colorSpace = SRGBColorSpace;
    map.anisotropy = 8; // 비스듬히 보이는 벽이 세로로 뭉개지지 않게
    stuff.push(map);
    return map;
  };

  const tone = kit.night ? 0x7d84c0 : kit.phase === 'sunset' ? 0xffc496 : kit.phase === 'dawn' ? 0xb6bee0 : 0xffffff;

  // 먼 시내: 산은 +x-z, 시계탑 쪽(동)은 +x+z, 강 쪽은 -x+z, 큰길은 -x-z를 본다
  panorama(kit, rand).forEach((image, i) => {
    const plane = new PlaneGeometry(1, 1, 24, 1), { position, uv } = plane.attributes, size = FAR * tau / 4 / WIDE;
    for (let n = 0; n < position.count; n++) {
      const a = tau / 4 * (i + uv.getX(n)), y = 5 + (uv.getY(n) * (UP + BODY) - BODY + SKYLINE * WIDE / 1.47) * size;
      position.setXYZ(n, Math.sin(a) * FAR, y, -Math.cos(a) * FAR);
    }
    const side = new Mesh(plane, cutoutPaint({ map: texture(image), transparent: true, depthWrite: false, alphaTest: 0, alphaToCoverage: false, side: DoubleSide }));
    side.renderOrder = 11; // 하늘 상자(10) 위에
    side.frustumCulled = false;
    scene.add(side);
  });

  // 길과 큰길
  m.box(SNOW ? 0x8b98a8 : 0x8f8c88, 0, STREET - 0.5, 0, 420, 1, 420, 0, false, SNOW ? 'snow' : 'stone');
  const quads: Record<'row' | 'shops' | 'spire' | 'clock', { at: number[]; uv: number[] }> = { clock: { at: [], uv: [] }, row: { at: [], uv: [] }, shops: { at: [], uv: [] }, spire: { at: [], uv: [] } };
  /** 세운 그림 한 장: (x, z)는 아래 변의 가운데, a는 보는 쪽 */
  function wall(kind: keyof typeof quads, x: number, z: number, w: number, h: number, a: number, y = STREET) {
    const dx = Math.cos(a) * w / 2, dz = -Math.sin(a) * w / 2;
    const p = [[x - dx, y, z - dz], [x + dx, y, z + dz], [x + dx, y + h, z + dz], [x - dx, y + h, z - dz]], t = [[0, 0], [1, 0], [1, 1], [0, 1]];
    for (const i of [0, 1, 2, 0, 2, 3]) { quads[kind].at.push(...p[i]); quads[kind].uv.push(...t[i]); }
  }
  const shades = new InstancedMesh(new CircleGeometry(1, 20).rotateX(-Math.PI / 2), new MeshBasicMaterial({ color: 0x2b1a26, transparent: true, depthWrite: false, opacity: 0.26 }), 120);
  shades.count = 0;
  scene.add(shades);
  const shade = (x: number, z: number, w: number, d: number) => shades.setMatrixAt(shades.count++, new Matrix4().makeScale(w, 1, d).setPosition(x + w * 0.1, 0.135, z));
  const slate = [0x33466e, 0x2f5b60, 0x8c3f38, 0x3a3f4e];
  const lights: number[] = [], sizes: number[] = [];
  const greens: [number, number][] = [];
  for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) {
    if ((!i && !j) || (i === 1 && j === 1)) continue;
    const x = i * 46 + (rand() - 0.5) * 3, z = j * 43 + (rand() - 0.5) * 3, far = Math.hypot(x, z);
    if (far > 152) continue;
    if (i === 2 && j === -1) { wall('spire', x, z, 34, 34, Math.PI / 2 - Math.atan2(-z, -x)); continue; }
    const kind = rand() > 0.5 ? 'row' : 'shops';
    const w = kind === 'row' ? 32 : 28, d = 24, h = w * town.image(kind).height / town.image(kind).width;
    wall(kind, x, z + d / 2, w, h, 0); wall(kind, x, z - d / 2, w, h, Math.PI);
    wall(kind, x + w / 2, z, d, h, Math.PI / 2); wall(kind, x - w / 2, z, d, h, -Math.PI / 2);
    const roof = slate[Math.floor(rand() * 4)], base = STREET + h * 0.6;
    for (let k = 0; k < 4; k++) m.box(roof, x, base + k * 1.15, z, w - 0.7 - k * 2.1, 1.2, d - 0.7 - k * 2.1, 0, false, 'slab');
    m.box(SNOW ? 0xb4c2d4 : 0x7c818a, x, base + 4.2, z, w - 7.2, 0.3, d - 7.2, 0, false, SNOW ? 'snow' : 'stone');
    m.box(0xa84c3c, x + 6 - rand() * 12, base + 5.2, z + 3, 1.8, 3.4, 1.8, 0, false, 'slab');
    if (far < 90) {
      for (let u = -13; u <= 13; u += 6.5) greens.push([x - 19.5, z + u], [x + 19.5, z + u], [x + u, z - 16.5]);
      for (const dx of [-11, 0, 11]) {
        m.post(iron, x + dx, STREET + 1.8, z + 17, 0.18, 3.6);
        m.ball(glow ? 0xffe39a : 0xffe4b1, x + dx, STREET + 3.8, z + 17, 0.7, glow);
        lights.push(x + dx, STREET + 3.8, z + 17); sizes.push(1.7);
      }
    }
  }
  if (!inClock) wall('clock', CLOCK[0], CLOCK[1], 18.4, 36.6, Math.atan2(-CLOCK[0], -CLOCK[1]));
  for (const [kind, { at, uv }] of Object.entries(quads)) {
    if (!at.length) continue;
    const geo = new BufferGeometry();
    geo.setAttribute('position', new Float32BufferAttribute(at, 3));
    geo.setAttribute('uv', new Float32BufferAttribute(uv, 2));
    const front = new Mesh(geo, cutoutPaint({ map: texture(kit.night ? lamplit(town.image(kind)) : town.image(kind)), color: new Color(kit.night ? 0xffffff : tone), side: DoubleSide }));
    front.renderOrder = 2;
    scene.add(front);
  }

  // 옥상 바닥과 바깥벽
  const [x0, z0] = cell(0, 0), [x1, z1] = cell(32, 28);
  floor(m, rand);
  const time = { value: 0 };
  const pool = new Mesh(new CircleGeometry(1, 48), new ShaderMaterial({
    uniforms: { grit: { value: gritMap() }, time, dusk: { value: kit.night ? 1 : glow ? 0.5 : 0 } },
    vertexShader: 'varying vec2 at;void main(){vec4 p=modelMatrix*vec4(position,1.);at=p.xz;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader: `varying vec2 at;uniform float dusk;uniform float time;${RIPPLE}
      void main(){vec2 r=ripples(at*1.4,time);gl_FragColor=vec4(mix(mix(vec3(.11,.45,.52),vec3(.29,.70,.72),r.x),mix(vec3(.05,.15,.27),vec3(.13,.30,.42),r.x),dusk)+r.y*mix(vec3(.36,.38,.33),vec3(.34,.27,.18),dusk),1.);}`,
  }));
  stuff.push(pool.material.uniforms.grit.value);
  pool.rotation.x = -Math.PI / 2;
  pool.scale.set(3.4, 2.92, 1);
  pool.position.set(cell(5.5, 5)[0], 0.18, cell(5.5, 5)[1]);
  scene.add(pool);
  m.box(0xe8dac0, (x0 + x1) / 2, -9.1, (z0 + z1) / 2, 32.6, 18, 28.6, 0, false, 'stone');
  m.box(gold, (x0 + x1) / 2, -0.25, (z0 + z1) / 2, 33, 0.3, 29);
  // 바깥벽의 창과 아래층 차양
  for (let k = 0; k < 4; k++) {
    const side = k % 2 === 0, long = side ? 32 : 28, sign = k < 2 ? 1 : -1;
    for (let u = 1.5; u < long; u += 2.4) for (const y of [-3.2, -7.2, -11.2]) {
      const x = side ? x0 + u : sign * 16.34 + (x0 + x1) / 2, z = side ? sign * 14.34 + (z0 + z1) / 2 : z0 + u;
      m.box(0xb98a48, x, y, z, side ? 1.3 : 0.1, 2.3, side ? 0.1 : 1.3);
      m.box(glow ? 0xffd27a : 0xf2cf84, x, y, z, side ? 1 : 0.16, 2, side ? 0.16 : 1, 0, glow);
    }
    m.box(0xb83a34, side ? (x0 + x1) / 2 : sign * 16.9, -13.4, side ? sign * 14.9 + (z0 + z1) / 2 : (z0 + z1) / 2, side ? 32 : 1.4, 0.4, side ? 1.4 : 28, 0, false, 'cloth');
  }
  // 돌난간
  for (const [ax, az, bx, bz] of [[x0, z0, x1, z0], [x0, z1, x1, z1], [x0, z0, x0, z1], [x1, z0, x1, z1]]) {
    const long = Math.hypot(bx - ax, bz - az), mx = (ax + bx) / 2, mz = (az + bz) / 2, along = bx !== ax;
    for (const [y, h, d, color] of [[0.12, 0.24, 0.5, 0xd6c3a0], [1.12, 0.2, 0.52, 0xf6ead2]] as const) m.box(color, mx, y, mz, along ? long + 0.5 : d, h, along ? d : long + 0.5, 0, false, 'stone');
    for (let t = 0; t <= long; t += 0.5) {
      const x = ax + (bx - ax) * t / long, z = az + (bz - az) * t / long;
      if (t % 4 === 0) {
        m.box(0xf0e2c6, x, 0.72, z, 0.6, 1.44, 0.6, 0, false, 'slab');
        m.ball(gold, x, 1.62, z, 0.42);
        if (SNOW) m.box(0xf6faff, x, 1.47, z, 0.62, 0.08, 0.62);
      } else m.post(0xefe0c4, x, 0.62, z, 0.2, 0.84);
    }
  }
  // 엘리베이터 집
  const [lx, lz] = cell(30, 0.7);
  m.box(0xf0e4ca, lx, 1.5, lz, 2, 3, 1.2, 0, false, 'slab'); m.box(gold, lx, 1.2, lz + 0.62, 1.2, 2.3, 0.08); m.box(0xb98a48, lx, 1.2, lz + 0.66, 1.04, 2.14, 0.06); m.box(0xf6ead2, lx, 3.1, lz, 2.3, 0.3, 1.5, 0, false, 'stone');
  // 돌다리와 망원경
  const [bx, bz] = cell(5.5, 5);
  for (let k = -4; k <= 4; k++) m.box(0x9c6238, bx + k * 0.4, 0.6 - k * k * 0.03, bz, 0.38, 0.16, 1.5, 0, false, 'wood');
  for (const s of [-0.75, 0.75]) for (let k = -4; k < 4; k++) m.beam(0x7c4526, new V(bx + k * 0.4, 1.2 - k * k * 0.03, bz + s), new V(bx + (k + 1) * 0.4, 1.2 - (k + 1) * (k + 1) * 0.03, bz + s), 0.09);
  for (const [tx, tz] of [cell(30, 16), cell(2, 10)]) {
    m.post(0xd8dce8, tx, 0.25, tz, 1.5, 0.5); m.post(gold, tx, 0.9, tz, 0.24, 1); m.beam(0xc98a38, new V(tx + 0.7, 1.2, tz + 0.1), new V(tx - 0.9, 2, tz - 0.1), 0.3); m.beam(gold, new V(tx - 0.7, 1.9, tz - 0.08), new V(tx - 1, 2.05, tz - 0.12), 0.4);
  }
  // 그림 한 장으로 선 것: 음악대, 온실 찻집, 정자. 회전목마 쪽을 본다
  const paper = cutouts(kit, town.image);
  stuff.push(paper);
  const stand = (key: string, x: number, y: number, w: number) => {
    const [u, v] = cell(x, y), image = town.image(key), h = w * image.height / image.width;
    paper.place(scene, key, u, h / 2 + 0.06, v, w, h, Math.atan2(-u, -v));
    shade(u, v, w * 0.46, w * 0.16);
  };
  stand('shell', 13.5, 25.2, 6.4); stand('tea', 19, 2.4, 5); stand('gazebo', 4, 25, 4.6);
  // 나무와 꽃, 등
  // 한 장(1024px)에 쓰는 것만 모은다: [그림, 원본의 칸, 놓을 자리(4×4), 크기]
  const page = canvas(1024, 1024), GRID: Record<string, number> = { trees: 512, streets: 176, props: 204 };
  const spots: [number, number, number][] = [];
  for (const [key, id, u, v, size] of [
    ['trees', 4, 0, 0, 2], ['trees', 0, 2, 0, 2], ['trees', 13, 0, 2, 1], ['trees', 6, 1, 2, 1], ['streets', 0, 2, 2, 1], ['streets', 9, 3, 2, 1],
    ['props', 8, 0, 3, 1], ['props', 1, 1, 3, 1], ['props', 0, 2, 3, 1], ['props', 4, 3, 3, 1],
  ] as const) {
    const image = town.image(key), w = GRID[key], h = key === 'streets' ? 224 : w;
    page.drawImage(image, id % 4 * w, (id >> 2) * h, w, h, u * 256 + 3, v * 256 + 3, size * 256 - 6, size * 256 - 6);
    spots.push([u, v, size]);
  }
  const growth = blank.build(kit, material, 760, page);
  const crowd = canvas(town.image('guests').width, town.image('guests').height);
  crowd.drawImage(town.image('guests'), 0, 0);
  const people = blank.build(kit, material, 90, crowd);
  stuff.push(growth, people);
  const [WILLOW, FIR, ROSE, MAPLE, LAMP, TABLE, TOPIARY, ROSES, GOLDS, STALL] = spots;
  const plant = (kind: typeof WILLOW, x: number, y: number, z: number, w: number, h: number) => growth.region(...kind, x, y, z, w, h);
  const put = (kind: typeof WILLOW, x: number, y: number, w: number, h: number) => { const [u, v] = cell(x, y); plant(kind, u, 0.07, v, w, h); shade(u, v, w * 0.4, w * 0.17); };
  for (const y of [12, 15, 18, 21]) for (const x of [0, 1, 6, 7]) put(ROSE, x + 0.5, y + 0.5, 1.6, 1.5);
  for (const y of [13, 19, 25]) for (const x of [0, 7]) put(TOPIARY, x + 0.5, y + 0.5, 1.5, 1.5);
  for (const [x, y] of [[9, 0], [10, 0], [0, 5], [0, 8], [9, 13], [9, 16]]) put(ROSES, x + 0.5, y + 0.5, 1.5, 1.5);
  for (const [x, y] of [[9, 11], [22, 11], [9, 18], [22, 18]]) {
    put(LAMP, x + 0.5, y + 0.5, 2.7, 3.9);
    const [u, v] = cell(x + 0.5, y + 0.5);
    lights.push(u, 3.2, v); sizes.push(1.3);
  }
  for (const [x, y] of [[14, 3], [15, 6], [22, 4], [25, 6], [24, 2], [23, 27], [27, 26]]) put(TABLE, x + 0.5, y + 0.5, 2.3, 2.3);
  put(WILLOW, 1.5, 1.5, 6.2, 6.2);
  for (const [x, y] of [[12, 0], [31, 8], [31, 22], [31, 27], [8, 27]]) put(FIR, x + 0.5, y + 0.5, 2.1, 2.9);
  for (const [x, y] of [[10, 9], [21, 9], [10, 20], [21, 20], [23, 21], [28, 21], [24, 27], [28, 27], [17, 27], [31, 20], [19, 27]]) put(GOLDS, x + 0.5, y + 0.5, 1.4, 1.4);
  for (const [x, y] of [[13, 0], [25, 0]]) put(ROSES, x + 0.5, y + 0.5, 1.5, 1.5);
  // 의자와 그네는 회전목마를 보고 선다
  const seats = (key: string, w: number, list: number[][]) => {
    for (const [x, y] of list) stand(key, x, y, w);
  };
  seats('swing', 2.3, [[26, 12.5], [29, 12.5]]);
  seats('bench', 2.2, [[13.5, 9.5], [18.5, 9.5], [10.5, 3.5], [10.5, 6.5]]);
  const guests = [[11.5, 14, 0], [21, 19.5, 2], [25, 11.4, 4], [17, 7.6, 1], [4, 19, 3]].map(([x, y, k]) => {
    const [u, v] = cell(x, y);
    return { index: people.place(k * 3, u, 0.07, v, 0.95, 1.75), u, k };
  });
  // 길가와 시계탑 광장의 나무, 수레, 사람
  for (const [x, z] of greens) if (Math.abs(x) > 19 || Math.abs(z) > 17) plant((x + z) % 3 > 1 ? MAPLE : FIR, x, STREET, z, 4.6, 5.6);
  for (let k = 0; k < 14; k++) {
    const a = k * tau / 14, x = CLOCK[0] + Math.sin(a) * 15, z = CLOCK[1] - 6 + Math.cos(a) * 11;
    plant(k % 7 === 3 ? STALL : FIR, x, STREET, z, 4.6, k % 7 === 3 ? 4.6 : 5.6);
  }
  for (let k = 0; k < 46; k++) people.place(k % 16, (rand() - 0.5) * 130, STREET, 22 + (rand() > 0.5 ? 0 : -44) + rand() * 5, 1.15, 2);
  for (let k = 0; k < 14; k++) people.place((k * 5) % 16, CLOCK[0] - 14 + rand() * 28, STREET, CLOCK[1] - 14 + rand() * 9, 1.15, 2);
  // 줄전구: 회전목마 둘레의 기둥과 나무 사이
  const posts = [[9.5, 11.5], [13.5, 8.6], [18.5, 8.6], [22.5, 11.5], [22.5, 18.5], [18.5, 21.4], [13.5, 21.4], [9.5, 18.5]];
  posts.forEach(([x, y], i) => {
    const [u, v] = posts[(i + 1) % posts.length], a = cell(x, y), b = cell(u, v), n = 13;
    for (let k = 0; k < n; k++) {
      const t = k / n, at = (s: number) => new V(a[0] + (b[0] - a[0]) * s, 3.7 - 2.6 * s * (1 - s), a[1] + (b[1] - a[1]) * s);
      m.beam(iron, at(t), at((k + 1) / n), 0.035);
      const p = at(t + 0.5 / n);
      m.ball(glow ? 0xffe9a8 : 0xfff3cf, p.x, p.y - 0.1, p.z, 0.14, true);
    }
    m.post(0x7a4a30, a[0], 1.85, a[1], 0.1, 3.7);
  });
  if (kit.night) for (let i = 0; i < 240; i++) {
    const a = rand() * tau, y = 30 + rand() * 120;
    m.ball(0xe8eeff, Math.sin(a) * 160, y, Math.cos(a) * 160, 0.25 + rand() * 0.4, true);
  }
  // 보는 자리에서 가까운 것부터 그린다
  const body = m.group(false, inClock ? new V(CLOCK[0], 16, CLOCK[1]) : new V(0, 2, 0));
  for (const mesh of body.children) mesh.renderOrder ||= 1; // 회전목마에 가린 자리는 셈하지 않게 그 뒤에 그린다
  scene.add(body);
  const twinkle = glow ? lamps(body) : undefined;
  if (glow) scene.add(bulbs(lights, sizes));
  const mate = seatmate(kit);
  return {
    update(t: number) {
      twinkle?.(t);
      for (const { index, u, k } of guests) people.cards.instanceMatrix.array[index * 16 + 12] = u + Math.sin(t * 0.22 + k) * 1.6;
      people.cards.instanceMatrix.needsUpdate = true;
      time.value = t;
      mate?.();
    },
    dispose() { for (const s of stuff) s.dispose(); },
  };
}
