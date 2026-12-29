import { animalSheet, animalSize, type RanchColor, type RanchSpecies } from '../art/ranchAnimals';
import { element } from './dom';
import { Modal } from './modal';
import './yard.css';
import './ranch.css';

const COLORS = ['a', 'b', 'c'] as const;
const NAME_MAX = 8;
/** 이름 칸에 미리 적어 두는 이름들. 이미 쓴 이름은 건너뛴다 */
const NAMES: Record<RanchSpecies, readonly string[]> = {
  hen: ['꼬꼬', '구구', '노랑이', '달이', '보리알', '콩이'],
  duck: ['꽥꽥이', '물결이', '동동이', '버들이', '하양이', '방울이'],
  pig: ['꿀꿀이', '도토리', '분홍이', '복돌이', '통통이', '감자'],
  sheep: ['몽실이', '구름이', '솜이', '보들이', '눈송이', '포근이'],
  goat: ['매애', '바위', '산들이', '뿔이', '들레', '재롱이'],
  cow: ['누렁이', '얼룩이', '순둥이', '우람이', '여름이', '하늘이'],
};
export const freeName = (species: RanchSpecies, used: readonly string[]) => {
  const names = NAMES[species];
  for (let n = 1; ; n++) {
    const found = names.map((name) => (n > 1 ? `${name}${n}` : name)).find((name) => !used.includes(name));
    if (found) return found;
  }
};

/** 동물 그림 한 칸(가만히 선 앞모습). 게임처럼 두 배로 그리고, 줄 하나에 다 들지 않는 큰 동물만 줄(row)에서 한 배로 줄인다 */
export function animalFace(root: HTMLElement, species: RanchSpecies, color: RanchColor, young: boolean, row = false) {
  const art = element(row && animalSize(species, young).height > 19 ? 'ranch-face small' : 'ranch-face', root);
  art.style.backgroundImage = `url("${import.meta.env.BASE_URL}${animalSheet(species, color, young)}")`;
  return art;
}

function nameField(root: HTMLElement, start: string, submit: () => void) {
  const input = element('ranch-input', root, 'input') as HTMLInputElement;
  input.type = 'text';
  input.value = start;
  input.autocomplete = 'off';
  input.maxLength = NAME_MAX * 2;
  input.setAttribute('aria-label', '이름');
  const trim = () => {
    const name = Array.from(input.value).slice(0, NAME_MAX).join('');
    if (input.value !== name) input.value = name;
  };
  input.addEventListener('compositionend', trim);
  input.addEventListener('input', (e) => { if (!(e as InputEvent).isComposing) trim(); });
  input.addEventListener('focus', () => input.select());
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) submit(); });
  return input;
}

export interface AdoptForm {
  species: RanchSpecies;
  young: boolean;
  name: string;
  /** 다 되면 undefined, 안 되면 보일 문구 */
  submit(color: RanchColor, name: string): Promise<string | undefined>;
}

/** 빛깔 셋에서 고르고 이름을 고친다. 첫 닭과 사 오는 새끼가 같은 모양을 쓴다. */
export function adoptForm(root: HTMLElement, { species, young, name, submit }: AdoptForm, done: () => void) {
  let color: RanchColor = 'a';
  let busy = false;
  const row = element('ranch-colors', root);
  const picks = COLORS.map((c) => {
    const b = element('modal-button', row, 'button') as HTMLButtonElement;
    b.type = 'button';
    b.setAttribute('aria-label', `빛깔 ${c}`);
    // 병아리와 새끼 오리는 빛깔이 거의 같아 보여 다 큰 모습을 옆에 둔다.
    if (young) animalFace(b, species, c, true).classList.toggle('small', animalSize(species, false).height > 19);
    animalFace(b, species, c, false, young);
    b.addEventListener('click', () => { color = c; paint(); });
    return b;
  });
  const paint = () => picks.forEach((b, i) => {
    b.classList.toggle('primary', COLORS[i] === color);
    b.setAttribute('aria-pressed', String(COLORS[i] === color));
  });
  paint();
  const line = element('ranch-naming', root);
  const note = element('yard-note', root);
  const go = async () => {
    if (busy) return;
    busy = button.disabled = true;
    note.textContent = '';
    const error = await submit(color, input.value.trim());
    busy = button.disabled = false;
    if (error) note.textContent = error;
    else done();
  };
  const input = nameField(line, name, () => void go());
  const button = element('modal-button primary', line, 'button') as HTMLButtonElement;
  button.type = 'button';
  button.textContent = '데려오기';
  button.addEventListener('click', () => void go());
}

/** 큰 값을 치르기 전에 한 번 더 묻는다. */
export function askForm(root: HTMLElement, text: string, label: string, submit: () => Promise<string | undefined>, done: () => void) {
  element('yard-text', root).textContent = text;
  const button = element('modal-button primary', element('ranch-naming', root), 'button') as HTMLButtonElement;
  button.type = 'button';
  button.textContent = label;
  const note = element('yard-note', root);
  button.addEventListener('click', async () => {
    button.disabled = true;
    const error = await submit();
    button.disabled = false;
    if (error) note.textContent = error;
    else done();
  });
}

/** 구역을 정할 때: 첫 닭을 고르는 작은 창 */
export function firstHenWindow(form: AdoptForm) {
  const modal = new Modal(document.getElementById('hud')!, 'yard-window ranch-window', '첫 닭');
  adoptForm(modal.box, form, () => modal.close());
  return modal;
}

export interface AnimalInfo {
  name: string;
  species: RanchSpecies;
  color: RanchColor;
  young: boolean;
  lines: readonly string[];
  rename(name: string): Promise<string | undefined>;
}

/** 내 동물 하나: 그림과 지금 모습 몇 줄, 이름 바꾸기 */
export function animalWindow(info: AnimalInfo) {
  const modal = new Modal(document.getElementById('hud')!, 'yard-window ranch-window', info.name);
  const body = element('ranch-info', modal.box);
  animalFace(element('ranch-portrait', body), info.species, info.color, info.young);
  const text = element('', body);
  for (const line of info.lines) element('', text).textContent = line;
  const row = element('ranch-naming', modal.box);
  const note = element('yard-note', modal.box);
  const open = element('modal-button', row, 'button') as HTMLButtonElement;
  open.type = 'button';
  open.textContent = '이름 바꾸기';
  open.addEventListener('click', () => {
    row.replaceChildren();
    let busy = false;
    const save = async () => {
      const name = input.value.trim();
      if (busy) return;
      if (name === info.name) { modal.close(); return; }
      busy = button.disabled = true;
      const error = await info.rename(name);
      busy = button.disabled = false;
      if (error) note.textContent = error;
      else modal.close();
    };
    const input = nameField(row, info.name, () => void save());
    const button = element('modal-button primary', row, 'button') as HTMLButtonElement;
    button.type = 'button';
    button.textContent = '바꾸기';
    button.addEventListener('click', () => void save());
    input.focus();
  });
  return modal;
}
