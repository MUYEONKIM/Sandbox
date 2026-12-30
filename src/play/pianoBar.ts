import './piano.css';
import { assetUrl } from '../assetUrl';
import { element } from '../ui/dom';
import { HIGH, LESSONS, LOW, WHITES, clockText, isBlack, loadSongs, takeName, whiteOf, type PianoDesk } from './pianoDesk';

/**
 * 피아노의 단추(2026-12-30): 녹음, 듣기, 곡, 건반 위의 작은 건반 띠와 좌우, 페달, 펼친 악보. 두 화면이 함께 쓴다.
 * top에는 단추를, root에는 띠와 펼친 악보를 놓는다. refresh는 매 프레임 불러도 된다(바뀐 것이 있을 때만 그린다).
 */
export interface PianoBar {
  readonly row: HTMLElement;
  /** 펼친 악보가 있으면 덮고 true */
  back(): boolean;
  editKey(event: KeyboardEvent): boolean;
  refresh(): void;
}

/** 이보다(ms) 길게 누르면 누르는 동안만 페달이 켜진다. 짧으면 켜 둔다 */
const HOLD_MS = 280;

export function pianoBar(desk: PianoDesk, top: HTMLElement, root: HTMLElement): PianoBar {
  let book: HTMLElement | null = null;
  const button = (parent: HTMLElement, name: string, click?: () => void) => {
    const el = element('piano-act', parent, 'button') as HTMLButtonElement;
    el.type = 'button';
    el.textContent = name;
    // 빈칸은 페달이다. 단추에 초점이 남아 함께 눌리지 않게 한다.
    el.addEventListener('pointerdown', (e) => e.preventDefault());
    el.addEventListener('click', () => {
      el.blur();
      desk.touched = performance.now() / 1000;
      click?.();
    });
    return el;
  };
  const record = button(top, '녹음', () => {
    shut();
    if (desk.store.extra) return openSlots();
    desk.record();
  });
  const hear = button(top, '듣기', () => {
    if (canRewind()) return desk.rewind();
    if (desk.playing) return desk.stop();
    const saved = desk.store.slots.flatMap((take, i) => (take ? [i] : []));
    if (book || saved.length > 1 || desk.store.extra) return openSlots();
    if (saved.length) desk.listen(saved[0]);
  });
  const undo = button(top, '되돌리기', () => desk.undo());
  let saveName: (() => void) | null = null;
  function editKey(event: KeyboardEvent) {
    if (!saveName || !(event.target instanceof HTMLInputElement) || !book?.contains(event.target)) return false;
    if (event.type === 'keydown' && !event.isComposing) {
      if (event.key === 'Enter') saveName();
      if (event.key === 'Escape') shut();
    }
    event.stopImmediatePropagation();
    return true;
  }
  const rename = button(top, '이름', () => {
    if (desk.playing?.kind !== 'take') return;
    const slot = desk.playing.index;
    desk.stop();
    desk.letGo();
    const pages = element('piano-pages', open('rename'));
    const page = element('', pages);
    const side = element('piano-side', pages);
    const take = desk.store.slots[slot]!;
    element('', page, 'h3').textContent = '녹음 이름';
    const input = element('piano-input', page, 'input') as HTMLInputElement;
    input.setAttribute('aria-label', '녹음 이름');
    input.maxLength = 10;
    input.value = take.name ?? '';
    input.placeholder = takeName({ ...take, name: '' });
    const save = () => {
      shut();
      desk.rename(slot, input.value);
    };
    saveName = save;
    input.addEventListener('keydown', editKey);
    button(side, '저장', save);
    button(side, '취소', shut);
    input.focus();
    input.select();
  });
  const more = button(top, '다음 곡', () => void desk.perform(desk.playing!.index + 1).catch(() => undefined));
  const list = button(top, '곡', openSongs);

  const row = element('piano-row', root);
  const lower = button(row, '‹', () => desk.shift(-1));
  const strip = element('piano-strip', row, 'canvas') as HTMLCanvasElement;
  const upper = button(row, '›', () => desk.shift(1));
  const pedal = button(row, '페달');

  function canRewind() {
    const rec = desk.recording;
    return rec && rec.over !== null && rec.from !== null && !rec.tones.length;
  }

  let pressed = 0;
  pedal.addEventListener('pointerdown', (e) => {
    pedal.setPointerCapture(e.pointerId);
    pressed = desk.pedalLatched ? -1 : e.timeStamp;
    desk.pedal(pressed >= 0);
  });
  pedal.addEventListener('lostpointercapture', (e) => {
    if (pressed >= 0 && e.timeStamp - pressed > HOLD_MS) desk.pedal(false);
  });

  // ---- 작은 건반 띠 ----
  const slide = (e: PointerEvent) => {
    if (!strip.hasPointerCapture(e.pointerId)) return;
    const r = strip.getBoundingClientRect();
    desk.touched = performance.now() / 1000;
    desk.moveTo(((e.clientX - r.left) / r.width) * WHITES);
  };
  strip.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    strip.setPointerCapture(e.pointerId);
    slide(e);
  });
  strip.addEventListener('pointermove', slide);

  let revision = -1;
  let center = -1;
  let shown = -1;
  let width = 0;
  let ratio = 0;
  function drawStrip() {
    if (revision === desk.revision && center === desk.center && shown === desk.shown && width === innerWidth && ratio === devicePixelRatio) return;
    const w = Math.round(strip.clientWidth * devicePixelRatio);
    const h = Math.round(strip.clientHeight * devicePixelRatio);
    if (!w || !h) return;
    revision = desk.revision;
    center = desk.center;
    shown = desk.shown;
    width = innerWidth;
    ratio = devicePixelRatio;
    if (strip.width !== w || strip.height !== h) {
      strip.width = w;
      strip.height = h;
    }
    const c = strip.getContext('2d')!;
    const step = w / WHITES;
    const from = desk.center - desk.shown / 2;
    c.fillStyle = '#2b1810';
    c.fillRect(0, 0, w, h);
    for (const black of [false, true]) {
      for (let note = LOW; note <= HIGH; note++) {
        if (isBlack(note) !== black) continue;
        const at = whiteOf(note) + (black ? 1 : 0.5);
        const inside = at > from && at < from + desk.shown;
        const i = note - LOW;
        c.fillStyle = desk.mine[i] ? '#f7a92c' : desk.auto[i] ? '#5d9ad6' : black ? (inside ? '#2a1c22' : '#3b2a26') : inside ? '#fff0d0' : '#a98f6f';
        const wide = black ? step * 0.62 : step - Math.max(1, devicePixelRatio * 0.6);
        c.fillRect(Math.round(at * step - wide / 2), 0, Math.max(1, Math.round(wide)), black ? h * 0.6 : h);
      }
    }
    c.strokeStyle = '#ffc64a';
    c.lineWidth = 3 * devicePixelRatio;
    c.strokeRect(from * step + c.lineWidth / 2, c.lineWidth / 2, desk.shown * step - c.lineWidth, h - c.lineWidth);
  }

  // ---- 펼친 악보 ----
  function shut() {
    saveName = null;
    book?.remove();
    book = null;
  }
  function open(name: string) {
    shut();
    const el = element(`piano-book ${name}`, root);
    el.style.backgroundImage = `url('${assetUrl('view3d/piano/pages.webp')}')`;
    book = el;
    return el;
  }
  function line(parent: HTMLElement, name: string, note: string, click: () => void) {
    const el = button(parent, '', click);
    element('', el, 'span').textContent = name;
    element('', el, 'i').textContent = note;
    return el;
  }
  function openSongs() {
    if (book?.classList.contains('songs')) return shut();
    const pages = element('piano-pages', open('songs'));
    const left = element('', pages);
    const right = element('', pages);
    element('', left, 'h3').textContent = '저절로 치기';
    element('', right, 'h3').textContent = '따라 치기';
    LESSONS.forEach(([name], i) => line(right, name, '', () => {
      shut();
      desk.learn(i);
    }));
    loadSongs().then(
      (songs) => songs.forEach((song, i) => line(left, song.title, clockText(song.length), () => {
        shut();
        void desk.perform(i).catch(() => undefined);
      })),
      () => (element('', left, 'p').textContent = '곡을 받지 못했어요'),
    );
  }
  function openSlots() {
    const { extra } = desk.store;
    if (book?.classList.contains('slots') && !extra) return shut();
    const pages = element('piano-pages', open('slots'));
    const page = element('', pages);
    const side = element('piano-side', pages);
    element('', page, 'h3').textContent = extra ? '새 녹음을 넣을 자리' : '녹음';
    desk.store.slots.forEach((take, i) => {
      const el = line(page, take ? takeName(take) : '비어 있음', take ? `${take.layers.length > 1 ? `${take.layers.length}겹  ` : ''}${clockText(take.length)}` : '', () => {
        if (extra && take) return ask(side, i);
        shut();
        if (extra) desk.settle(i);
        else desk.listen(i);
      });
      el.disabled = !take && !extra;
    });
    if (extra) {
      button(side, '버리기', () => {
        shut();
        desk.settle(null);
      });
    }
  }
  function ask(side: HTMLElement, slot: number) {
    side.replaceChildren();
    element('', side, 'p').textContent = `${takeName(desk.store.slots[slot]!)} 녹음을 덮어쓸까요?`;
    button(side, '덮어쓰기', () => {
      shut();
      desk.settle(slot);
    });
    button(side, '그만두기', openSlots);
  }

  let pending: typeof desk.store.extra = null;
  let second = -1;
  function sync() {
    const { playing, recording } = desk;
    const song = playing?.kind === 'song';
    second = recording ? Math.floor(desk.recorded) : -1;
    record.hidden = song;
    record.disabled = !desk.canRecord;
    record.classList.toggle('rec', !!recording);
    let time = desk.unsaved ? '저장하지 못했어요' : playing ? '겹치기' : '녹음';
    if (recording) time = recording.from === null && playing ? '대기' : clockText(second);
    if (record.textContent !== time) record.textContent = time;
    hear.textContent = canRewind() ? '처음부터' : playing ? '멈추기' : '듣기';
    hear.disabled = !playing && (!!recording || !(desk.store.extra || desk.store.slots.some(Boolean)));
    undo.hidden = playing?.kind !== 'take' || !!recording || (desk.store.slots[playing.index]?.layers.length ?? 0) < 2;
    rename.hidden = playing?.kind !== 'take' || !!recording;
    top.classList.toggle('piano-listening', !rename.hidden);
    more.hidden = !song;
    list.hidden = !!playing || !!recording;
    lower.disabled = desk.atLow;
    upper.disabled = desk.atHigh;
    pedal.classList.toggle('on', desk.pedalDown);
    if (desk.store.extra && !book && !recording && !playing && !pending) openSlots();
    pending = desk.store.extra;
  }
  desk.onChange(sync);
  sync();

  return {
    row,
    editKey,
    back() {
      if (!book) return false;
      shut();
      return true;
    },
    refresh() {
      if (desk.recording && Math.floor(desk.recorded) !== second) sync();
      drawStrip();
    },
  };
}
