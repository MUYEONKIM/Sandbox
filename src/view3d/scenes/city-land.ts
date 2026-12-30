import { CylinderGeometry, Mesh, Vector3 as V } from 'three';
import { SNOW } from '../../game/season';
import { atlas, horizon, surfaces } from '../kit/art';
import { Model, paint, seed, tau } from '../kit/model';
import type { Kit } from '../viewer';

const trees = () => atlas(['oaktree.png', SNOW ? 'field/snow/oaktree.webp' : 'pinetree.png',
  'city/pk-willow.png', 'field/autumn/city/pk-bigtree.webp', 'city/fr-lamp.png',
  'city/fr-bed.png', 'npc/walker.png', 'city/fr-balloons.png',
  'city/pk-hydrangea.png', 'city/pk-roses.png', 'city/pk-daisies.png', 'city/pk-marigold.png']);
let forest: ReturnType<typeof trees>;
export const loadTrees = () => (forest ??= trees()).load();

export function outdoors(kit: Kit, scenery?: {
  sheet: CanvasRenderingContext2D;
  paintHills: (ctx: CanvasRenderingContext2D) => void;
}) {
  const { scene } = kit;
  const light = paint(kit), m = new Model(light);
  const air = surfaces(kit, light);
  const sky = new Mesh(new CylinderGeometry(149, 149, 126, 100, 1, true), air.surface(horizon(scenery?.paintHills), false, true));
  sky.position.y = 27;
  sky.renderOrder = -10; // Behind other transparent surfaces, especially water and haze.
  scene.add(sky);
  m.add('sky', 0xffffff, new V(0, 0, 0), 386, 386, 386);
  const { place: tree, cards, dispose } = (scenery ? atlas([]) : forest).build(kit, light, 1500, scenery?.sheet);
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
