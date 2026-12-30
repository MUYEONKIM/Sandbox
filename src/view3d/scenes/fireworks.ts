import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, Points, PointsMaterial } from 'three';
import type { Kit } from '../viewer';

const colors = [0xffbd4c, 0xf96f86, 0x6de9ec, 0xffefa6, 0xd6a3ff, 0x88ffad].map(c => new Color(c));
const gold = new Color(0xffe89c), white = new Color(0xfff9cf);

// 맵의 Fireworks와 같은 발사 시각, 색, 쉬는 간격. 3분을 지나가는 탑승에만 만든다.
export function fireworks(kit: Kit, offset?: readonly [number, number, number]) {
  if (kit.start === undefined) return;
  const start = (kit.start + 9 * 3600000) % 86400000 - 21 * 3600000;
  if (start >= 180000 || start + kit.ms <= 0) return;
  const count = 6 * 48 * 4;
  const positions = new BufferAttribute(new Float32Array(count * 3), 3);
  const tints = new BufferAttribute(new Float32Array(count * 3), 3);
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', positions);
  geometry.setAttribute('color', tints);
  const sparks = new Points(geometry, new PointsMaterial({
    size: .52, vertexColors: true, transparent: true, depthWrite: false, blending: AdditiveBlending,
  }));
  sparks.frustumCulled = false;
  if (offset) sparks.position.set(...offset);
  kit.scene.add(sparks);
  let index = 0;
  function dot(x: number, y: number, z: number, color: Color, alpha: number) {
    positions.setXYZ(index, x, y, z);
    tints.setXYZ(index++, color.r * alpha, color.g * alpha, color.b * alpha);
  }
  return () => {
    const ms = start + performance.now() - kit.since;
    sparks.visible = ms >= 0 && ms < 180000;
    if (!sparks.visible) return;
    index = 0;
    for (let n = Math.floor(ms / 500); n >= 0 && ms - n * 500 < 3000; n--) {
      if (n * 500 > 177000 || n % 13 === 9 || n % 13 === 10) continue;
      const age = ms - n * 500;
      const x = 50 + (n * 137 % 325 - 162) / 16;
      const y = 21 - (n * 67 % 89 - 30) / 19.6;
      const z = 38 + n % 5 - 2;
      if (age < 650) {
        for (let j = 0; j < 9; j++) {
          const u = Math.max(0, (age - 14 * j) / 650);
          dot(50 + (x - 50) * u, 6 + (y - 6) * u, z, gold, 1 - j * .1);
        }
        continue;
      }
      const t = (age - 650) / 2350;
      const radius = (56 + n % 4 * 11) / 19.6 * (1 - (1 - t) ** 4);
      const color = colors[n % colors.length];
      for (let j = 0; j < 48; j++) {
        const a = j * Math.PI / 16 + n + t * .2;
        const phi = j < 32 ? n * 2.4 : n * 2.4 + Math.PI / 2;
        const dx = Math.cos(a) * Math.cos(phi), dz = Math.cos(a) * Math.sin(phi), dy = Math.sin(a);
        const r = j < 32 ? radius : radius * .55;
        const shine = (1 - t * t) * (.8 + .2 * Math.sin(j + age / 50));
        for (let k = 0; k < 4; k++) {
          const len = r - Math.min(r, .87 * (1 - t)) * k / 3;
          dot(x + dx * len, y + dy * len - 3.57 * t * t + .13 * k * t, z + dz * len,
            !k && (j % 5 === 0 || j >= 32) ? white : color, shine * (1 - k * .26));
        }
      }
    }
    geometry.setDrawRange(0, index);
    positions.needsUpdate = tints.needsUpdate = true;
  };
}
