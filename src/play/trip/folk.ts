/**
 * 지역에서 만난 열네 사람의 기술(2026-12-29). 차례는 <사람>_1부터 _9(필살기)까지이고 하나마다 '붓 표식:장면'이다.
 * 표식은 art.ts의 icons와 more에서, 장면과 소리는 scenes.ts와 sound/catalog.ts에서 하는 일이 닮은 것을 빌린다. 제 그림이 생기면 앞의 이름만 바꾼다.
 */
const FOLK: Readonly<Record<string, string>> = {
  shepherd: 'push:cut taunt:chart stand:stand m_boss:hammer snare:pick avalanche:gale boots:aid counter:stand clearway:gale',
  trapper: 'halo:pick snare:rope knot:bloom hook:pick rope:rope leap:cup care:aid gather:rope pack:rope',
  lamplighter: 'flame:flame guide:lantern m_rest:aid breathe:flame ember:flame bellows:cup windcoat:stand melt:pour m_event:lantern',
  watcher: 'm_hard:point spark:point stand:stand point:point beam:point needle:pick bellows:cup hawk:point shower:meteor',
  mirrorkeeper: 'ray:ray counter:stand lens:stand halo:ray weapon:cut gather:ray coat:aid convert:ray spark:meteor',
  rosekeeper: 'needle:point sample:bloom lid:aid chop:cut parry:flurry heart:aid stand:stand clearway:gale care:bloom',
  ringsmith: 'accessory:point halo:chart forge:anvil delay:rope m_easy:cut clang:forge temper:stand guide:point chart:meteor',
  duneguide: 'bash:cut aid:bloom windcoat:aid avalanche:gale leap:gale halo:cut shot:cup m_event:hammer guide:lantern',
  cavepainter: 'needle:cut orderup:cut drain:stand m_boss:chart melt:flame summon:gale care:aid chart:point leap:hammer',
  letterdiver: 'dose:dose sample:pour rope:aid gale:gale hook:pick orderup:cup m_elite:stand leap:hammer icecup:gale',
  eggkeeper: 'm_hard:cut point:point care:stand hawk:chart parry:flurry stand:hammer weapon:stand beam:pick leap:hammer',
  glassblower: 'ember:flame bellows:flame temper:stand gather:forge hammer:hammer bash:anvil breathe:stand spark:dose smash:flame',
  gatekeeper: 'knot:cut delay:hammer stand:stand lock:hammer m_rest:flame care:aid bash:aid counter:pick clearway:forge',
  namekeeper: 'needle:point bell:cup lock:aid cut:cut guide:point orderup:anvil accessory:aid delay:cut closing:lantern',
};
const listOf = (at: number) => new Map<string, string>(Object.entries(FOLK).flatMap(([who, row]) => row.split(' ').map((one, i) => [`${who}_${i + 1}`, one.split(':')[at]] as const)));
const MARKS = listOf(0);
const SCENES = listOf(1);
export const folkMark = (id: string) => MARKS.get(id) ?? id;
export const folkScene = (id: string) => SCENES.get(id);
