import { Vector3 as V, BoxGeometry, InstancedMesh, MeshBasicMaterial, Matrix4, Color } from 'three';
import type { Kit } from '../viewer';
import { pose, ride } from './track';

export function build(kit: Kit) {
  const { scene, camera } = kit;
  scene.background = new Color(0x8ecfee);
  const mesh = new InstancedMesh(new BoxGeometry(), new MeshBasicMaterial(), 2400);
  let n = 0;
  for (let i = 0; i < 800; i++) {
    const {p,q} = pose(i / 800);
    for (const side of [-1,0,1]) {
      const pos = new V(side * .42, side ? 0 : -.1,0).applyQuaternion(q).add(p);
      mesh.setMatrixAt(n, new Matrix4().compose(pos,q,new V(side ? .08 : 1.1,.1, side ? .34 : .11)));
      mesh.setColorAt(n++, new Color(side ? 0xc34a30 : 0x40424a));
    }
  }
  scene.add(mesh);
  return {
    update(t: number, _dt: number) {
      const { p,q } = ride(t,kit.motion);
      camera.position.set(0,.95,0).applyQuaternion(q).add(p);
      camera.quaternion.copy(q);
      camera.rotateY(kit.yaw);
      camera.rotateX(kit.pitch - .19);
    },
    dispose() {},
  };
}
