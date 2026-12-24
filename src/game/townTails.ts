import Phaser from 'phaser';
import type { DayPhase } from './daylight';

/**
 * 시작마을 길 꼬리(2026-12-24): 맵 끝에서 끝나는 길 여덟 곳을 배경 그림의 산책로까지 잇는 흙길 조각이다.
 * 배경 그림은 화면을 돌려도 그대로라(mapBackdrop.ts turnFree) 배경에 그려 넣을 수 없고, 보기 방향마다 조각이 따로 있다.
 * 그림 village/tails.png는 밝기만 담은 조각 묶음이고, 배경의 시간대·철 그림에서 잰 산책로 빛깔로 물들인다(TAIL_TINT).
 * 조각은 배경 바로 위, 바닥 아래에 깔고 매 프레임 하는 일은 없다. 화면을 돌리면 그 방향 조각으로 바꾼다.
 * 만드는 법(커밋 안 함): art-source 쪽 tails_art.py가 배경 그림에서 가장 가까운 산책로를 찾아 조각과 이 표를 만든다. 길 끝이나 배경을 바꾸면 다시 만든다.
 */

/** 방향마다 조각 [묶음 안 x, y, 너비, 높이, 월드 x, y] */
const TAILS: readonly (readonly (readonly [number, number, number, number, number, number])[])[] = [
  [[0, 0, 120, 250, 941, 979], [473, 0, 92, 223, 1309, 795], [566, 0, 85, 222, 1133, 64], [674, 251, 87, 201, 1517, 277], [167, 462, 220, 189, 176, 910], [295, 654, 100, 161, -200, 662], [0, 817, 204, 127, -96, 275], [411, 817, 226, 118, -110, 770]],
  [[121, 0, 123, 250, 957, 971], [381, 0, 91, 235, 1341, 779], [652, 0, 144, 222, 164, 866], [0, 251, 81, 210, 1109, 64], [388, 462, 71, 186, 501, -16], [825, 462, 89, 167, -149, 682], [0, 654, 197, 162, 159, 116], [552, 654, 173, 142, -97, 276]],
  [[797, 0, 164, 215, 176, 882], [351, 251, 82, 205, 450, -15], [895, 251, 75, 198, 1077, 60], [0, 462, 166, 191, -2, 183], [460, 462, 103, 178, 1573, 328], [198, 654, 96, 162, -140, 690], [396, 654, 155, 156, 1357, 242], [205, 817, 205, 126, 1365, 767]],
  [[245, 0, 135, 243, 901, 999], [82, 251, 77, 210, 439, -12], [160, 251, 190, 207, 174, 894], [434, 251, 239, 205, 1165, 97], [762, 251, 132, 201, 0, 189], [564, 462, 119, 174, 1533, 312], [684, 462, 140, 170, 1117, 891], [726, 654, 183, 130, 1397, 751]],
];

/** 조각을 물들이는 빛깔(철·시간대마다 게임 화면에서 조각이 배경 산책로와 같은 빛깔이 되게 잰 값) */
const TAIL_TINT: Readonly<Record<'autumn' | 'snow', Readonly<Record<DayPhase, number>>>> = {
  autumn: { dawn: 0xf8c4cc, morning: 0xf6c5a1, sunset: 0xfcc58e, evening: 0xffe7d4 },
  snow: { dawn: 0xdebce7, morning: 0xf0dbda, sunset: 0xdbb7b2, evening: 0xe4e3f9 },
};

export const TAILS_SPRITE = 'village/tails';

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
    this.images = Array.from({ length: count }, () => this.scene.add.image(0, 0, TAILS_SPRITE).setOrigin(0, 0).setDepth(this.depth));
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
