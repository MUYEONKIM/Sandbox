import { element } from '../../ui/dom';
import type { Point } from '../../net/landmarkEvents';

export type Reveal = 'up' | 'down' | 'left' | 'right' | 'out';

/** 마스크만 옮기고, 안쪽 그림에는 역변환을 걸어 앞 그림과 맞춘다. */
export function reveal(parent: HTMLElement, url: string, direction?: Reveal) {
  const mask = element('lm-reveal', parent);
  const image = element('lm-reveal', mask);
  image.style.backgroundImage = 'url(' + url + ')';
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let frames: (t: number) => [string,string];
  const layout = (w: number, h: number, start: Point, end: Point) => {
    if (!direction || still) return;
    if (direction === 'out') {
      // 원의 중심을 물건에 맞춘 뒤 가장 먼 귀퉁이까지 넓힌다.
      const [x,y] = start;
      const dx = x/w*100-50, dy = y/h*100-50;
      const far = Math.hypot(Math.max(x,w-x), Math.max(y,h-y));
      const span = far * 2.14 / Math.min(w,h);
      mask.style.maskImage = 'radial-gradient(circle closest-side, black 94%, transparent)';
      frames = t => {
        const scale = Math.max(.06, span*t);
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
    const shift = horizontal ? 'translateX(' : 'translateY(';
    mask.style.maskImage = 'linear-gradient(to ' + (direction === 'up' ? 'top' : direction === 'down' ? 'bottom' : direction) + ',black 96%,transparent)';
    // 처음과 마지막에 바깥 여백을 걷어 내고, 그 사이에는 손짓을 따라간다.
    frames = t => {
      const at = to <= from ? size*t : t < .16 ? from*t/.16 :
        t > .84 ? to+(size-to)*(t-.84)/.16 : from+(to-from)*(t-.16)/.68;
      const offset = sign*(at-size);
      return [shift + offset + 'px)', shift + -offset + 'px)'];
    };
  };
  const draw = (t: number) => {
    if (!direction || still) {
      mask.style.opacity = String(still ? Number(t >= 1) : t);
      return;
    }
    mask.style.opacity = t ? '1' : '0';
    [mask.style.transform, image.style.transform] = frames(t);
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
  return { mask, image, draw, layout, grow };
}
