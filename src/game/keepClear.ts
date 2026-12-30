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
  /**
   * 그림이 돌아가며 바뀌는 지킬 그림(포탈 8장)의 모든 그림. 덮는지 볼 때 지금 그림 하나가 아니라 이 그림 모두를 본다
   * (2026-12-12: 놓을 때·돌릴 때 마침 좁은 그림이면 덮는 블록·소품이 반투명이 되지 않던 것).
   */
  private frames = new Map<Phaser.GameObjects.Image, readonly Phaser.Textures.Frame[]>();

  /** 맵에 들어가 포탈과 안내판을 그린 뒤 부른다. frames는 그림이 바뀌는 것(포탈)의 모든 그림 */
  guard(images: Phaser.GameObjects.Image[], frames?: ReadonlyMap<Phaser.GameObjects.Image, readonly Phaser.Textures.Frame[]>) {
    this.guarded = images;
    this.frames = new Map(frames ?? []);
  }

  /** 나중에 온 그림을 더 지킨다(채석장의 굴 입구 그림, game/mine.ts) */
  add(image: Phaser.GameObjects.Image) {
    this.guarded.push(image);
  }

  clear() {
    this.guarded = [];
    this.frames.clear();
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
   * 자원 그림 전체(밀밭처럼 넓음)가 아니라 그 칸 자리만 본다. least만큼 덮어야 친다.
   */
  coversBox(image: Phaser.GameObjects.Image, box: { x: number; y: number; w: number; h: number }, least = 1) {
    return this.hiddenIn(image, box, least) >= least;
  }

  /** 이 그림이 box를 덮는 픽셀 수. enough까지 세면 멈춘다 */
  hiddenIn(image: Phaser.GameObjects.Image, box: { x: number; y: number; w: number; h: number }, enough = Infinity) {
    const ax = Math.round(image.x - image.displayOriginX);
    const ay = Math.round(image.y - image.displayOriginY);
    if (ax >= box.x + box.w || box.x >= ax + image.width || ay >= box.y + box.h || box.y >= ay + image.height) return 0;
    const mask = alphaMask(image.frame);
    if (!mask) return 0;
    const left = Math.max(ax, box.x);
    const top = Math.max(ay, box.y);
    const right = Math.min(ax + mask.width, box.x + box.w);
    const bottom = Math.min(ay + mask.height, box.y + box.h);
    let hidden = 0;
    for (let y = top; y < bottom; y++) {
      const row = (y - ay) * mask.width;
      for (let x = left; x < right; x++) {
        const column = image.flipX ? ax + mask.width - 1 - x : x - ax;
        if (mask.alpha[row + column] && ++hidden >= enough) return hidden;
      }
    }
    return hidden;
  }

  /** rows가 있으면 b의 위 rows줄만 본다. b가 그림이 바뀌는 지킬 그림이면 그 그림 모두 가운데 하나라도 겹치면 덮는 것이다. */
  private overlaps(a: Phaser.GameObjects.Image, b: Phaser.GameObjects.Image, rows?: number) {
    const all = this.frames.get(b);
    if (!all) return this.overlapsFrame(a, b, b.frame, rows);
    return all.some((frame) => this.overlapsFrame(a, b, frame, rows));
  }

  /** b를 그림 frame으로 그렸을 때(제자리·같은 원점 비율) a와 겹치는지 */
  private overlapsFrame(a: Phaser.GameObjects.Image, b: Phaser.GameObjects.Image, frame: Phaser.Textures.Frame, rows?: number) {
    const ax = Math.round(a.x - a.displayOriginX);
    const ay = Math.round(a.y - a.displayOriginY);
    const bw = frame === b.frame ? b.width : frame.realWidth;
    const bh = frame === b.frame ? b.height : frame.realHeight;
    const bx = Math.round(b.x - (frame === b.frame ? b.displayOriginX : b.originX * bw));
    const by = Math.round(b.y - (frame === b.frame ? b.displayOriginY : b.originY * bh));
    // 테두리 상자부터 본다. 겹치지 않으면 알파 값을 읽지 않는다.
    if (ax >= bx + bw || bx >= ax + a.width || ay >= by + bh || by >= ay + a.height) return false;
    const ma = alphaMask(a.frame);
    const mb = alphaMask(frame);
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
