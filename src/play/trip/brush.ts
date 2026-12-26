import { paint, press } from './motion';

/** 붓 단추(.br): 가리키면 획이 핏빛으로 다시 그어지고, 누르면 먹이 눌렸다 돌아온다. root에 한 번만 붙인다 */
export function brushy(root: ShadowRoot | HTMLElement) {
  const of = (e: Event) => {
    const b = (e.target as Element | null)?.closest?.<HTMLElement>('.br') ?? null;
    return b && !(b as HTMLButtonElement).disabled ? b : null;
  };
  const heat = (b: HTMLElement) => {
    if (b.classList.contains('hot')) return;
    b.classList.add('hot');
    const k = b.querySelector(':scope > .k');
    if (k) paint(k, 200);
  };
  const cool = (b: HTMLElement | null) => b?.classList.remove('hot');
  root.addEventListener('pointerover', (e) => {
    const b = of(e);
    if (b && (e as PointerEvent).pointerType === 'mouse') heat(b);
  });
  root.addEventListener('pointerout', (e) => {
    const b = (e.target as Element).closest?.<HTMLElement>('.br') ?? null;
    if (b && !b.contains((e as PointerEvent).relatedTarget as Node | null)) cool(b);
  });
  root.addEventListener('pointerdown', (e) => {
    const b = of(e);
    if (!b) return;
    heat(b);
    press(b);
  });
  root.addEventListener('pointercancel', (e) => cool((e.target as Element).closest?.<HTMLElement>('.br') ?? null));
  root.addEventListener('focusin', (e) => {
    const b = of(e);
    if (b?.matches(':focus-visible')) heat(b);
  });
  root.addEventListener('focusout', (e) => cool((e.target as Element).closest?.<HTMLElement>('.br') ?? null));
}
