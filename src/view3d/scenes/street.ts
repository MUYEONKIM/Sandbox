import { SNOW } from '../../game/season';
import { canvas } from '../kit/art';
import type { Kit } from '../viewer';
import { sheet } from './city-art';
import { outdoors } from './city-land';

const art = sheet('tram', 'scenery');
export const loadStreet = art.load;

// The first three rows contain trees, passers-by, a cyclist and flowers.
// The last row is a single continuous ridge for the sky cylinder.
export function street(kit: Kit) {
  const image = art.image('scenery');
  const tiles = canvas(image.width, image.height);
  tiles.drawImage(image, 0, 0);
  if (!SNOW) {
    const w = image.width / 4;
    tiles.clearRect(w, 0, w, w);
    tiles.drawImage(image, w * 3, 0, w, w, w, 0, w, w);
  }
  return outdoors(kit, {
    sheet: tiles,
    paintHills(c) {
      c.fillStyle = '#16454c';
      c.fillRect(0, 358, c.canvas.width, 154);
      for (let j = 0; j < 4; j++) {
        c.save();
        c.translate((j + (j % 2)) * 1024, 0);
        if (j % 2) c.scale(-1, 1);
        c.drawImage(image, 0, 317, 416, 94, 0, 243, 1024, 122);
        c.restore();
      }
    },
  });
}
