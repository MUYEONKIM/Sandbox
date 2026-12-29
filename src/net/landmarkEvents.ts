import { supabase } from './supabase';

export interface Visit {
  seen: number[];
  allowed: number[];
  events: [string, string, string?][];
  day: string;
  visitor: string;
  name: string;
  lines: string[];
}

interface Page {
  id: string;
  title: string;
  seen: number[];
  names: string[];
}

export const landmarkBook = {
  pages: [] as Page[],
  loaded: false,
  changed: new Set<() => void>(),
  async load() {
    const { data, error } = await supabase.rpc('landmark_book');
    if (error || !Array.isArray(data)) return;
    this.pages = data;
    this.loaded = true;
    for (const paint of this.changed) paint();
  },
  owns(id: string) {
    return this.pages.some(page => 'he_lm_' + page.id === id && page.seen.length === 15);
  },
};

export async function landmarkVisit(site: string, mark?: number): Promise<Visit | null> {
  const { data, error } = await supabase.rpc('landmark_visit', { site, mark: mark ?? null });
  return error ? null : data;
}