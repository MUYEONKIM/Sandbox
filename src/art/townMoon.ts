/** 잔디와 그 사이 풀, 낙엽의 낮색에 짝지은 월광색. 돌과 물 위로는 밤 그늘만 진다. */
const meadow = [
  [0x72612d, 0x193d43], [0x84702b, 0x21494a], [0x96832c, 0x24534c], [0xa89634, 0x295d52],
  [0xb8a23b, 0x346a59], [0xcbb24d, 0x427960], [0xdec45b, 0x598264], [0xead276, 0x799477],
  [0x546029, 0x18383d], [0x70712b, 0x19454b], [0x84852e, 0x1b5150], [0x939637, 0x245953],
  [0xa9a33f, 0x2d685b], [0xc0b34b, 0x387561], [0xe2cd64, 0x497e6a], [0xf1df7f, 0x698c70],
  [0x876b32, 0x193d43], [0xa68538, 0x21494a], [0xbf9d43, 0x24534c], [0xcbac48, 0x295d52],
  [0xd4b854, 0x346a59], [0xe6cc72, 0x427960],
];

const rgba = (c: number) => (0xff000000 | ((c & 255) << 16) | (c & 0xff00) | (c >>> 16)) >>> 0;
const night = new Map(meadow.map(([day, moon]) => [rgba(day), rgba(moon)]));


/** 한 번에 한 방향만 처리한다. 그림을 읽고 색을 바꾸는 동안에도 게임은 전 장면을 그릴 수 있다. */
self.onmessage = async ({ data }: MessageEvent<{ field: string; bank: string; moon: boolean }>) => {
  const decode = async (url: string) => {
    const res = await fetch(url);
    if (!res.ok) throw new Error(String(res.status));
    return createImageBitmap(await res.blob());
  };
  try {
    const [field, bank] = await Promise.all([decode(data.field), decode(data.bank)]);
    const full = new OffscreenCanvas(bank.width, bank.height);
    const ctx = full.getContext('2d', { willReadFrequently: data.moon })!;
    ctx.drawImage(bank, 0, 0);
    ctx.drawImage(field, (bank.width - field.width) / 2, (bank.height - field.height) / 2);
    field.close();
    bank.close();
    if (data.moon) {
      const area = ctx.getImageData(0, 0, full.width, full.height);
      const pixels = new Uint32Array(area.data.buffer);
      for (let i = 0; i < pixels.length; i++) {
        const color = night.get(pixels[i]);
        if (color !== undefined) pixels[i] = color;
      }
      ctx.putImageData(area, 0, 0);
    }
    const bitmap = full.transferToImageBitmap();
    self.postMessage(bitmap, { transfer: [bitmap] });
  } catch {
    self.postMessage(null);
  }
};

export {};
