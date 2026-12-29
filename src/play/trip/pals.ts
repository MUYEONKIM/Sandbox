import { GUEST_FRAME, guestSheet, nightArt, type GuestId } from '../../art/nightGuests';
import { ORCHARD_FRUITS } from '../../art/orchardTrees';
import type { Pal, RunPal } from '../../net/run';
import type { SfxKey } from '../../sound/catalog';
import { sound } from '../../sound/engine';
import { ink } from './ink';

/**
 * 원정의 길동무(2026-12-30): 함께 사는 손님 하나를 데리고 떠나고, 한 판에 한 번 지도를 바꾼다. 싸우지 않는다. 할 일과 고를 수 있는 것은 서버(run_pal)가 정한다.
 * 여기에는 얼굴, 단추, 지나가는 띠, 지도를 걷는 도트가 있다. 모양은 pals.css, 지도에 놓는 것은 roadMap.ts, 쓰는 차례는 road.ts다.
 */
const DO: Record<GuestId, { word: string; sfx: SfxKey }> = {
  deer: { word: '길 내기', sfx: 'run_print' },
  fox: { word: '불 비추기', sfx: 'trip_torch' },
  bear: { word: '업기', sfx: 'trip_heal' },
  owl: { word: '내다보기', sfx: 'run_glint' },
  otter: { word: '건지기', sfx: 'run_squirt' },
  turtle: { word: '쉬기', sfx: 'camp_rest' },
  tapir: { word: '꿈으로', sfx: 'trip_rewind' },
  bird: { word: '날아 넘기', sfx: 'trip_soar' },
};
/** 누운 그림에서 얼굴의 자리(가로, 세로 %). 띠가 이 높이를 지난다 */
const EYES: Record<GuestId, readonly [number, number]> = { deer: [40, 62], fox: [42, 48], bear: [30, 56], owl: [30, 34], otter: [72, 26], turtle: [26, 64], tapir: [28, 60], bird: [36, 38] };
const BAND_MS = 940;
/** 띠가 화면을 덮은 뒤: 이때부터 뒤에서 지도가 바뀐다 */
const BEHIND_MS = 620;
const calm = matchMedia('(prefers-reduced-motion: reduce)');

/** 먹은 열매가 달린 얼굴 */
export function palFace({ id, fruit }: Pick<Pal, 'id' | 'fruit'>) {
  const n = ORCHARD_FRUITS.indexOf(fruit);
  return `<i class="pal-face" style="background-image:url(${nightArt('looks', id)});background-position:${(n % 3) * 50}% ${(Math.floor(n / 3) / 3) * 100}%" aria-hidden="true"></i>`;
}
/** 얼굴과 하는 일이 적힌 큰 단추 */
export const palButton = (pal: RunPal) => `<button type="button" class="pal-go" ${pal.can ? '' : 'disabled'}>${ink('stroke', 0)}${palFace(pal)}<span>${DO[pal.id]?.word ?? ''}</span></button>`;

/** 손님의 그림이 한 줄 띠로 지나간다. 지도를 바꿔도 될 때 끝나고, 띠는 스스로 사라진다 */
export async function palBand(app: HTMLElement, { id }: Pick<Pal, 'id'>): Promise<void> {
  const img = new Image();
  img.src = nightArt('near', id);
  await Promise.race([img.decode().catch(() => undefined), new Promise((r) => setTimeout(r, 400))]);
  if (!app.isConnected) return;
  sound.play(DO[id].sfx);
  const el = document.createElement('div');
  el.className = 'pal-band';
  el.setAttribute('aria-hidden', 'true');
  const [x, y] = EYES[id];
  el.style.cssText = `--x:${x}%;--y:${y}%`;
  el.append(img);
  app.append(el);
  // 움직임을 줄인 화면에서는 멈춘 그림이 잠깐 놓였다 사라진다
  if (calm.matches) return new Promise((r) => setTimeout(() => (el.remove(), r()), BEHIND_MS));
  const time = { duration: BAND_MS, easing: 'linear' };
  el.animate([{ transform: 'translateX(100%)', easing: 'cubic-bezier(.1,.8,.3,1)' }, { transform: 'translateX(3%)', offset: 0.24 }, { transform: 'translateX(-3%)', offset: 0.74, easing: 'cubic-bezier(.7,0,.9,.4)' }, { transform: 'translateX(-104%)' }], time).onfinish = () => el.remove();
  img.animate([{ transform: 'translateX(7%)' }, { transform: 'translateX(-7%)' }], time);
  await new Promise((r) => setTimeout(r, BEHIND_MS));
}

export type PalPose = 'idle' | 'walk' | 'lie';
/** 지도 위의 도트 한 마리. 시트를 한 번 칠하고 옮기는 것은 CSS의 transform이다 */
export function palDot(pal: Pick<Pal, 'id' | 'fruit'>, pose: PalPose) {
  const el = document.createElement('div');
  el.className = 'pal-dot';
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = '<span><i></i></span>';
  const strip = el.querySelector('i')!;
  el.style.cssText = `--w:${GUEST_FRAME.width}px;--h:${GUEST_FRAME.height}px;--foot:${GUEST_FRAME.footY}px`;
  void guestSheet(pal.id, pal.fruit).then((sheet) => strip.append(sheet), () => undefined);
  const set = (to: PalPose) => void (el.dataset.pose = to);
  set(pose);
  return {
    el,
    pose: set,
    /** 도트는 왼쪽을 본다 */
    turn: (right: boolean) => el.classList.toggle('right', right),
  };
}
