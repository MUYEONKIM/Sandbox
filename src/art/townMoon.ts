import { moonColors } from './townPalette';

self.onmessage = async ({ data }: MessageEvent<{ field: Blob; bank: Blob; moon: boolean }>) => {
  try {
    const [field, bank] = await Promise.all([createImageBitmap(data.field), createImageBitmap(data.bank)]);
    const full = new OffscreenCanvas(bank.width, bank.height);
    // 그래픽 메모리가 모자란 기기에서 마을 바닥이 비지 않게 늘 메모리에서 합친다.
    const ctx = full.getContext('2d', { willReadFrequently: true })!;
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
