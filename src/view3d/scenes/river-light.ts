import { AdditiveBlending, BufferAttribute, BufferGeometry, CanvasTexture, Points, PointsMaterial } from 'three';
import type { Kit } from '../viewer';
import { SNOW } from '../../game/season';
import { snowOn } from '../../game/xmas';
import { seed } from '../kit/model';

export function weather() {
  const query = import.meta.env.DEV && new URLSearchParams(location.search);
  if (query && query.has('rain')) return 'rain';
  if (query && query.has('dry')) return '';
  return SNOW && snowOn() ? 'snow' : '';
}

/** 모든 광원을 한 번에 그린다. 가까운 불부터 배열하면 개수만 바꿔 차례로 켤 수 있다. */
export function lights(kit: Kit, xyz: number[], size: number) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, '#ffffe3');
  g.addColorStop(0.13, '#ffd96fee');
  g.addColorStop(0.25, '#ff952464');
  g.addColorStop(1, '#ff781100');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const map = new CanvasTexture(canvas);
  const geometry = new BufferGeometry();
  const positions = new BufferAttribute(new Float32Array(xyz), 3);
  geometry.setAttribute('position', positions);
  const material = new PointsMaterial({ map, size, transparent: true, depthWrite: false, blending: AdditiveBlending });
  material.addEventListener('dispose', () => map.dispose());
  const points = new Points(geometry, material);
  points.frustumCulled = false;
  kit.scene.add(points);
  return { points, positions };
}

export function flurries(kit: Kit) {
  if (weather() !== 'snow') return;
  const r = seed(721);
  const p = new BufferAttribute(
    Float32Array.from({ length: 900 }, () => r() * 22 - 11),
    3,
  );
  const geo = new BufferGeometry();
  geo.setAttribute('position', p);
  const snow = new Points(geo, new PointsMaterial({ color: 0xf4faff, size: 0.045, transparent: true, opacity: 0.78, depthWrite: false }));
  snow.frustumCulled = false;
  snow.position.y = kit.id === 'river-scope' ? 10 : 0;
  kit.scene.add(snow);
  return (dt: number) => {
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i) - dt * (0.7 + (i % 6) * 0.09);
      p.setY(i, y < -11 ? y + 22 : y);
    }
    p.needsUpdate = true;
  };
}
