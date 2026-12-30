import { CylinderGeometry, Mesh, Vector3 as V } from 'three';
import { SNOW } from '../../game/season';
import { atlas, canvas, horizon, surfaces } from '../kit/art';
import { Model, loadGrain, paint, seed, tau } from '../kit/model';
import type { Kit } from '../viewer';
import { sheet } from './city-art';

const art = sheet('tram', 'scenery ridge');
export const loadTrees = () => Promise.all([art.load(), loadGrain()]);

/** 4x4칸: 참나무, 눈 쌓인 나무, 버드나무, 단풍 / 행인 둘, 자전거, 관람차 칸 / 꽃 넷 / 소나무, 전나무. 겨울이 아니면 눈 쌓인 나무 자리에 소나무를 둔다 */
function greens() {
  const image = art.image('scenery'), page = canvas(image.width, image.height), c = image.width / 4;
  page.drawImage(image, 0, 0);
  if (!SNOW) {
    page.clearRect(c, 0, c, c);
    page.drawImage(image, 0, c * 3, c, c, c, 0, c, c);
  }
  return page;
}
/** 하늘을 두르는 먼 산줄기. 그림을 번갈아 뒤집어 잇는다 */
function ridge(c: CanvasRenderingContext2D) {
  c.fillStyle = '#16454c';
  c.fillRect(0, 358, c.canvas.width, 154);
  for (let j = 0; j < 4; j++) {
    c.save();
    c.translate((j + (j % 2)) * 1024, 0);
    if (j % 2) c.scale(-1, 1);
    c.drawImage(art.image('ridge'), 0, 243, 1024, 122);
    c.restore();
  }
}

export function outdoors(kit: Kit) {
  const { scene } = kit;
  const light = paint(kit), m = new Model(light);
  const air = surfaces(light);
  const sky = new Mesh(new CylinderGeometry(149, 149, 126, 100, 1, true), air.surface(horizon(ridge), false, true));
  sky.position.y = 27;
  sky.renderOrder = -10; // Behind other transparent surfaces, especially water and haze.
  scene.add(sky);
  m.add('sky', 0xffffff, new V(0, 0, 0), 386, 386, 386);
  const { place: tree, cards, dispose } = atlas([]).build(kit, light, 1500, greens());
  const rand = seed(3901);
  if (kit.night) for (let i = 0; i < 190; i++) {
    const a = rand() * tau;
    m.ball(0xfff1d8, Math.sin(a) * 125, 24 + rand() * 94, Math.cos(a) * 125, 0.16 + rand() * 0.32, true);
  }
  function finish() { scene.add(m.group()); }
  return { m, tree, cards, light, rand, finish, dispose() {
    air.dispose();
    dispose();
  } };
}

// Transit rides are one-way trips. Only the fairground mechanisms use a shared phase.
export const progress = (kit: Kit) => Math.max(0, Math.min(1, (performance.now() - kit.since) / kit.ms));
