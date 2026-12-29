import { animalSheet, type RanchColor, type RanchSpecies } from '../art/ranchAnimals';
import type { Economy } from '../game/economy';
import { goldText } from '../game/gold';
import { goodsIcon, goodsLabel, refreshGoods, sellGoods, type GoodsState } from '../net/goods';
import { ranchAction, ranchGood, ranchState, type RanchArgs, type RanchState, type RanchVerb } from '../net/ranch';
import { ranchSound } from '../sound/ranch';
import { element } from './dom';
import { Modal } from './modal';
import './ranch.css';

type Page = 'adopt' | 'barn' | 'fill' | 'coop';
const title = { adopt: '목장지기 보리', barn: '내 축사', fill: '여물통', coop: '농산물' };

function face(root: HTMLElement, species: RanchSpecies, color: RanchColor, young: boolean) {
  const art = element('ranch-face', root);
  art.style.backgroundImage = 'url("' + import.meta.env.BASE_URL + animalSheet(species, color, young) + '")';
}

export function ranchWindow(root: HTMLElement, economy: Economy, start: Page, changed?: (s: RanchState) => void, sold?: (item: string, count: number) => void) {
  const modal = new Modal(root, 'ranch-window', title[start]).help(start === 'coop' ? 'coop' : 'ranch');
  const body = element('ranch-body', modal.box);
  const note = element('ranch-note', modal.box);
  let state: RanchState;
  let products: GoodsState;
  let page = start;
  let species: RanchSpecies = 'hen';
  let color: RanchColor = 'a';
  let name = '';
  let editing = 0;
  let busy = false;

  function button(parent: HTMLElement, text: string, action: () => void, primary = false) {
    const b = element('modal-button' + (primary ? ' primary' : ''), parent, 'button') as HTMLButtonElement;
    b.type = 'button';
    b.textContent = text;
    b.addEventListener('click', () => {
      if (!busy) action();
    });
    return b;
  }

  function nameField(parent: HTMLElement, submit: () => void) {
    const input = element('ranch-input', parent, 'input') as HTMLInputElement;
    input.value = name;
    input.placeholder = '이름';
    input.autocomplete = 'off';
    input.maxLength = 16;
    input.setAttribute('aria-label', '동물 이름');
    const syncName = () => {
      name = Array.from(input.value).slice(0, 8).join('');
      if (input.value !== name) input.value = name;
    };
    input.addEventListener('compositionend', syncName);
    input.addEventListener('input', (e) => {
      if (!(e as InputEvent).isComposing) syncName();
    });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.isComposing && !busy) submit();
    });
  }

  async function run(verb: RanchVerb, args: RanchArgs) {
    if (busy) return;
    busy = true;
    body.inert = true;
    note.textContent = '';
    try {
      const reply = await ranchAction(economy, verb, args);
      if (typeof reply === 'string') {
        note.textContent = reply;
        return;
      }
      state = reply;
      changed?.(state);
      if (verb === 'adopt') {
        ranchSound(species);
        page = 'barn';
      }
      if (verb === 'fill') ranchSound('pour');
      editing = 0;
      name = '';
      if (modal.isOpen) render();
    } finally {
      busy = false;
      body.inert = false;
    }
  }

  function adopt() {
    const list = element('ranch-kinds', body);
    for (const s of state.species) {
      const b = button(list, '', () => { species = s.id; render(); }, species === s.id);
      face(b, s.id, 'a', false);
      element('', b, 'span').textContent = s.label;
    }
    const picked = state.species.find((s) => s.id === species)!;
    const preview = element('ranch-preview', body);
    const portrait = element('ranch-portrait', preview);
    face(portrait, species, color, true);
    const info = element('', preview);
    element('ranch-name', info).textContent = species === 'hen' ? '병아리' : '새끼 ' + picked.label;
    element('', info).textContent = goldText(!state.barn && species === 'hen' ? 0 : picked.price);
    const row = element('ranch-colors', info);
    for (const c of ['a', 'b', 'c'] as const) {
      const b = button(row, '', () => { color = c; render(); }, color === c);
      b.setAttribute('aria-label', '빛깔 ' + c);
      face(b, species, c, false);
    }
    const form = element('ranch-row', body);
    const submit = () => void run('adopt', { species, color, name: name.trim() });
    nameField(form, submit);
    button(form, '데려오기', submit, true).disabled = !state.barn && species !== 'hen';
  }

  function barn() {
    element('ranch-row', body).textContent = '제' + state.barn + '축사　' + state.animals.length + ' / ' + state.level * 4 + '마리　여물 ' + state.fodder;
    for (const a of state.animals) {
      const row = element('ranch-row', body);
      face(row, a.species, a.color, a.young);
      if (editing === a.id) {
        const save = () => void run('rename', { animal: a.id, name: name.trim() });
        nameField(row, save);
        button(row, '저장', save, true);
        button(row, '취소', () => { editing = 0; name = ''; render(); });
      } else {
        const info = element('ranch-grow', row);
        element('', info, 'span').textContent = a.name;
        element('ranch-love', info, 'span').textContent = ' ♥ ' + a.hearts;
        element('', info).textContent = [a.fed ? '먹음' : '빈속', a.petted && '쓰다듬음', a.collected && '거둠', a.ready && '다 됨'].filter(Boolean).join(' · ');
        button(row, '이름', () => { editing = a.id; name = a.name; render(); });
      }
    }
    if (state.level < 3) {
      const row = element('ranch-row', body);
      element('ranch-grow', row).textContent = '나무 ' + state.level * 20 + ' · 돌 ' + state.level * 15 + ' · ' + goldText(state.upgrade);
      button(row, '넓히기', () => void run('expand', { level: state.level }));
    }
  }

  function trough() {
    const need = state.animals.reduce((sum, a) => sum + (a.fed ? 0 : state.species.find((s) => s.id === a.species)!.ration - Number(!state.snow)), 0);
    element('ranch-row', body).textContent = '남은 여물 ' + state.fodder + ' / 120　빈 배 ' + state.animals.filter((a) => !a.fed).length + '마리';
    const sources = [
      { id: 'feed', name: '사료', count: state.feed, units: 1 },
      { id: 'roadside_grass', name: '길가의 풀', count: state.stash.roadside_grass ?? 0, units: 1 },
      ...state.crops.filter((c) => c.count > 0),
    ];
    for (const s of sources) {
      const row = element('ranch-row', body);
      element('ranch-grow', row).textContent = s.name + ' ' + s.count + '개';
      const count = Math.min(s.count, Math.floor((120 - state.fodder) / s.units), Math.max(1, Math.ceil((need - state.fodder) / s.units)));
      button(row, count ? count + '개 붓기' : '붓기', () => void run('fill', { item: s.id, count })).disabled = !count;
    }
  }

  async function sell(item: string, grade: string) {
    busy = true;
    body.inert = true;
    try {
      const data = await sellGoods(economy, item, grade);
      if (data) {
        sold?.(item, data.sold);
        products = data;
        render();
      }
      note.textContent = data ? goldText(data.earned) + ' 받았어요.' : '다시 확인해 주세요.';
    } finally {
      body.inert = false;
      busy = false;
    }
  }

  function feed() {
    const row = element('ranch-row ranch-feed', body);
    const bag = element('ranch-bag', row);
    element('ranch-icon', bag, 'img').setAttribute('src', ranchGood('feed'));
    element('ranch-grow', bag).textContent = '사료 ' + state.feed + '개';
    for (const count of [1, 10, 100]) {
      const price = state.feedPrice * count;
      button(row, count + '개 ' + goldText(price), () => void run('buy', { count })).disabled = economy.gold < BigInt(price);
    }
  }

  function coop() {
    if (state?.barn) feed();
    for (const g of products.goods) {
      const row = element('ranch-row', body);
      element('ranch-icon', row, 'img').setAttribute('src', goodsIcon(g.item));
      const grade = { normal: '', good: '좋은 ', best: '최고급 ' }[g.grade];
      element('ranch-grow', row).textContent = grade + goodsLabel(g.item) + ' ' + g.count + '개';
      button(row, goldText(g.count * g.price) + '에 판매', () => void sell(g.item, g.grade));
    }
  }

  function render() {
    body.replaceChildren();
    note.textContent = '';
    if (start === 'adopt' && state.barn) {
      const tabs = element('ranch-row', body);
      for (const id of ['adopt', 'barn'] as const) {
        button(tabs, id === 'adopt' ? '새 식구' : '내 축사', () => { page = id; editing = 0; name = ''; render(); }, id === page);
      }
      element('ranch-money', tabs).textContent = goldText(economy.gold);
    }
    ({ adopt, barn, fill: trough, coop })[page]();
  }

  if (start === 'coop') {
    void ranchState().then(async (barn) => {
      const data = barn?.stock ?? await refreshGoods();
      if (!modal.isOpen) return;
      if (!data) return modal.close();
      if (barn) state = barn;
      products = data;
      render();
      if (!barn?.barn && !data.goods.length) note.textContent = '가방이 비었어요.';
    });
    return;
  }
  void ranchState().then((data) => {
    if (!modal.isOpen) return;
    if (!data) return modal.close();
    state = data;
    render();
  });
}
