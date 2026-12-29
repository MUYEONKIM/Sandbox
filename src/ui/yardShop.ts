import { goldText } from '../game/gold';
import { josa } from '../game/pets';
import { goodsIcon, goodsLabel, type GoodsState } from '../net/goods';
import { element } from './dom';
import type { HelpSource } from './help';
import { Modal } from './modal';
import './yard.css';

/** 사는 것 한 줄 */
export interface ShopRow {
  id: string;
  name: string;
  line?: string;
  /** 그림 주소, 또는 칸에 직접 그리는 일 */
  icon: string | ((cell: HTMLElement) => void);
  /** 하나의 값 */
  price: number;
  /** 한 번에 사는 개수들. 없으면 하나 */
  counts?: readonly number[];
  /** 살 수 없는 까닭(4/4처럼 짧은 것). 단추가 꺼진다 */
  full?: string;
  /** 적으면 바로 사지 않고 같은 창의 다음 장을 연다(동물의 빛깔과 이름). 다 되면 done()으로 돌아온다 */
  next?: (page: HTMLElement, done: () => void) => void;
}

/** 파는 동물 한 줄 */
export interface ShopAnimal {
  id: number;
  name: string;
  line: string;
  price: number;
  icon: (cell: HTMLElement) => void;
}

export interface ShopView {
  gold: bigint;
  rows: readonly ShopRow[];
  goods: GoodsState['goods'];
  animals?: readonly ShopAnimal[];
}

export interface YardShopHost {
  title: string;
  help: HelpSource;
  view(): ShopView;
  /** 다 되면 undefined, 안 되면 보일 문구 */
  buy(id: string, count: number): Promise<string | undefined>;
  /** item이 없으면 모두 */
  sell(item?: string): Promise<string | undefined>;
  part?(animal: number): Promise<string | undefined>;
  closed?(): void;
}

export interface YardShop {
  readonly isOpen: boolean;
  /** 상태가 밖에서 바뀌었을 때 */
  refresh(): void;
  close(): void;
}

export type ShopTab = 'buy' | 'sell';

/** 종류마다 한 줄로 모은다. */
function piles(goods: GoodsState['goods']) {
  const sums = new Map<string, { count: number; total: number }>();
  for (const { item, count, total } of goods) {
    const sum = sums.get(item) ?? { count: 0, total: 0 };
    sum.count += count;
    sum.total += total;
    sums.set(item, sum);
  }
  return [...sums].filter(([, { count }]) => count > 0);
}

/** 목장과 과수원의 가게 창(2026-12-29): 탭 둘(사기, 팔기)과 가진 골드. 무엇을 파는지는 부르는 쪽이 준다. */
export function yardShop(host: YardShopHost, start: ShopTab = 'buy'): YardShop {
  const modal = new Modal(document.getElementById('hud')!, 'yard-shop', host.title).help(host.help).whenClosed(() => host.closed?.());
  const top = element('yard-tabs', modal.box);
  const body = element('yard-body', modal.box);
  const note = element('yard-note', modal.box);
  let tab = start;
  let page: ShopRow['next'];
  let asking = 0;
  let busy = false;

  function button(parent: HTMLElement, text: string, run: () => void, off = false, cls = '') {
    const b = element('modal-button ' + cls, parent, 'button') as HTMLButtonElement;
    b.type = 'button';
    b.textContent = text;
    b.disabled = off;
    b.addEventListener('click', () => { if (!busy) run(); });
    return b;
  }

  async function submit(work: () => Promise<string | undefined>) {
    if (busy) return;
    busy = body.inert = true;
    note.textContent = '';
    let error: string | undefined;
    try {
      error = await work();
    } finally {
      busy = body.inert = false;
    }
    if (!modal.isOpen) return;
    asking = 0;
    render();
    note.textContent = error ?? '';
  }

  function row(icon: ShopRow['icon'], name: string, line = '') {
    const r = element('yard-row', body);
    const cell = element('yard-icon', r);
    if (typeof icon === 'string') {
      const img = element('', cell, 'img') as HTMLImageElement;
      img.src = icon;
      img.alt = '';
    } else icon(cell);
    const text = element('yard-text', r);
    const title = element('yard-name', text);
    title.textContent = name;
    if (line) element('yard-line', text).textContent = line;
    return { row: r, buttons: element('yard-buy', r), title };
  }

  function buying(view: ShopView) {
    for (const item of view.rows) {
      const { buttons } = row(item.icon, item.name, item.line);
      if (item.full) {
        button(buttons, item.full, () => undefined, true);
        continue;
      }
      const { next } = item;
      for (const count of item.counts ?? [1]) {
        const price = item.price * count;
        button(buttons, (item.counts ? count + '개 ' : '') + goldText(price), () => {
          if (next) { page = next; note.textContent = ''; render(); }
          else void submit(() => host.buy(item.id, count));
        }, view.gold < BigInt(price));
      }
    }
  }

  function selling(view: ShopView) {
    const goods = piles(view.goods);
    if (goods.length) {
      const all = element('yard-all', body);
      button(all, '모두 팔기 ' + goldText(goods.reduce((sum, [, g]) => sum + g.total, 0)), () => void submit(() => host.sell()), false, 'primary');
    }
    for (const [item, { count, total }] of goods) {
      const { buttons } = row(goodsIcon(item), goodsLabel(item), count.toLocaleString() + '개');
      button(buttons, goldText(total), () => void submit(() => host.sell(item)));
    }
    const animals = view.animals ?? [];
    if (animals.length) element('yard-head', body).textContent = '내 동물';
    for (const a of animals) {
      const { buttons, title } = row(a.icon, a.name, a.line);
      if (asking !== a.id) {
        button(buttons, goldText(a.price), () => { asking = a.id; render(); });
        continue;
      }
      title.textContent = `${a.name}${josa(a.name, '를', '을')} ${goldText(a.price)}에 보낼까요?`;
      button(buttons, '보내기', () => void submit(() => host.part!(a.id)), false, 'primary');
      button(buttons, '취소', () => { asking = 0; render(); });
    }
    if (!goods.length && !animals.length) element('yard-empty', body).textContent = '팔 것이 없어요.';
  }

  function render() {
    const view = host.view();
    const scroll = body.scrollTop;
    top.replaceChildren();
    for (const [id, label] of [['buy', '사기'], ['sell', '팔기']] as const) {
      const b = button(top, label, () => { tab = id; page = undefined; asking = 0; note.textContent = ''; render(); body.scrollTop = 0; });
      b.classList.toggle('primary', id === tab);
      b.setAttribute('aria-pressed', String(id === tab));
    }
    element('yard-gold', top).textContent = goldText(view.gold);
    body.replaceChildren();
    if (page) page(body, () => { page = undefined; if (modal.isOpen) render(); });
    else if (tab === 'buy') buying(view);
    else selling(view);
    body.scrollTop = scroll;
  }

  render();
  return {
    get isOpen() { return modal.isOpen; },
    // 이름을 적는 중이거나 보내는 중에는 다시 그리지 않는다.
    refresh() { if (modal.isOpen && !page && !busy) render(); },
    close() { modal.close(); },
  };
}
