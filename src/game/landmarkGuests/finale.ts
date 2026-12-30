import { assetUrl } from '../../assetUrl';
import type { Act } from '../../net/landmarkEvents';
import { element } from '../../ui/dom';
import { Modal } from '../../ui/modal';
import { closeOnBack, lookAround } from '../../view3d/look';
import { VIEW3D_ON } from '../../view3d/on';

export function finale(act: Act, site: string, cover: (on: boolean) => void, done: () => void) {
  const { scene, lines } = act.view!;
  const pic = (pose: string) => assetUrl('view3d/trip/' + pose + '-' + act.id + '.webp');
  const back = new Image(), smile = new Image();
  back.src = pic('back');
  smile.src = pic('smile');
  let modal: Modal, line: HTMLElement, step = 0, turned = false, timer = 0;
  const closed = () => { clearTimeout(timer); back.remove(); line?.remove(); };
  const advance = () => {
    if (!modal.isOpen || (!turned && step === lines.length - 1)) return;
    if (step >= lines.length) {
      modal.close();
      done();
      return;
    }
    line.textContent = lines[step++];
    line.style.fontSize = Math.min(18, (innerWidth - 24) / Math.max(1, line.textContent.length)) + 'px';
    timer = window.setTimeout(advance, Math.max(2050, line.textContent.length * 105));
  };
  const show = (host: HTMLElement) => {
    back.style.cssText = 'position:absolute;bottom:6%;left:6%;height:min(46vh,52vw);max-width:40%;object-fit:contain;object-position:bottom;pointer-events:none';
    host.append(back);
    line = element('guest-line', host);
    line.style.cssText = 'position:absolute;bottom:6%;left:0;right:0;text-align:center;padding:10px 6px;background:#101926d9;color:#fff6db;font:var(--t-body);pointer-events:none';
    advance();
  };
  const acted = () => {
    if (turned || !line) return;
    turned = true;
    back.src = smile.src;
    if (step === lines.length - 1) {
      clearTimeout(timer);
      timer = window.setTimeout(advance, 460);
    }
  };
  const flat = () => {
    modal = new Modal(document.getElementById('hud')!, 'lm-stage', '', 'paper');
    const view = element('lm-view', modal.box);
    view.style.backgroundImage = 'url(' + import.meta.env.BASE_URL + 'landmark-events/' + site + '.webp)';
    const x = element('lm-close', modal.box, 'button');
    x.textContent = '×';
    x.setAttribute('aria-label', '닫기');
    x.onclick = () => modal.close();
    const unhook = closeOnBack(() => modal.close());
    modal.whenClosed(() => { unhook(); closed(); });
    turned = true;
    show(modal.box);
  };
  if (VIEW3D_ON) modal = lookAround(scene, { cover, closed, flat, acted, seen: () => show(document.querySelector('.view3d')!) });
  else flat();
  return { close: () => modal.close() };
}
