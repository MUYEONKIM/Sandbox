import type { Kit } from '../viewer';
import { paint } from '../kit/model';
import { park } from './park';
import { loadMachine } from './paintwork';
import { load as landscape } from './scenery';

/** 성의 탑에서 망원경으로 본 놀이공원: 둘레는 탈것 장면과 같고, 눈은 성 꼭대기에서 난간 밖으로 조금 나간 곳에 있다. */
export const view = 'scope';
export const load = async () => { await Promise.all([landscape(), loadMachine('wheel')()]); };

const X = 50, Z = 37, UP = 24, OUT = 6.5;

export function build(kit: Kit) {
  const { camera, layer } = kit;
  layer.classList.add('scope');
  const lens = document.createElement('div');
  lens.className = 'view3d-lens';
  layer.insertBefore(lens, layer.querySelector('button'));
  const around = park(kit, paint(kit));
  // 처음에는 중앙 광장과 정문을 내려다본다.
  kit.yaw = Math.PI;
  kit.pitch = -0.38;
  let t = 0;
  return {
    update(_: number, dt: number) {
      t += dt;
      camera.fov = 360 / Math.PI * Math.atan(0.616 * Math.max(1, 1 / camera.aspect) / kit.zoom);
      camera.updateProjectionMatrix();
      camera.rotation.set(kit.pitch, kit.yaw, 0, 'YXZ');
      camera.position.set(X - Math.sin(kit.yaw) * OUT, UP, Z - Math.cos(kit.yaw) * OUT);
      around.update(t);
    },
    dispose: around.dispose,
  };
}
