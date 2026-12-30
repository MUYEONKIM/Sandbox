import { supabase } from './supabase';

/**
 * 설렘 표정을 쓰는 NPC(2026-12-25). DB의 content_npcs.romance가 true인 NPC만이다(SQL 20261225600000_vn_talk.sql).
 * 한 세션에 한 번 읽고, 읽기 전이거나 읽지 못하면(칸이 아직 없을 때도) 아무도 없는 것으로 쳐서 설렘 대신 웃음을 쓴다.
 * PLEASED는 그 자리에 흐뭇한 얼굴을 그린 조연 열 명이다(표정 시트의 둘째 칸, npcPortrait.ts).
 */
const PLEASED = new Set(['smith', 'resident_01', 'resident_02', 'resident_12', 'resident_14', 'resident_15', 'resident_18', 'resident_21', 'shopkeeper', 'coop', 'lightkeeper', 'herbalist', 'ferryman', 'excavator', 'cornershop', 'giftclerk', 'boatclerk', 'painter', 'deckguide', 'kiosk', 'elder', 'postman', 'stationlow', 'stationup',
  'cafeclerk', 'arcadeowner', 'photographer', 'wearclerk', 'musicteacher', 'librarian', 'stationer', 'snackowner', 'tavernkeeper', 'runner', 'ticketclerk', 'rivercafe', 'angler', 'walker', 'shoeshiner', 'florist', 'busker', 'balloonseller',
  'greengrocer', 'fishmonger', 'noodlecook', 'pantrykeeper', 'potter', 'carouselkeeper', 'wheelkeeper', 'fairsnack', 'fairticket', 'citylibrarian', 'galleryguide', 'violinist', 'bookcart', 'laundrykeeper', 'bookshopkeeper', 'villakeeper', 'busdriver', 'porter', 'infoclerk', 'stationkiosk',
  'pojangkeeper', 'cottoncandy', 'chef']);

let romance: ReadonlySet<string> | null = null;
let pending: Promise<void> | null = null;

/** 접속 뒤 만난 손님은 앞서 받아 둔 명단에 없다. 대사와 함께 새로 확인한 값을 우선한다. */
const known = new Map<string, boolean>();

export function rememberRomance(id: string, enabled: boolean) {
  known.set(id, enabled);
}

function load() {
  if (romance || pending) return;
  pending = (async () => {
    try {
      const { data, error } = await supabase.from('content_npcs').select('id').eq('romance', true);
      if (!error && data) romance = new Set((data as { id: string }[]).map((row) => row.id));
    } catch {
      // 다음에 말을 걸 때 다시 읽는다
    }
    pending = null;
  })();
}

/** 대화창에 넘기는 물음: 이 NPC에게 표정 시트의 둘째 칸(설렘이나 흐뭇함)을 써도 되는가 */
export function fondOf(id: string): () => boolean {
  if (!known.has(id)) load();
  return () => PLEASED.has(id) || (known.get(id) ?? romance?.has(id) ?? false);
}
