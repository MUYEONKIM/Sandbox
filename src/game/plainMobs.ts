import Phaser from 'phaser';
import { galeClump } from '../art/outlandArt';
import { assetUrl } from '../assetUrl';
import { depthOf, gridToWorld, keepDepth } from '../iso';
import type { PlainPack, SpotKey } from '../net/plains';
import { sound } from '../sound/engine';
import { INK_FONT, inkFont } from '../play/trip/inkFont';
import type { HillSpots } from './hillMaps';
import type { Tile, World } from './world';

/**
 * 평원 맵 위의 몬스터(2026-12-27): 자리(HillMap.spots)마다 무리의 앞장 하나가 서고, 터의 몬스터는 1초에 한 칸씩 어슬렁거린다. 길목과 돌마당의 것은 제자리에서 숨만 쉰다.
 * 나에게만 보이는 것이라 자리는 이 화면이 정하고, 이겼는지와 다시 나오는 때는 서버가 정한다(net/plains.ts).
 * 물가의 터(lurk)의 무리는 물속에 있어 물결만 보인다. 두 칸 안으로 가면 솟아오르고, 1초 뒤에도 곁에 있으면 닿는다. 물러나면 다시 가라앉는다.
 * 도는 물 칸(round, 갈림길의 작은 맵)을 적은 물가의 무리는 잠긴 채 못가를 돈다. 곁에 가면 1초 뒤에 솟고, 솟기 전에 물결에 먼저 닿을 수 있다(caught).
 * 트인 터(hunt)의 무리는 어둠 속에 눈만 보인다. 다섯 칸 안으로 가면 모습을 드러내고 나보다 느린 걸음으로 쫓아오다가, 자리에서 멀어지거나 켜진 빛버섯(plainCaps.ts) 둘레로 들어가면 놓치고 돌아간다.
 * 하늘을 도는 무리(fly)는 땅에 그림자만 보인다. 몇 초마다 그림자가 한곳에 멈춰 짙어지고 거기 내려앉아 쉬다가 다시 뜬다. 앉아 있을 때만 닿고 나를 쫓지 않는다.
 * 내려앉을 칸을 정해 둔 무리(perch, 갈림길의 작은 맵)는 그 칸들에만, 내가 선 칸에도 내려앉는다. 먼저 와 서 있던 내 위로 내려앉으면(caught) 바로 닿는다.
 * 구름에 가린 무리(cover)는 윤곽만 비치는 먹구름 덩이로 정한 칸들을 돈다. 밖에서 걷어 내면(bare) 그동안 멈춰 서 있다.
 * 정한 칸들을 도는 무리(loop)는 쉬지 않고 같은 빠르기로 돈다. 지나온 자리(trail)를 밖에서 물어 꼬리를 그린다.
 * 솟는 바람(lift) 둘레에는 아무 몬스터도 들어오지 않는다.
 * 켜진 빛버섯 둘레에는 터의 몬스터가 들어오지 않고, 안에 있던 것은 걸어 나간다.
 * 가벼움: 어디로 갈지는 1초에 한 번만 정하고, 화면 밖이면 칸만 바꾸고 그리지 않는다. 서 있는 것은 자리와 깊이를 고치지 않는다.
 */

/** 한 걸음에 걸리는 때(ms)와 다음 걸음을 정하는 사이 */
const STEP_MS = 760;
const TURN_MS = 1000;
/** 이만큼(1초마다)은 걷지 않고 서 있는다 */
const REST_CHANCE = 0.22;
/** 그림이 이만큼 가까워지면 닿은 것(칸) */
const TOUCH = 0.58;
/** 이 높이부터 큰 것(강적, 군주)이고, 몸이 넓은 만큼 멀리서도 닿는다 */
const BIG_H = 90;
/** 강적이 이보다 낮은 장은 따로 적는다 */
const BIG_LOW: Partial<Record<Sheet, number>> = { 'field-abyss': 80, 'field-hell': 80, 'field-bone': 80, 'field-volcano': 80, 'field-castle': 80, 'field-dragon': 80 };
const TOUCH_BIG = 1.6;
const LORD_H = 130;
const TOUCH_LORD = 2.1;
/** 새로 나오는 자리는 나에게서 이만큼 떨어진 칸(칸) */
const CLEAR_OF_ME = 4;
const HOP = 5;
const BREATH_MS = 2200;
const FALL_MS = 420;
const VIEW_MARGIN = 70;

/** 물속 무리: 솟아오르고 닿는 거리(칸), 다시 가라앉는 거리, 솟는 데 걸리는 때, 다 솟은 뒤 닿기까지의 때(ms) */
const LURK_NEAR = 2.3;
const LURK_FAR = 3.6;
const RISE_MS = 420;
const LURK_WAIT_MS = 1000;
/** 물 칸을 도는 무리: 내가 곁에 온 뒤 솟기까지, 다 솟은 뒤 닿기까지의 때(ms), 솟기 전의 물결에 닿는 거리(칸. 맞닿은 칸) */
const ROUND_RISE_MS = 1000;
const ROUND_WAIT_MS = 300;
const ROUND_TOUCH = 1.25;
/** 다 솟아도 물에 잠겨 있는 아래쪽(그림 높이의 비율) */
const SUNK = 0.1;
const RIPPLE = 'plain-ripple';
const RIPPLE_FRAMES = 8;
const RIPPLE_MS = 190;
const RIPPLE_W = 76;
const RIPPLE_H = 38;

/** 쫓는 무리: 알아채는 거리와 자리에서 벗어나는 거리(칸), 드러난 뒤 걷기까지와 닿기까지의 때, 한 칸을 걷는 때(ms). 내 걸음은 한 칸에 120ms다 */
const HUNT_NEAR = 5;
const HUNT_FAR = 8;
const HUNT_WAKE_MS = 700;
const HUNT_TOUCH_MS = 1300;
const HUNT_STEP_MS = 215;
/** 길을 다시 찾는 사이, 놓친 뒤 다시 쫓지 않는 때, 도착했거나 싸움이 끝난 곁에서 기다려 주는 때(ms) */
const HUNT_PLOT_MS = 250;
const HUNT_LOST_MS = 2500;
const HUNT_WARY_MS = 3500;
const HOME_STEP_MS = 400;
/** 빛버섯의 빛에 들어선 뒤 눈이 부셔 멈춰 있는 때(ms) */
const DAZE_MS = 2000;
/** 그 무리가 내가 첫 칸을 떠난 뒤 알아채기까지(ms) */
const HUNT_LEAVE_MS = 500;
const STARS = 'plain-stars';
const STARS_W = 44;
const STARS_H = 18;
const STARS_FRAMES = 12;
const STARS_MS = 80;
const HIDE_MS = 420;
const SHOW_MS = 260;
/** 눈: 이만큼마다 한 번 깜박인다(ms) */
const BLINK_MS = 130;
const EYES = 'plain-eyes';
/** 밤 덮개보다 앞이라 밤에도 빛난다. 이름표보다 뒤 */
const EYES_DEPTH = 50_000.6;
/** 그림 가운데에서 눈까지(왼쪽을 볼 때 x, 발에서 위로 y) */
const EYES_AT: Readonly<Record<string, readonly [number, number]>> = { wolf: [-17, 37], owl: [-3, 34] };
/** 빛버섯 둘레에서 걸어 나가는 걸음(ms) */
const FLEE_STEP_MS = 420;

/** 하늘을 도는 무리: 도는 반지름(칸)과 빠르기(1ms에 도는 각), 내려앉기까지의 사이, 그림자가 멈춰 있는 때, 내리꽂히는 때, 쉬는 때, 뜨는 때(ms) */
const FLY_R = 2.3;
const FLY_TURN = 0.0009;
const FLY_MS = [5000, 9000] as const;
/** 내려앉을 칸을 정해 둔 무리: 처음 내려앉기까지와 그 뒤의 사이(ms) */
const PERCH_FIRST_MS = 1700;
const PERCH_FLY_MS = [2600, 4200] as const;
const AIM_MS = 1000;
const DIVE_MS = 400;
const SIT_MS = 5000;
const SOAR_MS = 620;
/** 땅에 닿기 이만큼 앞에 소리를 낸다. 앉고 이만큼 지나야 닿는다(ms) */
const SWOOP_MS = 300;
const PERCH_TOUCH_MS = 1000;
/** 나와 동료에게서 이만큼 넘게 떨어진 칸에만 앉는다. 막 도착했거나 싸움이 끝났으면 더 멀리(칸) */
const PERCH_CLEAR = 2;
const PERCH_CLEAR_CALM = 4;
/** 내리꽂히기 시작하는 높이(px) */
const DIVE_H = 210;
/** 눈에 띈 나를 돌아보는 거리(칸) */
const HEED = 4.5;
const WINGS = 'plain-wings';
const WINGS_W = 64;
const WINGS_H = 38;
const WINGS_DIRS = 16;
const WINGS_ALPHA = 0.72;
/** 솟는 바람의 네 칸과 그 둘레 이만큼(칸)에는 들어가지 않는다 */
const LIFT_CLEAR = 2;

export type Sheet = 'field' | 'field-marsh' | 'field-forest' | 'field-cliff' | 'field-prism' | 'field-cloud' | 'field-star' | 'field-cave' | 'field-abyss' | 'field-hell' | 'field-bone' | 'field-volcano' | 'field-castle' | 'field-dragon';
const keyOfSheet = (sheet: Sheet) => `plain-${sheet}`;
/** public/sprites/trip/<장>.png의 칸(x, y, 너비, 높이). 그림은 모두 화면 왼쪽을 본다 */
const FRAMES: Readonly<Record<Sheet, Readonly<Record<string, readonly [number, number, number, number]>>>> = {
  field: {
    rat: [216, 151, 32, 36],
    dog: [249, 151, 37, 31],
    slime: [0, 200, 35, 29],
    archer: [136, 151, 37, 39],
    spear: [93, 151, 42, 42],
    bandit: [49, 151, 43, 44],
    boar: [174, 151, 41, 39],
    scarecrow: [0, 151, 48, 48],
    knight: [102, 0, 67, 95],
    chief: [170, 0, 91, 95],
    minotaur: [0, 0, 101, 150],
  },
  'field-marsh': {
    leech: [39, 204, 31, 32],
    swarm: [0, 204, 38, 36],
    toad: [252, 151, 41, 37],
    snake: [216, 151, 35, 39],
    mossman: [0, 151, 33, 52],
    lizard: [127, 151, 48, 46],
    drowned: [34, 151, 48, 48],
    fungus: [176, 151, 39, 40],
    hag: [83, 151, 43, 47],
    troll: [98, 0, 90, 95],
    banshee: [189, 0, 90, 95],
    hydra: [0, 0, 97, 150],
  },
  'field-forest': {
    spider: [55, 212, 48, 44],
    wolf: [275, 151, 52, 52],
    bear: [165, 151, 56, 56],
    moth: [104, 212, 56, 44],
    snapper: [222, 151, 52, 54],
    owl: [0, 212, 54, 52],
    puppet: [51, 151, 55, 58],
    stag: [107, 151, 57, 58],
    shaman: [0, 151, 50, 60],
    sprout: [161, 212, 40, 44],
    broodmother: [199, 0, 96, 92],
    warden: [115, 0, 83, 97],
    treant: [0, 0, 114, 150],
  },
  'field-cliff': {
    vulture: [237, 151, 55, 54],
    harpy: [174, 151, 62, 56],
    bats: [106, 212, 54, 48],
    ram: [54, 212, 51, 50],
    golem: [0, 151, 65, 60],
    centipede: [343, 151, 51, 52],
    gargoyle: [66, 151, 58, 58],
    raider: [0, 212, 53, 52],
    gunner: [293, 151, 49, 54],
    windcaller: [125, 151, 48, 58],
    harpyqueen: [326, 0, 94, 96],
    sentinel: [227, 0, 98, 97],
    griffin: [0, 0, 226, 150],
  },
  'field-prism': {
    prismslime: [51, 210, 47, 46],
    scorpion: [314, 151, 53, 54],
    mirrorwraith: [0, 151, 49, 58],
    porcupine: [0, 210, 50, 50],
    mantis: [50, 151, 50, 58],
    gazer: [368, 151, 46, 54],
    lampbearer: [101, 151, 54, 58],
    duelist: [202, 151, 59, 56],
    prismist: [156, 151, 45, 58],
    lightserpent: [262, 151, 51, 56],
    mirrorwitch: [320, 0, 72, 96],
    colossus: [223, 0, 96, 99],
    qilin: [0, 0, 222, 150],
  },
  'field-cloud': {
    stormmass: [301, 153, 56, 54],
    skyray: [51, 216, 57, 46],
    boltjelly: [249, 153, 51, 56],
    cloudeel: [0, 216, 50, 52],
    topiary: [358, 153, 55, 54],
    gardener: [60, 153, 41, 60],
    lancer: [0, 153, 59, 62],
    rainpriest: [102, 153, 50, 60],
    weeper: [153, 153, 40, 60],
    drummer: [194, 153, 54, 60],
    stormgiant: [231, 0, 83, 99],
    chimera: [315, 0, 95, 94],
    leviathan: [0, 0, 230, 152],
  },
  'field-star': {
    gnawer: [0, 218, 61, 48],
    panther: [398, 153, 50, 50],
    domecrab: [236, 153, 54, 56],
    ringeye: [291, 153, 49, 56],
    diver: [180, 153, 55, 60],
    hourkeeper: [394, 0, 43, 64],
    starcaller: [0, 153, 63, 64],
    moonhare: [64, 153, 53, 62],
    weigher: [118, 153, 61, 62],
    cometbird: [341, 153, 56, 56],
    armillar: [225, 0, 84, 98],
    gemini: [310, 0, 83, 96],
    centaur: [0, 0, 224, 152],
  },
  'field-cave': {
    olm: [63, 220, 51, 50],
    cricket: [340, 153, 57, 56],
    whipspider: [0, 220, 62, 52],
    starmole: [398, 153, 59, 56],
    tortoise: [212, 153, 60, 60],
    wormveil: [158, 153, 53, 62],
    aurochs: [273, 153, 66, 60],
    clayman: [0, 153, 63, 66],
    torchman: [64, 153, 43, 64],
    chanter: [108, 153, 49, 64],
    sabertooth: [307, 0, 92, 86],
    bigshadow: [221, 0, 85, 98],
    mammoth: [0, 0, 220, 152],
  },
  'field-abyss': {
    angler: [273, 153, 64, 58],
    isopod: [394, 153, 52, 52],
    mantisprawn: [154, 153, 58, 62],
    nautilus: [213, 153, 59, 60],
    urchin: [0, 220, 52, 52],
    lionfish: [338, 153, 55, 54],
    seahorse: [376, 0, 64, 66],
    captain: [0, 153, 54, 66],
    netcaster: [55, 153, 64, 66],
    tidepriest: [120, 153, 33, 66],
    siren: [225, 0, 60, 92],
    armorshark: [286, 0, 89, 88],
    kraken: [0, 0, 224, 152],
  },
  'field-hell': {
    hellcrow: [280, 133, 51, 52],
    emberimp: [332, 133, 39, 50],
    jailer: [62, 133, 58, 66],
    chainbound: [164, 133, 63, 64],
    burden: [407, 0, 60, 68],
    skullheap: [372, 133, 54, 48],
    cauldron: [228, 133, 51, 54],
    headless: [0, 133, 61, 68],
    scribe: [121, 133, 42, 66],
    reaper: [359, 0, 47, 72],
    cerberus: [274, 0, 84, 86],
    executioner: [197, 0, 76, 90],
    yama: [0, 0, 196, 132],
  },
  'field-bone': {
    censer: [63, 129, 66, 66],
    jackal: [366, 129, 55, 58],
    scarab: [422, 129, 47, 48],
    antlion: [248, 129, 65, 62],
    wrapped: [130, 129, 64, 66],
    sandworm: [335, 0, 67, 76],
    dustdevil: [0, 129, 62, 68],
    hoodsnake: [314, 129, 51, 60],
    tombguard: [403, 0, 50, 72],
    dunerunner: [195, 129, 52, 66],
    oldking: [284, 0, 50, 82],
    bonecolossus: [190, 0, 93, 90],
    sphinx: [0, 0, 189, 128],
  },
  'field-volcano': {
    cinderhound: [284, 133, 60, 56],
    sparkflock: [0, 204, 49, 48],
    magmacrab: [345, 133, 57, 56],
    lavaslug: [403, 133, 50, 50],
    glassblade: [230, 133, 53, 62],
    smokewraith: [172, 133, 57, 66],
    basaltape: [373, 0, 67, 74],
    ashwalker: [52, 133, 56, 68],
    emberdancer: [109, 133, 62, 68],
    boltcatcher: [0, 133, 51, 70],
    lavagiant: [202, 0, 87, 90],
    thunderbeast: [290, 0, 82, 82],
    phoenix: [0, 0, 201, 132],
  },
  'field-castle': {
    bloodbats: [323, 133, 56, 54],
    walkarmor: [359, 0, 53, 70],
    bitebook: [380, 133, 39, 46],
    candelabra: [59, 133, 45, 66],
    chandspider: [263, 133, 59, 60],
    porcelain: [209, 133, 53, 64],
    veilghost: [413, 0, 47, 68],
    framed: [0, 133, 58, 68],
    butler: [105, 133, 41, 66],
    housekeeper: [147, 133, 61, 66],
    werewolf: [198, 0, 77, 86],
    countess: [276, 0, 82, 82],
    vampire: [0, 0, 197, 132],
  },
  'field-dragon': {
    whelp: [331, 139, 56, 56],
    kobold: [277, 139, 53, 58],
    chestmaw: [0, 210, 50, 47],
    icewolf: [388, 139, 56, 54],
    snowape: [369, 0, 70, 70],
    iceserpent: [170, 139, 59, 62],
    relicblade: [230, 139, 46, 60],
    frozenknight: [0, 139, 46, 70],
    wyrmkeeper: [119, 139, 50, 66],
    slayer: [47, 139, 71, 70],
    wyvern: [280, 0, 88, 86],
    frostgiant: [207, 0, 72, 92],
    blackdragon: [0, 0, 206, 138],
  },
};
/** 발이 없어 땅에서 떠 있는 몬스터가 뜬 높이. 그림자는 땅에 남는다 */
const FLOAT: Readonly<Record<string, number>> = { banshee: 14, moth: 11, owl: 12, bats: 9, mirrorwraith: 10, stormmass: 10, skyray: 16, boltjelly: 12, cloudeel: 9, leviathan: 6, ringeye: 10, cometbird: 16, armillar: 6, wormveil: 12, angler: 12, lionfish: 13, nautilus: 12, seahorse: 8, armorshark: 10, dustdevil: 6, sparkflock: 10, smokewraith: 8, phoenix: 6, bloodbats: 14, candelabra: 6, veilghost: 9, relicblade: 8 };
/** 틀의 위쪽이 비어 이름표가 몸에서 떨어지는 몬스터: 이름표를 그만큼 내린다 */
const TAG_DOWN: Readonly<Record<string, number>> = { kraken: 13 };
/** 달빛 아래의 어두운 바닥에서 홀로 노랗고 밝은 장에 곱하는 색 */
const SHADE: Partial<Record<Sheet, number>> = { 'field-cloud': 0xc6d2ec };

/** 구름에 가린 무리: 닿는 거리(칸), 구름이 걷히고 다시 덮이는 때(ms), 그림자의 색 */
const TOUCH_COVER = 0.8;
const COVER_OFF_MS = 90;
const COVER_ON_MS = 260;
const SHAPE = [16, 23, 42] as const;
const PUFFS = 'plain-puffs';
const PUFF_W = 104;
const PUFF_H = 78;
/** 구름 아래 끝에서 땅까지(px), 아래쪽이 옅어지는 높이(px) */
const PUFF_DROP = 14;
const PUFF_FADE = 16;
/** 구름 속에서 뒤에서 번지는 빛: 사이, 밝은 동안(ms), 가장 밝을 때와 움직임을 줄인 기기의 진하기 */
const LAMP_EVERY_MS = 3400;
const LAMP_MS = 1300;
const LAMP_ALPHA = 0.5;
const LAMP_STILL = 0.3;

const reading: Partial<Record<Sheet, Promise<void>>> = {};
/** 그 지역의 몬스터 그림 한 장을 읽는다(처음 한 번) */
export function readyFoeArt(scene: Phaser.Scene, sheet: Sheet): Promise<void> {
  return (reading[sheet] ??= new Promise<void>((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      const texture = scene.textures.addImage(keyOfSheet(sheet), image);
      for (const [name, [x, y, w, h]] of Object.entries(FRAMES[sheet])) texture?.add(name, 0, x, y, w, h);
      resolve();
    };
    image.onerror = () => {
      delete reading[sheet];
      reject(new Error(`${sheet}.png`));
    };
    image.src = assetUrl(`${import.meta.env.BASE_URL}sprites/trip/${sheet}.png`);
  }));
}

/** 물결 한 벌: 물 밑의 검은 덩이에서 고리 둘이 번져 나가고 거품이 오른다. 칸은 2 대 1이라 어느 방향에서나 같다 */
function rippleTexture(scene: Phaser.Scene) {
  if (scene.textures.exists(RIPPLE)) return;
  const c = document.createElement('canvas');
  c.width = RIPPLE_W * RIPPLE_FRAMES;
  c.height = RIPPLE_H;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  const image = g.createImageData(c.width, c.height);
  for (let f = 0; f < RIPPLE_FRAMES; f++) {
    for (let y = 0; y < RIPPLE_H; y++) {
      for (let x = 0; x < RIPPLE_W; x++) {
        const dx = x + 0.5 - RIPPLE_W / 2;
        const dy = (y + 0.5 - RIPPLE_H / 2) * 2;
        const r = Math.hypot(dx, dy);
        let light = 0;
        for (const start of [0, 0.5]) {
          const t = (f / RIPPLE_FRAMES + start) % 1;
          // 고리는 군데군데 끊긴다.
          const gap = Math.sin(Math.atan2(dy, dx) * 3 + start * 9) > -0.72 ? 1 : 0.25;
          if (Math.abs(r - (9 + t * 27)) < 1.5) light = Math.max(light, Math.sin(Math.PI * Math.min(1, t + 0.18)) * gap);
        }
        const k = (x + f * RIPPLE_W + y * c.width) * 4;
        const dark = Math.max(0, 1 - r / 17) * 0.75;
        const lit = light > 0.08;
        image.data[k] = lit ? 206 : 8;
        image.data[k + 1] = lit ? 228 : 14;
        image.data[k + 2] = lit ? 220 : 16;
        image.data[k + 3] = Math.round((lit ? light * 0.9 : dark) * 255);
      }
    }
  }
  g.putImageData(image, 0, 0);
  g.fillStyle = 'rgba(226,240,232,.9)';
  for (const [x, y, from] of [[-5, 1, 0], [4, -2, 3], [0, 3, 5]]) for (let k = 0; k < 3; k++) g.fillRect(((from + k) % RIPPLE_FRAMES) * RIPPLE_W + RIPPLE_W / 2 + x, RIPPLE_H / 2 + y - k, k === 2 ? 1 : 2, k === 2 ? 1 : 2);
  const texture = scene.textures.addCanvas(RIPPLE, c);
  for (let f = 0; f < RIPPLE_FRAMES; f++) texture?.add(`${f}`, 0, f * RIPPLE_W, 0, RIPPLE_W, RIPPLE_H);
}

/** 무리를 가리는 먹구름(바깥 구름과 같은 칠) 석 장: 몸 뒤의 큰 덩이, 몸 앞 아래쪽의 낮은 덩이, 큰 덩이 속에서 번지는 빛 */
function puffsTexture(scene: Phaser.Scene) {
  if (scene.textures.exists(PUFFS)) return;
  const c = document.createElement('canvas');
  c.width = PUFF_W * 3;
  c.height = PUFF_H;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(galeClump(PUFF_W, PUFF_H, [[52, 32, 25], [34, 37, 19], [71, 37, 20], [21, 51, 15], [84, 51, 15], [44, 53, 19], [62, 53, 19], [52, 22, 17], [35, 60, 13], [70, 60, 13]], PUFF_FADE), 0, 0);
  g.drawImage(galeClump(PUFF_W, PUFF_H, [[24, 61, 13], [40, 57, 15], [57, 60, 15], [74, 57, 14], [86, 63, 10], [49, 65, 12], [66, 66, 11], [14, 65, 8]], PUFF_FADE), PUFF_W, 0);
  const mask = g.getImageData(0, 0, PUFF_W, PUFF_H).data;
  const lamp = g.createImageData(PUFF_W, PUFF_H);
  for (let y = 0; y < PUFF_H; y++) {
    for (let x = 0; x < PUFF_W; x++) {
      const at = (x + y * PUFF_W) * 4;
      const k = Math.ceil(Math.max(0, 1 - Math.hypot((x - 52) / 46, (y - 40) / 36)) * 6) / 6;
      lamp.data.set([150, 188, 255, Math.round(k * mask[at + 3])], at);
    }
  }
  g.putImageData(lamp, PUFF_W * 2, 0);
  const texture = scene.textures.addCanvas(PUFFS, c);
  for (let n = 0; n < 3; n++) texture?.add(`${n}`, 0, n * PUFF_W, 0, PUFF_W, PUFF_H);
}

/** 구름 속에 비치는 그 몬스터의 그림자: 가장자리가 세 단계로 흐려지고 구름 밖으로 나가지 않는다 */
function shapeTexture(scene: Phaser.Scene, sheet: Sheet, lead: string) {
  const key = `plain-shape-${lead}`;
  if (scene.textures.exists(key)) return key;
  const c = document.createElement('canvas');
  c.width = PUFF_W;
  c.height = PUFF_H;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  const float = FLOAT[lead] ?? 0;
  const [sx, sy, w, h] = FRAMES[sheet][lead];
  // place()가 몬스터와 구름을 놓는 차이만큼
  g.drawImage(scene.textures.get(keyOfSheet(sheet)).getSourceImage() as HTMLImageElement, sx, sy, w, h, Math.round((PUFF_W - w) / 2), PUFF_H - PUFF_DROP + Math.round(float * 0.7) + 5 - float - h, w, h);
  const image = g.getImageData(0, 0, PUFF_W, PUFF_H);
  let soft = Float32Array.from({ length: PUFF_W * PUFF_H }, (_, i) => image.data[i * 4 + 3] / 255);
  for (let pass = 0; pass < 2; pass++) {
    const was = soft;
    soft = was.map((_, i) => {
      let sum = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) sum += was[i + dx + dy * PUFF_W] ?? 0;
      return sum / 9;
    });
  }
  const mask = (scene.textures.get(PUFFS).getSourceImage() as HTMLCanvasElement).getContext('2d')!.getImageData(0, 0, PUFF_W, PUFF_H).data;
  soft.forEach((v, i) => {
    const deep = v > 0.8 ? 0.84 : v > 0.5 ? 0.6 : v > 0.24 ? 0.36 : v > 0.06 ? 0.16 : 0;
    image.data.set([...SHAPE, Math.round(deep * mask[i * 4 + 3])], i * 4);
  });
  g.putImageData(image, 0, 0);
  scene.textures.addCanvas(key, c);
  return key;
}

/** 빛나는 눈 한 쌍과 둘레의 옅은 빛 */
function eyesTexture(scene: Phaser.Scene) {
  if (scene.textures.exists(EYES)) return;
  const c = document.createElement('canvas');
  c.width = 28;
  c.height = 16;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  for (const x of [9, 19]) {
    const halo = g.createRadialGradient(x, 8, 1, x, 8, 8);
    halo.addColorStop(0, 'rgba(255,196,72,.62)');
    halo.addColorStop(1, 'rgba(255,170,40,0)');
    g.fillStyle = halo;
    g.fillRect(0, 0, c.width, c.height);
  }
  // 안쪽이 낮은 눈매
  g.fillStyle = '#ffd75e';
  g.fillRect(7, 6, 3, 2);
  g.fillRect(8, 7, 4, 2);
  g.fillRect(18, 6, 3, 2);
  g.fillRect(16, 7, 4, 2);
  g.fillStyle = '#fffbe0';
  g.fillRect(9, 7, 2, 1);
  g.fillRect(17, 7, 2, 1);
  scene.textures.addCanvas(EYES, c);
}

/** 눈이 부신 머리 위를 도는 별 셋 */
function starsTexture(scene: Phaser.Scene) {
  if (scene.textures.exists(STARS)) return;
  const c = document.createElement('canvas');
  c.width = STARS_W * STARS_FRAMES;
  c.height = STARS_H;
  const g = c.getContext('2d')!;
  for (let f = 0; f < STARS_FRAMES; f++) {
    for (let i = 0; i < 3; i++) {
      const a = ((f / STARS_FRAMES + i) / 3) * Math.PI * 2;
      const x = Math.round((f + 0.5) * STARS_W + Math.cos(a) * 16);
      const y = Math.round(STARS_H / 2 + Math.sin(a) * 5);
      const r = Math.sin(a) > -0.3 ? 3 : 2;
      g.fillStyle = 'rgba(60,40,10,.8)';
      g.fillRect(x - r - 1, y - 1, r * 2 + 3, 3);
      g.fillRect(x - 1, y - r - 1, 3, r * 2 + 3);
      g.fillStyle = '#ffe27a';
      g.fillRect(x - r, y, r * 2 + 1, 1);
      g.fillRect(x, y - r, 1, r * 2 + 1);
      g.fillRect(x - 1, y - 1, 3, 3);
      g.fillStyle = '#fffbe0';
      g.fillRect(x, y, 1, 1);
    }
  }
  const texture = scene.textures.addCanvas(STARS, c);
  for (let f = 0; f < STARS_FRAMES; f++) texture?.add(`${f}`, 0, f * STARS_W, 0, STARS_W, STARS_H);
}

/** 큰 것의 발밑 그림자(wide는 너비, px). 사람 것(20 × 10)을 늘리면 점이 커져 계단으로 보이므로 그 크기로 한 번 굽는다. 가장자리로 갈수록 옅다 */
function bigShadow(scene: Phaser.Scene, wide: number) {
  const key = `mob-shadow-${wide}`;
  if (scene.textures.exists(key)) return key;
  const c = document.createElement('canvas');
  c.width = wide;
  c.height = Math.round(wide * 0.44);
  const g = c.getContext('2d')!;
  g.scale(1, c.height / wide);
  const r = wide / 2;
  const dark = g.createRadialGradient(r, r, 0, r, r, r);
  for (const [at, alpha] of [[0, 0.62], [0.45, 0.5], [0.75, 0.22], [1, 0]]) dark.addColorStop(at, `rgba(8,14,20,${alpha})`);
  g.fillStyle = dark;
  g.fillRect(0, 0, wide, wide);
  scene.textures.addCanvas(key, c);
  return key;
}

/** 도는 그림자: 날개 편 새를 땅에 눕힌 꼴, 가는 쪽마다 한 칸. 어두운 바위와 밤에도 읽히게 가장자리에 옅은 빛을 두른다 */
function wingsTexture(scene: Phaser.Scene) {
  if (scene.textures.exists(WINGS)) return;
  const c = document.createElement('canvas');
  c.width = WINGS_W * WINGS_DIRS;
  c.height = WINGS_H;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.lineJoin = 'round';
  for (let f = 0; f < WINGS_DIRS; f++) {
    g.save();
    g.beginPath();
    g.rect(f * WINGS_W, 0, WINGS_W, WINGS_H);
    g.clip();
    g.translate((f + 0.5) * WINGS_W, WINGS_H / 2);
    g.scale(1, 0.55);
    g.rotate((f / WINGS_DIRS) * Math.PI * 2);
    // 머리가 +x다. 날개는 뒤로 젖혀지고 끝이 갈라진다.
    g.beginPath();
    g.moveTo(15, 0);
    g.lineTo(9, -4);
    g.quadraticCurveTo(8, -18, -4, -28);
    g.lineTo(-3, -21);
    g.lineTo(-9, -22);
    g.lineTo(-5, -14);
    g.lineTo(-10, -13);
    g.lineTo(-5, -4);
    g.lineTo(-17, -5);
    g.lineTo(-14, 0);
    g.lineTo(-17, 5);
    g.lineTo(-5, 4);
    g.lineTo(-10, 13);
    g.lineTo(-5, 14);
    g.lineTo(-9, 22);
    g.lineTo(-3, 21);
    g.lineTo(-4, 28);
    g.quadraticCurveTo(8, 18, 9, 4);
    g.closePath();
    g.strokeStyle = 'rgba(196,206,232,.42)';
    g.lineWidth = 3;
    g.stroke();
    g.fillStyle = '#08070d';
    g.fill();
    g.restore();
  }
  const texture = scene.textures.addCanvas(WINGS, c);
  for (let f = 0; f < WINGS_DIRS; f++) texture?.add(`${f}`, 0, f * WINGS_W, 0, WINGS_W, WINGS_H);
}

export interface PlainMob {
  readonly spot: SpotKey;
  readonly pack: PlainPack;
  tile: Tile;
}

interface Mob extends PlainMob {
  /** 다닐 수 있는 칸들(자리의 처음 계산). 하나면 어슬렁거리지 않는다(강적, 군주, 물속 무리, 쫓는 무리) */
  readonly ground: readonly Tile[];
  /** 걸을 수 있는 칸. 쫓는 무리는 쫓아갈 수 있는 칸 모두다 */
  on: ReadonlySet<number>;
  from: Tile;
  /** 이 걸음에 걸리는 때(ms) */
  pace: number;
  /** 갈 곳이 정해져 걷는 중이면 칸마다 갈 곳까지 남은 걸음 */
  way: ReadonlyMap<number, number> | null;
  /** 걷기 시작한 때와, 이 몬스터가 1초 안에서 늦게 떼는 만큼 */
  stepAt: number;
  readonly late: number;
  readonly big: boolean;
  /** 닿는 거리와 길찾기가 비켜 갈 칸 */
  readonly touch: number;
  readonly room: number;
  /** 내가 뒤에 있어 비쳐 보이는 중 */
  faded: boolean;
  /** 이름까지 보이는지(아니면 붓 점만) */
  named: boolean;
  /** 1이면 화면 오른쪽을 본다 */
  flip: boolean;
  /** 지금 칸 자리(소수) */
  x: number;
  y: number;
  shown: boolean;
  still: boolean;
  /** 싸우러 간 동안이나 쓰러지는 동안에는 닿지 않는다 */
  busy: boolean;
  /** 진흙이나 모래에 잠긴 만큼(px)과, 그 자리의 땅이 꺼진 만큼(px) */
  mired: number;
  low: number;
  image: Phaser.GameObjects.Image;
  shadow: Phaser.GameObjects.Image;
  tag: Phaser.GameObjects.Image;
  /** 물속 무리면 그 물결과 솟은 만큼 */
  readonly lurk: Lurk | null;
  /** 쫓는 무리면 그 눈과 하는 일 */
  readonly hunt: Hunt | null;
  /** 하늘을 도는 무리면 그 그림자와 하는 일 */
  readonly perch: Perch | null;
  /** 구름에 가린 무리면 그 구름과 하는 일 */
  readonly cover: Cover | null;
  /** 정한 칸들을 도는 무리면 그 칸들과 지금 가는 칸 */
  readonly loop: Loop | null;
  /** 소리를 듣고 모이는 중이면 그 일 */
  lure: Lure | null;
  /** 물방울에 갇혀 떠 있는 중이면 뜬 높이(px)와 뜨기 시작한 때 */
  adrift: { up: number; readonly at: number } | null;
}

/** 소리를 들은 무리: 그 칸으로 가서(until 0) 고개를 돌린 채 듣다가(until까지) 제 터로 돌아간다(home) */
interface Lure {
  /** 소리가 난 곳(칸, 소수) */
  readonly from: Tile;
  readonly ms: number;
  until: number;
  home: boolean;
}
/** 소리를 듣고 걷는 걸음(ms), 소리에 모일 수 있는 거리(칸), 귀를 기울인 몸의 각(도) */
const LURE_STEP_MS = 250;
const LURE_FAR = 9;
const LURE_LEAN = 6;
/** 물방울에 갇혀 떠오르는 때와 높이(px), 위아래로 흔들리는 폭(px)과 한 번의 때, 내려앉는 때(ms) */
const DRIFT_RISE_MS = 1000;
const DRIFT_UP = 30;
const DRIFT_BOB = 2.5;
const DRIFT_BOB_MS = 1700;
const DRIFT_FALL_MS = 260;

interface Loop {
  /** 재를 뒤집어쓴 무리가 멈췄다가 둘러볼 때 */
  ash?: { until: number; look: number };
  readonly cells: readonly (readonly [x: number, y: number])[];
  readonly ms: number;
  step: number;
}

interface Cover {
  readonly back: Phaser.GameObjects.Image;
  readonly front: Phaser.GameObjects.Image;
  /** 구름 속에서 번지는 빛과, 그 앞에 비치는 그림자 */
  readonly lamp: Phaser.GameObjects.Image;
  readonly shape: Phaser.GameObjects.Image;
  /** 제 몸이 드러나 있는지. 다시 덮일 때는 구름이 다 덮인 뒤에 그림자로 바뀐다 */
  open: boolean;
  /** 치기 전에 속이 밝아진 만큼(0~1) */
  k: number;
  readonly cells: readonly (readonly [x: number, y: number])[];
  readonly ms: number;
  step: number;
  /** 이때까지 걷혀 있다(0이면 가려져 있다) */
  until: number;
}
/** 구름이 덮은 진하기: 몸 뒤, 몸 앞 */
const PUFF_ALPHA = [0.96, 0.2] as const;
const calm = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;

interface Perch {
  readonly wings: Phaser.GameObjects.Image;
  /** round 돎, aim 내려앉을 칸에 그림자가 멈춤, dive 내리꽂힘, sit 앉아 쉼, soar 떠오름 */
  mood: 'round' | 'aim' | 'dive' | 'sit' | 'soar';
  /** 이 일을 시작한 때와 끝나는 때 */
  at: number;
  until: number;
  /** 도는 가운데와 지금 각, 도는 쪽 */
  readonly cx: number;
  readonly cy: number;
  turn: number;
  readonly way: 1 | -1;
  /** 그림자 밑의 땅 높이(px). 턱을 지날 때 부드럽게 따라간다 */
  lift: number;
  heard: boolean;
  /** 내려앉을 칸을 정해 두었는지 */
  readonly set: boolean;
  /** 먼저 와 서 있던 내 위로 내려앉았는지 */
  caught: boolean;
}

interface Hunt {
  readonly eyes: Phaser.GameObjects.Image;
  /** hid 눈만 보임, up 드러나 쫓는 중, home 놓치고 돌아가는 중 */
  mood: 'hid' | 'up' | 'home';
  /** 몸이 보이는지(사라지는 동안에도 참) */
  body: boolean;
  /** 드러난 때 */
  at: number;
  /** 이때까지는 쫓지 않는다 */
  wary: number;
  /** 길을 다시 찾을 수 있는 때와, 그 길을 찾을 때의 내 칸 */
  plotAt: number;
  goal: number;
  blinkAt: number;
  /** 빛에 들어서면 눈이 부신 무리의 별과, 눈이 부신 것이 끝나는 때(0이면 아니다) */
  readonly stars: Phaser.GameObjects.Image | null;
  daze: number;
  /** 눈이 부시는 무리는 내가 처음 선 칸을 떠나기 전에는 쫓지 않는다. 그 칸이고, -1이면 아직 모르고 -2면 떠났다 */
  camp: number;
}

interface Lurk {
  readonly ripple: Phaser.GameObjects.Image;
  up: boolean;
  /** 0 잠김, 1 다 솟음 */
  rise: number;
  /** 솟기 시작한 때 */
  at: number;
  /** 잠긴 채 도는 물 칸들과 한 칸에 걸리는 때, 지금 몇째 칸인지, 내가 곁에 온 때(0이면 멀다) */
  readonly round: { readonly cells: readonly (readonly [x: number, y: number])[]; readonly ms: number } | null;
  step: number;
  near: number;
  /** 내가 물러나도 가라앉지 않는다 */
  stay: boolean;
}
/** 물 위에 보이는 만큼(그림 높이의 비율) */
const seenOf = (l: Lurk) => (1 - (1 - l.rise) ** 2) * (1 - SUNK);

const partsOf = (m: Mob) => [m.image, m.shadow, m.tag, ...(m.lurk ? [m.lurk.ripple] : []), ...(m.hunt ? [m.hunt.eyes] : []), ...(m.hunt?.stars ? [m.hunt.stars] : []), ...(m.perch ? [m.perch.wings] : []), ...(m.cover ? [m.cover.back, m.cover.lamp, m.cover.shape, m.cover.front] : [])];
/** 이름도 없고 누를 수도 없이 숨어 있는지 */
const hidden = (m: Mob) => (m.cover ? !m.cover.until : m.lurk ? !m.lurk.up : m.perch ? m.perch.mood !== 'sit' : m.hunt?.mood === 'hid');

/** 하늘에 떠 있어 칸을 차지하지 않는지 */
const aloft = (m: Mob) => m.perch !== null && m.perch.mood !== 'sit';

export interface MobsHost {
  scene: Phaser.Scene;
  world: World;
  spots: HillSpots;
  /** 몬스터가 들어가지 않는 빛 안의 칸인지(켜진 빛버섯 둘레) */
  lit?(x: number, y: number): boolean;
  /** 나와 동료의 칸(하늘을 도는 무리가 비켜 앉는다) */
  crew?(): readonly Tile[];
  /** 내가 눈에 띄는지(갈림길의 작은 맵). 띄면 가까이 있는 터의 무리가 나를 돌아본다. 없으면 돌아보지 않는다 */
  seen?(): boolean;
  /** 무리가 새 걸음을 떼지 않고 기다릴 때(등 뒤로 다가가는 동안 돌아서지 않는다) */
  hold?(): boolean;
  /** 큰 것의 발밑 그림자를 부드럽게 굽는다(bigShadow) */
  soft?: boolean;
  /** 화면을 돌리는 동안 땅 점을 따라가게 하고, 다 돌면 다시 놓는다 */
  turning(obj: Phaser.GameObjects.Image, at: () => { x: number; y: number }): void;
  still(obj: Phaser.GameObjects.Image): void;
}

const keyOf = (x: number, y: number) => x * 1000 + y;
const cheb = (a: Tile, b: Tile) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]] as const;

/** 이만큼(칸) 가까우면 이름이 보이고, 멀면 붓 점만 보인다 */
const NAME_NEAR = 8;
/** 이름은 나무와 밤 색보다 앞에 그린다(GameScene의 DEPTH_DARKNESS 위) */
const TAG_DEPTH = 50_002;
/** 큰 것 뒤에 내가 있을 때의 진하기 */
const FADED = 0.45;
/** 세기마다의 글씨 색(ink.css의 재, 뼈, 불, 멍보다 조금 붉은 것) */
const COLORS = { weak: '#a89c8b', calm: '#eee4d0', hard: '#f59a45', danger: '#ff7257', elite: '#eee4d0', lord: '#eee4d0' } as const;
type Look = keyof typeof COLORS;

const lookOf = (pack: PlainPack): Look => (pack.spot.includes(':court:') ? 'lord' : pack.spot.includes(':pass:') ? 'elite' : pack.weak ? 'weak' : (pack.grade ?? 'calm'));

/** 이름 밑에 까는 붓 자국(획 여섯 줄, 짧은 점)과 붓 글씨체. 맵에 들어올 때 읽고, 다 읽은 뒤에 이름을 그린다. 못 읽으면 글씨만 그린다 */
const tagInk: { stroke?: HTMLImageElement; tick?: HTMLImageElement } = {};
let inking: Promise<unknown> | null = null;
export function readyTagInk(): Promise<unknown> {
  const read = (name: 'stroke' | 'tick') =>
    new Promise<void>((done) => {
      const image = new Image();
      image.onload = () => {
        tagInk[name] = image;
        done();
      };
      image.onerror = () => done();
      image.src = assetUrl(`${import.meta.env.BASE_URL}sprites/trip/ink-${name}.webp`);
    });
  return (inking ??= Promise.all([read('stroke'), read('tick'), inkFont()]));
}

/** 붓 자국의 한 줄을 한 색으로 */
function dab(g: CanvasRenderingContext2D, image: HTMLImageElement | undefined, row: number, rows: number, color: string, x: number, y: number, w: number, h: number, alpha = 1) {
  if (!image) return;
  const c = document.createElement('canvas');
  c.width = Math.ceil(w);
  c.height = Math.ceil(h);
  const k = c.getContext('2d')!;
  const tall = image.height / rows;
  k.drawImage(image, 0, tall * row, image.width, tall, 0, 0, c.width, c.height);
  k.globalCompositeOperation = 'source-in';
  k.fillStyle = color;
  k.fillRect(0, 0, c.width, c.height);
  g.globalAlpha = alpha;
  g.drawImage(c, x, y);
  g.globalAlpha = 1;
}

/**
 * 머리 위 표시: 옅은 먹 자국 위의 붓글씨 이름, 강적과 군주는 붉은 획 위의 이름, 멀면 짧은 붓 점 하나(name이 빈 것).
 * 화면 크기 그대로 그려 두고 화면 배율만큼 줄여 놓으므로 어느 배율에서도 같은 크기로 또렷하다. 같은 이름과 색은 한 텍스처를 같이 쓴다.
 */
function tagTexture(scene: Phaser.Scene, look: Look, name: string, marked = false) {
  const key = `plain-tag-${look}-${name}${marked ? '-target' : ''}`;
  if (scene.textures.exists(key)) return key;
  const c = document.createElement('canvas');
  const g = c.getContext('2d', { willReadFrequently: true })!;
  if (!name && !marked) {
    c.width = 24;
    c.height = 12;
    dab(g, tagInk.tick, 0, 1, '#14100e', 0, 0, 24, 12);
    dab(g, tagInk.tick, 0, 1, COLORS[look], 3, 3, 18, 6);
  } else {
    const size = look === 'lord' ? 27 : look === 'elite' ? 23 : 18;
    const big = size > 18;
    const font = `400 ${size}px ${INK_FONT}`;
    g.font = font;
    const wide = Math.ceil(g.measureText(name).width);
    // 획의 왼쪽은 둥글고 오른쪽은 털이 길게 남는다.
    const left = (big ? 18 : 10) + (marked ? 14 : 0);
    c.width = wide + left + (big ? 36 : 20);
    c.height = Math.round(size * (big ? 1.75 : 1.45));
    const row = [...name].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % 6;
    dab(g, tagInk.stroke, row, 6, look === 'lord' ? '#a3261b' : look === 'elite' ? '#7c2118' : '#14100e', 0, 0, c.width, c.height, big ? 1 : 0.72);
    g.font = font;
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.lineWidth = 3;
    g.strokeStyle = big ? 'rgba(20,16,14,.55)' : 'rgba(20,16,14,.85)';
    if (marked) {
      g.fillStyle = '#ffdc67';
      g.strokeText('!', left - 12, c.height / 2 + 1);
      g.fillText('!', left - 12, c.height / 2 + 1);
    }
    g.strokeText(name, left, c.height / 2 + 1);
    g.fillStyle = COLORS[look];
    g.fillText(name, left, c.height / 2 + 1);
  }
  scene.textures.addCanvas(key, c);
  return key;
}

export class PlainMobs {
  private readonly all = new Map<SpotKey, Mob>();
  private readonly packs: readonly PlainPack[];
  /** 몬스터가 들어가지 않는 칸: 길 끝과 쉼터 둘레 */
  private readonly keepOut = new Set<number>();
  private readonly frames: (typeof FRAMES)[Sheet];
  private turnAt = 0;
  private lastAt = 0;
  private tagsShown = true;
  private targets?: Set<SpotKey>;

  /** 방에 들어오거나 싸움을 마칠 때만 무리별로 표시를 정한다. */
  markTargets(ids: string[]) {
    if (!ids.length && !this.targets) return;
    this.targets = new Set(this.packs.filter(p => p.foes.some(id => ids.includes(id))).map(p => p.spot));
    this.lookedAt = -1;
  }
  /** 이름과 비침을 마지막으로 맞춘 내 칸과 화면 배율 */
  private lookedAt = -1;
  private zoom = 0;
  /** 잰 값(성능 확인용) */
  readonly stats = { steps: 0, frames: 0, ms: 0, seen: 0 };

  constructor(
    private readonly host: MobsHost,
    map: string,
    private readonly sheet: Sheet,
    packs: readonly PlainPack[],
    private readonly nameOf: (lead: string) => string,
  ) {
    this.frames = FRAMES[sheet];
    this.packs = packs.filter((p) => p.spot.startsWith(`${map}:`) && this.frames[p.lead]);
    const { world, spots } = host;
    if (spots.field?.some(([, , , more]) => more?.lurk)) rippleTexture(host.scene);
    if (spots.field?.some(([, , , more]) => more?.hunt)) eyesTexture(host.scene);
    if (spots.field?.some(([, , , more]) => more?.dazzle)) starsTexture(host.scene);
    if (spots.field?.some(([, , , more]) => more?.fly)) wingsTexture(host.scene);
    if (spots.field?.some(([, , , more]) => more?.cover)) puffsTexture(host.scene);
    const clear = ({ x, y }: Tile, r: number) => {
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) this.keepOut.add(keyOf(x + dx, y + dy));
    };
    for (const portal of world.portals) {
      clear(portal, 3);
      clear(portal.landing, 3);
    }
    for (const [x, y] of spots.rest ?? []) clear({ x, y }, 5);
    for (const { low, high } of spots.lift ?? []) for (const [x, y] of [low, high]) for (const d of [0, 1]) for (const e of [0, 1]) clear({ x: x + d, y: y + e }, LIFT_CLEAR);
  }

  /** 그 자리의 다닐 칸들: 가운데에서 걸어서 닿는 같은 터 안의 칸 */
  private groundOf(spot: SpotKey): Tile[] {
    const [, kind, n] = spot.split(':');
    const { spots } = this.host;
    if (kind !== 'field') {
      const at = spots[kind as 'pass' | 'court']?.[+n];
      return at ? [{ x: at[0], y: at[1] }] : [];
    }
    const field = spots.field?.[+n];
    if (!field) return [];
    const [cx, cy, r, more] = field;
    // 물속의 것은 가운데 물 칸에서 움직이지 않는다.
    if (more?.lurk) return [{ x: cx, y: cy }];
    const round = more?.cover ?? more?.loop;
    if (round) return round.cells.map(([x, y]) => ({ x, y }));
    if (more?.perch) return more.perch.map(([x, y]) => ({ x, y }));
    // 쫓는 무리는 가운데에 가만히 서서 기다린다.
    const ground = this.reach(cx, cy, r + 0.5);
    return more?.hunt ? ground.slice(0, 1) : ground;
  }

  /** 가운데에서 걸어서 닿는, 거리 far 안의 칸들. 가까운 것부터 */
  private reach(cx: number, cy: number, far: number): Tile[] {
    const { world } = this.host;
    const r = Math.ceil(far);
    const open = (x: number, y: number) => Math.hypot(x - cx, y - cy) <= far && world.isWalkable(x, y) && !this.keepOut.has(keyOf(x, y));
    const list: Tile[] = [];
    // 가운데가 막혀 있으면 가장 가까운 빈 칸에서 시작한다.
    for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) if (open(x, y)) list.push({ x, y });
    list.sort((a, b) => Math.hypot(a.x - cx, a.y - cy) - Math.hypot(b.x - cx, b.y - cy));
    if (!list.length) return [];
    const seen = new Set([keyOf(list[0].x, list[0].y)]);
    const out = [list[0]];
    for (let i = 0; i < out.length; i++) {
      for (const [dx, dy] of DIRS) {
        const to = { x: out[i].x + dx, y: out[i].y + dy };
        if (seen.has(keyOf(to.x, to.y)) || !open(to.x, to.y) || !world.canStep(out[i], dx, dy)) continue;
        seen.add(keyOf(to.x, to.y));
        out.push(to);
      }
    }
    return out;
  }

  /** 비어 있지 않은 자리에 세운다. 이미 서 있는 것은 그대로 둔다. quiet가 아니면 서서히 나타난다. always면 내가 그 터에 서 있어도 가장 먼 칸에 세운다 */
  fill(gone: Partial<Record<string, number>>, now: number, me: Tile, quiet = false, always = false) {
    for (const pack of this.packs) {
      if (this.all.has(pack.spot) || (gone[pack.spot] ?? 0) > now) continue;
      const ground = this.groundOf(pack.spot);
      const set = pack.spot.includes(':field:') && this.host.spots.field?.[+pack.spot.split(':')[2]]?.[3]?.perch;
      const free = set || (quiet && ground.length === 1) ? ground : ground.filter((t) => cheb(t, me) >= CLEAR_OF_ME && !this.at(t) && (ground.length === 1 || !this.host.lit?.(t.x, t.y)));
      if (!free.length && always && ground.length) free.push([...ground].sort((a, b) => Math.hypot(b.x - me.x, b.y - me.y) - Math.hypot(a.x - me.x, a.y - me.y))[0]);
      // 내가 그 터에 서 있으면 떠날 때까지 나오지 않는다. 처음 들어올 때 움직이지 않는 것은 바로 선다.
      if (!free.length) continue;
      this.add(pack, ground, free[Math.floor(Math.random() * free.length)], quiet);
    }
  }

  /** 물속 무리를 솟은 채로 둔다: 하던 전투가 남아 있으면 가라앉아 숨지 않는다 */
  surface(spot: SpotKey) {
    const m = this.all.get(spot);
    if (!m?.lurk) return;
    Object.assign(m.lurk, { up: true, rise: 1, stay: true, at: this.host.scene.time.now });
    m.still = false;
    this.lookedAt = -1;
    this.reveal(m);
    this.place(m, 0);
  }

  private at(t: Tile) {
    for (const m of this.all.values()) if (m.tile.x === t.x && m.tile.y === t.y && !aloft(m)) return m;
    return undefined;
  }

  private add(pack: PlainPack, ground: Tile[], tile: Tile, quiet: boolean) {
    const { scene } = this.host;
    const [, , w, h] = this.frames[pack.lead];
    const [, kind, n] = pack.spot.split(':');
    const wet = kind === 'field' && this.host.spots.field?.[+n]?.[3]?.lurk === true;
    const lurk: Lurk | null = wet ? { ripple: scene.add.image(0, 0, RIPPLE, '0'), up: false, rise: 0, at: 0, round: this.host.spots.field?.[+n]?.[3]?.round ?? null, step: 0, near: 0, stay: false } : null;
    const chases = kind === 'field' && this.host.spots.field?.[+n]?.[3]?.hunt === true;
    const hunt: Hunt | null = chases ? { eyes: scene.add.image(0, 0, EYES).setDepth(EYES_DEPTH), mood: 'hid', body: false, at: 0, wary: scene.time.now + HUNT_WARY_MS, plotAt: 0, goal: -1, blinkAt: scene.time.now + 1500 + Math.random() * 3000, stars: this.host.spots.field?.[+n]?.[3]?.dazzle ? scene.add.image(0, 0, STARS, '0').setDepth(EYES_DEPTH).setVisible(false) : null, daze: 0, camp: -1 } : null;
    const flies = kind === 'field' ? this.host.spots.field?.[+n] : undefined;
    const perch: Perch | null = flies?.[3]?.fly ? this.perchOf(flies[0], flies[1], !!flies[3].perch) : null;
    const image = scene.add.image(0, 0, keyOfSheet(this.sheet), pack.lead).setOrigin(0.5, 1);
    this.shade(image);
    const way = flies?.[3]?.cover;
    const puff = (key: string, frame?: string) => scene.add.image(0, 0, key, frame).setOrigin(0.5, 1);
    const cover: Cover | null = way ? {
      back: puff(PUFFS, '0').setAlpha(PUFF_ALPHA[0]), front: puff(PUFFS, '1').setAlpha(PUFF_ALPHA[1]), lamp: puff(PUFFS, '2').setBlendMode(Phaser.BlendModes.ADD).setAlpha(0), shape: puff(shapeTexture(scene, this.sheet, pack.lead)),
      ...way, step: Math.max(0, way.cells.findIndex(([x, y]) => x === tile.x && y === tile.y)), until: 0, open: false, k: 0,
    } : null;
    const ring = flies?.[3]?.loop;
    const loop: Loop | null = ring ? { ...ring, step: Math.max(0, ring.cells.findIndex(([x, y]) => x === tile.x && y === tile.y)) } : null;
    const big = h >= (BIG_LOW[this.sheet] ?? BIG_H);
    const lord = h >= LORD_H || kind === 'court';
    const shadow = big && this.host.soft
      ? scene.add.image(0, 0, bigShadow(scene, Math.round(w * 1.05)))
      : scene.add.image(0, 0, 'jump-shadow').setScale(Math.max(1, (w * (FLOAT[pack.lead] ? 0.42 : big ? 0.7 : 0.8)) / 18));
    const tag = scene.add.image(0, 0, tagTexture(scene, lookOf(pack), big ? this.nameOf(pack.lead) : '')).setOrigin(0.5, 1).setScale(1 / scene.cameras.main.zoom).setDepth(TAG_DEPTH);
    const m: Mob = {
      spot: pack.spot, pack, ground, on: new Set((chases ? this.reach(tile.x, tile.y, HUNT_FAR) : ground).map((t) => keyOf(t.x, t.y))), tile: { ...tile }, from: { ...tile }, stepAt: -Infinity, pace: STEP_MS, way: null,
      late: (this.all.size * 97) % (TURN_MS - STEP_MS), big, touch: cover ? TOUCH_COVER : wet ? LURK_NEAR : lord ? TOUCH_LORD : big ? TOUCH_BIG : TOUCH, room: lord ? 3 : big || wet ? 2 : 1, faded: false, named: big, flip: Math.random() < 0.5, x: tile.x, y: tile.y, shown: true, still: false, busy: false, mired: 0, low: 0, image, shadow, tag, lurk, hunt, perch, cover, loop, lure: null, adrift: null,
    };
    this.all.set(pack.spot, m);
    for (const obj of partsOf(m)) this.host.turning(obj, () => gridToWorld(m.x + 0.5, m.y + 0.5));
    this.reveal(m);
    this.lookedAt = -1;
    this.place(m, scene.time.now);
    if (perch) {
      // 그림자만 서서히 나타난다.
      if (!quiet) scene.tweens.add({ targets: perch.wings.setAlpha(0), alpha: WINGS_ALPHA, duration: 900 });
    } else if (!quiet) {
      for (const obj of partsOf(m)) {
        const alpha = m.cover ? obj.alpha : 1;
        if (obj !== m.cover?.lamp) scene.tweens.add({ targets: obj.setAlpha(0), alpha, duration: 500 });
      }
    }
  }

  private perchOf(cx: number, cy: number, set: boolean): Perch {
    const { scene, world } = this.host;
    const { now } = scene.time;
    // 처음에는 무리마다 다른 때에 내려앉는다.
    return { wings: scene.add.image(0, 0, WINGS, '0').setAlpha(WINGS_ALPHA), mood: 'round', at: now, until: now + (set ? PERCH_FIRST_MS : 2500 + Math.random() * (FLY_MS[1] - 2500)), cx, cy, turn: Math.random() * Math.PI * 2, way: Math.random() < 0.5 ? 1 : -1, lift: world.groundLift(cx, cy), heard: false, set, caught: false };
  }

  /** 하늘을 도는 무리: 돌다가 내려앉을 칸을 고르고, 멈추고, 내리꽂히고, 쉬고, 다시 뜬다. 화면 밖이면 때만 센다 */
  private hover(m: Mob, p: Perch, me: Tile, now: number, passed: number, calm: boolean) {
    const t = Math.min(1, (now - p.at) / (p.until - p.at));
    if (p.mood === 'round') {
      p.turn += p.way * FLY_TURN * passed;
      const wide = FLY_R + 0.4 * Math.sin(p.turn * 0.7 + m.late);
      // 떠오른 자리에서 둘레로 천천히 돌아간다.
      const pull = Math.min(1, passed / 420);
      m.x += (p.cx + Math.cos(p.turn) * wide - m.x) * pull;
      m.y += (p.cy + Math.sin(p.turn) * wide - m.y) * pull;
      if (now >= p.until) {
        const to = this.roost(m, calm);
        if (to) {
          m.from = { x: m.x, y: m.y };
          m.tile = to;
          this.pass(m, p, 'aim', now, AIM_MS);
        } else p.until = now + 700;
      }
    } else if (p.mood === 'aim') {
      const k = Math.min(1, t * 1.8);
      const e = k * (2 - k);
      m.x = m.from.x + (m.tile.x - m.from.x) * e;
      m.y = m.from.y + (m.tile.y - m.from.y) * e;
      if (t >= 1) {
        // 그사이 누가 다가왔으면 앉지 않고 다시 돈다.
        if (p.set ? !calm : this.roomy(m.tile, calm)) {
          m.flip = gridToWorld(me.x, me.y).x > gridToWorld(m.tile.x, m.tile.y).x;
          this.pass(m, p, 'dive', now, DIVE_MS);
        } else this.pass(m, p, 'round', now, 2000);
      }
    } else if (p.mood === 'dive') {
      if (!p.heard && now >= p.until - SWOOP_MS) {
        p.heard = true;
        sound.play('trip_swoop', { at: m.tile });
      }
      if (t >= 1) {
        p.caught = p.set && m.tile.x === me.x && m.tile.y === me.y;
        this.pass(m, p, 'sit', now, SIT_MS + Math.random() * 800);
        if (m.shown) this.thud(m);
      }
    } else if (p.mood === 'sit') {
      // 막 도착했거나 싸움이 끝난 사람 곁이면 먼저 자리를 뜬다.
      if (t >= 1 || (calm && cheb(m.tile, me) <= PERCH_CLEAR)) this.pass(m, p, 'soar', now, SOAR_MS);
    } else if (t >= 1) {
      p.turn = Math.atan2(m.y - p.cy, m.x - p.cx);
      const [least, most] = p.set ? PERCH_FLY_MS : FLY_MS;
      p.caught = false;
      this.pass(m, p, 'round', now, least + Math.random() * (most - least));
    }
  }

  private pass(m: Mob, p: Perch, mood: Perch['mood'], now: number, ms: number) {
    p.mood = mood;
    p.at = now;
    p.until = now + ms;
    p.heard = false;
    this.lookedAt = -1;
    this.reveal(m);
  }

  /** 내려앉을 만큼 사람들에게서 떨어져 있는지 */
  private roomy(t: Tile, calm: boolean) {
    const clear = calm ? PERCH_CLEAR_CALM : PERCH_CLEAR;
    return (this.host.crew?.() ?? []).every((one) => cheb(one, t) > clear) && this.host.world.isWalkable(t.x, t.y);
  }

  private roost(m: Mob, calm: boolean): Tile | undefined {
    // 자리를 정해 둔 무리는 방금 앉았던 칸만 피한다.
    const free = m.perch?.set ? (calm ? [] : m.ground.filter((t) => t.x !== m.tile.x || t.y !== m.tile.y)) : m.ground.filter((t) => this.roomy(t, calm) && !this.at(t));
    return free[Math.floor(Math.random() * free.length)];
  }

  /** 내려앉는 순간: 몸이 눌렸다 펴지고 먼지가 인다 */
  private thud(m: Mob) {
    const { scene } = this.host;
    scene.tweens.add({ targets: m.image, scaleY: { from: 0.78, to: 1 }, scaleX: { from: 1.14, to: 1 }, duration: 240, ease: 'Back.easeOut' });
    const { x, y, depth } = m.shadow;
    for (const side of [-1, -0.4, 0.4, 1]) {
      const smoke = scene.add.image(x + side * 10, y - 1, 'smoke').setDepth(depth + 1).setAlpha(0.7).setScale(0.8);
      scene.tweens.add({ targets: smoke, x: smoke.x + side * 15, y: y - 7, scale: 1.6, alpha: 0, duration: 460, ease: 'Sine.easeOut', onComplete: () => smoke.destroy() });
    }
  }

  /** 도는 그림자, 내리꽂히거나 떠오르는 몸, 앉은 몸을 그 때의 자리에 놓는다 */
  private placePerch(m: Mob, p: Perch, now: number) {
    const { world } = this.host;
    const t = Math.min(1, Math.max(0, (now - p.at) / (p.until - p.at)));
    const at = gridToWorld(m.x + 0.5, m.y + 0.5);
    const ground = world.groundLift(Math.round(m.x), Math.round(m.y));
    p.lift = p.mood === 'round' && Math.abs(ground - p.lift) < 60 ? p.lift + (ground - p.lift) * 0.12 : ground;
    const y = at.y - p.lift;
    const depth = Math.round(depthOf(m.x, m.y) / 2.5) * 2.5;
    if (p.mood !== 'sit') {
      const small = p.mood === 'round' ? 1 : p.mood === 'aim' ? 1 - 0.5 * t : p.mood === 'dive' ? 0.5 : 0.5 + 0.5 * t;
      p.wings.setPosition(at.x, y).setScale(small);
      if (p.mood !== 'round') p.wings.setAlpha(WINGS_ALPHA + (1 - WINGS_ALPHA) * (p.mood === 'aim' ? t : p.mood === 'dive' ? 1 : 1 - t));
      if (p.mood === 'round') {
        // 화면에서 가는 쪽(돌린 화면에서도 맞게 두 점을 견준다)
        const next = p.turn + p.way * 0.2;
        const a = gridToWorld(Math.cos(p.turn), Math.sin(p.turn));
        const b = gridToWorld(Math.cos(next), Math.sin(next));
        const f = `${(Math.round((Math.atan2((b.y - a.y) * 2, b.x - a.x) / (Math.PI * 2)) * WINGS_DIRS) + WINGS_DIRS) % WINGS_DIRS}`;
        if (p.wings.frame.name !== f) p.wings.setFrame(f);
      }
      keepDepth(p.wings, depth);
    }
    if (p.mood === 'round' || p.mood === 'aim') return;
    const up = p.mood === 'dive' ? 1 - t * t : p.mood === 'soar' ? t * t : 0;
    const float = FLOAT[m.pack.lead] ?? 0;
    const side = (m.flip ? -1 : 1) * up * 54;
    // 앉아서는 가끔 움찔한다.
    const twitch = p.mood === 'sit' ? Math.max(0, Math.sin((now + m.late * 13) / 190)) * (Math.floor((now + m.late * 13) / 1190) % 2 ? 1.6 : 0) : 0;
    m.image.setPosition(at.x + side, y + 5 - float - DIVE_H * up - twitch).setAlpha(p.mood === 'soar' ? Math.min(1, (1 - t) * 2.2) : p.mood === 'dive' ? Math.min(1, t * 4) : 1);
    if (m.image.flipX !== m.flip) m.image.setFlipX(m.flip);
    m.shadow.setPosition(at.x, y);
    m.tag.setPosition(at.x, y - m.image.height - float - 1 + (TAG_DOWN[m.pack.lead] ?? 0));
    keepDepth(m.shadow, depth);
    keepDepth(m.image, depth + 0.8);
  }

  /** 화면 안인지, 물 위로 나왔는지에 맞춰 보이고 숨긴다 */
  private reveal(m: Mob) {
    if (m.perch) {
      const { mood, wings } = m.perch;
      m.image.setVisible(m.shown && mood !== 'round' && mood !== 'aim');
      m.shadow.setVisible(m.shown && mood === 'sit');
      m.tag.setVisible(m.shown && this.tagsShown && mood === 'sit');
      wings.setVisible(m.shown && mood !== 'sit');
      return;
    }
    const { shown, lurk, hunt } = m;
    const out = lurk ? lurk.rise > 0 : !hunt || hunt.body;
    m.image.setVisible(shown && out && m.cover?.open !== false);
    m.shadow.setVisible(shown && !lurk && out);
    m.tag.setVisible(shown && this.tagsShown && !hidden(m));
    lurk?.ripple.setVisible(shown);
    m.cover?.back.setVisible(shown);
    m.cover?.front.setVisible(shown);
    m.cover?.lamp.setVisible(shown && !m.cover.open);
    m.cover?.shape.setVisible(shown && !m.cover.open);
    hunt?.eyes.setVisible(shown && hunt.mood === 'hid');
    hunt?.stars?.setVisible(shown && hunt.daze > 0);
  }

  /** 장의 색을 곱한다 */
  private shade(image: Phaser.GameObjects.Image) {
    const tone = SHADE[this.sheet];
    image.setTintMode(Phaser.TintModes.MULTIPLY);
    if (tone) image.setTint(tone);
    else image.clearTint();
  }
  /** 구름이 속에서 밝아진다(0이면 그대로) */
  glow(spot: SpotKey, k: number) {
    const { cover } = this.all.get(spot) ?? {};
    if (cover && !cover.until) cover.k = k;
  }

  /** 구름을 ms 동안 걷어 낸다. 그동안 무리는 그 자리에 멈춘다. slow면 천천히 걷힌다. 걷었으면 true */
  bare(spot: SpotKey, ms: number, slow = false) {
    const m = this.all.get(spot);
    if (!m?.cover || m.busy || m.cover.until) return false;
    const { scene } = this.host;
    const { back, front } = m.cover;
    m.cover.k = 0;
    m.cover.open = true;
    m.cover.until = scene.time.now + ms;
    // 번개를 받은 동안은 제 색 그대로다.
    m.image.clearTint();
    m.still = false;
    this.lookedAt = -1;
    this.reveal(m);
    scene.tweens.killTweensOf([back, front]);
    const duration = slow ? COVER_ON_MS * 2 : COVER_OFF_MS;
    scene.tweens.add({ targets: back, alpha: 0.18, duration });
    scene.tweens.add({ targets: front, alpha: 0, duration });
    return true;
  }

  /** 구름에 가린 무리: 다음 칸으로 흘러가고, 걷힌 때가 끝나면 다시 덮인다 */
  private shroud(m: Mob, cover: Cover, now: number, passed: number) {
    if (cover.until && now < cover.until) {
      m.stepAt += passed;
      return;
    }
    if (cover.until) {
      cover.until = 0;
      this.lookedAt = -1;
      this.reveal(m);
      const settle = () => {
        if (m.busy || cover.until) return;
        cover.open = false;
        this.shade(m.image);
        this.reveal(m);
        this.host.scene.tweens.add({ targets: cover.shape.setAlpha(0), alpha: 1, duration: COVER_ON_MS });
      };
      this.host.scene.tweens.add({ targets: cover.back, alpha: PUFF_ALPHA[0], duration: COVER_ON_MS });
      this.host.scene.tweens.chain({ targets: cover.front, tweens: [{ alpha: 1, duration: COVER_ON_MS, onComplete: settle }, { alpha: PUFF_ALPHA[1], duration: COVER_ON_MS }] });
    }
    if (!cover.open && m.shown) {
      // 이따금 뒤에서 옅은 빛이 번져 그림자가 또렷해진다.
      const t = ((now + m.late * 7) % LAMP_EVERY_MS) / LAMP_MS;
      const light = Math.max(cover.k, calm?.matches ? LAMP_STILL : t < 1 ? LAMP_ALPHA * Math.sin(t * Math.PI) : 0);
      if (Math.abs(light - cover.lamp.alpha) > 0.02 || (!light && cover.lamp.alpha)) cover.lamp.setAlpha(light);
    }
    if (now < m.stepAt + m.pace) return;
    cover.step = (cover.step + 1) % cover.cells.length;
    const [x, y] = cover.cells[cover.step];
    m.from = m.tile;
    m.tile = { x, y };
    m.stepAt = now;
    m.pace = cover.ms;
    m.still = false;
    const right = gridToWorld(x, y).x - gridToWorld(m.from.x, m.from.y).x;
    if (right) m.flip = right > 0;
  }

  /** 도는 무리: 다 왔으면 바로 다음 칸으로 간다 */
  /** 재를 뒤집어써도 닿으면 싸운다. 내디딘 걸음만 마치고 그 자리에서 둘러본다. */
  ash(spot: SpotKey, until: number) {
    const m = this.all.get(spot);
    if (!m?.loop || m.busy) return;
    m.loop.ash = { until, look: this.host.scene.time.now + 550 };
    m.image.setTint(0xbab1ae);
  }
  private circle(m: Mob, loop: Loop, now: number) {
    if (loop.ash) {
      if (now < loop.ash.until) {
        if (now >= loop.ash.look) {
          loop.ash.look = now + 640;
          m.flip = !m.flip;
          m.still = false;
        }
        return;
      }
      loop.ash = undefined;
      this.shade(m.image);
    }
    if (now < m.stepAt + m.pace) return;
    loop.step = (loop.step + 1) % loop.cells.length;
    const [x, y] = loop.cells[loop.step];
    m.from = m.tile;
    m.tile = { x, y };
    // 넘친 때를 이어 세어 빠르기가 고르다.
    m.stepAt = now - m.stepAt - m.pace < 100 ? m.stepAt + m.pace : now;
    m.pace = loop.ms;
    m.still = false;
    const right = gridToWorld(x, y).x - gridToWorld(m.from.x, m.from.y).x;
    if (right) m.flip = right > 0;
  }

  /** 도는 무리가 가장 가까운 칸에서 떠올라 멈춘다. release까지 떠 있고, 그동안에도 닿는다 */
  trap(spot: SpotKey) {
    const m = this.all.get(spot);
    if (!m?.loop || m.busy || m.adrift) return false;
    const now = this.host.scene.time.now;
    const { loop } = m;
    if (now - m.stepAt < m.pace / 2) {
      loop.step = (loop.step + loop.cells.length - 1) % loop.cells.length;
      m.tile = m.from;
    }
    m.from = m.tile;
    m.stepAt = now - m.pace;
    m.adrift = { up: 0, at: now };
    return true;
  }
  /** 떠 있던 무리가 내려앉는다. 다 내려앉으면 다시 돈다 */
  release(spot: SpotKey) {
    const m = this.all.get(spot);
    const air = m?.adrift;
    if (!m || !air) return;
    const { scene } = this.host;
    m.adrift = { up: air.up, at: Infinity };
    scene.tweens.add({ targets: m.adrift, up: 0, duration: DRIFT_FALL_MS, ease: 'Quad.easeIn', onUpdate: () => this.place(m, 0), onComplete: () => (m.adrift = null) });
  }
  private bob(m: Mob, air: NonNullable<Mob['adrift']>, now: number) {
    if (air.at > now) return;
    const t = Math.min(1, (now - air.at) / DRIFT_RISE_MS);
    air.up = DRIFT_UP * t * (2 - t) + (calm?.matches ? 0 : DRIFT_BOB * Math.sin(((now - air.at) / DRIFT_BOB_MS) * Math.PI * 2) * t);
    m.still = false;
  }

  /** 도는 무리가 back칸 앞서 지나온 자리(칸, 소수). 도는 무리가 아니면 null */
  trail(spot: SpotKey, back: number): { x: number; y: number } | null {
    const m = this.all.get(spot);
    if (!m?.loop) return null;
    const { cells, step } = m.loop;
    const t = Math.min(1, Math.max(0, (this.host.scene.time.now - m.stepAt) / m.pace));
    const at = step - 1 + t - back + cells.length * 2;
    const i = Math.floor(at);
    const [ax, ay] = cells[i % cells.length];
    const [bx, by] = cells[(i + 1) % cells.length];
    return { x: ax + (bx - ax) * (at - i), y: ay + (by - ay) * (at - i) };
  }

  /** 소리(from)를 들은 무리가 to로 모여 ms 동안 귀를 기울인 뒤 제 터로 돌아간다. 듣는 중에 다시 부르면 처음부터 듣는다 */
  lure(spot: SpotKey, to: Tile, from: Tile, ms: number) {
    const m = this.all.get(spot);
    if (!m || m.busy || m.loop || m.cover || m.perch || m.lurk || m.hunt) return;
    if (!m.lure) this.flinch(spot);
    m.lure = { from, ms, until: 0, home: false };
    const [middle] = m.ground;
    m.on = new Set([...m.ground, ...this.reach(middle.x, middle.y, LURE_FAR)].map((t) => keyOf(t.x, t.y)));
    m.way = this.plot(m, [to], false);
  }
  /** 소리를 듣고 모이거나 귀를 기울이는 중인지 */
  luring(spot: SpotKey) {
    const lure = this.all.get(spot)?.lure;
    return !!lure && !lure.home;
  }
  private heed(m: Mob, lure: Lure, me: Tile, now: number) {
    if (now < m.stepAt + m.pace) return;
    const { scene } = this.host;
    if (lure.home) {
      if (this.march(m, me, now, FLEE_STEP_MS, true)) return;
      // 내가 길을 막고 있으면 비킬 때까지 기다린다.
      if (m.way?.get(keyOf(m.tile.x, m.tile.y))) return;
      m.lure = null;
      m.way = null;
      m.on = new Set(m.ground.map((t) => keyOf(t.x, t.y)));
      return;
    }
    if (!lure.until) {
      if (this.march(m, me, now, LURE_STEP_MS, true)) return;
      lure.until = now + lure.ms;
      m.way = null;
      m.flip = gridToWorld(lure.from.x, lure.from.y).x > gridToWorld(m.x + 0.5, m.y + 0.5).x;
      m.still = false;
      scene.tweens.add({ targets: m.image, angle: m.flip ? LURE_LEAN : -LURE_LEAN, duration: 220, ease: 'Sine.easeOut' });
      return;
    }
    if (now < lure.until) return;
    lure.home = true;
    m.way = this.plot(m, m.ground, false);
    scene.tweens.add({ targets: m.image, angle: 0, duration: 220, ease: 'Sine.easeInOut' });
  }

  /** 물속 무리: 내가 곁에 오면 솟고 물러나면 가라앉는다. 물결은 화면 안일 때만 넘긴다 */
  private wade(m: Mob, lurk: Lurk, me: Tile, now: number, passed: number) {
    const far = Math.hypot(m.x - me.x, m.y - me.y);
    const { round } = lurk;
    if (round && !lurk.up) {
      if (far > LURK_FAR) lurk.near = 0;
      else if (far <= LURK_NEAR) lurk.near ||= now;
      if (now >= m.stepAt + m.pace) {
        lurk.step = (lurk.step + 1) % round.cells.length;
        const [x, y] = round.cells[lurk.step];
        m.from = m.tile;
        m.tile = { x, y };
        m.stepAt = now;
        m.pace = round.ms;
        m.still = false;
      }
    }
    if (lurk.up ? far > LURK_FAR && !lurk.stay : round ? lurk.near > 0 && now - lurk.near >= ROUND_RISE_MS : far <= LURK_NEAR) {
      lurk.up = !lurk.up;
      lurk.at = now;
      if (lurk.up) {
        m.flip = gridToWorld(me.x, me.y).x > gridToWorld(m.x, m.y).x;
        sound.play('plain_rise');
      }
      this.lookedAt = -1;
      this.reveal(m);
    }
    const goal = lurk.up ? 1 : 0;
    if (lurk.rise !== goal) {
      lurk.rise = lurk.up ? Math.min(1, lurk.rise + passed / RISE_MS) : Math.max(0, lurk.rise - passed / RISE_MS);
      m.still = false;
      this.reveal(m);
    }
    if (!m.shown) return;
    const frame = `${Math.floor((now + m.late * 7) / RIPPLE_MS) % RIPPLE_FRAMES}`;
    if (lurk.ripple.frame.name !== frame) lurk.ripple.setFrame(frame);
  }

  /** goals까지 남은 걸음을 칸마다 센다(m이 걸을 수 있는 칸 안에서). dark면 빛 안의 칸으로는 가지 않는다 */
  private plot(m: Mob, goals: readonly Tile[], dark: boolean) {
    const { world } = this.host;
    const lit = m.hunt?.stars ? undefined : this.host.lit;
    const far = new Map<number, number>();
    const line = [...goals];
    for (const t of line) far.set(keyOf(t.x, t.y), 0);
    for (let i = 0; i < line.length; i++) {
      const next = far.get(keyOf(line[i].x, line[i].y))! + 1;
      for (const [dx, dy] of DIRS) {
        const x = line[i].x - dx;
        const y = line[i].y - dy;
        const key = keyOf(x, y);
        if (far.has(key) || !m.on.has(key) || (dark && lit?.(x, y)) || !world.canStep({ x, y }, dx, dy)) continue;
        far.set(key, next);
        line.push({ x, y });
      }
    }
    return far;
  }

  /** 정해진 길(way)을 한 칸 걷는다. 다 왔거나 막혔으면 false. shy면 내 곁으로는 가지 않는다 */
  private march(m: Mob, me: Tile, now: number, step: number, shy: boolean) {
    const { world } = this.host;
    const lit = m.hunt?.stars ? undefined : this.host.lit;
    const here = m.way?.get(keyOf(m.tile.x, m.tile.y));
    if (!m.way || !here) return false;
    const bright = lit?.(m.tile.x, m.tile.y);
    let best: Tile | null = null;
    let least = here;
    for (const [dx, dy] of DIRS) {
      const to = { x: m.tile.x + dx, y: m.tile.y + dy };
      const far = m.way.get(keyOf(to.x, to.y));
      if (far === undefined || far >= least || (!bright && lit?.(to.x, to.y)) || (shy && cheb(to, me) <= 1) || this.at(to) || !world.canStep(m.tile, dx, dy)) continue;
      least = far;
      best = to;
    }
    if (!best) return false;
    m.from = m.tile;
    m.tile = best;
    m.stepAt = now;
    m.pace = step * Math.hypot(best.x - m.from.x, best.y - m.from.y);
    m.still = false;
    const right = gridToWorld(best.x, best.y).x - gridToWorld(m.from.x, m.from.y).x;
    if (right) m.flip = right > 0;
    return true;
  }

  /** 빛 안에 있으면 빛 밖의 제 칸으로 나갈 길을 잡는다 */
  private flee(m: Mob) {
    const lit = m.hunt?.stars ? undefined : this.host.lit;
    if (!lit?.(m.tile.x, m.tile.y)) return false;
    const out: Tile[] = [];
    for (const key of m.on) if (!lit(Math.floor(key / 1000), key % 1000)) out.push({ x: Math.floor(key / 1000), y: key % 1000 });
    m.way = this.plot(m, out, false);
    return true;
  }

  /** 빛에 들어선 무리: 눈이 부셔 멈췄다가, 풀리면 돌아간다. 눈이 부신 동안이면 true */
  private dazed(m: Mob, hunt: Hunt, stars: Phaser.GameObjects.Image, now: number) {
    if (!hunt.daze) {
      if (hunt.mood !== 'up' || now < hunt.at + HUNT_WAKE_MS || now < m.stepAt + m.pace || !this.host.lit?.(m.tile.x, m.tile.y)) return false;
      hunt.daze = now + DAZE_MS;
      m.way = null;
      m.still = false;
      this.reveal(m);
      sound.play('trip_wake');
      this.flinch(m.spot);
      this.host.scene.tweens.add({ targets: m.image, angle: { from: -4, to: 4 }, duration: 210, yoyo: true, repeat: 3, ease: 'Sine.easeInOut', onComplete: () => m.image.setAngle(0) });
    }
    if (now >= hunt.daze) {
      hunt.daze = 0;
      this.reveal(m);
      this.lose(m, hunt, now);
      return false;
    }
    if (m.shown) {
      const frame = `${Math.floor(now / STARS_MS) % STARS_FRAMES}`;
      if (stars.frame.name !== frame) stars.setFrame(frame);
    }
    return true;
  }

  /** 쫓는 무리: 알아채고, 드러나고, 쫓고, 놓치고, 돌아가 다시 눈만 남는다. 길은 1초에 네 번까지만 찾는다 */
  private prowl(m: Mob, hunt: Hunt, me: Tile, now: number, calm: boolean) {
    if (hunt.stars && this.dazed(m, hunt, hunt.stars, now)) return;
    // 눈이 부시는 무리는 빛을 피하지 않는다.
    const lit = hunt.stars ? undefined : this.host.lit;
    const cell = keyOf(me.x, me.y);
    if (hunt.stars && hunt.camp !== -2) {
      if (hunt.camp === -1) hunt.camp = cell;
      if (hunt.camp === cell) hunt.wary = now + HUNT_LEAVE_MS;
      else hunt.camp = -2;
    }
    const far = Math.hypot(m.x - me.x, m.y - me.y);
    if (far > HUNT_NEAR + 2) hunt.wary = Math.min(hunt.wary, now);
    else if (calm) hunt.wary = Math.max(hunt.wary, now + HUNT_WARY_MS);
    const open = !calm && m.on.has(cell) && !lit?.(me.x, me.y);
    const standing = now >= m.stepAt + m.pace;
    if (hunt.mood !== 'up') {
      if (open && far <= HUNT_NEAR && now >= hunt.wary && standing) this.show(m, hunt, me, now);
      else if (hunt.mood === 'home') {
        if (!standing || this.march(m, me, now, HOME_STEP_MS, true)) return;
        // 빛 안에 선 채면 먼저 나가고, 다 왔거나 길이 없으면 그 자리에서 숨는다.
        if (now < hunt.plotAt) return;
        hunt.plotAt = now + HUNT_PLOT_MS * 2;
        if (!this.flee(m) && (m.way = this.plot(m, m.ground, true)) && !this.march(m, me, now, HOME_STEP_MS, true)) this.hide(m, hunt, now);
      } else if (standing && lit?.(m.tile.x, m.tile.y)) {
        this.show(m, hunt, me, now, true);
      } else if (m.shown && now >= hunt.blinkAt) {
        const shut = hunt.eyes.visible;
        hunt.eyes.setVisible(!shut);
        // 가끔 두 번 이어 깜박인다.
        hunt.blinkAt = now + (shut || Math.random() < 0.2 ? BLINK_MS : 1800 + Math.random() * 3600);
      }
      return;
    }
    if (!open) return this.lose(m, hunt, now);
    if (!standing || now < hunt.at + HUNT_WAKE_MS) return;
    if (hunt.goal !== cell && now >= hunt.plotAt) {
      hunt.goal = cell;
      hunt.plotAt = now + HUNT_PLOT_MS;
      m.way = this.plot(m, [me], true);
      if (!m.way.has(keyOf(m.tile.x, m.tile.y))) return this.lose(m, hunt, now);
    }
    this.march(m, me, now, HUNT_STEP_MS, false);
  }

  /** 모습을 드러낸다. home이면 쫓지 않고 돌아갈 길로 나선다 */
  private show(m: Mob, hunt: Hunt, me: Tile, now: number, home = false) {
    const { scene } = this.host;
    const was = hunt.body;
    hunt.mood = home ? 'home' : 'up';
    hunt.body = true;
    // 돌아가던 것이 다시 알아채도 같은 만큼 머뭇거린다.
    hunt.at = now;
    hunt.goal = -1;
    hunt.plotAt = 0;
    m.way = null;
    m.flip = gridToWorld(me.x, me.y).x > gridToWorld(m.x, m.y).x;
    m.still = false;
    scene.tweens.killTweensOf([m.image, m.shadow]);
    if (!was) for (const obj of [m.image, m.shadow]) obj.setAlpha(0);
    scene.tweens.add({ targets: [m.image, m.shadow], alpha: 1, duration: SHOW_MS });
    m.tag.setAlpha(1);
    this.lookedAt = -1;
    this.reveal(m);
    if (!home) sound.play('trip_chase');
  }

  private lose(m: Mob, hunt: Hunt, now: number) {
    hunt.mood = 'home';
    hunt.wary = Math.max(hunt.wary, now + HUNT_LOST_MS);
    hunt.plotAt = now;
    m.way = null;
  }

  private hide(m: Mob, hunt: Hunt, now: number) {
    hunt.mood = 'hid';
    hunt.blinkAt = now + 1500;
    m.way = null;
    m.still = false;
    this.lookedAt = -1;
    this.reveal(m);
    const { scene } = this.host;
    scene.tweens.killTweensOf([m.image, m.shadow]);
    scene.tweens.add({
      targets: [m.image, m.shadow],
      alpha: 0,
      duration: HIDE_MS,
      onComplete: () => {
        hunt.body = false;
        this.reveal(m);
      },
    });
  }

  /** 화면에 군주를 담을 때 쓰는 이름표. 발밑 높이와 떠 있는 높이가 이미 들어 있다. */
  nameTag(spot: SpotKey) {
    return this.all.get(spot)?.tag;
  }

  /** 서 있는 몬스터들 */
  get list(): readonly PlainMob[] {
    return [...this.all.values()];
  }

  /** 길찾기가 피할 칸: 몬스터의 칸과 그 둘레(큰 것은 더 넓게) */
  crowded(x: number, y: number) {
    for (const m of this.all.values()) if (!m.busy && !aloft(m) && !(m.lurk?.round && !m.lurk.up) && Math.abs(m.tile.x - x) <= m.room && Math.abs(m.tile.y - y) <= m.room) return true;
    return false;
  }

  /** 눌러서 다가갈 칸. 물속의 것은 닿는 물가의 칸이고, 가라앉았으면 undefined */
  goalOf(spot: SpotKey, me: Tile): Tile | undefined {
    const m = this.all.get(spot);
    // 구름에 가린 것은 지금 떠 있는 칸으로 간다.
    if (m?.cover) return { x: Math.round(m.x), y: Math.round(m.y) };
    if (m && hidden(m)) return undefined;
    if (!m?.lurk) return m?.tile;
    let best: Tile | undefined;
    let near = Infinity;
    const { x: cx, y: cy } = m.tile;
    for (let y = cy - 2; y <= cy + 2; y++) {
      for (let x = cx - 2; x <= cx + 2; x++) {
        const far = Math.hypot(x - me.x, y - me.y);
        if (far >= near || Math.hypot(x - cx, y - cy) >= LURK_NEAR || !this.host.world.isWalkable(x, y)) continue;
        near = far;
        best = { x, y };
      }
    }
    return best;
  }

  /** 화면 자리(전투로 넘어가는 소용돌이의 가운데) */
  bodyOf(spot: SpotKey) {
    const m = this.all.get(spot);
    return m && { x: m.image.x, y: m.image.y - m.image.height / 2, top: m.image.y - m.image.height };
  }

  /** 그 무리가 선 땅의 화면 점 */
  footOf(spot: SpotKey) {
    const m = this.all.get(spot);
    return m && { x: m.shadow.x, y: m.shadow.y };
  }

  /** 그 무리의 그림. 보고 따라 그리는 데만 쓴다 */
  imageOf(spot: SpotKey): Phaser.GameObjects.Image | null {
    return this.all.get(spot)?.image ?? null;
  }

  /** 화면 점이 몬스터 그림이나 그 이름 위면 그 자리(앞에 그린 쪽) */
  hit(wx: number, wy: number): SpotKey | undefined {
    let best: Mob | undefined;
    for (const m of this.all.values()) {
      if (m.busy || !m.shown || (hidden(m) && !m.cover) || (best && best.image.depth >= m.image.depth)) continue;
      const { x, y, width, height } = m.image;
      const { tag } = m;
      const named = tag.visible && Math.abs(wx - tag.x) <= tag.displayWidth / 2 && wy <= tag.y && wy >= tag.y - tag.displayHeight;
      if (named || Math.abs(wx - x) <= (m.big ? width * 0.4 : (m.cover ? PUFF_W * 0.8 : width) / 2 + 3) && wy <= y + 4 && wy >= y - height - 4) best = m;
    }
    return best?.spot;
  }

  /** 1초에 한 번: 터의 몬스터가 갈 칸을 정한다. calm이면 내 곁으로는 오지 않는다 */
  private decide(now: number, me: Tile, calm: boolean) {
    const { world } = this.host;
    for (const m of this.all.values()) {
      if (m.ground.length < 2 || m.busy || m.perch || m.cover || m.loop || m.lure || m.way || now < m.stepAt + m.pace || this.flee(m)) continue;
      m.from = m.tile;
      if (Math.random() < REST_CHANCE) continue;
      const first = Math.floor(Math.random() * DIRS.length);
      for (let i = 0; i < DIRS.length; i++) {
        const [dx, dy] = DIRS[(first + i * 3) % DIRS.length];
        const to = { x: m.tile.x + dx, y: m.tile.y + dy };
        if (!m.on.has(keyOf(to.x, to.y)) || !world.canStep(m.tile, dx, dy) || this.at(to) || this.host.lit?.(to.x, to.y) || (calm && cheb(to, me) <= 1)) continue;
        m.tile = to;
        m.stepAt = now + m.late;
        m.pace = STEP_MS;
        m.still = false;
        const right = gridToWorld(to.x, to.y).x - gridToWorld(m.from.x, m.from.y).x;
        if (right) m.flip = right > 0;
        break;
      }
    }
    this.stats.steps++;
  }

  /** 내가 칸을 옮겼거나 몬스터가 걸음을 정했을 때만: 가까운 것의 이름(서로 겹치면 가까운 쪽만)과, 나를 가린 큰 것의 비침을 맞춘다 */
  private look(me: Tile, zoom: number) {
    const cell = keyOf(me.x, me.y);
    if (cell === this.lookedAt && zoom === this.zoom) return;
    this.lookedAt = cell;
    this.zoom = zoom;
    const { scene, world } = this.host;
    const mine = gridToWorld(me.x + 0.5, me.y + 0.5);
    mine.y -= world.walkLift(me.x, me.y, me.x, me.y, 1);
    const depth = depthOf(me.x, me.y);
    const used: { x: number; y: number; w: number; h: number }[] = [];
    const list = [...this.all.values()].sort((a, b) => +b.big - +a.big || cheb(a.tile, me) - cheb(b.tile, me));
    for (const m of list) {
      if (hidden(m)) continue;
      const { width, height } = m.image;
      if (m.big) {
        const faded = depth < m.image.depth && Math.abs(mine.x - m.image.x) < width * 0.45 && mine.y < m.image.y - 6 && mine.y > m.image.y - height - 6;
        if (faded !== m.faded) {
          m.faded = faded;
          scene.tweens.add({ targets: m.image, alpha: faded ? FADED : 1, duration: 160 });
        }
      }
      const near = m.big || cheb(m.tile, me) <= NAME_NEAR;
      const look = lookOf(m.pack);
      const marked = this.targets?.has(m.pack.spot);
      let key = near ? tagTexture(scene, look, this.nameOf(m.pack.lead), marked) : '';
      if (near) {
        // 걸어갈 칸에서의 자리로 견준다.
        const at = gridToWorld(m.tile.x + 0.5, m.tile.y + 0.5);
        const { width: w, height: h } = scene.textures.get(key).getSourceImage();
        const box = { x: at.x, y: at.y - world.walkLift(m.tile.x, m.tile.y, m.tile.x, m.tile.y, 1) - height, w: w / zoom, h: h / zoom };
        if (!m.big && used.some((u) => Math.abs(u.x - box.x) < (u.w + box.w) / 2 && Math.abs(u.y - box.y) < Math.max(u.h, box.h))) key = '';
        else used.push(box);
      }
      m.named = !!key;
      key ||= tagTexture(scene, look, '', marked);
      if (m.tag.texture.key !== key) m.tag.setTexture(key);
      if (m.tag.scaleX !== 1 / zoom) m.tag.setScale(1 / zoom);
    }
  }

  update(me: Tile, calm: boolean) {
    const t0 = performance.now();
    const { scene } = this.host;
    const now = scene.time.now;
    const passed = Math.min(100, now - this.lastAt);
    this.lastAt = now;
    if (now >= this.turnAt && !this.host.hold?.()) {
      this.turnAt = now + TURN_MS;
      this.decide(now, me, calm);
      this.lookedAt = -1;
    }
    this.look(me, scene.cameras.main.zoom);
    const view = scene.cameras.main.worldView;
    let seen = 0;
    for (const m of this.all.values()) {
      if (m.perch) {
        if (m.busy) continue;
        this.hover(m, m.perch, me, now, passed, calm);
        const c = gridToWorld(m.x + 0.5, m.y + 0.5);
        const near = c.x > view.x - VIEW_MARGIN && c.x < view.right + VIEW_MARGIN && c.y > view.y - VIEW_MARGIN && c.y < view.bottom + VIEW_MARGIN + DIVE_H;
        if (near !== m.shown) {
          m.shown = near;
          this.reveal(m);
        }
        if (!near) continue;
        seen++;
        this.placePerch(m, m.perch, now);
        continue;
      }
      if (!m.busy) {
        if (m.hunt) this.prowl(m, m.hunt, me, now, calm);
        else if (m.lure) this.heed(m, m.lure, me, now);
        else if (m.way && now >= m.stepAt + m.pace && !this.march(m, me, now, FLEE_STEP_MS, true) && !this.host.lit?.(m.tile.x, m.tile.y)) m.way = null;
      }
      if (m.cover && !m.busy) this.shroud(m, m.cover, now, passed);
      if (m.adrift && !m.busy) this.bob(m, m.adrift, now);
      else if (m.loop && !m.busy) this.circle(m, m.loop, now);
      if (!m.busy && !m.big && this.host.seen?.() && Math.hypot(m.x - me.x, m.y - me.y) < HEED) {
        const side = gridToWorld(me.x, me.y).x - gridToWorld(m.x, m.y).x;
        if (Math.abs(side) > 4 && m.flip !== side > 0) {
          m.flip = side > 0;
          m.still = false;
        }
      }
      const t = Math.min(1, Math.max(0, (now - m.stepAt) / m.pace));
      m.x = m.from.x + (m.tile.x - m.from.x) * t;
      m.y = m.from.y + (m.tile.y - m.from.y) * t;
      if (m.busy) continue;
      const at = gridToWorld(m.x + 0.5, m.y + 0.5);
      const inside = at.x > view.x - VIEW_MARGIN && at.x < view.right + VIEW_MARGIN && at.y > view.y - VIEW_MARGIN && at.y < view.bottom + VIEW_MARGIN + m.image.height;
      if (inside !== m.shown) {
        m.shown = inside;
        m.still = false;
        this.reveal(m);
      }
      if (m.lurk) this.wade(m, m.lurk, me, now, passed);
      if (!inside) continue;
      seen++;
      if (t < 1 || !m.still) this.place(m, now, t);
      m.still = t >= 1;
      if (m.ground.length < 2 && m.image.visible) {
        const breath = 1 + 0.018 * Math.sin((now / BREATH_MS) * Math.PI * 2 + m.late);
        if (Math.abs(breath - m.image.scaleY) > 0.004) m.image.scaleY = breath;
      }
    }
    this.stats.frames++;
    this.stats.seen = seen;
    this.stats.ms += performance.now() - t0;
  }

  private place(m: Mob, _now: number, t = 1) {
    if (m.perch) return this.placePerch(m, m.perch, this.host.scene.time.now);
    const at = gridToWorld(m.x + 0.5, m.y + 0.5);
    const ground = this.host.world.walkLift(m.from.x, m.from.y, m.tile.x, m.tile.y, t);
    // 그림이 한 장이라 걸음마다 두 번 가볍게 뛴다.
    const hop = t < 1 && !m.lurk && !m.cover ? HOP * Math.abs(Math.sin(t * Math.PI * 2)) : 0;
    const y = at.y - ground;
    const float = (FLOAT[m.pack.lead] ?? 0) + (m.adrift?.up ?? 0);
    m.image.setPosition(at.x, y + (m.big ? 8 : 5) - hop - float);
    if (m.image.flipX !== m.flip) m.image.setFlipX(m.flip);
    m.shadow.setPosition(at.x, y);
    let tall = m.image.height;
    if (m.mired) {
      const deep = Math.round(m.mired);
      tall -= Math.max(0, deep - Math.round(m.low));
      m.image.setCrop(0, 0, m.image.width, tall).setY(m.image.y + deep);
      m.shadow.setY(y + Math.round(m.low));
    }
    if (m.cover) {
      const { back, lamp, shape, front } = m.cover;
      for (const puff of [back, lamp, shape, front]) puff.setPosition(at.x, y + PUFF_DROP - Math.round(float * 0.7));
      if (shape.flipX !== m.flip) shape.setFlipX(m.flip);
    }
    if (m.lurk) {
      // 물낯 아래는 잘라 내고, 솟은 만큼만 물 위에 놓는다.
      const { width, height } = m.image;
      tall = Math.round(height * seenOf(m.lurk));
      m.image.setCrop(0, 0, width, tall).setY(y + 4 + height - tall);
      m.lurk.ripple.setPosition(at.x, y);
    }
    m.tag.setPosition(at.x, y + Math.round(m.low) - tall - float - 1 + (TAG_DOWN[m.pack.lead] ?? 0));
    if (m.hunt) {
      const [ex, ey] = EYES_AT[m.pack.lead] ?? [0, m.image.height * 0.7];
      m.hunt.eyes.setPosition(Math.round(at.x + (m.flip ? -ex : ex)), Math.round(y + 5 - float - ey));
      if (m.hunt.daze) m.hunt.stars?.setPosition(Math.round(at.x), Math.round(y + 7 - float - m.image.height));
    }
    // 깊이는 네 칸으로만 나눠 고친다(고칠 때마다 장면 전체를 다시 줄 세우므로).
    const depth = Math.round((t < 1 ? depthOf(m.x, m.y) : depthOf(m.tile.x, m.tile.y)) / 2.5) * 2.5;
    keepDepth(m.shadow, depth);
    if (m.lurk) keepDepth(m.lurk.ripple, depth);
    keepDepth(m.image, depth + 0.8);
    if (m.cover) {
      keepDepth(m.cover.back, depth + 0.4);
      keepDepth(m.cover.lamp, depth + 0.6);
      keepDepth(m.cover.shape, depth + 0.7);
      keepDepth(m.cover.front, depth + 1.2);
    }
  }

  /** 화면을 돌린 뒤 모두 다시 놓는다 */
  redraw() {
    for (const m of this.all.values()) {
      const t = m.x === m.tile.x && m.y === m.tile.y ? 1 : 0.5;
      this.place(m, 0, t);
    }
  }

  /** (x, y)가 그 무리의 등이나 옆인지. 그림이 왼쪽이나 오른쪽만 보므로 화면에서 앞의 60도씩을 앞으로 친다 */
  behind(spot: SpotKey, x: number, y: number) {
    const m = this.all.get(spot);
    if (!m) return false;
    const a = gridToWorld(m.x, m.y);
    const b = gridToWorld(x, y);
    const dx = (b.x - a.x) * (m.flip ? 1 : -1);
    return dx < 0.5 * Math.hypot(dx, (b.y - a.y) * 2);
  }

  /** 먼저 와 서 있던 내 위로 내려앉았는지, 솟기 전의 물결에 닿았는지, 빛에 눈이 부신 동안인지, 구름이 걷힌 동안인지 */
  caught(spot: SpotKey) {
    const m = this.all.get(spot);
    return m?.perch?.caught === true || (!!m?.lurk?.round && !m.lurk.up) || !!m?.hunt?.daze || !!m?.cover?.until;
  }

  /** 움찔한다: 살짝 뛰었다 내려온다 */
  flinch(spot: SpotKey) {
    const m = this.all.get(spot);
    if (m) this.host.scene.tweens.add({ targets: m.image, y: m.image.y - 9, duration: 80, ease: 'Quad.easeOut', yoyo: true });
  }

  /** 크게 맞아 휘청인다 */
  stagger(spot: SpotKey) {
    const m = this.all.get(spot);
    if (!m) return;
    const { scene } = this.host;
    const side = m.flip ? -1 : 1;
    m.image.setTint(0xffb09a);
    scene.time.delayedCall(90, () => m.image.active && this.shade(m.image));
    scene.tweens.chain({ targets: m.image, tweens: [{ angle: side * 13, duration: 90, ease: 'Quad.easeOut' }, { angle: side * -5, duration: 170 }, { angle: 0, duration: 200, ease: 'Sine.easeOut' }] });
  }

  /** 물속 무리에 닿을 수 있는지: 다 솟은 뒤거나, 도는 무리면 솟기 전에 물결에 맞닿았을 때 */
  private reached(m: Mob, lurk: Lurk, x: number, y: number, now: number) {
    if (lurk.up) return now - lurk.at >= RISE_MS + (lurk.round ? ROUND_WAIT_MS : LURK_WAIT_MS);
    return !!lurk.round && Math.hypot(m.x - x, m.y - y) <= ROUND_TOUCH;
  }

  /** 진흙에 빠진다: 아래쪽이 deep(px)만큼 잠기고 그대로 있다 */
  async mire(spot: SpotKey, deep: number, ms: number) {
    const m = this.all.get(spot);
    if (!m) return;
    await new Promise<void>((done) => {
      this.host.scene.tweens.add({ targets: m, mired: deep, duration: ms, ease: 'Quad.easeIn', onUpdate: () => this.place(m, 0), onComplete: () => done(), onStop: () => done() });
    });
  }

  /** 꺼지는 땅에 선 무리: 발이 deep(px)만큼 내려가고, 땅은 low(px)만큼 꺼져 있다. 그 차이만큼 땅에 묻혀 보인다 */
  sink(spot: SpotKey, deep: number, low: number) {
    const m = this.all.get(spot);
    if (!m) return;
    m.mired = deep;
    m.low = low;
    this.place(m, 0);
  }

  /** 내 그림(칸, 소수)에 닿은 몬스터. more는 더 멀리서 닿는 만큼(칸)이고, only를 주면 그 무리만 본다 */
  touching(x: number, y: number, more = 0, only?: SpotKey): PlainMob | undefined {
    let best: Mob | undefined;
    let near = Infinity;
    const now = this.host.scene.time.now;
    for (const m of this.all.values()) {
      if ((only && m.spot !== only) || m.busy || (m.lurk && !this.reached(m, m.lurk, x, y, now)) || (m.hunt && !m.hunt.daze && (m.hunt.mood !== 'up' || now - m.hunt.at < HUNT_TOUCH_MS)) || (m.perch && (m.perch.mood !== 'sit' || (!m.perch.caught && now - m.perch.at < PERCH_TOUCH_MS)))) continue;
      const far = Math.hypot(m.x - x, m.y - y);
      if (far < m.touch + more && far < near) {
        near = far;
        best = m;
      }
    }
    return best;
  }

  /** 싸우러 간 동안 닿지 않게 하거나 되돌린다 */
  hold(spot: SpotKey, on: boolean) {
    const m = this.all.get(spot);
    if (m) m.busy = on;
  }

  /** 튕겨 올라 to에 떨어진다. 꼭대기는 high(px)이고, 그 뒤로는 그 칸에 선다. lie면 나동그라져 그만큼(ms) 누워 있다가 일어난다 */
  async toss(spot: SpotKey, to: Tile, ms: number, high: number, lie = 0) {
    const m = this.all.get(spot);
    if (!m) return;
    const { scene } = this.host;
    const was = m.tile;
    const v = { t: 0 };
    const first = m.image.depth;
    m.busy = true;
    scene.tweens.killTweensOf(m.image);
    m.image.setAngle(0).setAlpha(1).setScale(1);
    m.flip = gridToWorld(to.x, to.y).x < gridToWorld(was.x, was.y).x;
    m.from = m.tile = { ...to };
    await new Promise<void>((done) => {
      scene.tweens.add({
        targets: v,
        t: 1,
        duration: ms,
        onUpdate: () => {
          m.x = was.x + (to.x - was.x) * v.t;
          m.y = was.y + (to.y - was.y) * v.t;
          this.place(m, 0);
          const up = high * 4 * v.t * (1 - v.t);
          m.image.setY(m.image.y - up).setAngle((m.flip ? 1 : -1) * (lie ? 78 * Math.min(1, v.t * 1.6) : 26 * Math.sin(v.t * Math.PI)));
          m.tag.setY(m.tag.y - up);
          // 뜬 동안은 둘레의 것보다 앞이다.
          m.image.setDepth(Math.max(m.image.depth, v.t < 0.6 ? first : 0) + 12);
        },
        onComplete: () => done(),
        onStop: () => done(),
      });
    });
    if (!m.image.active) return;
    m.x = to.x;
    m.y = to.y;
    if (lie) scene.tweens.add({ targets: m.image, angle: 0, delay: lie, duration: 200 });
    else m.image.setAngle(0);
    m.busy = false;
    m.still = false;
    this.lookedAt = -1;
    this.place(m, 0);
  }

  /** 밖에서 끌고 다닌다: 그 자리(칸, 소수)에 놓는다. flip이 null이면 보던 쪽 그대로 */
  carry(spot: SpotKey, x: number, y: number, flip: boolean | null) {
    const m = this.all.get(spot);
    if (!m) return;
    Object.assign(m, { x, y, flip: flip ?? m.flip });
    this.place(m, 0, x === m.tile.x && y === m.tile.y ? 1 : 0.5);
  }

  /** 길목을 가로막는다: 내 앞 칸으로 한 걸음에 나선다 */
  bar(spot: SpotKey, to: Tile) {
    const m = this.all.get(spot);
    if (!m) return;
    const { scene } = this.host;
    const from = gridToWorld(m.x, m.y).x;
    m.from = m.tile;
    m.tile = { ...to };
    m.pace = STEP_MS;
    m.stepAt = scene.time.now - STEP_MS / 2;
    m.flip = gridToWorld(to.x, to.y).x > from;
    m.still = false;
  }

  /** 이겼다: 쓰러지며 사라진다 */
  fall(spot: SpotKey) {
    const m = this.all.get(spot);
    if (!m) return;
    this.all.delete(spot);
    m.busy = true;
    const { scene } = this.host;
    scene.tweens.killTweensOf([m.image, m.shadow]);
    m.hunt?.eyes.setVisible(false);
    m.hunt?.stars?.setVisible(false);
    m.perch?.wings.setVisible(false);
    if (m.cover) {
      for (const puff of [m.cover.back, m.cover.lamp, m.cover.shape, m.cover.front]) puff.setVisible(false);
      this.shade(m.image);
      m.image.setVisible(m.shown);
    }
    m.tag.setVisible(false);
    const { lurk } = m;
    if (lurk) {
      // 물속의 것은 쓰러지지 않고 가라앉는다.
      m.image.setVisible(m.shown);
      scene.tweens.add({ targets: lurk, rise: 0, duration: FALL_MS, onUpdate: () => this.place(m, 0) });
      scene.tweens.add({ targets: [m.image, lurk.ripple], alpha: 0, delay: FALL_MS * 0.4, duration: FALL_MS, onComplete: () => this.drop(m) });
      return;
    }
    scene.tweens.add({ targets: m.shadow, alpha: 0, duration: FALL_MS });
    scene.tweens.add({ targets: m.image, angle: m.flip ? -80 : 80, y: m.image.y - 3, duration: FALL_MS * 0.6, ease: 'Quad.easeIn' });
    scene.tweens.add({ targets: m.image, alpha: 0, delay: FALL_MS * 0.55, duration: FALL_MS, onComplete: () => this.drop(m) });
  }

  private drop(m: Mob) {
    for (const obj of partsOf(m)) {
      this.host.still(obj);
      obj.destroy();
    }
  }

  /** 인터페이스를 숨기면 머리 위 표시도 숨긴다 */
  showTags(on: boolean) {
    this.tagsShown = on;
    for (const m of this.all.values()) this.reveal(m);
  }

  destroy() {
    for (const m of this.all.values()) {
      this.host.scene.tweens.killTweensOf([...partsOf(m), ...(m.lurk ? [m.lurk] : []), ...(m.adrift ? [m.adrift] : [])]);
      this.drop(m);
    }
    this.all.clear();
  }
}
