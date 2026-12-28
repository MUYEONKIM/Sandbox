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
    vulture: [640, 625, 0.96],
    harpy: [640, 572, 0.92],
    bats: [640, 566, 0.84],
    ram: [640, 623, 0.92],
    golem: [640, 584, 1.02],
    centipede: [631, 640, 0.98],
    gargoyle: [640, 636, 1],
    raider: [640, 624, 0.88],
    gunner: [576, 640, 0.94],
    harpyqueen: [627, 640, 1.12],
    sentinel: [640, 634, 1.16],
    griffin: [1200, 793, 1.3],
    windcaller: [521, 640, 1.02],
    prismslime: [640, 622, 0.74],
    scorpion: [633, 640, 0.94],
    mantis: [553, 640, 0.98],
    mirrorwraith: [534, 640, 0.96],
    duelist: [640, 602, 0.96],
    lightserpent: [583, 640, 0.94],
    lampbearer: [593, 640, 1],
    prismist: [495, 640, 1.02],
    gazer: [543, 640, 0.94],
    porcupine: [640, 637, 0.92],
    colossus: [618, 640, 1.16],
    mirrorwitch: [501, 640, 1.12],
    qilin: [1200, 809, 1.3],
    stormmass: [640, 617, 0.98],
    skyray: [640, 512, 0.92],
    boltjelly: [578, 640, 0.96],
    cloudeel: [612, 640, 0.94],
    topiary: [640, 626, 0.96],
    gardener: [425, 640, 1.02],
    weeper: [415, 640, 1.04],
    rainpriest: [525, 640, 1.04],
    lancer: [613, 640, 1.04],
    drummer: [575, 640, 1],
    stormgiant: [535, 640, 1.2],
    chimera: [640, 635, 1.12],
    leviathan: [1200, 790, 1.3],
    gnawer: [640, 496, 0.8],
    panther: [639, 640, 0.9],
    domecrab: [616, 640, 1],
    ringeye: [561, 640, 0.94],
    diver: [583, 640, 1.02],
    hourkeeper: [422, 640, 1],
    starcaller: [627, 640, 1.04],
    moonhare: [541, 640, 1.06],
    weigher: [634, 640, 1.04],
    cometbird: [640, 635, 0.94],
    armillar: [548, 640, 1.18],
    gemini: [552, 640, 1.12],
    centaur: [1200, 810, 1.3],
    olm: [640, 633, 0.94],
    cricket: [640, 634, 0.96],
    whipspider: [640, 530, 0.92],
    starmole: [640, 611, 0.96],
    tortoise: [639, 640, 1.02],
    wormveil: [546, 640, 1],
    aurochs: [640, 580, 1.04],
    clayman: [614, 640, 1.04],
    torchman: [427, 640, 0.98],
    chanter: [483, 640, 1.02],
    sabertooth: [640, 598, 1.14],
    bigshadow: [553, 640, 1.2],
    mammoth: [1200, 825, 1.3],
  } as Record<string, [number, number, number]>,
  /** 물에 잠겼을 때 물 위로 남는 높이(그림 높이의 비율, 눈까지) */
  peek: { leech: 0.3, snake: 0.37, drowned: 0.22, banshee: 0.26 } as Record<string, number>,
  /** 떠 있는 적과 그 높이(그림 높이의 비율) */
  hover: { swarm: 0.16, moth: 0.2, skyray: 0.17, boltjelly: 0.13, cloudeel: 0.1, ringeye: 0.1, armillar: 0.06, cometbird: 0.17, wormveil: 0.1 } as Record<string, number>,
  /** 머리 하나가 처지는 그림: 잘라 돌릴 자리(그림의 백분율), 도는 가운데, 각도 */
  droop: { hydra: { cut: [[0, 13], [31, 13], [35.5, 17.5], [36.5, 20.5], [39, 25], [40, 30], [36, 34.5], [33, 38.5], [28, 38.5], [22, 35], [14, 47], [0, 47]], at: [32, 37], turn: -34 } } as Record<string, { cut: [number, number][]; at: [number, number]; turn: number }>,
  /** 거미줄, 덩굴, 가시 조각(fx-wood.webp, snare.webp, briar.webp)을 쓰는 적. 이 적이 있는 전투에서만 그 그림을 받는다 */
  wood: ['spider', 'wolf', 'bear', 'moth', 'snapper', 'owl', 'puppet', 'stag', 'shaman', 'sprout', 'broodmother', 'warden', 'treant'],
  /** 깃털, 바람, 돌 조각(fx-cliff.webp)을 쓰는 적. 이 적이 있는 전투에서만 그 그림을 받는다 */
  cliff: ['vulture', 'harpy', 'bats', 'ram', 'golem', 'centipede', 'gargoyle', 'raider', 'gunner', 'windcaller', 'harpyqueen', 'sentinel', 'griffin'],
  /** 유리와 빛 조각(fx-prism.webp)을 쓰는 적. 이 적이 있는 전투에서만 그 그림을 받는다 */
  prism: ['prismslime', 'scorpion', 'mantis', 'mirrorwraith', 'duelist', 'lightserpent', 'lampbearer', 'prismist', 'gazer', 'porcupine', 'colossus', 'mirrorwitch', 'qilin'],
  /** 번개와 구름 조각(fx-cloud.webp)을 쓰는 적. 이 적이 있는 전투에서만 그 그림을 받는다 */
  cloud: ['stormmass', 'skyray', 'boltjelly', 'cloudeel', 'topiary', 'gardener', 'weeper', 'rainpriest', 'lancer', 'drummer', 'stormgiant', 'chimera', 'leviathan'],
  /** 별빛과 톱니 조각(fx-star.webp)을 쓰는 적. 이 적이 있는 전투에서만 그 그림을 받는다 */
  star: ['gnawer', 'panther', 'domecrab', 'ringeye', 'diver', 'hourkeeper', 'starcaller', 'moonhare', 'weigher', 'cometbird', 'armillar', 'gemini', 'centaur'],
  /** 돌과 물감 조각(fx-cave.webp)을 쓰는 적. 이 적이 있는 전투에서만 그 그림을 받는다 */
  cave: ['olm', 'cricket', 'whipspider', 'starmole', 'tortoise', 'wormveil', 'aurochs', 'clayman', 'torchman', 'chanter', 'sabertooth', 'bigshadow', 'mammoth'],
  /** 벽화의 짐승: 맞으면 돌 조각과 물감 가루가 떨어지고, 쓰러지면 벽에서 떨어지듯 깨진다 */
  painted: ['aurochs', 'sabertooth', 'mammoth'],
  /** 머리와 코와 엄니가 따로 뜬 군주(<적>-body, -head)와 몸의 금에서 새는 빛(-glow): 도는 목, 두 엄니의 끝, 든 앞발(그림의 백분율) */
  tusked: { mammoth: { neck: [51, 27], tips: [[14, 27], [52, 31]], foot: [64, 82] } } as Record<string, { neck: [number, number]; tips: [number, number][]; foot: [number, number] }>,
  /** 활을 당긴 군주: 옆구리의 별들(그림의 백분율, 꺼지는 차례)과 갈라진 짧은 선, 화살을 쥔 손과 화살 끝, 활의 위아래 끝. 망토와 꼬리는 따로 뜬 그림(<적>-cape, -tail, -body)이라 at을 가운데로 조금씩 눕는다 */
  archer: { centaur: { flank: [[57.4, 66.2], [59.7, 61.8], [63.5, 60.9], [64.3, 61.8], [69.2, 58.2], [71.8, 52.2], [75.7, 56.2], [75.1, 58.8], [74.1, 61.4], [75.2, 64.3], [74.4, 67.5], [75.6, 69.4]], twigs: [[[59.7, 61.8], [58.5, 58.8]], [[63.5, 60.9], [65, 56.1]]], hand: [50.6, 23.1], tip: [1.6, 34.7], bow: [[31.2, 3.4], [30.2, 57.6]], cape: [61.1, 29.3], tail: [78.2, 47.9] } } as Record<string, { flank: [number, number][]; twigs: [number, number][][]; hand: [number, number]; tip: [number, number]; bow: [number, number][]; cape: [number, number]; tail: [number, number] }>,
  /** 등의 판 사이의 빛(그림의 백분율, 꼬리부터 켜지는 차례)과 그 빛이 모이는 입. 이 표에 있는 군주는 공중에서 물결치고, 그림 높이의 lift만큼 떠 있다 */
  spine: { leviathan: { lights: [[57, 84], [42.3, 88], [34, 69.4], [40, 64], [47.3, 56.6], [59.3, 58], [60.2, 50.6], [57, 41.8], [50.8, 36.7]], maw: [23.5, 55], lift: 0.06 } } as Record<string, { lights: [number, number][]; maw: [number, number]; lift: number }>,
  /** 몸의 전기 여섯 줄과 등의 빛(volt-*.webp): 몸 위의 자리와 크기, 장의 크기와 자리(모두 백분율) */
  veins: {
    stormmass: [[46.56, 12.97, 22.5, 10.7, 361.11, 554.55, 0.0, 0.0], [2.81, 58.67, 27.81, 28.85, 292.13, 205.62, 42.69, 0.0], [65.31, 56.73, 25.94, 31.77, 313.25, 186.73, 92.09, 0.0], [20.94, 36.63, 24.38, 12.8, 333.33, 463.29, 0.0, 68.99], [38.44, 59.97, 23.12, 16.53, 351.35, 358.82, 42.47, 75.0], [71.56, 26.58, 16.41, 27.23, 495.24, 217.86, 74.22, 100.0]],
    boltjelly: [[28.72, 19.06, 38.06, 11.25, 236.36, 462.5, 0.0, 0.0], [45.85, 39.06, 17.47, 20.0, 514.85, 260.16, 52.98, 0.0], [61.25, 19.69, 24.91, 12.03, 361.11, 432.47, 86.44, 0.0], [24.57, 32.03, 27.68, 11.72, 325.0, 444.0, 0.0, 50.39], [48.44, 21.09, 17.65, 31.72, 509.8, 164.04, 38.76, 100.0], [25.95, 17.5, 23.53, 17.81, 382.35, 292.11, 69.27, 59.36]],
    stormgiant: [[25.79, 48.44, 27.66, 18.28, 351.35, 310.26, 0.0, 0.0], [37.01, 5.78, 29.91, 18.91, 325.0, 300.0, 41.67, 0.0], [52.9, 25.94, 17.76, 28.12, 547.37, 201.67, 73.41, 0.0], [60.19, 61.56, 14.77, 30.63, 658.23, 185.2, 92.74, 0.0], [11.59, 16.56, 31.4, 18.44, 309.52, 307.63, 0.0, 80.82], [58.69, 43.44, 20.19, 25.78, 481.48, 220.0, 41.26, 100.0]],
    leviathan: [[6.5, 25.06, 15.33, 11.52, 282.61, 789.01, 0.0, 0.0], [69.08, 28.99, 18.08, 14.81, 239.63, 613.68, 61.39, 0.0], [38.08, 11.39, 18.75, 19.87, 231.11, 457.32, 0.0, 21.21], [21.17, 38.73, 18.0, 18.73, 240.74, 485.14, 74.67, 20.88], [42.83, 40.25, 14.33, 26.84, 302.33, 338.68, 0.0, 54.94], [54.17, 26.58, 18.0, 18.1, 240.74, 502.1, 57.24, 48.35], [52.5, 78.73, 8.67, 10.63, 500.0, 854.76, 94.23, 43.85], [38.5, 82.15, 7.67, 11.39, 565.22, 797.78, 0.0, 78.34], [30.75, 62.53, 8.0, 13.54, 541.67, 671.03, 22.17, 80.52], [36.42, 57.34, 9.25, 12.66, 468.47, 718.0, 46.94, 79.61], [44.0, 50.63, 6.33, 12.41, 684.21, 732.65, 68.69, 79.35], [55.83, 50.76, 6.67, 13.67, 650.0, 664.81, 87.05, 80.66], [57.25, 42.78, 5.33, 14.68, 812.5, 618.97, 0.0, 100.0], [53.33, 35.95, 7.42, 13.42, 584.27, 677.36, 15.31, 98.37], [46.0, 31.39, 8.83, 10.25, 490.57, 886.42, 37.92, 94.51]],
  } as Record<string, number[][]>,
  /** 뿔 끝의 일곱 빛(그림의 백분율, 켜지는 차례)과 딛고 선 발굽. 이 표에 있는 군주는 이 비율(너비)까지 화면 안에 든다 */
  horns: { qilin: { tips: [[75, 6], [68.5, 2.5], [5.6, 23], [78, 17.5], [0.8, 8.5], [4.6, 2], [61, 1.5]], brow: [27, 20], hooves: [[36, 97], [47, 93], [67.5, 95]], keep: 0.79 } } as Record<string, { tips: [number, number][]; brow: [number, number]; hooves: [number, number][]; keep: number }>,
  /** 나는 적(traits.fly)이 떠 있는 높이(그림 높이의 비율) */
  lift: { vulture: 0.17, harpy: 0.17, bats: 0.22, gargoyle: 0.15, harpyqueen: 0.1, griffin: 0.17 } as Record<string, number>,
  /** 땅에 떨어져 엎드린 그림(fell-*.webp)의 크기와, 떠 있는 그림의 너비에 견준 너비(머리와 몸통의 굵기가 같아 보이게) */
  prone: {
    griffin: [1100, 357, 1.07],
    harpyqueen: [800, 323, 1.2],
    harpy: [800, 271, 1.16],
    vulture: [800, 298, 1.24],
    gargoyle: [800, 232, 1.34],
    bats: [800, 316, 1.1],
  } as Record<string, [number, number, number]>,
  /** marks.webp(6×6)의 칸 */
  icons: {cut: 0, flurry: 1, stand: 2, pour: 3, shot: 4, cup: 5, hammer: 6, anvil: 7, forge: 8, point: 9, aid: 10, dose: 11, meteor: 12, ray: 13, chart: 14, pick: 15, gale: 16, rope: 17, pan: 18, flame: 19, meal: 20, whet: 21, lunch: 22, pack: 23, boots: 24, ember: 25, lens: 26, bell: 27, knot: 28, heart: 29, m_mid: 30, m_hard: 31, m_elite: 32, m_event: 33, m_rest: 34, m_boss: 35, m_easy: 30} as Record<string, number>,
  /** states.webp(5×6)의 칸: 상태와 할 일, 아이템 */
  states: { hit: 0, all: 1, big: 2, guard: 3, up: 4, burn: 5, brk: 6, mark: 7, weak: 8, heal: 9, boost: 10, cover: 11, energy: 12, salve: 13, candy: 14, poison: 15, dive: 16, sap: 17, mend: 18, cheer: 19, bind: 20, thorn: 21, call: 22, wind: 23, gale: 25, harden: 26, plume: 27, fall: 28, crack: 29 } as Record<string, number>,
  /** marks-prism.webp(4×2)의 칸: 겹빛이 있는 전투에서만 받는다. 사람의 빛 셋과 할 일, 미리 보기 */
  lights: { light0: 0, light1: 1, light2: 2, veil: 3, still: 4, split: 5, flash: 6, unveil: 7 } as Record<string, number>,
  /** marks-cloud.webp(4×2)의 칸: 낙뢰가 치는 전투에서만 받는다. 할 일(rain, drum, discharge), 번개와 젖음, 튕김, 김 */
  storms: { bolt: 0, rain: 1, drum: 2, discharge: 3, volt: 4, wet: 5, back: 6, steam: 7 } as Record<string, number>,
  /** marks-star.webp(4×2)의 칸: 별자리가 뜨는 전투에서만 받는다. 할 일(comet, rewind, hour), 켜진 별과 꺼진 별, 튼 별, 별빛, 멎은 톱니 */
  signs: { comet: 0, rewind: 1, hour: 2, lit: 3, unlit: 4, swerve: 5, needle: 6, jam: 7 } as Record<string, number>,
  /** marks-cave.webp(2×2)의 칸: 메아리가 울리는 전투에서만 받는다. 메아리, 되돌아온 메아리, 되풀이, 발 구르기 */
  echoes: { echo: 0, echoed: 1, twice: 2, stomp: 3 } as Record<string, number>,
  /** starfall.webp에서 머리의 한가운데(0~1)와, 꼬리를 눕히는 각도 */
  starfall: [0.257, 0.787, 14],
  /** marks-more.webp(6×9)의 칸: 새 기술(사람마다 한 줄), 도발과 반격 같은 새 상태, 장비의 자리와 할 일 */
  more: {
    parry: 0, push: 1, breathe: 2, bash: 3, clearway: 4, united: 5, steam: 6, orderup: 7, icecup: 8, tray: 9, groupcup: 10, closing: 11, ram: 12, spark: 13, clang: 14, temper: 15, bellows: 16, smash: 17,
    needle: 18, sample: 19, rounds: 20, wrap: 21, care: 22, surgery: 23, gather: 24, beam: 25, guide: 26, halo: 27, bird: 28, shower: 29, hawk: 30, hook: 31, snare: 32, windcoat: 33, leap: 34, avalanche: 35,
    sear: 36, chop: 37, simmer: 38, lid: 39, taste: 40, feast: 41, taunt: 42, counter: 43, delay: 44, summon: 45, drain: 46, convert: 47, weapon: 48, coat: 49, accessory: 50, lock: 51, melt: 52, lunchbox: 53,
  } as Record<string, number>,
  /** gear-32.png, gear-96.png(8×7)의 지역 차례. 지역마다 무기 둘, 옷 둘 */
  gear: ['plain', 'forest', 'marsh', 'cliff', 'prism', 'cloud', 'star', 'bone', 'cave', 'abyss', 'dragon', 'volcano', 'hell', 'castle'],
  /** 마을의 여섯: faces.webp(6×3)의 세로줄 차례 */
  crew: ['barista', 'smith', 'doctor', 'stargazer', 'explorer', 'chef'],
  /** 지역의 열넷: faces-folk.webp(14×3)의 세로줄 차례 */
  folk: ['shepherd', 'trapper', 'lamplighter', 'watcher', 'mirrorkeeper', 'rosekeeper', 'ringsmith', 'duneguide', 'cavepainter', 'letterdiver', 'eggkeeper', 'glassblower', 'gatekeeper', 'namekeeper'],
  /** 그림이 아직 없는 사람. 화면에는 이름만 나오고 파일도 부르지 않는다. <id>, mood-<id>, <id>-great, sit-<id>.webp와 faces-folk의 칸을 넣으면 여기서 지운다 */
  undrawn: ['shepherd', 'trapper', 'lamplighter', 'watcher', 'mirrorkeeper', 'rosekeeper', 'ringsmith', 'duneguide', 'cavepainter', 'letterdiver', 'eggkeeper', 'glassblower', 'gatekeeper', 'namekeeper'],
  /** seals.webp(3×2)의 칸: 등급의 봉인 */
  seals: ['R', 'SR', 'SSR', 'UR', 'UIR', 'SPR'],
  iconCols: 6,
  iconRows: 6,
  /** ink-fx.webp(3×3)의 칸 */
  fx: {slash: 0, fire: 1, star: 2, ice: 3, guard: 4, heal: 5, thud: 6, shatter: 7, claw: 8} as Record<string, number>,
};
