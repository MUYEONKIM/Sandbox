import type Phaser from 'phaser';
import { gridToWorld } from '../iso';
import { hash2 } from './pixels';
import { soft } from './plainLook';

const unit = (t: number) => Math.max(0, Math.min(1, t));

/** 나루에서 먼 쪽은 물과 하늘의 구분도 거의 지운다. 가까운 쪽은 좁고 긴 구름이 물 위에 걸친다. */
function mistBank(far: boolean, small = false) {
  const canvas = document.createElement('canvas');
  const w = canvas.width = small ? 226 : 880, h = canvas.height = far ? 330 : 113;
  const ctx = canvas.getContext('2d')!;
  const image = ctx.createImageData(w, h);
  for (let y = 0; y < h; ++y) {
    const d = h - y;
    for (let x = 0; x < w; ++x) {
      const cloud = soft(x, y * 2, 39, 51) * 0.57 + soft(x, y * 3, 17, 8) * 0.3 + soft(x, y * 2, 5, 29) * 0.13;
      const wisp = soft(x, y * 5, 33, 3);
      const edge = (x + y) % 2 ? 0.42 : -0.42;
      const light = Math.floor(9 * cloud + wisp * 2 + edge) * 5;
      const f = far ? unit((d - 18 + (cloud - 0.5) * 65) / 40) :
        unit(d / 24) * unit(y / 23) * unit((cloud * 0.45 + wisp * 0.55 - 0.33) * 3.5);
      const a = far ? f * (0.96 - 0.14 * wisp) : f * 0.74;
      const i = (x + y * w) * 4;
      const glow = far ? 26 * unit(1 - Math.abs(d - 59) / 50) : 43;
      image.data[i] = 10 + glow + light;
      image.data[i + 1] = 38 + glow + light * 1.25;
      image.data[i + 2] = 52 + glow + light * 1.22;
      const fade = small ? unit(Math.min(x, w - x) / 58) : 1;
      image.data[i + 3] = Math.floor((a * fade * 16) + 0.5 + edge) * 16;
    }
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

/** 두 장은 크기를 줄여 한 번만 굽는다. 마지막 한 겹은 같은 구름의 뒤집은 조각이다. */
export function ferryMist(scene: Phaser.Scene) {
  const center = gridToWorld(12, 12);
  if (!scene.textures.exists('__ferry-boat')) scene.textures.addCanvas('__ferry-boat', mistBank(false, true));
  const layers = [true, false, false].map((far, i) => {
    const key = far ? '__ferry-far' : '__ferry-low';
    if (!scene.textures.exists(key)) scene.textures.addCanvas(key, mistBank(far));
    const bank = scene.add.image(center.x, center.y + [-22, -37, -21][i], key).setOrigin(0.5, 1)
      .setScale(2, i === 2 ? 0.82 : 2).setFlipX(i === 2).setAlpha(i === 2 ? 0.49 : 1).setDepth(50000.01 + i * 0.01);
    return bank;
  });
  let drift = 0;
  const timer = scene.time.addEvent({ delay: 110, loop: true, callback: () => {
    const cam = scene.cameras.main;
    if (!cam.visible || document.hidden || cam.worldView.top > center.y - 21) return;
    drift += 0.011;
    layers[0].x = center.x + Math.round(Math.sin(drift) * 21);
    layers[1].x = center.x - Math.round(Math.sin(drift * 1.3) * 48);
    layers[2].x = center.x + Math.round(Math.sin(drift * 1.7) * 36);
  } });
  return () => {
    timer.remove();
    for (const bank of layers) bank.destroy();
  };
}

/** 파문은 끊어진 타원, 등은 물 위 짧게 끊어지는 가로획으로 굽는다. */
export function waterLight(wake: boolean) {
  const canvas = document.createElement('canvas');
  canvas.width = wake ? 126 : 37;
  const h = canvas.height = wake ? 32 : 111;
  const ctx = canvas.getContext('2d')!;
  for (let y = 0; y < h; y++) {
    const r = hash2(y, 16);
    if (wake) {
      ctx.fillStyle = '#9ac7d3';
      const edge = Math.sqrt(1 - (y / 16 - 1) ** 2);
      for (const side of [-1, 1]) {
        ctx.globalAlpha = r * 0.75;
        ctx.fillRect(63 + Math.round(edge * 56 * side), y, 2 + Math.floor(5 * r), 1);
      }
    } else if (r > 0.23) {
      const reach = 1 - y / h;
      const x = 18 + Math.round((hash2(y, 21) - 0.5) * (17 - reach * 10));
      ctx.fillStyle = '#ffa436';
      ctx.globalAlpha = reach * 0.35;
      ctx.fillRect(x - 7, y, 15, 1);
      ctx.fillStyle = r > 0.58 ? '#fff6ae' : '#ffc45b';
      ctx.globalAlpha = reach * r;
      const span = Math.round(r * reach * 6);
      ctx.fillRect(x - span, y, span * 2 + 1, 1);
    }
  }
  return canvas;
}
