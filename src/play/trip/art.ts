/** 동료 원정의 그림 목록(public/sprites/trip/). foes: 너비, 높이, 화면에서의 크기 비율 */
export const TRIP_ART = {
  foes: {
    spear: [636, 640, 0.86],
    minotaur: [667, 1000, 1.3],
    rat: [570, 640, 0.74],
    dog: [640, 526, 0.66],
    slime: [640, 531, 0.66],
    archer: [600, 640, 0.78],
    boar: [640, 602, 0.8],
    scarecrow: [640, 636, 1],
    bandit: [624, 640, 0.92],
    knight: [444, 640, 1.12],
    chief: [610, 640, 1.08],
    leech: [613, 640, 0.7],
    swarm: [640, 608, 0.76],
    toad: [640, 580, 0.8],
    snake: [568, 640, 0.84],
    mossman: [391, 640, 1.02],
    lizard: [640, 615, 0.94],
    drowned: [345, 640, 0.88],
    fungus: [629, 640, 0.8],
    hag: [439, 640, 0.94],
    troll: [604, 640, 1.12],
    banshee: [374, 640, 1.1],
    hydra: [642, 1000, 1.3],
  } as Record<string, [number, number, number]>,
  /** marks.webp(6×6)의 칸 */
  icons: {cut: 0, flurry: 1, stand: 2, pour: 3, shot: 4, cup: 5, hammer: 6, anvil: 7, forge: 8, point: 9, aid: 10, dose: 11, meteor: 12, ray: 13, chart: 14, pick: 15, gale: 16, rope: 17, pan: 18, flame: 19, meal: 20, whet: 21, lunch: 22, pack: 23, boots: 24, ember: 25, lens: 26, bell: 27, knot: 28, heart: 29, m_mid: 30, m_hard: 31, m_elite: 32, m_event: 33, m_rest: 34, m_boss: 35, m_easy: 30} as Record<string, number>,
  /** states.webp(5×3)의 칸: 상태와 할 일, 아이템 */
  states: { hit: 0, all: 1, big: 2, guard: 3, up: 4, burn: 5, brk: 6, mark: 7, weak: 8, heal: 9, boost: 10, cover: 11, energy: 12, salve: 13, candy: 14 } as Record<string, number>,
  iconCols: 6,
  iconRows: 6,
  /** ink-fx.webp(3×3)의 칸 */
  fx: {slash: 0, fire: 1, star: 2, ice: 3, guard: 4, heal: 5, thud: 6, shatter: 7, claw: 8} as Record<string, number>,
};
