import { tau } from '../kit/model';

/** 놀이공원과 동네 공원의 연못에 같은 돌 테두리와 잔물결을 그린다. */
export function pond(ctx: CanvasRenderingContext2D, x: number, z: number, r: number, rand: () => number, night: boolean) {
  for (const [color, lip] of [['#995947', 1.2], ['#f1d6a2', 0.85], ['#6c493d', 0.3], ['#2e9299', 0]] as const) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, z, r + lip, 0, tau);
    ctx.fill();
  }
  for (let i = 0; i < 3200; i++) {
    const a = rand() * tau, d = rand() * (r - 0.35);
    ctx.fillStyle = rand() > 0.5 ? '#ffffff42' : '#104d7647';
    ctx.fillRect(x + d * Math.cos(a), z + d * Math.sin(a), rand() * 0.68, 0.08);
  }
  if (!night) return;
  ctx.fillStyle = '#ffcf7280';
  for (let i = 0; i < 14; i++) {
    const a = i * tau / 14;
    for (let j = 0; j < 42; j++) ctx.fillRect(x + Math.sin(a) * (r - 2) + rand() * 0.7, z + Math.cos(a) * (r - 2) + rand() * 2, 0.33, 0.09);
  }
}
