import { assetUrl } from '../assetUrl';
import type { NpcTalkPortrait } from '../ui/npcTalk';
import { isHillNpc } from './hillNpcs';
import { sceneArt } from './sceneArt';
import { TRIP_ART } from '../play/trip/art';

/**
 * 대화창 얼굴 일러스트(2026-12-20 사용자 "마을 npc들 대화 얼굴 일러스트. 고퀄리티 일러스트로 바꿔줘. 잘생기고 예쁜 모습으로",
 * "현재 도트 캐릭터 풍이 아닌, 예쁜 고퀄리티 미소년, 미소녀와 같은 일러스트로 한다"). 마을에 서 있는 캐릭터는 도트 그대로다.
 * - 그림: public/sprites/npc-talk/<서버 id>.webp, 한 사람에 한 장(배경 투명, 머리 위 여유부터 허벅지까지, 720×1300, 턱 높이와 머리 크기를 모두 같게 자름). 2026-12-24에 서른두 명 모두 미연시 화풍으로 다시 그렸다. 자리와 크기는 ui/vnScreen.ts.
 * - 게임을 켤 때 읽지 않는다. 말을 걸 만한 거리에 들어왔거나 그 NPC를 눌렀거나 대화창을 열 때 그 사람 것만 읽고, 접속한 동안 둔다.
 * - 읽는 동안이나 읽지 못하면 지금 도트 그림(npcFace.ts)을 보인다. 다음에 열 때 다시 읽는다.
 */
const PORTRAITS: ReadonlySet<string> = new Set([
  ...Array.from({ length: 21 }, (_, i) => `resident_${String(i + 1).padStart(2, '0')}`),
  'shopkeeper', 'smith', 'apprentice', 'labor', 'coop', 'clerk', 'dealer-ladder', 'dealer-oddeven', 'host-snail', 'barista', 'doctor',
]);

/**
 * 표정 조각(2026-12-24): 그림이 있는 NPC는 모두 조각 시트가 있다. public/sprites/npc-talk/mood/<서버 id>.webp이고 얼굴 자리(vnScreen.ts MOOD_BOX)의
 * 그림 셋(웃음, 설렘, 시무룩)을 가로로 이은 것이다. 연애 상대가 아닌 인물은 설렘 자리에 흐뭇하거나 편안한 표정이 그려져 있고, 그 칸을 쓸지는 net/npcRomance.ts가 정한다.
 * 일러스트를 세운 뒤에 읽어 두고(대화창이 부름), 읽지 못하면 일러스트 한 장 그대로다.
 */
interface Entry {
  image: HTMLImageElement | null;
  load: Promise<HTMLImageElement | null>;
  moods?: () => Promise<HTMLImageElement | null>;
}
const entries = new Map<string, Entry>();
const moodSheets = new Map<string, Promise<HTMLImageElement | null>>();

function moodSheet(id: string) {
  let sheet = moodSheets.get(id);
  if (!sheet) {
    const image = new Image();
    image.src = assetUrl(`sprites/${id}.webp`);
    sheet = image.decode().then(
      () => image,
      () => {
        moodSheets.delete(id);
        return null;
      },
    );
    moodSheets.set(id, sheet);
  }
  return sheet;
}

/** 그 NPC(서버 id)의 일러스트를 읽는다. 그림이 없는 NPC면 undefined */
export function npcPortrait(id: string): NpcTalkPortrait | undefined {
  if (TRIP_ART.guests.includes(id) && !TRIP_ART.undrawn.includes(id)) return tripPortrait(id);
  if (!PORTRAITS.has(id) && !isHillNpc(id) && !sceneArt.has(`npc-talk/${id}`)) return undefined;
  const sheet = `npc-talk/mood/${id}`;
  return portrait(`npc-talk/${id}`, sceneArt.has(sheet) ? sheet : undefined);
}

/** 쉼터에서 쓰는 동료 그림과 표정. 마을에만 그림이 있는 사람은 그쪽에서 읽는다. */
export function storyPortrait(id: string): NpcTalkPortrait | undefined {
  if (TRIP_ART.undrawn.includes(id) || ![TRIP_ART.crew, TRIP_ART.folk, TRIP_ART.guests].some((list) => list.includes(id))) return npcPortrait(id);
  return tripPortrait(id);
}

/** 챕터의 이야기에서 말하는 사람. 말하는 적은 싸움의 그림을 쓴다 */
export function chapterPortrait(id: string): NpcTalkPortrait | undefined {
  const foe = id === 'lord' ? 'vampire' : id;
  return storyPortrait(id) ?? (foe in TRIP_ART.foes ? portrait(`trip/foe-${foe}`) : undefined);
}

function tripPortrait(id: string) {
  return portrait(`trip/${id}`, `trip/mood-${id}`);
}

function portrait(id: string, sheet?: string) {
  const known = entries.get(id);
  if (known) return known;
  const image = new Image();
  image.src = assetUrl(`sprites/${id}.webp`);
  const entry: Entry = {
    image: null,
    // 미리 풀어 두어 창에 넣을 때 멈추지 않게 한다
    load: image.decode().then(
      () => (entry.image = image),
      () => {
        entries.delete(id);
        return null;
      },
    ),
    moods: sheet ? () => moodSheet(sheet) : undefined,
  };
  entries.set(id, entry);
  return entry;
}
