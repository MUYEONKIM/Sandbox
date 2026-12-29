import { assetUrl } from '../assetUrl';
import { kstHour, phaseOf } from './daylight';
import { DEFAULT_MAP, type MapId } from './maps';
import { SNOW_MAPS } from './xmas';
import { SNOW, XMAS } from './season';

/**
 * 대화창(미연시 화면, ui/vnScreen.ts) 뒤에 까는 장소 배경(2026-12-24). 그림은 public/sprites/talk-bg/<이름>.webp(1280×853)이고 말을 걸 때만 읽는다.
 * 그림이 없는 맵은 undefined라 대화창이 게임 화면을 어둡게 깐다.
 * - 건물 안(INDOOR): 시간대와 상관없이 한 장. 카페(아이티공간 1층)만 노을에 노을 드는 그림(cafe-evening)을 쓴다.
 * - 시작마을: 낮과 밤에 각각 평소, 크리스마스, 겨울 그림을 쓴다.
 * - 바깥 장소(PLACE): 한 장에 노을·새벽·저녁 색을 덮는다. 지금 눈이 쌓이는 맵(xmas.ts SNOW_MAPS)이고 눈 그림이 있으면(SNOWY) <이름>-snow를 쓴다.
 *   호숫가는 저녁에 밤 호수 그림(lake-night), 등대 곶은 새벽에 아침 그림(cape-morning), 하늘 섬은 노을과 저녁 그림(skyisle-dusk, skyisle-night), 캠프파이어는 늘 밤 그림이라 색을 덮지 않는다.
 * - 풀빛 언덕(GRASSY): 풀밭 언덕 그림(hill, 눈이 쌓이면 hill-snow). 사막, 화산, 바닷가 같은 맵은 그림이 생길 때까지 게임 화면을 깐다.
 * 시간대는 daylight.ts와 같은 구간이다.
 * 새 배경을 넣을 때: 그림을 그 폴더에 두고 건물 안이면 INDOOR, 바깥이면 PLACE에 맵을 더한다. 눈 그림도 그렸으면 SNOWY에 이름을 더한다.
 * 하트 이벤트처럼 장면이 그림을 직접 고를 때는 talkBackdropUrl(이름)을 쓴다(lake-night, lake-night-snow, kitchen, cafe-evening, smithy, cape-morning 등).
 */
const INDOOR: Partial<Record<MapId, string>> = {
  kitchen: 'kitchen',
  mart: 'shop',
  tower1: 'cafe',
  smithy: 'smithy',
  clinic: 'clinic',
  exchange: 'exchange',
  casino: 'casino',
  farmcoop: 'farmcoop',
  labor: 'labor',
};

/** 자기 그림이 있는 바깥 맵. 바람의 섬은 하늘에 뜬 섬이라 하늘 섬 그림을 같이 쓴다(제가 정한 것) */
const PLACE: Partial<Record<MapId, string>> = {
  cape: 'cape',
  hotspring: 'hotspring',
  glacier: 'glacier',
  skyisle: 'skyisle',
  windisle: 'skyisle',
  mushwood: 'mushwood',
  farm: 'farm',
  fishing: 'fishing',
  campfire: 'campfire',
};
/** 눈 쌓인 그림(<이름>-snow)이 따로 있는 것 */
const SNOWY = new Set(['hotspring', 'mushwood', 'farm', 'fishing']);
/** 그림이 원래 눈과 얼음이라 색을 옅게 덮는 것 */
const WHITE = new Set(['glacier']);

/** 풀밭 언덕 그림이 어울리는 언덕 맵(제가 정한 것) */
const GRASSY = new Set<MapId>(['backhill', 'lakeside', 'bamboo', 'oldtemple', 'skyfalls']);

/** 낮 그림 위에 덮는 색(daylight.ts LOOK과 같은 색, 그림이 이미 밝아 조금 옅게: 제가 정한 것) */
const TINT = {
  sunset: 'rgb(255 106 42 / 20%)',
  dawn: 'rgb(46 74 140 / 24%)',
  evening: 'rgb(10 16 48 / 46%)',
} as const;
/** 눈 그림 위에 덮는 색: 흰 눈이 탁해 보이지 않게 더 옅게(제가 정한 것) */
const SNOW_TINT = {
  sunset: 'rgb(255 122 60 / 13%)',
  dawn: 'rgb(46 74 140 / 17%)',
  evening: TINT.evening,
} as const;

const url = (name: string) => assetUrl(`sprites/talk-bg/${name}.webp`);

/** 이름으로 고른 배경 그림의 주소(장면이 장소를 정할 때) */
export const talkBackdropUrl = url;

export function townTalkBackdropName(base: 'town-day' | 'town-night') {
  if (!SNOW) return base;
  return XMAS ? `${base}-snow` : `${base}-winter`;
}

export function talkBackdrop(map: MapId): { backdrop?: string; tint?: string } {
  const phase = phaseOf(kstHour());
  const indoor = INDOOR[map];
  if (indoor) return { backdrop: url(indoor === 'cafe' && phase === 'sunset' ? 'cafe-evening' : indoor) };
  if (map === DEFAULT_MAP) {
    if (phase === 'evening') return { backdrop: url(townTalkBackdropName('town-night')) };
    return { backdrop: url(townTalkBackdropName('town-day')), tint: phase === 'morning' ? undefined : (SNOW ? SNOW_TINT : TINT)[phase] };
  }
  const snow = SNOW_MAPS.has(map);
  const place = PLACE[map];
  if (place === 'campfire') return { backdrop: url(place) };
  if (place === 'cape' && phase === 'dawn') return { backdrop: url('cape-morning') };
  if (map === 'lakeside' && phase === 'evening') return { backdrop: url(snow ? 'lake-night-snow' : 'lake-night') };
  if (place === 'skyisle' && (phase === 'evening' || phase === 'sunset')) return { backdrop: url(phase === 'evening' ? 'skyisle-night' : 'skyisle-dusk') };
  if (place) {
    const white = snow && SNOWY.has(place);
    return { backdrop: url(white ? `${place}-snow` : place), tint: phase === 'morning' ? undefined : (white || WHITE.has(place) ? SNOW_TINT : TINT)[phase] };
  }
  if (GRASSY.has(map)) return { backdrop: url(snow ? 'hill-snow' : 'hill'), tint: phase === 'morning' ? undefined : (snow ? SNOW_TINT : TINT)[phase] };
  return {};
}
