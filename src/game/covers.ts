import type Phaser from 'phaser';
import { alphaMask, opaqueAt } from './alphaMask';
import { KEEP_CLEAR_ALPHA } from './keepClear';

/** 가리는 동안의 불투명도 */
const FADED_ALPHA = 0.5;
/** 지붕 밑에 들어섰을 때의 불투명도: 지붕 밑의 가게와 사람이 그대로 보인다 */
const ROOF_ALPHA = 0.16;
const FADE_MS = 120;

/** 가리는 것을 다시 찾는 간격. 한 칸을 걷는 시간(120ms)보다 조금 짧으면 충분하다. */
const CHECK_MS = 100;

/** 나눠 읽을 때 한 프레임에 쓰는 시간(ms) */
const READ_MS = 1.5;

/** 발에서 위로 몸통과 머리까지의 높이 (아트 픽셀). 발만 가려질 때는 흐리게 하지 않는다. */
const BODY_HEIGHTS = [16, 30];

/** 화면 위로 솟아 캐릭터를 가릴 수 있는 것. 건물은 세로 띠 여러 장, 나무는 한 장이다. */
interface Cover {
  images: Phaser.GameObjects.Image[];
  /** 여럿이 이어진 지붕: 가리는지가 아니라 내가 그 밑에 있는지로 함께 옅어진다 */
  under?: () => boolean;
}

/** 내 캐릭터를 가리는 건물과 나무를 반투명하게 만든다. 그림의 투명도만 바꾸므로 메모리를 더 쓰지 않는다. */
export class CoverFader {
  private covers: Cover[] = [];
  private readonly faded = new Set<Cover>();
  /** 포탈·문·NPC를 덮어 늘 반투명하게 둔 그림(돌린 화면의 맵 소품, keep). 흐리기·밝히기 애니메이션에서 뺀다. */
  private readonly kept = new Map<Phaser.GameObjects.Image, number>();
  private nextCheckAt = 0;
  /** 소품이 아주 많은 맵(WIDE_MAPS): 알파를 들어온 뒤 프레임마다 조금씩 읽는다. 그 전에 가리면 그때 읽는다. */
  spread = false;
  private readonly unread: Phaser.Textures.Frame[] = [];

  constructor(private readonly scene: Phaser.Scene) {}

  /** 알파는 여기서 미리 읽어 둔다. 맵에 들어갈 때(화면이 어두운 동안) 읽어야 처음 걸을 때 한 번 튀지 않는다. */
  add(images: Phaser.GameObjects.Image[], under?: () => boolean) {
    if (!under) for (const image of images) this.spread ? this.unread.push(image.frame) : alphaMask(image.frame);
    this.covers.push({ images, under });
  }

  /**
   * 그림 하나를 늘 반투명하게 둘지(on) 되돌릴지(2026-12-06 Q/E 1.5단계, 돌린 화면에서 포탈·문·NPC 머리를 덮는 소품 띠).
   * 같은 덮개의 다른 그림은 그대로 흐려지고 밝아진다. 되돌리면 그 덮개의 지금 상태 투명도로 돌아간다.
   */
  keep(image: Phaser.GameObjects.Image, on: boolean, alpha = KEEP_CLEAR_ALPHA) {
    if (on ? this.kept.get(image) === alpha : !this.kept.has(image)) return;
    this.scene.tweens.killTweensOf(image);
    if (on) {
      this.kept.set(image, alpha);
      image.setAlpha(alpha);
      return;
    }
    this.kept.delete(image);
    const faded = [...this.faded].some((cover) => cover.images.includes(image));
    image.setAlpha(faded ? FADED_ALPHA : 1);
  }

  /** 그 그림이 든 덮개의 그림 모두(건물·소품은 세로 띠 여러 장). 덮개에 없으면 그 그림 하나 */
  groupOf(image: Phaser.GameObjects.Image): readonly Phaser.GameObjects.Image[] {
    return this.covers.find((cover) => cover.images.includes(image))?.images ?? [image];
  }

  /** 두 사람을 가리는 물건은 장면이 끝날 때까지 띠 전체를 감춘다. */
  revealPair(a: Phaser.GameObjects.Image, b: Phaser.GameObjects.Image) {
    const changed: Phaser.GameObjects.Image[] = [];
    for (const cover of this.covers) {
      if (!this.hides(cover,a) && !this.hides(cover,b)) continue;
      for (const image of cover.images) {
        if (!image.visible) continue;
        image.setVisible(false);
        changed.push(image);
      }
    }
    return () => {
      for (const image of changed) if (image.scene) image.setVisible(true);
    };
  }

  /** 회수한 블록처럼 지운 그림을 뺀다. */
  remove(image: Phaser.GameObjects.Image) {
    this.kept.delete(image);
    this.scene.tweens.killTweensOf(image);
    this.covers = this.covers.filter((cover) => !cover.images.includes(image));
    for (const cover of this.faded) if (cover.images.includes(image)) this.faded.delete(cover);
  }

  /** 맵을 떠날 때 부른다. */
  clear() {
    for (const { images } of this.covers) this.scene.tweens.killTweensOf(images);
    this.covers = [];
    this.faded.clear();
    this.kept.clear();
    this.unread.length = 0;
    this.spread = false;
  }

  update(time: number, avatar: Phaser.GameObjects.Image) {
    for (const end = performance.now() + READ_MS; this.unread.length && performance.now() < end; ) alphaMask(this.unread.pop()!);
    if (time < this.nextCheckAt) return;
    this.nextCheckAt = time + CHECK_MS;

    for (const cover of this.covers) {
      const hides = cover.under ? cover.under() : this.hides(cover, avatar);
      if (hides === this.faded.has(cover)) continue;
      if (hides) this.faded.add(cover);
      else this.faded.delete(cover);
      const targets = this.kept.size ? cover.images.filter((image) => !this.kept.has(image)) : cover.images;
      this.scene.tweens.killTweensOf(targets);
      this.scene.tweens.add({ targets, alpha: hides ? (cover.under ? ROOF_ALPHA : FADED_ALPHA) : 1, duration: FADE_MS });
    }
  }

  /**
   * 캐릭터보다 앞에 그려지는 그림의 불투명한 픽셀이 몸통이나 머리를 덮는지 본다. 알파는 그림마다 한 번만 읽어 둔 것을 쓴다(alphaMask.ts).
   * 화면 밖이라 표시 목록에서 뺀 블록(blockChunks.ts)은 캐릭터를 가릴 수 없으므로 건너뛴다.
   */
  private hides({ images }: Cover, avatar: Phaser.GameObjects.Image) {
    return images.some((image) => {
      if (!image.displayList || image.depth <= avatar.depth) return false;
      const left = image.x - image.displayOriginX;
      const top = image.y - image.displayOriginY;
      // 키워 그린 그림(원정의 보물상자)은 그림의 점으로 되돌려 읽는다.
      const at = Math.floor((avatar.x - left) / image.scaleX);
      if (at < 0 || at >= image.width) return false;
      // 좌우를 뒤집어 그린 그림(돌린 화면의 소품, 2026-12-06)은 제자리에서 뒤집히므로 알파를 거울 자리에서 읽는다.
      const px = image.flipX ? image.width - 1 - at : at;
      return BODY_HEIGHTS.some((height) => {
        const py = Math.floor((avatar.y - height - top) / image.scaleY);
        if (py < 0 || py >= image.height) return false;
        return opaqueAt(image.frame, px, py);
      });
    });
  }
}
