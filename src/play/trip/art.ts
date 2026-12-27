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
    spider: [640, 578, 0.78],
    wolf: [640, 635, 0.86],
    bear: [640, 640, 1],
    moth: [640, 497, 0.78],
    snapper: [616, 640, 0.88],
    broodmother: [640, 615, 1.04],
    warden: [548, 640, 1.14],
    treant: [759, 1000, 1.3],
    owl: [640, 617, 0.86],
    puppet: [600, 640, 0.92],
    stag: [632, 640, 1.06],
    shaman: [496, 640, 1],
    sprout: [576, 640, 0.62],
  } as Record<string, [number, number, number]>,
  /** 물에 잠겼을 때 물 위로 남는 높이(그림 높이의 비율, 눈까지) */
  peek: { leech: 0.3, snake: 0.37, drowned: 0.22, banshee: 0.26 } as Record<string, number>,
  /** 떠 있는 적과 그 높이(그림 높이의 비율) */
  hover: { swarm: 0.16, moth: 0.2 } as Record<string, number>,
  /** 머리 하나가 처지는 그림: 잘라 돌릴 자리(그림의 백분율), 도는 가운데, 각도 */
  droop: { hydra: { cut: [[0, 13], [31, 13], [35.5, 17.5], [36.5, 20.5], [39, 25], [40, 30], [36, 34.5], [33, 38.5], [28, 38.5], [22, 35], [14, 47], [0, 47]], at: [32, 37], turn: -34 } } as Record<string, { cut: [number, number][]; at: [number, number]; turn: number }>,
  /** 거미줄, 덩굴, 가시 조각(fx-wood.webp, snare.webp, briar.webp)을 쓰는 적. 이 적이 있는 전투에서만 그 그림을 받는다 */
  wood: ['spider', 'wolf', 'bear', 'moth', 'snapper', 'owl', 'puppet', 'stag', 'shaman', 'sprout', 'broodmother', 'warden', 'treant'],
  /** marks.webp(6×6)의 칸 */
  icons: {cut: 0, flurry: 1, stand: 2, pour: 3, shot: 4, cup: 5, hammer: 6, anvil: 7, forge: 8, point: 9, aid: 10, dose: 11, meteor: 12, ray: 13, chart: 14, pick: 15, gale: 16, rope: 17, pan: 18, flame: 19, meal: 20, whet: 21, lunch: 22, pack: 23, boots: 24, ember: 25, lens: 26, bell: 27, knot: 28, heart: 29, m_mid: 30, m_hard: 31, m_elite: 32, m_event: 33, m_rest: 34, m_boss: 35, m_easy: 30} as Record<string, number>,
  /** states.webp(5×5)의 칸: 상태와 할 일, 아이템 */
  states: { hit: 0, all: 1, big: 2, guard: 3, up: 4, burn: 5, brk: 6, mark: 7, weak: 8, heal: 9, boost: 10, cover: 11, energy: 12, salve: 13, candy: 14, poison: 15, dive: 16, sap: 17, mend: 18, cheer: 19, bind: 20, thorn: 21, call: 22 } as Record<string, number>,
  iconCols: 6,
  iconRows: 6,
  /** ink-fx.webp(3×3)의 칸 */
  fx: {slash: 0, fire: 1, star: 2, ice: 3, guard: 4, heal: 5, thud: 6, shatter: 7, claw: 8} as Record<string, number>,
};
