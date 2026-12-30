import Phaser from 'phaser';

/** 덩어리 한 변의 칸 수. 46칸 맵이면 12 × 12 = 144덩어리다. */
const CHUNK = 4;
/** 카메라가 이만큼(월드 픽셀) 움직일 때마다 덩어리를 다시 본다. */
const STEP = 16;
/** 화면 밖 이만큼까지는 미리 그린다. STEP보다 넉넉히 커야 다시 보기 전에 화면에 들어온 덩어리가 비지 않는다. */
const MARGIN = 32;

/** 그림마다 따로 볼 때 화면 밖 이만큼까지는 그린다. STEP보다 커야 다시 보기 전에 화면에 들어온 그림이 비지 않는다. */
const IMAGE_MARGIN = 24;

/**
 * 그림이 화면(view)에서 벗어나 있으면 이 카메라에서 그리지 않게 하고, 들어와 있으면 그리게 한다(2026-12-26). 표시 목록은 건드리지 않아 정렬이 없다.
 * view가 null이면 그리게 한다. 보이기(visible)와 따로라 다른 곳에서 켜고 끄는 것과 섞이지 않는다.
 */
export function skipOutside(image: Phaser.GameObjects.Image, view: Phaser.Geom.Rectangle | null) {
  let skip = false;
  if (view && !image.rotation) {
    const left = image.x - image.displayOriginX * image.scaleX;
    const top = image.y - image.displayOriginY * image.scaleY;
    skip =
      left > view.x + view.width + IMAGE_MARGIN ||
      top > view.y + view.height + IMAGE_MARGIN ||
      left + image.displayWidth < view.x - IMAGE_MARGIN ||
      top + image.displayHeight < view.y - IMAGE_MARGIN;
  }
  const filter = skip ? image.scene.cameras.main.id : 0;
  if (image.cameraFilter !== filter) image.cameraFilter = filter;
}

interface Chunk {
  /** 그림과 그 그림이 들어갈 표시 목록(바닥 타일은 따로 묶은 층, 그 밖에는 장면 목록이라 undefined) */
  images: Map<Phaser.GameObjects.Image, Phaser.GameObjects.Layer | undefined>;
  /** 덩어리 그림들을 모두 덮는 월드 사각형. 그림이 늘 때 넓히고 줄 때는 그대로 둔다(넉넉한 쪽). */
  left: number;
  top: number;
  right: number;
  bottom: number;
  shown: boolean;
  /** 화면 안에 다 들어 있어 뺀 그림이 하나도 없는지. 계속 그러면 그림마다 다시 보지 않는다 */
  whole: boolean;
}

/**
 * 블록 그림을 맵 칸 덩어리(CHUNK × CHUNK)로 묶어, 화면 밖 덩어리는 덩어리째 장면의 표시 목록에서 뺀다(2026-11-16, 블록이 많은 맵의 렉 고치기).
 * Phaser는 화면 밖 그림도 모두 그리려 하고, 캐릭터가 걸어 깊이가 바뀔 때마다 표시 목록 전체를 정렬한다. 블록이 6,190개인 벌목장에서
 * 그리기 3ms, 걸을 때 정렬 1.2ms가 들었다(화면 안은 468개). 목록에서 빼면 그리기와 정렬이 함께 줄어든다.
 * 매 프레임 블록마다 보지 않는다. 카메라가 STEP만큼 움직였거나 화면 크기가 바뀌었거나 덩어리가 새로 생기거나 넓어졌을 때만
 * 덩어리 사각형을 화면과 견준다. 빠진 그림은 지우지 않으므로 다시 넣으면 그대로 그려진다(깊이는 Phaser가 다시 정렬한다).
 * 보이는 덩어리 안에서도 화면 밖 그림은 그리기에서만 뺀다(skipOutside, 2026-12-26): 휴대폰은 화면이 좁아 그리는 328장 가운데 212장이 화면 밖이었다.
 * 화면 안에 다 든 덩어리는 그림마다 다시 보지 않고, 그만큼 자주 보아 화면 밖으로 미리 그리는 폭을 줄였다(2026-12-30, 강변).
 */
export class BlockChunks {
  private readonly chunks = new Map<number, Chunk>();
  private readonly bounds = new Phaser.Geom.Rectangle();
  private viewKey = '';
  private held = false;
  /** 화면 범위를 다시 볼 때 부른다(등 빛이 켤 플레이어 조명을 다시 고른다, lights.ts). */
  onView: ((view: Phaser.Geom.Rectangle) => void) | null = null;

  /** layer: 그림이 장면 목록이 아닌 층(Layer)에 들어 있으면 그 층. 다시 보일 때 그 층에 넣는다. */
  add(image: Phaser.GameObjects.Image, x: number, y: number, layer?: Phaser.GameObjects.Layer) {
    const key = Math.floor(x / CHUNK) * 1000 + Math.floor(y / CHUNK);
    let chunk = this.chunks.get(key);
    if (!chunk) {
      chunk = { images: new Map(), left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity, shown: true, whole: true };
      this.chunks.set(key, chunk);
    }
    chunk.images.set(image, layer);
    const b = image.getBounds(this.bounds);
    if (b.x < chunk.left || b.y < chunk.top || b.x + b.width > chunk.right || b.y + b.height > chunk.bottom) {
      chunk.left = Math.min(chunk.left, b.x);
      chunk.top = Math.min(chunk.top, b.y);
      chunk.right = Math.max(chunk.right, b.x + b.width);
      chunk.bottom = Math.max(chunk.bottom, b.y + b.height);
      // 새 덩어리이거나 넓어졌으면 화면에 걸치는지가 바뀔 수 있으니 이번 프레임 그리기 전에(FOLLOW_UPDATE) 다시 본다.
      this.viewKey = '';
    }
    if (!chunk.shown) image.removeFromDisplayList();
  }

  remove(image: Phaser.GameObjects.Image, x: number, y: number) {
    this.chunks.get(Math.floor(x / CHUNK) * 1000 + Math.floor(y / CHUNK))?.images.delete(image);
  }

  *images() {
    for (const chunk of this.chunks.values()) yield* chunk.images.keys();
  }

  /** 화면 회전(Q/E)으로 그림 자리가 모두 바뀐 뒤 한 번 부른다: 덩어리 사각형을 새로 세고 다음 update에서 화면과 다시 견준다. */
  rebound() {
    for (const chunk of this.chunks.values()) {
      chunk.left = Infinity;
      chunk.top = Infinity;
      chunk.right = -Infinity;
      chunk.bottom = -Infinity;
      for (const image of chunk.images.keys()) {
        const b = image.getBounds(this.bounds);
        chunk.left = Math.min(chunk.left, b.x);
        chunk.top = Math.min(chunk.top, b.y);
        chunk.right = Math.max(chunk.right, b.x + b.width);
        chunk.bottom = Math.max(chunk.bottom, b.y + b.height);
      }
    }
    this.viewKey = '';
  }

  /**
   * 화면 회전 애니메이션(turnMotion.ts) 동안: 화면 밖 덩어리도 돌아 들어올 수 있어 모두 보이고, 화면과 견주기를 멈춘다.
   * 끝나면(false) 다음 update에서 다시 견준다.
   */
  hold(on: boolean) {
    this.held = on;
    this.viewKey = '';
    if (!on) return;
    let added: Phaser.GameObjects.Image | null = null;
    for (const chunk of this.chunks.values()) {
      if (chunk.shown) continue;
      chunk.shown = true;
      for (const [image, layer] of chunk.images) {
        image.addToDisplayList(layer);
        if (!layer) added = image;
      }
    }
    added?.scene.children.depthSort();
    for (const chunk of this.chunks.values()) {
      chunk.whole = true;
      for (const image of chunk.images.keys()) skipOutside(image, null);
    }
  }

  /** 맵을 떠날 때 부른다(그림은 부르는 쪽이 지운다). */
  clear() {
    this.chunks.clear();
    this.viewKey = '';
    this.held = false;
  }

  /** 카메라가 이번 프레임의 화면 범위를 정한 뒤(FOLLOW_UPDATE) 부른다. 범위가 STEP 안에서만 움직였으면 아무것도 하지 않는다. */
  update(view: Phaser.Geom.Rectangle) {
    if (this.held) return;
    const key = `${Math.floor(view.x / STEP)},${Math.floor(view.y / STEP)},${Math.round(view.width)},${Math.round(view.height)}`;
    if (key === this.viewKey) return;
    this.viewKey = key;
    const left = view.x - MARGIN;
    const top = view.y - MARGIN;
    const right = view.x + view.width + MARGIN;
    const bottom = view.y + view.height + MARGIN;
    let added: Phaser.GameObjects.Image | null = null;
    for (const chunk of this.chunks.values()) {
      const show = chunk.right >= left && chunk.left <= right && chunk.bottom >= top && chunk.top <= bottom;
      if (show === chunk.shown) continue;
      chunk.shown = show;
      for (const [image, layer] of chunk.images) {
        if (show) {
          image.addToDisplayList(layer);
          if (!layer) added = image;
        } else image.removeFromDisplayList();
      }
    }
    // Phaser는 이 프레임의 깊이 정렬을 카메라 준비(이 함수)보다 먼저 끝낸다. 다시 넣은 그림이 목록 끝에서 맨 앞에 그려지지 않게 바로 정렬한다.
    added?.scene.children.depthSort();
    for (const chunk of this.chunks.values()) {
      if (!chunk.shown) continue;
      const whole = chunk.left >= view.x && chunk.top >= view.y && chunk.right <= view.x + view.width && chunk.bottom <= view.y + view.height;
      if (whole && chunk.whole) continue;
      chunk.whole = whole;
      for (const image of chunk.images.keys()) skipOutside(image, view);
    }
    this.onView?.(view);
  }
}
