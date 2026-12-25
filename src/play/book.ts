import { element } from '../ui/dom';
import { byInput } from '../ui/touch';
import { sound } from '../sound/engine';
import { loadShelf, type Book } from '../net/books';
import type { PlayContext, PlayWindow } from '../game/plays';
import { playShell } from './shell';

/**
 * 도서실의 책(2026-12-25): 서가 앞에서 열면 그 서가의 책 다섯 권이 꽂혀 있고, 한 권을 고르면 책장을 펼친 모습으로 읽는다.
 * 글은 서버 표(net/books.ts)에서 온다. 마지막 장까지 넘기면 도장이다. 읽은 책은 이 기기에만 표시한다(localStorage).
 */
const READ_KEY = 'books-read';
/** 한 쪽에 담는 글자 수(문장 끝에서 끊는다) */
const PAGE_CHARS = 96;
const SPINES = ['#8a4b3a', '#3f6b57', '#3c567f', '#7a5a2c', '#6a4a7c'] as const;

function readSet(): Set<string> {
  try {
    const saved = JSON.parse(localStorage.getItem(READ_KEY) ?? '[]') as unknown;
    return new Set(Array.isArray(saved) ? saved.filter((id): id is string => typeof id === 'string') : []);
  } catch {
    return new Set();
  }
}

function markRead(id: string) {
  const set = readSet();
  if (set.has(id)) return;
  set.add(id);
  try {
    localStorage.setItem(READ_KEY, JSON.stringify([...set]));
  } catch {
    // 저장소를 못 쓰면 표시만 남지 않는다.
  }
}

/** 글을 쪽으로 나눈다: 문단과 문장을 지키고 한 쪽이 넘치지 않게 */
export function pagesOf(body: string): string[] {
  const pages: string[] = [];
  let page = '';
  for (const para of body.split('\n')) {
    const sentences = para.match(/[^.!?]+[.!?]*\s*/g) ?? [para];
    let first = true;
    for (const s of sentences) {
      const piece = s.trim();
      if (!piece) continue;
      if (page && page.length + piece.length > PAGE_CHARS) {
        pages.push(page);
        page = '';
      }
      page += page ? (first ? '\n' : ' ') + piece : piece;
      first = false;
    }
  }
  if (page) pages.push(page);
  return pages;
}

export function openBook(ctx: PlayContext): PlayWindow {
  const shell = playShell(ctx, 'book', ctx.spot.name);
  const shelf = element('book-shelf', shell.body);
  const reader = element('book-reader', shell.body);
  reader.hidden = true;
  let closed = false;
  let turnKey: ((step: number) => void) | null = null;

  const showShelf = (books: Book[]) => {
    reader.hidden = true;
    shelf.hidden = false;
    turnKey = null;
    shelf.replaceChildren();
    const read = readSet();
    const rowEl = element('book-row', shelf);
    books.forEach((book, i) => {
      const spine = element(read.has(book.id) ? 'book-spine read' : 'book-spine', rowEl, 'button') as HTMLButtonElement;
      spine.type = 'button';
      spine.style.setProperty('--tint', SPINES[i % SPINES.length]);
      spine.style.setProperty('--tall', `${88 + ((i * 37) % 5) * 3}%`);
      element('book-spine-title', spine).textContent = book.title;
      element('book-spine-mark', spine);
      spine.addEventListener('click', () => showBook(books, book));
    });
    element('book-plank', shelf);
  };

  const showBook = (books: Book[], book: Book) => {
    shelf.hidden = true;
    reader.hidden = false;
    reader.replaceChildren();
    const pages = ['', ...pagesOf(book.body)];
    if (pages.length % 2) pages.push('');
    const spreads = pages.length / 2;
    const spread = element('book-spread', reader);
    const left = element('book-page left', spread);
    const right = element('book-page right', spread);
    const bar = element('book-bar', reader);
    const button = (text: string, fn: () => void) => {
      const b = element('modal-button', bar, 'button') as HTMLButtonElement;
      b.type = 'button';
      b.textContent = text;
      b.addEventListener('click', fn);
      return b;
    };
    const back = button('서가', () => showShelf(books));
    back.classList.add('book-back');
    const prev = button('‹', () => show(at - 1));
    const count = element('book-count', bar);
    const next = button('›', () => show(at + 1));
    let at = 0;
    const fill = (page: HTMLElement, text: string, n: number, title: boolean) => {
      page.replaceChildren();
      if (title) {
        element('book-title', page).textContent = book.title;
        element('book-ornament', page).textContent = '❦';
      } else {
        for (const para of text.split('\n')) element('book-text', page, 'p').textContent = para;
        if (text) element('book-folio', page).textContent = `${n}`;
      }
    };
    const show = (index: number) => {
      const to = Math.min(spreads - 1, Math.max(0, index));
      if (to !== at) sound.play('paper');
      at = to;
      fill(left, pages[at * 2], at * 2, at === 0);
      fill(right, pages[at * 2 + 1], at * 2 + 1, false);
      prev.disabled = at === 0;
      next.disabled = at === spreads - 1;
      count.textContent = `${at + 1} / ${spreads}`;
      spread.classList.remove('turn');
      void spread.offsetWidth;
      spread.classList.add('turn');
      if (at === spreads - 1) {
        markRead(book.id);
        ctx.done();
      }
    };
    turnKey = (step) => show(at + step);
    // 쪽을 눌러도 넘어간다: 오른쪽은 다음, 왼쪽은 앞
    left.addEventListener('click', () => show(at - 1));
    right.addEventListener('click', () => show(at + 1));
    show(0);
    prev.title = byInput('앞 (A)', '앞');
    next.title = byInput('다음 (D)', '다음');
  };

  shell.keys((code, down) => {
    if (!down || !turnKey) return;
    if (code === 'ArrowLeft' || code === 'KeyA') turnKey(-1);
    if (code === 'ArrowRight' || code === 'KeyD' || code === 'Space') turnKey(1);
  });
  shell.onClose(() => (closed = true));
  showShelf([]);
  void loadShelf(ctx.spot.arg ?? 0).then((books) => {
    if (!closed && reader.hidden) showShelf(books);
  });
  return shell;
}
