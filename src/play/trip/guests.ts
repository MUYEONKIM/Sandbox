import { TRIP_ART as Art } from './art';

/**
 * 랜드마크의 손님의 기술(2026-12-29). 차례는 <사람>_1부터 _9(필살기)까지다. 표식은 모두 제 그림(marks-guests.webp, marks-next7.webp)이고, 여기에는 기술마다의 장면만 적는다.
 * gs_로 시작하는 것은 제 장면(guestScenes.ts)이고, 나머지는 하는 일이 닮은 것(scenes.ts)을 사람마다의 색으로 물들여 빌린다. 빗금 뒤는 다른 모습일 때의 장면이다.
 */
const SCENES: Readonly<Record<string, string>> = {
  visitor_07: 'g7_scoop g7_sack g7_stand g7_gale g7_mill g7_sack g7_stand g7_axle g7_hill',
  visitor_08: 'g7_pod g7_seed g7_leaf g7_gs_geyser g7_rope g7_seed g7_stand g7_jar g7_spring',
  visitor_09: 'g7_gull g7_gull g7_stand g7_ray g7_rope g7_gale g7_aid g7_reef g7_beacon',
  visitor_10: 'g7_thread g7_star g7_stand g7_pour g7_point g7_star g7_stand g7_ring g7_galaxy',
  visitor_11: 'g7_key g7_cups g7_tray g7_key g7_cups g7_chair g7_stand g7_ray g7_organ',
  visitor_12: 'g7_staff g7_grab g7_rib g7_gs_geyser g7_print g7_grab g7_stand g7_print g7_giant',
  visitor_13: 'g7_push g7_hold g7_stand g7_arrow g7_arrow g7_hold g7_mitten g7_roof g7_moonbow',
  visitor_01: 'gs_blade gs_echo stand gs_shards gs_blade gs_echo stand gs_blade gs_faces',
  visitor_02: 'gs_broom gs_bell stand gs_broom ray aid stand rope gs_tower',
  visitor_03: 'gs_lantern gs_again stand gale gs_lantern gs_again aid gs_train gs_arrive',
  visitor_04: 'gs_cannon gs_aim stand gs_cannon flurry chart stand gs_cannon gs_ship',
  visitor_05: 'gs_spade gs_well stand gs_geyser gs_spade aid stand gs_geyser gs_crown',
  visitor_06: 'cut/gs_claw aid/gs_breath stand/stand aid/rope pick chart stand gs_breath gs_wings',
};
const BY_SKILL = new Map<string, string[]>(Object.entries(SCENES).flatMap(([who, row]) => row.split(' ').map((s, i) => [`${who}_${i + 1}`, s.split('/')] as const)));
/** 그 기술의 장면. 손님의 기술이 아니면 undefined */
export const guestScene = (skill: string, other = false) => {
  const one = BY_SKILL.get(skill);
  return one && (other ? one[1] ?? one[0] : one[0]);
};
export const isGuest = (id: string) => Art.guests.includes(id);
/** marks-guests.webp(12×6)의 칸. d가 붙은 넷은 다른 모습의 표식이다. 손님의 기술이 아니면 -1 */
export const guestMark = (skill: string) => {
  if (skill in Art.guestSigns) return Art.guestSigns[skill];
  const cut = skill.lastIndexOf('_');
  const at = Art.guests.indexOf(skill.slice(0, cut));
  const n = +skill.slice(cut + 1);
  if (at < 0 || n < 1 || n > 9 || !Number.isInteger(n)) return -1;
  return (at === 12 ? 60 : (at % 6) * 9) + n - 1;
};
