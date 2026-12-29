import { landmarkBook } from '../net/landmarkEvents';
import { element } from './dom';

export function paintLandmarks(list: HTMLElement) {
  for (const page of landmarkBook.pages) {
    const card = element('sb-map', list);
    const title = element('sb-map-name', card);
    title.style.font = 'var(--t-title)';
    title.textContent = page.title;
    const picture = element('', card);
    picture.style.cssText = 'display:grid;grid-template-columns:repeat(5,1fr);aspect-ratio:5/3;background:#ad98742b';
    const url = import.meta.env.BASE_URL + 'landmark-events/' + page.id + '.webp';
    for (let i = 0; i < 15; i++) {
      const part = element('', picture);
      if (page.seen.includes(i)) part.style.background = 'url(' + url + ') ' + (i % 5 * 25) + '% ' + (Math.floor(i / 5) * 50) + '% / 500% auto';
    }
    const notes = element('', card);
    notes.style.cssText = 'font:var(--t-body);padding:6px';
    notes.textContent = page.names.join(' · ');
  }
}