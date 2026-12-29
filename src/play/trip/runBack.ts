import type { RunKind } from '../../net/run';

/** 갈림길의 지역마다의 배경: 전투(field), 강적(strong, 없으면 전투와 같다), 군주(lord), 쉼터의 창(camp). 낯선 곳은 전투와 같다 */
const LANDS: Readonly<Record<string, { field: string; strong?: string; lord: string; camp: string }>> = {
  plain: { field: 'bg-ruin', strong: 'bg-ruinwind', lord: 'bg-ruincourt', camp: 'bg-camp-ruin' },
  marsh: { field: 'bg-marsh', lord: 'bg-fen', camp: 'bg-camp-marsh' },
  forest: { field: 'bg-wood', lord: 'bg-grove', camp: 'bg-camp-forest' },
  cliff: { field: 'bg-crag', lord: 'bg-cragtop', camp: 'bg-camp-cliff' },
  prism: { field: 'bg-prism', lord: 'bg-altar', camp: 'bg-camp-prism' },
  cloud: { field: 'bg-cloud', lord: 'bg-crown', camp: 'bg-camp-cloud' },
  star: { field: 'bg-star', lord: 'bg-zenith', camp: 'bg-camp-star' },
  cave: { field: 'bg-cave', lord: 'bg-hall', camp: 'bg-camp-cave' },
  abyss: { field: 'bg-abyss', lord: 'bg-trench', camp: 'bg-camp-abyss' },
  hell: { field: 'bg-hell', lord: 'bg-court', camp: 'bg-camp-hell' },
  castle: { field: 'bg-castle', lord: 'bg-nightroom', camp: 'bg-camp-castle' },
  dragon: { field: 'bg-dragon', lord: 'bg-nest', camp: 'bg-camp-dragon' },
  volcano: { field: 'bg-volcano', lord: 'bg-crater', camp: 'bg-camp-volcano' },
  bone: { field: 'bg-bone', lord: 'bg-moon', camp: 'bg-camp-bone' },
};
/** 저녁인 평원의 맵 */
const DUSK = 'plainrun_dusk';

export function runBack(land: string, { kind, map }: { kind: RunKind; map?: string }): string {
  const { field, strong = field, lord, camp } = LANDS[land] ?? LANDS.plain;
  return kind === 'boss' ? lord : kind === 'rest' ? camp : kind === 'elite' || map === DUSK ? strong : field;
}

/** 낯선 곳마다의 그림(낯선 곳의 id) */
export const NOOK_BACKS: Readonly<Record<string, string>> = { pillar: 'nook-pillar', well: 'nook-well', thorn: 'nook-thorn', sunkboat: 'nook-boat', lampstone: 'nook-statue', sunkbell: 'nook-bell', webpack: 'nook-web', rootspring: 'nook-spring', vineshrine: 'nook-shrine', winch: 'nook-winch', oldnest: 'nook-nest', bellcairn: 'nook-bells', sundial: 'nook-sundial', glasstree: 'nook-glasstree', lostmirror: 'nook-mirror', cloudwell: 'nook-cloudwell', emptyswing: 'nook-emptyswing', opencage: 'nook-opencage', oldscope: 'nook-oldscope', fallenstar: 'nook-fallenstar', stardesk: 'nook-stardesk', handwall: 'nook-handwall', clearpool: 'nook-clearpool', nichelamp: 'nook-nichelamp', emptythrone: 'nook-emptythrone', letterbottles: 'nook-letterbottles', waterclock: 'nook-waterclock', blankbook: 'nook-blankbook', openshackle: 'nook-openshackle', offertable: 'nook-offertable', stoppedorgan: 'nook-stoppedorgan', rainwindow: 'nook-rainwindow', emptycoffin: 'nook-emptycoffin', buriedgate: 'nook-buriedgate', emptysaddle: 'nook-emptysaddle', singingbone: 'nook-singingbone', brokenlance: 'nook-brokenlance', emptyshell: 'nook-emptyshell', warmhollow: 'nook-warmhollow', glassflower: 'nook-glassflower', ashhut: 'nook-ashhut', obsidianchime: 'nook-obsidianchime' };
