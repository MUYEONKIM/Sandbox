import { assetUrl } from '../assetUrl';
import type { TripRules } from '../game/tripRules';
import type { PlainMe } from '../net/plains';
import { TRIP_ART as Art } from '../play/trip/art';
import { inkVars } from '../play/trip/ink';
import { inkFont } from '../play/trip/inkFont';
import { myFace } from '../play/trip/shell';
import { element } from './dom';
import './plainHud.css';

const url = (n: string) => `url(${new URL(assetUrl(`${import.meta.env.BASE_URL}sprites/trip/${n}.webp`), location.href).href})`;
/** 얼굴 그림과 그 세로줄의 차례. 줄은 셋(보통, 웃음, 힘듦)이고 여기서는 첫 줄만 쓴다 */
const FACES: readonly (readonly [sheet: string, order: readonly string[]])[] = [
  ['faces', Art.crew],
  ['faces-folk', Art.folk],
  ['faces-guests', Art.guests.slice(0, 6)],
  ['faces-next7', Art.guests.slice(6)],
];

/**
 * 평원을 걷는 동안의 체력과 챙긴 물건(2026-12-27): 얼굴 셋과 붓으로 그은 체력 줄, 물건 그림. PC는 아래 막대 위 한 줄, 휴대폰은 왼쪽 위에 세로로 선다. 누르는 것은 갈림길의 [내 성장]뿐이고 바뀔 때만 고친다.
 * #hud의 바로 아래라 화면 표시 끄기(.ui-hidden)로 같이 숨는다.
 */
export class PlainHud {
  private readonly box: HTMLElement;
  private readonly bag: HTMLElement;
  private readonly rows = new Map<string, { bar: HTMLElement; text: HTMLElement; venom: HTMLElement }>();
  private party = '';
  private bagged = '';

  constructor(
    private readonly root: HTMLElement,
    private readonly rules: TripRules,
    /** 있으면 챙긴 것 곁에 [내 성장]이 선다 */
    private readonly onGrow?: () => void,
  ) {
    this.box = element('plain-hud', root);
    root.classList.add('in-plain');
    // [귀환하기]와 알림도 이 붓 자국을 쓴다(plainHud.css).
    inkVars(root);
    void inkFont();
    this.box.style.setProperty('--plain-marks', url('marks'));
    this.box.style.setProperty('--plain-states', url('states'));
    this.box.style.setProperty('--plain-me', myFace());
    this.bag = element('plain-bag', this.box);
  }

  private draw(ids: readonly string[]) {
    this.rows.clear();
    this.box.replaceChildren();
    for (const id of ids) {
      const row = element('plain-row', this.box);
      const face = element(id === 'me' ? 'plain-face me' : 'plain-face', row);
      const drawn = FACES.find(([, order]) => order.includes(id));
      if (drawn) {
        const [sheet, order] = drawn;
        face.style.background = `${url(sheet)} ${(order.indexOf(id) / (order.length - 1)) * 100}% 0 / ${order.length * 100}% 300% no-repeat`;
      }
      const line = element('plain-line', row);
      const hp = element('plain-hp', line);
      const text = element('', hp, 'span');
      const venom = element('plain-venom', hp, 'span');
      venom.hidden = true;
      this.rows.set(id, { text, venom, bar: element('', element('plain-bar', line), 'i') });
      row.setAttribute('aria-label', this.rules.heroes[id]?.name ?? '');
    }
    this.box.append(this.bag);
    if (!this.onGrow) return;
    const grow = element('plain-grow', this.box, 'button') as HTMLButtonElement;
    grow.type = 'button';
    grow.textContent = '내 성장';
    grow.addEventListener('click', () => {
      grow.blur(); // 닫은 뒤의 스페이스가 다시 열지 않게
      this.onGrow?.();
    });
  }

  show(me: Pick<PlainMe, 'party' | 'hp' | 'bag'>) {
    const ids = ['me', ...me.party];
    if (this.party !== ids.join()) {
      this.party = ids.join();
      this.draw(ids);
    }
    for (const [id, { bar, text, venom }] of this.rows) {
      const { hp, max, poison = 0 } = me.hp[id] ?? { hp: 0, max: 1 };
      if (venom.hidden !== !poison) venom.hidden = !poison;
      if (poison && venom.textContent !== `${poison}`) venom.textContent = `${poison}`;
      const next = `${hp}/${max}`;
      if (text.textContent === next) continue;
      text.textContent = next;
      bar.style.transform = `scaleX(${Math.max(0, Math.min(1, hp / max))})`;
      bar.classList.toggle('low', hp / max < 0.35);
    }
    if (this.bagged === me.bag.join()) return;
    this.bagged = me.bag.join();
    this.bag.replaceChildren(
      ...me.bag.map((id) => {
        const gift = this.rules.gifts.find((g) => g.id === id);
        const n = Art.icons[gift?.skill ?? id] ?? 0;
        const icon = element('plain-gift', this.bag, 'i');
        icon.title = gift?.name ?? '';
        const at = `${((n % Art.iconCols) / (Art.iconCols - 1)) * 100}% ${(Math.floor(n / Art.iconCols) / (Art.iconRows - 1)) * 100}%`;
        icon.style.setProperty('--at', at);
        return icon;
      }),
    );
  }

  destroy() {
    this.box.remove();
    this.root.classList.remove('in-plain');
  }
}
