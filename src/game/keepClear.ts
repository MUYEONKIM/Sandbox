import type Phaser from 'phaser';
import { alphaMask } from './alphaMask';

/** 포탈이나 안내판을 덮는 블록의 불투명도(CoverFader와 같은 값) */
export const KEEP_CLEAR_ALPHA = 0.5;

/**
 * 플레이어가 놓은 블록이 포탈이나 안내판 그림을 덮으면 그 블록을 반투명하게 그린다(2026-11-16 사용자 "가려지면 안 된다",
 * 반투명은 PM 질문에 사용자가 고름. 방법은 에이전트가 정함). CoverFader처럼 그림의 불투명한 픽셀이 겹치는지 본다.
 * 블록을 놓을 때 한 번만 보므로 매 프레임 드는 비용이 없다. 그림마다 알파 값을 한 번 읽어 두고 다시 쓴다(alphaMask.ts).
 */
export class KeepClear {
  private guarded: Phaser.GameObjects.Image[] = [];

  /** 맵에 들어가 포탈과 안내판을 그린 뒤 부른다. */
  guard(images: Phaser.GameObjects.Image[]) {
    this.guarded = images;
  }

  clear() {
    this.guarded = [];
  }

  /** 이 그림이 지킬 그림보다 앞에 그려지면서 그 보이는 픽셀을 하나라도 덮는지 */
  covers(image: Phaser.GameObjects.Image) {
    return this.guarded.some((kept) => kept.visible && image.depth >= kept.depth && this.overlaps(image, kept));
  }

  /**
   * 돌린 화면의 맵 소품·벽용(2026-12-06 Q/E 1.5단계): covers와 같되 heads에 든 그림(NPC)은 위 rows줄(머리)만 지킨다.
   * 카운터가 NPC 허리 아래를 가리는 것은 회전 0과 같은 모습이라 그대로 둔다(제가 정한 것).
   */
  coversView(image: Phaser.GameObjects.Image, heads: ReadonlySet<Phaser.GameObjects.Image>, rows: number) {
    // 숨긴 그림(돌린 화면에서 뒤쪽이 된 문 표시 등)은 지키지 않는다.
    // 지키는 그림이 돌린 화면의 덮개이기도 하면(시작마을 우체통 띠) 저 자신은 빼고 본다.
    return this.guarded.some(
      (kept) => kept !== image && kept.visible && image.depth >= kept.depth && this.overlaps(image, kept, heads.has(kept) ? rows : undefined),
    );
  }

  /**
   * 이 그림의 보이는 픽셀이 월드 사각형 box를 하나라도 덮는지(2026-12-06 작업장 Q/E: 돌린 화면에서 소품이 자원 칸을 덮는지).
   * 자원 그림 전체(밀밭처럼 넓음)가 아니라 그 칸 자리만 본다.
   */
  coversBox(image: Phaser.GameObjects.Image, box: { x: number; y: number; w: number; h: number }) {
    const ax = Math.round(image.x - image.displayOriginX);
    const ay = Math.round(image.y - image.displayOriginY);
    if (ax >= box.x + box.w || box.x >= ax + image.width || ay >= box.y + box.h || box.y >= ay + image.height) return false;
    const mask = alphaMask(image.frame);
    if (!mask) return false;
    const left = Math.max(ax, box.x);
    const top = Math.max(ay, box.y);
    const right = Math.min(ax + mask.width, box.x + box.w);
    const bottom = Math.min(ay + mask.height, box.y + box.h);
    for (let y = top; y < bottom; y++) {
      const row = (y - ay) * mask.width;
      for (let x = left; x < right; x++) {
        const column = image.flipX ? ax + mask.width - 1 - x : x - ax;
        if (mask.alpha[row + column]) return true;
      }
    }
    return false;
  }

  /** rows가 있으면 b의 위 rows줄만 본다. */
  private overlaps(a: Phaser.GameObjects.Image, b: Phaser.GameObjects.Image, rows?: number) {
    const ax = Math.round(a.x - a.displayOriginX);
    const ay = Math.round(a.y - a.displayOriginY);
    const bx = Math.round(b.x - b.displayOriginX);
    const by = Math.round(b.y - b.displayOriginY);
    // 테두리 상자부터 본다. 겹치지 않으면 알파 값을 읽지 않는다.
    if (ax >= bx + b.width || bx >= ax + a.width || ay >= by + b.height || by >= ay + a.height) return false;
    const ma = alphaMask(a.frame);
    const mb = alphaMask(b.frame);
    if (!ma || !mb) return false;
    const left = Math.max(ax, bx);
    const top = Math.max(ay, by);
    const right = Math.min(ax + ma.width, bx + mb.width);
    const bottom = Math.min(ay + ma.height, by + (rows === undefined ? mb.height : Math.min(rows, mb.height)));
    if (!a.flipX && !b.flipX) {
      for (let y = top; y < bottom; y++) {
        const rowA = (y - ay) * ma.width - ax;
        const rowB = (y - by) * mb.width - bx;
        for (let x = left; x < right; x++) {
          if (ma.alpha[rowA + x] && mb.alpha[rowB + x]) return true;
        }
      }
      return false;
    }
    // 좌우를 뒤집어 그린 그림(돌린 화면의 소품·NPC, 2026-12-06)은 제자리에서 뒤집히므로 그 그림의 열을 거울 자리에서 읽는다.
    const columnA = (x: number) => (a.flipX ? ax + ma.width - 1 - x : x - ax);
    const columnB = (x: number) => (b.flipX ? bx + mb.width - 1 - x : x - bx);
    for (let y = top; y < bottom; y++) {
      const rowA = (y - ay) * ma.width;
      const rowB = (y - by) * mb.width;
      for (let x = left; x < right; x++) {
        if (ma.alpha[rowA + columnA(x)] && mb.alpha[rowB + columnB(x)]) return true;
      }
    }
    return false;
  }
}
