import fontKo from './font/do-hyeon-korean.woff2?url';
import fontLatin from './font/do-hyeon-latin.woff2?url';

/** 붓 화면의 글씨체. 창 밖의 CSS는 --ink-font(ink.ts inkVars), 맵 이름표는 이 글을 쓴다. 창 안은 ink.css의 --head와 --body */
const FACE = 'Do Hyeon';
export const INK_FONT = `'${FACE}', 'Malgun Gothic', sans-serif`;

let fonts: Promise<unknown> | null = null;
/** 붓 화면의 글씨체(도현체, 자리에 맞춰 92%로 줄인 것). Shadow DOM 안에서 선언할 수 없어 문서에 넣는다. 처음 부를 때 한 번 읽고, 못 읽어도 끝난다 */
export function inkFont() {
  const face = (url: string, unicodeRange?: string) => {
    const f = new FontFace(FACE, `url(${url}) format('woff2')`, { display: 'swap', ...(unicodeRange && { unicodeRange }) });
    document.fonts.add(f);
    return f.load();
  };
  fonts ??= Promise.all([face(fontKo), face(fontLatin, 'U+20-24F, U+2010-2044, U+2212')]).catch(() => undefined);
  return fonts;
}
