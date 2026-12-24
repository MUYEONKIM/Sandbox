import { assetUrl } from '../assetUrl';
import { kstHour, phaseOf } from './daylight';
import { DEFAULT_MAP, type MapId } from './maps';
import { SNOW_MAPS } from './xmas';
import { XMAS } from './xmasFlag';

/**
 * 대화창(미연시 화면, ui/vnScreen.ts) 뒤에 까는 장소 배경(2026-12-24). 그림은 public/sprites/talk-bg/<이름>.webp(1280×853)이고 말을 걸 때만 읽는다.
 * 처음에는 넷: 시작마을 낮과 밤, 가게 안, 언덕. 그림이 없는 맵은 undefined라 대화창이 게임 화면을 어둡게 깐다.
 * 크리스마스(xmasFlag.ts XMAS)가 켜져 있으면 게임의 시작마을에 눈이 쌓이므로 시작마을은 눈 그림(town-day-snow, town-night-snow)을 쓴다. 끄면 예전 그림이다.
 * 언덕 그림은 풀밭 언덕이라 풀빛 맵(GRASSY)에만 쓴다. 그 가운데 지금 눈이 쌓이는 맵(xmas.ts SNOW_MAPS)은 눈 언덕 그림(hill-snow)을 쓴다. 빙하, 사막, 화산, 바닷가 같은 맵은 그림이 생길 때까지 게임 화면을 깐다.
 * 시간대(daylight.ts와 같은 구간)는 바깥 그림에만 쓴다: 시작마을은 저녁에 밤 그림, 노을과 새벽은 낮 그림에 색을 덮는다. 언덕은 한 장에 색만 덮는다.
 * 새 배경을 넣을 때: 그림을 그 폴더에 두고 아래 INDOOR에 맵을 더한다(바깥이면 talkBackdrop에 한 줄).
 */
const INDOOR: Partial<Record<MapId, string>> = {
  mart: 'shop',
  tower1: 'shop',
};

/** 풀밭 언덕 그림이 어울리는 언덕 맵(제가 정한 것) */
const GRASSY = new Set<MapId>(['backhill', 'lakeside', 'bamboo', 'oldtemple', 'windisle', 'skyfalls']);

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

export function talkBackdrop(map: MapId): { backdrop?: string; tint?: string } {
  const indoor = INDOOR[map];
  if (indoor) return { backdrop: url(indoor) };
  const phase = phaseOf(kstHour());
  if (map === DEFAULT_MAP) {
    const snow = XMAS ? '-snow' : '';
    if (phase === 'evening') return { backdrop: url(`town-night${snow}`) };
    return { backdrop: url(`town-day${snow}`), tint: phase === 'morning' ? undefined : (XMAS ? SNOW_TINT : TINT)[phase] };
  }
  if (GRASSY.has(map)) {
    const snow = SNOW_MAPS.has(map);
    return { backdrop: url(snow ? 'hill-snow' : 'hill'), tint: phase === 'morning' ? undefined : (snow ? SNOW_TINT : TINT)[phase] };
  }
  return {};
}
