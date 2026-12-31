import './finale.css';
import { guestName } from './route';
import { journeyActs, journeyFight, journeyReplay, journeyStep, type JourneyStep } from '../../net/guestJourney';
import { heartBook, type HeartLine, type HeartScene } from '../../net/heartScene';
import { loadNpcContent } from '../../net/npcContent';
import { guestTodos } from '../../net/landmarkEvents';
import { openHeartReplay } from '../../ui/heartScene';
import { Modal } from '../../ui/modal';
import { closeOnBack, lookAround } from '../../view3d/look';
import { VIEW3D_ON } from '../../view3d/on';
import type { scenes } from '../../view3d/scenes';
import { storyPortrait } from '../npcPortrait';
import { focusLetter, handle, images, letterArt } from './hand';

interface Host {
  parent: HTMLElement;
  me: string;
  still(): Promise<HTMLCanvasElement | null>;
  cover(on: boolean): void;
  alive(): boolean;
  refresh(step: JourneyStep): Promise<void>;
  walk(step: JourneyStep): void;
  failed(): void;
}

type Picks = Record<string, string>;
type Speaker = { id: string; place?: JourneyStep['place']; hand?: JourneyStep['hand']; speaker?: string; clear?: number; join?: HeartScene['join'] };

async function say(host: Host, person: Speaker, script: HeartLine[], backdrop?: string) {
  if (!host.alive()) return null;
  if (!script.length) return {};
  const npc = person.speaker ?? person.id;
  const guest = guestName(person);
  const ids = new Set<string>();
  if (npc !== person.id) ids.add(npc);
  if (person.place?.npc && script.some(line => line.누가)) ids.add(person.place.npc);
  const names = ids.size ? await loadNpcContent([...ids]) : undefined;
  const name = npc === person.id ? guest : names?.get(npc);
  const speakers = new Map([[person.id, person.id], [npc, npc]]);
  if (guest !== '???') speakers.set(guest, person.id);
  names?.forEach((label, id) => speakers.set(label, id));
  if (!host.alive()) return null;
  const cast: Record<string, string> = { [npc]: name || '???' };
  for (const line of script) if (line.누가) cast[line.누가] = line.누가;
  return new Promise<Picks | null>(resolve => {
    const modal = openHeartReplay(host.parent, {
      npc, seq: 0, title: '', slot: 'any', backdrop: null, script, flags: {}, memory: {},
      cast, again: false, ending: false, join: person.join,
    }, {
      still: backdrop ? undefined : host.still, backdrop, me: host.me, slot: heartBook.slotNow(),
      portraitOf: label => {
        const id = speakers.get(label);
        return id && !backdrop && !('alone' in person && person.alone) ? storyPortrait(id) : undefined;
      }, fond: () => true,
      cover: host.cover, closed: result => { unhook(); release?.(); resolve(result); },
    });
    const unhook = closeOnBack(() => modal.close());
    const release = backdrop?.startsWith('blob:') && person.hand ? focusLetter(modal, person.hand) : undefined;
    const figure = modal.box.querySelector<HTMLElement>('.vn-char');
    if (figure && npc === person.id) figure.style.opacity = String((person.clear ?? 100) / 100);
  });
}

function confirm(host: Host, title: string, action: string) {
  return new Promise<boolean>(resolve => {
    const modal = new Modal(host.parent, 'guest-confirm', title);
    let yes = false;
    modal.button('나중에', () => {});
    modal.button(action, () => { yes = true; }, true);
    const unhook = closeOnBack(() => modal.close());
    modal.whenClosed(() => { unhook(); resolve(yes); });
  });
}

async function view(host: Host, step: JourneyStep) {
  if (!step.view || !host.alive()) return host.alive();
  const { scene, lines, shadow } = step.view;
  if (!VIEW3D_ON) return !!await say(host, step, lines);
  return new Promise<boolean>(resolve => {
    let i = 0, flat = false;
    const modal = lookAround(scene as keyof typeof scenes, {
      cover: host.cover,
      closed: () => queueMicrotask(() => { if (!flat) resolve(false); }),
      flat: () => { flat = true; void Promise.resolve(say(host, step, lines)).then(v => resolve(!!v)); },
      seen(world) {
        world.shadow?.(!!shadow);
        const line = document.createElement('button');
        line.type = 'button';
        line.className = 'guest-read';
        document.querySelector('.view3d')!.append(line);
        const advance = () => {
          if (i === lines.length) {
            resolve(true);
            modal.close();
            return;
          }
          const next = lines[i++];
          line.textContent = next.지문 ?? [next.누가, next.글].filter(Boolean).join('  ');
        };
        line.onclick = advance;
        advance();
      },
    });
  });
}

async function perform(host: Host, step: JourneyStep, picks: Picks) {
  const { hand } = step;
  const pictures = hand && images('', hand);
  const first = await say(host, step, step.before);
  if (!first || !host.alive()) return false;
  Object.assign(picks, first);
  const after = async (url?: string) => {
    if (step.kind === 'walk') {
      const started = await journeyStep(step, 'start', picks);
      if (!started || !host.alive()) {
        if (!started) host.failed();
        return false;
      }
      host.walk(started);
    }
    const last = await say(host, step, step.after, url);
    if (!last) return false;
    Object.assign(picks, last);
    return true;
  };
  if (!hand || !pictures) return after();
  return new Promise<boolean>(resolve => {
    let done = false;
    handle(hand, pictures, async url => { done = await after(url); }, () => resolve(done));
  });
}

/** 랜드마크의 손님. 서버가 마친 것으로 답한 뒤에만 다음 자리로 넘어간다. */
export async function playJourney(host: Host, key: JourneyStep, walking: boolean) {
  const step = await journeyStep(key, 'read');
  if (!step || !host.alive()) {
    if (!step) host.failed();
    return;
  }
  // 때가 지나도 이미 시작한 판은 마칠 수 있다.
  let resume = step.kind === 'fight' && !step.time ? await journeyFight(step) : null;
  if (!step.ready && !resume) {
    await say(host, step, step.wait);
    return;
  }
  if (step.kind === 'fight') {
    if (!await say(host, step, step.before)) return;
    const { battle } = await import('./fight');
    while (host.alive()) {
      const won = await battle(host, step, host.alive, resume);
      resume = null;
      if (won === null) { await guestTodos(); return; }
      if (won) {
        await say(host, step, step.after);
        return step;
      }
      const result = '이번에는 졌습니다';
      if (!await say(host, step, [{ 지문: result }, ...step.lost]) || !await confirm(host, result, '다시 싸우기')) return;
    }
    return;
  }
  const picks: Picks = {};
  const fetch = step.kind === 'fetch' || step.kind === 'hunt';
  if (fetch) {
    const items = step.goals.filter(g => g.kind !== 'hunt').map(g => g.label + ' × ' + g.count);
    if (items.length && !await confirm(host, items.join(' · '), '건네기')) return;
  } else if (!walking) {
    if (!await perform(host, step, picks) || step.kind === 'walk' || !await view(host, step)) return;
  }
  if (!host.alive()) return;
  const saved = await journeyStep(step, 'finish', picks);
  if (!saved) { host.failed(); return; }
  if (walking && saved.arrive) await say(host, saved, saved.arrive);
  if (fetch) {
    await host.refresh(saved);
    if (!await perform(host, saved, picks) || !await view(host, saved)) return;
  }
  return saved;
}

function roadLines({ bubbles = {}, road }: JourneyStep & { road?: string[] }) {
  return (road ?? Object.keys(bubbles)).filter(map => bubbles[map]).map(map => ({ 글: bubbles[map] }));
}

/** 책장에서는 읽기만 한다. */
export async function replayJourney(host: Host, id: string) {
  const acts = await journeyActs(id);
  if (!acts.length) return false;
  const steps = await journeyReplay(id);
  if (!steps.length) return false;
  for (const act of acts) {
    for (const page of [act, ...steps.filter(s => s.act === act.seq)]) {
      const art = page.hand?.art && images(act.site, page.hand);
      if (!await say(host, page, page.before, art ? art.front.src : undefined)) return true;
      const lines = page.view?.lines.map(line => typeof line === 'string' ? { 글: line } : line);
      if ('seq' in page && lines && !await say(host, page, lines)) return true;
      const letter = art && page.hand?.text ? await letterArt(page.hand, art.back, host.parent).catch(() => undefined) : undefined;
      try {
        if (!await say(host, page, page.after, letter?.url ?? (art ? art.back.src : undefined))) return true;
      } finally {
        if (letter) URL.revokeObjectURL(letter.url);
      }
      if ('bubbles' in page && page.bubbles && !await say(host, page, [...roadLines(page), ...page.arrive ?? []])) return true;
      if (!('seq' in page) && lines && !await say(host, page, lines)) return true;
    }
  }
  return true;
}
