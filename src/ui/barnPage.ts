import { artName, barnArt, faceTop } from '../art/barnCast';
import { barnBook, type BarnTalk } from '../net/barn';
import './barnPage.css';
import { element } from './dom';

/** 얼굴 칸의 크기(px)와 그림에서 잘라 쓰는 한 변 */
const FACE = 44;
const CUT = 108;
const SHEET_H = 256;

const dateOf = (day: string) => {
  const [, month, date] = day.split('-').map(Number);
  return `${month}월 ${date}일`;
};
const button = (cls: string, parent: HTMLElement, text: string, press: () => void) => {
  const one = element(cls, parent, 'button') as HTMLButtonElement;
  one.type = 'button';
  one.textContent = text;
  one.addEventListener('click', press);
  return one;
};

/** 도감의 축사 묶음: 제목과 날짜가 한 줄씩. 들은 것이 없으면 묶음이 없다 */
export function paintBarnPage(list: HTMLElement, read: (talk: BarnTalk) => void) {
  const { items, more } = barnBook;
  if (!items.length) return;
  const card = element('sb-map barn-page', list);
  element('sb-map-name', card).textContent = '축사에서 들은 이야기';
  for (const talk of items) {
    const row = button('sb-memory barn-row', card, '', () => read(talk));
    element('', row, 'span').textContent = talk.title;
    element('barn-row-day', row, 'span').textContent = dateOf(talk.day);
  }
  if (more) button('sb-memory', card, '더 보기', () => void barnBook.load(true));
}

/** 이야기 하나를 글로 다시 읽는 쪽 */
export function paintBarnTale(body: HTMLElement, { title, day, cast, lines }: BarnTalk, back: () => void) {
  const head = element('barn-tale-head', body);
  button('sb-memory', head, '목록', back);
  element('barn-tale-title', head).textContent = title;
  element('barn-row-day', head, 'span').textContent = dateOf(day);
  const list = element('barn-tale', body);
  let last = -1;
  for (const { who, text } of lines) {
    const actor = cast[who];
    const row = element('barn-tale-line', list);
    const face = element('barn-face', row);
    const words = element('', row);
    if (actor && who !== last) {
      const k = FACE / CUT;
      Object.assign(face.style, { backgroundImage: `url("${barnArt(artName(actor))}")`, backgroundSize: `auto ${SHEET_H * k}px` });
      // 두 모습이 나란한 그림이라 왼쪽 모습의 가운데는 전체 폭의 4분의 1이다
      const image = new Image();
      image.onload = () => { face.style.backgroundPosition = `${-((image.naturalWidth / image.naturalHeight / 4) * SHEET_H - CUT / 2) * k}px ${-faceTop(actor) * k}px`; };
      image.src = barnArt(artName(actor));
      element('barn-tale-who', words).textContent = actor.name;
    }
    element('', words).textContent = text;
    last = who;
  }
}
