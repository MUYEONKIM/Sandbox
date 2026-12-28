import { gridToWorld, worldToGrid } from '../../iso';
import type { Trick, TrickDesk } from './trick';

/** 좁은 화면에서는 들어설 때 볼 것을 가운데에 이만큼 보이고 나에게 돌아온다(ms) */
const GAZE_MS = 1300;
const GAZE_BACK_MS = 800;
/** 이만큼보다 좁으면(칸을 그리는 배율의 px) 볼 것이 화면 밖이거나 옆으로 잘린다 */
const GAZE_WIDTH = 300;
/** 큰 군주의 이름표까지 담기게 화면이 더 올려다보는 높이(칸을 그리는 배율의 px) */
const LORD_UP = 40;

const calm = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** 땅의 점(칸, 소수)에서 up(px)만큼 위로 보이는 자리의 칸 */
export function above(x: number, y: number, up: number) {
  const at = gridToWorld(x, y);
  const { gx, gy } = worldToGrid(at.x, at.y - up);
  return { x: gx, y: gy };
}

/** 들어설 때 볼 것을 가운데로 당겨 보인다. 걷기 시작하면 바로 돌아온다. 넓은 화면과 움직임을 줄인 기기에서는 null */
export function peek({ host }: TrickDesk) {
  const cam = host.scene.cameras.main;
  if (calm() || cam.width / cam.zoom > GAZE_WIDTH) return null;
  let end = performance.now() + GAZE_MS;
  const gaze = () => {
    const k = Math.min(1, Math.max(0, 1 - (performance.now() - end) / GAZE_BACK_MS));
    return k * k * (3 - 2 * k);
  };
  return {
    update: () => {
      if (host.body().moving) end = Math.min(end, performance.now());
    },
    gaze,
  };
}

/** 군주의 맵: 좁은 화면에서 군주를 먼저 보인다. up은 나와 함께 담을 때 올려다보는 높이(키가 더 큰 군주는 더 높이) */
export function lordOn(desk: TrickDesk, up = LORD_UP): Trick {
  const [fx, fy] = desk.spots.foe!.at;
  const look = peek(desk);
  return { focus: () => above(fx + 0.5, fy + 0.5, LORD_UP + (up - LORD_UP) * (1 - (look?.gaze() ?? 0))), ...look, destroy: () => undefined };
}
