import Phaser from 'phaser';
import type { DayPhase } from './daylight';

/**
 * 시작마을 길 꼬리(2026-12-24): 맵 끝에서 끝나는 길 여덟 곳을 배경 그림의 산책로까지 잇는 흙길 조각이다.
 * 배경 그림은 화면을 돌려도 그대로라(mapBackdrop.ts turnFree) 배경에 그려 넣을 수 없고, 보기 방향마다 조각이 따로 있다.
 * 그림 village/tails.png는 밝기만 담은 조각 묶음이고, 배경의 시간대·철 그림에서 잰 산책로 빛깔로 물들인다(TAIL_TINT).
 * 조각은 배경 바로 위, 바닥 아래에 깔고 매 프레임 하는 일은 없다. 화면을 돌리면 그 방향 조각으로 바꾼다.
 * 만드는 법(커밋 안 함): art-source 쪽 tails_art.py가 배경 그림에서 가장 가까운 산책로를 찾아 조각과 이 표를 만든다. 길 끝이나 배경을 바꾸면 다시 만든다.
 */

/** 방향마다 조각 [묶음 안 x, y, 너비, 높이(묶음 픽셀, 화면에서는 두 배), 월드 x, y] */
const TAILS: readonly (readonly (readonly [number, number, number, number, number, number])[])[] = [
  [[0, 0, 61, 126, 940, 978], [241, 0, 47, 112, 1308, 794], [289, 0, 43, 111, 1132, 64], [341, 127, 44, 101, 1516, 276], [84, 233, 110, 95, 176, 910], [0, 330, 50, 81, -200, 662], [0, 412, 102, 64, -96, 274], [207, 412, 113, 59, -110, 770]],
  [[62, 0, 62, 126, 956, 970], [194, 0, 46, 118, 1340, 778], [333, 0, 72, 111, 164, 866], [0, 127, 41, 105, 1108, 64], [195, 233, 36, 93, 500, -16], [418, 233, 45, 84, -150, 682], [51, 330, 99, 81, 158, 116], [279, 330, 87, 71, -98, 276]],
  [[406, 0, 82, 108, 176, 882], [178, 127, 41, 103, 450, -16], [453, 127, 38, 99, 1076, 60], [0, 233, 83, 96, -2, 182], [232, 233, 52, 89, 1572, 328], [151, 330, 48, 81, -140, 690], [200, 330, 78, 78, 1356, 242], [103, 412, 103, 64, 1364, 766]],
  [[125, 0, 68, 122, 900, 998], [42, 127, 39, 105, 438, -12], [82, 127, 95, 104, 174, 894], [220, 127, 120, 103, 1164, 96], [386, 127, 66, 101, 0, 188], [285, 233, 60, 87, 1532, 312], [346, 233, 71, 86, 1116, 890], [367, 330, 92, 66, 1396, 750]],
];

/** 조각을 물들이는 빛깔(철·시간대마다 게임 화면에서 조각이 배경 산책로와 같은 빛깔이 되게 잰 값) */
const TAIL_TINT: Readonly<Record<'autumn' | 'snow', Readonly<Record<DayPhase, number>>>> = {
  autumn: { dawn: 0xf8c4cc, morning: 0xf6c5a1, sunset: 0xfcc58e, evening: 0xffe7d4 },
  snow: { dawn: 0xdebce7, morning: 0xf0dbda, sunset: 0xdbb7b2, evening: 0xe4e3f9 },
};

export const TAILS_SPRITE = 'village/tails';
/** 묶음 그림은 절반 크기다(첫 진입 때 텍스처를 만드는 시간과 GPU 메모리를 줄이려고). 두 배로 그린다 */
const TAIL_SCALE = 2;

export class TownTails {
  images: Phaser.GameObjects.Image[] = [];

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly depth: number,
  ) {}

  /** 시작마을에 들어올 때(텍스처 village/tails는 부르는 쪽이 먼저 올려 둔다). 돌려주는 그림은 맵을 떠날 때 다른 맵 그림과 함께 지운다. */
  show(turn: number, snow: boolean, phase: DayPhase): Phaser.GameObjects.Image[] {
    const texture = this.scene.textures.get(TAILS_SPRITE);
    TAILS.forEach((list, r) =>
      list.forEach(([x, y, w, h], i) => {
        if (!texture.has(`${r}:${i}`)) texture.add(`${r}:${i}`, 0, x, y, w, h);
      }),
    );
    const count = Math.max(...TAILS.map((list) => list.length));
    this.images = Array.from({ length: count }, () => this.scene.add.image(0, 0, TAILS_SPRITE).setOrigin(0, 0).setScale(TAIL_SCALE).setDepth(this.depth));
    this.relayout(turn);
    this.setPhase(snow, phase);
    return this.images;
  }

  /** 보기 방향이 바뀌었을 때: 그 방향 조각과 자리로 바꾼다. */
  relayout(turn: number) {
    const list = TAILS[turn & 3];
    this.images.forEach((image, i) => {
      const tail = list[i];
      if (!tail) return void image.setVisible(false);
      image.setFrame(`${turn & 3}:${i}`).setPosition(tail[4], tail[5]).setVisible(true);
    });
  }

  setPhase(snow: boolean, phase: DayPhase) {
    const tint = TAIL_TINT[snow ? 'snow' : 'autumn'][phase];
    for (const image of this.images) image.setTint(tint);
  }

  /** 맵을 떠날 때(그림은 GameScene이 지움) */
  clear() {
    this.images = [];
  }
}
