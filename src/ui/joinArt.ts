import skin from '../play/trip/ink.css?inline';
import css from './joinArt.css?inline';
import { assetUrl } from '../assetUrl';
import type { HeartScene } from '../net/heartScene';
import { TRIP_ART } from '../play/trip/art';
import { ink, inkVars } from '../play/trip/ink';
import { inkFont } from '../play/trip/inkFont';
import { BURST } from '../play/trip/letters';
import { sound } from '../sound/engine';
import { element } from './dom';

/** 이만큼 지나야 눌러서 닫힌다(ms). 이름이 다 써진 뒤다 */
const OPEN_MS = 2400;
const url = (name: string) => new URL(assetUrl(`${import.meta.env.BASE_URL}sprites/trip/${name}.webp`), location.href).href;

/**
 * 새로 함께하게 된 사람의 그림 한 장(2026-12-29). 만남의 대본이 {"합류그림": "<id>"}로 끝날 때와 그 장면을 다시 볼 때 뜬다.
 * 뒤가 어두워지고, 등급의 붓 자국이 펼쳐지며 그 사람이 앞으로 다가오고, 이름이 써진다. 모양과 때는 joinArt.css
 */
export async function showJoin(box: HTMLElement, who: NonNullable<HeartScene['join']>) {
  const { light, marks, sfx } = BURST[who.grade];
  const art = new Image();
  art.alt = '';
  art.draggable = false;
  art.src = url(`${who.id}-great`);
  await Promise.all([inkFont(), art.decode().catch(() => ((art.src = url(who.id)), art.decode())).catch(() => undefined)]);
  if (!box.isConnected) return;
  const button = element('join-art', box, 'button') as HTMLButtonElement;
  button.type = 'button';
  const joined = '동료가 되었습니다';
  const invite = '동료 원정에 함께 갈 수 있습니다';
  button.setAttribute('aria-label', [who.name, joined, invite].join('. '));
  const host = element('join-art-stage', button);
  const root = host.attachShadow({ mode: 'open' });
  inkVars(host);
  host.style.setProperty('--img-seals-big', `url(${url('seals-big')})`);
  host.style.setProperty('--light', light);
  const grade = TRIP_ART.grades.indexOf(who.grade);
  root.innerHTML = `<style>${skin}\n${css}</style><div class="burst">${marks}</div><div class="rays">${[0, 1, 2, 3].map((n) => ink('slash', n, `--i:${n}`)).join('')}</div><div class="who"></div>${ink('wide', 0, '', 'under')}<div class="plate"><b>${ink('stroke', 2, '--c:var(--clot)')}<span></span></b><i class="seal" style="background-position:${(grade % 3) * 50}% ${Math.floor(grade / 3) * 100}%"></i></div>`;
  root.querySelector('.who')!.append(art);
  const notice = document.createElement('div');
  notice.className = 'joined';
  notice.textContent = joined;
  element('', notice, 'span').textContent = invite;
  root.append(notice);
  const plate = root.querySelector<HTMLElement>('.plate')!;
  const label = plate.querySelector('span')!;
  label.textContent = who.name;
  // 글꼴을 받은 뒤 이름의 실제 폭을 em으로 잰다. 좌우 여백과 도장까지 한 줄에 넣는다.
  const em = label.offsetWidth / parseFloat(getComputedStyle(label).fontSize);
  plate.style.setProperty('--fit', `${90 / (em + 1 + .3 + 1.35)}vw`);
  button.focus({ preventScroll: true });
  sound.play(sfx);
  const from = performance.now();
  await new Promise<void>((done) => button.addEventListener('click', () => performance.now() - from >= OPEN_MS && done()));
  button.remove();
}
