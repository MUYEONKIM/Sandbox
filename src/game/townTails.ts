import Phaser from 'phaser';
import type { DayPhase } from './daylight';

/**
 * 시작마을 길 꼬리(2026-12-24): 맵 끝에서 끝나는 길을 배경 그림의 산책로까지 잇는 샛길 조각이다(여덟 곳을 만들었고 지금은 여섯 곳을 그린다).
 * 배경 그림은 화면을 돌려도 그대로라(mapBackdrop.ts turnFree) 배경에 그려 넣을 수 없고, 보기 방향마다 조각이 따로 있다.
 * 평소와 눈 철은 배경 그림이 달라 산책로 자리도 다르다. 그래서 조각 묶음도 철마다 따로다(village/tails-autumn.png, tails-snow.png, 지금 철 것만 읽는다).
 * 조각은 그 철 낮 배경의 산책로 띠(잔돌 무늬와 가장자리)를 샛길 모양으로 옮긴 것이고, 배경의 나무, 덤불, 벤치, 등, 집을 피해 가장 가까운 산책로로 간다.
 * 산책로 안쪽에서는 서서히 투명해져 이음매가 보이지 않는다. 다른 시간대에는 그 시간대 배경의 산책로 빛깔 비율로 물들인다(TAIL_TINT).
 * 조각은 배경 바로 위, 바닥 아래에 깔고 매 프레임 하는 일은 없다. 화면을 돌리면 그 방향 조각으로 바꾼다.
 * 만드는 법(커밋 안 함): 그림 도구 tails2.py(길 찾기와 옮기기), tails2_pack.py(묶음 줄이기), tails2_ts.py(이 표). 길 끝이나 배경을 바꾸면 다시 만든다.
 */

type Season = 'autumn' | 'snow';
/** 조각 [묶음 안 x, y, 너비, 높이(묶음 픽셀), 월드 x, y] */
type Tail = readonly [number, number, number, number, number, number];

/** 그리는 조각의 차례. 끝을 줄인 길(townPlan.ts TOWN_ROAD_ENDS)의 0 북쪽 (25, 0)과 7 남쪽 (42, 63)은 뺀다(2026-12-26). */
const SHOWN: readonly number[] = [1, 2, 3, 4, 5, 6];

/** 철마다, 방향마다 조각 여덟 개 */
const TAILS: Readonly<Record<Season, readonly (readonly Tail[])[]>> = {
  autumn: [
    [[284, 0, 90, 120, 966, 32.75], [566, 144, 60, 82, 1512.25, 307.31], [80, 332, 126, 60, -162.44, 338.94], [530, 332, 120, 48, 1313.88, 778.81], [80, 144, 106, 98, 940.12, 970], [78, 248, 54, 74, -209.88, 653.75], [274, 248, 104, 68, -106.38, 740], [44, 0, 52, 136, 363.69, 903.88]],
    [[422, 332, 106, 52, 1341.19, 771.62], [520, 0, 98, 102, 955.94, 962.81], [0, 144, 78, 102, 967.44, 62.94], [0, 0, 42, 142, 270.25, 859.31], [482, 248, 72, 66, -209.88, 671], [508, 144, 56, 84, 457.12, -1.75], [142, 0, 92, 132, 326.31, -1.75], [208, 332, 112, 60, -162.44, 338.94]],
    [[98, 0, 42, 136, 270.25, 875.12], [0, 332, 78, 62, -208.44, 679.62], [322, 332, 98, 56, 1361.31, 761.56], [482, 0, 36, 108, 125.06, 149.19], [288, 144, 38, 92, 457.12, -1.75], [0, 248, 76, 82, 1575.5, 372], [424, 0, 56, 108, 1339.75, 167.88], [222, 144, 64, 94, 966, 62.94]],
    [[376, 0, 46, 114, 102.06, 149.19], [188, 144, 32, 96, 458.56, -1.75], [236, 0, 46, 130, 271.69, 888.06], [134, 248, 138, 70, 1164.38, 166.44], [454, 144, 52, 86, 1529.5, 307.31], [328, 144, 124, 90, 899.88, 985.81], [380, 248, 100, 68, 1115.5, 879.44], [556, 248, 82, 64, 1392.94, 745.75]],
  ],
  snow: [
    [[472, 148, 114, 84, 1131.31, 117.56], [118, 340, 44, 42, 1512.25, 396.44], [0, 0, 54, 146, 76.19, 97.44], [562, 0, 54, 120, 1221.88, 784.56], [424, 258, 82, 62, 937.25, 965.69], [396, 258, 26, 64, -150.94, 656.62], [280, 340, 116, 36, -133.69, 732.81], [488, 0, 72, 122, 370.88, 903.88]],
    [[316, 0, 66, 126, 1223.31, 771.62], [320, 258, 74, 66, 954.5, 958.5], [0, 258, 124, 80, 1106.88, 117.56], [72, 148, 66, 106, 172.5, 860.75], [608, 258, 44, 58, -146.62, 676.75], [126, 258, 50, 76, 539.06, 15.5], [0, 148, 70, 108, 245.81, 48.56], [398, 340, 98, 36, -132.25, 376.31]],
    [[384, 0, 102, 122, 306.19, 878], [0, 340, 52, 52, -150.94, 679.62], [144, 0, 80, 132, 1221.88, 758.69], [100, 0, 42, 134, 100.62, 97.44], [404, 148, 66, 86, 504.56, 15.5], [54, 340, 22, 50, 1566.88, 406.5], [164, 340, 114, 36, 1355.56, 363.38], [178, 258, 140, 72, 1075.25, 117.56]],
    [[56, 0, 42, 140, 99.19, 97.44], [286, 148, 74, 90, 484.44, 15.5], [226, 0, 88, 130, 333.5, 888.06], [186, 148, 98, 90, 1161.5, 119], [78, 340, 38, 44, 1526.62, 397.88], [362, 148, 40, 88, 861.06, 990.12], [140, 148, 44, 102, 1059.44, 882.31], [508, 258, 98, 60, 1401.56, 701.19]],
  ],
};

/** 조각을 물들이는 빛깔: 그 시간대 배경의 산책로 빛깔 ÷ 네 시간대 가운데 가장 밝은 값(묶음 그림은 그 가장 밝은 값에 맞춰 담았다) */
const TAIL_TINT: Readonly<Record<Season, Readonly<Record<DayPhase, number>>>> = {
  autumn: { dawn: 0xf4d7d6, morning: 0xfff2bf, sunset: 0xf6d598, evening: 0xe7ffff },
  snow: { dawn: 0xedcfe4, morning: 0xffffe7, sunset: 0xe9d1b5, evening: 0xeefdff },
};

/** 지금 철의 조각 묶음 그림 이름 */
export const tailsSprite = (snow: boolean) => (snow ? 'village/tails-snow' : 'village/tails-autumn');
/** 묶음 그림은 배경 그림 픽셀의 2/3 크기다(용량과 GPU 메모리). 배경 배율 1.4375 × 1.5로 그린다 */
export const TAIL_SCALE = 2.15625;

export class TownTails {
  images: Phaser.GameObjects.Image[] = [];
  private season: Season = 'autumn';

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly depth: number,
  ) {}

  /** 시작마을에 들어올 때(텍스처 tailsSprite(snow)는 부르는 쪽이 먼저 올려 둔다). 돌려주는 그림은 맵을 떠날 때 다른 맵 그림과 함께 지운다. */
  show(turn: number, snow: boolean, phase: DayPhase): Phaser.GameObjects.Image[] {
    this.season = snow ? 'snow' : 'autumn';
    const key = tailsSprite(snow);
    const texture = this.scene.textures.get(key);
    const tails = TAILS[this.season];
    tails.forEach((list, r) =>
      list.forEach(([x, y, w, h], i) => {
        if (!texture.has(`${r}:${i}`)) texture.add(`${r}:${i}`, 0, x, y, w, h);
      }),
    );
    this.images = SHOWN.map(() => this.scene.add.image(0, 0, key).setOrigin(0, 0).setScale(TAIL_SCALE).setDepth(this.depth));
    this.relayout(turn);
    this.setPhase(snow, phase);
    return this.images;
  }

  /** 보기 방향이 바뀌었을 때: 그 방향 조각과 자리로 바꾼다. */
  relayout(turn: number) {
    const list = TAILS[this.season][turn & 3];
    this.images.forEach((image, n) => {
      const i = SHOWN[n];
      const tail = list[i];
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
