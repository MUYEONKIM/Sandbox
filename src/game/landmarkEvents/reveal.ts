import { element } from '../../ui/dom';
import type { Point } from '../../net/landmarkEvents';

export type Reveal = 'up' | 'down' | 'left' | 'right' | 'out' | 'fade';

/** 마스크만 옮기고, 안쪽 그림에는 역변환을 걸어 앞 그림과 맞춘다. */
export function reveal(parent: HTMLElement, url: string, direction?: Reveal) {
  const mask = element('lm-reveal', parent);
  const image = element('lm-reveal', mask);
  image.style.backgroundImage = 'url(' + url + ')';
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let frames: (t: number) => [string,string];
  /** changed는 두 그림이 크게 다른 자리들(화면 px). 그 자리가 다 바뀌는 때(1)에 막대도 다 찬다. 나머지는 finish가 걷는다(1~2). 모르면 화면 끝까지다 */
  const layout = (w: number, h: number, start: Point, end: Point, changed: readonly Point[] = []) => {
    if (!direction || still || direction === 'fade') return;
    if (direction === 'out') {
      // 원의 중심을 물건에 맞춘 뒤 가장 먼 귀퉁이까지 넓힌다.
      const [x,y] = start;
      const dx = x/w*100-50, dy = y/h*100-50;
      const edge = Math.hypot(Math.max(x,w-x), Math.max(y,h-y));
      // 멀리 떨어진 불빛 몇 점은 빼고 바뀐 자리의 대부분을 덮는 만큼
      const reach = changed.map(([a,b]) => Math.hypot(a-x,b-y)).sort((a,b) => a-b);
      const far = Math.min(edge, reach[Math.floor(reach.length*.8)] ?? edge);
      const span = (r: number) => r * 2.14 / Math.min(w,h);
      mask.style.maskImage = 'radial-gradient(circle closest-side, black 94%, transparent)';
      frames = t => {
        const scale = Math.max(.06, span(t > 1 ? far+(edge-far)*(t-1) : far*t));
        return [
          'translate(' + dx + '%,' + dy + '%) scale(' + scale + ')',
          'scale(' + 1/scale + ') translate(' + -dx + '%,' + -dy + '%)',
        ];
      };
      return;
    }
    const horizontal = direction === 'left' || direction === 'right';
    const axis = horizontal ? 0 : 1, size = horizontal ? w : h;
    const sign = direction === 'up' || direction === 'left' ? -1 : 1;
    const edge = (p: Point) => sign > 0 ? p[axis] : size-p[axis];
    const from = edge(start), to = edge(end);
    const spots = changed.map(edge);
    const first = spots.length ? Math.max(0, Math.min(from, ...spots)) : 0;
    const last = spots.length ? Math.min(size, Math.max(to, ...spots) / .96) : size;
    const shift = horizontal ? 'translateX(' : 'translateY(';
    mask.style.maskImage = 'linear-gradient(to ' + (direction === 'up' ? 'top' : direction === 'down' ? 'bottom' : direction) + ',black 96%,transparent)';
    // 처음과 마지막에 바깥 여백을 걷어 내고, 그 사이에는 손짓을 따라간다.
    frames = t => {
      const at = t > 1 ? last+(size-last)*(t-1) : to <= from ? first+(last-first)*t :
        t < .16 ? first+(from-first)*t/.16 : t > .84 ? to+(last-to)*(t-.84)/.16 : from+(to-from)*(t-.16)/.68;
      const offset = sign*(at-size);
      return [shift + offset + 'px)', shift + -offset + 'px)'];
    };
  };
  const draw = (t: number) => {
    if (!direction || still) {
      mask.style.opacity = String(still ? Number(t >= 1) : t);
      return;
    }
    // 손잡이나 문처럼 통째로 움직이는 물건은 두 모습이 잘려 붙지 않게 한다.
    if (direction === 'fade') {
      mask.style.opacity = '0';
      return;
    }
    mask.style.opacity = t ? '1' : '0';
    [mask.style.transform, image.style.transform] = frames(t);
  };
  /** 다 찬 뒤 남은 가장자리를 짧게 걷어 내고 끝난 때를 알린다 */
  const finish = async (duration: number) => {
    if (!direction || still) return;
    if (direction === 'fade') {
      await mask.animate([{opacity:0},{opacity:1}], {duration:360, fill:'both', easing:'ease-in-out'}).finished.catch(() => {});
      return;
    }
    const steps = Array.from({length:25}, (_,i) => frames(1+i/24));
    await Promise.all([mask,image].map((layer,index) => layer.animate(steps.map(step => ({transform:step[index]})), { duration, fill:'both', easing:'ease-out' }).finished)).catch(() => {});
  };
  /** 스스로 자라는 그림은 열릴 때 한 번만 경로를 만들어 브라우저에 맡긴다. */
  const grow = (origin: Point, delay: number, duration: number) => {
    const w = parent.clientWidth, h = parent.clientHeight;
    layout(w,h,[origin[0]*w,origin[1]*h],origin);
    image.style.backgroundSize = '100% 100%';
    const steps = Array.from({length:121}, (_,i) => frames(i/120));
    [mask,image].forEach((layer,index) => layer.animate(
      steps.map((step,i) => ({transform:step[index],opacity:i ? 1 : 0})),
      { delay, duration, fill:'both', easing:'ease-in-out' },
    ));
  };
  return { mask, image, draw, layout, finish, grow };
}
