import { Raycaster, Vector2, Vector3, type Object3D, type PerspectiveCamera } from 'three';
import type { SceneModule } from '../scenes';

/** 끌어서 움직이는 물건. dx와 dy는 잡은 데서 움직인 만큼(px), moved는 끌었는지(아니면 누르기만 했다) */
export interface Grip {
  start?(): void;
  move(dx: number, dy: number, e: PointerEvent): void;
  end(moved: boolean): void;
}

export function picking(camera: PerspectiveCamera, view: SceneModule['view']) {
  const actions = new Map<Object3D, (point: Vector3) => void>();
  const grips = new Map<Object3D, Grip>();
  const ray = new Raycaster();
  let held: Grip | undefined;
  let goal: Vector3 | undefined;
  let start: PointerEvent | undefined;
  let dragged = false;
  const far = (e: PointerEvent) => !start || Math.hypot(e.clientX-start.clientX, e.clientY-start.clientY)>6;
  function hits<T>(e: PointerEvent, map: Map<Object3D, T>) {
    ray.setFromCamera(new Vector2(e.clientX/innerWidth*2-1, 1-e.clientY/innerHeight*2),camera);
    const hit = ray.intersectObjects([...map.keys()])[0];
    let target: Object3D | null = hit?.object ?? null;
    while (target && !map.has(target)) target = target.parent;
    return target ? { target, point: hit.point } : undefined;
  }
  return {
    grab(object: Object3D, grip: Grip) {
      grips.set(object, grip);
      return () => { grips.delete(object); };
    },
    cancel() {
      const grip = held;
      held = undefined;
      grip?.end(false);
    },
    press(object: Object3D, action: (point: Vector3) => void) {
      actions.set(object, action);
      return () => { actions.delete(object); };
    },
    down(e: PointerEvent, multi: boolean) {
      start = e;
      dragged = multi;
      const grip = multi || !grips.size ? undefined : hits(e, grips);
      if (!grip) return;
      held = grips.get(grip.target);
      held?.start?.();
    },
    move(e: PointerEvent) {
      if (held && start?.pointerId === e.pointerId) {
        dragged ||= far(e);
        held.move(e.clientX-start.clientX, e.clientY-start.clientY, e);
        return false;
      }
      return dragged ||= far(e);
    },
    up(e: PointerEvent) {
      if (held && start?.pointerId === e.pointerId) {
        const grip = held;
        held = undefined;
        return grip.end(dragged || far(e));
      }
      if (dragged || far(e) || start?.pointerId !== e.pointerId || !actions.size) return;
      const hit = hits(e, actions);
      if (!hit) return;
      const { target } = hit;
      if (view === 'room') {
        const point = hit.point.clone().setY(camera.position.y);
        const delta = point.clone().sub(camera.position);
        const gap = hit.point.y < .1 ? 0 : 1.35;
        goal = point.addScaledVector(delta.normalize(), -Math.min(gap,point.distanceTo(camera.position)));
      }
      actions.get(target)?.(hit.point);
    },
    step(dt: number) {
      if (!goal) return;
      camera.position.lerp(goal,1-Math.exp(-4*dt));
      if (camera.position.distanceToSquared(goal)<.0001) goal = undefined;
    },
  };
}
