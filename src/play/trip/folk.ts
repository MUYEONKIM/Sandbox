/**
 * 지역에서 만난 열네 사람의 기술(2026-12-29). 차례는 <사람>_1부터 _9(필살기)까지이고 하나마다 '붓 표식:장면'이다.
 * own은 제 그림(marks-folk.webp, 칸은 art.ts의 own)이고, 나머지 표식은 art.ts의 icons와 more에서 빌린다. 장면과 소리는 scenes.ts와 sound/catalog.ts에서 하는 일이 닮은 것을 빌린다.
 */
const FOLK: Readonly<Record<string, string>> = {
  shepherd: 'own:cut own:chart stand:stand m_boss:hammer own:pick avalanche:gale boots:aid own:stand own:gale',
  trapper: 'own:pick own:rope knot:bloom own:pick rope:rope leap:cup care:aid own:rope own:rope',
  lamplighter: 'flame:flame own:lantern m_rest:aid breathe:flame own:flame bellows:cup windcoat:stand melt:pour own:lantern',
  watcher: 'own:point own:point own:stand point:point own:point own:pick bellows:cup own:point own:meteor',
  mirrorkeeper: 'ray:ray counter:stand lens:stand own:ray own:cut gather:ray coat:aid own:ray own:meteor',
  rosekeeper: 'own:point own:bloom own:aid own:cut own:flurry own:aid own:stand own:gale own:bloom',
  ringsmith: 'own:point own:chart own:anvil delay:rope own:cut own:forge temper:stand guide:point chart:meteor',
  duneguide: 'own:cut aid:bloom own:aid avalanche:gale leap:gale halo:cut shot:cup m_event:hammer own:lantern',
  cavepainter: 'own:cut own:cut own:stand own:chart own:flame summon:gale own:aid own:point own:hammer',
  letterdiver: 'dose:dose sample:pour rope:aid own:gale hook:pick own:cup own:stand leap:hammer own:gale',
  eggkeeper: 'm_hard:cut own:point own:stand own:chart parry:flurry own:hammer weapon:stand own:pick leap:hammer',
  glassblower: 'own:flame own:flame temper:stand own:forge own:hammer own:anvil breathe:stand own:dose own:flame',
  gatekeeper: 'own:cut own:hammer stand:stand lock:hammer own:flame own:aid own:aid own:pick own:forge',
  namekeeper: 'own:point own:cup own:aid own:cut own:point own:anvil own:aid own:cut own:lantern',
};
const listOf = (at: number) => new Map<string, string>(Object.entries(FOLK).flatMap(([who, row]) => row.split(' ').map((one, i) => [`${who}_${i + 1}`, one.split(':')[at]] as const)));
const MARKS = listOf(0);
const SCENES = listOf(1);
export const folkMark = (id: string) => {
  const mark = MARKS.get(id) ?? id;
  return mark === 'own' ? id : mark;
};
export const folkScene = (id: string) => SCENES.get(id);
