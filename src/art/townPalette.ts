/** 잔디와 그 사이 풀, 낙엽의 낮색에 짝지은 월광색. 돌과 물 위로는 밤 그늘만 진다. */
const meadow = [
  [0x788ba9, 0x4b536b], [0x90a2bf, 0x5d697d], [0xa4b7d1, 0x717c95], [0xb2c6de, 0x828ca6],
  [0xc5d5e5, 0x929eb4], [0xd1dfee, 0xa2acc2], [0xe0ebf6, 0xb4bcd0], [0xedf4f9, 0xc4cbde],
  [0xf9faf9, 0xd8dfef], [0x879bb2, 0x5d697d], [0xa8bacf, 0x717c95], [0xc3d4e2, 0x828ca6],
  [0xd6e2eb, 0xa2acc2], [0xe2ecf4, 0xb4bcd0], [0xf5f8fa, 0xc4cbde],
  [0x72612d, 0x193d43], [0x84702b, 0x21494a], [0x96832c, 0x24534c], [0xa89634, 0x295d52],
  [0xb8a23b, 0x346a59], [0xcbb24d, 0x427960], [0xdec45b, 0x598264], [0xead276, 0x799477],
  [0x546029, 0x18383d], [0x70712b, 0x19454b], [0x84852e, 0x1b5150], [0x939637, 0x245953],
  [0xa9a33f, 0x2d685b], [0xc0b34b, 0x387561], [0xe2cd64, 0x497e6a], [0xf1df7f, 0x698c70],
  [0x876b32, 0x193d43], [0xa68538, 0x21494a], [0xbf9d43, 0x24534c], [0xcbac48, 0x295d52],
  [0xd4b854, 0x346a59], [0xe6cc72, 0x427960],
];

const rgba = (c: number) => (0xff000000 | ((c & 255) << 16) | (c & 0xff00) | (c >>> 16)) >>> 0;
const night = new Map(meadow.map(([day, moon]) => [rgba(day), rgba(moon)]));

export function moonColors(area: ImageData) {
  const pixels = new Uint32Array(area.data.buffer);
  for (let i = 0; i < pixels.length; i++) {
    const color = night.get(pixels[i]);
    if (color !== undefined) pixels[i] = color;
  }
}

/** 시작마을 땅을 구울 때 쓴 색표의 재질(어두운 색부터). 다른 바깥 맵의 바닥 무늬(fieldPattern.ts)도 이 색만 쓴다. */
const tones = (list: string) => list.split(' ').map((c) => parseInt(c, 16));
export const TOWN_TONES = {
  mus: tones('72612d 84702b 96832c a89634 b8a23b cbb24d dec45b ead276'),
  herbs: tones('546029 70712b 84852e 939637 a9a33f c0b34b e2cd64 f1df7f'),
  gravel: tones('9a7045 b88c58 cd9e65 d9ad74 e6bd89 f1d5a4'),
  autumn: tones('75512b 915226 ae5326 c96223 dd8125 ffa235 f7c653'),
  petals: tones('9c402e d45e2d f59b3a f9d76e'),
  rocks: ['6e573f 907358 a78d72 b69d80 c4ae94 d9c6a7 e4cfb1', '645443 85735f 998775 a99580 bca58e d0bba4 e3ceb8', '655646 7e7467 94897c a39787 b2a999 c5bdaa dbd1bb', '73563d 907157 a8886c b89a7e c7ac8e dec2a4 e8d0af'].map(tones),
  snowRocks: ['626174 777380 8a858b 9d9798 aca7a4 c2bdb9 d6d5d2', '635e66 746d73 867b7a 9b908e b2a6a1 c5bbb4 d8d3ca', '535b6f 656e80 7b8393 8e97a5 a4acb7 b8bec8 d0d2d9', '635e66 746d73 867b7a 9b908e b2a6a1 c5bbb4 d8d3ca'].map(tones),
  powder: tones('788ba9 90a2bf a4b7d1 b2c6de c5d5e5 d1dfee e0ebf6 edf4f9 f9faf9'),
  straw: tones('66533d 8a673e a38153 c49f63 dabb7e ecd9a9'),
  trace: tones('887a73 a29384 b3a395 c7b8a7 d2c8bc dfdbd3'),
  thaw: tones('61614a 827750 9f8c54 b8a577 cbc7a0 e5dbbd'),
} as const;
