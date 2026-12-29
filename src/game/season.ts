/** 겨울 눈은 크리스마스 장식을 걷은 뒤에도 남는다. */
export const SNOW = true;

const xmasOverride = import.meta.env.DEV ? new URLSearchParams(location.search).get('xmas') : null;

/** 2027년 1월 4일 0시(한국 시각)부터 크리스마스 장식을 걷는다. */
export const XMAS = xmasOverride === '0' ? false
  : xmasOverride === '1' ? true
  : Date.now() < Date.UTC(2027, 0, 3, 15);
