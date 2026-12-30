import {
  CanvasTexture, Mesh, MeshBasicMaterial, NearestFilter, PlaneGeometry, Quaternion, SRGBColorSpace, Vector3,
} from 'three';
import type { Kit } from '../viewer';
import { seatPortrait, type SeatFrame } from './seatPortrait';

// 눈에서 좌석까지의 앞쪽 거리. 안전바와 창 안에 둔다.
const distances: Partial<Record<Kit['id'], number>> = {
  'fair-ship': .64, 'fair-wheel': .49, 'fair-swing': 1.34, 'fair-carousel': 1.48, 'roof-carousel': 1.48,
  'fair-drop': .32, 'fair-cups': .53, 'fair-bump': .49, 'fair-swan': .42,
  'fair-flume': .39, 'fair-train': .75, 'fair-coaster': .42,
};

function previewNeighbor() {
  const query = new URLSearchParams(location.search);
  if (!query.has('view3d') || !query.has('mate')) return;
  let sample: SeatFrame | undefined;
  void import('../../game/look').then(async ({ loadLookBody, presetLook, composeLook, sheetSpot }) => {
    const body = await loadLookBody();
    const { x, y } = sheetSpot('sitBack'), { w, h } = body.frames.sitBack;
    const index = Math.trunc(Number(query.get('mate'))) - 1;
    const image = composeLook(presetLook(index, body), body);
    sample = { source: { image }, cutX: x, cutY: y, cutWidth: w, cutHeight: h };
  }).catch(console.warn);
  return () => sample;
}

export function seatmate(kit: Kit) {
  const depth = distances[kit.id], { camera } = kit;
  const neighbor = kit.neighbor ?? (import.meta.env.DEV ? previewNeighbor() : undefined);
  if (!depth || !neighbor) return;
  let next = 0, previous = 0, roll = 0, aspect = 1;
  let last: SeatFrame | undefined;
  let person: Mesh<PlaneGeometry, MeshBasicMaterial> | undefined;
  const rotation = new Quaternion(), gravity = new Vector3();
  return () => {
    const now = performance.now();
    if (now >= next) {
      next = now + 400;
      const frame = neighbor();
      if (frame !== last) {
        last = frame;
        if (person) person.visible = false;
        if (frame?.source.image) {
          aspect = frame.cutWidth / frame.cutHeight;
          const map = new CanvasTexture(seatPortrait(frame));
          map.magFilter = NearestFilter;
          map.colorSpace = SRGBColorSpace;
          if (!person) {
            const material = new MeshBasicMaterial({ alphaTest: .45, color: kit.night ? 0xc3bade : 0xffffff });
            material.addEventListener('dispose', () => material.map?.dispose());
            person = new Mesh(new PlaneGeometry(), material);
            camera.parent!.add(person);
          }
          person.material.map?.dispose();
          person.material.map = map;
          person.visible = true;
        }
      }
    }
    if (!person?.visible) return;
    const dt = Math.min(100, now - previous);
    previous = now;
    camera.parent!.getWorldQuaternion(rotation);
    gravity.set(0, 1, 0).applyQuaternion(rotation.invert());
    const lean = .096 * gravity.x + .064 * gravity.z - .28 * camera.rotation.z;
    roll += (lean * kit.motion - roll) * (1 - Math.exp(-dt / 260));

    // 고개를 돌리기 전 시야로 좌석을 맞춰 두면 둘러볼 때도 제자리에 남는다.
    const height = 2 * depth * Math.tan(camera.fov * Math.PI / 360);
    const width = height * camera.aspect;
    const w = Math.min(width * .207, height * .297);
    const h = w / aspect;
    const breath = Math.sin(now * .0019) * .006 * kit.motion;
    person.scale.set(w, h, 1);
    person.rotation.set(camera.rotation.x - kit.pitch, 0, camera.rotation.z, 'YXZ');
    person.position.set(width * .32, h * (.37 + breath) - height * .5, -depth)
      .applyQuaternion(person.quaternion).add(camera.position);
    person.rotateZ(roll);
  };
}
