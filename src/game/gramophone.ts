import { sound } from '../sound/engine';
import type { BgmKey } from '../sound/catalog';
import { openPickList } from './cityTransit';

/** 음반 가게의 축음기(2026-12-30): 게임에 있는 맵 곡 가운데 하나를 골라 튼다. 가게를 나가면 원래 맵 곡으로 돌아간다. */
const TUNES: readonly (readonly [BgmKey, string])[] = [
  ['indoor', '건물 안'],
  ['village_day', '시작마을의 낮'],
  ['village_night', '시작마을의 밤'],
  ['fields', '들판'],
  ['casino', '도박장'],
  ['adv_gate', '모험 야영지'],
  ['adv_sky', '하늘 지역'],
  ['adv_deep', '깊은 지역'],
  ['trip_plain', '원정 평원'],
  ['trip_marsh', '원정 늪'],
  ['trip_forest', '원정 숲'],
  ['trip_cliff', '원정 절벽'],
  ['trip_prism', '원정 무지개 땅'],
  ['trip_cloud', '원정 구름'],
  ['trip_star', '원정 별바다'],
  ['trip_cave', '원정 동굴'],
  ['trip_dune', '원정 사막'],
  ['trip_camp', '원정 쉼터'],
];

let playing: BgmKey | null = null;
let picker: ReturnType<typeof openPickList> | undefined;

export function openGramophone() {
  picker?.close();
  picker = openPickList(
    document.getElementById('hud')!,
    '축음기',
    TUNES.map(([key, label]) => ({ label, here: key === (playing ?? 'indoor') })),
    (i) => {
      const [key] = TUNES[i];
      playing = key === 'indoor' ? null : key;
      sound.overlay(playing, 1.2);
    },
  ).whenClosed(() => { picker = undefined; });
}

export function stopGramophone() {
  picker?.close();
  if (!playing) return;
  playing = null;
  sound.overlay(null);
}
