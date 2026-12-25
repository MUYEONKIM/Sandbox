import { supabase } from './supabase';

/** 도서실의 책(2026-12-25, SQL 20261230610000_content_books.sql). 글은 서버 표에서 오고 서가를 열 때 그 서가의 것만 받는다. */
export interface Book {
  id: string;
  title: string;
  body: string;
}

const shelves = new Map<number, Book[]>();

/** 서가 하나의 책들(차례대로). 표가 없거나 끊겼으면 빈 목록이고 다음에 다시 받는다. */
export async function loadShelf(shelf: number): Promise<Book[]> {
  const had = shelves.get(shelf);
  if (had) return had;
  try {
    const { data, error } = await supabase.from('content_books').select('id, title, body').eq('enabled', true).eq('shelf', shelf).order('sort');
    if (error || !Array.isArray(data)) return [];
    const books = data.filter((d): d is Book => typeof d.id === 'string' && typeof d.title === 'string' && typeof d.body === 'string');
    if (books.length) shelves.set(shelf, books);
    return books;
  } catch {
    return [];
  }
}
