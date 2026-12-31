import type Phaser from 'phaser';

/** 한 자리만 밝게 두고 둘레를 1초쯤 어둡게 한다. 막은 한 장이고 끝나면 지운다 */
export class Spotlight {
  private veil?: Phaser.GameObjects.Graphics;

  constructor(private readonly scene: Phaser.Scene) {}

  /** 월드 좌표를 비춘다. hold는 다 어두워진 채로 머무는 시간(ms) */
  show(x: number, y: number, hold = 560) {
    this.clear();
    const g = (this.veil = this.scene.add.graphics().setPosition(x, y).setDepth(95000).setAlpha(0));
    const oval = (r: number) => Array.from({ length: 33 }, (_, i): [number, number] => [Math.cos((i * Math.PI) / 16) * r, Math.sin((i * Math.PI) / 16) * r * 0.62]);
    const far = 2400;
    // 바깥 네모(또는 큰 타원)에서 안쪽 타원으로 들어가 한 바퀴 돌고 나온다: 구멍 뚫린 고리 셋
    const ring = (outer: [number, number][], inner: number, alpha: number) => {
      g.fillStyle(0x080614, alpha).beginPath().moveTo(...outer[0]);
      for (const at of [...outer.slice(1), ...oval(inner).reverse()]) g.lineTo(...at);
      g.closePath().fillPath();
    };
    ring([[far, 0], [far, far], [-far, far], [-far, -far], [far, -far], [far, 0]], 104, 0.66);
    ring(oval(104), 86, 0.44);
    ring(oval(86), 70, 0.22);
    this.scene.tweens.chain({
      targets: g,
      tweens: [{ alpha: 1, duration: 220 }, { alpha: 1, duration: hold }, { alpha: 0, duration: 420 }],
      onComplete: () => this.clear(),
    });
  }

  clear() {
    if (!this.veil) return;
    this.scene.tweens.killTweensOf(this.veil);
    this.veil.destroy();
    this.veil = undefined;
  }
}
