import './window.css';
import skin from './style.css?inline';
import extra from './inner.css?inline';
import fontKo from './font/hahmlet-korean-700-normal.woff2?url';
import fontLatin from './font/hahmlet-latin-700-normal.woff2?url';
import { assetUrl } from '../../assetUrl';
import { myBattleSheet } from '../../game/look';
import type { PlayContext, PlayWindow } from '../../game/plays';
import { element } from '../../ui/dom';
import { helpButton } from '../../ui/help';
import { Modal } from '../../ui/modal';
import { byInput } from '../../ui/touch';
import { TripRun } from './run';
import { tripScreen, type TripScreen } from './ui';

/**
 * 동료 원정의 창(2026-12-26): 화면을 가득 덮고, 열려 있는 동안 게임 그리기를 쉰다(host.cover). 자리와 접속은 그대로라 남에게는 서 있는 것으로 보인다.
 * 닫아도 판은 서버에 남아 다시 열면 그 자리부터다. 뒤로 가기, Esc, ×가 모두 창만 닫는다. 그만두기는 묻고 한다.
 */
let fonts: Promise<unknown> | null = null;
/** 글꼴은 Shadow DOM 안에서 선언할 수 없어 문서에 넣는다. 처음 열 때 한 번 */
function loadFonts() {
  const face = (url: string, unicodeRange?: string) => {
    const f = new FontFace('Hahmlet', `url(${url}) format('woff2')`, { weight: '700', display: 'swap', ...(unicodeRange && { unicodeRange }) });
    document.fonts.add(f);
    return f.load();
  };
  fonts ??= Promise.all([face(fontKo), face(fontLatin, 'U+20-7E, U+D7, U+2212')]).catch(() => undefined);
}

/** 내 얼굴 칸: 내 도트 모습의 위쪽 */
function myFace(): string {
  const sheet = myBattleSheet();
  if (!sheet) return 'none';
  const c = document.createElement('canvas');
  c.width = c.height = 33;
  c.getContext('2d')!.drawImage(sheet, 9, 8, 33, 33, 0, 0, 33, 33);
  return `url(${c.toDataURL()})`;
}

export function openTripWindow(ctx: PlayContext): PlayWindow {
  loadFonts();
  const modal = new Modal(ctx.root, 'trip', '동료 원정');
  const stage = element('trip-stage', modal.box);
  const root = stage.attachShadow({ mode: 'open' });
  const style = document.createElement('style');
  style.textContent = `${skin}\n${extra}`;
  root.append(style);
  for (const n of ['icons', 'faces', 'fx']) stage.style.setProperty(`--img-${n}`, `url(${new URL(assetUrl(`${import.meta.env.BASE_URL}sprites/trip/${n}.webp`), location.href).href})`);
  stage.style.setProperty('--me', myFace());

  const link = element('trip-link', modal.box);
  link.hidden = true;
  link.textContent = '다시 잇는 중';
  const corner = element('trip-corner', modal.box);
  const button = (text: string, label: string, onClick: () => void) => {
    const b = element('', corner, 'button') as HTMLButtonElement;
    b.type = 'button';
    b.textContent = text;
    b.setAttribute('aria-label', label);
    b.addEventListener('click', onClick);
    return b;
  };
  const leave = button('그만두기', '이번 원정 그만두기', () => askQuit());
  leave.hidden = true;
  helpButton(corner, 'trip', { place: 'inline', anchor: modal.box });
  button('×', byInput('닫기 (Esc)', '닫기'), () => modal.close());

  let run: TripRun | null = null;
  let screen: TripScreen | null = null;
  let quitAsk: Modal | null = null;
  const draw = () => {
    screen?.destroy();
    screen = tripScreen(root, run!, {
      onPlace: (at) => {
        leave.hidden = at === 'pick' || at === 'end';
        if (leave.hidden) quitAsk?.close();
      },
      onGains: () => ctx.host.affinityChanged(),
    });
    screen.open();
  };
  function askQuit() {
    if (quitAsk?.isOpen) return;
    const ask = (quitAsk = new Modal(ctx.root, 'trip-quit', '이번 원정을 그만둘까요?'));
    ask.button('계속하기', () => undefined, true);
    ask.button('그만두기', async () => {
      try {
        await run!.quit();
      } catch {
        // 닿지 않았거나 이미 끝난 판이다. 서버의 것으로 다시 연다
        await run!.reopen();
        return;
      }
      if (modal.isOpen) draw();
    });
  }
  const say = (text: string) => {
    const box = modal.box.querySelector<HTMLElement>('.trip-link')!;
    box.textContent = text;
    box.hidden = false;
  };

  // 창이 열려 있는 동안 자판은 이 창만 받는다(가방이나 지도가 뒤에서 열리지 않는다). Esc와 브라우저 단축키는 그대로 둔다.
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape' || e.ctrlKey || e.metaKey || e.altKey || /^F\d+$/.test(e.key)) return;
    if (!modal.box.parentElement!.contains(e.target as Node) && !quitAsk?.isOpen) e.stopImmediatePropagation();
  };
  const inside = (e: Event) => (e as KeyboardEvent).key !== 'Escape' && e.stopPropagation();
  window.addEventListener('keydown', onKey, true);
  modal.box.addEventListener('keydown', inside);

  // 뒤로 가기는 창만 닫는다: 열 때 기록 한 칸을 쌓고, 다른 길로 닫으면 그 칸을 되돌린다.
  let stacked = true;
  history.pushState({ trip: 1 }, '');
  const onBack = () => {
    stacked = false;
    modal.close();
  };
  window.addEventListener('popstate', onBack);
  // 휴대폰에서 다른 앱으로 넘어가거나 새로 고칠 때 모아 둔 것을 바로 보낸다.
  const onHide = () => void (document.hidden && run?.flush());
  document.addEventListener('visibilitychange', onHide);

  ctx.host.cover(true);
  modal.whenClosed(() => {
    quitAsk?.close();
    window.removeEventListener('keydown', onKey, true);
    window.removeEventListener('popstate', onBack);
    document.removeEventListener('visibilitychange', onHide);
    if (stacked) history.back();
    screen?.destroy();
    run?.close();
    ctx.host.cover(false);
  });

  const start = async () => {
    try {
      const opened = await TripRun.open();
      if (!modal.isOpen) return;
      if (!opened) return say('지금은 떠날 수 없습니다.');
      run = opened;
      run.onReset = draw;
      run.onLink = (down) => (link.hidden = !down);
      draw();
    } catch {
      if (modal.isOpen) say('서버에 닿지 못했습니다. 잠시 뒤 다시 열어 주세요.');
    }
  };
  void start();

  return {
    close: () => modal.close(),
    get isOpen() {
      return modal.isOpen;
    },
  };
}
