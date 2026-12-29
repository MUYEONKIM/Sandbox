import { ORCHARD_FRUITS, type OrchardFruit } from '../art/orchardTrees';
import { goldText, parseGold } from '../game/gold';
import { goodsLabel } from '../net/goods';
import type { Act, Args, OrchardState, Tree, Verb } from '../net/orchard';
import { element } from './dom';
import { Modal } from './modal';
import './orchard.css';

const path = import.meta.env.BASE_URL + 'sprites/orchard/';
const titles = { home: '과수원지기 다래', plant: '묘목', graft: '접붙이기', expand: '넓히기', cut: '나무 베기' };
type Page = keyof typeof titles;

function icon(root: HTMLElement, id: string, hidden = false) {
  const img = element('orchard-icon', root, 'img') as HTMLImageElement;
  img.src = path + 'goods/' + id + '.webp';
  img.alt = hidden ? '?' : goodsLabel(id.replace(/_sapling$/, ''));
  if (hidden) img.classList.add('unpicked');
}
function button(root: HTMLElement, label: string, click: () => void, primary = false) {
  const b = element('modal-button' + (primary ? ' primary' : ''), root, 'button') as HTMLButtonElement;
  b.type = 'button';
  b.textContent = label;
  b.onclick = click;
  return b;
}
function preview(root: HTMLElement, id: OrchardFruit) {
  const img = element('orchard-preview', root);
  img.style.backgroundImage = 'url("' + path + 'trees/' + id + '.webp")';
}

export function orchardWindow(state: OrchardState, now: number, act: Act, talk: () => void,
  start: Page = 'home', slot?: number) {
  const root = document.getElementById('hud')!;
  const modal = new Modal(root, 'orchard-window', titles[start]).help('orchard');
  const body = element('orchard-body', modal.box);
  const note = element('orchard-note', modal.box);
  const mine = state.plots[state.plot - 1];
  const trees = mine?.trees ?? [];
  const first = state.starter === 'given';
  let selected = state.fruits[0];
  let place = slot ?? Array.from({ length: state.level * 4 }, (_, i) => i).find(i => !trees.some(t => t.slot === i));
  let busy = false;

  async function submit(verb: Verb, args: Args) {
    if (busy) return;
    busy = body.inert = true;
    try {
      const error = await act(verb, args);
      if (!error) modal.close();
      else note.textContent = error;
    } finally {
      busy = body.inert = false;
    }
  }

  function home() {
    const row = element('orchard-row', body);
    const face = element('orchard-face', row, 'img') as HTMLImageElement;
    face.src = path + 'orchardist.webp';
    face.alt = '다래';
    const collection = element('orchard-collection', row);
    element('orchard-caption', collection).textContent = '거둔 열매  ' + state.picked.length + ' / 12';
    const album = element('orchard-grid', collection);
    for (const id of ORCHARD_FRUITS) icon(album, id, !state.picked.includes(id));
    const menu = element('orchard-menu', body);
    button(menu, '대화하기', () => { modal.close(); talk(); }, true);
    for (const page of ['plant', 'graft', 'expand'] as const) {
      const b = button(menu, titles[page], () => draw(page));
      b.disabled = !mine || (page === 'expand' && !state.upgrade);
    }
  }

  function plant() {
    const row = element('orchard-row', body);
    preview(row, selected.id);
    const info = element('orchard-info', row);
    element('orchard-heading', info).textContent = goodsLabel(selected.id) + '나무';
    if (first) element('orchard-caption', info).textContent = '다래의 묘목';
    else element('orchard-caption', info).textContent = goldText(selected.price);
    if (slot === undefined && mine) {
      const places = element('orchard-places', info);
      for (let i = 0; i < state.level * 4; i++) {
        const b = button(places, String(i + 1), () => { place = i; draw('plant'); }, i === place);
        b.disabled = trees.some(t => t.slot === i);
      }
    } else if (place !== undefined) element('orchard-caption', info).textContent = (place + 1) + '번 자리';
    if (!first) {
      const grid = element('orchard-grid', body);
      for (const f of state.fruits) {
        const b = button(grid, '', () => { selected = f; draw('plant'); }, selected === f);
        icon(b, f.id + '_sapling');
        element('', b).textContent = goodsLabel(f.id);
      }
    }
    const footer = element('orchard-footer', body);
    if (!first) wallet(footer);
    button(footer, '심기', () => void submit('plant', { slot: place!, fruit: selected.id }), true)
      .disabled = !mine || place === undefined;
  }

  function wallet(row: HTMLElement) {
    element('orchard-wallet', row).textContent = goldText(parseGold(state.gold) ?? 0n);
  }

  function graft() {
    let found = false;
    for (const t of trees) {
      const f = state.fruits.find(v => v.id === t.fruit)!;
      if (t.joined || Date.parse(t.grown) > now || Date.parse(t.ripe) <= now ||
        (!f.count && (f.material === 'firepepper' || f.material === 'rosewheat'))) continue;
      found = true;
      const row = element('orchard-row orchard-option', body);
      icon(row, t.fruit);
      const info = element('orchard-info', row);
      element('', info).textContent = (t.slot + 1) + '번  ' + goodsLabel(t.fruit) + '나무';
      element('', info).textContent = f.materialName + '  ' + f.count + ' / ' + state.graftCount;
      button(row, '접붙이기', () => void submit('graft', treeArgs(t)), true).disabled = f.count < state.graftCount;
    }
    if (!found) element('orchard-empty', body).textContent = '지금은 접붙일 나무가 없어요.';
  }

  function treeArgs(t: Tree) {
    return { slot: t.slot, planted: t.planted };
  }

  function draw(page: Page) {
    modal.box.querySelector('.office-title')!.textContent = titles[page];
    body.replaceChildren();
    note.textContent = '';
    switch (page) {
      case 'home': home(); break;
      case 'plant': plant(); break;
      case 'graft': graft(); break;
      case 'expand': {
        const row = element('orchard-row', body);
        const info = element('orchard-info', row);
        const n = state.level;
        element('orchard-heading', info).textContent = n * 4 + '자리 → ' + (n + 1) * 4 + '자리';
        element('', info).textContent = '나무 ' + n * 20 + ' · 돌 ' + n * 15 + ' · ' + goldText(state.upgrade!);
        const footer = element('orchard-footer', body);
        wallet(footer);
        button(footer, '넓히기', () => void submit('expand', { level: n }), true);
        break;
      }
      case 'cut': {
        const t = trees.find(tree => tree.slot === slot)!;
        const row = element('orchard-row', body);
        const fruit = t.joined && Date.parse(t.joined) <= now
          ? state.fruits.find(f => f.id === t.fruit)!.special : t.fruit;
        icon(row, fruit);
        element('orchard-info', row).textContent = (t.slot + 1) + '번 ' + goodsLabel(fruit) + '나무를 벨까요?';
        button(row, '취소', () => modal.close());
        button(row, '베기', () => void submit('cut', treeArgs(t)), true);
      }
    }
    if (page !== start) button(body, '돌아가기', () => draw(start)).classList.add('orchard-back');
  }
  draw(start);
  return modal;
}

export class OrchardPanel {
  private readonly root = element('farm-panel orchard-panel', document.getElementById('hud')!);
  private title = '';
  private actions: [string, () => void][] = [];
  constructor() { this.root.hidden = true; }
  show(title: string, actions: [string, () => void][]) {
    const same = this.title === title && this.actions.length === actions.length &&
      actions.every(([label], i) => label === this.actions[i][0]);
    // 옆 나무도 글이 같으면 누르는 대상만 바꾼다.
    this.actions = actions;
    this.root.hidden = false;
    if (same) return;
    this.title = title;
    this.root.replaceChildren();
    element('farm-panel-title', this.root).textContent = title;
    if (!actions.length) return;
    const row = element('farm-panel-buttons', this.root);
    actions.forEach(([label], i) => {
      const b = element('farm-panel-button', row, 'button') as HTMLButtonElement;
      b.type = 'button';
      b.textContent = label;
      b.onclick = () => this.actions[i]?.[1]();
    });
  }
  hide() { this.root.hidden = true; }
  destroy() { this.root.remove(); }
}
