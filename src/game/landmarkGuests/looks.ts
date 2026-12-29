import type { Signs } from '../../net/landmarkEvents';
import { markPressed, type Press } from '../pressMarks';

type Tile = { x: number; y: number };
type Look = NonNullable<Signs['looks']>[number];

interface Host {
  map: string;
  here(): Tile;
  walk(tile: Tile): void;
  lift(x: number, y: number): number;
  tell(text: string): void;
}

/** 랜드마크의 손님: 건물 앞의 살펴보기. 이 맵에 들어와 한 번 살펴본 자리는 원래 일(문)로 비켜 준다. 다시 보려면 느낌표를 누른다 */
export class GuestLooks {
  private readonly peeked = new Set<Look>();
  private goal?: Look;

  constructor(private readonly host: Host, private readonly looks: readonly Look[]) {}

  private near(look: Look, tile: Tile) {
    return Math.max(Math.abs(look.x - tile.x), Math.abs(look.y - tile.y)) <= 1;
  }

  private fresh(tile: Tile) {
    return this.looks.find((look) => !this.peeked.has(look) && this.near(look, tile));
  }

  hint(tile: Tile) {
    return this.fresh(tile) && '살펴보기';
  }

  key(tile: Tile) {
    const look = this.fresh(tile);
    if (look) this.tell(look);
    return !!look;
  }

  private tell(look: Look) {
    this.peeked.add(look);
    markPressed(this.id(look));
    this.host.tell(look.text);
  }

  private id({ x, y }: Look) {
    return `${this.host.map}:look:${x},${y}`;
  }

  presses(): Press[] {
    return this.looks.map((look) => ({
      id: this.id(look),
      // 문을 누르는 자리와 겹치지 않게 문의 반대쪽 칸에 세운다(문은 모두 y가 작은 쪽에 있다)
      x: look.x,
      y: look.y + 1,
      lift: this.host.lift(look.x, look.y + 1) + 14,
      press: () => {
        if (this.near(look, this.host.here())) return this.tell(look);
        this.goal = look;
        this.host.walk(look);
      },
    }));
  }

  arrived(tile: Tile) {
    const { goal } = this;
    this.goal = undefined;
    if (goal && this.near(goal, tile)) this.tell(goal);
  }
}
