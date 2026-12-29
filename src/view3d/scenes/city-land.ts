import { CylinderGeometry, Mesh, Vector3 as V } from 'three';
import { SNOW } from '../../game/season';
import { atlas, horizon, surfaces } from '../kit/art';
import { Model, paint, seed, tau } from '../kit/model';
import type { Kit } from '../viewer';

const forest = atlas(['oaktree.png', SNOW ? 'field/snow/oaktree.webp' : 'pinetree.png',
  'city/pk-willow.png', 'field/autumn/city/pk-bigtree.webp', 'city/fr-lamp.png',
  'city/fr-bed.png', 'npc/walker.png', 'city/fr-balloons.png',
  'city/pk-hydrangea.png', 'city/pk-roses.png', 'city/pk-daisies.png', 'city/pk-marigold.png']);
export const loadTrees = forest.load;

export function outdoors(kit: Kit) {
  const { scene } = kit;
  const active = kit.start !== undefined;
  const back = () => kit.onLeave();
  function key(e: KeyboardEvent) {
    if (e.ctrlKey || e.metaKey || e.altKey || /^F\d+$/.test(e.key)) return;
    e.stopImmediatePropagation();
    if (e.type === 'keydown' && !e.repeat && (e.code === 'Escape' || e.code === 'KeyF')) back();
    if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
  }
  if (active) {
    history.pushState({ cityRide: kit.id }, '');
    window.addEventListener('popstate', back);
    window.addEventListener('keydown', key, true);
    window.addEventListener('keyup', key, true);
  }
  const light = paint(kit), m = new Model(light);
  const air = surfaces(kit, light);
  const sky = new Mesh(new CylinderGeometry(149, 149, 126, 100, 1, true), air.surface(horizon(), false, true));
  sky.position.y = 27;
  sky.renderOrder = -10; // Behind other transparent surfaces, especially water and haze.
  scene.add(sky);
  m.add('sky', 0xffffff, new V(0, 0, 0), 386, 386, 386);
  const { place: tree, dispose } = forest.build(kit, light, 1500);
  const rand = seed(3901);
  if (kit.night) for (let i = 0; i < 190; i++) {
    const a = rand() * tau;
    m.ball(0xfff1d8, Math.sin(a) * 125, 24 + rand() * 94, Math.cos(a) * 125, 0.16 + rand() * 0.32, true);
  }
  function finish() { scene.add(m.group()); }
  return { m, tree, light, rand, finish, dispose() {
    if (active) {
      window.removeEventListener('popstate', back);
      window.removeEventListener('keydown', key, true);
      window.removeEventListener('keyup', key, true);
      if (history.state?.cityRide === kit.id) history.back();
    }
    air.dispose();
    dispose();
  } };
}

// Transit rides are one-way trips. Only the fairground mechanisms use a shared phase.
export const progress = (kit: Kit) => Math.max(0, Math.min(1, (performance.now() - kit.since) / kit.ms));
