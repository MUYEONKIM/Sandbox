import { CanvasTexture, Mesh, MeshBasicMaterial, NearestFilter, PlaneGeometry } from 'three';
import type { Kit } from '../viewer';

// 좌석 기준 오른쪽, 눈높이, 앞쪽 거리, 앉은키. 머리를 돌려도 자리에 붙어 있다.
const places: Partial<Record<Kit['id'], [number, number, number, number]>> = {
  'fair-ship': [.34, -.42, .87, .86],
  'fair-wheel': [.53, -.31, .48, .96],
  'fair-swing': [.75, -.22, 1.87, .87],
  'fair-carousel': [.48, -.15, 2.34, 1.04],
  'fair-drop': [.71, -.35, .43, .97],
  'fair-cups': [.57, -.39, .83, .94],
  'fair-bump': [.55, -.35, .43, .98],
  'fair-swan': [.49, -.31, .55, .94],
  'fair-flume': [.43, -.37, .62, .97],
  'fair-train': [.62, -.32, .8, 1.02],
  'fair-coaster': [.51, -.32, .52, .92],
};

export function seatmate(kit: Kit) {
  const place = places[kit.id], neighbor = kit.neighbor;
  if (!place || !neighbor) return;
  const [x, y, depth, height] = place;
  let next = 0;
  let last: ReturnType<typeof neighbor>;
  let person: Mesh<PlaneGeometry, MeshBasicMaterial> | undefined;
  return () => {
    const now = performance.now();
    if (now < next) return;
    next = now + 400;
    const frame = neighbor();
    if (frame === last) return;
    last = frame;
    const source = frame?.source.image;
    if (!source || !frame) {
      if (person) person.visible = false;
      return;
    }
    // 전체 캐릭터 모음에서 앉은 뒷모습 한 장만 복사한다.
    const { cutX, cutY, cutWidth: w, cutHeight: h } = frame;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    canvas.getContext('2d')!.drawImage(source, cutX, cutY, w, h, 0, 0, w, h);
    const map = new CanvasTexture(canvas);
    map.magFilter = NearestFilter;
    if (!person) {
      const material = new MeshBasicMaterial({ alphaTest: .45, color: kit.night ? 0xb7b4de : 0xffffff });
      material.addEventListener('dispose', () => material.map?.dispose());
      person = new Mesh(new PlaneGeometry(), material);
      person.position.set(x, y, -depth);
      person.rotation.y = -Math.atan2(x, depth);
      kit.camera.parent!.add(person);
    }
    person.visible = true;
    person.scale.set(height * w / h, height, 1);
    person.material.map?.dispose();
    person.material.map = map;
  };
}
