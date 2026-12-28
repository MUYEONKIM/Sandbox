/**
 * 캔버스에 쓰는 도트 글꼴(화면 글은 wood.css의 --t-*). 원래 크기(작은 글 12, 제목 16)의 배수로만 그려야 도트가 뭉개지지 않으므로,
 * 바라는 크기에 가장 가까운 배수를 고른다.
 */
const SMALL = "'ITS Dot Small', 'Malgun Gothic', 'Apple SD Gothic Neo', sans-serif";
const HEAD = "'ITS Dot Head', 'Malgun Gothic', 'Apple SD Gothic Neo', sans-serif";
const SIZES = [
  { px: 12, face: SMALL },
  { px: 16, face: HEAD },
  { px: 24, face: SMALL },
  { px: 32, face: HEAD },
];

export function dotFont(size: number) {
  const { px, face } = SIZES.reduce((best, s) => (Math.abs(s.px - size) < Math.abs(best.px - size) ? s : best));
  return { px, font: `400 ${px}px ${face}` };
}

/**
 * 캔버스는 글꼴을 기다려 주지 않고 한 번 그린 그림은 다시 그리지 않으므로, 켤 때 자주 쓰는 글자 파일(font.css의 common) 셋을 미리 받는다.
 * document.fonts.load(글꼴, 글자)는 쓰지 않는다: 범위가 겹치는 드문 글자 파일(rare)까지 받는다.
 */
export function loadDotFonts() {
  for (const face of document.fonts) if (face.family.includes('ITS Dot') && /^U\+20-7E\b/i.test(face.unicodeRange)) face.load().catch(() => undefined);
}
