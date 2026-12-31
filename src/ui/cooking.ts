import './cooking.css';
import { moments } from '../game/moments';
import { lockUrl } from '../art/kitchenGearArt';
import { buffText, foodIcon } from '../game/cooking';
import { cookBook, type CookError, type CookPlace, type CookStation, type Food } from '../net/cooking';
import { element } from './dom';
import { anyModalOpen, Modal } from './modal';

/**
 * 요리 창(2026-12-27). 주방 설비나 캠프파이어 석쇠 옆에서 F(휴대폰은 설비를 누름)로 연다.
 * 음식마다 이름, 버프(이름과 +%), 걸리는 시간, 재료의 가진 수/드는 수만 보인다. 만들 수 없는 음식도 그대로 보이고 [걸기]만 눌리지 않는다. 설비가 없는 음식은 흐린 그림에 자물쇠가 붙는다.
 * 걸어 둔 요리의 남은 시간은 이 창이 열려 있을 때만 1초에 한 번 글자만 바꾼다(게임 화면은 세지 않는다).
 */
const MAX = 20;
const STATION_NAMES: Record<CookStation, string> = { campfire: '석쇠', counter: '조리대', stove: '화구', oven: '오븐' };
const ERRORS: Record<CookError, string> = {
  'not here': '여기서는 할 수 없습니다.',
  busy: '이미 걸어 둔 요리가 있습니다.',
  'not ready': '아직 다 되지 않았습니다.',
  'not enough': '재료가 모자랍니다.',
  'no gear': '설비가 없습니다.',
  'in run': '모험 중에는 먹을 수 없습니다.',
  failed: '하지 못했습니다. 잠시 후 다시 해 주세요.',
};

export const cookError = (error: CookError) => ERRORS[error];

/** 걸리는 시간 글 */
function timeText(seconds: number) {
  if (seconds < 60) return `${seconds}초`;
  return seconds % 60 ? `${Math.floor(seconds / 60)}분 ${seconds % 60}초` : `${seconds / 60}분`;
}

/** 남은 시간 글(분:초) */
function leftText(ms: number) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export class CookWindow {
  private modal: Modal | null = null;
  private body: HTMLElement | null = null;
  private place: CookPlace = 'kitchen';
  private picked: string | null = null;
  private amount = 1;
  private busy = false;
  private message = '';
  private timer = 0;
  /** 남은 시간 글자 칸(1초마다 이것만 바꾼다) */
  private leftEl: HTMLElement | null = null;

  constructor(private readonly root: HTMLElement) {
    cookBook.onChange(() => this.paint());
  }

  open(place: CookPlace, food?: string, amount = 1) {
    if (this.modal || anyModalOpen()) return;
    this.place = place;
    this.picked = food ?? null;
    this.amount = amount;
    this.message = '';
    const modal = new Modal(this.root, 'cook-window', place === 'campfire' ? '굽기' : '요리').help('cooking');
    this.modal = modal;
    this.body = element('cook-body', modal.box);
    modal.whenClosed(() => {
      this.modal = null;
      this.body = null;
      this.leftEl = null;
      window.clearInterval(this.timer);
      this.timer = 0;
    });
    this.paint();
    if (food) this.body.querySelector('.chosen')?.scrollIntoView({ block: 'center' });
    // 열 때마다 서버의 지금 재료 수로 맞춘다.
    void cookBook.refresh();
  }

  private foods() {
    // 설비끼리 모으고 그 안에서는 서버 차례
    const order = Object.keys(STATION_NAMES);
    return cookBook.foods.filter((food) => (food.station === 'campfire') === (this.place === 'campfire')).sort((p, q) => order.indexOf(p.station) - order.indexOf(q.station));
  }

  private paint() {
    const { body } = this;
    if (!body) return;
    const kept = body.querySelector('.cook-list')?.scrollTop ?? 0;
    body.replaceChildren();
    this.leftEl = null;
    window.clearInterval(this.timer);
    this.timer = 0;
    if (!cookBook.loaded) return;
    this.paintPot(body);
    const foods = this.foods();
    const list = element('cook-list', body);
    let station: CookStation | null = null;
    for (const food of foods) {
      if (this.place === 'kitchen' && food.station !== station) {
        station = food.station;
        element('cook-station', list).textContent = STATION_NAMES[station];
      }
      this.paintFood(list, food);
    }
    list.scrollTop = kept;
    this.paintOrder(body, foods.find((food) => food.id === this.picked) ?? null);
  }

  /** 걸어 둔 요리 한 줄: 이름과 개수, 남은 시간 또는 [꺼내기] */
  private paintPot(body: HTMLElement) {
    const pot = cookBook.at(this.place);
    const row = element('cook-pot', body);
    if (!pot) {
      element('cook-pot-empty', row).textContent = '-';
      return;
    }
    foodIcon(row, pot.food);
    element('cook-pot-name', row).textContent = `${cookBook.name(pot.food)} ${pot.count}개`;
    const left = pot.doneAt - cookBook.now();
    if (left > 0) {
      const el = element('cook-pot-left', row);
      el.textContent = leftText(left);
      this.leftEl = el;
      this.timer = window.setInterval(() => this.tick(pot.doneAt), 1000);
      return;
    }
    const take = element('modal-button primary', row, 'button') as HTMLButtonElement;
    take.type = 'button';
    take.textContent = '꺼내기';
    take.disabled = this.busy;
    take.addEventListener('click', () => void this.run(async () => {
      const error = await cookBook.take(this.place);
      if (!error) moments.after('cook', () => ({ item: pot.food }), () => !!this.modal);
      return error;
    }));
  }

  private tick(doneAt: number) {
    const left = doneAt - cookBook.now();
    if (left > 0 && this.leftEl) this.leftEl.textContent = leftText(left);
    else this.paint();
  }

  private paintFood(list: HTMLElement, food: Food) {
    const row = element('cook-food', list, 'button') as HTMLButtonElement;
    row.type = 'button';
    row.classList.toggle('chosen', food.id === this.picked);
    row.classList.toggle('short', food.tool?.have === false || food.needs.some((need) => need.have < need.n));
    const locked = food.tool?.have === false;
    row.classList.toggle('locked', locked);
    const icon = foodIcon(row, food.id);
    if (locked) {
      const lock = document.createElement('img');
      lock.className = 'cook-lock';
      lock.alt = '';
      lock.src = lockUrl();
      icon.after(lock);
    }
    const text = element('cook-food-text', row);
    const head = element('cook-food-head', text);
    element('cook-food-name', head, 'span').textContent = food.name;
    element('cook-food-buff', head, 'span').textContent = buffText(food.stat, food.pct);
    element('cook-food-time', head, 'span').textContent = timeText(food.seconds);
    const needs = element('cook-needs', text);
    for (const need of food.needs) {
      const el = element('cook-need', needs, 'span');
      el.classList.toggle('short', need.have < need.n);
      el.textContent = `${need.name} ${need.have}/${need.n}`;
    }
    if (food.tool) {
      const el = element('cook-need', needs, 'span');
      el.classList.toggle('short', !food.tool.have);
      el.textContent = `${food.tool.name} ${food.tool.have ? 1 : 0}/1`;
    }
    row.addEventListener('click', () => {
      if (this.picked !== food.id) this.amount = 1;
      this.picked = food.id;
      this.message = '';
      this.paint();
    });
  }

  /** 고른 음식의 개수와 [걸기] */
  private paintOrder(body: HTMLElement, food: Food | null) {
    const order = element('cook-order', body);
    const most = food ? Math.min(MAX, ...food.needs.map((need) => Math.floor(need.have / need.n))) : 0;
    const count = element('cook-count', order);
    const step = (label: string, to: number) => {
      const button = element('modal-button', count, 'button') as HTMLButtonElement;
      button.type = 'button';
      button.textContent = label;
      button.disabled = !food || to < 1 || to > MAX || to === this.amount;
      button.addEventListener('click', () => {
        this.amount = to;
        this.paint();
      });
    };
    step('-', this.amount - 1);
    element('cook-amount', count, 'span').textContent = food ? `${this.amount}개` : '-';
    step('+', this.amount + 1);
    step('최대', Math.max(1, most));
    const start = element('modal-button primary', order, 'button') as HTMLButtonElement;
    start.type = 'button';
    start.textContent = '걸기';
    start.disabled = !food || this.busy || food.tool?.have === false || most < this.amount || !!cookBook.at(this.place);
    start.addEventListener('click', () => {
      if (food) void this.run(() => cookBook.start(food.id, this.amount));
    });
    if (food && this.amount > 1) {
      const total = element('cook-needs cook-total', body);
      for (const need of food.needs) {
        const el = element('cook-need', total, 'span');
        el.classList.toggle('short', need.have < need.n * this.amount);
        el.textContent = `${need.name} ${need.have}/${need.n * this.amount}`;
      }
    }
    if (this.message) element('cook-message', body).textContent = this.message;
  }

  private async run(act: () => Promise<CookError | null>) {
    if (this.busy) return;
    this.busy = true;
    this.message = '';
    this.paint();
    const error = await act();
    this.busy = false;
    this.message = error ? ERRORS[error] : '';
    if (!error) this.amount = 1;
    // 거절됐으면 서버의 지금 상태로 맞춘다(다른 기기에서 걸었거나 재료가 바뀜).
    if (error && error !== 'failed') void cookBook.refresh();
    this.paint();
  }
}
