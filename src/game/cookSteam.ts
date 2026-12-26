import type Phaser from 'phaser';
import { areaDepth, tileCenter } from '../iso';
import { cookBook } from '../net/cooking';
import { cookSpot } from './cooking';
import { ensureFx, FX, STEAM_FRAMES, STEAM_MS } from './eating';

/** 설비 바닥 가운데에서 김이 시작하는 높이(px): 화덕은 굴뚝 끝, 화구와 석쇠는 냄비 위 */
const OVEN_UP = 58;
const UP = 24;

/**
 * 내가 걸어 둔 요리가 익는 동안 그 설비 위에 오르는 김(2026-12-26). 그림 한 장이고 음식의 김(eating.ts)과 같은 그림을 쓴다.
 * 익는 동안에만 타이머가 돌고, 화면 밖이면 칸을 바꾸지 않는다. 다 되면 지운다.
 */
export class CookSteam {
  private image: Phaser.GameObjects.Image | null = null;
  private timer: Phaser.Time.TimerEvent | null = null;
  private map: string | null = null;
  private frame = 0;
  private doneAt = 0;
  private up = UP;
  private box: readonly [number, number, number, number] | null = null;

  constructor(private readonly scene: Phaser.Scene) {
    cookBook.onChange(() => this.sync());
  }

  /** 맵에 들어왔다(요리하는 곳이 아니면 아무것도 하지 않는다) */
  enter(map: string) {
    this.map = map;
    this.sync();
  }

  leave() {
    this.map = null;
    this.stop();
  }

  /** 화면을 돌린 뒤 다시 놓는다 */
  relayout() {
    if (!this.image || !this.box) return;
    const [x0, y0, x1, y1] = this.box;
    const { x, y } = tileCenter((x0 + x1) / 2, (y0 + y1) / 2);
    this.image.setPosition(Math.round(x), Math.round(y) - this.up).setDepth(areaDepth(x0, y0, x1 - x0 + 1, y1 - y0 + 1) + 0.5);
  }

  private sync() {
    const pot = this.map === 'kitchen' || this.map === 'campfire' ? cookBook.at(this.map) : null;
    const station = pot && pot.doneAt > cookBook.now() ? cookBook.foods.find((food) => food.id === pot.food)?.station : undefined;
    const box = this.map && cookSpot(this.map, station);
    if (!pot || !box) {
      this.stop();
      return;
    }
    this.doneAt = pot.doneAt;
    this.box = box;
    this.up = station === 'oven' ? OVEN_UP : UP;
    if (!this.image) {
      ensureFx(this.scene);
      this.image = this.scene.add.image(0, 0, FX, 'steam0').setOrigin(0.5, 1);
      this.timer = this.scene.time.addEvent({ delay: STEAM_MS, loop: true, callback: () => this.tick() });
    }
    this.relayout();
  }

  private tick() {
    const { image } = this;
    if (!image) return;
    if (cookBook.now() >= this.doneAt) {
      this.stop();
      return;
    }
    const view = this.scene.cameras.main.worldView;
    if (image.x + 8 < view.x || image.x - 8 > view.right || image.y < view.y || image.y - 12 > view.bottom) return;
    this.frame = (this.frame + 1) % STEAM_FRAMES;
    image.setFrame(`steam${this.frame}`);
  }

  private stop() {
    this.timer?.remove();
    this.timer = null;
    this.image?.destroy();
    this.image = null;
    this.box = null;
  }
}
