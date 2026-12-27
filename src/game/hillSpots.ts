import type Phaser from 'phaser';
import { gridToWorld } from '../iso';
import type { HillMap, HillSpots } from './hillMaps';

/**
 * 맵 자료의 이름 붙인 자리(HillMap.spots)를 바닥에 그려 보는 표시. 개발 서버에서 주소에 ?spots를 붙이거나 콘솔에서 sandbox.scene.showSpotMarks(true)로 켠다.
 * 배포판에서는 부르지 않는다. 맵에 들어갈 때와 화면을 돌릴 때만 다시 그린다.
 */
const COLORS: Record<keyof HillSpots, number> = { field: 0xe0452c, pass: 0x9a2fd0, rest: 0xff9a2e, nook: 0x2f8cf0, court: 0xffffff, wisp: 0x6fe6ff, glow: 0x3f7dff };

export const spotsWanted = () => import.meta.env.DEV && typeof location !== 'undefined' && /[?&]spots\b/.test(location.search);

export function drawSpots(g: Phaser.GameObjects.Graphics, { spots }: HillMap, lift: (x: number, y: number) => number) {
  g.clear();
  for (const kind of Object.keys(COLORS) as (keyof HillSpots)[]) {
    for (const [x, y, r = 0] of (spots?.[kind] ?? []) as readonly (readonly [number, number, number?])[]) {
      const reach = r + 0.5;
      const points = Array.from({ length: 40 }, (_, i) => {
        const a = (i / 40) * Math.PI * 2;
        const at = gridToWorld(x + 0.5 + Math.cos(a) * reach, y + 0.5 + Math.sin(a) * reach);
        return { x: at.x, y: at.y - lift(x, y) };
      });
      g.fillStyle(COLORS[kind], 0.28).fillPoints(points as Phaser.Math.Vector2[], true);
      g.lineStyle(2, COLORS[kind], 1).strokePoints(points as Phaser.Math.Vector2[], true, true);
    }
  }
}
