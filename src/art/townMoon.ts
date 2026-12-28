import { moonColors } from './townPalette';

self.onmessage = async ({ data }: MessageEvent<{ field: Blob; bank: Blob; moon: boolean }>) => {
  try {
    const [field, bank] = await Promise.all([createImageBitmap(data.field), createImageBitmap(data.bank)]);
    const full = new OffscreenCanvas(bank.width, bank.height);
    const ctx = full.getContext('2d', { willReadFrequently: data.moon })!;
    ctx.drawImage(bank, 0, 0);
    ctx.drawImage(field, (bank.width - field.width) / 2, (bank.height - field.height) / 2);
    field.close();
    bank.close();
    if (data.moon) {
      const area = ctx.getImageData(0, 0, full.width, full.height);
      moonColors(area);
      ctx.putImageData(area, 0, 0);
    }
    const bitmap = full.transferToImageBitmap();
    self.postMessage(bitmap, { transfer: [bitmap] });
  } catch {
    self.postMessage(null);
  }
};
