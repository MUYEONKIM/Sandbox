import { assetUrl } from '../assetUrl';
import type { NpcTalkPortrait } from '../ui/npcTalk';
import { isHillNpc } from './hillNpcs';

/**
 * 대화창 얼굴 일러스트(2026-12-20 사용자 "마을 npc들 대화 얼굴 일러스트. 고퀄리티 일러스트로 바꿔줘. 잘생기고 예쁜 모습으로",
 * "현재 도트 캐릭터 풍이 아닌, 예쁜 고퀄리티 미소년, 미소녀와 같은 일러스트로 한다"). 마을에 서 있는 캐릭터는 도트 그대로다.
 * - 그림: public/sprites/npc-talk/<서버 id>.webp, 한 사람에 한 장(배경 투명, 머리 위 여유부터 허벅지까지, 5:13, 머리 크기와 자리를 모두 같게 자름: 400×1040, 미연시 화풍 견본은 500×1300). 자리와 크기는 ui/vnScreen.ts.
 * - 게임을 켤 때 읽지 않는다. 말을 걸 만한 거리에 들어왔거나 그 NPC를 눌렀거나 대화창을 열 때 그 사람 것만 읽고, 접속한 동안 둔다.
 * - 읽는 동안이나 읽지 못하면 지금 도트 그림(npcFace.ts)을 보인다. 다음에 열 때 다시 읽는다.
 */
const PORTRAITS: ReadonlySet<string> = new Set([
  ...Array.from({ length: 13 }, (_, i) => `resident_${String(i + 1).padStart(2, '0')}`),
  'shopkeeper', 'smith', 'apprentice', 'labor', 'coop', 'clerk', 'dealer-ladder', 'dealer-oddeven', 'host-snail', 'barista', 'doctor',
]);

/**
 * 표정 조각이 있는 NPC(2026-12-24 미연시 화풍 견본 넷). 조각 시트는 public/sprites/npc-talk/mood/<서버 id>.webp이고 얼굴 자리(vnScreen.ts MOOD_BOX)의
 * 그림 셋(웃음, 설렘, 시무룩)을 가로로 이은 것이다. 연애 상대가 아닌 인물(대장장이)은 설렘 자리에 흐뭇한 표정이 그려져 있다.
 * 일러스트를 세운 뒤에 읽어 두고(대화창이 부름), 여기에 없는 NPC는 일러스트 한 장 그대로다.
 */
const MOODS: ReadonlySet<string> = new Set(['resident_07', 'resident_08', 'barista', 'smith']);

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
    image.src = assetUrl(`sprites/npc-talk/mood/${id}.webp`);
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
  if (!PORTRAITS.has(id) && !isHillNpc(id)) return undefined;
  const known = entries.get(id);
  if (known) return known;
  const image = new Image();
  image.src = assetUrl(`sprites/npc-talk/${id}.webp`);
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
    moods: MOODS.has(id) ? () => moodSheet(id) : undefined,
  };
  entries.set(id, entry);
  return entry;
}
