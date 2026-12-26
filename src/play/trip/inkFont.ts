import fontKo from './font/yeon-sung-korean.woff2?url';
import fontLatin from './font/yeon-sung-latin.woff2?url';

let fonts: Promise<unknown> | null = null;
/** 붓 글씨체(연성체). Shadow DOM 안에서 선언할 수 없어 문서에 넣는다. 처음 부를 때 한 번 읽고, 못 읽어도 끝난다 */
export function inkFont() {
  const face = (url: string, unicodeRange?: string) => {
    const f = new FontFace('Yeon Sung', `url(${url}) format('woff2')`, { display: 'swap', ...(unicodeRange && { unicodeRange }) });
    document.fonts.add(f);
    return f.load();
  };
  fonts ??= Promise.all([face(fontKo), face(fontLatin, 'U+20-24F, U+2010-2044, U+2212')]).catch(() => undefined);
  return fonts;
}
