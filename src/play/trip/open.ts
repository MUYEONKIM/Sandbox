import { guestTasks, guestTodos } from '../../net/landmarkEvents';
import type { PlayContext, PlayWindow } from '../../game/plays';
import { sound } from '../../sound/engine';
import { Modal } from '../../ui/modal';
import { TripRun } from './run';
import { tripShell } from './shell';
import { tripScreen, type TripScreen } from './ui';

/**
 * 동료 원정의 창(2026-12-26): 화면을 가득 덮고, 열려 있는 동안 게임 그리기를 쉰다(host.cover). 자리와 접속은 그대로라 남에게는 서 있는 것으로 보인다.
 * 닫아도 판은 서버에 남아 다시 열면 그 자리부터다. 뒤로 가기, Esc, ×가 모두 창만 닫는다. 그만두기는 묻고 한다.
 */
export function openTripWindow(ctx: PlayContext): PlayWindow {
  const shell = tripShell(ctx.root, '동료 원정', { help: 'trip', cover: (on) => ctx.host.cover(on) });
  const { modal, root, say } = shell;
  sound.needTrip();
  const leave = shell.button('그만두기', '이번 원정 그만두기', () => askQuit());
  leave.hidden = true;
  shell.above = () => quitAsk?.isOpen === true;

  let run: TripRun | null = null;
  let screen: TripScreen | null = null;
  let quitAsk: Modal | null = null;
  const draw = () => {
    screen?.destroy();
    screen = tripScreen(root, run!, {
      onPlace: (at) => {
        leave.hidden = at === 'pick' || at === 'end';
        if (leave.hidden) quitAsk?.close();
        const kind = at === 'fight' && run!.s.kinds[run!.s.step];
        sound.overlay(!kind ? null : kind === 'boss' ? 'trip_lord' : kind === 'elite' ? 'trip_elite' : 'trip_battle', kind ? 0.33 : undefined);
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
  // 휴대폰에서 다른 앱으로 넘어가거나 새로 고칠 때 모아 둔 것을 바로 보낸다.
  const onHide = () => void (document.hidden && run?.flush());
  document.addEventListener('visibilitychange', onHide);

  shell.whenClosed(() => {
    quitAsk?.close();
    document.removeEventListener('visibilitychange', onHide);
    screen?.destroy();
    const saved = run?.close();
    if (guestTasks.journeys.some(step => step.goals.some(g => g.kind === 'hunt'))) {
      void saved?.then(() => guestTodos());
    }
    sound.overlay(null);
  });

  const start = async () => {
    try {
      const opened = await TripRun.open();
      if (!modal.isOpen) return;
      if (!opened) return say('지금은 떠날 수 없습니다.');
      run = opened;
      run.onReset = draw;
      run.onLink = (down) => say(down ? '다시 잇는 중' : '');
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
