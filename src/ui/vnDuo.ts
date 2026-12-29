import { pairArt, PAIRS } from '../play/trip/pairs';
import { ink } from '../play/trip/ink';
import { assetUrl } from '../assetUrl';
import type { HeartLine } from '../net/heartScene';
import { element } from './dom';
import { MOOD_BOX, MOODS, type VnMood, type VnPortrait } from './vnScreen';

/**
 * 둘이 나란히 서는 원정 장면(2026-12-29). 대본이 {"짝그림": "<id>"}로 끝나는 장면에서만 쓴다(ui/heartScene.ts).
 * 말하는 사람은 밝고 한 걸음 앞에, 듣는 사람은 어둡고 한 걸음 뒤에 선다. 지문이면 둘 다 밝다. 자리는 story.css, 그림의 모양은 pair.css
 */
export interface VnDuo {
  /** 말하는 사람과 그 표정. 둘 가운데 없는 사람이면 둘 다 듣고, null이면 지문이다 */
  speak(who: string | null, mood?: VnMood | null): void;
  /** 둘이 함께 그려진 그림과 이름을 보이고, 누르면 풀린다 */
  joint(): Promise<void>;
}

/** 이 대본에 나란히 설 둘과 끝의 그림. 없으면 null */
export function duoOf(script: readonly HeartLine[]) {
  const id = script.find((line) => typeof line?.짝그림 === 'string')?.짝그림;
  return id && pairArt(id) ? id : null;
}

/** 그림이 다 올라올 때까지는 눌러도 닫히지 않는다(ms, pair.css의 joint와 같음) */
const JOINT_MS = 1000;
/** 그림의 응답이 멎으면 이만큼만 기다리고 이름만 보인다(ms) */
const ART_MS = 4000;

export function createDuo(box: HTMLElement, id: string, name: string, portraitOf: (who: string) => VnPortrait | undefined): VnDuo {
  const stage = box.querySelector<HTMLElement>('.vn-stage')!;
  const { two } = PAIRS[id];
  const figures = two.map((who, side) => {
    const figure = element(`vn-char pt duo d${side}`, stage);
    const from = portraitOf(who);
    let mood: VnMood | null = null;
    let sheet: HTMLElement | null = null;
    const paint = () => {
      if (!sheet) return;
      sheet.classList.toggle('vn-mood-on', !!mood);
      if (mood) (sheet.firstElementChild as HTMLElement).style.transform = `translateX(${(-100 * MOODS.indexOf(mood)) / MOODS.length}%)`;
    };
    void from?.load.then(async (image) => {
      if (!image || !figure.isConnected) return;
      image.className = 'vn-char-art';
      image.alt = '';
      image.draggable = false;
      figure.append(image);
      if (image.naturalHeight) figure.style.setProperty('--ar', String(image.naturalWidth / image.naturalHeight));
      const art = await from.moods?.();
      if (!art || !figure.isConnected) return;
      sheet = element('vn-mood', figure);
      for (const key of ['left', 'top', 'width', 'height'] as const) sheet.style[key] = `${MOOD_BOX[key] * 100}%`;
      art.className = 'vn-mood-art';
      art.alt = '';
      art.draggable = false;
      sheet.append(art);
      paint();
    });
    return { who, figure, setMood: (next: VnMood | null) => ((mood = next), paint()) };
  });
  const art = new Image();
  art.src = assetUrl(`sprites/trip/${pairArt(id)}.webp`);
  const ready = art.decode().then(() => true, () => false);

  return {
    speak(who, mood = null) {
      for (const f of figures) {
        f.figure.classList.toggle('says-now', f.who === who);
        f.figure.classList.toggle('hears', who !== null && f.who !== who);
        f.setMood(f.who === who ? mood : null);
      }
    },
    async joint() {
      const drawn = await Promise.race([ready, new Promise<boolean>((r) => void setTimeout(r, ART_MS, false))]);
      if (!box.isConnected) return;
      const at = element('clash joint', box, 'button') as HTMLButtonElement;
      at.type = 'button';
      at.setAttribute('aria-label', name);
      at.innerHTML = `${ink('wide', 0, '', 'bed b0')}${ink('wide', 1, '--c:var(--clot)', 'bed b1')}<span class="both"></span>${ink('wide', 0, '', 'under')}<b class="title"></b>`;
      art.alt = '';
      art.draggable = false;
      if (drawn) at.querySelector('.both')!.append(art);
      at.querySelector('.title')!.textContent = name;
      at.focus({ preventScroll: true });
      const from = performance.now();
      await new Promise<void>((done) => {
        const end = () => (window.clearInterval(watch), done());
        // 창을 닫으면 단추도 사라진다: 기다림을 남기지 않는다
        const watch = window.setInterval(() => at.isConnected || end(), 400);
        at.addEventListener('click', () => performance.now() - from >= JOINT_MS && end());
      });
    },
  };
}
