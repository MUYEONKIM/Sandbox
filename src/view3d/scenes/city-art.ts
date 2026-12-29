import { CanvasTexture, Color, DoubleSide, Mesh, MeshBasicMaterial, NearestFilter, PlaneGeometry, SRGBColorSpace, type Object3D } from 'three';
import type { Kit } from '../viewer';

// Only decoded images are shared between visits. Textures live for one WebGL context.
export function sheet(folder: string, names: string, extra: Record<string, string> = {}) {
  const urls: Record<string, string> = { ...extra };
  for (const key of names.split(' ')) urls[key] = 'view3d/' + folder + '/' + key + '.webp';
  const images = new Map<string, HTMLImageElement>();
  let pending: Promise<void[]> | undefined;
  return {
    async load() {
      pending ??= Promise.all(Object.entries(urls).map(async ([key, url]) => {
        const img = new Image();
        img.src = import.meta.env.BASE_URL + url;
        await img.decode();
        images.set(key, img);
      }));
      try { await pending; } catch (error) { pending = undefined; throw error; }
    },
    image: (name: string) => images.get(name)!,
  };
}

export function cutouts(kit: Kit, image: (name: string) => HTMLImageElement) {
  const textures = new Map<string, CanvasTexture<HTMLImageElement>>();
  const shade = new Color(kit.night ? 0x858bc2 : kit.phase === 'sunset' ? 0xffba82 : kit.phase === 'dawn' ? 0xb6bee0 : 0xffffff);
  function place(parent: Object3D, name: string, x: number, y: number, z: number, w: number, h?: number, angle = 0) {
    let map = textures.get(name);
    if (!map) {
      map = new CanvasTexture(image(name));
      map.colorSpace = SRGBColorSpace;
      map.magFilter = NearestFilter;
      textures.set(name, map);
    }
    const g = new PlaneGeometry(w, h ?? w * map.image.height / map.image.width);
    const mesh = new Mesh(g, new MeshBasicMaterial({ map, color: shade, alphaTest: 0.43, side: DoubleSide }));
    mesh.position.set(x, y, z);
    mesh.rotation.y = angle;
    parent.add(mesh);
    return mesh;
  }
  return { place, dispose: () => textures.forEach(t => t.dispose()) };
}
