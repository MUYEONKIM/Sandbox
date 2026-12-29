import { artName, barnArt, barnPic, figureOf } from '../art/barnCast';
import { kstHour, phaseOf } from '../game/daylight';
import { gape, gapOf, PARTS, skyOf, type BarnStage } from './barnStage';
import { element } from './dom';

/** 앉는 자리(m): 가운데에서 옆으로, 바닥 선에서 위로, 멀수록 작게 */
const SEATS = [{ x: -0.9, y: 0, k: 1 }, { x: 0.9, y: 0, k: 1 }, { x: 0, y: 0.3, k: 0.82 }] as const;
/** 세로로 긴 화면에서는 모여 앉는다 */
const NARROW = 0.6;
const BALE = 0.5;

/** 3D를 열 수 없는 기기의 축사: 빈 축사, 동물, 등불, 널문 두 짝을 쌓는다. 그림을 못 받은 것은 비워 두고 글은 그대로 나온다. */
export function flatBarn(root: HTMLElement, stage: BarnStage, tap: () => void) {
  const box = element('barn-flat', root);
  root.prepend(box);
  const room = element('barn-flat-room', box);
  element('barn-flat-back', room).style.backgroundImage = `url("${barnArt('back')}"), linear-gradient(${skyOf(phaseOf(kstHour())).join()} 20%)`;
  const crowd = element('barn-flat-crowd', room);
  const doors = [0, 1].map((side) => {
    const door = element('barn-flat-door', box);
    Object.assign(door.style, { backgroundImage: `url("${barnArt('door')}")`, backgroundPosition: `${side * 100}% 0`, [side ? 'right' : 'left']: '0' });
    return door;
  });
  box.addEventListener('pointerup', tap);
  let ones: { el: HTMLElement; left: boolean; side: number }[] = [];
  let timer = 0;

  /** m는 1m의 화면 px. 동물과 놓인 것을 다시 놓는다 */
  function seat() {
    crowd.replaceChildren();
    const portrait = innerWidth / innerHeight < 0.9;
    const near = portrait ? NARROW : 1;
    const sizes = stage.cast.map((actor) => {
      const picture = barnPic(artName(actor));
      const { high } = figureOf(actor);
      return { picture, high, wide: picture ? (high * picture.naturalWidth) / 2 / picture.naturalHeight : 1 };
    });
    const reach = Math.max(0.8, ...sizes.map(({ wide }, i) => Math.abs((SEATS[i] ?? SEATS[2]).x) * near + wide * 0.48));
    const m = Math.min(innerHeight * 0.32, (gapOf(innerWidth / innerHeight) * innerWidth) / 2 / reach);
    const floor = innerHeight * 0.3;
    const put = (el: HTMLElement, x: number, y: number, w: number, h: number) =>
      Object.assign(el.style, { left: `${innerWidth / 2 + (x - w / 2) * m}px`, bottom: `${floor + y * m}px`, width: `${w * m}px`, height: `${h * m}px` });
    const part = (name: keyof typeof PARTS, x: number, y: number, h: number) => {
      const [px, py, pw, ph] = PARTS[name];
      const k = (h * m) / ph;
      const el = element('barn-flat-part', crowd);
      put(el, x, y, (h * pw) / ph, h);
      Object.assign(el.style, { backgroundImage: `url("${barnArt('parts')}")`, backgroundSize: `${768 * k}px ${512 * k}px`, backgroundPosition: `${-px * k}px ${-py * k}px` });
      return el;
    };
    const order = [2, 0, 1].filter((i) => i < sizes.length);
    const made: typeof ones = [];
    for (const i of order) {
      const { picture, high, wide } = sizes[i];
      const { x, y, k } = SEATS[i];
      const { left, perch } = figureOf(stage.cast[i]);
      const up = perch === 'floor' && i < 2 ? 0 : BALE * k * (portrait && i === 2 ? 1.5 : 1);
      if (up) part('hay', x * near, y, up);
      const el = element('barn-flat-one', crowd);
      put(el, x * near, y + up * 0.88, wide * k, high * k);
      if (picture) el.style.backgroundImage = `url("${picture.src}")`;
      made[i] = { el, left, side: i };
    }
    ones = made;
    const glow = element('barn-flat-glow', crowd);
    put(glow, 0, -0.95, 2.4, 2.2);
    part('lamp', 0, -0.36, 0.56);
  }

  function pose() {
    const { phase, who, typing } = stage;
    const hidden = phase === 'dark' || phase === 'close';
    ones.forEach(({ el, left, side }, i) => {
      const mine = i === who && phase === 'talk';
      const open = mine && typing && gape(stage);
      const right = hidden ? side === 1 : side === 0 || (side === 2 && who === 1);
      // 듣는 쪽은 말하는 쪽으로 살짝 기울고, 꺼진 뒤에는 바깥으로 돌아앉는다
      const lean = hidden ? (side === 1 ? 7 : -7) : phase !== 'talk' || mine ? 0 : side === 1 || (side === 2 && who === 0) ? -3 : 3;
      const tall = hidden ? 0.86 : mine ? 1.04 : 1;
      el.style.backgroundPosition = `${open ? 100 : 0}% 0`;
      el.style.transform = `rotate(${lean}deg) scale(${(left === right ? -1 : 1) * (2 - tall)}, ${tall})`;
      el.style.filter = phase === 'talk' && !mine ? 'brightness(0.72)' : 'none';
    });
  }

  const paint = () => {
    const { phase } = stage;
    if (stage.talk && !ones.length) seat();
    box.classList.toggle('dark', phase === 'dark' || phase === 'close' || phase === 'gone');
    box.classList.toggle('shut', phase === 'shut');
    const shift = phase === 'shut' || phase === 'close' || phase === 'gone' ? 0 : (gapOf(innerWidth / innerHeight) / 2) * innerWidth;
    doors.forEach((door, side) => { door.style.transform = `translateX(${side ? shift : -shift}px)`; });
    window.clearInterval(timer);
    pose();
    if (stage.typing) timer = window.setInterval(pose, 80);
  };
  const resized = () => {
    ones = [];
    paint();
  };
  window.addEventListener('resize', resized);
  paint();
  return {
    paint,
    close() {
      window.clearInterval(timer);
      window.removeEventListener('resize', resized);
      box.remove();
    },
  };
}
