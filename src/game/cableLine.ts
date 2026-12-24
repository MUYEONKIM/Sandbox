import Phaser from 'phaser';
import type { SpriteName } from '../art/sprites';
import { depthOf, gridToWorld } from '../iso';
import { hillMap, isHillMap, type HillCable } from './hillMaps';

/**
 * 공중에 걸린 줄과 저절로 오가는 객차(2026-12-25, hillMaps.ts HillCable). 맵 id는 모른다.
 * 줄은 가는 선 두 가닥이고 방향을 돌릴 때만 다시 긋는다. 객차는 한 장이 한쪽 줄로 올라갔다가 다른 줄로 내려온다.
 * 타는 것(cityTransit.ts)과는 따로다: 여기 객차에는 아무도 타지 않고 서버도 모른다.
 */

export interface CableHost {
  lift(x: number, y: number): number;
  graphics(): Phaser.GameObjects.Graphics;
  image(sprite: SpriteName): Phaser.GameObjects.Image;
  /** 방향을 돌릴 때마다 부를 함수를 맡긴다(맵을 떠나면 저절로 잊힘). */
  onTurn(redo: () => void): void;
}

/** 줄의 깊이: 세워 둔 모든 것 위, 밤 덮개 아래 */
const ROPE_DEPTH = 40_000;
const ROPE_COLOR = 0x33343a;
/** 객차가 끝에서 건물 안에 머무는 시간(ms) */
const REST_MS = 2600;

interface Line {
  cable: HillCable;
  /** 점마다 [칸 x, 칸 y, 0단 땅에서 잰 높이 px] */
  points: [number, number, number][];
  /** 마디 끝까지의 길이(칸) */
  ends: number[];
  rope: Phaser.GameObjects.Graphics;
  car: Phaser.GameObjects.Image | null;
  /** 0~1 올라감, 1~2 위에서 쉼, 2~3 내려옴, 3~4 아래에서 쉼 */
  clock: number;
  seen: string;
}

export class CableLines {
  private lines: Line[] = [];

  constructor(private readonly host: CableHost) {}

  enter(map: string) {
    this.leave();
    if (!isHillMap(map)) return;
    for (const cable of hillMap(map).cables ?? []) {
      const points = cable.points.map(([x, y, up]): [number, number, number] => [x, y, this.host.lift(Math.floor(x), Math.floor(y)) + up]);
      const ends: number[] = [];
      let total = 0;
      for (let i = 1; i < points.length; i++) ends.push((total += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]) || 0.001));
      const car = cable.car ? this.host.image(cable.car).setOrigin(0.5, 0) : null;
      const line: Line = { cable, points, ends, rope: this.host.graphics().setDepth(ROPE_DEPTH), car, clock: 0.35, seen: '' };
      this.lines.push(line);
      this.draw(line);
      this.place(line);
    }
    if (this.lines.length) this.host.onTurn(() => this.relayout());
  }

  leave() {
    // 그림은 맵 그림 목록에 있어 맵을 떠날 때 함께 지워진다.
    this.lines = [];
  }

  relayout() {
    for (const line of this.lines) {
      this.draw(line);
      line.seen = '';
      this.place(line);
    }
  }

  /** 줄 위의 점(side −1·+1 = 두 가닥)의 화면 자리 */
  private at(line: Line, x: number, y: number, h: number, side: number) {
    const first = line.points[0];
    const last = line.points[line.points.length - 1];
    // 가닥은 줄이 뻗은 쪽과 직각으로 벌린다.
    const far = Math.hypot(last[0] - first[0], last[1] - first[1]) || 1;
    const nx = (-(last[1] - first[1]) / far) * line.cable.gap * 0.5 * side;
    const ny = ((last[0] - first[0]) / far) * line.cable.gap * 0.5 * side;
    const world = gridToWorld(x + nx, y + ny);
    return { x: world.x, y: world.y - h };
  }

  private draw(line: Line) {
    const g = line.rope.clear().lineStyle(1, ROPE_COLOR, 1);
    for (const side of [-1, 1]) {
      g.beginPath();
      line.points.forEach(([x, y, h], i) => {
        const p = this.at(line, x, y, h, side);
        if (i) g.lineTo(Math.round(p.x) + 0.5, Math.round(p.y) + 0.5);
        else g.moveTo(Math.round(p.x) + 0.5, Math.round(p.y) + 0.5);
      });
      g.strokePath();
    }
  }

  /** 길이 비율 t(0~1)의 줄 위 점 */
  private along(line: Line, t: number): [number, number, number] {
    const total = line.ends[line.ends.length - 1] ?? 0;
    const far = t * total;
    let i = line.ends.findIndex((end) => far <= end);
    if (i < 0) i = line.ends.length - 1;
    const a = line.points[i];
    const b = line.points[i + 1] ?? a;
    const from = i ? line.ends[i - 1] : 0;
    const k = Phaser.Math.Clamp((far - from) / ((line.ends[i] ?? 1) - from || 1), 0, 1);
    return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  }

  private place(line: Line) {
    const { car, clock } = line;
    if (!car) return;
    const resting = clock >= 1 && clock < 2 ? true : clock >= 3;
    if (resting) {
      if (car.visible) car.setVisible(false);
      return;
    }
    const up = clock < 1;
    const [x, y, h] = this.along(line, up ? clock : 3 - clock);
    const p = this.at(line, x, y, h, up ? 1 : -1);
    const px = Math.round(p.x);
    const py = Math.round(p.y);
    const seen = `${px},${py}`;
    if (seen === line.seen) return;
    line.seen = seen;
    car.setVisible(true).setPosition(px, py).setDepth(depthOf(x + 1.5, y + 1.5));
  }

  /** 매 프레임: 줄이 있는 맵에서만 일하고, 객차가 한 픽셀 넘게 움직였을 때만 자리를 옮긴다. */
  update(delta: number) {
    for (const line of this.lines) {
      if (!line.car) continue;
      const resting = (line.clock >= 1 && line.clock < 2) || line.clock >= 3;
      line.clock = (line.clock + delta / (resting ? REST_MS : (line.cable.ms ?? 60_000))) % 4;
      this.place(line);
    }
  }
}
