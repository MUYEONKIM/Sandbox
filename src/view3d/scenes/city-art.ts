import { CanvasTexture, Color, DoubleSide, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace, type Object3D } from 'three';
import type { Kit } from '../viewer';
import { cutout, cutoutPaint } from '../kit/clear';

// Only decoded images are shared between visits. Textures live for one WebGL context.
export function sheet(folder: string, names: string, extra: Record<string, string> = {}, extension = 'webp') {
  const urls: Record<string, string> = { ...extra };
  for (const key of names.split(' ')) urls[key] = 'view3d/' + folder + '/' + key + '.' + extension;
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


// A dark recess surrounded by light plaster can hold a window.
export function windows(c: CanvasRenderingContext2D, pixels: Uint8ClampedArray, random: () => number,
  half: boolean, glow?: (x: number, y: number) => void) {
  // Sizes are given for a panorama 622 pixels high.
  const { width, height } = c.canvas, k = height / 622, step = Math.round(4 * k), beside = step * 4;
  let index = 0;
  for (let y = Math.round(140 * k); y < height * 0.83; y += step) for (let x = step; x < width - step; x += step) {
    const p = (x + y * width) * 4;
    if (pixels[p] > 114 || pixels[p - beside] < 178 || pixels[p + beside] < 170 || random() > 0.52) continue;
    const color = random() > 0.35 ? '#ffbc53' : '#fff0ab';
    if (half && index++ % 2) continue;
    c.fillStyle = '#ffbd4433';
    c.beginPath();
    c.ellipse(x + 0.5 * k, y + 1.5 * k, 4 * k, 5 * k, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = color;
    c.fillRect(x - k, y - k, 2.5 * k, (y > 210 * k ? 4 : 2) * k);
    glow?.(x, y);
  }
}

export function cutouts(kit: Kit, image: (name: string) => HTMLImageElement) {
  const textures = new Map<string, CanvasTexture<HTMLImageElement>>();
  const shade = new Color(kit.night ? 0x858bc2 : kit.phase === 'sunset' ? 0xffba82 : kit.phase === 'dawn' ? 0xb6bee0 : 0xffffff);
  function place(parent: Object3D, name: string, x: number, y: number, z: number, w: number, h?: number, angle = 0) {
    let map = textures.get(name);
    if (!map) {
      map = cutout(new CanvasTexture(image(name)));
      map.colorSpace = SRGBColorSpace;
      map.anisotropy = 8;
      textures.set(name, map);
    }
    const g = new PlaneGeometry(w, h ?? w * map.image.height / map.image.width);
    const mesh = new Mesh(g, cutoutPaint({ map, color: shade, side: DoubleSide }));
    mesh.position.set(x, y, z);
    mesh.rotation.y = angle;
    parent.add(mesh);
    return mesh;
  }
  // Draw solid scenery after the things in front. Hidden fragments can skip
  // the texture sample, and no alpha coverage or cutout correction is needed.
  function solid(parent: Object3D, name: string, x: number, y: number, z: number, w: number, h: number) {
    const map = new CanvasTexture(image(name));
    map.colorSpace = SRGBColorSpace;
    const face = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ map, color: shade }));
    face.material.addEventListener('dispose', () => map.dispose());
    face.position.set(x, y, z);
    face.renderOrder = 8;
    parent.add(face);
    return face;
  }
  return { place, solid, dispose: () => textures.forEach(t => t.dispose()) };
}
