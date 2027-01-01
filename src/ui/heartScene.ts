import './heartScene.css';
import { assetUrl } from '../assetUrl';
import { SNOW } from '../game/season';
import { townTalkBackdropName } from '../game/talkBackdrop';
import { sceneArt } from '../game/sceneArt';
import { runBack } from '../play/trip/runBack';
import { tripShell } from '../play/trip/shell';
import storyStyle from '../play/trip/story.css?inline';
import type { HeartLine, HeartOption, HeartScene, HeartSlot } from '../net/heartScene';
import { element } from './dom';
import { Modal } from './modal';
import { createDuo, duoOf } from './vnDuo';
import { BRISK_MINE_MS, createVnScreen, type VnDot, type VnMood, type VnPortrait, type VnScreen } from './vnScreen';

/**
 * 하트 이벤트 장면을 미연시 화면(vnScreen.ts)에 한 줄씩 보인다(2026-12-24). 대본은 서버 표 content_heart_scenes의 script 그대로다(net/heartScene.ts).
 * 줄의 종류: 말({"글", "표정", "누가"}), 지문({"지문", "세움"}), 고르는 말({"고르기": [{"글", "답", "다음", "적기", "조건"}]}), 자리({"여기"}), 건너뛰기({"다음"}), 배경 바꾸기({"배경"}), 둘이 함께 그려진 그림({"짝그림"}, vnDuo.ts), 새로 함께하는 사람의 큰 그림({"합류그림"}, joinArt.ts).
 * "조건"은 서버가 준 flags에 참인 것만, "기억"은 앞 장면에서 적어 둔 고른 말(memory)과 같을 때만 나온다. {이름}은 내 닉네임으로 바뀐다.
 * 한 줄이 다 나오면 눌러서 넘긴다. 고르면 고른 말이 잠깐 보이고 답이 이어진다. 말하는 사람이 바뀌면 선 인물도 바뀐다(그림이 없는 사람이면 인물을 감춤).
 * 배경: 그림 이름마다 눈 그림(-snow, 눈이 쌓이는 동안), 그 그림, 대신 쓸 그림의 차례로 있는 것을 쓴다. 아무것도 없으면 바꾸지 않는다(대화창이 깔아 둔 배경이나 어둡게 깐 게임 화면이 남음).
 * 평소 대화창에서는 npcTalk.ts가 대화보다 먼저 이것을 부르고(intro), 도감 '추억'의 다시 보기는 openHeartReplay가 화면을 따로 연다.
 * 일을 마친 뒤의 말과 퀘스트는 빠른 흐름(brisk)으로 보인다(2026-12-30): 글이 빨리 나오고 읽을 만큼 지나면 저절로 넘어가며(누르면 바로), [건너뛰기]가 있다.
 */

/**
 * 지금 public/sprites/talk-bg/에 있는 그림. 새 그림을 그 폴더에 넣으면 여기에 이름을 더한다(없는 그림을 부르면 콘솔에 404가 남아서 목록으로 둠).
 * 장면 대본이 쓰는 이름: town-night, town-day, lake-night, kitchen, cafe-evening, smithy, cape-morning,
 * 2026-12-25 여섯 명: farm, fishing, labor, cafe, campfire, hill, market-lane, river-dusk, fair-night
 */
const HAVE = new Set([
  'between-fog', 'between-starfall', 'between-harbor', 'between-darktown',
  'town-day', 'town-day-snow', 'town-day-winter', 'town-night', 'town-night-snow', 'town-night-winter', 'shop', 'hill', 'hill-snow',
  'lake-night', 'lake-night-snow', 'kitchen', 'cafe-evening', 'smithy', 'cape-morning',
  'farm', 'farm-snow', 'fishing', 'fishing-snow', 'labor', 'cafe', 'campfire', 'campfire-snow', 'market-lane', 'river-dusk', 'fair-night',
]);
/** 그 그림이 아직 없을 때 대신 쓰는 그림(제가 정한 것) */
const INSTEAD: Record<string, string> = {
  'lake-night': 'hill',
  'cape-morning': 'hill',
  kitchen: 'shop',
  'cafe-evening': 'shop',
  smithy: 'shop',
};
/** 낮 풍경 그림: 장면의 때에 맞춰 색을 덮는다(talkBackdrop.ts와 같은 색) */
const DAYLIT = new Set(['town-day', 'hill', 'farm', 'fishing', 'labor', 'market-lane', 'glacier', 'skyisle']);
const TINT: Partial<Record<HeartSlot, string>> = { dusk: 'rgb(255 106 42 / 20%)', night: 'rgb(10 16 48 / 46%)' };
const SNOW_TINT: Partial<Record<HeartSlot, string>> = { dusk: 'rgb(255 122 60 / 13%)', night: 'rgb(10 16 48 / 46%)' };

/** 그 이름의 배경 그림 주소와 덮을 색. 쓸 그림이 없으면 null */
export function heartBackdrop(name: string, slot: HeartSlot): { url: string; tint?: string } | null {
  if (sceneArt.has(`talk-bg/${name}`) && !HAVE.has(name)) {
    // 그때의 그림(<이름>-night, <이름>-dusk)이 있으면 그것을, 없으면 낮 그림에 그때의 색을 덮는다
    const timed = `talk-bg/${name}-${slot}`;
    if (sceneArt.has(timed)) return { url: assetUrl(`sprites/${timed}.webp`) };
    return { url: assetUrl(`sprites/talk-bg/${name}.webp`), tint: DAYLIT.has(name) ? TINT[slot] : undefined };
  }
  // 그 장소의 그림: 갈림길의 낯선 곳(nook-)과 군주의 자리(bg-)는 이름 그대로 원정의 그림이다
  if (/^(nook|bg)-/.test(name) && sceneArt.has(`trip/${name}`)) return { url: assetUrl(`sprites/trip/${name}.webp`) };
  const place = /^(land|camp)-([a-z]+)$/.exec(name);
  if (place) {
    const file = runBack(place[2], { kind: place[1] === 'camp' ? 'rest' : 'fight' });
    if (sceneArt.has(`trip/${file}`)) return { url: assetUrl(`sprites/trip/${file}.webp`) };
  }
  if (name === 'town-dark') name = 'town-night';
  for (const base of [name, INSTEAD[name]]) {
    if (!base) continue;
    const snow = SNOW && HAVE.has(`${base}-snow`);
    const file = base === 'town-day' || base === 'town-night'
      ? townTalkBackdropName(base)
      : snow ? `${base}-snow` : base;
    if (!HAVE.has(file)) continue;
    return { url: assetUrl(`sprites/talk-bg/${file}.webp`), tint: DAYLIT.has(base) ? (snow ? SNOW_TINT : TINT)[slot] : undefined };
  }
  return null;
}

const MOODS: Record<string, VnMood> = { 웃음: 'smile', 설렘: 'fond', 시무룩: 'sad' };
/** 고른 말이 보이는 시간(ms, vnScreen.ts의 내 말 시간보다 조금 길게: 제가 정한 것) */
const MINE_MS = 750;
/** 빠른 흐름에서 한 줄이 다 나온 뒤 저절로 넘어가기까지(ms, 제가 정한 것): 글자 수에 따라 1.5~5초 */
const flowMs = (text: string) => Math.min(5000, Math.max(1500, 900 + text.length * 62));
/** 장면 제목이 떠 있는 시간(ms, heartScene.css와 같음) */
const TITLE_MS = 2200;
/** 대본이 돌고 도는 것을 막는 걸음 수 */
const STEP_MAX = 2000;

function companionText(line: HeartLine, who: string) {
  const tone = ['smith', 'doctor', 'labor', 'resident_04', 'resident_10', 'duneguide'].includes(who)
    ? '합쇼' : ['cavepainter', 'eggkeeper'].includes(who) ? '반말' : '해요';
  return line.사람별?.[who] ?? line.말투별?.[tone] ?? line.글;
}

const sleep = (ms: number) => new Promise<void>((done) => window.setTimeout(done, ms));

/** 평소 대화창의 입력 줄을 선택지 자리에 놓는다. 빈 이름도 한 가지 대답이다. */
function chooseName(screen: VnScreen, place: () => void) {
  return new Promise<string>((done) => {
    const list = element('vn-choice-list hs-name', screen.choices);
    const row = element('vn-say', list, 'form') as HTMLFormElement;
    const input = element('vn-say-input', row, 'input') as HTMLInputElement;
    input.autocomplete = 'off';
    input.maxLength = 12;
    input.placeholder = '이름지기';
    input.setAttribute('aria-label', '이름지기의 이름');
    const button = element('vn-say-send', row, 'button') as HTMLButtonElement;
    button.type = 'submit';
    button.textContent = '부르기';
    row.addEventListener('submit', (event) => {
      event.preventDefault();
      const name = input.value.trim();
      if (name && ([...name].length < 2 || /\p{Cc}/u.test(name))) {
        input.setCustomValidity('이름은 두 글자에서 열두 글자까지 적어 주세요.');
        input.reportValidity();
        return;
      }
      list.remove();
      screen.focus();
      place();
      done(name);
    });
    input.addEventListener('input', () => input.setCustomValidity(''));
    input.focus({ preventScroll: true });
    place();
  });
}

/** 장면을 열기 전에 첫 배경을 받아 둔다. 늦으면(ms) 기다리지 않고 연다. 도중에 바뀌는 배경은 미리 부르기만 한다 */
export async function readyBackdrop(scene: HeartScene, slot: HeartSlot, ms = 1500) {
  const load = (name: unknown) => {
    const url = typeof name === 'string' && heartBackdrop(name, slot)?.url;
    if (!url) return;
    const image = new Image();
    image.src = url;
    return image.decode().catch(() => undefined);
  };
  const first = load(scene.backdrop);
  void first?.then(() => scene.script.forEach((line) => void load(line?.배경)));
  if (first) await Promise.race([first, new Promise((done) => window.setTimeout(done, ms))]);
}

export interface HeartPlayOptions {
  /** 원정 이야기는 쉼터와 같은 말 칸과 불씨를 쓴다. */
  camp?: boolean;
  /** 빠른 흐름: 일을 마친 뒤의 말과 퀘스트. [건너뛰기]도 둔다 */
  brisk?: boolean;
  /** [건너뛰기]만 둔다(눌러서 넘기는 원정 이야기) */
  skip?: boolean;
  /** 처음 말하는 줄까지 배경만 보인다: 지문에서 뒤에 오는 사람이 미리 서 있지 않는다(챕터 원정) */
  late?: boolean;
  /** 내 닉네임 */
  me: string;
  /** 장면의 때(배경 색) */
  slot: HeartSlot;
  portraitOf(npc: string): VnPortrait | undefined;
  /** 그 인물에게 표정 시트의 둘째 칸(설렘이나 흐뭇함)을 써도 되나 */
  fond(npc: string): boolean;
  /** 화면이 아직 열려 있나 */
  alive(): boolean;
  /** 선택지를 붙이거나 뗀 뒤 자리를 다시 잰다 */
  place(): void;
}

/**
 * 장면 하나를 끝까지 보인다. 끝까지 봤으면 적어 둘 고른 말({열쇠: 값})을, 도중에 화면이 닫혔으면 null을 준다.
 * 끝난 뒤 인물과 배경을 되돌리는 것은 부른 쪽이 한다.
 */
export async function playHeartScene(screen: VnScreen, box: HTMLElement, scene: HeartScene, o: HeartPlayOptions): Promise<Record<string, string> | null> {
  const { script } = scene;
  const labels = new Map<string, number>();
  script.forEach((line, at) => {
    if (typeof line?.여기 === 'string') labels.set(line.여기, at);
  });
  const memory: Record<string, string> = { ...scene.memory };
  const picks: Record<string, string> = {};
  const cast = { ...scene.cast };
  let given = scene.call;
  const text = (value: string) => value.replace(/\{이름(지기)?\}/g, (_, keeper) => keeper ? given || '이름지기' : o.me);
  const pair = (value: string) => {
    const at = value.indexOf('=');
    return at > 0 ? ([value.slice(0, at), value.slice(at + 1)] as const) : null;
  };
  const shown = (line: { 조건?: string; 기억?: string }) => {
    if (line.조건 && scene.flags[line.조건] !== true) return false;
    const want = line.기억 ? pair(line.기억) : null;
    return !want || memory[want[0]] === want[1];
  };
  const setBackdrop = (name: string) => {
    const found = heartBackdrop(name, o.slot);
    if (found) screen.setBackdrop(found.url, found.tint ?? 'transparent');
  };

  // 첫 지문에서 얼굴을 감췄다가 대사보다 먼저 드러내는 장면은 갈림길에서도 같은 순서로 보인다.
  const late = o.late || script.some((line) => line?.세움 && line.세움 === scene.npc);
  let speaker = late ? '' : scene.npc;
  screen.clear();
  screen.setWaiting(false);
  screen.setMood(null);
  /** 둘의 장면이면 두 사람이 나란히 선다. 그림의 이름은 장면의 제목이다 */
  const both = o.camp ? duoOf(script) : null;
  const duo = both ? createDuo(box, both, scene.title, o.portraitOf) : null;
  const voice = (line: HeartLine) => (line.누가 === '동료' && scene.companion) || line.누가 || scene.npc;
  if (late && !duo) {
    // 지문이나 선택지를 읽는 동안 뒤에 올 사람의 그림을 받아 둔다.
    const prepare = (line: HeartLine) => {
      if (line?.세움) o.portraitOf(line.세움);
      if (line?.글 || line?.사람별 || line?.말투별) o.portraitOf(voice(line));
    };
    for (const line of script) {
      prepare(line);
      for (const option of line?.고르기 ?? []) option?.답?.forEach(prepare);
    }
  }
  screen.setPortrait(duo || !speaker ? undefined : o.portraitOf(speaker));
  if (scene.backdrop) setBackdrop(scene.backdrop);
  // 장면 제목이 화면 위쪽에 잠깐 떴다 사라진다
  const title = element('hs-title', box);
  title.textContent = scene.title;
  window.setTimeout(() => title.remove(), TITLE_MS);

  /** [건너뛰기]를 눌렀다. 남은 말은 기록에만 남기고, 서버에 남는 고르기(적기, 다음)에서만 멈춘다 */
  let skipping = false;
  let wake: (() => void) | undefined;
  /** 기다리다가 [건너뛰기]를 누르면 곧바로 풀린다 */
  const canSkip = o.brisk || o.skip;
  const orSkip = <T>(wait: Promise<T>) => (canSkip ? Promise.race([wait, new Promise<undefined>((done) => { wake = () => done(undefined); })]) : wait);
  if (o.brisk) screen.setBrisk(true);
  if (canSkip) {
    screen.setSkip(() => {
      skipping = true;
      wake?.();
    });
  }

  /** 말이나 지문 한 줄을 보이고 눌러 넘기기를 기다린다. 닫혔으면 false */
  const say = async (line: HeartLine) => {
    if (line.이름표) cast[line.누가 ?? scene.npc] = line.이름표;
    const aside = typeof line.지문 === 'string';
    const companion = line.누가 === '동료' && scene.companion;
    const value = aside ? line.지문 : companion ? companionText(line, companion) : line.글;
    if (typeof value !== 'string' || !value) return true;
    const who = aside ? line.세움 : voice(line);
    if (who) {
      if (who !== speaker) {
        speaker = who;
        if (!duo) screen.setPortrait(o.portraitOf(who));
        o.place();
      }
      const mood = (line.표정 && MOODS[line.표정]) || null;
      const now = mood === 'fond' && !o.fond(speaker) ? 'smile' : mood;
      if (duo) duo.speak(speaker, now);
      else screen.setMood(now);
    } else duo?.speak(null);
    screen.panel.classList.toggle('hs-aside', aside);
    screen.put(aside ? '' : (cast[speaker] ?? '???'), text(value), false, 'replace');
    if (skipping) return o.alive();
    await orSkip(screen.read());
    if (!o.alive()) return false;
    if (!skipping) await orSkip(screen.next(o.brisk ? flowMs(value) : undefined));
    return o.alive();
  };
  /** 고르는 말을 띄우고 고른 것을 준다. 닫히면 풀리지 않는다 */
  const choose = (options: HeartOption[], lasting: boolean) =>
    new Promise<HeartOption>((done) => {
      const list = document.createElement('div');
      list.className = o.camp ? 'vn-choice-list opts' : 'vn-choice-list hs-options';
      if (o.late && lasting) list.classList.add('hs-kept');
      const ready = performance.now() + 600;
      for (const option of options) {
        const button = element(o.camp ? 'vn-choice ember' : 'vn-choice', list, 'button') as HTMLButtonElement;
        button.type = 'button';
        if (o.camp) element('seed', button, 'i');
        (o.camp ? element('', button, 'span') : button).textContent = text(option.글);
        let early = false;
        button.addEventListener('pointerdown', (e) => { early = e.timeStamp < ready; });
        button.addEventListener('click', (e) => {
          if (e.timeStamp < ready || (e.detail && early)) return;
          list.remove();
          done(option);
        });
      }
      screen.choices.append(list);
      o.place();
    });

  let at = 0;
  for (let step = 0; at < script.length && step < STEP_MAX; step++) {
    const line = script[at++];
    if (!line || typeof line !== 'object' || typeof line.여기 === 'string' || !shown(line)) continue;
    if (line.이름앎 && scene.reveal) {
      cast[line.이름앎] = scene.reveal;
      continue;
    }
    if (line.지어부르기 === 'namekeeper') {
      // 마을에서 지은 이름은 바뀌지 않는다. 처음 적을 때는 건너뛰어도 바로 다음 부름을 듣는다.
      if (o.late && scene.again) continue;
      given = await chooseName(screen, o.place);
      if (o.late) skipping = false;
      if (!o.alive()) return null;
      picks.이름지기 = given;
      memory.지은이름 = given ? '있음' : '없음';
      cast.namekeeper = given ? `이름지기 ${given}` : '이름지기';
      continue;
    }
    if (Array.isArray(line.고르기)) {
      const options = line.고르기.filter((option) => option && typeof option.글 === 'string' && shown(option));
      if (!options.length) continue;
      const lasting = options.some((option) => option.적기 || option.다음);
      if (skipping && !lasting) continue;
      const asked = choose(options, lasting);
      const picked = lasting ? await asked : await orSkip(asked);
      if (!o.alive()) return null;
      if (!picked) {
        screen.choices.replaceChildren();
        o.place();
        continue;
      }
      const kept = picked.적기 ? pair(picked.적기) : null;
      if (kept) picks[kept[0]] = memory[kept[0]] = kept[1];
      screen.panel.classList.remove('hs-aside');
      screen.setMood(null);
      screen.put(o.me, text(picked.글), true);
      screen.focus();
      o.place();
      if (!skipping) await sleep(o.brisk ? BRISK_MINE_MS : MINE_MS);
      if (!o.alive()) return null;
      for (const reply of picked.답 ?? []) {
        if (reply && shown(reply) && !(await say(reply))) return null;
      }
      if (picked.다음) at = labels.get(picked.다음) ?? script.length;
      continue;
    }
    if (typeof line.배경 === 'string') {
      setBackdrop(line.배경);
      // 자리를 옮겼으니 앞에서 말하던 사람은 다음 말까지 물러난다
      if (o.late && !duo) {
        speaker = '';
        screen.setPortrait(undefined);
      }
      continue;
    }
    if (typeof line.짝그림 === 'string') {
      if (!duo) continue;
      await duo.joint();
      if (!o.alive()) return null;
      continue;
    }
    if (typeof line.합류그림 === 'string') {
      if (!scene.join) continue;
      await (await import('./joinArt')).showJoin(box, scene.join);
      if (!o.alive()) return null;
      continue;
    }
    if (typeof line.다음 === 'string' && line.글 === undefined && line.지문 === undefined) {
      at = labels.get(line.다음) ?? script.length;
      continue;
    }
    if (!(await say(line))) return null;
  }
  screen.panel.classList.remove('hs-aside');
  if (o.brisk) screen.setBrisk(false);
  if (canSkip) screen.setSkip(null);
  return picks;
}

/** 결과 한 줄(지문 모양)을 보이고 눌러 넘기기를 기다린다 */
export async function heartNote(screen: VnScreen, value: string, alive: () => boolean) {
  screen.setMood(null);
  screen.panel.classList.add('hs-aside');
  screen.put('', value, false, 'replace');
  await screen.read();
  if (alive()) await screen.next();
  screen.panel.classList.remove('hs-aside');
}

export interface HeartReplayOptions extends Omit<HeartPlayOptions, 'alive' | 'place' | 'slot'> {
  slot: HeartSlot;
  /** 일러스트가 없을 때 세울 도트 그림 */
  dot?: VnDot | null;
  backdrop?: string;
  tint?: string;
  /** 뒤에 깔 게임 화면 한 장(vnScreen.ts still) */
  still?: () => Promise<HTMLCanvasElement | null>;
  cover?: (on: boolean) => void;
  closed?: (picks: Record<string, string> | null) => void;
}

/** 도감의 다시 보기와 원정 이야기. 대본 진행은 같고, 다 읽었을 때 고른 말만 돌려준다. */
export function openHeartReplay(root: HTMLElement, scene: HeartScene, o: HeartReplayOptions) {
  const before = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  let finished: Record<string, string> | null = null;
  const shell = o.camp ? tripShell(root, scene.title, { cover: o.cover }) : null;
  const modal = shell?.modal ?? new Modal(root, 'vn-talk hs-replay', scene.title);
  let box = modal.box;
  if (shell) {
    // 안쪽만 쉼터로 하고 바깥의 기록·닫기는 원정의 붓 단추를 남긴다.
    shell.root.host.classList.add('calm');
    const style = document.createElement('style');
    style.textContent = storyStyle;
    const app = document.createElement('div');
    app.id = 'app';
    app.dataset.at = 'camp';
    const main = element('', app, 'main');
    main.id = 'screen';
    box = element(`talk one hs-replay${o.late ? ' hs-late' : ''}`, main, 'section');
    shell.root.append(style, app);
  } else box.parentElement!.classList.add('vn-talk-layer');
  const camp = shell ? { logButton: shell.button('기록', '기록'), skipButton: o.skip ? shell.button('건너뛰기', '건너뛰기') : undefined } : null;
  const screen = createVnScreen(root, box, {
    dot: o.dot,
    backdrop: o.backdrop,
    tint: o.tint,
    portrait: o.late || (shell && duoOf(scene.script)) ? undefined : o.portraitOf(scene.npc),
    ...(camp ? { camp } : { cover: o.cover, still: o.still }),
    close: () => modal.close(),
    alive: () => modal.isOpen,
  });
  // 평소 대화처럼 휴대폰 자판이 올라온 동안 보이는 높이를 쓴다.
  const view = scene.script.some((line) => line?.지어부르기) ? window.visualViewport : null;
  const place = () => {
    if (o.late && camp?.skipButton) camp.skipButton.hidden = !!box.querySelector('.hs-name, .hs-kept');
    const keyboard = view && window.innerHeight - view.height * view.scale > 120 && box.querySelector('.hs-name input:focus');
    screen.place(view && keyboard ? { top: view.offsetTop, height: view.height } : null);
  };
  place();
  window.addEventListener('resize', place);
  view?.addEventListener('resize', place);
  view?.addEventListener('scroll', place);
  screen.focus();
  (shell ?? modal).whenClosed(() => {
    window.removeEventListener('resize', place);
    view?.removeEventListener('resize', place);
    view?.removeEventListener('scroll', place);
    screen.destroy();
    if (before?.isConnected) before.focus({ preventScroll: true });
    o.closed?.(finished);
  });
  void playHeartScene(screen, box, scene, { ...o, alive: () => modal.isOpen, place }).then((picks) => {
    if (picks && modal.isOpen) {
      finished = picks;
      modal.close();
    }
  });
  return modal;
}
