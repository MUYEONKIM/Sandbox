import { Raycaster, Vector2, Vector3, type Object3D, type PerspectiveCamera } from 'three';
import type { SceneModule } from '../scenes';

export function picking(camera: PerspectiveCamera, view: SceneModule['view']) {
  const actions = new Map<Object3D, (point: Vector3) => void>();
  const ray = new Raycaster();
  let goal: Vector3 | undefined;
  let start: PointerEvent | undefined;
  let dragged = false;
  const far = (e: PointerEvent) => !start || Math.hypot(e.clientX-start.clientX, e.clientY-start.clientY)>6;
  return {
    press(object: Object3D, action: (point: Vector3) => void) {
      actions.set(object, action);
      return () => { actions.delete(object); };
    },
    down(e: PointerEvent, multi: boolean) {
      start = e;
      dragged = multi;
    },
    move(e: PointerEvent) {
      return dragged ||= far(e);
    },
    up(e: PointerEvent) {
      if (dragged || far(e) || start?.pointerId !== e.pointerId || !actions.size) return;
      ray.setFromCamera(new Vector2(e.clientX/innerWidth*2-1, 1-e.clientY/innerHeight*2),camera);
      const hit = ray.intersectObjects([...actions.keys()])[0];
      if (!hit) return;
      let target: Object3D | null = hit.object;
      while (target && !actions.has(target)) target = target.parent;
      if (!target) return;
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
