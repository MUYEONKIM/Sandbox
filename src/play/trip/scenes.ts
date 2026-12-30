import { FEEL, type Tier } from './feel';
import { forkLooks, type ForkOf } from './forkScenes';
import { PAIR_CAST, PAIR_GAP, pairScenes, type PairCast } from './pairScenes';
import { GUEST_CAST, GUEST_DYES, GUEST_GAP, GUEST_SLIM, guestScenes, MIRRORED, type GuestCast } from './guestScenes';
import type { Art, Spark, Vfx } from './vfx';

/**
 * 기술 스물하나와 적의 공격, 상태의 장면(2026-12-27). 장면마다 기 모으기(cast) → 터짐(hit) → 여운이고, 여운은 다음 차례를 기다리게 하지 않는다.
 * 여기서는 무엇을 어디에 그릴지만 정한다. 언제 맞는지는 fight.ts가 CAST와 GAP으로 기다린다. 새 기술은 셋(CAST, casts, hits)에 한 줄씩 더한다.
 */
export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}
/** 기술을 쓴 때부터 첫 터짐까지(ms) */
export const CAST: Record<string, number> = {
  cut: 90, flurry: 230, stand: 120, pour: 170, shot: 200, cup: 260, hammer: 170, forge: 420, anvil: 200, point: 170, dose: 340, aid: 220,
  ray: 170, meteor: 300, chart: 150, pick: 100, rope: 300, gale: 330, pan: 150, flame: 260, meal: 220, bloom: 120, lantern: 160, ...PAIR_CAST, ...GUEST_CAST,
};
/** 여러 번 때리는 기술에서 다음 터짐까지 */
export const GAP: Record<string, number> = { flurry: 130, meteor: 90, pick: 130, flame: 90, gale: 70, ...PAIR_GAP, ...GUEST_GAP };
/** 기술과 적의 공격의 크기(배, 2026-12-29): 적과 배경이 보이게 조금 작게 그린다. 화면을 덮던 기술은 더 줄인다 */
const SLIM_ONE = 0.84;
const SLIM_FOE = 0.86;
const SLIM: Record<string, number> = { flurry: 0.72, shot: 0.74, cup: 0.76, forge: 0.7, dose: 0.7, meteor: 0.72, gale: 0.74, flame: 0.76, ...GUEST_SLIM };
/** 넓은 화면의 크기(배, 2026-12-30): 폭이 이 값을 넘는 만큼 조각을 줄인다. 휴대폰과 접는 폰은 1이라 그대로다. 1280에서 0.82, 1920에서 0.71 */
const LENS_FROM = 820;
const lensOf = (W: number) => (W <= LENS_FROM ? 1 : Math.max(0.68, 1 - 0.5 * (1 - LENS_FROM / W)));
/** 화면의 폭을 따라 넓어지는 장면: 넓은 화면에서 한 번 더 줄인다 */
const BROAD = ['gale', 'flame'];

/** 사람마다의 빛깔: 밝은 곳과 그늘 */
type Hue = readonly [number, number];
const SILVER: Hue = [0xffffff, 0x5cc4c4];
const CREAM: Hue = [0xfff6e2, 0xc98a4a];
const COFFEE: Hue = [0xffe0a6, 0x9a4f1c];
const STEAM: Hue = [0xfffaf0, 0xb9a48c];
const MOLTEN: Hue = [0xfff3b4, 0xf0480e];
const SOOT: Hue = [0x8a6a5a, 0x2a1a16];
const GLASS: Hue = [0xf4ffff, 0x3f9fdc];
const MINT: Hue = [0xeafff4, 0x3fae9a];
const NIGHT: Hue = [0xfff7d0, 0x5a62f0];
const GOLD: Hue = [0xfffbe0, 0xe0a030];
/** 승리의 빛: 흰 심을 누른 금빛이라 밝은 낮의 들판에서도 눈부시지 않다 */
const GILT: Hue = [0xffde8c, 0xdc962a];
const FROST: Hue = [0xffffff, 0x5f9fe8];
const HEMP: Hue = [0xffe6b8, 0xb06a2c];
const FLAME: Hue = [0xfff6bc, 0xff8412];
const IRON: Hue = [0xffffff, 0x9a8f86];
const LEAF: Hue = [0xfbffdc, 0x86b04a];
const BLOOD: Hue = [0xffe4d4, 0xd0281a];
const VENOM: Hue = [0xf2ffb0, 0x5f9a1c];
const GHOST: Hue = [0xf0fbff, 0x6f8fc0];
const DUST: Hue = [0xe8d8c0, 0x6e5a48];
const WATER: Hue = [0xf2ffff, 0x4f8f9c];
const SILK: Hue = [0xffffff, 0x9fb4c8];
const BARK: Hue = [0xf0d8a8, 0x7a4c28];
const BRIAR: Hue = [0xf4f8c8, 0x6f8f38];
const LEAFY: Hue = [0xeaffa8, 0x4f9a3a];
const MAPLE: Hue = [0xffe2a0, 0xd8581c];
const SHADOW: Hue = [0xf0e8ff, 0x5a48a0];
const POWDER: Hue = [0xfff6d8, 0xb8935a];
const SPIRIT: Hue = [0xe4fff4, 0x2fae90];
const PLUME: Hue = [0xffffff, 0x8a9ac8];
/** 순풍과 맞바람 */
const TAIL: Hue = [0xfffbe0, 0xf0b428];
const HEAD: Hue = [0xf2ecff, 0x7a62e0];
const STONE: Hue = [0xf4f0e8, 0x6c6a78];
const RUBBLE: Hue = [0xc8c4cc, 0x4a4858];
const OCHRE: Hue = [0xfff0b0, 0xb8821e];
const STEEL: Hue = [0xf4fbff, 0x5a86c8];
const IRONLIGHT = STEEL;
const GUSTY: Hue = [0xf0ffff, 0x4fa8a8];
/** 사람마다의 빛: 나, 첫 동료, 둘째 동료(style.css의 --l0~2와 같은 빛깔) */
const LIGHTS: Hue[] = [[0xfffbe0, 0xf4b41e], [0xffe6de, 0xf23e30], [0xe8f6ff, 0x3a86f6]];
/** 빨강에서 보라까지 */
const SEVEN: Hue[] = [[0xffe2dc, 0xee3e32], [0xffeed4, 0xf08426], [0xfffcd4, 0xe6c02a], [0xe6ffe2, 0x36bc58], [0xdefcff, 0x28b0d8], [0xe2e8ff, 0x4660f0], [0xf6e2ff, 0xa046ea]];
const WHITE: Hue = [0xffffff, 0xe6e8ff];
const PANE: Hue = [0xffffff, 0x96a6e6];
/** 번개, 먹구름, 빗물 */
const VOLT: Hue = [0xffffff, 0x4f8cff];
/** 멀리 번지는 번개. 넓게 덮어도 눈부시지 않다 */
const ARCLIGHT: Hue = [0x8fb6ff, 0x2f4fd6];
/** 휘두르는 돌기둥. 넓게 덮으니 흰 돌보다 어둡다 */
const COLUMN: Hue = [0xaab4c8, 0x3d4a68];
const STORM: Hue = [0xa8b0d2, 0x23284a];
const RAIN: Hue = [0xe6f2ff, 0x5c84b8];
/** 별빛은 은백색 하나다. 멀리 있는 별빛은 푸른 잿빛으로 가라앉는다 */
const STARLIT: Hue = [0xffffff, 0x9db4de];
const MOONLIT: Hue = [0xe4ecff, 0x5f7aae];
/** 되감는 시계의 옅은 금빛, 낡은 황동, 모래 */
const OLDGOLD: Hue = [0xfff2cc, 0xb48e48];
const BRASS: Hue = [0xf6dca4, 0x7e6034];
const SAND: Hue = [0xfff0d0, 0xa8895c];
/** 깨진 석판과 그 먼지, 어두운 칼, 어둠 앞에 까는 옅은 안개 */
const SLATE: Hue = [0x98a4ba, 0x2c3448];
const UMBRA: Hue = [0x56617c, 0x10141f];
const MIST: Hue = [0x3a475f, 0x182030];
/** 쇠가 부딪히는 흰 불꽃 */
const GLARE: Hue = [0xfffaf0, 0xb4ac98];
/** 떨어지는 별: 크게 지나가니 흰빛을 조금 눌러 눈부시지 않게 한다 */
const FALLING: Hue = [0xc6d4f0, 0x5a6c94];
/** 별이 떨어진 자리의 금과 재 */
const ASHEN: Hue = [0xe2e9f7, 0x55607a];
/** 얇고 어두운 낡은 고리 */
const TARNISH: Hue = [0xc2a468, 0x3a2e1c];
/** 별 아래의 어둠 */
const VOID: Hue = [0x05070e, 0x030409];
/** 밤 들판에서 뒤에 까는 어둠 */
const INKY: Hue = [0x0c0a20, 0x060512];
/** 메아리가 울리는 곳: 호박빛, 붉은 황토, 흙, 숯, 뼈, 뒤에 까는 어둠 */
const AMBERY: Hue = [0xffdf9a, 0xc8641a];
const REDOCHRE: Hue = [0xe2a05c, 0x8a2c14];
const EARTH: Hue = [0xdcb68a, 0x6c4427];
const CHAR: Hue = [0x5c463a, 0x1a100a];
const BONES: Hue = [0xfff0d6, 0x9c8060];
/** 넓게 덮는 발바닥. 눈부시지 않게 어둡다 */
const PAD: Hue = [0xdcb486, 0x5a3a24];
/** 적의 힘이 오를 때의 불빛 */
const KINDLED: Hue = [0xffc27a, 0xa83c16];
const PIT: Hue = [0x1a0f08, 0x0c0603];
/** 되풀이되는 그림자의 황토 */
const ECHOED: Hue = [0xf0c48c, 0x7c3f1c];
/** 물이 누르는 곳: 옥빛(센 빛은 이것 하나), 넓게 덮는 가라앉은 옥빛, 짙은 청록, 물거품, 상아빛, 바랜 산호빛, 흙탕, 뒤에 까는 어둠 */
const JADE: Hue = [0xc4ffdc, 0x1d9f6c];
const JADEDIM: Hue = [0x6fc49c, 0x17563f];
const DEEPSEA: Hue = [0x5c9c98, 0x103a3e];
const FOAM: Hue = [0xdcf2ea, 0x5f9d94];
const IVORY: Hue = [0xf4ecd4, 0x94876a];
const CORAL: Hue = [0xe0a288, 0x7e3d2e];
const SILT: Hue = [0xb4b096, 0x464c3e];
const RUSTMUD: Hue = [0xa8745c, 0x4a261e];
const TRENCH: Hue = [0x04191b, 0x021011];
/** 낙인이 찍히는 곳: 진홍의 불(센 빛은 이것 하나, 가운데는 옅은 살구빛), 넓게 덮는 가라앉은 진홍, 검은 쇠, 재, 낡은 종이, 뒤에 까는 어둠 */
const CRIMSON: Hue = [0xffd6b8, 0xb01026];
const CRIMDIM: Hue = [0xb8323a, 0x3c0710];
const BLACKIRON: Hue = [0xa8a2a4, 0x242026];
const ASHES: Hue = [0xb4aca6, 0x4a4446];
const PAGE: Hue = [0xc2b498, 0x1c130d];
const PAGE_BACK: Hue = [0x5c5144, 0x0e0908];
const PAGE_MID: Hue = [0x93866e, 0x140d0a];
const PAGE_FORE: Hue = [0xd8cbae, 0x1a110c];
const PAGE_SHADE: Hue = [0x080405, 0x040203];
/** 부서지는 쇠에 난 달아오른 금 */
const GLOWCRACK: Hue = [0xf0503c, 0x8a0c1c];
const PYRE: Hue = [0x120709, 0x070304];
/** 흡혈이 있는 곳: 흰 촛불(센 빛은 이것 하나), 포도주색 천과 그 안쪽, 되찾는 실의 옅은 보랏빛 포도주, 밤의 날개, 낡은 은, 도자기, 뒤에 까는 어둠 */
const CANDLE: Hue = [0xfffcf0, 0xc09a68];
const CANDLEDIM: Hue = [0xd8bc92, 0x5e4630];
const WINE: Hue = [0x86303a, 0x240a0e];
const WINEDEEP: Hue = [0x48181e, 0x100506];
const GAUZE: Hue = [0xb4a6c7, 0x45384e];
const THREAD: Hue = [0xd8a4c4, 0x6e3c5c];
const NIGHTWING: Hue = [0x74626e, 0x1a1118];
const NIGHTFAR: Hue = [0x46394a, 0x120c14];
const NEARWING: Hue = [0x54465a, 0x0e0a10];
const TARNSILVER: Hue = [0xdcdee6, 0x565c6c];
const PORCELAIN: Hue = [0xf6f1ea, 0x8e8890];
const GLOAM: Hue = [0x0b060b, 0x060306];
/** 모래늪이 있는 곳: 창백한 달빛(센 빛은 이것 하나), 뼈빛 모래와 그 그늘, 마른 황토, 닳은 돌, 마른 뼈, 붕대, 뒤에 까는 어둠 */
const MOONPALE: Hue = [0xf6f8ff, 0x8e9cba];
const DUNESAND: Hue = [0xcabfa6, 0x5e5546];
const SANDDIM: Hue = [0x948a76, 0x3e372c];
const SANDFAR: Hue = [0x6e6656, 0x2a251d];
/** 모래빛 획의 가장자리: 모래빛 바닥에 묻히지 않게 밑에 한 겹 깐다 */
const SANDRIM: Hue = [0x1d1a22, 0x0d0b11];
const DRYOCHRE: Hue = [0xc88e50, 0x5c381c];
const WORNSTONE: Hue = [0xc8bca4, 0x5a5042];
const DRYBONE: Hue = [0xf2ead6, 0x8c7e64];
const GAUZEBAND: Hue = [0xe0d2ae, 0x74644a];
const DUSKSAND: Hue = [0x120d0a, 0x080605];
/** 깃털과 살갗의 빛깔: 적마다 */
const COATS: Record<string, Hue> = {
  vulture: [0xfff6e6, 0xa08464], harpy: [0xf0e6ff, 0x7e66bc], bats: [0xffd0a8, 0xa2441e], harpyqueen: [0xffe6ea, 0x9a2442], griffin: [0xffffff, 0x6f8cc4],
  prismslime: [0xffe4ff, 0xa83cc8], scorpion: [0xffe0d8, 0xc81c34], mantis: [0xeaffdc, 0x38b04c], mirrorwraith: [0xffffff, 0x7f94c8], duelist: [0xc9e7d8, 0x4d796a], lightserpent: [0xf4eaff, 0x7e5cd8], lampbearer: [0xf4daae, 0x995c40], prismist: [0xf0e9da, 0x726a9a],
  gazer: [0xffe4ea, 0xe0184a], porcupine: [0xfff2c0, 0xe8841a], colossus: [0xe6eaff, 0x3448e0], mirrorwitch: [0xffeefa, 0xa05c94], qilin: [0xffffff, 0xa8a4e0],
  stormmass: [0xf0dcff, 0x6a3cb0], skyray: [0xefcee2, 0x5683a7], boltjelly: [0xe2dcff, 0x5a4ad8], cloudeel: [0xedebad, 0x558255], topiary: [0xd8f0d0, 0x3c7a4a], gardener: [0xeed3b7, 0x99633c], weeper: [0xe8f4ff, 0x6c8cae], rainpriest: [0xdcecff, 0x4a6ca8], lancer: [0xfff6cc, 0xd09a28], drummer: [0xf4cca5, 0x9a4f3b], stormgiant: [0xe4ecff, 0x5a70a8], chimera: [0xffe0b8, 0xc06a1c], leviathan: [0xe6f8ff, 0x2f7ec8],
  gnawer: [0xdcf0ea, 0x4c7468], panther: [0xd2dcff, 0x3c4a78], domecrab: [0xffdccc, 0xa8443a], ringeye: [0xffecc0, 0x8f7038], diver: [0xead8a7, 0x6c603e], hourkeeper: [0xf6dcd8, 0x7a4650], starcaller: [0xe5d5f3, 0x665081], moonhare: [0xf8f4ec, 0x8c8478], weigher: [0xebe1a8, 0x456451], cometbird: [0xe6f2ff, 0x5a80a8], armillar: [0xffe8b8, 0x94703a], gemini: [0xd8dee8, 0x4a5468], centaur: [0xe6d6ef, 0x514176],
  olm: [0xf6e2c0, 0x986844], cricket: [0xf4d8a8, 0x8a5a2a], whipspider: [0xe4c4a0, 0x5c3a26], starmole: [0xf0cfa2, 0x80502f], tortoise: [0xdcc096, 0x6a5038], wormveil: [0xffe0a0, 0xb8701e], aurochs: [0xf4c8a0, 0x9c3a1e], clayman: [0xe0b27a, 0x7c4a28], torchman: [0xffe2a0, 0xd0661a], chanter: [0xf8e8cc, 0xa07a4c], sabertooth: [0xfff0d4, 0xa84a24], bigshadow: [0x8a6a54, 0x1e120b], mammoth: [0xfff0d8, 0x9c5a34],
  angler: [0xd5dfa0, 0x75424e], isopod: [0xe1c7e8, 0x694e85], mantisprawn: [0xe6b896, 0x80492f], nautilus: [0xf2e4c8, 0x96644a], urchin: [0xd19bb5, 0x393054], lionfish: [0xf0cdb0, 0x9a5a3e], seahorse: [0xf0d0a6, 0x9d663c], captain: [0xcfd8c6, 0x4a6058], netcaster: [0xdcd0a8, 0x6e6444], tidepriest: [0xd6ecda, 0x3f7c66], siren: [0xf0eee0, 0x5c9a8a], armorshark: [0xcbdbe1, 0x526c85], kraken: [0xe0a294, 0x71334e],
  hellcrow: [0xd2a2ae, 0x38283e], emberimp: [0xedb083, 0x842e33], jailer: [0xc6c39b, 0x4a5843], chainbound: [0xc4adcc, 0x55425d], burden: [0xe3c59a, 0x705034], skullheap: [0xe8dcc4, 0x7c6e58], cauldron: [0xe4a274, 0x653628], headless: [0xb8b4ba, 0x2a262e], scribe: [0xd2b9c9, 0x583a54], reaper: [0xc2a7af, 0x302e40], cerberus: [0xe2a59a, 0x6c2d39], executioner: [0xd3a197, 0x6a3532], yama: [0xb6aca6, 0x34262a],
  bloodbats: [0xc57582, 0x4b183a], walkarmor: [0xd8cbaf, 0x45577a], bitebook: [0xe0d2a6, 0x262a14], candelabra: [0xf4e1b4, 0x91602e], chandspider: [0xd9c18c, 0x584742], porcelain: [0xecf3f5, 0x8795ac], veilghost: [0xd8cbe9, 0x594767], framed: [0xe2bf79, 0x80572f], butler: [0xc9d3e4, 0x48536a], housekeeper: [0xd8c6bd, 0x5c3d5c], werewolf: [0xbea78c, 0x4b5644], countess: [0xe6c9d7, 0x76334f], vampire: [0xab5269, 0x32112b],
  censer: [0xdeae80, 0x563056], jackal: [0xf0c986, 0x423563], scarab: [0xdbc082, 0x143d32], antlion: [0xbc8264, 0x46241a], wrapped: [0xf1c59b, 0x8c3024], sandworm: [0xa07058, 0x3c2218], dustdevil: [0xe2b481, 0x773922], hoodsnake: [0xe6af5c, 0x6c3b18], tombguard: [0xdcbe7e, 0x253e72], dunerunner: [0xe2c8b4, 0x762632], oldking: [0xd8c498, 0x5e4a2a], bonecolossus: [0xf4dab4, 0x99582f], sphinx: [0xebb873, 0x743e21],
  gargoyle: [0xe5b6a4, 0x825047], golem: [0xc8ffff, 0x2c7c94], sentinel: [0xe4d3ae, 0x8c7656], ram: [0xfff4e0, 0x9a7e5c], raider: [0xffd8c8, 0xb03426],
};
const coat = (kind: string) => COATS[kind] ?? STONE;
/** 밝은 하늘과 들판 앞에서 효과가 읽히게 뒤에 까는 어두운 빛깔. 효과의 색을 따라간다 */
const DUSK: Hue = [0x1c1a44, 0x100e2a];
const SOIL: Hue = [0x2c160b, 0x1c0d06];
const DEEP: Hue = [0x0c2438, 0x081828];
const MOSS: Hue = [0x0c2e2a, 0x071d1b];

/** bits 그림의 칸 */
const GLINT = 0, SIX = 1, STREAK = 2, EMBER = 3, ROCK = [4, 5], ICE = [6, 7], SHARD = [8, 9], DROP = 10, BEAD = 11, TONGUE = 12, CURL = 13, BUBBLE = 14, SPLAT = 15, FLAKE = 16, FEATHER = 17, PETAL = 18, ASH = 19, SLIVER = 20, METAL = 21, DOT = 22, CROSS = 23;

/** chips 그림의 칸 */
const LEAF1 = 0, LEAF5 = 1, THORN = 2, SCRAP = 3, SPLINTER = 4, SPRIG = 5;

/** grit 그림의 칸 */
const QUILL = 0, DOWN = 1, FLINT = 2, PLATE = 3, BOULDER = 4, WISP = 5;

/** glass 그림의 칸 */
const NEEDLE = 0, BROKEN = 1, BARB = 2, BLOOM = 3, GEM = 4, GOO = 5;

/** zap 그림의 칸 */
const ZIG = 0, PRONG = 1, SPURT = 2, HEDGE = 3, ROSE = 4, TUFT = 5;

/** dust 그림의 칸 */
const SPARK = 0, CHIP = 1, COG = 2, STRIP = 3, GRAIN = 4, TAILLET = 5;

/** scree 그림의 칸 */
const PAINTED = 0, GRAVEL = 1, PUFF = 2, FLINTY = 3, FLAMELET = 4, RINGLET = 5;

/** brine 그림의 칸 */
const AIR = 0, FROTH = 1, SILTY = 2, SPINE = 3, SHELLY = 4, TEAR = 5;
/** slag 그림의 칸 */
const IRONCHIP = 0, BONEBIT = 1, LINK = 2, BURNT = 3, BLACKFEATHER = 4, SCALD = 5;

/** relic 그림의 칸 */
const PORCE = 0, BATLET = 1, OLDKEY = 2, CANDLELIT = 3, LEAFLET = 4, LACE = 5;

/** oddment 그림의 칸 */
const BONECHIP = 0, BEETLE = 1, CLOD = 2, POTSHARD = 3, LINEN = 4, STONECHIP = 5;

/** 물속에서는 물방울이 되는 불티와 반짝임 */
const SPARKS = [GLINT, SIX, EMBER, ASH, SLIVER, METAL, DOT, CROSS, FLAKE];

/** 묶는 것: 거미줄과 덩굴 */
export type Tie = 'web' | 'vine';

/** 머리가 왼쪽에 있는 조각은 날아갈 때 뒤집는다 */
const TAILED = [STREAK, DROP, METAL];
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const one = (n: number | readonly number[]) => (typeof n === 'number' ? n : n[Math.floor(Math.random() * n.length)]);

/** 화면의 한 점 */
type Spot = [number, number];

export type Scenes = ReturnType<typeof scenes>;
/** view: 화면의 너비와 높이, 들판의 바닥(아래 칸의 위쪽) */
export function scenes(v: Vfx, view: () => { W: number; H: number; floor: number }, sea = false) {
  /** 물속: 튀는 것은 느리게 가라앉고, 불티와 반짝임은 물방울이 되어 떠오르고, 연기는 김과 흙탕이 된다 */
  let wet = sea;
  /** 때림의 크기(배): 수압이 높을수록 1할 안쪽으로 커진다 */
  let heft = 1;
  /** 되풀이되는 장면: 켜 둔 동안 그린 조각은 모두 흙빛 그림자가 된다. 어두운 조각은 숯, 밝은 조각은 황토 */
  let past = false;
  /** 우리 기술을 그리는 동안의 크기(배). 자리는 그대로 두고 조각과 튀는 거리만 줄인다: 땅의 금과 고리는 발밑에 그대로 있다 */
  let slim = 1;
  type Piece = Omit<Spark, 'art' | 'hot' | 'cool'>;
  let broad = false;
  /** 지금 조각에 곱하는 크기: 기술의 크기와 넓은 화면의 크기. 두 점 사이를 잇는 조각은 이 값으로 나누어 넘긴다 */
  const scale = () => slim * lensOf(view().W) ** (broad ? 2 : 1);
  /** 화면의 폭을 나누어 줄지어 세우는 조각의 폭: 사이가 벌어지지 않게 넓은 화면의 크기를 곱하지 않는다 */
  const row = (w: number) => (scale() === slim ? w : (w * slim) / scale());
  /** 화면을 가로지르는 조각은 끝이 보이지 않게 폭을 지키고 높이만 줄인다 */
  const slimmed = (s: Piece, k: number, W: number, tall = false): Piece => {
    const w = s.w * slim;
    let h = s.h && s.h * k;
    // 위가 반듯하게 잘린 기둥은 본디 화면 위까지 닿던 것이면 줄인 뒤에도 화면 위까지 세운다
    if (tall && h && k < slim) h = Math.max(h, Math.min(s.h! * slim, (s.y + 24) / (s.foot ?? 0.5)));
    return { ...s, w: k < slim && w >= W * 0.95 ? Math.min(w, Math.max(s.w * k, W * 1.1)) : s.w * k, h, vx: s.vx && s.vx * k, vy: s.vy && s.vy * k, g: s.g && s.g * k };
  };
  /** 고른 갈래의 색: 본디 색 → 갈래의 색 */
  let dye: Map<Hue, Hue> | undefined;
  /** 되비치는 동안: 이 세로줄을 가운데로 왼쪽과 오른쪽이 뒤집히고 수정의 빛깔이 된다 */
  let pane: number | null = null;
  let framed = false;
  const flipped = (s: Piece, x: number): Piece => ({ ...s, x: 2 * x - s.x, turn: s.turn && -s.turn, spin: s.spin && -s.spin, vx: s.vx && -s.vx, bow: s.bow && -s.bow, flip: s.along ? s.flip : !s.flip, to: s.to && [2 * x - s.to[0], s.to[1]], path: s.path && ((u, t) => { const [px, py] = s.path!(u, t); return [2 * x - px, py]; }) });
  const glassy = (hue: Hue): Hue => (((hue[0] >> 16) & 255) + ((hue[0] >> 8) & 255) + (hue[0] & 255) < 330 ? hue : MIRRORED[hue[1] % 3 ? 0 : 1]);
  const put = (art: Art, hue: Hue, piece: Piece) => {
    const [hot, cool] = pane === null ? (dye?.get(hue) ?? hue) : glassy(hue);
    const k = scale();
    let s = k === 1 || art === 'flat' ? piece : slimmed(piece, k, view().W, art === 'slamarm' || (art === 'foe' && piece.n === 2));
    if (pane !== null) s = flipped(s, pane);
    if (!past) return v.add({ art, hot, cool, ...s });
    const dark = ((hot >> 16) & 255) + ((hot >> 8) & 255) + (hot & 255) < 330;
    const [h, c] = dark ? CHAR : ECHOED;
    v.add({ art, ...s, hot: h, cool: c, a: (s.a ?? 1) * (dark ? 0.6 : 0.92), cover: dark ? 1 : 0.9, dry: Math.max(s.dry ?? 0, 0.55) });
  };
  /** 한 번 있었던 장면을 흙빛 그림자로 다시 그린다 */
  function shadowed1(draw: () => void) {
    past = true;
    draw();
    past = false;
  }
  /** 튀는 조각의 수(배): 한 대의 세기마다(feel.ts) */
  let dense = 1;
  /** 터지는 동안만 바로 뒤를 어둡게 하는 얼룩. 늘 어둡지 않게 짧게 쓴다 */
  const shade = (x: number, y: number, w: number, h: number, o: { ms?: number; a?: number; wait?: number; hue?: Hue } = {}) => put('smoke', o.hue ?? SOIL, { n: 3, x, y, w: w * 1.25, h: h * 1.25, ms: o.ms ?? 420, wait: o.wait, a: o.a ?? 0.62, turn: rnd(-20, 20), grow: [0.85, 1.05], fade: [0.08, 0.5], cover: 1 });
  /** 화면을 꽉 채울 때의 크기 */
  const full = () => {
    const { W, floor } = view();
    return Math.max(Math.min(W * 1.15, floor * 1.5), 420);
  };
  const size = (b: Box) => Math.min(520, Math.max(230, Math.min(b.w * 1.15, b.h))) * heft;
  const footOf = (b: Box) => b.y + b.h * 0.46;

  // ── 조각들 ──
  /** 사방으로 튀는 것들. dir과 wide는 도 */
  function spray(n: number, bit: number | readonly number[], hue: Hue, x: number, y: number, o: { dir?: number; wide?: number; fast?: [number, number]; g?: number; big?: [number, number]; ms?: [number, number]; along?: boolean; wait?: number; cover?: number; from?: number; drag?: number; art?: 'bits' | 'chips' | 'grit' | 'glass' | 'zap' | 'dust' | 'scree' | 'brine' | 'slag' | 'relic' | 'oddment' | 'cinders' | 'hoard' } = {}) {
    const { art = 'bits', dir = -90, wide = 360, fast = [220, 760], big = [26, 66], ms = [420, 820], along = false, wait = 0, cover = 0.85, from = 10 } = o;
    const g = (o.g ?? 900) * (wet && (o.g ?? 1) > 0 ? 0.4 : 1);
    const drag = (o.drag ?? 2.2) * (wet ? 1.35 : 1);
    for (let i = 0; i < Math.round(n * dense); i++) {
      const a = ((dir + rnd(-wide / 2, wide / 2)) * Math.PI) / 180;
      const f = rnd(...fast);
      const w = rnd(...big);
      const n1 = one(bit);
      if (wet && art === 'bits' && SPARKS.includes(n1) && Math.random() < (n1 === EMBER ? 0.4 : 0.75)) {
        put('brine', FOAM, { n: Math.random() < 0.75 ? AIR : FROTH, x: x + Math.cos(a) * from, y: y + Math.sin(a) * from, w: w * 0.85, ms: rnd(...ms) * 1.25, wait: wait + rnd(0, 40), turn: rnd(-30, 30), vx: Math.cos(a) * f * 0.7, vy: Math.sin(a) * f * 0.7, g: -300, drag: drag * 1.6, cover: 0.5, a: 0.9, grow: [0.6, 1.05], fade: [0.03, 0.35] });
        continue;
      }
      put(art, hue, { n: n1, flip: art === 'bits' && along && TAILED.includes(n1), x: x + Math.cos(a) * from, y: y + Math.sin(a) * from, w: along ? w * 1.7 : w, h: along ? w * 0.8 : w, ms: rnd(...ms), wait: wait + rnd(0, 40), turn: along ? 0 : rnd(0, 360), spin: along ? 0 : rnd(-420, 420), vx: Math.cos(a) * f, vy: Math.sin(a) * f, g, drag, along, cover, grow: [1, 0.35], fade: [0, 0.35] });
    }
  }
  /** 떠오르거나 내리는 것들: 자리는 네모 안 */
  function drift(n: number, bit: number | readonly number[], hue: Hue, b: Box, o: { vy?: [number, number]; vx?: [number, number]; big?: [number, number]; ms?: [number, number]; late?: number; wait?: number; a?: number; spin?: number; g?: number; fade?: [number, number]; art?: 'bits' | 'chips' | 'grit' | 'glass' | 'zap' | 'dust' | 'scree' | 'brine' | 'slag' | 'relic' | 'oddment' | 'cinders' | 'hoard' } = {}) {
    const { art = 'bits', vy = [-150, -50], vx = [-24, 24], big = [20, 48], ms = [600, 1000], late = 260, wait = 0, a = 1, spin = 70, g, fade = [0.2, 0.5] } = o;
    for (let i = 0; i < n; i++) {
      const w = rnd(...big);
      const n1 = one(bit);
      if (wet && art === 'bits' && SPARKS.includes(n1) && Math.random() < (n1 === EMBER ? 0.5 : 0.7)) {
        put('brine', FOAM, { n: Math.random() < 0.8 ? AIR : FROTH, x: b.x + rnd(-0.5, 0.5) * b.w, y: b.y + rnd(-0.5, 0.5) * b.h, w: w * 0.8, ms: rnd(...ms) * 1.2, wait: wait + rnd(0, late), turn: rnd(-30, 30), vx: rnd(...vx), vy: -Math.abs(rnd(...vy)) - 40, a: a * 0.8, cover: 0.4, grow: [0.6, 1], fade });
        continue;
      }
      put(art, hue, { n: n1, x: b.x + rnd(-0.5, 0.5) * b.w, y: b.y + rnd(-0.5, 0.5) * b.h, w, ms: rnd(...ms), wait: wait + rnd(0, late), turn: rnd(-40, 40), spin: rnd(-spin, spin), vx: rnd(...vx), vy: rnd(...vy), g, a, grow: [0.5, 1], fade });
    }
  }
  /** 기를 모은다: 둘레에서 한 점으로 */
  function gather(n: number, bit: number, hue: Hue, x: number, y: number, r: number, ms: number) {
    for (let i = 0; i < n; i++) {
      const a = rnd(0, Math.PI * 2);
      const d = rnd(0.55, 1) * r;
      const w = rnd(18, 38);
      put('bits', hue, { n: bit, flip: TAILED.includes(bit), x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, to: [x, y], pull: true, bow: d * 0.35, w: w * 1.7, h: w * 0.8, ms: ms * rnd(0.6, 1), wait: rnd(0, ms * 0.25), along: true, fade: [0.3, 0.08] });
    }
    put('halo', hue, { x, y, w: r * 1.5, ms, turn: rnd(0, 90), spin: 160, grow: [1.25, 0.25], fade: [0.35, 0.15], a: 0.7 });
  }
  /** 칼자국 하나와 뒤따르는 잔상 둘 */
  function arc(n: number, hue: Hue, x: number, y: number, w: number, turn: number, o: { wait?: number; tall?: number; flip?: boolean; ms?: number; bare?: boolean } = {}) {
    const { wait = 0, tall = 0.42, flip = false, ms = 380, bare = false } = o;
    const at = { n, x, y, turn, flip, wipe: 0.26, fade: [0, 0.3] as [number, number] };
    // 어두운 테: 밝은 하늘 앞에서도 획의 끝까지 보인다. 화면을 덮는 큰 획(bare)은 겹쳐 흐려지니 넣지 않는다
    if (!bare) put('slash', DEEP, { ...at, w: w * 1.03, h: w * tall * 1.22, ms: ms * 1.1, wait, a: 0.8, cover: 1 });
    put('slash', hue, { ...at, w: w * 1.08, h: w * tall * 1.25, ms: ms * 1.45, wait: wait + 46, a: 0.4, cover: 0.2, dry: 0.5 });
    put('slash', hue, { ...at, w, h: w * tall, ms, wait, cover: 0.7, dry: 0.3 });
    if (!bare) put('slash', [0xffffff, 0xffffff], { ...at, w: w * 0.97, h: w * tall * 0.5, ms: ms * 0.5, wait, cover: 0.8 });
  }
  const boom = (hue: Hue, x: number, y: number, w: number, o: { wait?: number; ms?: number; a?: number } = {}) => put('impact', hue, { x, y, w, h: w, ms: o.ms ?? 380, wait: o.wait, a: o.a, turn: rnd(0, 360), grow: [0.7, 1.15], fade: [0, 0.25], cover: 0.8 });
  /** 땅에 눕는 고리 */
  const wave = (hue: Hue, x: number, y: number, w: number, o: { wait?: number; ms?: number; n?: number; a?: number } = {}) => put('ring', hue, { n: o.n ?? 0, x, y, w, ms: o.ms ?? 460, wait: o.wait, a: o.a, grow: [0.25, 1], fade: [0, 0.6], dry: 0.5, cover: 0.8 });
  const murky = (hue: Hue) => (!wet ? hue : hue === SOOT || hue === CHAR ? STEAM : hue === DUST || hue === EARTH ? SILT : hue);
  const smoke = (hue: Hue, x: number, y: number, w: number, o: { wait?: number; ms?: number; a?: number; vy?: number; vx?: number; cover?: number } = {}) => put('smoke', murky(hue), { x, y, w, h: w, ms: o.ms ?? 820, wait: o.wait, a: o.a ?? 0.75, vy: o.vy ?? -60, vx: o.vx ?? 0, turn: rnd(-50, 50), spin: rnd(-24, 24), flip: Math.random() < 0.5, grow: [0.7, 1.25], fade: [0.05, 0.5], cover: o.cover ?? 0.7 });
  const flare = (hue: Hue, x: number, y: number, w: number, o: { wait?: number; ms?: number; a?: number; spin?: number } = {}) => put('star', hue, { x, y, w, h: w, ms: o.ms ?? 320, wait: o.wait, a: o.a ?? 1, turn: rnd(0, 90), spin: o.spin ?? 60, grow: [0.35, 1.1], fade: [0, 0.6] });
  const fire = (hue: Hue, x: number, y: number, w: number, h: number, o: { wait?: number; ms?: number; a?: number } = {}) => put('fire', hue, { x, y, w, h, foot: 0.94, ms: o.ms ?? 620, wait: o.wait, a: o.a, flip: Math.random() < 0.5, fade: [0, 0.2], cover: 0.8 });
  const beam = (n: number, hue: Hue, x: number, y: number, w: number, o: { wait?: number; ms?: number; a?: number } = {}) => put('beam', hue, { n, x, y, w, h: Math.max(200, y * 1.22 + 40) / scale(), foot: 0.95, ms: o.ms ?? 460, wait: o.wait, a: o.a, grow: [1, 1], fade: [0.08, 0.55], dry: 0.4, cover: 0.8 });
  /** 한 곳에서 한 곳으로 긋는 빛 */
  const line = (hue: Hue, x: number, y: number, tx: number, ty: number, h: number, o: { wait?: number; ms?: number; wipe?: number; a?: number; art?: Art } = {}) => put(o.art ?? 'lance', hue, { x: (x + tx) / 2, y: (y + ty) / 2, w: (Math.hypot(tx - x, ty - y) * 1.08) / scale(), h, turn: (Math.atan2(ty - y, tx - x) * 180) / Math.PI, ms: o.ms ?? 260, wait: o.wait, wipe: o.wipe ?? 0.4, a: o.a, fade: [0, 0.3] });
  /** 화면 전체의 옅은 빛. 1초에 세 번을 넘지 않는다(눈 보호) */
  let flashed = -1000;
  function flash(hue: Hue, a = 0.3, wait = 0) {
    if (past || framed) return;
    const [, cool] = dye?.get(hue) ?? hue;
    const now = performance.now() + wait;
    if (now - flashed < 360) return;
    flashed = now;
    const { W, H } = view();
    put('flat', [cool, cool], { x: W / 2, y: H / 2, w: W * 1.1, h: H * 1.1, ms: 240, wait, a: a * scale(), cover: 0.1, fade: [0, 0.9] });
  }

  // ── 기 모으기: 쓰는 사람(c)에서 맞을 곳(t)까지 ──
  type Cast = (c: Box, t: Box[], ms: number) => void;
  const mid = (t: Box[]) => t[0] ?? { x: view().W / 2, y: view().floor * 0.5, w: 300, h: 300 };
  const casts: Record<string, Cast> = {
    cut(c, t, ms) {
      const b = mid(t);
      line(SILVER, c.x, c.y - c.h * 0.4, b.x, b.y, 46, { ms: ms + 110, wipe: 0.5 });
    },
    flurry(_c, t) {
      const b = mid(t);
      const { W, floor } = view();
      flare(SILVER, b.x, b.y, size(b) * 0.8, { ms: 260, a: 0.8 });
      for (let i = 0; i < 7; i++) {
        const y = rnd(0.12, 0.92) * floor;
        line(SILVER, i % 2 ? W * 1.1 : -W * 0.1, y, i % 2 ? -W * 0.1 : W * 1.1, y + rnd(-90, 90), rnd(14, 34), { ms: 260, wait: i * 24, wipe: 0.45, a: 0.7 });
      }
    },
    stand(c, _t, ms) {
      gather(9, STREAK, SILVER, c.x, c.y, 150, ms + 60);
    },
    pour(c, t, ms) {
      const b = mid(t);
      const top = b.y - b.h * 0.62;
      gather(5, DROP, CREAM, c.x, c.y - 20, 90, ms);
      // 위에서 굽이쳐 떨어지는 물줄기
      for (let i = 0; i < 3; i++) put('gust', i ? CREAM : STEAM, { x: 0, y: 0, w: 120 + i * 40, ms: ms + 260, wait: i * 18, wipe: 0.42, a: i ? 0.55 : 1, cover: 0.7, path: (u, k) => [b.x + Math.sin(u * 5 + k * 9 + i) * (26 - u * 18) + (1 - u) * b.w * 0.28, top - 90 + (b.y - top + 90) * u ** 1.3] });
    },
    shot(c, t, ms) {
      const b = mid(t);
      gather(16, DROP, COFFEE, b.x, b.y, 190, ms + 40);
      if (c.x !== b.x) line(COFFEE, c.x, c.y - 30, b.x, b.y - 30, 34, { ms });
    },
    cup(_c, t, ms) {
      const b = mid(t);
      const { W, floor } = view();
      gather(14, CURL, CREAM, b.x, b.y, 210, ms);
      // 화면을 감도는 향
      for (let i = 0; i < 4; i++) put('gust', i % 2 ? GOLD : STEAM, { x: 0, y: 0, w: 74, ms: 1150, wait: i * 70, wipe: 0.5, a: 0.75, cover: 0.8, path: (u, k) => [W * (-0.05 + u * 1.1), floor * (0.34 + i * 0.16) + Math.sin(u * 6.3 + i * 1.6 + k * 3) * floor * 0.09] });
    },
    hammer(_c, t, ms) {
      const b = mid(t);
      line(MOLTEN, b.x + size(b) * 0.5, b.y - size(b) * 0.95, b.x, footOf(b), 88, { ms: ms + 130, wipe: 0.55 });
      gather(7, EMBER, MOLTEN, b.x + size(b) * 0.45, b.y - size(b) * 0.7, 110, ms);
    },
    forge(_c, t, ms) {
      const b = mid(t);
      const y = Math.max(50, b.y - b.h * 0.6);
      gather(26, STREAK, MOLTEN, b.x, y, 330, ms * 0.72);
      put('comet', MOLTEN, { x: b.x, y: y - 40, to: [b.x, footOf(b)], pull: true, along: true, w: size(b) * 1.1, h: size(b) * 0.5, ms: ms * 0.42, wait: ms * 0.6, fade: [0.1, 0.04], cover: 0.7 });
      flare(MOLTEN, b.x, y, size(b) * 0.9, { wait: ms * 0.45, ms: 230 });
    },
    anvil(_c, _t, ms) {
      const { W, floor } = view();
      line(MOLTEN, W * 0.5, floor * 0.3, W * 0.5, floor * 0.9, 70, { ms: ms + 90, wipe: 0.6 });
    },
    point(c, t, ms) {
      const b = mid(t);
      put('halo', GLASS, { x: b.x, y: b.y - b.h * 0.12, w: size(b) * 0.8, ms: ms + 240, spin: -140, grow: [1.7, 0.5], fade: [0.25, 0.3] });
      for (let i = 0; i < 3; i++) {
        const a = ((-150 + i * 60) * Math.PI) / 180;
        line(GLASS, i === 1 ? c.x : b.x + Math.cos(a) * size(b), i === 1 ? c.y : b.y + Math.sin(a) * size(b), b.x, b.y - b.h * 0.12, 44, { wait: i * 34, ms: ms + 60, wipe: 0.4 });
      }
    },
    dose(c, t, ms) {
      const b = mid(t);
      // 유리병이 돌며 날아간다
      put('bits', GLASS, { n: SHARD[1], x: c.x, y: c.y - 40, to: [b.x, b.y], pull: true, bow: 150, w: 84, ms, spin: 900, fade: [0.1, 0.02], cover: 0.9 });
      put('bits', MINT, { n: BEAD, x: c.x, y: c.y - 40, to: [b.x, b.y], pull: true, bow: 150, w: 58, ms, fade: [0.1, 0.02], cover: 0.9 });
      for (let i = 1; i < 6; i++) put('bits', MINT, { n: BUBBLE, x: c.x, y: c.y - 40, to: [b.x, b.y], pull: true, bow: 150 - i * 6, w: 34 - i * 3, ms: ms + i * 26, wait: i * 22, a: 0.8 - i * 0.1 });
    },
    aid(_c, t) {
      const b = mid(t);
      shade(b.x, footOf(b) * 0.5, Math.max(260, b.w * 3), footOf(b) * 1.2, { ms: 700, a: 0.55, hue: MOSS });
      beam(0, LEAF, b.x, footOf(b) + 10, Math.max(190, b.w * 2.3), { ms: 820, a: 0.85 });
      const { W, floor } = view();
      drift(16, [FEATHER, PETAL], LEAF, { x: W / 2, y: floor * 0.3, w: W, h: floor * 0.6 }, { vy: [90, 260], late: 300, big: [28, 62] });
    },
    ray(c, t, ms) {
      const b = mid(t);
      gather(6, GLINT, NIGHT, c.x, c.y - 20, 100, ms);
      put('halo', NIGHT, { x: b.x, y: footOf(b), w: size(b) * 1.2, h: size(b) * 0.36, ms: ms + 330, grow: [1.5, 0.9], fade: [0.2, 0.4] });
      beam(1, NIGHT, b.x, footOf(b), size(b) * 0.35, { ms: ms + 60, a: 0.55 });
    },
    meteor() {
      const { W, floor } = view();
      for (let i = 0; i < 18; i++) put('bits', i % 3 ? NIGHT : GOLD, { n: i % 4 ? GLINT : SIX, x: rnd(0.02, 0.98) * W, y: rnd(0.02, 0.5) * floor, w: rnd(18, 54), ms: rnd(420, 900), wait: rnd(0, 260), spin: 80, grow: [0.2, 1], fade: [0.3, 0.5] });
      // 뒤에서 먼저 쏟아지는 작은 별똥별
      for (let i = 0; i < 9; i++) {
        const x = rnd(0.15, 1.25) * W;
        const y = rnd(-0.2, 0.25) * floor;
        put('comet', NIGHT, { x, y, to: [x - floor * 0.42, y + floor * 0.72], pull: false, along: true, w: rnd(110, 210), h: rnd(34, 58), ms: rnd(420, 640), wait: 110 + i * 66, a: 0.6, fade: [0.1, 0.4] });
      }
    },
    chart(c) {
      const { W, floor } = view();
      // 별자리 뒤로만 잠깐 밤이 내린다
      for (const k of [-1, 0, 1]) put('smoke', DUSK, { n: 3, x: W / 2 + k * Math.min(W, 900) * 0.28, y: floor * (0.34 - k * 0.05), w: Math.min(W, 900) * 0.62, h: floor * 0.85, ms: 760, turn: k * 25, a: 0.72, grow: [0.9, 1.05], fade: [0.12, 0.5], cover: 1 });
      put('halo', NIGHT, { x: c.x, y: c.y, w: 230, ms: 900, spin: 90, grow: [0.6, 1], fade: [0.15, 0.4] });
      // 별자리: 별이 하나씩 켜지고 선이 이어진다
      const p = [[-0.36, 0.5], [-0.2, 0.28], [-0.05, 0.4], [0.1, 0.18], [0.24, 0.36], [0.38, 0.22]].map(([x, y]) => [W / 2 + x * Math.min(W, 900), y * floor]);
      p.forEach(([x, y], i) => {
        put('bits', i % 2 ? GOLD : NIGHT, { n: i % 2 ? SIX : GLINT, x, y, w: 150, ms: 900 - i * 40, wait: i * 46, spin: 40, grow: [0.2, 1], fade: [0.1, 0.45] });
        if (i) line(NIGHT, p[i - 1][0], p[i - 1][1], x, y, 60, { wait: i * 46, ms: 760 - i * 40, wipe: 0.2 });
      });
    },
    pick(c, t, ms) {
      const b = mid(t);
      line(FROST, c.x, c.y - 40, b.x, b.y, 40, { ms: ms + 90 });
    },
    rope(c, t, ms) {
      const b = mid(t);
      // 날아가 몸을 감고 조인다
      put('rope', HEMP, { x: 0, y: 0, w: 100, ms: ms + 220, wipe: 0.4, cover: 0.95, path: (u, k) => [c.x + (b.x - c.x) * u + Math.sin(u * 9 + k * 14) * 34 * (1 - u), c.y - 30 + (b.y - c.y + 30) * u - Math.sin(u * Math.PI) * 80] });
      for (let i = 0; i < 3; i++) put('rope', HEMP, { x: 0, y: 0, w: 92, ms: ms + 380, wait: ms * 0.38 + i * 34, wipe: 0.3, cover: 0.95, path: (u, k) => {
        const r = b.w * (0.62 - Math.min(1, k * 2.4) * 0.2);
        const a = u * Math.PI * 2.1 + i;
        return [b.x + Math.cos(a) * r, b.y + (i - 1) * b.h * 0.17 + Math.sin(a) * r * 0.26];
      } });
    },
    gale() {
      const { W, floor } = view();
      shade(W / 2, floor * 0.5, W * 0.95, floor * 0.9, { ms: 1050, a: 0.8, hue: DEEP });
      for (let i = 0; i < 7; i++) {
        const y = floor * (0.08 + i * 0.135);
        put('gust', i % 3 ? FROST : GHOST, { x: 0, y: 0, w: rnd(90, 170), ms: rnd(560, 820), wait: i * 54, wipe: 0.42, a: 0.85, cover: 0.8, path: (u, k) => [W * (-0.15 + u * 1.3), y + Math.sin(u * 5 + i * 1.3 + k * 4) * floor * 0.05] });
      }
      for (let i = 0; i < 32; i++) put('bits', FROST, { n: i % 4 ? FLAKE : one(ICE), x: rnd(-0.5, 0.35) * W, y: rnd(-0.05, 1) * floor, w: rnd(16, 50), ms: rnd(700, 1100), wait: rnd(0, 380), vx: rnd(0.9, 1.7) * W, vy: rnd(-40, 160), spin: rnd(-300, 300), fade: [0.1, 0.3] });
    },
    pan(c, t, ms) {
      const b = mid(t);
      line(IRON, c.x, c.y - 40, b.x, b.y, 60, { ms: ms + 80, wipe: 0.55 });
    },
    flame(c) {
      const { W, floor } = view();
      gather(12, EMBER, FLAME, c.x, c.y - 30, 170, 240);
      // 불길이 땅을 따라 왼쪽에서 오른쪽으로 번진다
      const n = Math.max(5, Math.round(W / 150));
      for (let i = 0; i < n; i++) fire(FLAME, W * ((i + 0.5) / n), floor + 14, row((W / n) * 2.1), floor * rnd(0.5, 0.78), { wait: 110 + i * (240 / n), ms: rnd(640, 860), a: 0.9 });
    },
    meal(_c, t) {
      for (const b of t) for (let i = 0; i < 2; i++) put('coil', i ? GOLD : STEAM, { x: b.x + (i ? 22 : -18), y: footOf(b), foot: 0.95, w: b.w * 1.1, h: b.h * 2.3, ms: 950, wait: i * 110, flip: !!i, wipe: 0, grow: [0.75, 1.05], fade: [0.25, 0.5], a: 0.85, cover: 0.8 });
    },
  };

  // ── 터짐: n은 몇 번째인지, last는 마지막인지 ──
  type Hit = (b: Box, n: number, last: boolean) => void;
  const hits: Record<string, Hit> = {
    cut(b) {
      const s = size(b);
      shade(b.x, b.y, s * 1.1, s * 0.8, { ms: 340, a: 0.4, hue: DEEP });
      arc(0, SILVER, b.x, b.y, s * 1.55, -28);
      boom(SILVER, b.x, b.y, s * 0.72, { ms: 280 });
      spray(14, [STREAK, SLIVER], SILVER, b.x, b.y, { dir: -28, wide: 70, along: true });
      spray(6, STREAK, SILVER, b.x, b.y, { dir: 152, wide: 60, along: true });
    },
    flurry(b, n, last) {
      const f = full();
      const { W, floor } = view();
      arc([1, 3, 2][n % 3], SILVER, W / 2, b.y, f * 1.15, [-22, 26, -7][n % 3], { flip: n % 2 === 1, ms: 360, tall: 0.32, bare: true });
      boom(SILVER, b.x, b.y, size(b) * 0.8, { ms: 260 });
      spray(12, STREAK, SILVER, b.x, b.y, { along: true, fast: [400, 1100] });
      if (!last) return;
      // 마지막 십자
      shade(b.x, b.y, f * 1.2, f, { wait: 40, ms: 460, a: 0.65, hue: DEEP });
      arc(5, SILVER, b.x, floor * 0.5, f * 1.3, 43, { wait: 40, tall: 0.24, ms: 460, bare: true });
      arc(5, SILVER, b.x, floor * 0.5, f * 1.3, -43, { wait: 95, tall: 0.24, ms: 460, flip: true, bare: true });
      boom(SILVER, b.x, b.y, f * 0.62, { wait: 100, ms: 420 });
      wave(SILVER, b.x, footOf(b), f * 1.2, { wait: 110, ms: 560 });
      spray(36, [STREAK, SLIVER, GLINT], SILVER, b.x, b.y, { wait: 100, fast: [420, 1500], along: true, big: [18, 46], g: 500, ms: [450, 900] });
      flash(SILVER, 0.34, 90);
    },
    pour(b) {
      const s = size(b);
      shade(b.x, b.y - s * 0.1, s * 1.55, s * 1.6, { ms: 720, a: 0.75 });
      put('splash', CREAM, { x: b.x, y: b.y + s * 0.05, w: s * 1.3, h: s * 1.5, ms: 520, fade: [0, 0.2], cover: 0.7 });
      for (let i = 0; i < 3; i++) smoke(STEAM, b.x + (i - 1) * s * 0.3, b.y - s * 0.1, s * rnd(0.6, 0.85), { wait: 50 + i * 50, vy: -170, a: 0.55, ms: 760 });
      spray(18, [DROP, BEAD], CREAM, b.x, b.y, { dir: -90, wide: 200, along: true, g: 1500, cover: 0.7 });
    },
    hammer(b) {
      const s = size(b);
      shade(b.x, footOf(b) - s * 0.3, s * 1.4, s * 1.1, { a: 0.7 });
      const y = footOf(b);
      put('crack', MOLTEN, { x: b.x, y: y + 6, w: s * 1.9, h: s * 0.5, ms: 760, grow: [0.6, 1], fade: [0, 0.6], dry: 0.6, cover: 0.8 });
      boom(MOLTEN, b.x, y - s * 0.12, s * 0.95);
      put('spray', MOLTEN, { x: b.x, y, w: s * 1.1, h: s * 1.1, foot: 0.95, ms: 420, grow: [0.6, 1.15], fade: [0, 0.5] });
      put('crest', DUST, { x: b.x, y: y - 6, w: s * 1.7, ms: 520, grow: [0.4, 1.1], fade: [0, 0.6], cover: 0.8 });
      spray(12, ROCK, DUST, b.x, y, { dir: -90, wide: 130, fast: [300, 820], g: 1900, cover: 1, big: [18, 46] });
      spray(16, [STREAK, EMBER], MOLTEN, b.x, y, { dir: -90, wide: 150, along: true, fast: [380, 1000], g: 1300 });
    },
    forge(b) {
      const s = size(b);
      shade(b.x, b.y, full() * 0.85, full() * 0.8, { ms: 560, a: 0.7 });
      const f = full();
      const y = footOf(b);
      flash(MOLTEN, 0.42);
      put('crack', MOLTEN, { x: b.x, y: y + 8, w: f * 1.35, h: f * 0.3, ms: 1100, grow: [0.5, 1], fade: [0, 0.5], dry: 0.6, cover: 0.85 });
      boom(MOLTEN, b.x, b.y + s * 0.1, f * 0.95, { ms: 460 });
      for (let i = 0; i < 3; i++) smoke(SOOT, b.x + (i - 1) * s * 0.55, y - s * 0.4, s * 1.1, { wait: 90 + i * 60, ms: 1050, vy: -190, a: 0.8, cover: 1 });
      fire(MOLTEN, b.x, y + 16, s * 1.5, Math.min(b.h * 1.5, y), { ms: 820 });
      for (const k of [-1, 1]) fire(MOLTEN, b.x + k * s * 0.72, y + 16, s, b.h * 0.85, { wait: 70, ms: 700 });
      put('spray', MOLTEN, { x: b.x, y, w: f * 0.95, h: f * 0.8, foot: 0.95, ms: 620, grow: [0.5, 1.2], fade: [0, 0.5] });
      wave(MOLTEN, b.x, y, f * 1.4, { ms: 620 });
      // 녹은 쇳물이 포물선으로 튄다
      spray(26, METAL, MOLTEN, b.x, y - 20, { dir: -90, wide: 120, along: true, fast: [520, 1350], g: 1900, big: [24, 54], ms: [700, 1150], drag: 0.8, cover: 0.8 });
      spray(24, [STREAK, EMBER], MOLTEN, b.x, b.y, { along: true, fast: [400, 1400], ms: [500, 1000] });
    },
    point(b) {
      const s = size(b);
      shade(b.x, b.y - b.h * 0.12, s * 1.05, s * 1.05, { ms: 460, a: 0.6, hue: DEEP });
      const y = b.y - b.h * 0.12;
      flare(GLASS, b.x, y, s * 0.95);
      boom(GLASS, b.x, y, s * 0.5, { ms: 280 });
      put('halo', GLASS, { x: b.x, y, w: s * 0.7, ms: 420, spin: 90, grow: [0.4, 1.2], fade: [0, 0.6] });
      spray(12, [GLINT, SLIVER], GLASS, b.x, y, { fast: [200, 620], g: 200 });
    },
    dose(b) {
      const s = size(b);
      shade(b.x, b.y, full() * 0.95, full() * 0.9, { ms: 1000, a: 0.75, hue: MOSS });
      const f = full();
      const { W, floor } = view();
      flash(MINT, 0.26);
      boom(GLASS, b.x, b.y, s * 0.95, { ms: 340 });
      put('splash', MINT, { x: b.x, y: b.y, w: f * 0.85, h: f * 0.95, ms: 620, fade: [0, 0.25], cover: 0.8 });
      spray(30, SHARD, GLASS, b.x, b.y, { fast: [320, 1200], g: 1100, big: [22, 58], ms: [520, 950], cover: 0.7 });
      // 안개가 화면으로 퍼진다
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2;
        smoke(MINT, b.x + Math.cos(a) * s * 0.3, b.y + Math.sin(a) * s * 0.2, s * rnd(1, 1.4), { wait: 60 + i * 24, ms: 1150, vx: Math.cos(a) * W * 0.34, vy: Math.sin(a) * floor * 0.22 - 30, a: 0.6, cover: 0.8 });
      }
      drift(20, [BUBBLE, BEAD], MINT, { x: b.x, y: b.y, w: W * 0.8, h: floor * 0.6 }, { wait: 160, late: 380 });
    },
    ray(b) {
      const s = size(b);
      shade(b.x, footOf(b) - s * 0.45, s * 1.4, s * 1.4, { a: 0.62, hue: DUSK });
      const y = footOf(b);
      beam(0, NIGHT, b.x, y, s * 1.05, { ms: 480 });
      beam(1, GOLD, b.x, y, s * 0.6, { ms: 360 });
      flare(GOLD, b.x, y - s * 0.16, s * 0.9);
      wave(NIGHT, b.x, y, s * 1.7);
      spray(14, [GLINT, SIX], GOLD, b.x, y - 20, { dir: -90, wide: 170, fast: [220, 720], g: 700, big: [18, 42] });
    },
    meteor(b, n, last) {
      const s = size(b);
      const { floor } = view();
      const y = b.y + rnd(-0.1, 0.14) * b.h;
      const x = b.x + rnd(-0.16, 0.16) * b.w;
      put('comet', GOLD, { x: x + floor * 0.55, y: y - floor * 0.95, to: [x, y], along: true, w: s * 1.5, h: s * 0.52, ms: 190, fade: [0, 0.05], cover: 0.7 });
      boom(n % 2 ? NIGHT : GOLD, x, y, s * 1.15, { wait: 60, ms: 420 });
      wave(NIGHT, x, footOf(b), s * 2, { wait: 70 });
      spray(16, [GLINT, SIX, STREAK], n % 2 ? GOLD : NIGHT, x, y, { wait: 60, fast: [300, 1000], big: [18, 50], g: 800 });
      if (!n) flash(NIGHT, 0.3, 60);
      if (!last) return;
      const f = full();
      shade(x, y, f * 1.1, f * 1.1, { wait: 70, ms: 520, a: 0.65, hue: DUSK });
      flare(GOLD, x, y, f, { wait: 90, ms: 520 });
      put('halo', NIGHT, { x, y, w: f, ms: 700, wait: 90, spin: 70, grow: [0.3, 1.2], fade: [0, 0.6] });
      spray(26, [GLINT, SIX], GOLD, x, y, { wait: 90, fast: [300, 1200], g: 350, big: [20, 60], ms: [600, 1100] });
    },
    pick(b, n) {
      const s = size(b);
      if (!n) shade(b.x, b.y, s * 1.3, s * 1.2, { ms: 480, a: 0.55, hue: DEEP });
      arc(n ? 3 : 1, FROST, b.x, b.y, s * 1.4, n ? 38 : -42, { flip: !!n });
      put('ice', FROST, { x: b.x + (n ? 0.16 : -0.14) * s, y: b.y + s * 0.42, foot: 0.86, w: s * 0.95, h: s * 1.15, ms: 560, turn: n ? 14 : -12, fade: [0, 0.2], cover: 0.8 });
      spray(14, [...ICE, SLIVER], FROST, b.x, b.y, { fast: [260, 900], g: 1400, big: [18, 46], cover: 0.8 });
    },
    rope(b) {
      const s = size(b);
      shade(b.x, b.y, s * 1.35, s * 1.15, { ms: 460, a: 0.6 });
      boom(HEMP, b.x, b.y, s);
      put('crest', DUST, { x: b.x, y: footOf(b), w: s * 1.8, ms: 560, grow: [0.5, 1.1], fade: [0, 0.6], cover: 0.8 });
      for (const k of [-1, 1]) line(HEMP, b.x - k * s * 0.8, b.y - s * 0.3, b.x + k * s * 0.8, b.y + s * 0.3, 40, { ms: 300 });
      spray(14, [...ROCK, ASH], DUST, b.x, b.y, { fast: [220, 760], g: 1300, cover: 0.9 });
    },
    gale(b, n) {
      const s = size(b);
      if (!n) flash(FROST, 0.2);
      put('ice', FROST, { x: b.x, y: footOf(b) + 10, foot: 0.86, w: s * 1.5, h: Math.min(s * 1.9, b.h * 1.5), ms: 820, fade: [0, 0.2], cover: 0.8 });
      boom(FROST, b.x, b.y, s * 0.9);
      smoke(GHOST, b.x, footOf(b) - 20, s * 1.3, { ms: 900, vx: 160, a: 0.6 });
      spray(22, [...ICE, FLAKE], FROST, b.x, b.y, { dir: -20, wide: 160, fast: [320, 1200], g: 600, big: [18, 54], ms: [500, 950], cover: 0.7 });
    },
    pan(b) {
      const s = size(b);
      shade(b.x, b.y, s * 1.3, s * 1.3, { ms: 460, a: 0.6 });
      boom(FLAME, b.x, b.y, s * 1.1);
      // 쇠 울림: 겹겹의 고리
      for (let i = 0; i < 3; i++) put('foe', IRON, { n: 3, x: b.x, y: b.y, w: s * (1.1 + i * 0.3), h: s * (1.1 + i * 0.3), ms: 420, wait: i * 55, turn: i * 40, grow: [0.3, 1.1], fade: [0, 0.6], a: 0.8 - i * 0.2 });
      spray(18, [STREAK, EMBER], FLAME, b.x, b.y, { along: true, fast: [340, 1000] });
    },
    flame(b, n) {
      const s = size(b);
      if (!n) shade(view().W / 2, view().floor * 0.6, view().W * 0.9, view().floor * 0.9, { ms: 640, a: 0.6 });
      const y = footOf(b);
      if (!n) flash(FLAME, 0.36);
      fire(FLAME, b.x, y + 20, s * 1.6, Math.min(y, b.h * 1.7), { ms: 860 });
      boom(FLAME, b.x, b.y, s * 0.9);
      spray(24, [EMBER, TONGUE, STREAK], FLAME, b.x, y - 30, { dir: -90, wide: 90, fast: [320, 1100], g: -260, big: [16, 48], ms: [600, 1150], drag: 1.4 });
      smoke(SOOT, b.x, b.y - s * 0.5, s * 0.9, { wait: 240, ms: 900, vy: -190, a: 0.55 });
    },
  };

  /** 우리에게 하는 기술의 터짐. t는 받는 사람들 */
  const helps: Record<string, (t: Box[]) => void> = {
    stand() {
      const { W, floor } = view();
      // 땅에서 솟는 빛의 벽
      const n = Math.max(4, Math.round(W / 170));
      for (let i = 0; i < n; i++) {
        const far = Math.abs(i - (n - 1) / 2);
        put('wall', SILVER, { x: W * ((i + 0.5) / n), y: floor + 34, foot: 0.95, w: row((W / n) * 1.75), h: floor * (0.62 - far * 0.035), ms: 780, wait: far * 42, flip: i % 2 === 1, grow: [0.82, 1.03], fade: [0.08, 0.5], dry: 0.4, cover: 0.8 });
      }
      wave(SILVER, W / 2, floor + 8, W * 1.25, { ms: 640 });
      drift(16, [GLINT, SLIVER], SILVER, { x: W / 2, y: floor * 0.8, w: W, h: floor * 0.4 }, { vy: [-420, -160] });
    },
    shot([b]) {
      const { W, floor } = view();
      // 들판의 아래에서 커피가 왕관처럼 솟는다
      shade(W / 2, floor * 0.8, W * 1.1, floor * 0.8, { ms: 560, a: 0.7 });
      put('splash', COFFEE, { x: W / 2, y: floor * 0.86, w: Math.min(W * 1.1, floor * 1.5), h: floor * 1.25, ms: 680, fade: [0, 0.25], cover: 0.95 });
      for (let i = 0; i < 4; i++) smoke(STEAM, W * (0.2 + i * 0.2), floor * 0.7, floor * 0.36, { wait: 120 + i * 40, vy: -210, a: 0.5, ms: 850 });
      spray(24, [DROP, BEAD], COFFEE, W / 2, floor * 0.85, { dir: -90, wide: 130, along: true, fast: [500, 1500], g: 1700, big: [30, 80] });
      put('splash', COFFEE, { x: b.x, y: b.y - 10, w: 300, h: 340, ms: 520, fade: [0, 0.25], cover: 0.85 });
      boom(COFFEE, b.x, b.y - 10, 260);
      put('coil', GOLD, { x: b.x, y: footOf(b) + 10, foot: 0.95, w: b.w * 1.5, h: b.h * 3.2, ms: 760, grow: [0.6, 1.1], fade: [0.05, 0.5] });
      spray(20, [DROP, STREAK], COFFEE, b.x, b.y - 20, { dir: -90, wide: 100, along: true, fast: [420, 1150], g: 1100, cover: 0.7 });
    },
    cup([b]) {
      const { W, floor } = view();
      flash(GOLD, 0.2);
      beam(0, GOLD, b.x, footOf(b) + 20, Math.max(260, b.w * 2.8), { ms: 1100, a: 0.8 });
      for (let i = 0; i < 3; i++) put('halo', i % 2 ? CREAM : GOLD, { x: b.x, y: b.y, w: 210 + i * 130, ms: 860, wait: i * 90, spin: i % 2 ? -70 : 70, grow: [0.3, 1.1], fade: [0.05, 0.6], a: 0.9 - i * 0.15 });
      for (let i = 0; i < 5; i++) smoke(STEAM, b.x + (i - 2) * 46, b.y - 50, 190, { wait: i * 55, ms: 1050, vy: -230, a: 0.45, cover: 0.8 });
      // 소리가 가장 크게 부푸는 때(sk_cup 0.62초)에 한 번 더 피어난다
      flare(GOLD, b.x, b.y, 520, { wait: 340, ms: 620 });
      wave(GOLD, W / 2, floor, W * 1.3, { wait: 340, ms: 640 });
      drift(34, [PETAL, FEATHER, GLINT], GOLD, { x: W / 2, y: floor * 0.62, w: W, h: floor * 0.8 }, { late: 420 });
    },
    anvil(t) {
      const { W, floor } = view();
      const x = W / 2;
      const y = floor * 0.9;
      boom(MOLTEN, x, y, 330);
      put('spray', MOLTEN, { x, y, w: 420, h: 360, foot: 0.95, ms: 480, grow: [0.5, 1.15], fade: [0, 0.5] });
      // 모루의 울림이 고리로 번진다
      for (let i = 0; i < 4; i++) wave(i % 2 ? IRON : MOLTEN, x, y + 10, W * (0.7 + i * 0.28), { wait: i * 75, ms: 640, n: i % 2, a: 1 - i * 0.15 });
      spray(18, [STREAK, EMBER], MOLTEN, x, y, { dir: -90, wide: 150, along: true, fast: [400, 1050], g: 1200 });
      t.forEach((b, i) => guard(b, MOLTEN, 90 + i * 60));
    },
    aid([b]) {
      put('halo', LEAF, { x: b.x, y: b.y, w: 230, ms: 620, spin: 60, grow: [0.4, 1.1], fade: [0, 0.6] });
      drift(16, [FEATHER, CROSS, PETAL], LEAF, { x: b.x, y: b.y - b.h * 0.7, w: b.w * 1.5, h: b.h * 1.5 }, { vy: [40, 150], ms: [560, 950] });
    },
    chart([b]) {
      flare(NIGHT, b.x, b.y, 230, { ms: 420 });
      drift(9, [GLINT, SIX], GOLD, b, { vy: [-190, -60] });
    },
    /** 꽃잎이 한 사람씩 감싸며 내려앉는다(모두를 회복하는 지역 동료의 기술) */
    bloom(t) {
      const { W, floor } = view();
      wave(LEAF, W / 2, floor, W * 1.25, { ms: 700 });
      t.forEach((b, i) => {
        put('coil', LEAF, { x: b.x, y: footOf(b) + 8, foot: 0.95, w: b.w * 1.25, h: b.h * 2.1, ms: 760, wait: i * 70, grow: [0.7, 1.08], fade: [0.08, 0.5] });
        put('halo', LEAF, { x: b.x, y: b.y, w: Math.max(190, b.w * 1.5), ms: 640, wait: i * 70, spin: 60, grow: [0.4, 1.1], fade: [0, 0.6] });
        drift(12, [PETAL, FEATHER], LEAF, { x: b.x, y: b.y - b.h * 0.9, w: b.w * 1.4, h: b.h * 1.4 }, { vy: [60, 190], late: 180 + i * 70, ms: [680, 1150] });
      });
    },
    /** 등불이 켜진다: 낮은 빛 기둥과 불티 */
    lantern(t) {
      const { W, floor } = view();
      shade(W / 2, floor * 0.9, W * 1.1, floor * 0.6, { ms: 760, a: 0.6 });
      wave(FLAME, W / 2, floor, W * 1.3, { wait: 160, ms: 700 });
      t.forEach((b, i) => {
        beam(0, GILT, b.x, footOf(b) + 16, Math.max(170, b.w * 1.5), { ms: 860, wait: i * 90, a: 0.7 });
        flare(GILT, b.x, b.y, 280, { wait: i * 90, ms: 520, a: 0.9 });
        drift(9, [EMBER, GLINT], FLAME, b, { vy: [-260, -90], late: 160 + i * 90, ms: [600, 1000] });
      });
    },
    meal(t) {
      const { W, floor } = view();
      put('ring', GOLD, { n: 1, x: W / 2, y: floor, w: W * 1.2, ms: 760, grow: [0.3, 1], fade: [0, 0.6] });
      // 소리의 꼭지(sk_meal 0.45초)에 맞춘 온기
      wave(FLAME, W / 2, floor, W * 1.35, { wait: 210, ms: 620 });
      for (const b of t) {
        flare(GOLD, b.x, b.y, 270, { wait: 210, ms: 480 });
        flare(FLAME, b.x, b.y, 210, { ms: 460, a: 0.8 });
        smoke(STEAM, b.x, b.y - 60, 180, { ms: 950, vy: -180, a: 0.5, cover: 0.8 });
        drift(9, [PETAL, CROSS, EMBER], GOLD, { ...b, h: b.h * 1.4 }, { vy: [-230, -80] });
      }
    },
  };
  function guard(b: Box, hue: Hue = SILVER, wait = 0) {
    const w = Math.min(330, Math.max(150, Math.min(b.w, b.h) * 1.25));
    put('shield', hue, { x: b.x, y: b.y, w, h: w * 1.15, ms: 460, wait, grow: [1.35, 1], fade: [0.12, 0.5], dry: 0.4, cover: 0.8 });
  }

  /** 판마다 고른 기술의 갈래(forkScenes.ts)와 둘이 함께 쓰는 필살기(pairScenes.ts) */
  const brush = { view, slim: () => slim, far: (w: number) => w / scale(), lens: () => lensOf(view().W), put, size, footOf, shade, spray, drift, gather, arc, boom, wave, smoke, flare, fire, beam, line, casts, hits, helps };
  const paired = pairScenes(brush, { SILVER, CREAM, STEAM, MOLTEN, GLASS, MINT, NIGHT, GOLD, FROST, HEMP, FLAME, IRON, DUST, DEEP, DUSK });
  Object.assign(casts, paired.casts);
  Object.assign(hits, paired.hits);
  Object.assign(helps, paired.helps);
  const guest = guestScenes(brush, { DEEP, DUST });
  Object.assign(casts, guest.casts);
  Object.assign(hits, guest.hits);
  Object.assign(helps, guest.helps);
  /** 빌린 장면을 랜드마크의 손님의 두 색으로 물들인다 */
  const dyes = Object.fromEntries(Object.entries(GUEST_DYES).map(([who, [main, side]]) => [who, new Map<Hue, Hue>([...[SILVER, CREAM, COFFEE, MOLTEN, GLASS, NIGHT, FROST, FLAME, HEMP].map((h) => [h, main] as const), ...[GOLD, MINT, LEAF, STEAM].map((h) => [h, side] as const)])]));
  let doer = '';
  const forked = forkLooks(brush, { SILVER, CREAM, COFFEE, STEAM, MOLTEN, GLASS, MINT, NIGHT, GOLD, FROST, HEMP, FLAME, IRON, DUST, LEAF, DEEP, DUSK, SOIL });
  /** 큰 강화는 조금 키우고, 갈래로 비춘 장면은 비추는 물건 곁에 작게 그린다. */
  function inFork(id: string, f: ForkOf | undefined, draw: () => void) {
    slim = (SLIM[id] ?? SLIM_ONE) * (framed ? 0.72 : f?.fine ? 1.05 : 1);
    broad = BROAD.includes(id);
    dye = f ? forked.look(f).dye : id.startsWith('gs_') ? undefined : dyes[doer];
    draw();
    dye = undefined;
    broad = false;
    slim = 1;
  }

  // ── 여운: 보통 기술 열넷이 터진 뒤에 남는 두 번째 조각. 다음 명령은 기다리지 않는다 ──
  const low = (b: Box): Box => ({ x: b.x, y: footOf(b) - 24, w: b.w * 1.1, h: 40 });
  const all = (y: number, h: number): Box => ({ x: view().W / 2, y: view().floor * y, w: view().W, h: view().floor * h });
  const LATE = { wait: 200, late: 180, ms: [520, 800] as [number, number], fade: [0.08, 0.35] as [number, number] };
  const after: Record<string, (b: Box) => void> = {
    cut: (b) => drift(12, [SLIVER, GLINT], SILVER, { ...b, w: b.w * 1.2, h: b.h * 0.6 }, { ...LATE, vy: [-60, 40], g: 420, big: [33, 76] }),
    stand: () => drift(16, GLINT, SILVER, all(0.55, 0.5), { ...LATE, vy: [-130, -40], big: [33, 90] }),
    pour(b) {
      drift(14, [DROP, BEAD], CREAM, { ...b, h: b.h * 0.5 }, { ...LATE, vy: [0, 80], g: 900, big: [33, 76], spin: 0 });
      smoke(STEAM, b.x, b.y - b.h * 0.2, size(b) * 0.6, { wait: 220, ms: 560, vy: -140, a: 0.4 });
    },
    shot: () => drift(19, [DROP, BEAD], COFFEE, all(0.35, 0.4), { ...LATE, vy: [0, 90], g: 1000, big: [38, 90], spin: 0 }),
    hammer(b) {
      drift(16, [EMBER, ASH], MOLTEN, low(b), { ...LATE, vy: [-220, -80], big: [30, 72] });
      for (const k of [-1, 1]) smoke(DUST, b.x + k * b.w * 0.45, footOf(b), size(b) * 0.45, { wait: 160, ms: 560, vx: k * 70, vy: -26, a: 0.5 });
    },
    anvil: () => drift(19, [EMBER, GLINT], MOLTEN, all(0.8, 0.3), { ...LATE, vy: [-240, -90], big: [30, 76] }),
    point: (b) => drift(14, [SLIVER, GLINT], GLASS, { ...b, w: b.w * 0.8, h: b.h * 0.5 }, { ...LATE, vy: [-30, 50], g: 260, big: [33, 81] }),
    aid: () => drift(14, [PETAL, GLINT], LEAF, all(0.6, 0.5), { ...LATE, vy: [50, 140], big: [38, 86] }),
    ray: (b) => drift(19, [GLINT, SIX], GOLD, { ...low(b), w: b.w * 1.4, h: b.h * 0.5 }, { ...LATE, vy: [-150, -40], big: [30, 76] }),
    chart: () => drift(22, [GLINT, SIX], NIGHT, all(0.34, 0.4), { ...LATE, wait: 380, vy: [50, 150], big: [30, 76] }),
    pick(b) {
      drift(15, ICE, FROST, { ...b, h: b.h * 0.4 }, { ...LATE, vy: [-60, 60], g: 1000, big: [30, 72], spin: 260 });
      smoke(GHOST, b.x, footOf(b), size(b) * 0.7, { wait: 170, ms: 560, vy: -20, a: 0.4 });
    },
    rope(b) {
      for (const k of [-1, 0, 1]) smoke(DUST, b.x + k * b.w * 0.45, footOf(b), size(b) * 0.5, { wait: 140, ms: 600, vx: k * 60, vy: -30, a: 0.55 });
      drift(11, ASH, HEMP, { ...b, h: b.h * 0.6 }, { ...LATE, vy: [20, 90], big: [33, 72] });
    },
    pan: (b) => drift(18, [EMBER, STREAK], FLAME, { ...b, h: b.h * 0.6 }, { ...LATE, vy: [-200, -60], big: [30, 72], spin: 40 }),
    meal: () => drift(14, [CURL, GLINT], GOLD, all(0.92, 0.2), { ...LATE, wait: 420, vy: [-170, -70], big: [38, 90] }),
  };

  // ── 적의 공격: 보는 사람에게 닿는다 ──
  const front = () => {
    const { W, floor } = view();
    return { x: W / 2, y: floor * 0.52, z: Math.min(floor * 1.05, W * 1.15) * SLIM_FOE * heft };
  };
  const foes = {
    /** 이빨 두 줄이 맞물린다. k는 히드라의 몇째 머리인지 */
    bite(big: boolean, hue: Hue = BLOOD, k = -1) {
      const { W } = view();
      let { x, y, z } = front();
      if (k >= 0) {
        x += (k % 3 - 1) * Math.min(W * 0.27, z * 0.34);
        y += (k % 2) * 40 - 10;
      }
      const w = z * (big ? 1.1 : k >= 0 ? 0.8 : 0.85);
      const turn = k < 0 ? rnd(-8, 8) : [24, 0, -24][k % 3];
      put('foe', hue, { n: 0, x, y, w, h: w, turn, ms: 420, grow: [1.4, 0.92], fade: [0.1, 0.45], dry: 0.4, cover: 0.85 });
      spray(12, [DROP, SLIVER], hue, x, y, { fast: [300, 1000], along: true, wait: 60, big: [20, 48] });
    },
    /** 발톱이나 칼 */
    slash(big: boolean, blade: boolean, hue: Hue = BLOOD) {
      const { x, y, z } = front();
      if (blade) arc(big ? 5 : 0, hue, x, y, z * (big ? 1.5 : 1.25), big ? -38 : 32, { flip: !big, ms: 460 });
      else put('foe', hue, { n: 1, x, y, w: z * 1.15, h: z * 1.15, ms: 460, wipe: 0.25, turn: rnd(-10, 10), fade: [0, 0.4], dry: 0.4, cover: 0.85 });
      spray(14, [STREAK, SLIVER], hue, x, y, { dir: blade ? -40 : 60, wide: 90, along: true, fast: [400, 1100] });
    },
    /** 내려치기 */
    smash(big: boolean, hue: Hue = BLOOD) {
      const { W, floor } = view();
      const { x, z } = front();
      put('foe', hue, { n: 2, x, y: floor * 0.55, w: z * (big ? 1.25 : 0.95), h: floor * 1.15, ms: 520, grow: [1.15, 1], fade: [0, 0.5], dry: 0.4, cover: 0.85 });
      put('crack', hue, { x, y: floor * 0.98, w: W * (big ? 1.4 : 1), h: floor * 0.26, ms: 760, grow: [0.5, 1], fade: [0, 0.6], dry: 0.5, cover: 0.8 });
      put('crest', DUST, { x, y: floor * 0.95, w: W * 1.25, h: floor * 0.36, ms: 640, grow: [0.45, 1.1], fade: [0, 0.6], cover: 0.8 });
      spray(big ? 26 : 14, ROCK, DUST, x, floor * 0.95, { dir: -90, wide: 150, fast: [420, 1250], g: 1900, big: [22, 66], cover: 1, ms: [500, 950] });
      if (big) flash(hue, 0.25);
    },
    /** 뿔을 세우고 달려든다 */
    charge(hue: Hue = MOLTEN, from = 0.35) {
      const { W, floor } = view();
      const { x, y, z } = front();
      // 뿔 그림은 옆이 잘려 있어 화면보다 넓게 둔다
      put('foe', hue, { n: 4, x, y, w: Math.max(W * 1.2, z * 1.5), h: z * 1.3, ms: 620, grow: [from, 1.25], fade: [0.05, 0.35], cover: 0.85 });
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2 + rnd(-0.1, 0.1);
        line(hue, x + Math.cos(a) * z * 0.24, y + Math.sin(a) * z * 0.2, x + Math.cos(a) * W, y + Math.sin(a) * floor, 30, { ms: 340, wait: i * 9, wipe: 0.5, a: 0.75 });
      }
      for (let i = 0; i < 4; i++) smoke(DUST, W * (0.15 + i * 0.23), floor * 0.92, z * 0.5, { ms: 800, wait: 90, a: 0.7, cover: 0.8 });
      flash(hue, 0.28, 60);
    },
    /** 화살, 창, 독침 */
    shot(from: Box, big: boolean, hue: Hue = BLOOD) {
      const { x, y, z } = front();
      line(hue, from.x, from.y - from.h * 0.1, x, y + z * 0.2, big ? 120 : 66, { ms: 280, wipe: 0.35 });
      boom(hue, x, y + z * 0.2, z * (big ? 1 : 0.6), { wait: 50 });
      spray(12, [STREAK, SLIVER], hue, x, y + z * 0.2, { along: true, fast: [380, 1000], wait: 50 });
    },
    /** 떼의 침 하나 */
    sting(k: number) {
      const { x, y, z } = front();
      for (let i = 0; i < 3; i++) {
        const a = k * 2.4 + i * 2.1;
        const tx = x + Math.cos(a) * z * rnd(0.12, 0.36);
        const ty = y + Math.sin(a) * z * rnd(0.1, 0.3);
        line(BLOOD, tx + Math.cos(a) * z * 0.5, ty - z * 0.4, tx, ty, 60, { ms: 260, wait: i * 32 });
        boom(BLOOD, tx, ty, z * 0.42, { wait: 40 + i * 32, ms: 280 });
      }
    },
    /** 비명: 고리가 겹겹이 번진다 */
    scream(from: Box) {
      const { z } = front();
      const y = from.y - from.h * 0.28;
      for (let i = 0; i < 5; i++) put('foe', GHOST, { n: 3, x: from.x, y, w: z * 1.9, h: z * 1.7, ms: 720, wait: i * 75, turn: i * 34, spin: i % 2 ? 26 : -26, grow: [0.08, 1.15], fade: [0.05, 0.45], a: 0.95 - i * 0.1, cover: 0.8 });
      flash(GHOST, 0.24, 80);
      drift(14, [ASH, CURL], GHOST, { x: from.x, y: from.y, w: from.w * 1.6, h: from.h }, { vy: [-160, -40] });
    },
    /** 모두에게: 땅을 울리는 물결이나 튀는 독, 퍼지는 홀씨 */
    all(from: Box, what: 'quake' | 'venom' | 'spore' | 'cold', own?: Hue) {
      const { W, floor } = view();
      const { x, y, z } = front();
      const hue = own ?? (what === 'quake' ? MOLTEN : what === 'cold' ? GHOST : VENOM);
      if (what === 'quake') {
        for (let i = 0; i < 3; i++) put('ring', i ? DUST : hue, { n: i % 2, x: from.x, y: footOf(from), w: W * (1.2 + i * 0.35), h: floor * (0.34 + i * 0.1), ms: 640, wait: i * 70, grow: [0.15, 1.1], fade: [0, 0.5], cover: 0.8 });
        put('crest', DUST, { x, y: floor * 0.96, w: W * 1.4, h: floor * 0.42, ms: 700, wait: 90, grow: [0.5, 1.1], fade: [0, 0.6], cover: 0.85 });
        spray(20, ROCK, DUST, x, floor, { dir: -90, wide: 160, fast: [380, 1100], g: 1800, big: [20, 54], cover: 1, wait: 80 });
      } else if (what === 'spore') {
        for (let i = 0; i < 7; i++) smoke(hue, from.x, from.y - from.h * 0.2, z * 0.55, { wait: i * 32, ms: 950, vx: (i - 3) * W * 0.17, vy: rnd(-60, 120), a: 0.65 });
        spray(28, [DOT, BUBBLE], hue, from.x, from.y - from.h * 0.2, { fast: [180, 760], g: 160, ms: [600, 1000], big: [14, 36] });
      } else {
        put('foe', hue, { n: 5, x, y, w: z * 1.35, h: z * 1.35, ms: 620, grow: [0.5, 1.12], fade: [0.03, 0.45], dry: 0.4, cover: 0.85 });
        for (let i = 0; i < 4; i++) put('splash', hue, { x: W * (0.14 + i * 0.24), y: floor * rnd(0.55, 0.9), w: z * 0.5, h: z * 0.6, ms: 520, wait: 60 + i * 40, fade: [0, 0.3], cover: 0.75 });
        spray(18, [DROP, SPLAT], hue, x, y, { along: true, fast: [300, 1000], g: 1200, big: [22, 56], cover: 0.8 });
      }
    },
  };

  // ── 조각을 더 쓰는 적(art.ts wood). from은 때리는 적, k는 이어지는 공격의 몇 번째인지, tie는 묶는 공격인지 ──
  const chips = (n: number, bit: number | readonly number[], hue: Hue, x: number, y: number, o: Parameters<typeof spray>[5] = {}) => spray(n, bit, hue, x, y, { art: 'chips', big: [26, 62], ...o });
  /** 잎이 바람에 쓸려 화면을 가로지른다 */
  function leaves(n: number, hue: Hue, o: { wait?: number; side?: number; late?: number } = {}) {
    const { W, floor } = view();
    const { wait = 0, side = 1, late = 260 } = o;
    for (let i = 0; i < n; i++) put('chips', i % 4 ? hue : LEAFY, { n: i % 3 ? LEAF5 : LEAF1, x: W / 2 - side * rnd(0.1, 1) * W, y: rnd(-0.05, 0.95) * floor, w: rnd(24, 66), ms: rnd(700, 1150), wait: wait + rnd(0, late), vx: side * rnd(0.7, 1.5) * W, vy: rnd(-120, 200), spin: rnd(-420, 420), turn: rnd(0, 360), fade: [0.08, 0.3], cover: 0.95 });
  }
  /** 덩굴이나 뿌리 한 줄기가 휘며 화면을 후려친다. side는 오는 쪽 */
  function lash(art: 'vine' | 'root' | 'silk', hue: Hue, side: number, o: { wait?: number; w?: number; ms?: number; y?: number } = {}) {
    const { W, floor } = view();
    const { x, y, z } = front();
    const { wait = 0, w = z * 0.2, ms = 520, y: up = 0 } = o;
    put(art, hue, { x: 0, y: 0, w, ms, wait, wipe: 0.34, fade: [0, 0.3], cover: 0.95, path: (u, t) => {
      const swing = Math.min(1, t * 3.2);
      return [x + side * W * (0.62 - u * 1.18), y + up + Math.sin(u * 3.4 + 0.3) * z * (0.42 - swing * 0.62) + (1 - u) * floor * (0.28 - swing * 0.2)];
    } });
  }
  /** 땅을 뚫고 솟는 뿌리 하나 */
  const root = (x: number, h: number, o: { wait?: number; ms?: number; w?: number; hue?: Hue; a?: number } = {}) => put('roots', o.hue ?? BARK, { x, y: view().floor + 26, foot: 0.97, w: o.w ?? h * 0.86, h, ms: o.ms ?? 760, wait: o.wait, a: o.a, flip: Math.random() < 0.5, grow: [0.35, 1.04], fade: [0.03, 0.35], cover: 1 });
  const web = (x: number, y: number, w: number, o: { wait?: number; ms?: number; a?: number } = {}) => put('web', SILK, { x, y, w, h: w, ms: o.ms ?? 820, wait: o.wait, a: o.a, turn: rnd(-25, 25), grow: [0.2, 1.05], fade: [0.02, 0.4], cover: 0.45 });
  type Blow = (from: Box, k: number, tie: boolean) => void;
  const wood = {
    /** 거미줄을 뱉는다 */
    web(from) {
      const { x, y, z } = front();
      for (let i = 0; i < 3; i++) put('silk', SILK, { x: 0, y: 0, w: z * (0.16 + i * 0.03), ms: 420, wait: i * 26, wipe: 0.3, cover: 0.7, path: (u, t) => [from.x + (x - from.x) * u + Math.sin(u * 8 + i * 2 + t * 9) * 26 * (1 - u), from.y + (y - from.y) * u + (i - 1) * 40 * Math.sin(u * 3.1)] });
      web(x, y, z * 1.25, { wait: 40, ms: 900 });
      web(x + z * 0.24, y - z * 0.2, z * 0.6, { wait: 110, ms: 760, a: 0.8 });
      boom(SILK, x, y, z * 0.55, { wait: 40, ms: 260 });
      chips(14, SCRAP, SILK, x, y, { wait: 60, fast: [260, 900], g: 500 });
    },
    /** 그림자를 끌며 좌우로 번갈아 문다 */
    fang(_f, k) {
      const { x, y, z } = front();
      const s = k % 2 ? -1 : 1;
      shade(x, y, z * 1.1, z, { ms: 420, a: 0.6, hue: DUSK });
      for (let i = 0; i < 3; i++) smoke(SHADOW, x - s * z * (0.5 - i * 0.2), y + z * 0.1, z * 0.5, { ms: 560, vx: s * 420, vy: -20, a: 0.55 });
      put('foe', BLOOD, { n: 0, x: x + s * z * 0.12, y, w: z * 0.92, h: z * 0.92, turn: s * 20, ms: 420, grow: [1.4, 0.9], fade: [0.08, 0.45], cover: 0.85 });
      arc(3, SHADOW, x, y + z * 0.06, z * 1.25, s * 34, { flip: s < 0, wait: 30 });
      spray(12, [DROP, SLIVER], BLOOD, x, y, { along: true, fast: [340, 1100], wait: 50 });
    },
    /** 앞발로 크게 할퀴고 등의 가시가 튄다 */
    maul(_f, k) {
      const { W, floor } = view();
      const { x, y, z } = front();
      const s = k % 2 ? -1 : 1;
      put('foe', BLOOD, { n: 1, x, y, w: z * 1.45, h: z * 1.4, flip: s < 0, ms: 520, wipe: 0.2, fade: [0, 0.4], dry: 0.4, cover: 0.9 });
      put('foe', BRIAR, { n: 1, x: x + s * 14, y: y + 18, w: z * 1.3, h: z * 1.25, flip: s < 0, ms: 620, wait: 50, wipe: 0.25, a: 0.55, fade: [0, 0.5] });
      put('crest', DUST, { x, y: floor * 0.96, w: W * 1.15, h: floor * 0.32, ms: 620, grow: [0.45, 1.1], fade: [0, 0.6], cover: 0.8 });
      chips(18, [THORN, SPRIG], BRIAR, x, y, { along: true, fast: [420, 1300], g: 900 });
      spray(12, ROCK, DUST, x, floor * 0.94, { dir: -90, wide: 150, fast: [380, 1050], g: 1900, cover: 1 });
    },
    /** 날개가 부풀며 가루가 화면을 덮는다 */
    dust(from) {
      const { W, floor } = view();
      const { z } = front();
      const y = from.y - from.h * 0.1;
      put('wings', POWDER, { x: from.x, y, w: z * 1.5, h: z * 1.3, ms: 820, grow: [0.2, 1.15], fade: [0.03, 0.55], cover: 0.75 });
      put('wings', GHOST, { x: from.x, y, w: z * 1.9, h: z * 1.6, ms: 900, wait: 90, grow: [0.2, 1.2], fade: [0.03, 0.6], a: 0.45, cover: 0.3 });
      for (let i = 0; i < 7; i++) smoke(POWDER, W * (0.05 + i * 0.15), floor * rnd(0.3, 0.8), z * 0.5, { wait: 80 + i * 30, ms: 1000, vy: 60, a: 0.5 });
      drift(44, [DOT, GLINT], POWDER, { x: W / 2, y: floor * 0.35, w: W, h: floor * 0.7 }, { vy: [40, 200], big: [12, 34], ms: [700, 1300], late: 320, wait: 60 });
    },
    /** 덫처럼 맞물린다 */
    snap() {
      const { x, y, z } = front();
      shade(x, y, z, z, { ms: 420, a: 0.55, hue: MOSS });
      put('foe', LEAFY, { n: 0, x, y, w: z * 1.12, h: z * 1.12, turn: 90, ms: 460, grow: [1.6, 0.9], fade: [0.08, 0.4], cover: 0.95 });
      put('foe', BLOOD, { n: 0, x, y, w: z * 0.9, h: z * 0.9, ms: 420, wait: 60, grow: [1.4, 0.9], fade: [0.08, 0.4], cover: 0.8 });
      chips(18, [LEAF1, SPRIG, THORN], LEAFY, x, y, { wait: 60, fast: [320, 1050], g: 700 });
    },
    /** 덩굴 채찍. 묶을 때는 화면을 휘감는다 */
    lash(_f, k, tie) {
      const { x, y, z } = front();
      const s = k % 2 ? -1 : 1;
      lash('vine', BRIAR, s, { w: z * 0.26 });
      lash('vine', LEAFY, -s, { w: z * 0.2, wait: 90, y: z * 0.12 });
      boom(BRIAR, x, y, z * 0.7, { wait: 70, ms: 300 });
      chips(20, [LEAF1, THORN, SPRIG], LEAFY, x, y, { wait: 70, fast: [320, 1150], g: 700 });
      if (tie) put('wreath', BRIAR, { x, y, w: z * 1.4, h: z * 1.3, ms: 860, wait: 100, turn: rnd(-20, 20), spin: 60, grow: [1.6, 0.86], fade: [0.12, 0.4], cover: 0.9 });
    },
    /** 발톱이 위에서 긁어내린다 */
    talon(_f, k) {
      const { x, y, z } = front();
      const s = k % 2 ? -1 : 1;
      put('talon', PLUME, { x: x + s * z * 0.1, y, w: z * 0.95, h: z * 1.1, turn: s * 14, ms: 440, wipe: 0, vy: 320, grow: [1.25, 0.95], fade: [0.05, 0.45], cover: 0.9 });
      put('talon', BLOOD, { x: x + s * z * 0.1, y: y + z * 0.06, w: z * 0.95, h: z * 1.1, turn: s * 14, ms: 560, wait: 60, vy: 200, fade: [0.05, 0.5], a: 0.6 });
      spray(16, FEATHER, PLUME, x, y, { fast: [200, 760], g: 240, big: [26, 60], ms: [560, 1000] });
    },
    /** 하늘에서 내리 덮친다 */
    swoop() {
      const { W, floor } = view();
      const { x, y, z } = front();
      shade(W / 2, floor * 0.5, W, floor, { ms: 720, a: 0.75, hue: DUSK });
      for (let i = 0; i < 9; i++) line(PLUME, W * (0.06 + i * 0.11), -40, x + (i - 4) * z * 0.07, y + z * 0.3, 34, { ms: 300, wait: i * 7, wipe: 0.5, a: 0.75 });
      put('talon', PLUME, { x, y: -z * 0.25, to: [x, y + z * 0.06], w: z * 1.35, h: z * 1.5, ms: 640, grow: [0.6, 1.25], fade: [0.02, 0.4], cover: 0.95 });
      boom(PLUME, x, y + z * 0.2, z * 1.2, { wait: 90, ms: 420 });
      put('crest', DUST, { x, y: floor * 0.97, w: W * 1.35, h: floor * 0.42, ms: 700, wait: 90, grow: [0.4, 1.1], fade: [0, 0.6], cover: 0.85 });
      spray(34, FEATHER, PLUME, x, y, { wait: 80, fast: [320, 1300], g: 260, big: [30, 84], ms: [800, 1500] });
      spray(14, STREAK, BLOOD, x, y + z * 0.2, { wait: 90, along: true, fast: [400, 1300] });
      flash(PLUME, 0.26, 80);
    },
    /** 나무 주먹이 좌우에서 잇달아 찌른다 */
    jab(_f, k) {
      const { x, y, z } = front();
      const s = k % 2 ? -1 : 1;
      const tx = x - s * z * rnd(0.02, 0.2);
      const ty = y + ((k % 3) - 1) * z * 0.18;
      line(BARK, x + s * z * 0.95, ty - z * 0.3, tx, ty, z * 0.26, { ms: 260, wipe: 0.3 });
      boom(BARK, tx, ty, z * 0.6, { wait: 40, ms: 300 });
      chips(9, SPLINTER, BARK, tx, ty, { wait: 40, along: true, fast: [300, 1000], g: 1000, big: [30, 66] });
    },
    /** 뼈 뿔을 세우고 들이받는다 */
    gore() {
      const { x, y, z } = front();
      shade(x, y, z * 1.2, z * 1.1, { ms: 460, a: 0.5, hue: DEEP });
      foes.charge(POWDER, 0.95);
      boom(BLOOD, x, y, z * 0.9, { wait: 110, ms: 360 });
      chips(20, [LEAF5, LEAF1], MAPLE, x, y + z * 0.3, { wait: 80, dir: -90, wide: 200, fast: [300, 1000], g: 500 });
    },
    /** 푸른 넋 셋이 휘어 날아온다 */
    hex(from) {
      const { x, y, z } = front();
      put('halo', SPIRIT, { x: from.x, y: from.y - from.h * 0.2, w: z * 0.5, ms: 420, spin: 200, grow: [0.4, 1.2], fade: [0.1, 0.5] });
      for (let i = 0; i < 3; i++) {
        const tx = x + (i - 1) * z * 0.2;
        put('comet', SPIRIT, { x: from.x, y: from.y - from.h * 0.2, to: [tx, y], bow: (i - 1) * z * 0.36, along: true, w: z * 0.62, h: z * 0.24, ms: 260, wait: i * 46, fade: [0.1, 0.1], cover: 0.8 });
        boom(SPIRIT, tx, y, z * 0.62, { wait: 130 + i * 50, ms: 380 });
      }
      put('foe', SPIRIT, { n: 3, x, y, w: z, h: z, ms: 560, wait: 150, spin: 40, grow: [0.3, 1.1], fade: [0, 0.6], a: 0.8 });
      drift(16, [CURL, DOT], SPIRIT, { x, y, w: z, h: z * 0.7 }, { wait: 120, vy: [-190, -60] });
    },
    /** 땅에서 작은 뿌리가 찌른다 */
    stab(_f, k) {
      const { floor } = view();
      const { x, z } = front();
      const s = k % 2 ? -1 : 1;
      root(x + s * z * 0.14, floor * 0.62, { ms: 560 });
      root(x - s * z * 0.2, floor * 0.4, { ms: 520, wait: 50 });
      boom(LEAFY, x + s * z * 0.1, floor * 0.6, z * 0.5, { wait: 40, ms: 280 });
      chips(12, [LEAF1, SPRIG], LEAFY, x, floor * 0.75, { dir: -90, wide: 120, fast: [300, 900], g: 1000 });
    },
    /** 가시 돋은 낫 */
    reap(_f, k) {
      const { x, y, z } = front();
      const s = k % 2 ? -1 : 1;
      shade(x, y, z * 1.1, z, { ms: 420, a: 0.5, hue: MOSS });
      arc(5, BRIAR, x, y, z * 1.5, s * 36, { flip: s < 0, ms: 480 });
      arc(0, BLOOD, x, y + 16, z * 1.25, s * 32, { flip: s < 0, wait: 40, ms: 460 });
      chips(16, [THORN, SPRIG], BRIAR, x, y, { dir: s * 40, wide: 110, along: true, fast: [420, 1250], g: 600 });
    },
    /** 가시덤불이 벽처럼 치솟는다 */
    briar() {
      const { W, floor } = view();
      const { x, y, z } = front();
      flash(BRIAR, 0.3);
      shade(W / 2, floor * 0.6, W, floor, { ms: 760, a: 0.7, hue: MOSS });
      for (let i = 0; i < 3; i++) put('spikes', BRIAR, { x: W / 2 + (i - 1) * 24, y: floor + 24, foot: 0.96, w: Math.max(W * 1.25, 760), h: floor * (0.85 - i * 0.2), ms: 820, wait: i * 60, flip: i % 2 === 1, grow: [0.4, 1.04], fade: [0.02, 0.35], cover: 1, a: 1 - i * 0.08 });
      put('thorns', BRIAR, { x, y, w: z * 1.5, h: z * 1.5, ms: 620, wait: 70, turn: 20, grow: [0.3, 1.15], fade: [0, 0.4], cover: 0.95 });
      put('foe', BLOOD, { n: 2, x, y: floor * 0.55, w: z * 1.1, h: floor * 1.1, ms: 460, fade: [0, 0.5], cover: 0.8 });
      put('crack', BRIAR, { x, y: floor * 0.98, w: W * 1.4, h: floor * 0.26, ms: 860, grow: [0.5, 1], fade: [0, 0.6], cover: 0.8 });
      chips(34, [THORN, SPRIG, LEAF1], BRIAR, x, floor * 0.8, { wait: 60, dir: -90, wide: 170, along: true, fast: [500, 1600], g: 1200, big: [30, 78], ms: [600, 1100] });
    },
    /** 거대한 팔이 내려온다 */
    arm(_f, k) {
      const { W, floor } = view();
      const { x, y, z } = front();
      const s = k % 2 ? -1 : 1;
      put('root', BARK, { x: x + s * z * 0.34, y: y - z * 0.16, w: z * 1.7, h: z * 0.72, turn: s > 0 ? 118 : 62, ms: 460, vy: 520, fade: [0.02, 0.4], cover: 1 });
      put('foe', MAPLE, { n: 2, x, y: floor * 0.55, w: z * 1.15, h: floor * 1.15, ms: 520, wait: 40, fade: [0, 0.5], cover: 0.85 });
      put('crack', BARK, { x, y: floor * 0.98, w: W * 1.25, h: floor * 0.26, ms: 800, wait: 40, grow: [0.5, 1], fade: [0, 0.6], cover: 0.8 });
      put('crest', DUST, { x, y: floor * 0.95, w: W * 1.25, h: floor * 0.36, ms: 640, wait: 40, grow: [0.45, 1.1], fade: [0, 0.6], cover: 0.8 });
      chips(18, [SPLINTER, LEAF5], BARK, x, floor * 0.9, { wait: 40, dir: -90, wide: 150, fast: [420, 1300], g: 1600 });
    },
    /** 화면 가득 뿌리가 솟는다 */
    uproot() {
      const { W, floor } = view();
      const { x, y, z } = front();
      const n = Math.max(5, Math.round(W / 130));
      flash(MAPLE, 0.36);
      shade(W / 2, floor * 0.55, W * 1.1, floor * 1.1, { ms: 1000, a: 0.8 });
      put('crack', MAPLE, { x, y: floor * 0.98, w: W * 1.6, h: floor * 0.36, ms: 1100, grow: [0.4, 1], fade: [0, 0.5], cover: 0.9 });
      for (let i = 0; i < n; i++) {
        const far = Math.abs(i - (n - 1) / 2);
        root(W * ((i + 0.5) / n), floor * (1.12 - (far / n) * 0.55) * rnd(0.9, 1.06), { wait: far * 38, ms: 1000, w: row((W / n) * 2.3), hue: i % 2 ? BARK : [0xffe0a8, 0x9a5426] });
      }
      boom(MAPLE, x, y, z * 1.3, { wait: 40, ms: 520 });
      for (let i = 0; i < 4; i++) smoke(SOIL, W * (0.12 + i * 0.25), floor * rnd(0.88, 1.02), Math.min(z * 0.6, W * 0.62) * rnd(0.75, 1.1), { wait: 40 + i * 35, ms: rnd(760, 1000), a: 0.6, cover: 0.55, vy: rnd(-150, -60) });
      spray(26, ROCK, DUST, x, floor * 0.96, { dir: -90, wide: 165, fast: [520, 1650], g: 1900, big: [24, 74], cover: 1, ms: [600, 1100] });
      chips(26, [SPLINTER, LEAF5], MAPLE, x, floor * 0.9, { dir: -90, wide: 170, fast: [500, 1600], g: 900, big: [28, 74], ms: [800, 1400], wait: 50 });
    },
  } satisfies Record<string, Blow>;
  /** 모두에게 하는 공격 */
  const wide = {
    web(from) {
      const { W, floor } = view();
      const { z } = front();
      flash(SILK, 0.22);
      for (const k of [-1, 1, 0]) {
        const tx = W * (0.5 + k * 0.33);
        const ty = floor * (k ? 0.42 : 0.6);
        put('silk', SILK, { x: 0, y: 0, w: z * 0.17, ms: 420, wipe: 0.3, cover: 0.7, path: (u, t) => [from.x + (tx - from.x) * u, from.y + (ty - from.y) * u + Math.sin(u * 7 + t * 8 + k) * 30 * (1 - u)] });
        web(tx, ty, Math.max(z * 0.95, W * 0.5), { wait: 50 + Math.abs(k) * 50, ms: 980 });
      }
      chips(26, SCRAP, SILK, W / 2, floor * 0.5, { wait: 80, fast: [300, 1200], g: 420, ms: [600, 1100] });
    },
    dust: wood.dust,
    /** 잎이 휘몰아치고 땅이 울린다. 묶을 때는 덩굴이 아래에서 올라와 감는다 */
    storm(from, _k, tie) {
      const { W, floor } = view();
      const { x, y, z } = front();
      shade(W / 2, floor * 0.5, W, floor * 0.95, { ms: 900, a: 0.6 });
      for (let i = 0; i < 5; i++) put('gust', i % 2 ? MAPLE : LEAFY, { x: 0, y: 0, w: rnd(80, 150), ms: rnd(560, 800), wait: i * 45, wipe: 0.42, a: 0.8, cover: 0.7, path: (u, k) => [W * (-0.15 + u * 1.3), floor * (0.12 + i * 0.19) + Math.sin(u * 5 + i * 1.3 + k * 4) * floor * 0.07] });
      leaves(tie ? 26 : 46, MAPLE);
      for (let i = 0; i < 2; i++) put('ring', i ? DUST : BARK, { n: i, x: from.x, y: footOf(from), w: W * (1.2 + i * 0.35), h: floor * (0.34 + i * 0.1), ms: 640, wait: i * 70, grow: [0.15, 1.1], fade: [0, 0.5], cover: 0.8 });
      if (!tie) return;
      for (let i = 0; i < 4; i++) put('vine', i % 2 ? BRIAR : LEAFY, { x: 0, y: 0, w: z * 0.24, ms: 860, wait: i * 45, wipe: 0.34, cover: 0.95, path: (u, k) => [W * (0.12 + i * 0.25) + Math.sin(u * 6 + i * 2 + k * 2) * W * 0.09, floor * (1.08 - u * 1.05)] });
      put('wreath', BRIAR, { x, y, w: Math.max(z, W * 0.8) * 1.3, h: z * 1.35, ms: 900, wait: 130, spin: 50, grow: [1.6, 0.9], fade: [0.12, 0.4], cover: 0.9 });
    },
  } satisfies Record<string, Blow>;

  // ── 바람이 부는 전투의 적(art.ts cliff). from은 때리는 적, k는 이어지는 공격의 몇 번째인지, kind는 적 ──
  type Swoop = (from: Box, k: number, kind: string) => void;
  const grit = (n: number, bit: number | readonly number[], hue: Hue, x: number, y: number, o: Parameters<typeof spray>[5] = {}) => spray(n, bit, hue, x, y, { art: 'grit', big: [28, 70], ...o });
  /** 깃털이 흩날린다 */
  const molt = (n: number, hue: Hue, b: Box, o: Parameters<typeof drift>[4] = {}) => drift(n, [QUILL, DOWN], hue, b, { art: 'grit', vy: [30, 200], vx: [-130, 130], big: [30, 76], ms: [900, 1500], spin: 200, late: 180, fade: [0.08, 0.45], ...o });
  /** 돌기둥 무리 하나가 땅을 뚫고 솟는다 */
  const pillar = (x: number, h: number, hue: Hue, o: { wait?: number; ms?: number; w?: number; a?: number } = {}) => put('pillars', hue, { x, y: view().floor + 24, foot: 0.97, w: o.w ?? h * 0.9, h, ms: o.ms ?? 720, wait: o.wait, a: o.a, flip: Math.random() < 0.5, grow: [0.4, 1.03], fade: [0.02, 0.35], cover: 1 });
  /** 화면을 가로지르는 바람 한 줄기. side 1은 왼쪽 아래에서 오른쪽 위로, -1은 거꾸로 */
  function stream(hue: Hue, side: number, i: number, of: number, o: { wait?: number; ms?: number; w?: number; a?: number } = {}) {
    const { W, floor } = view();
    const y = floor * (-0.05 + ((i + 0.5) / of) * 1.15);
    const rise = floor * 0.34;
    put('breeze', hue, { x: 0, y: 0, w: o.w ?? floor * rnd(0.13, 0.24), ms: o.ms ?? rnd(560, 800), wait: o.wait, wipe: 0.45, a: o.a ?? 0.9, cover: 0.6, path: (u, k) => {
      const v = side > 0 ? u : 1 - u;
      return [W * (-0.2 + v * 1.4), y + rise * (0.5 - v) + Math.sin(u * 5 + i * 1.7 + k * 3) * floor * 0.035];
    } });
  }
  const cliff = {
    /** 갈고리 발톱이 비껴 긁는다 */
    rip(_f, k, kind) {
      const { x, y, z } = front();
      const s = k % 2 ? -1 : 1;
      const hue = coat(kind);
      shade(x, y, z * 1.05, z, { ms: 380, a: 0.5, hue: DUSK });
      put('claws', hue, { x: x + s * z * 0.1, y: y - z * 0.08, w: z * 1.05, h: z * 1.2, flip: s < 0, turn: s * 24, ms: 440, vy: 340, vx: -s * 260, grow: [1.25, 0.96], fade: [0.04, 0.45], cover: 0.92 });
      put('claws', BLOOD, { x: x + s * z * 0.08, y, w: z * 1.05, h: z * 1.2, flip: s < 0, turn: s * 24, ms: 560, wait: 55, vy: 220, vx: -s * 170, fade: [0.05, 0.5], a: 0.65 });
      grit(12, [QUILL, DOWN], hue, x, y, { fast: [220, 860], g: 260, ms: [600, 1100] });
      spray(12, [STREAK, SLIVER], BLOOD, x, y, { dir: 90 + s * 40, wide: 90, along: true, fast: [420, 1200], wait: 40 });
    },
    /** 하늘에서 내리꽂힌다 */
    dive(_f, _k, kind) {
      const { W, floor } = view();
      const { x, y, z } = front();
      const hue = coat(kind);
      shade(W / 2, floor * 0.5, W, floor, { ms: 760, a: 0.78, hue: DUSK });
      for (let i = 0; i < 9; i++) line(hue, W * (0.04 + i * 0.115), -50, x + (i - 4) * z * 0.06, y + z * 0.34, 38, { ms: 320, wait: i * 6, wipe: 0.5, a: 0.75 });
      put('plumes', hue, { x, y: y - z * 0.3, w: z * 2, h: z * 1.3, ms: 620, grow: [0.5, 1.15], fade: [0.03, 0.5], a: 0.85, cover: 0.7 });
      put('claws', hue, { x, y: -z * 0.3, to: [x, y + z * 0.08], w: z * 1.4, h: z * 1.6, ms: 660, grow: [0.6, 1.25], fade: [0.02, 0.4], cover: 0.95 });
      boom(BLOOD, x, y + z * 0.22, z * 1.25, { wait: 80, ms: 440 });
      put('crack', hue, { x, y: floor * 0.98, w: W * 1.35, h: floor * 0.28, ms: 860, wait: 80, grow: [0.45, 1], fade: [0, 0.6], cover: 0.85 });
      put('crest', DUST, { x, y: floor * 0.97, w: W * 1.35, h: floor * 0.44, ms: 720, wait: 80, grow: [0.4, 1.1], fade: [0, 0.6], cover: 0.85 });
      grit(26, [QUILL, DOWN], hue, x, y, { wait: 70, fast: [340, 1350], g: 280, big: [34, 92], ms: [800, 1500] });
      grit(12, [FLINT, BOULDER], STONE, x, floor * 0.95, { wait: 80, dir: -90, wide: 150, fast: [460, 1300], g: 1900, cover: 1 });
      flash(hue, 0.26, 70);
    },
    /** 박쥐 떼가 휩쓸고 지나간다 */
    flock(_f, k, kind) {
      const { W, floor } = view();
      const { x, y, z } = front();
      const s = k % 2 ? -1 : 1;
      const hue = coat(kind);
      const ty = y + ((k % 3) - 1) * z * 0.16;
      put('flock', SOOT, { x: x + s * W * 0.42, y: ty - floor * 0.12 + 10, to: [x - s * W * 0.5, ty + floor * 0.08], bow: 50, flip: s < 0, w: z * 1.25, h: z * 1.25, ms: 460, grow: [0.6, 1.25], fade: [0.06, 0.3], cover: 1, a: 0.8 });
      put('flock', hue, { x: x + s * W * 0.42, y: ty - floor * 0.12, to: [x - s * W * 0.5, ty + floor * 0.08], bow: 50, flip: s < 0, w: z * 1.15, h: z * 1.15, ms: 440, grow: [0.6, 1.25], fade: [0.06, 0.3], cover: 0.95 });
      for (let i = 0; i < 2; i++) {
        const bx = x + rnd(-0.26, 0.26) * z;
        const by = ty + rnd(-0.16, 0.2) * z;
        put('foe', BLOOD, { n: 0, x: bx, y: by, w: z * 0.42, h: z * 0.42, turn: rnd(-40, 40), ms: 320, wait: 30 + i * 40, grow: [1.5, 0.9], fade: [0.1, 0.4], cover: 0.9 });
      }
      spray(8, [DROP, SLIVER], BLOOD, x, ty, { dir: s > 0 ? 180 : 0, wide: 80, along: true, fast: [360, 1000], wait: 40 });
    },
    /** 뿔로 받는다 */
    butt(_f, _k, kind) {
      const { floor } = view();
      const { x, y, z } = front();
      shade(x, y, z * 1.1, z, { ms: 420, a: 0.5, hue: DEEP });
      foes.charge(coat(kind), 0.7);
      boom(BLOOD, x, y, z * 0.7, { wait: 80, ms: 320 });
      grit(12, [FLINT, BOULDER], STONE, x, floor * 0.92, { wait: 60, dir: -90, wide: 160, fast: [360, 1050], g: 1700, cover: 1 });
    },
    /** 바위 뿔이 화면을 들이받아 땅이 갈라진다 */
    ram() {
      const { W, floor } = view();
      const { x, y, z } = front();
      flash(MOLTEN, 0.34);
      shade(W / 2, floor * 0.55, W, floor, { ms: 760, a: 0.7 });
      foes.charge(MOLTEN, 0.95);
      put('plates', STONE, { x, y, w: z * 1.5, h: z * 1.4, ms: 620, wait: 60, grow: [0.35, 1.3], fade: [0, 0.45], cover: 0.95 });
      boom(BLOOD, x, y, z * 1.25, { wait: 60, ms: 440 });
      put('crack', MOLTEN, { x, y: floor * 0.97, w: W * 1.5, h: floor * 0.32, ms: 900, wait: 40, grow: [0.4, 1], fade: [0, 0.6], cover: 0.9 });
      grit(26, [FLINT, PLATE, BOULDER], STONE, x, y + z * 0.2, { wait: 60, fast: [420, 1500], g: 1300, big: [30, 84], cover: 1, ms: [600, 1050] });
    },
    /** 바위 주먹이 땅을 내려치고 돌이 줄지어 솟는다 */
    slam(_f, k, kind) {
      const { W, floor } = view();
      const { x, z } = front();
      foes.smash(true, coat(kind));
      put('slabs', RUBBLE, { x, y: floor + 20, foot: 0.96, w: Math.max(W * 1.15, 620), h: floor * 0.6, flip: k % 2 === 1, ms: 760, wait: 30, grow: [0.45, 1.04], fade: [0.02, 0.4], cover: 1 });
      boom(coat(kind), x, floor * 0.72, z * 0.9, { wait: 20, ms: 360 });
      grit(18, [BOULDER, FLINT], STONE, x, floor * 0.86, { dir: -90, wide: 160, fast: [460, 1400], g: 1900, big: [30, 82], cover: 1, ms: [550, 1000] });
    },
    /** 큰 턱이 맞물린다 */
    jaws() {
      const { x, y, z } = front();
      shade(x, y, z, z, { ms: 420, a: 0.6 });
      put('foe', OCHRE, { n: 0, x, y, w: z * 1.2, h: z * 1.15, turn: 90, ms: 460, grow: [1.7, 0.86], fade: [0.08, 0.4], cover: 0.95 });
      put('foe', BLOOD, { n: 0, x, y, w: z * 0.92, h: z * 0.92, turn: 90, ms: 420, wait: 60, grow: [1.4, 0.9], fade: [0.08, 0.4], cover: 0.8 });
      boom(OCHRE, x, y, z * 0.6, { wait: 70, ms: 280 });
      grit(16, [FLINT, PLATE], OCHRE, x, y, { wait: 60, fast: [340, 1100], g: 900, cover: 1 });
    },
    /** 갈고리 사슬이 날아와 채고 간다 */
    hook(from, k, kind) {
      const { W } = view();
      const { x, y, z } = front();
      const s = k % 2 ? -1 : 1;
      const tx = x + s * z * 0.34;
      const ty = y + ((k % 3) - 1) * z * 0.18 + z * 0.1;
      line(IRON, x - s * W * 0.62, from.y - z * (0.42 - (k % 3) * 0.2), tx, ty, z * 0.46, { art: 'chain', ms: 400, wipe: 0.3 });
      arc([0, 3, 1][k % 3], coat(kind), x, ty, z * 1.2, s * 30 + 6, { flip: s < 0, wait: 26, ms: 400 });
      boom(IRON, tx, ty, z * 0.5, { wait: 30, ms: 260 });
      spray(12, [STREAK, METAL], MOLTEN, tx, ty, { along: true, fast: [380, 1200], wait: 30 });
    },
    /** 쇠뇌 화살 하나 */
    bolt(from) {
      const { x, y, z } = front();
      const ty = y + z * 0.12;
      const fx = from.x - Math.max(from.w * 0.3, z * 0.45);
      const fy = from.y - Math.max(from.h * 0.2, z * 0.3);
      line(STEEL, fx, fy, x + (x - fx) * 0.35, ty + (ty - fy) * 0.35, z * 0.42, { art: 'bolt', ms: 380, wipe: 0.28 });
      boom(STEEL, x, ty, z * 0.72, { wait: 45, ms: 300 });
      boom(BLOOD, x, ty, z * 0.95, { wait: 70, ms: 340 });
      spray(14, [STREAK, METAL], STEEL, x, ty, { along: true, fast: [420, 1250], wait: 45 });
    },
    /** 겨눈 뒤의 한 발: 화면을 꿰뚫는다 */
    snipe(from) {
      const { W, floor } = view();
      const { x, y, z } = front();
      const ty = y + z * 0.1;
      const fx = from.x - Math.max(from.w * 0.3, z * 0.6);
      const fy = from.y - Math.max(from.h * 0.2, z * 0.4);
      flash(STEEL, 0.36);
      shade(W / 2, floor * 0.5, W, floor, { ms: 700, a: 0.75, hue: DEEP });
      for (let i = 0; i < 3; i++) line(i ? STEEL : [0xffffff, 0xcfe6ff], fx, fy, x + (x - fx) * 0.5, ty + (ty - fy) * 0.5, z * (0.62 - i * 0.16), { art: i ? 'lance' : 'bolt', ms: 460 + i * 120, wait: i * 20, wipe: 0.22, a: 1 - i * 0.2 });
      boom(STEEL, x, ty, z * 1.45, { wait: 30, ms: 480 });
      boom(BLOOD, x, ty, z * 1.8, { wait: 70, ms: 560 });
      for (let i = 0; i < 2; i++) put('halo', STEEL, { x, y: ty, w: z * (0.8 + i * 0.5), ms: 520, wait: 40 + i * 60, grow: [0.2, 1.15], fade: [0, 0.6], a: 0.8 });
      spray(30, [STREAK, METAL, SLIVER], STEEL, x, ty, { along: true, fast: [500, 1700], wait: 35, big: [28, 74], ms: [450, 900] });
    },
    /** 돌개바람이 다가와 휘감는다 */
    twist(from) {
      const { floor } = view();
      const { x, y, z } = front();
      shade(x, y, z * 1.1, z * 1.1, { ms: 620, a: 0.6, hue: DEEP });
      put('twister', GUSTY, { x: from.x, y: floor * 0.8, to: [x, floor + 10], foot: 0.95, w: z * 0.85, h: z * 1.15, ms: 760, spin: 0, grow: [0.45, 1.2], fade: [0.05, 0.35], cover: 0.85 });
      put('twister', HEAD, { x: from.x, y: floor * 0.8, to: [x + 16, floor + 14], foot: 0.95, flip: true, w: z * 0.98, h: z * 1.2, ms: 820, wait: 50, grow: [0.4, 1.2], fade: [0.05, 0.4], a: 0.6, cover: 0.4 });
      for (let i = 0; i < 3; i++) put('ring', i % 2 ? HEAD : GUSTY, { n: i % 2, x, y: floor * (0.86 - i * 0.24), w: z * (1 + i * 0.22), ms: 460, wait: 60 + i * 50, grow: [0.4, 1.1], fade: [0.05, 0.5], cover: 0.6 });
      grit(18, [WISP, FLINT, DOWN], GUSTY, x, y, { wait: 60, fast: [300, 1050], g: 100 });
      boom(BLOOD, x, y, z * 0.6, { wait: 90, ms: 300 });
    },
    /** 돌기둥이 좌우에서 솟아 친다 */
    pillar(_f, k, kind) {
      const { W, floor } = view();
      const { x, z } = front();
      const s = k % 2 ? -1 : 1;
      foes.smash(false, coat(kind));
      pillar(x + s * z * 0.2, floor * 0.98, STONE, { ms: 700 });
      pillar(x - s * z * 0.34, floor * 0.6, RUBBLE, { ms: 640, wait: 50 });
      grit(16, [PLATE, BOULDER, FLINT], STONE, x + s * z * 0.15, floor * 0.7, { dir: -90, wide: 170, fast: [420, 1250], g: 1800, cover: 1, big: [30, 78] });
      put('crest', DUST, { x, y: floor * 0.97, w: W * 1.2, h: floor * 0.34, ms: 640, wait: 20, grow: [0.45, 1.1], fade: [0, 0.6], cover: 0.8 });
    },
    /** 화면 가득 돌기둥이 솟는다 */
    monolith(_f, _k, kind) {
      const { W, floor } = view();
      const { x, y, z } = front();
      const n = Math.max(4, Math.round(W / 190));
      flash(coat(kind), 0.36);
      shade(W / 2, floor * 0.55, W * 1.1, floor * 1.1, { ms: 1000, a: 0.8 });
      put('crack', coat(kind), { x, y: floor * 0.98, w: W * 1.6, h: floor * 0.36, ms: 1100, grow: [0.4, 1], fade: [0, 0.5], cover: 0.9 });
      for (let i = 0; i < n; i++) {
        const far = Math.abs(i - (n - 1) / 2);
        pillar(W * ((i + 0.5) / n), floor * (1.2 - (far / n) * 0.7) * rnd(0.92, 1.05), i % 2 ? RUBBLE : STONE, { wait: far * 42, ms: 1000, w: row((W / n) * 2) });
      }
      boom(coat(kind), x, y, z * 1.35, { wait: 40, ms: 520 });
      for (let i = 0; i < 4; i++) smoke(DUST, W * (0.12 + i * 0.25), floor * rnd(0.88, 1.02), Math.min(z * 0.6, W * 0.6), { wait: 40 + i * 35, ms: rnd(760, 1000), a: 0.6, cover: 0.6, vy: rnd(-150, -60) });
      grit(34, [PLATE, BOULDER, FLINT], STONE, x, floor * 0.92, { wait: 30, dir: -90, wide: 170, fast: [520, 1700], g: 1800, big: [30, 92], cover: 1, ms: [650, 1150] });
    },
    /** 구름 위에서 내리꽂혀 화면이 깨진다 */
    skyfall(_f, _k, kind) {
      const { W, floor } = view();
      const { x, y, z } = front();
      const hue = coat(kind);
      flash(GOLD, 0.42);
      shade(W / 2, floor * 0.5, W * 1.1, floor * 1.1, { ms: 1050, a: 0.82, hue: DUSK });
      for (let i = 0; i < 11; i++) line(i % 2 ? GOLD : hue, W * (i / 10), -60, x + (i - 5) * z * 0.05, floor * 0.92, 52, { ms: 420, wait: i * 5, wipe: 0.4, a: 0.85 });
      put('plumes', hue, { x, y: y - z * 0.12, w: Math.max(W * 1.3, z * 2.2), h: z * 1.6, ms: 900, grow: [0.45, 1.12], fade: [0.02, 0.5], cover: 0.85 });
      put('claws', GOLD, { x, y: -z * 0.3, to: [x, y + z * 0.1], w: z * 1.6, h: z * 1.8, ms: 760, grow: [0.7, 1.25], fade: [0.02, 0.4], cover: 0.95 });
      put('slabs', RUBBLE, { x, y: floor + 24, foot: 0.96, w: Math.max(W * 1.3, 700), h: floor * 0.7, ms: 960, wait: 60, grow: [0.4, 1.05], fade: [0.02, 0.4], cover: 1 });
      boom(BLOOD, x, y + z * 0.2, z * 1.6, { wait: 40, ms: 560 });
      for (let i = 0; i < 3; i++) wave(i % 2 ? hue : GOLD, x, floor * 0.96, W * (1.2 + i * 0.35), { wait: 40 + i * 80, ms: 760, n: i % 2 });
      put('crack', GOLD, { x, y: floor * 0.98, w: W * 1.6, h: floor * 0.38, ms: 1150, grow: [0.4, 1], fade: [0, 0.5], cover: 0.9 });
      grit(34, [QUILL, DOWN], hue, x, y, { wait: 50, fast: [420, 1600], g: 260, big: [36, 104], ms: [900, 1700] });
      grit(24, [PLATE, BOULDER, FLINT], STONE, x, floor * 0.92, { wait: 50, dir: -90, wide: 165, fast: [520, 1700], g: 1800, big: [30, 90], cover: 1, ms: [650, 1150] });
    },
  } satisfies Record<string, Swoop>;
  /** 바람이 부는 전투의 적이 모두에게 하는 공격 */
  const sweeps = {
    /** 울음이 물결로 번지고 깃털이 떨어진다 */
    shriek(from, _k, kind) {
      const { W, floor } = view();
      const { z } = front();
      const hue = coat(kind);
      const y = from.y - from.h * 0.3;
      shade(W / 2, floor * 0.5, W, floor, { ms: 800, a: 0.55, hue: DUSK });
      for (let i = 0; i < 6; i++) put('foe', i % 2 ? hue : GHOST, { n: 3, x: from.x, y, w: z * (1.7 + i * 0.16), h: z * (1.5 + i * 0.14), ms: 760, wait: i * 62, turn: i * 34, spin: i % 2 ? 30 : -30, grow: [0.06, 1.2], fade: [0.05, 0.45], a: 0.95 - i * 0.08, cover: 0.8 });
      for (let i = 0; i < 3; i++) wave(hue, from.x, y + z * 0.1, W * (1.1 + i * 0.3), { wait: 60 + i * 90, ms: 620, n: 1, a: 0.7 });
      molt(20, hue, { x: W / 2, y: floor * 0.28, w: W, h: floor * 0.5 }, { wait: 80 });
      flash(hue, 0.26, 60);
    },
    /** 긴 몸이 바닥을 쓸며 돌판이 튄다 */
    scythe() {
      const { W, floor } = view();
      const { x, z } = front();
      const y = floor * 0.68;
      shade(W / 2, y, W * 1.05, floor * 0.7, { ms: 560, a: 0.65 });
      put('slabs', OCHRE, { x, y: floor + 18, foot: 0.96, w: Math.max(W * 1.2, 640), h: floor * 0.46, ms: 700, wait: 60, wipe: 0.3, fade: [0, 0.4], cover: 1 });
      arc(5, OCHRE, x, y, Math.max(W * 1.25, z * 1.7), -7, { tall: 0.34, ms: 560, bare: true });
      arc(3, BLOOD, x, y + 34, Math.max(W * 1.15, z * 1.5), -5, { tall: 0.26, ms: 540, wait: 60, bare: true });
      put('crest', DUST, { x, y: floor * 0.96, w: W * 1.4, h: floor * 0.4, ms: 700, wait: 70, grow: [0.5, 1.1], fade: [0, 0.6], cover: 0.85 });
      for (let i = 0; i < 3; i++) grit(8, [PLATE, FLINT], OCHRE, W * (0.2 + i * 0.3), floor * 0.86, { wait: 30 + i * 50, dir: -60, wide: 100, fast: [420, 1300], g: 1600, cover: 1 });
    },
    /** 날갯짓 한 번에 바람벽이 밀려온다 */
    beat(from, _k, kind) {
      const { W, floor } = view();
      const { x, z } = front();
      const hue = coat(kind);
      shade(W / 2, floor * 0.5, W, floor, { ms: 820, a: 0.6, hue: DUSK });
      for (let i = 0; i < 3; i++) put('plumes', i === 1 ? GOLD : hue, { x: from.x, y: from.y - from.h * 0.08, w: Math.max(W * 1.15, z * 1.9), h: z * 1.35, ms: 780, wait: i * 80, grow: [0.3, 1.25], fade: [0.03, 0.55], a: 0.95 - i * 0.25, cover: 0.75 - i * 0.2 });
      for (let i = 0; i < 8; i++) {
        const a = ((i / 7) * 150 + 15) * (Math.PI / 180);
        put('breeze', i % 2 ? hue : HEAD, { x: 0, y: 0, w: z * 0.2, ms: 620, wait: 50 + i * 22, wipe: 0.4, a: 0.85, cover: 0.6, path: (u, t) => [from.x + Math.cos(a) * u * W * 0.85, from.y - from.h * 0.1 + Math.sin(a) * u * floor * 1.05 + Math.sin(u * 5 + t * 5 + i) * 26] });
      }
      put('crest', DUST, { x, y: floor * 0.97, w: W * 1.45, h: floor * 0.46, ms: 720, wait: 120, grow: [0.5, 1.12], fade: [0, 0.6], cover: 0.85 });
      grit(30, [QUILL, DOWN, WISP], hue, from.x, from.y, { wait: 60, dir: 90, wide: 200, fast: [500, 1700], g: 200, big: [34, 92], ms: [700, 1350] });
      flash(hue, 0.24, 60);
    },
  } satisfies Record<string, Swoop>;

  // ── 겹빛이 있는 전투의 적(art.ts prism). from은 때리는 적, k는 이어지는 공격의 몇 번째인지, kind는 적 ──
  const glass = (n: number, bit: number | readonly number[], hue: Hue, x: number, y: number, o: Parameters<typeof spray>[5] = {}) => spray(n, bit, hue, x, y, { art: 'glass', big: [28, 72], ...o });
  /** 땅에서 솟는 유리 무리 하나 */
  const crystal = (x: number, h: number, hue: Hue, o: { wait?: number; ms?: number; w?: number; a?: number } = {}) => put('crystals', hue, { x, y: view().floor + 24, foot: 0.97, w: o.w ?? h * 0.9, h, ms: o.ms ?? 720, wait: o.wait, a: o.a, flip: Math.random() < 0.5, grow: [0.35, 1.04], fade: [0.02, 0.35], cover: 0.95 });
  /** 일곱 빛 고리가 겹쳐 퍼진다. flat이면 땅에 눕는다 */
  function rainbow(x: number, y: number, w: number, o: { wait?: number; ms?: number; a?: number; flat?: boolean } = {}) {
    const { wait = 0, ms = 640, flat = false, a = flat ? 0.45 : 0.72 } = o;
    SEVEN.forEach((hue, i) => put(flat ? 'ring' : 'halo', hue, { x, y, w: w * (1.22 - i * 0.075), ms: ms - i * 16, wait: wait + i * 9, turn: flat ? 0 : i * 26, grow: [0.12, 1.12], fade: [0, 0.6], a, cover: 0.25 }));
  }
  const shaft = (hue: Hue, x: number, y: number, tx: number, ty: number, h: number, o: { wait?: number; ms?: number; wipe?: number; a?: number } = {}) => line(hue, x, y, tx, ty, h, { art: 'ray', ms: 400, wipe: 0.26, ...o });
  const prism = {
    /** 끈적한 몸이 화면을 덮친다 */
    glob(_f, _k, kind) {
      const { W, floor } = view();
      const { x, y, z } = front();
      const hue = coat(kind);
      shade(x, y, z * 1.2, z * 1.1, { ms: 520, a: 0.6, hue: INKY });
      put('foe', hue, { n: 5, x, y: y - z * 0.1, w: z * 1.25, h: z * 1.25, ms: 640, vy: 160, grow: [0.45, 1.15], fade: [0.03, 0.45], cover: 0.95 });
      put('foe', BLOOD, { n: 2, x, y: floor * 0.55, w: z, h: floor * 1.1, ms: 480, wait: 60, a: 0.6, fade: [0, 0.5], dry: 0.4 });
      for (let i = 0; i < 4; i++) put('splash', i % 2 ? hue : SEVEN[(i * 2 + 1) % 7], { x: W * (0.14 + i * 0.24), y: floor * rnd(0.6, 0.9), w: z * 0.5, h: z * 0.62, ms: 560, wait: 40 + i * 36, fade: [0, 0.3], cover: 0.85 });
      glass(16, GOO, hue, x, y, { along: true, fast: [320, 1100], g: 1300, wait: 40, big: [30, 76] });
      glass(7, BROKEN, PANE, x, y, { fast: [300, 900], g: 1200, wait: 50 });
    },
    /** 꼬리 침이 위에서 내리꽂힌다 */
    stinger(_f, k, kind) {
      const { x, y, z } = front();
      const hue = coat(kind);
      const s = k % 2 ? -1 : 1;
      shade(x, y, z * 1.2, z * 1.2, { ms: 560, a: 0.65, hue: INKY });
      put('stinger', hue, { x: x + s * z * 0.75, y: y - z * 0.8, to: [x + s * z * 0.2, y - z * 0.12], flip: s < 0, w: z * 1.3, h: z * 1.3, ms: 560, grow: [0.8, 1.12], fade: [0.02, 0.4], cover: 0.97 });
      flare(hue, x - s * z * 0.18, y + z * 0.26, z * 0.95, { wait: 60, ms: 340 });
      boom(BLOOD, x - s * z * 0.18, y + z * 0.26, z * 0.85, { wait: 60, ms: 420 });
      put('crack', hue, { x: x - s * z * 0.18, y: y + z * 0.3, w: z * 1.3, h: z * 0.44, ms: 700, wait: 60, turn: s * -18, grow: [0.4, 1.05], fade: [0, 0.55], cover: 0.85 });
      glass(18, [NEEDLE, BROKEN], hue, x - s * z * 0.18, y + z * 0.24, { fast: [380, 1300], g: 900, wait: 60 });
    },
    /** 두 낫이 엇갈려 벤다 */
    cross(_f, k, kind) {
      const { x, y, z } = front();
      const hue = coat(kind);
      const s = k % 2 ? -1 : 1;
      shade(x, y, z * 1.15, z, { ms: 400, a: 0.55, hue: INKY });
      arc([5, 1, 3][k % 3], hue, x, y, z * 1.5, s * 36, { flip: s < 0, tall: 0.34, ms: 440 });
      arc([5, 3, 1][k % 3], hue, x, y + z * 0.06, z * 1.4, s * -40, { flip: s > 0, tall: 0.3, wait: 45, ms: 440 });
      boom(BLOOD, x, y, z * 0.6, { wait: 60, ms: 300 });
      glass(12, [NEEDLE, BROKEN], hue, x, y, { fast: [420, 1300], g: 500, wait: 40 });
    },
    /** 거울 손톱이 할퀴고 자국마다 거울이 깨진다 */
    scrape(_f, k, kind) {
      const { x, y, z } = front();
      const hue = coat(kind);
      const s = k % 2 ? -1 : 1;
      shade(x, y, z * 1.1, z, { ms: 440, a: 0.6, hue: INKY });
      put('foe', hue, { n: 1, x, y, w: z * 1.25, h: z * 1.25, flip: s < 0, ms: 520, wipe: 0.25, turn: s * 8, fade: [0, 0.4], cover: 0.92 });
      put('foe', BLOOD, { n: 1, x: x + s * 20, y: y + 16, w: z * 1.2, h: z * 1.2, flip: s < 0, ms: 560, wait: 50, wipe: 0.25, turn: s * 8, a: 0.6, fade: [0, 0.5] });
      put('panes', PANE, { x, y, w: z * 1.15, h: z * 1.1, ms: 520, wait: 50, turn: rnd(-20, 20), grow: [0.4, 1.2], fade: [0, 0.5], a: 0.85, cover: 0.6 });
      glass(14, [BROKEN, NEEDLE], PANE, x, y, { fast: [360, 1200], g: 900, wait: 50 });
    },
    /** 가는 칼끝이 찌르고 또 찌른다 */
    lunge(from, k, kind) {
      const { x, y, z } = front();
      const hue = coat(kind);
      const a = [0.4, 2.5, 5.4, 3.6, 1.4][k % 5];
      const tx = x + Math.cos(a) * z * 0.2;
      const ty = y + Math.sin(a) * z * 0.16;
      shaft(hue, from.x - from.w * 0.4, from.y - from.h * 0.22, tx, ty, z * 0.2, { ms: 300 });
      line([0xffffff, 0xffffff], tx + Math.cos(a) * z * 0.7, ty + Math.sin(a) * z * 0.6, tx - Math.cos(a) * z * 0.12, ty - Math.sin(a) * z * 0.1, z * 0.12, { ms: 280, wipe: 0.3 });
      flare(hue, tx, ty, z * 0.62, { wait: 40, ms: 280 });
      boom(BLOOD, tx, ty, z * 0.42, { wait: 50, ms: 260 });
      glass(6, NEEDLE, hue, tx, ty, { fast: [360, 1000], g: 500, wait: 45, big: [24, 54] });
    },
    /** 긴 몸이 화면을 감고 조인다 */
    squeeze(_f, _k, kind) {
      const { W, floor } = view();
      const { x, y, z } = front();
      const hue = coat(kind);
      shade(W / 2, floor * 0.5, W, floor, { ms: 760, a: 0.65, hue: INKY });
      for (let i = 0; i < 4; i++) put('scales', i % 2 ? hue : [0xffffff, hue[1]], { x: 0, y: 0, w: z * 0.24, ms: 760 - i * 30, wait: i * 40, wipe: 0.32, fade: [0.02, 0.3], cover: 0.97, path: (u, t) => {
        const r = W * (0.72 - Math.min(1, t * 2.4) * 0.3);
        const q = (i % 2 ? 1 - u : u) * Math.PI * 1.15 - 0.2;
        return [x - Math.cos(q) * r, floor * (0.14 + i * 0.25) + Math.sin(q) * z * 0.16];
      } });
      boom(BLOOD, x, y, z * 0.95, { wait: 170, ms: 420 });
      glass(12, GEM, hue, x, y, { fast: [280, 900], g: 600, wait: 170, big: [22, 50] });
    },
    /** 등불을 휘둘러 불빛이 쏟아진다 */
    lamp(_f, k, kind) {
      const { W, floor } = view();
      const { x, y, z } = front();
      const hue = coat(kind);
      const s = k % 2 ? -1 : 1;
      shade(x, y, z * 1.2, z, { ms: 460, a: 0.6, hue: INKY });
      arc(5, hue, x, y, z * 1.55, s * 18, { flip: s < 0, tall: 0.46, ms: 520 });
      put('comet', MOLTEN, { x: x - s * z * 0.8, y: y - z * 0.2, to: [x + s * z * 0.3, y + z * 0.12], along: true, w: z * 0.9, h: z * 0.4, ms: 420, bow: -80, fade: [0.05, 0.3], cover: 0.85 });
      for (let i = 0; i < 5; i++) fire(hue, W * (0.16 + i * 0.17), floor + 12, z * 0.42, z * rnd(0.45, 0.75), { wait: 70 + i * 34, ms: 620 });
      boom(MOLTEN, x + s * z * 0.16, y + z * 0.08, z * 0.95, { wait: 70, ms: 420 });
      spray(24, [EMBER, TONGUE, DOT], hue, x, y, { fast: [320, 1200], g: 300, wait: 60 });
    },
    /** 흰빛 한 줄기가 갈라져 꽂힌다 */
    ray(from) {
      const { floor } = view();
      const { x, y, z } = front();
      const fx = from.x;
      const fy = from.y - from.h * 0.2;
      shade(x, y, z * 1.2, z * 1.1, { ms: 520, a: 0.6, hue: INKY });
      flare(WHITE, fx, fy, Math.max(170, from.w * 0.9), { ms: 380 });
      SEVEN.forEach((hue, i) => shaft(hue, fx, fy, x + (i - 3) * z * 0.15, Math.min(floor * 1.06, y + z * (0.56 - Math.abs(i - 3) * 0.03)), z * 0.14, { wait: i * 16, ms: 480 }));
      shaft(WHITE, fx, fy, x, y + z * 0.4, z * 0.3, { ms: 360 });
      boom(WHITE, x, y + z * 0.2, z * 0.9, { wait: 60, ms: 400 });
      glass(16, [NEEDLE, GEM], PANE, x, y + z * 0.2, { fast: [360, 1200], g: 700, wait: 60 });
    },
    /** 눈에서 쏘아보는 붉은 빛 */
    glare(from, _k, kind) {
      const { x, y, z } = front();
      const hue = coat(kind);
      const fy = from.y - from.h * 0.18;
      shade(x, y, z * 1.1, z, { ms: 440, a: 0.55, hue: INKY });
      put('eye', hue, { x: from.x, y: fy, w: Math.max(230, from.w * 1.5), ms: 460, grow: [0.5, 1.15], fade: [0.05, 0.5], cover: 0.5 });
      shaft(hue, from.x, fy, x, y + z * 0.26, z * 0.34);
      boom(hue, x, y + z * 0.22, z * 0.85, { wait: 50, ms: 380 });
      spray(14, [STREAK, SLIVER], hue, x, y + z * 0.22, { along: true, fast: [380, 1200], wait: 50 });
    },
    /** 눈이 화면을 덮을 만큼 커지며 꿰뚫는다 */
    stare(from, _k, kind) {
      const { W, floor } = view();
      const { x, y, z } = front();
      const hue = coat(kind);
      const fy = from.y - from.h * 0.18;
      flash(hue, 0.38);
      shade(W / 2, floor * 0.5, W * 1.1, floor * 1.1, { ms: 1000, a: 0.8, hue: INKY });
      put('eye', hue, { x, y: y - z * 0.06, w: Math.max(W * 1.25, z * 1.7), ms: 900, grow: [0.25, 1.1], fade: [0.03, 0.45], cover: 0.8 });
      for (let i = 0; i < 4; i++) shaft(i ? hue : WHITE, from.x, fy, x + (i ? (i - 2) * z * 0.24 : 0), floor * 1.02, z * (i ? 0.34 : 0.62), { ms: 620, wait: i * 24, wipe: 0.2 });
      boom(hue, x, y + z * 0.24, z * 1.6, { wait: 40, ms: 560 });
      boom(BLOOD, x, y + z * 0.24, z * 1.1, { wait: 90, ms: 480 });
      for (let i = 0; i < 3; i++) put('halo', hue, { x, y: y + z * 0.1, w: z * (0.9 + i * 0.4), ms: 620, wait: 40 + i * 70, grow: [0.15, 1.2], fade: [0, 0.6], a: 0.85 });
      put('crack', hue, { x, y: floor * 0.98, w: W * 1.5, h: floor * 0.32, ms: 950, wait: 40, grow: [0.4, 1], fade: [0, 0.55], cover: 0.9 });
      glass(28, [NEEDLE, BROKEN], hue, x, y + z * 0.2, { fast: [500, 1700], g: 700, wait: 40, big: [32, 92], ms: [600, 1100] });
    },
    /** 가시가 다발로 날아와 박힌다 */
    quills(_f, k, kind) {
      const { W } = view();
      const { x, y, z } = front();
      const hue = coat(kind);
      const s = k % 2 ? -1 : 1;
      const ty = y + ((k % 3) - 1) * z * 0.2;
      put('quills', hue, { x: x + s * W * 0.62, y: ty - z * 0.24, to: [x - s * W * 0.18, ty + z * 0.08], along: true, w: z * 1.35, h: z * 0.42, ms: 340, fade: [0.04, 0.25], cover: 0.97 });
      for (let i = 0; i < 3; i++) {
        const bx = x + rnd(-0.3, 0.3) * z;
        const by = ty + rnd(-0.18, 0.2) * z;
        put('glass', hue, { n: BARB, x: bx + s * z * 0.12, y: by - z * 0.05, w: z * 0.34, turn: s > 0 ? 158 : 22, ms: 460, wait: 50 + i * 26, fade: [0, 0.4], cover: 1 });
        boom(BLOOD, bx, by, z * 0.34, { wait: 50 + i * 26, ms: 260 });
      }
      glass(6, [NEEDLE, BARB], hue, x, ty, { fast: [380, 1000], g: 500, wait: 50, big: [26, 58] });
    },
    /** 색유리 망치 */
    mallet(_f, k, kind) {
      const { floor } = view();
      const { x, z } = front();
      const hue = coat(kind);
      const s = k % 2 ? -1 : 1;
      shade(x, floor * 0.6, z * 1.2, z, { ms: 520, a: 0.6, hue: INKY });
      foes.smash(true, hue);
      crystal(x + s * z * 0.24, floor * 0.9, hue, { ms: 700 });
      crystal(x - s * z * 0.36, floor * 0.58, SEVEN[6], { ms: 640, wait: 50 });
      glass(20, [BROKEN, GEM, NEEDLE], hue, x, floor * 0.8, { dir: -90, wide: 170, fast: [460, 1500], g: 1700, big: [30, 88], ms: [550, 1000] });
    },
    /** 망치가 땅을 울려 화면 가득 유리가 솟고 창이 깨진다 */
    toll(_f, _k, kind) {
      const { W, floor } = view();
      const { x, y, z } = front();
      const hue = coat(kind);
      const n = Math.max(4, Math.round(W / 190));
      flash(hue, 0.38);
      shade(W / 2, floor * 0.5, W * 1.1, floor * 1.1, { ms: 1050, a: 0.82, hue: INKY });
      put('crack', WHITE, { x, y: floor * 0.98, w: W * 1.6, h: floor * 0.36, ms: 1100, grow: [0.4, 1], fade: [0, 0.5], cover: 0.9 });
      for (let i = 0; i < n; i++) {
        const far = Math.abs(i - (n - 1) / 2);
        crystal(W * ((i + 0.5) / n), floor * (1.2 - (far / n) * 0.75) * rnd(0.92, 1.05), i % 3 ? hue : SEVEN[(i * 2) % 7], { wait: far * 40, ms: 980, w: row((W / n) * 2) });
      }
      put('blades', hue, { x, y: floor + 20, foot: 0.96, w: Math.max(W * 1.25, 680), h: floor * 0.5, ms: 940, wait: 70, grow: [0.45, 1.04], fade: [0.02, 0.4], cover: 1 });
      put('panes', PANE, { x, y, w: z * 1.8, h: z * 1.6, ms: 760, wait: 40, grow: [0.3, 1.35], fade: [0, 0.5], cover: 0.8 });
      boom(BLOOD, x, y + z * 0.2, z * 1.4, { wait: 50, ms: 520 });
      rainbow(x, floor * 0.96, W * 1.5, { flat: true, wait: 60, ms: 760 });
      glass(34, [BROKEN, NEEDLE, GEM], hue, x, floor * 0.85, { wait: 40, dir: -90, wide: 180, fast: [520, 1800], g: 1600, big: [34, 104], ms: [700, 1250] });
    },
    /** 거울 조각이 부챗살로 날아온다 */
    shardfan(from, k, kind) {
      const { x, y, z } = front();
      const hue = coat(kind);
      const s = [-1, 1, 0][k % 3];
      shade(x, y, z * 1.1, z, { ms: 420, a: 0.55, hue: INKY });
      put('mirrors', PANE, { x: from.x, y: from.y - from.h * 0.2, to: [x + s * z * 0.16, y], w: z * 1.4, h: z * 1.4, turn: s * 24, ms: 480, grow: [0.2, 1.2], fade: [0.03, 0.35], cover: 0.95 });
      arc([0, 1, 5][k % 3], hue, x, y, z * 1.25, [-30, 34, -4][k % 3], { flip: s > 0, wait: 40, ms: 420 });
      boom(BLOOD, x + s * z * 0.14, y, z * 0.55, { wait: 60, ms: 300 });
      glass(12, [BROKEN, NEEDLE], PANE, x + s * z * 0.14, y, { fast: [400, 1300], g: 800, wait: 50 });
    },
    /** 거울이 하늘에서 쏟아져 화면이 산산이 깨진다 */
    mirrorfall(_f, _k, kind) {
      const { W, floor } = view();
      const { x, y, z } = front();
      const hue = coat(kind);
      flash(WHITE, 0.24);
      shade(W / 2, floor * 0.5, W * 1.1, floor * 1.1, { ms: 1050, a: 0.82, hue: INKY });
      for (let i = 0; i < 12; i++) {
        const tx = W * ((i + 0.5) / 12);
        put('glass', i % 3 ? PANE : SEVEN[i % 7], { n: i % 2 ? GEM : BROKEN, x: tx + 70, y: -80, to: [tx, floor * rnd(0.55, 1)], pull: true, w: rnd(0.2, 0.36) * z, ms: 260, wait: (i * 37) % 130, turn: rnd(-20, 20), fade: [0.05, 0.03], cover: 1 });
      }
      put('mirrors', PANE, { x, y, w: z * 2.1, h: z * 2.1, ms: 860, wait: 60, grow: [0.25, 1.15], fade: [0.02, 0.45], cover: 0.92 });
      put('panes', hue, { x, y, w: z * 1.9, h: z * 1.8, ms: 820, wait: 110, turn: 40, grow: [0.3, 1.4], fade: [0, 0.5], cover: 0.85 });
      boom(BLOOD, x, y + z * 0.1, z * 1.5, { wait: 90, ms: 540 });
      rainbow(x, y, z * 1.5, { wait: 80, ms: 760, a: 0.7 });
      put('blades', PANE, { x, y: floor + 20, foot: 0.96, w: Math.max(W * 1.2, 640), h: floor * 0.42, ms: 880, wait: 130, grow: [0.45, 1.04], fade: [0.02, 0.4], cover: 1 });
      glass(40, [BROKEN, NEEDLE, GEM], PANE, x, y, { wait: 80, fast: [480, 1800], g: 1000, big: [32, 104], ms: [700, 1300] });
    },
    /** 뿔로 받고 발굽으로 내리친다 */
    hoof(_f, k, kind) {
      const { W, floor } = view();
      const { x, y, z } = front();
      const hue = coat(kind);
      shade(W / 2, floor * 0.5, W, floor, { ms: 620, a: 0.68, hue: INKY });
      if (k % 2) {
        foes.smash(true, hue);
        rainbow(x, floor * 0.94, W * 1.4, { flat: true, ms: 720 });
        crystal(x - z * 0.34, floor * 0.62, SEVEN[4], { wait: 40 });
        crystal(x + z * 0.36, floor * 0.7, SEVEN[6], { wait: 70 });
      } else {
        put('antlers', hue, { x, y: y - z * 0.04, w: z * 1.75, h: z * 1.6, ms: 620, grow: [0.45, 1.2], fade: [0.03, 0.4], cover: 0.95 });
        for (let i = 0; i < 7; i++) shaft(SEVEN[i], x + (i - 3) * z * 0.2, y - z * 0.55, x + (i - 3) * z * 0.07, y + z * 0.36, z * 0.1, { wait: 30 + i * 12, ms: 420 });
      }
      boom(BLOOD, x, y + z * 0.12, z * 1.05, { wait: 60, ms: 420 });
      glass(18, [GEM, NEEDLE], hue, x, y + z * 0.1, { fast: [420, 1400], g: 800, wait: 50, big: [30, 82] });
    },
    /** 일곱 빛이 한 줄기로 쏟아져 화면을 덮는다 */
    pour(from) {
      const { W, floor } = view();
      const { x, y, z } = front();
      const fx = from.x - from.w * 0.23;
      const fy = Math.max(20, from.y - from.h * 0.3);
      flash(WHITE, 0.2);
      shade(W / 2, floor * 0.5, W * 1.1, floor * 1.1, { ms: 1250, a: 0.85, hue: INKY });
      SEVEN.forEach((hue, i) => put('ray', hue, { x: 0, y: 0, w: z * 0.3, ms: 1080 - Math.abs(i - 3) * 30, wait: i * 14, wipe: 0.2, fade: [0, 0.35], cover: 0.75, path: (u, t) => [fx + (x + (i - 3) * W * 0.19 - fx) * u ** 1.25 + Math.sin(u * 6 + t * 9 + i) * 8, fy + (floor * 1.12 - fy) * u] }));
      put('ray', WHITE, { x: 0, y: 0, w: z * 0.26, ms: 620, wipe: 0.18, fade: [0, 0.4], a: 0.7, cover: 0.9, path: (u) => [fx + (x - fx) * u, fy + (floor * 1.1 - fy) * u] });
      put('antlers', WHITE, { x: fx, y: fy - z * 0.1, w: z * 1.4, h: z * 1.2, ms: 620, grow: [0.8, 1.15], fade: [0.02, 0.6], a: 0.55, cover: 0.4 });
      boom(WHITE, x, floor * 0.88, z * 0.95, { wait: 50, ms: 420 });
      boom(BLOOD, x, floor * 0.8, z * 1.2, { wait: 130, ms: 560 });
      rainbow(x, floor * 0.92, W * 1.7, { flat: true, wait: 60, ms: 900, a: 0.4 });
      rainbow(x, y + z * 0.1, z * 1.7, { wait: 200, ms: 820, a: 0.45 });
      put('crack', WHITE, { x, y: floor * 0.98, w: W * 1.6, h: floor * 0.38, ms: 1150, wait: 40, grow: [0.4, 1], fade: [0, 0.5], cover: 0.9 });
      put('blades', PANE, { x, y: floor + 22, foot: 0.96, w: Math.max(W * 1.25, 700), h: floor * 0.5, ms: 980, wait: 90, grow: [0.4, 1.05], fade: [0.02, 0.4], cover: 1 });
      SEVEN.forEach((hue, i) => glass(6, [GEM, NEEDLE, BLOOM], hue, W * ((i + 0.5) / 7), floor * 0.86, { wait: 60 + i * 12, dir: -90, wide: 130, fast: [460, 1600], g: 1100, big: [30, 88], ms: [750, 1350] }));
    },
  } satisfies Record<string, Swoop>;
  /** 겹빛이 있는 전투의 적이 모두에게 하는 공격 */
  const spans = {
    /** 끈적한 물결이 화면 아래에서 밀려온다 */
    ooze(from, _k, kind) {
      const { W, floor } = view();
      const { z } = front();
      const hue = coat(kind);
      foes.all(from, 'venom', hue);
      put('crest', hue, { x: W / 2, y: floor * 0.98, w: W * 1.45, h: floor * 0.6, ms: 760, wait: 40, grow: [0.45, 1.12], fade: [0, 0.55], cover: 0.95 });
      for (let i = 0; i < 5; i++) glass(5, GOO, i % 2 ? hue : SEVEN[(i * 2) % 7], W * (0.1 + i * 0.2), floor * 0.8, { along: true, dir: -90, wide: 110, fast: [380, 1150], g: 1400, wait: 40 + i * 26, big: [30, z * 0.16] });
    },
    /** 거울 울음: 금 간 고리가 번진다 */
    wail(from, _k, kind) {
      const { W, floor } = view();
      const { x, y, z } = front();
      shade(W / 2, floor * 0.5, W, floor, { ms: 800, a: 0.6, hue: INKY });
      foes.scream(from);
      for (let i = 0; i < 3; i++) put('panes', i % 2 ? PANE : coat(kind), { x: from.x + (x - from.x) * i * 0.4, y: from.y - from.h * 0.2 + (y - from.y) * i * 0.4, w: z * (1.3 + i * 0.4), h: z * (1.2 + i * 0.4), ms: 700, wait: 60 + i * 90, turn: i * 40, grow: [0.15, 1.2], fade: [0.03, 0.5], a: 0.85, cover: 0.6 });
      glass(20, [BROKEN, NEEDLE], PANE, from.x, from.y - from.h * 0.2, { fast: [400, 1500], g: 500, wait: 80 });
    },
    /** 긴 꼬리가 바닥을 훑는다 */
    tail(_f, _k, kind) {
      const { W, floor } = view();
      const { x, z } = front();
      const hue = coat(kind);
      shade(W / 2, floor * 0.65, W * 1.05, floor * 0.8, { ms: 640, a: 0.65, hue: INKY });
      put('scales', hue, { x: 0, y: 0, w: z * 0.34, ms: 640, wipe: 0.4, fade: [0, 0.3], cover: 0.98, path: (u, t) => [W * (1.15 - u * 1.3), floor * (0.62 + Math.sin(u * 3.1 + t * 1.4) * 0.2)] });
      arc(5, hue, x, floor * 0.72, Math.max(W * 1.25, z * 1.6), 174, { tall: 0.3, wait: 70, ms: 560, bare: true });
      arc(3, BLOOD, x, floor * 0.76, Math.max(W * 1.1, z * 1.4), 176, { tall: 0.24, wait: 120, ms: 520, bare: true });
      put('crest', DUST, { x, y: floor * 0.97, w: W * 1.4, h: floor * 0.4, ms: 700, wait: 90, grow: [0.5, 1.1], fade: [0, 0.6], a: 0.7, cover: 0.8 });
      for (let i = 0; i < 4; i++) glass(6, [GEM, NEEDLE], hue, W * (0.85 - i * 0.24), floor * 0.84, { dir: -110, wide: 100, fast: [380, 1250], g: 1300, wait: 40 + i * 50 });
    },
    /** 빛이 부채로 갈라져 화면을 쓴다 */
    fan(from) {
      const { W, floor } = view();
      const fy = from.y - from.h * 0.2;
      shade(W / 2, floor * 0.5, W, floor, { ms: 780, a: 0.65, hue: INKY });
      flare(WHITE, from.x, fy, Math.max(260, from.w * 1.4), { ms: 520 });
      SEVEN.forEach((hue, i) => {
        const tx = W * (-0.05 + (i / 6) * 1.1);
        shaft(hue, from.x, fy, tx, floor * 1.08, W * 0.1 + 34, { wait: 40 + i * 42, ms: 520 });
        boom(hue, tx, floor * 0.92, W * 0.16 + 80, { wait: 90 + i * 42, ms: 380 });
        glass(4, [NEEDLE, GEM], hue, tx, floor * 0.9, { wait: 90 + i * 42, dir: -90, wide: 100, fast: [320, 1050], g: 1200 });
      });
      flash(WHITE, 0.26, 80);
    },
    /** 거울 조각이 사방에서 날아든다 */
    mirrors(from, _k, kind) {
      const { W, floor } = view();
      const { x, y, z } = front();
      shade(W / 2, floor * 0.5, W, floor, { ms: 820, a: 0.65, hue: INKY });
      put('mirrors', coat(kind), { x: from.x, y: from.y - from.h * 0.2, w: z * 1.8, h: z * 1.8, ms: 680, grow: [0.15, 1.15], fade: [0.03, 0.5], cover: 0.85 });
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        put('glass', i % 3 ? PANE : SEVEN[i % 7], { n: i % 2 ? GEM : BROKEN, x: from.x, y: from.y - from.h * 0.2, to: [x + Math.cos(a) * W * 0.62, y + Math.sin(a) * floor * 0.62], along: true, w: rnd(0.12, 0.22) * z, ms: 520, wait: 40 + (i % 4) * 26, grow: [0.4, 1.3], fade: [0.03, 0.3], cover: 1 });
      }
      put('panes', PANE, { x, y, w: z * 1.5, h: z * 1.4, ms: 560, wait: 130, grow: [0.4, 1.25], fade: [0, 0.5], cover: 0.7 });
      glass(20, [BROKEN, NEEDLE], PANE, x, y, { wait: 130, fast: [380, 1400], g: 900 });
      flash(WHITE, 0.24, 120);
    },
    /** 뿔에서 일곱 빛 고리가 차례로 번진다 */
    seven(from) {
      const { W, floor } = view();
      const { z } = front();
      const fx = from.x - from.w * 0.15;
      const fy = from.y - from.h * 0.3;
      shade(W / 2, floor * 0.5, W, floor, { ms: 950, a: 0.7, hue: INKY });
      put('antlers', WHITE, { x: fx, y: fy, w: z * 1.5, h: z * 1.3, ms: 700, grow: [0.5, 1.15], fade: [0.03, 0.5], cover: 0.7 });
      SEVEN.forEach((hue, i) => {
        put('halo', hue, { x: fx, y: fy, w: z * 2.3, h: z * 2, ms: 760, wait: i * 46, turn: i * 40, spin: i % 2 ? 40 : -40, grow: [0.06, 1.2], fade: [0.03, 0.45], cover: 0.6 });
        glass(4, [GEM, BLOOM], hue, W * ((i + 0.5) / 7), floor * 0.6, { wait: 120 + i * 40, fast: [260, 1000], g: 500, big: [30, 78] });
      });
      rainbow(W / 2, floor * 0.95, W * 1.5, { flat: true, wait: 160, ms: 780 });
      flash(WHITE, 0.3, 120);
    },
  } satisfies Record<string, Swoop>;

  // ── 낙뢰가 치는 곳의 적(art.ts cloud) ──
  const zap = (n: number, bit: number | readonly number[], hue: Hue, x: number, y: number, o: Parameters<typeof spray>[5] = {}) => spray(n, bit, hue, x, y, { art: 'zap', big: [30, 78], ms: [260, 560], ...o });
  /** 번개 한 줄기: 굵은 줄기와 흰 심, 옆으로 갈라지는 가는 것 */
  function bolt(hue: Hue, x: number, y: number, tx: number, ty: number, h: number, o: { wait?: number; ms?: number; wipe?: number; a?: number; thin?: boolean } = {}) {
    const { wait = 0, ms = 340, wipe = 0.2, a = 1, thin = false } = o;
    line(hue, x, y, tx, ty, h * 1.7, { art: 'fork', wait, ms: ms * 0.8, wipe, a: a * 0.8 });
    line(hue, x, y, tx, ty, h, { art: thin ? 'fork' : 'thunder', wait, ms, wipe, a });
    if (!thin) line([0xffffff, 0xbcd4ff], x, y, tx, ty, h * 0.6, { art: 'thunder', wait: wait + 40, ms: ms * 0.6, wipe, a });
  }
  /** 몸을 감싸는 전기 고리 */
  const ring = (hue: Hue, x: number, y: number, w: number, o: { wait?: number; ms?: number; h?: number; a?: number; spin?: number; grow?: [number, number] } = {}) => put('volt', hue, { x, y, w, h: o.h ?? w, ms: o.ms ?? 420, wait: o.wait, a: o.a, turn: rnd(0, 360), spin: o.spin ?? rnd(-90, 90), grow: o.grow ?? [0.5, 1.1], fade: [0.03, 0.5], cover: 0.5 });
  const billow = (hue: Hue, x: number, y: number, w: number, o: { wait?: number; ms?: number; a?: number; vx?: number; vy?: number; grow?: [number, number] } = {}) => put('clump', hue, { x, y, w, h: w * 0.8, ms: o.ms ?? 760, wait: o.wait, a: o.a ?? 0.95, vx: o.vx, vy: o.vy, flip: Math.random() < 0.5, turn: rnd(-8, 8), grow: o.grow ?? [0.6, 1.15], fade: [0.06, 0.45], cover: 1 });
  /** 빗줄기가 화면을 한 번 지나간다. dir은 떨어지는 쪽(도) */
  function pour(hue: Hue, o: { wait?: number; n?: number; dir?: number; ms?: number; a?: number } = {}) {
    const { W, floor } = view();
    const { wait = 0, n = 9, dir = 104, ms = 420, a = 0.85 } = o;
    const r = (dir * Math.PI) / 180;
    const far = floor * 1.7;
    for (let i = 0; i < n; i++) {
      const x = W * ((i + 0.5) / n) * 1.25 - (Math.cos(r) * far) / 2 - W * 0.12;
      const y = -floor * 0.45;
      put('rain', hue, { x, y, to: [x + Math.cos(r) * far, y + Math.sin(r) * far], turn: dir, w: floor * rnd(0.75, 1.05), h: Math.max(90, (W / n) * 1.7), ms: ms * rnd(0.85, 1.15), wait: wait + rnd(0, 170), a, fade: [0.05, 0.25], cover: 0.3 });
    }
  }
  const soak = (hue: Hue, x: number, y: number, w: number, o: { wait?: number; ms?: number } = {}) => put('splash', hue, { x, y, w, h: w * 1.25, ms: o.ms ?? 540, wait: o.wait, flip: Math.random() < 0.5, fade: [0, 0.3], cover: 0.8 });
  const cloud = {
    /** 먹구름 주먹이 덮치고 번개가 터진다 */
    fist(from, k, kind) {
      const { W } = view();
      const { x, y, z } = front();
      const hue = coat(kind);
      shade(x, y, z * 1.25, z * 1.15, { ms: 560, a: 0.65, hue: INKY });
      billow(hue, from.x, from.y, z * 1.3, { ms: 560, grow: [0.45, 1.15] });
      for (const s of [-1, 1]) billow(STORM, x + s * z * 0.34, y + z * 0.1, z * 0.85, { ms: 620, wait: 20, vx: s * 90 });
      put('foe', hue, { n: 1, x, y, w: z * 1.2, h: z * 1.2, ms: 480, wait: 30, wipe: 0.25, flip: k % 2 > 0, fade: [0, 0.4], cover: 0.9 });
      for (let i = 0; i < 3; i++) bolt(VOLT, x + (i - 1) * W * 0.24, -20, x + (i - 1) * z * 0.2, y + z * (0.1 + (i % 2) * 0.14), z * 0.2, { wait: 40 + i * 38 });
      boom(VOLT, x, y + z * 0.1, z * 0.8, { wait: 50, ms: 340 });
      zap(16, [ZIG, PRONG], VOLT, x, y, { along: true, fast: [420, 1400], g: 200, wait: 50 });
    },
    /** 젖은 꼬리가 채찍처럼 감아친다 */
    whisk(_f, k, kind) {
      const { W, floor } = view();
      const { x, y, z } = front();
      const hue = coat(kind);
      const s = k % 2 ? -1 : 1;
      shade(x, y, z * 1.2, z, { ms: 480, a: 0.6, hue: INKY });
      put('whip', hue, { x: 0, y: 0, w: z * 0.3, ms: 520, wipe: 0.32, fade: [0, 0.3], cover: 0.97, path: (u, t) => [x + s * (W * 0.7 - u * W * 1.15), floor * (0.18 + u * 0.55) + Math.sin(u * 4 + t * 3) * z * 0.12] });
      arc(1, hue, x, y, z * 1.5, s * 30, { flip: s < 0, tall: 0.36, wait: 50, ms: 440 });
      arc(3, BLOOD, x, y + z * 0.06, z * 1.3, s * 34, { flip: s < 0, tall: 0.26, wait: 90, ms: 380 });
      soak(RAIN, x - s * z * 0.2, y + z * 0.1, z * 0.75, { wait: 70 });
      zap(18, SPURT, RAIN, x, y, { along: true, fast: [420, 1300], g: 1300, wait: 60, cover: 0.9 });
    },
    /** 촉수 여럿이 내리꽂히고 전기가 흐른다 */
    tendril(from, _k, kind) {
      const { x, y, z } = front();
      const hue = coat(kind);
      shade(x, y, z * 1.25, z * 1.2, { ms: 600, a: 0.65, hue: INKY });
      for (let i = 0; i < 5; i++) {
        const q = i - 2;
        put('whip', i % 2 ? hue : [0xffffff, hue[1]], { x: 0, y: 0, w: z * 0.17, ms: 560 - i * 20, wait: i * 24, wipe: 0.3, fade: [0, 0.3], cover: 0.97, path: (u, t) => [from.x + (x + q * z * 0.24 - from.x) * u + Math.sin(u * 7 + t * 9 + i) * z * 0.07 * (1 - u * 0.5), from.y - from.h * 0.1 + (y + z * (0.42 - Math.abs(q) * 0.06) - from.y + from.h * 0.1) * u] });
        bolt(VOLT, from.x + q * 20, from.y, x + q * z * 0.24, y + z * 0.3, z * 0.13, { wait: 90 + i * 24, thin: true });
      }
      ring(VOLT, x, y + z * 0.12, z * 0.95, { wait: 100 });
      boom(BLOOD, x, y + z * 0.16, z * 0.65, { wait: 100, ms: 320 });
      zap(14, [ZIG, PRONG], VOLT, x, y + z * 0.1, { fast: [320, 1100], g: 200, wait: 100 });
    },
    /** 바늘 이빨이 위아래에서 맞물린다 */
    gulp(_f, k, kind) {
      const { W } = view();
      const { x, y, z } = front();
      const hue = coat(kind);
      const px = x + [0, -0.2, 0.2][k % 3] * Math.min(W, z);
      const w = z * (k ? 1 : 1.15);
      const turn = [-6, 16, -18][k % 3];
      shade(px, y, w * 1.1, w, { ms: 400, a: 0.6, hue: INKY });
      put('maw', hue, { x: px, y, w, h: w, turn, ms: 440, grow: [1.55, 0.95], fade: [0.08, 0.4], cover: 0.95 });
      put('maw', BLOOD, { x: px, y: y + 10, w: w * 0.98, h: w * 0.94, turn, ms: 420, wait: 50, a: 0.55, grow: [1.3, 0.97], fade: [0.1, 0.5], cover: 0.4 });
      boom(BLOOD, px, y, w * 0.5, { wait: 70, ms: 280 });
      billow(STORM, px, y + w * 0.3, w * 0.7, { wait: 40, ms: 520, a: 0.6 });
      zap(12, SPURT, hue, px, y, { along: true, fast: [360, 1100], g: 900, wait: 70 });
    },
    /** 잎과 장미 가시로 된 발톱 */
    rend(_f, k, kind) {
      const { x, y, z } = front();
      const hue = coat(kind);
      const s = k % 2 ? -1 : 1;
      shade(x, y, z * 1.15, z, { ms: 440, a: 0.6, hue: INKY });
      put('foe', hue, { n: 1, x, y, w: z * 1.3, h: z * 1.3, flip: s < 0, ms: 520, wipe: 0.24, turn: s * 6, fade: [0, 0.4], cover: 0.94 });
      put('foe', BLOOD, { n: 1, x: x + s * 18, y: y + 16, w: z * 1.22, h: z * 1.22, flip: s < 0, ms: 540, wait: 46, wipe: 0.24, turn: s * 6, a: 0.65, fade: [0, 0.5] });
      zap(20, [HEDGE, HEDGE, ROSE], LEAFY, x, y, { fast: [360, 1250], g: 700, wait: 30, ms: [480, 900], cover: 1 });
      zap(7, ROSE, BLOOD, x, y, { fast: [240, 800], g: 500, wait: 50, ms: [520, 950], cover: 1 });
    },
    /** 온몸으로 덮쳐 앞발로 찍는다 */
    pounce(_f, _k, kind) {
      const { W, floor } = view();
      const { x, y, z } = front();
      const hue = coat(kind);
      shade(W / 2, floor * 0.5, W, floor, { ms: 700, a: 0.65, hue: INKY });
      for (const s of [-1, 1]) {
        put('foe', hue, { n: 1, x: x + s * z * 0.24, y: y - z * 0.04, w: z * 1.15, h: z * 1.4, flip: s < 0, ms: 640, wait: s > 0 ? 40 : 0, wipe: 0.22, turn: s * 16, fade: [0, 0.4], cover: 0.95 });
        put('foe', BLOOD, { n: 1, x: x + s * z * 0.2, y: y + z * 0.04, w: z * 1.05, h: z * 1.3, flip: s < 0, ms: 600, wait: 70, wipe: 0.22, turn: s * 16, a: 0.6, fade: [0, 0.5] });
      }
      put('crack', hue, { x, y: floor * 0.98, w: W * 1.4, h: floor * 0.28, ms: 820, wait: 40, grow: [0.45, 1.05], fade: [0, 0.6], cover: 0.85 });
      put('crest', DUST, { x, y: floor * 0.96, w: W * 1.35, h: floor * 0.42, ms: 680, wait: 50, grow: [0.45, 1.12], fade: [0, 0.6], cover: 0.85 });
      put('shock', hue, { x, y, w: z * 1.5, h: z * 1.3, ms: 460, wait: 40, grow: [0.3, 1.2], fade: [0, 0.55], a: 0.8, cover: 0.5 });
      zap(34, [HEDGE, HEDGE, ROSE], LEAFY, x, floor * 0.8, { dir: -90, wide: 170, fast: [480, 1700], g: 1300, wait: 40, ms: [600, 1150], cover: 1, big: [34, 90] });
      zap(14, ROSE, BLOOD, x, y, { fast: [320, 1200], g: 700, wait: 60, ms: [600, 1100], cover: 1 });
    },
    /** 거대한 가위가 맞물려 자른다 */
    snip(_f, _k, kind) {
      const { W } = view();
      const { x, y, z } = front();
      const hue = coat(kind);
      shade(x, y, z * 1.25, z * 1.15, { ms: 600, a: 0.65, hue: INKY });
      put('shears', hue, { x, y: y + z * 0.05, w: z * 1.5, h: z * 1.5, ms: 620, grow: [0.75, 1.15], fade: [0.03, 0.4], cover: 0.97 });
      for (const s of [-1, 1]) arc(s > 0 ? 0 : 5, IRON, x, y - z * 0.05, z * 1.55, s * 58, { flip: s < 0, tall: 0.26, wait: 70, ms: 400 });
      line(BLOOD, x - W * 0.5, y + z * 0.02, x + W * 0.5, y - z * 0.02, z * 0.16, { wait: 130, ms: 360, wipe: 0.3 });
      boom(MOLTEN, x, y, z * 0.7, { wait: 110, ms: 320 });
      spray(24, [STREAK, METAL, EMBER], MOLTEN, x, y, { along: true, fast: [420, 1500], g: 900, wait: 110 });
      zap(8, HEDGE, LEAFY, x, y, { fast: [260, 900], g: 900, wait: 110, ms: [500, 900], cover: 1 });
    },
    /** 굵은 물줄기가 쏘아진다 */
    jet(from, _k, kind) {
      const { x, y, z } = front();
      const hue = coat(kind);
      const fy = from.y - from.h * 0.28;
      shade(x, y, z * 1.2, z, { ms: 520, a: 0.6, hue: INKY });
      for (let i = 0; i < 4; i++) put('whip', i % 2 ? RAIN : hue, { x: 0, y: 0, w: z * (0.2 - i * 0.02), ms: 460, wait: i * 26, wipe: 0.3, fade: [0, 0.3], a: 0.9, cover: 0.9, path: (u, t) => [from.x + (x - from.x) * u + Math.sin(u * 6 + i * 2 + t * 8) * z * 0.05, fy + (y + z * 0.12 - fy) * u + Math.cos(u * 5 + i * 1.6) * z * 0.04] });
      soak(RAIN, x, y + z * 0.06, z * 1.15, { wait: 80, ms: 600 });
      boom(hue, x, y + z * 0.12, z * 0.7, { wait: 80, ms: 320 });
      zap(22, SPURT, RAIN, x, y + z * 0.1, { along: true, fast: [380, 1350], g: 1200, wait: 80, cover: 0.9 });
    },
    /** 번개가 감긴 창이 꿰뚫는다 */
    joust(from, k, kind) {
      const { x, y, z } = front();
      const hue = coat(kind);
      const a = [0.5, 2.7, 5.2][k % 3];
      const tx = x + Math.cos(a) * z * 0.14;
      const ty = y + Math.sin(a) * z * 0.12;
      const [fx, fy] = [from.x - from.w * 0.3, from.y - from.h * 0.2];
      shade(x, y, z * 1.15, z, { ms: 460, a: 0.6, hue: INKY });
      line(hue, fx, fy, tx, ty, z * 0.24, { ms: 360, wipe: 0.26 });
      line([0xffffff, 0xffffff], fx, fy, tx, ty, z * 0.1, { wait: 20, ms: 320, wipe: 0.26 });
      for (let i = 0; i < 2; i++) bolt(VOLT, fx + i * 30, fy - 40 + i * 70, tx, ty, z * 0.17, { wait: 30 + i * 34, thin: i > 0 });
      ring(VOLT, tx, ty, z * 0.72, { wait: 70, ms: 340 });
      flare(hue, tx, ty, z * 0.85, { wait: 50, ms: 300 });
      boom(BLOOD, tx, ty, z * 0.5, { wait: 60, ms: 280 });
      zap(13, [ZIG, PRONG], VOLT, tx, ty, { along: true, fast: [420, 1400], g: 100, wait: 60 });
    },
    /** 북채가 내리쳐 소리가 고리로 번진다 */
    club(_f, k, kind) {
      const { W, floor } = view();
      const { x, y, z } = front();
      const hue = coat(kind);
      const s = k % 2 ? -1 : 1;
      shade(x, y, z * 1.2, z, { ms: 480, a: 0.6, hue: INKY });
      arc(5, hue, x, y, z * 1.55, s * 62, { flip: s < 0, tall: 0.4, ms: 460 });
      for (let i = 0; i < 3; i++) put('shock', i % 2 ? hue : MOLTEN, { x, y: y + z * 0.12, w: z * (0.8 + i * 0.4), h: z * (0.7 + i * 0.34), ms: 480, wait: 60 + i * 70, turn: i * 40, grow: [0.25, 1.15], fade: [0, 0.55], cover: 0.6 });
      put('crack', hue, { x, y: floor * 0.97, w: W * 1.1, h: floor * 0.22, ms: 700, wait: 60, grow: [0.5, 1.05], fade: [0, 0.6], cover: 0.8 });
      spray(18, ROCK, DUST, x, y + z * 0.2, { fast: [360, 1150], g: 1500, wait: 60, cover: 1 });
    },
    /** 어깨의 돌기둥을 휘두른다 */
    column(_f, k) {
      const { W, floor } = view();
      const { x, y, z } = front();
      const s = k % 2 ? -1 : 1;
      shade(x, y, z * 1.25, z * 1.1, { ms: 520, a: 0.65, hue: INKY });
      arc(5, COLUMN, x, y, z * 1.75, s * 14, { flip: s < 0, tall: 0.5, ms: 540 });
      arc(1, COLUMN, x, y + z * 0.05, z * 1.6, s * 18, { flip: s < 0, tall: 0.36, wait: 40, ms: 480 });
      boom(BLOOD, x, y, z * 0.85, { wait: 70, ms: 360 });
      bolt(VOLT, x + s * W * 0.5, y - z * 0.3, x - s * z * 0.3, y + z * 0.12, z * 0.18, { wait: 80, thin: true });
      put('crest', DUST, { x, y: floor * 0.97, w: W * 1.35, h: floor * 0.36, ms: 640, wait: 70, grow: [0.5, 1.1], fade: [0, 0.6], cover: 0.85 });
      spray(24, ROCK, RUBBLE, x - s * z * 0.1, y, { dir: s > 0 ? 200 : -20, wide: 150, fast: [460, 1500], g: 1500, wait: 60, big: [26, 74], cover: 1 });
    },
    /** 기둥을 거꾸로 내리꽂고 하늘에서 번개가 따라 떨어진다 */
    crush() {
      const { W, floor } = view();
      const { x, y, z } = front();
      shade(W / 2, floor * 0.5, W, floor, { ms: 860, a: 0.7, hue: INKY });
      put('foe', COLUMN, { n: 2, x, y: floor * 0.52, w: z * 1.35, h: floor * 1.2, ms: 620, grow: [1.2, 1], fade: [0, 0.5], cover: 0.92 });
      for (let i = 0; i < 5; i++) bolt(i % 2 ? ARCLIGHT : VOLT, W * (0.08 + i * 0.21), -30, x + (i - 2) * z * 0.22, floor * 0.92, z * (i === 2 ? 0.28 : 0.17), { wait: 50 + Math.abs(i - 2) * 52, ms: 420 });
      put('crack', ARCLIGHT, { x, y: floor * 0.97, w: W * 1.5, h: floor * 0.32, ms: 900, wait: 60, grow: [0.4, 1.05], fade: [0, 0.6], cover: 0.8 });
      put('crest', DUST, { x, y: floor * 0.95, w: W * 1.45, h: floor * 0.5, ms: 760, wait: 60, grow: [0.45, 1.12], fade: [0, 0.6], cover: 0.9 });
      for (let i = 0; i < 2; i++) put('shock', ARCLIGHT, { x, y: y + z * 0.2, w: z * (1.05 + i * 0.35), h: z * (0.9 + i * 0.28), ms: 560, wait: 60 + i * 80, grow: [0.2, 1.15], fade: [0, 0.55], cover: 0.6 });
      spray(38, ROCK, RUBBLE, x, floor * 0.93, { dir: -90, wide: 165, fast: [520, 1900], g: 1900, wait: 60, big: [26, 90], ms: [600, 1150], cover: 1 });
      zap(20, [ZIG, PRONG], VOLT, x, floor * 0.8, { along: true, fast: [480, 1700], wait: 70 });
      flash(VOLT, 0.1, 60);
    },
    /** 염소의 뿔, 사자의 이빨, 뱀의 독니가 차례로 */
    heads(_f, k, kind) {
      const { W } = view();
      const { x, y, z } = front();
      const hue = coat(kind);
      const at = k % 3;
      const px = x + [-0.2, 0, 0.2][at] * Math.min(W, z);
      shade(px, y, z, z, { ms: 420, a: 0.6, hue: INKY });
      if (!at) {
        put('foe', hue, { n: 4, x, y, w: Math.max(W * 1.2, z * 1.3), h: z * 1.3, ms: 480, grow: [0.9, 1.15], fade: [0.03, 0.4], cover: 0.92 });
        spray(12, ROCK, DUST, px, y + z * 0.1, { fast: [300, 1000], g: 1300, wait: 40, cover: 1 });
      } else if (at === 1) {
        put('foe', hue, { n: 0, x: px, y, w: z * 1.2, h: z * 1.2, ms: 460, grow: [1.5, 0.95], fade: [0.08, 0.45], cover: 0.94 });
        put('foe', BLOOD, { n: 1, x: px, y: y + 14, w: z, h: z, ms: 460, wait: 60, wipe: 0.25, a: 0.7, fade: [0, 0.5] });
        fire(FLAME, px, y + z * 0.62, z * 0.7, z * 0.7, { wait: 40, ms: 460, a: 0.8 });
      } else {
        for (const s of [-1, 1]) line(VENOM, px + s * z * 0.12, y - z * 0.6, px + s * z * 0.05, y + z * 0.1, z * 0.16, { ms: 320, wipe: 0.25 });
        put('splash', VENOM, { x: px, y, w: z * 0.8, h: z, ms: 520, wait: 50, fade: [0, 0.3], cover: 0.85 });
        spray(14, [DROP, BEAD], VENOM, px, y, { along: true, fast: [320, 1050], g: 1000, wait: 50 });
      }
      boom(BLOOD, px, y, z * 0.55, { wait: 60, ms: 300 });
    },
    /** 화면만 한 입이 다문다 */
    devour(_f, k, kind) {
      const { W, floor } = view();
      const { x, y, z } = front();
      const hue = coat(kind);
      const w = Math.max(z * 1.35, W * 0.9);
      shade(W / 2, floor * 0.5, W, floor, { ms: 560, a: 0.7, hue: INKY });
      put('maw', hue, { x, y, w, h: floor * 1.15, turn: k % 2 ? 7 : -5, flip: k % 2 > 0, ms: 560, grow: [1.6, 0.96], fade: [0.08, 0.4], cover: 0.97 });
      put('maw', BLOOD, { x, y: y + 12, w: w * 0.97, h: floor * 1.08, turn: k % 2 ? 7 : -5, flip: k % 2 > 0, ms: 540, wait: 60, a: 0.55, grow: [1.35, 0.98], fade: [0.1, 0.5], cover: 0.4 });
      boom(BLOOD, x, y, z * 0.9, { wait: 80, ms: 380 });
      soak(RAIN, x, y + z * 0.2, z, { wait: 80 });
      zap(26, SPURT, RAIN, x, y, { along: true, fast: [420, 1600], g: 1100, wait: 80, cover: 0.9, big: [34, 90] });
      for (const s of [-1, 1]) billow(STORM, x + s * W * 0.42, floor * 0.9, z * 0.7, { wait: 60, ms: 700, vx: s * 120 });
    },
    /** 입에 모인 빛이 한 줄기로 쏟아져 화면을 가른다 */
    surge(from) {
      const { W, floor } = view();
      const { x, y, z } = front();
      const [fx, fy] = [from.x - from.w * 0.26, from.y + from.h * 0.05];
      shade(W / 2, floor * 0.5, W * 1.05, floor * 1.05, { ms: 1150, a: 0.78, hue: INKY });
      const ty = floor * 1.02;
      for (let i = 0; i < 3; i++) bolt(VOLT, fx, fy, x + (i - 1) * W * 0.12, ty, z * (0.52 - i * 0.06), { wait: i * 90, ms: 520, wipe: 0.14 });
      for (let i = 0; i < 8; i++) {
        const s = i % 2 ? 1 : -1;
        bolt(VOLT, x, floor * 0.86, x + s * W * (0.3 + (i >> 1) * 0.13), floor * (0.98 - (i >> 1) * 0.24), z * 0.17, { wait: 90 + i * 42, thin: i > 3, ms: 360 });
      }
      put('tide', RAIN, { x, y: floor * 1.02, foot: 0.95, w: W * 1.25, h: floor * 0.95, ms: 820, wait: 60, grow: [0.45, 1.08], fade: [0.03, 0.5], a: 0.85, cover: 0.85 });
      for (let i = 0; i < 3; i++) ring(VOLT, x, y + z * 0.18, z * (1 + i * 0.5), { wait: 80 + i * 90, ms: 480 });
      boom(VOLT, x, y + z * 0.24, z * 1.3, { wait: 40, ms: 520 });
      put('crack', VOLT, { x, y: floor * 0.98, w: W * 1.6, h: floor * 0.32, ms: 950, wait: 60, grow: [0.35, 1.05], fade: [0, 0.6], cover: 0.8 });
      zap(40, [ZIG, PRONG, ZIG], VOLT, x, y + z * 0.2, { along: true, fast: [520, 2000], wait: 60, big: [38, 110], ms: [380, 800] });
      spray(22, ROCK, RUBBLE, x, floor * 0.95, { dir: -90, wide: 165, fast: [480, 1700], g: 1800, wait: 80, big: [24, 74], cover: 1 });
      flash(VOLT, 0.1, 40);
    },
  } satisfies Record<string, Swoop>;
  const skies = {
    /** 먹구름이 밀려와 비를 퍼붓는다 */
    squall(from, _k, kind) {
      const { W, floor } = view();
      const { z } = front();
      shade(W / 2, floor * 0.5, W, floor, { ms: 800, a: 0.6, hue: INKY });
      for (let i = 0; i < 6; i++) billow(i % 2 ? STORM : coat(kind), from.x + (W * (0.1 + i * 0.16) - from.x) * 0.8, floor * (0.1 + (i % 2) * 0.1), z * 0.62, { wait: i * 30, ms: 820 });
      pour(RAIN, { wait: 90 });
      for (let i = 0; i < 4; i++) soak(RAIN, W * (0.14 + i * 0.24), floor * 0.88, z * 0.42, { wait: 200 + i * 40 });
      zap(16, SPURT, RAIN, W / 2, floor * 0.9, { along: true, dir: -90, wide: 160, fast: [320, 1000], g: 1700, wait: 210, cover: 0.9 });
    },
    /** 날개를 털어 물결을 끼얹는다 */
    drench(from, _k, kind) {
      const { W, floor } = view();
      const { x, z } = front();
      const hue = coat(kind);
      shade(W / 2, floor * 0.55, W, floor * 0.95, { ms: 760, a: 0.6, hue: INKY });
      for (const s of [-1, 1]) put('gust', hue, { x: 0, y: 0, w: z * 0.3, ms: 560, wipe: 0.4, a: 0.85, cover: 0.8, path: (u, t) => [from.x + s * u * W * 0.75, from.y + Math.sin(u * 3.1 + t) * -z * 0.16 + u * floor * 0.3] });
      put('tide', RAIN, { x: x - W * 0.1, y: floor * 1.03, foot: 0.95, w: W * 1.35, h: floor * 0.85, ms: 760, wait: 60, vx: 130, grow: [0.5, 1.08], fade: [0.04, 0.45], cover: 0.92 });
      for (let i = 0; i < 4; i++) soak(i % 2 ? hue : RAIN, W * (0.14 + i * 0.24), floor * rnd(0.6, 0.9), z * 0.5, { wait: 120 + i * 40 });
      zap(26, SPURT, RAIN, x, floor * 0.75, { along: true, dir: -90, wide: 190, fast: [420, 1500], g: 1500, wait: 110, cover: 0.9, big: [32, 86] });
    },
    /** 전기 그물이 화면에 펼쳐진다 */
    mesh(from, _k, kind) {
      const { W, floor } = view();
      const { x, y, z } = front();
      const hue = coat(kind);
      shade(W / 2, floor * 0.5, W, floor, { ms: 780, a: 0.65, hue: INKY });
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2 + 0.2;
        bolt(i % 2 ? VOLT : hue, from.x, from.y, from.x + Math.cos(a) * W * 0.72, from.y + Math.sin(a) * floor * 0.8, z * 0.14, { wait: i * 26, thin: i % 3 > 0, ms: 400 });
      }
      for (let i = 0; i < 3; i++) ring(i % 2 ? hue : VOLT, from.x + (x - from.x) * 0.5, from.y + (y - from.y) * 0.5, z * (0.9 + i * 0.5), { wait: 40 + i * 90, ms: 520 });
      zap(24, [ZIG, PRONG], VOLT, x, y, { fast: [320, 1300], wait: 90 });
    },
    /** 돌눈물이 줄줄이 떨어져 번진다 */
    tears(from, _k, kind) {
      const { W, floor } = view();
      const { z } = front();
      const hue = coat(kind);
      shade(W / 2, floor * 0.5, W, floor, { ms: 820, a: 0.6, hue: INKY });
      put('halo', hue, { x: from.x, y: from.y - from.h * 0.32, w: z * 0.8, ms: 520, spin: 60, grow: [0.3, 1.2], fade: [0.05, 0.5] });
      const n = Math.max(6, Math.round(W / 110));
      for (let i = 0; i < n; i++) {
        const px = W * ((i + 0.5) / n);
        const wait = 40 + ((i * 5) % n) * 26;
        put('bits', RAIN, { n: DROP, flip: true, x: px, y: -40, to: [px, floor * 0.9], pull: true, along: true, w: z * 0.2, h: z * 0.1, ms: 300, wait, fade: [0.05, 0.05], cover: 0.95 });
        soak(hue, px, floor * 0.84, z * 0.34, { wait: wait + 270, ms: 460 });
        wave(RAIN, px, floor * 0.94, z * 0.5, { wait: wait + 280, n: 1 });
      }
    },
    /** 뱀의 머리가 뿜는 물 */
    spit(from) {
      const { W, floor } = view();
      const { x, z } = front();
      const [fx, fy] = [from.x + from.w * 0.24, from.y - from.h * 0.34];
      shade(W / 2, floor * 0.5, W, floor, { ms: 740, a: 0.6, hue: INKY });
      for (let i = 0; i < 6; i++) put('whip', i % 2 ? RAIN : VENOM, { x: 0, y: 0, w: z * 0.17, ms: 520, wait: i * 24, wipe: 0.32, fade: [0, 0.3], a: 0.9, cover: 0.9, path: (u, t) => [fx + (W * (0.04 + i * 0.184) - fx) * u, fy + (floor * 0.95 - fy) * u ** 1.5 + Math.sin(u * 5 + t * 6 + i) * 14] });
      for (let i = 0; i < 5; i++) soak(i % 2 ? RAIN : VENOM, W * (0.1 + i * 0.2), floor * 0.84, z * 0.46, { wait: 130 + i * 34 });
      zap(20, SPURT, RAIN, x, floor * 0.85, { along: true, dir: -90, wide: 170, fast: [380, 1250], g: 1500, wait: 140, cover: 0.9 });
    },
    /** 사자가 울부짖고 번개가 기둥으로 떨어진다 */
    roar(from, _k, kind) {
      const { W, floor } = view();
      const { z } = front();
      const hue = coat(kind);
      shade(W / 2, floor * 0.5, W, floor, { ms: 860, a: 0.68, hue: INKY });
      for (let i = 0; i < 2; i++) put('foe', i % 2 ? ARCLIGHT : hue, { n: 3, x: from.x, y: from.y - from.h * 0.12, w: z * 1.8, h: z * 1.6, ms: 640, wait: i * 130, turn: i * 34, grow: [0.08, 1.15], fade: [0.05, 0.45], a: 0.9, cover: 0.7 });
      for (let i = 0; i < 5; i++) {
        const px = W * (0.1 + i * 0.2);
        const wait = 90 + [120, 40, 0, 80, 160][i];
        bolt(VOLT, px + rnd(-60, 60), -30, px, floor * 0.92, z * 0.2, { wait });
        boom(ARCLIGHT, px, floor * 0.88, z * 0.42, { wait: wait + 30, ms: 320 });
        zap(4, [ZIG, PRONG], VOLT, px, floor * 0.86, { dir: -90, wide: 150, fast: [320, 1100], g: 700, wait: wait + 30 });
      }
    },
    /** 하늘바다가 뒤집혀 쏟아진다 */
    deluge(from) {
      const { W, floor } = view();
      const { x, z } = front();
      shade(W / 2, floor * 0.5, W, floor, { ms: 950, a: 0.68, hue: INKY });
      for (let i = 0; i < 2; i++) put('tide', i % 2 ? COATS.leviathan : RAIN, { x: x + (i - 1) * W * 0.22, y: floor * 1.04, foot: 0.95, flip: i === 1, w: W * (1.3 - i * 0.12), h: floor * (1.05 - i * 0.16), ms: 860, wait: i * 150, vx: (i === 1 ? -1 : 1) * 120, grow: [0.45, 1.1], fade: [0.04, 0.45], cover: 0.93 });
      pour(RAIN, { wait: 40, n: 4, a: 0.6 });
      for (let i = 0; i < 5; i++) billow(STORM, W * (0.06 + i * 0.22), floor * 0.95, z * 0.6, { wait: 60 + i * 30, ms: 900, vy: -60 });
      zap(22, SPURT, RAIN, from.x, floor * 0.7, { along: true, dir: -90, wide: 200, fast: [480, 1800], g: 1500, wait: 120, cover: 0.9, big: [36, 100] });
    },
  } satisfies Record<string, Swoop>;

  // ── 별자리가 뜨는 곳의 적(art.ts star) ──
  const dust = (n: number, bit: number | readonly number[], hue: Hue, x: number, y: number, o: Parameters<typeof spray>[5] = {}) => spray(n, bit, hue, x, y, { art: 'dust', big: [26, 66], ms: [320, 680], ...o });
  const nova = (hue: Hue, x: number, y: number, w: number, o: { wait?: number; ms?: number; a?: number; spin?: number; turn?: number } = {}) => put('nova', hue, { x, y, w, h: w, ms: o.ms ?? 380, wait: o.wait, a: o.a, turn: o.turn ?? 0, spin: o.spin ?? 0, grow: [0.3, 1.1], fade: [0, 0.55], cover: 0.3 });
  /** 별이 떨어진 자리: 바닥에서 솟는 파편. y는 바닥이다. flat이면 낮고 넓게 */
  const crater = (hue: Hue, x: number, y: number, w: number, o: { wait?: number; ms?: number; a?: number; flat?: number } = {}) => put('crater', hue, { x, y, w, h: w * (o.flat ? Math.max(0.6, o.flat) : 1), foot: o.flat ? 0.9 : 0.72, ms: o.ms ?? 420, wait: o.wait, a: o.a, grow: [0.5, 1.12], fade: [0, 0.4], cover: 0.85 });
  const gear = (hue: Hue, x: number, y: number, w: number, o: { wait?: number; ms?: number; h?: number; a?: number; spin?: number; turn?: number; grow?: [number, number]; cover?: number } = {}) => put('dial', hue, { x, y, w, h: o.h ?? w, ms: o.ms ?? 520, wait: o.wait, a: o.a, turn: o.turn ?? rnd(0, 360), spin: o.spin ?? 220, grow: o.grow ?? [0.6, 1.1], fade: [0.06, 0.4], cover: o.cover ?? 0.7 });
  /** 바늘처럼 가는 별빛 한 줄 */
  const needle = (x: number, y: number, tx: number, ty: number, h: number, o: { wait?: number; ms?: number; wipe?: number; a?: number; hue?: Hue } = {}) => line(o.hue ?? STARLIT, x, y, tx, ty, h, { art: 'needle', ...o });
  /** 휘어 날아가는 별의 꼬리: a에서 c 쪽으로 휘어 b에 닿는다. pull이 클수록 늦게 떠나 빨리 닿는다 */
  function trail(hue: Hue, a: Spot, c: Spot, b: Spot, w: number, o: { ms: number; wait?: number; long?: number; pull?: number; a?: number; cover?: number }) {
    const { ms, wait, long = 0.5, pull = 1.7 } = o;
    // 넓은 꼬리는 한 장을 굽히지 않고 길이가 다른 가닥으로 나눈다: 머리에서 모이고 끝에서 찢어진다
    const n = w > 40 ? 5 : 1;
    for (let i = 0; i < n; i++) {
      const s = n > 1 ? i / 2 - 1 : 0;
      const len = long * (1 - Math.abs(s) * 0.35);
      put(n > 1 && s ? 'needle' : 'tail', hue, {
        x: 0, y: 0, w: n > 1 && s ? w * (0.62 - Math.abs(s) * 0.24) : n > 1 ? w * 0.72 : w, ms: ms / 0.84, wait, a: o.a, fade: [0.04, 0.16], cover: o.cover ?? 0.4,
        path: (u, t) => {
          const go = Math.min(1, t / 0.84);
          const left = 1 - Math.max(0, (t - 0.84) / 0.16);
          const e = Math.max(0, go ** pull - (1 - u) * len * left * Math.min(1, go * 2 + 0.15));
          const q = 1 - e;
          const dx = (c[0] - a[0]) * q + (b[0] - c[0]) * e;
          const dy = (c[1] - a[1]) * q + (b[1] - c[1]) * e;
          const off = (s * w * (0.1 + 0.45 * (1 - u))) / (Math.hypot(dx, dy) || 1);
          return [a[0] * q * q + 2 * c[0] * q * e + b[0] * e * e - dy * off, a[1] * q * q + 2 * c[1] * q * e + b[1] * e * e + dx * off];
        },
      });
    }
  }
  /** 네 점으로 휜 길. 0보다 앞은 곧게 이어진다 */
  const curve = (a: Spot, c: Spot, d: Spot, b: Spot) => (e: number): Spot => {
    if (e < 0) return [a[0] + (c[0] - a[0]) * 3 * e * 0.4, a[1] + (c[1] - a[1]) * 3 * e * 0.4];
    const q = 1 - e;
    const mix = (i: 0 | 1) => a[i] * q ** 3 + 3 * c[i] * q * q * e + 3 * d[i] * q * e * e + b[i] * e ** 3;
    return [mix(0), mix(1)];
  };
  /** 길을 따라 날아가는 별: 앞의 또렷한 머리와, 저마다 길이가 다른 가는 가닥 여럿. 가닥은 머리에서 모이고 끝으로 갈수록 벌어져 찢어진다 */
  function meteor(P: (e: number) => Spot, w: number, ms: number, long: number, n = 9) {
    const END = 0.86;
    const go = (t: number) => Math.min(1, t / END) ** 1.35;
    /** 길 위의 자리와 가는 쪽 */
    const on = (e: number) => {
      const [x, y] = P(e);
      const [x1, y1] = P(e + 0.012);
      const d = Math.hypot(x1 - x, y1 - y) || 1;
      return [x, y, (x1 - x) / d, (y1 - y) / d];
    };
    for (let i = 0; i < n; i++) {
      const s = n > 1 ? (i / (n - 1)) * 2 - 1 : 0;
      const len = long * (1 - Math.abs(s) * 0.5) * rnd(0.7, 1.1);
      const lag = Math.abs(s) * rnd(0.002, 0.012);
      put(s ? 'needle' : 'tail', i % 3 === 1 ? MOONLIT : STARLIT, {
        x: 0, y: 0, w: s ? w * (0.34 - Math.abs(s) * 0.14) : w * 1.5, ms: ms / END, fade: [0.03, 0.14], cover: 0.35, a: 1 - Math.abs(s) * 0.35,
        path: (u, t) => {
          const back = 1 - Math.max(0, (t - END) / (1 - END));
          const [x, y, dx, dy] = on(go(t) - lag - (1 - u) * len * back);
          const off = s * w * (0.16 + 0.5 * (1 - u) ** 0.8);
          return [x - dy * off, y + dx * off];
        },
      });
    }
    // 머리: 길을 보고 도는 작은 별
    const head = (art: 'dust' | 'halo', hue: Hue, z: number, a: number) => put(art, hue, {
      ...(art === 'dust' ? { n: TAILLET } : {}), x: 0, y: 0, w: z, ms: (ms / END) * 0.9, fade: [0.03, 0.05], a, cover: art === 'dust' ? 0.9 : 0.1,
      path: (u, t) => {
        const [x, y, dx, dy] = on(go(t * 0.9));
        const k = (u - (art === 'dust' ? 0.8 : 0.5)) * z;
        return [x + dx * k, y + dy * k];
      },
    });
    head('halo', MOONLIT, w * 1.7, 0.5);
    head('dust', STARLIT, w * 1.25, 1);
    // 지나간 자리에 남는 부스러기
    for (let i = 0; i < 16; i++) {
      const t = i / 16;
      const [x, y] = P(t ** 1.35);
      dust(1, i % 3 ? SPARK : CHIP, MOONLIT, x, y, { fast: [20, 160], g: 260, wait: t * ms, big: [10, 30], ms: [260, 520] });
    }
  }
  /** 무거운 것이 바닥을 때린다 */
  function thump(hue: Hue, x: number, z: number, wait: number) {
    const y = view().floor * 0.93;
    crater(hue, x, y, z * 1.5, { wait, ms: 480, flat: 0.42 });
    wave(DUST, x, y, z * 2, { wait: wait + 20, ms: 560 });
    for (const s of [-1, 1]) smoke(SLATE, x + s * z * 0.4, y - 20, z * 0.6, { wait: wait + 30, vx: s * 130, vy: -50, cover: 1 });
    dust(12, [CHIP, STRIP], SLATE, x, y - 10, { dir: -90, wide: 130, fast: [360, 1000], g: 1700, wait });
  }
  const star = {
    /** 톱니 이빨이 빛까지 갉아 낸다 */
    gnaw(_f, k, kind) {
      const { x, y, z } = front();
      const s = k % 2 ? -1 : 1;
      const px = x + s * z * 0.14;
      const w = z * 0.95;
      shade(px, y, w * 1.2, w, { ms: 420, a: 0.75, hue: VOID });
      put('foe', coat(kind), { n: 0, x: px, y, w: w * 1.15, h: w * 1.05, turn: s * 12, flip: s < 0, ms: 420, grow: [1.5, 0.94], fade: [0.08, 0.4], cover: 0.95 });
      for (let i = 0; i < 4; i++) arc([0, 1, 3][i % 3], i % 2 ? STARLIT : BLOOD, px, y + (i - 1.5) * w * 0.17, w * (1.1 - i * 0.08), s * (18 + i * 7), { wait: 50 + i * 22, tall: 0.17, flip: i % 2 > 0, ms: 330, bare: i > 1 });
      crater(STARLIT, px, y, w * 0.55, { wait: 60, ms: 300 });
      dust(16, [CHIP, SPARK], coat(kind), px, y, { fast: [340, 1150], g: 1100, wait: 60 });
    },
    /** 어둠 속에서 발톱 자국만 번쩍인다 */
    prowl(_f, k, kind) {
      const { x, y, z } = front();
      const s = k % 2 ? -1 : 1;
      shade(x, y, z * 1.6, z * 1.3, { ms: 520, a: 0.85, hue: VOID });
      for (let i = 0; i < 4; i++) {
        const q = i - 1.5;
        arc(i % 2 ? 1 : 3, STARLIT, x + q * z * 0.2, y + q * s * 14, z * 1.2, s * 62, { tall: 0.15, flip: s < 0, wait: i * 18, ms: 400 });
        needle(x + q * z * 0.2 + s * z * 0.34, y - z * 0.6, x + q * z * 0.2 - s * z * 0.3, y + z * 0.56, 22, { wait: 30 + i * 18, ms: 300, hue: coat(kind) });
      }
      smoke(coat(kind), x, y + z * 0.3, z * 0.9, { a: 0.6, cover: 1, wait: 40 });
      dust(14, [SPARK, CHIP], STARLIT, x, y, { dir: s > 0 ? 120 : 60, wide: 90, along: true, fast: [400, 1300], g: 300, wait: 40 });
    },
    /** 그림자에서 떨어져 덮친다 */
    ambush(_f, _k, kind) {
      const { W, floor } = view();
      const { x, y, z } = front();
      shade(x, y, z * 2, z * 1.6, { ms: 700, a: 0.9, hue: VOID });
      for (const s of [-1, 1]) {
        put('foe', coat(kind), { n: 1, x: x + s * z * 0.24, y, w: z * 1.3, h: z * 1.45, turn: s * 14, flip: s < 0, ms: 560, wipe: 0.24, wait: s > 0 ? 50 : 0, fade: [0, 0.35], cover: 0.95 });
        for (let i = 0; i < 3; i++) needle(x + s * (W * 0.5 - i * 40), -20, x - s * z * (0.05 + i * 0.16), floor * 0.95, 34 - i * 6, { wait: 30 + i * 26 + (s > 0 ? 40 : 0), ms: 420 });
      }
      nova(STARLIT, x, y, z * 1.25, { wait: 60, ms: 340, turn: 45 });
      crater(coat(kind), x, y + z * 0.1, z * 1.2, { wait: 70 });
      thump(SLATE, x, z, 80);
      dust(24, [SPARK, CHIP], STARLIT, x, y, { along: true, fast: [500, 1600], g: 500, wait: 70 });
    },
    /** 큰 집게가 옆에서 물어 닫힌다 */
    clamp(_f, k, kind) {
      const { x, y, z } = front();
      const s = k % 2 ? -1 : 1;
      const hue = coat(kind);
      shade(x, y, z * 1.3, z * 1.2, { ms: 460, a: 0.72, hue: VOID });
      put('pincer', hue, { x: x + s * z * 0.5, y, to: [x + s * z * 0.06, y], w: z * 1.25, h: z * 1.25, turn: s * -14, flip: s > 0, ms: 500, grow: [1.3, 1], fade: [0.05, 0.35], cover: 1 });
      crater(GLARE, x, y, z * 0.7, { wait: 90, ms: 300 });
      for (const q of [-1, 1]) arc(1, BLOOD, x, y + q * z * 0.13, z * 1.25, q * 16, { wait: 80, tall: 0.24, flip: s < 0, ms: 360 });
      thump(hue, x - s * z * 0.1, z * 0.75, 100);
      dust(16, [CHIP, STRIP, COG], BRASS, x, y, { fast: [320, 1200], g: 1500, wait: 90 });
    },
    /** 고리의 바늘이 한 점을 가리키고, 눈빛이 그리로 꽂힌다 */
    gaze(from, _k, kind) {
      const { x, y, z } = front();
      shade(x, y, z * 1.3, z * 1.2, { ms: 560, a: 0.75, hue: VOID });
      gear(coat(kind), x, y, z * 1.35, { ms: 620, spin: -260, grow: [1.6, 0.72] });
      gear(BRASS, x, y, z * 0.9, { ms: 560, spin: 380, h: z * 0.5, grow: [1.5, 0.8], wait: 20 });
      for (let i = 0; i < 3; i++) needle(from.x + (i - 1) * 16, from.y, x + (i - 1) * z * 0.05, y + z * 0.1, 64 - i * 12, { wait: 60 + i * 24, ms: 380, wipe: 0.3 });
      nova(STARLIT, x, y + z * 0.08, z * 1.1, { wait: 110 });
      crater(coat(kind), x, y + z * 0.08, z * 0.8, { wait: 120 });
      dust(18, [SPARK, COG], BRASS, x, y, { fast: [360, 1250], g: 700, wait: 110 });
    },
    /** 작살이 줄을 끌고 날아와 박혔다가 당겨진다 */
    harpoon(from, k, kind) {
      const { x, y, z } = front();
      const s = k % 2 ? -1 : 1;
      const tx = x + s * z * 0.16;
      const ty = y + z * 0.16;
      shade(tx, ty, z * 1.2, z * 1.1, { ms: 480, a: 0.7, hue: VOID });
      const d = Math.hypot(tx - from.x, ty - from.y);
      put('harpoon', STARLIT, { x: from.x, y: from.y, to: [from.x + (tx - from.x) * 0.62, from.y + (ty - from.y) * 0.62], pull: true, along: true, w: Math.max(d * 1.15, z * 1.4), h: z * 0.34, ms: 340, fade: [0, 0.12], cover: 0.95 });
      put('splash', WATER, { x: tx, y: ty - z * 0.1, w: z * 1.1, h: z * 1.2, ms: 540, wait: 90, flip: s < 0, fade: [0, 0.3], cover: 0.8 });
      crater(BLOOD, tx, ty, z * 0.72, { wait: 80, ms: 340 });
      arc(2, coat(kind), tx, ty, z * 1.2, s * -34, { wait: 90, tall: 0.28, flip: s < 0 });
      spray(18, [DROP, BEAD], WATER, tx, ty, { along: true, fast: [420, 1300], g: 1500, wait: 90 });
      dust(8, CHIP, STARLIT, tx, ty, { fast: [360, 1000], g: 1200, wait: 90 });
    },
    /** 멎은 모래가 한꺼번에 쏟아진다 */
    sandfall(from) {
      const { x, y, z } = front();
      shade(x, y, z * 1.4, z * 1.3, { ms: 620, a: 0.75, hue: VOID });
      for (let i = 0; i < 4; i++) trail(i % 2 ? SAND : BRASS, [from.x, from.y - from.h * 0.2], [x + (i - 1.5) * z * 0.8, -40], [x + (i - 1.5) * z * 0.24, y + z * 0.3], z * (0.34 - i * 0.04), { ms: 300, wait: i * 26, long: 0.8, cover: 0.9 });
      put('sand', SAND, { x, y: y + z * 0.12, w: z * 1.7, h: z * 1.2, ms: 640, wait: 110, spin: -200, grow: [0.5, 1.15], fade: [0.05, 0.45], cover: 0.95 });
      gear(BRASS, x, y, z * 1.05, { wait: 60, ms: 560, spin: -420 });
      crater(SAND, x, y + z * 0.1, z * 0.8, { wait: 140 });
      dust(22, [GRAIN, COG], SAND, x, y, { fast: [260, 1100], g: 1100, wait: 130 });
    },
    /** 손끝에서 작은 별이 휘어 날아온다 */
    starbolt(from, _k, kind) {
      const { x, y, z } = front();
      shade(x, y, z * 1.3, z * 1.2, { ms: 560, a: 0.75, hue: VOID });
      for (let i = 0; i < 5; i++) {
        const q = i - 2;
        const to: Spot = [x + q * z * 0.17, y + z * (0.16 - Math.abs(q) * 0.05)];
        trail(i % 2 ? coat(kind) : STARLIT, [from.x, from.y - from.h * 0.3], [x + q * z * 0.9, from.y - from.h * 0.7], to, z * (0.24 - Math.abs(q) * 0.03), { ms: 250, wait: i * 22, long: 0.7 });
        nova(STARLIT, to[0], to[1], z * (0.75 - Math.abs(q) * 0.12), { wait: 200 + i * 22, ms: 320 });
      }
      crater(coat(kind), x, y + z * 0.1, z * 0.9, { wait: 220 });
      dust(20, [SPARK, TAILLET], STARLIT, x, y, { fast: [360, 1300], g: 400, wait: 220 });
    },
    /** 절굿공이가 위에서 찧는다 */
    pestle(_f, k, kind) {
      const { x, z } = front();
      const { floor } = view();
      const px = x + (k % 2 ? -0.16 : 0.12) * z;
      shade(px, floor * 0.6, z * 1.2, z * 1.4, { ms: 480, a: 0.7, hue: VOID });
      put('foe', coat(kind), { n: 2, x: px, y: floor * 0.6, w: z * 1.3, h: z * 1.5, ms: 460, grow: [1.25, 1], fade: [0, 0.35], cover: 0.95 });
      thump(coat(kind), px, z, 60);
      crater(STARLIT, px, floor * 0.84, z * 0.75, { wait: 60, ms: 300 });
      dust(16, [SPARK, GRAIN], STARLIT, px, floor * 0.86, { dir: -90, wide: 120, fast: [500, 1300], g: 1500, wait: 70 });
    },
    /** 달만 한 공이가 떨어져 땅이 꺼진다 */
    moonfall(_f, _k, kind) {
      const { W, floor } = view();
      const { x, z } = front();
      const hue = coat(kind);
      shade(x, floor * 0.55, z * 2, z * 1.9, { ms: 760, a: 0.85, hue: VOID });
      put('foe', hue, { n: 2, x, y: floor * 0.5, w: z * 1.9, h: z * 2, ms: 620, grow: [1.4, 1.02], fade: [0, 0.35], cover: 1 });
      gear(STARLIT, x, floor * 0.88, W * 1.1, { h: z * 0.4, ms: 720, wait: 60, spin: 0, turn: 0, grow: [0.25, 1.15] });
      for (const s of [-1, 1]) put('crack', hue, { x: x + s * z * 0.5, y: floor * 0.9, w: z * 1.3, h: z * 0.42, flip: s < 0, ms: 900, wait: 60, fade: [0, 0.4], cover: 1 });
      thump(hue, x, z * 1.4, 60);
      nova(STARLIT, x, floor * 0.84, z * 1.5, { wait: 60, ms: 420 });
      dust(30, [CHIP, SPARK, GRAIN], hue, x, floor * 0.86, { dir: -90, wide: 150, fast: [600, 1700], g: 1700, wait: 70, big: [34, 90] });
    },
    /** 저울추가 사슬째 떨어진다 */
    weight(from, k, kind) {
      const { x, y, z } = front();
      const { floor } = view();
      const s = k % 2 ? -1 : 1;
      shade(x, y, z * 1.2, z * 1.2, { ms: 480, a: 0.7, hue: VOID });
      put('harpoon', BRASS, { x: 0, y: 0, w: z * 0.16, ms: 440, wipe: 0.26, fade: [0, 0.3], cover: 0.95, path: (u, t) => [from.x + (x - from.x) * u + s * Math.sin(u * Math.PI) * z * 0.6 * (1 - t), from.y + (floor * 0.8 - from.y) * u - Math.sin(u * Math.PI) * z * 0.3] });
      put('foe', coat(kind), { n: 2, x, y: y + z * 0.08, w: z * 1.05, h: z * 1.15, ms: 420, wait: 60, grow: [1.2, 1], fade: [0, 0.35], cover: 0.95 });
      gear(BRASS, x, y + z * 0.2, z * 0.8, { wait: 80, ms: 420, spin: s * 300 });
      thump(BRASS, x, z * 0.9, 110);
      dust(14, [COG, STRIP], BRASS, x, y + z * 0.2, { fast: [320, 1100], g: 1500, wait: 100 });
    },
    /** 톱니가 물린 주먹 */
    gearfist(_f, k, kind) {
      const { x, y, z } = front();
      const s = k % 2 ? -1 : 1;
      const px = x + s * z * 0.12;
      shade(px, y, z * 1.4, z * 1.3, { ms: 500, a: 0.75, hue: VOID });
      gear(coat(kind), px, y, z * 1.5, { ms: 520, spin: s * 520, grow: [1.35, 0.95] });
      gear(BRASS, px + s * z * 0.34, y - z * 0.28, z * 0.75, { ms: 480, spin: s * -700, wait: 24 });
      crater(GLARE, px, y, z * 0.95, { wait: 50, ms: 340 });
      arc(2, STARLIT, px, y, z * 1.6, s * 28, { flip: s < 0, tall: 0.32, wait: 40 });
      thump(BRASS, px, z * 0.8, 80);
      dust(22, [COG, STRIP, CHIP], BRASS, px, y, { fast: [400, 1500], g: 1400, wait: 50 });
    },
    /** 세 겹의 고리가 좁혀 들어 으스러뜨린다 */
    orbitcrush(_f, _k, kind) {
      const { W } = view();
      const { x, y, z } = front();
      shade(x, y, z * 2, z * 1.8, { ms: 860, a: 0.85, hue: VOID });
      for (let i = 0; i < 4; i++) gear(i % 2 ? coat(kind) : STARLIT, x, y, Math.min(W * 1.2, z * 2.3) - i * z * 0.32, { h: i % 2 ? z * 1.1 : undefined, ms: 640, wait: i * 34, spin: (i % 2 ? -1 : 1) * 300, turn: i * 40, grow: [1.5, 0.55] });
      nova(STARLIT, x, y, z * 1.6, { wait: 190, ms: 420 });
      crater(BRASS, x, y, z * 1.4, { wait: 200 });
      thump(coat(kind), x, z * 1.25, 210);
      for (let i = 0; i < 6; i++) needle(x, y, x + Math.cos(i * 1.05 + 0.3) * z * 1.2, y + Math.sin(i * 1.05 + 0.3) * z * 1.1, 30, { wait: 200 + i * 10, ms: 340 });
      dust(32, [COG, STRIP, CHIP], BRASS, x, y, { fast: [500, 1700], g: 1300, wait: 200, big: [34, 86] });
    },
    /** 두 칼이 밝게, 어둡게 번갈아 그인다 */
    twinblade(_f, k, kind) {
      const { x, y, z } = front();
      const s = k % 2 ? -1 : 1;
      const [a, b] = s > 0 ? [STARLIT, coat(kind)] : [UMBRA, STARLIT];
      shade(x, y, z * 1.4, z * 1.2, { ms: 480, a: 0.8, hue: s > 0 ? VOID : MIST });
      arc(2, a, x, y, z * 1.75, s * -32, { flip: s < 0, tall: 0.36, ms: 420 });
      arc(0, b, x + s * z * 0.06, y + z * 0.08, z * 1.5, s * 38, { flip: s > 0, tall: 0.24, wait: 60, ms: 380 });
      needle(x - s * z * 0.8, y - z * 0.5, x + s * z * 0.8, y + z * 0.5, 40, { wait: 20, ms: 320 });
      nova(STARLIT, x, y, z * 0.7, { wait: 50, ms: 280, turn: 45 });
      dust(18, [SPARK, CHIP], a, x, y, { along: true, dir: s > 0 ? 40 : 140, wide: 110, fast: [500, 1500], g: 400, wait: 40 });
    },
    /** 화살이 연달아 꽂힌다 */
    arrows(from, k, kind) {
      const { x, y, z } = front();
      const s = k % 2 ? -1 : 1;
      const tx = x + s * z * 0.18;
      const ty = y + z * 0.12;
      const d = Math.hypot(tx - from.x, ty - from.y);
      shade(tx, ty, z * 1.2, z * 1.1, { ms: 480, a: 0.75, hue: VOID });
      put('arrow', STARLIT, { x: from.x, y: from.y, to: [from.x + (tx - from.x) * 0.72, from.y + (ty - from.y) * 0.72], pull: true, along: true, w: Math.max(z * 1.5, d), h: z * 0.3, ms: 300, fade: [0, 0.1], cover: 0.8 });
      trail(coat(kind), [from.x, from.y], [(from.x + tx) / 2 + s * z * 0.3, (from.y + ty) / 2], [tx, ty], z * 0.26, { ms: 190, long: 0.9 });
      nova(STARLIT, tx, ty, z * 1.05, { wait: 90, ms: 340 });
      crater(BLOOD, tx, ty, z * 0.7, { wait: 90, ms: 340 });
      for (let i = 0; i < 4; i++) needle(tx, ty, tx + Math.cos(i * 1.6 + 0.7) * z * 0.7, ty + Math.sin(i * 1.6 + 0.7) * z * 0.6, 22, { wait: 90, ms: 280 });
      dust(20, [CHIP, SPARK], STARLIT, tx, ty, { fast: [420, 1500], g: 700, wait: 90 });
    },
    /** 큰 화살이 화면을 가로질러 꿰뚫는다 */
    greatarrow(from, _k, kind) {
      const { W, floor } = view();
      const { x, y, z } = front();
      const hue = coat(kind);
      shade(x, y, z * 2.2, z * 1.7, { ms: 900, a: 0.9, hue: VOID });
      const [tx, ty] = [x + z * 0.1, y + z * 0.2];
      const turn = (Math.atan2(ty - from.y, tx - from.x) * 180) / Math.PI;
      put('arrow', STARLIT, { x: from.x, y: from.y, to: [tx + (tx - from.x) * 0.5, ty + (ty - from.y) * 0.5], pull: true, along: true, w: Math.max(W * 1.1, z * 2.4), h: z * 0.62, ms: 380, fade: [0, 0.1], cover: 0.9 });
      for (let i = 0; i < 5; i++) needle(from.x, from.y + (i - 2) * 26, tx + W * 0.4, ty + (i - 2) * z * 0.2, 40 - Math.abs(i - 2) * 8, { wait: 40 + i * 14, ms: 460, hue: i % 2 ? hue : STARLIT });
      for (let i = 0; i < 2; i++) put('halo', i % 2 ? hue : MOONLIT, { x: tx - i * z * 0.16, y: ty - i * z * 0.07, w: z * (1.1 + i * 0.4), h: z * (0.8 + i * 0.3), wait: 110 + i * 60, ms: 520, turn, grow: [0.3, 1.2], fade: [0, 0.5], a: 0.7 });
      nova(STARLIT, tx, ty, z * 1.7, { wait: 120, ms: 460 });
      crater(hue, tx, ty, z * 1.5, { wait: 130, ms: 520 });
      thump(SLATE, x, z * 1.4, 150);
      for (const s of [-1, 1]) put('crack', STARLIT, { x: x + s * z * 0.5, y: floor * 0.92, w: z * 1.3, h: z * 0.36, flip: s < 0, ms: 860, wait: 150, fade: [0, 0.5], cover: 0.8 });
      dust(36, [CHIP, SPARK, STRIP], STARLIT, tx, ty, { fast: [600, 1900], g: 800, wait: 130, big: [30, 88] });
    },
  } satisfies Record<string, Swoop>;
  const starry = {
    /** 고리들이 땅 위를 훑고 지나간다 */
    orbits(from, _k, kind) {
      const { W, floor } = view();
      shade(W / 2, floor * 0.75, W * 1.1, floor * 0.7, { ms: 760, a: 0.75, hue: VOID });
      for (let i = 0; i < 4; i++) gear(i % 2 ? coat(kind) : STARLIT, W / 2, floor * (0.6 + i * 0.1), W * (0.8 + i * 0.2), { h: floor * (0.16 + i * 0.05), wait: i * 60, ms: 640, spin: 0, turn: 0, grow: [0.2, 1.15] });
      for (let i = 0; i < 6; i++) {
        const x = W * ((i + 0.5) / 6);
        needle(from.x, from.y, x, floor * 0.95, 34, { wait: 60 + i * 34, ms: 380 });
        crater(coat(kind), x, floor * 0.92, W * 0.24, { wait: 120 + i * 34, flat: 0.5, ms: 400 });
        dust(4, [COG, SPARK], BRASS, x, floor * 0.9, { dir: -90, wide: 100, fast: [400, 1100], g: 1400, wait: 130 + i * 34 });
      }
    },
    /** 저울이 기울며 추가 차례로 떨어진다 */
    scales(from, _k, kind) {
      const { W, floor } = view();
      shade(W / 2, floor * 0.7, W * 1.1, floor * 0.8, { ms: 800, a: 0.75, hue: VOID });
      gear(BRASS, from.x, from.y, from.h * 0.9, { ms: 620, spin: 120 });
      for (let i = 0; i < 5; i++) {
        const x = W * (0.12 + i * 0.19);
        put('foe', i % 2 ? BRASS : coat(kind), { n: 2, x, y: floor * 0.62, w: W * 0.3, h: floor * 0.55, ms: 460, wait: 40 + i * 54, grow: [1.2, 1], fade: [0, 0.35], cover: 0.95 });
        crater(BRASS, x, floor * 0.92, W * 0.3, { wait: 90 + i * 54, flat: 0.45 });
        dust(6, [COG, STRIP, CHIP], BRASS, x, floor * 0.88, { dir: -90, wide: 110, fast: [420, 1200], g: 1600, wait: 95 + i * 54 });
      }
      for (let i = 0; i < 2; i++) wave(coat(kind), W / 2, floor * 0.94, W * (1 + i * 0.35), { wait: 140 + i * 110, ms: 620 });
    },
    /** 꼬리별의 깃이 부채처럼 쏟아진다 */
    feathertail(from, _k, kind) {
      const { W, floor } = view();
      shade(W / 2, floor * 0.65, W * 1.1, floor * 0.9, { ms: 800, a: 0.75, hue: VOID });
      for (let i = 0; i < 7; i++) {
        const q = (i - 3) / 3;
        const x = W * (0.5 + q * 0.44);
        trail(i % 2 ? coat(kind) : STARLIT, [from.x, from.y], [W * (0.5 + q * 0.9), -floor * 0.1], [x, floor * 0.92], W * 0.13 + 24, { ms: 330, wait: i * 30, long: 0.75 });
        nova(STARLIT, x, floor * 0.9, W * 0.2 + 40, { wait: 280 + i * 30, ms: 320 });
        crater(coat(kind), x, floor * 0.93, W * 0.24, { wait: 285 + i * 30, flat: 0.5 });
        drift(3, FEATHER, coat(kind), { x, y: floor * 0.7, w: W * 0.12, h: 60 }, { vy: [40, 160], wait: 280, ms: [600, 1000] });
      }
    },
  } satisfies Record<string, Swoop>;
  /** 하늘에서 일어나는 일: 별자리, 떨어지는 별, 되감기 */
  const heaven = {
    /** 명령한 사람에게서 빛이 올라가 별이 켜진다 */
    kindled(who: Box, at: Spot, full: boolean) {
      trail(STARLIT, [who.x, who.y - who.h * 0.3], [(who.x + at[0]) / 2 + (at[0] < who.x ? -60 : 60), at[1] + 40], at, 34, { ms: 170, long: 0.8, pull: 1.2 });
      nova(STARLIT, ...at, full ? 190 : 130, { wait: 150, ms: 420 });
      put('halo', STARLIT, { x: at[0], y: at[1], w: 90, ms: 460, wait: 150, grow: [0.3, 1.2], fade: [0, 0.6], a: 0.6 });
      dust(full ? 9 : 6, SPARK, STARLIT, ...at, { fast: [60, 260], g: 60, big: [12, 26], wait: 150 });
    },
    /** 다 이어진 별자리가 번쩍인다. 별과 줄만 밝고 화면은 밝아지지 않는다 */
    aligned(at: Spot[]) {
      at.forEach(([x, y], i) => {
        nova(STARLIT, x, y, 170, { ms: 620, wait: i * 24 });
        nova(STARLIT, x, y, 120, { ms: 520, wait: i * 24, turn: 45 });
        dust(8, SPARK, STARLIT, x, y, { fast: [80, 420], g: 120, big: [14, 34], wait: i * 24 });
        const to = at[i + 1];
        if (to) for (const h of [16, 30]) needle(x, y, to[0], to[1], h, { ms: 520, wipe: 0.12 });
      });
    },
    /** 별마다 은빛 줄기가 적에게 꽂힌다. ms는 닿는 때 */
    needled(at: Spot[], b: Box, wait: number) {
      const s = Math.max(180, size(b) * 0.9);
      shade(b.x, b.y, s * 1.2, s * 1.2, { ms: 560, wait, a: 0.5, hue: VOID });
      at.forEach(([x, y], i) => {
        const q = i - (at.length - 1) / 2;
        const tx = b.x + q * s * 0.2;
        const ty = b.y + b.h * 0.12 + Math.abs(q) * 14;
        const over = 1.12;
        needle(x, y, x + (tx - x) * over, y + (ty - y) * over, 74, { wait: wait + i * 18, ms: 620, wipe: 0.17 });
        needle(x, y, x + (tx - x) * over, y + (ty - y) * over, 30, { wait: wait + i * 18 + 20, ms: 480, wipe: 0.16, hue: WHITE });
        nova(STARLIT, tx, ty, s * 0.6, { wait: wait + 70 + i * 18, ms: 340, turn: i * 30 });
      });
      crater(STARLIT, b.x, b.y + b.h * 0.1, s * 0.72, { wait: wait + 80, ms: 360 });
      dust(16, [SPARK, CHIP], STARLIT, b.x, b.y, { fast: [280, 1100], g: 700, wait: wait + 80 });
    },
    /** 부르는 적에게서 빛이 하늘 끝으로 올라가 별 하나가 된다 */
    called(b: Box, at: Spot) {
      put('halo', MOONLIT, { x: b.x, y: b.y - b.h * 0.2, w: size(b), ms: 520, spin: 90, grow: [0.4, 1.1], fade: [0.1, 0.5], a: 0.6 });
      trail(MOONLIT, [b.x, b.y - b.h * 0.35], [b.x + (at[0] - b.x) * 0.1, at[1] - 60], at, 40, { ms: 380, long: 0.6, pull: 1.4 });
      nova(MOONLIT, ...at, 130, { wait: 360, ms: 520 });
      drift(12, GLINT, STARLIT, b, { vy: [-360, -120], late: 200, big: [14, 32] });
    },
    neared(at: Spot) {
      nova(MOONLIT, ...at, 190, { ms: 620 });
      dust(10, SPARK, MOONLIT, ...at, { dir: 135, wide: 70, fast: [80, 320], g: 80, big: [12, 30] });
    },
    /** 하늘의 별이 떨어진다. ms는 땅에 닿는 때 */
    starfall(at: Spot, ms: number) {
      const { W, floor } = view();
      const z = full();
      const b: Spot = [W * 0.5, floor * 0.94];
      const d = Math.hypot(b[0] - at[0], b[1] - at[1]);
      const turn = (Math.atan2(b[1] - at[1], b[0] - at[0]) * 180) / Math.PI;
      shade(W / 2, floor * 0.6, W * 1.3, floor * 1.3, { ms: ms + 900, a: 0.8, hue: VOID });
      // 그림의 별은 왼쪽 아래로 떨어지고 있다. 머리가 자리에 오게 그림의 가운데를 꼬리 쪽으로 물린다
      const w = z * 0.8;
      const back = [((at[0] - b[0]) / d) * w * 0.3, ((at[1] - b[1]) / d) * w * 0.3];
      put('halo', MOONLIT, { x: at[0], y: at[1], to: b, pull: true, w: w * 0.9, ms, spin: 40, grow: [0.3, 1.1], fade: [0, 0.04], a: 0.4 });
      put('fallen', FALLING, { x: at[0] + back[0] * 0.4, y: at[1] + back[1] * 0.4, to: [b[0] + back[0], b[1] + back[1]], pull: true, w, h: w, ms, turn: turn - 135, grow: [0.35, 1.1], fade: [0, 0.04], cover: 0.8 });
      nova(STARLIT, ...b, z * 0.95, { wait: ms - 10, ms: 460 });
      crater(MOONLIT, b[0], b[1] - z * 0.1, z * 0.95, { wait: ms, ms: 620 });
      crater(ASHEN, ...b, z * 1.1, { wait: ms, ms: 520, flat: 0.4 });
      for (let i = 0; i < 3; i++) wave(i % 2 ? MOONLIT : ASHEN, b[0], floor * 0.95, W * (0.9 + i * 0.35), { wait: ms + i * 80, ms: 720 });
      for (const s of [-1, 1]) {
        put('crack', ASHEN, { x: b[0] + s * z * 0.42, y: floor * 0.95, w: z, h: z * 0.3, flip: s < 0, ms: 1100, wait: ms, fade: [0, 0.5], cover: 1 });
        for (let i = 0; i < 2; i++) smoke(SLATE, b[0] + s * W * (0.18 + i * 0.22), floor * 0.85, z * 0.5, { wait: ms + 30 + i * 50, ms: 1100, vx: s * 150, vy: -90, cover: 1, a: 0.85 });
      }
      dust(34, [CHIP, SPARK], MOONLIT, b[0], b[1] - 10, { dir: -90, wide: 160, fast: [600, 1900], g: 1700, wait: ms, big: [32, 92], ms: [600, 1100] });
      drift(5, EMBER, OLDGOLD, { x: b[0], y: floor * 0.85, w: W * 0.5, h: floor * 0.2 }, { vy: [-360, -120], wait: ms + 80, big: [10, 20] });
      drift(16, ASH, ASHEN, { x: b[0], y: floor * 0.8, w: W * 0.8, h: floor * 0.3 }, { vy: [-420, -120], wait: ms + 60 });
    },
    /** 별자리의 빛이 떨어지던 별을 붙들어 하늘에서 크게 꺾고, 부른 적에게 꽂는다. ms는 꽂히는 때, skyline은 서 있는 것들의 맨 위 */
    swerved(stars: Spot[], at: Spot, b: Box, ms: number, skyline: number) {
      const { W, floor } = view();
      const s = Math.max(240, size(b) * 1.2);
      // 모두의 머리 위를 스쳐 지나 왼쪽 하늘 밖으로 크게 돌고, 맞을 적의 바로 위에서 내리꽂힌다
      const P = curve(at, [W * 0.08, Math.max(40, skyline) * 1.3], [b.x - W * 0.3, -floor * 0.85], [b.x, b.y]);
      const held = P(0.24);
      meteor(P, Math.min(110, W * 0.17), ms, 0.36);
      stars.forEach(([x, y], i) => {
        for (const h of [34, 16]) needle(x, y, held[0], held[1], h, { wait: ms * 0.18 + i * 26, ms: ms * 0.5, wipe: 0.3 });
      });
      nova(STARLIT, ...held, 110, { wait: ms * 0.32, ms: 300 });
      dust(10, SPARK, STARLIT, ...held, { dir: -100, wide: 150, fast: [120, 460], g: 60, wait: ms * 0.34, big: [14, 34] });
      nova(STARLIT, b.x, b.y, s * 1.35, { wait: ms - 10, ms: 480 });
      crater(MOONLIT, b.x, b.y, s * 1.15, { wait: ms, ms: 560 });
      crater(ASHEN, b.x, b.y + b.h * 0.1, s * 0.8, { wait: ms + 30, ms: 440 });
      wave(MOONLIT, b.x, footOf(b), s * 1.9, { wait: ms + 20, ms: 620 });
      dust(30, [CHIP, SPARK], STARLIT, b.x, b.y, { fast: [500, 1700], g: 1100, wait: ms, big: [30, 84] });
      for (const q of [-1, 1]) smoke(SLATE, b.x + q * s * 0.3, b.y + b.h * 0.3, s * 0.6, { wait: ms + 40, vx: q * 110, cover: 1 });
    },
    /** 시계가 거꾸로 돌고, 흩어진 조각과 상처가 몸으로 되돌아간다 */
    rewound(by: Box, b: Box, ms: number, little: boolean) {
      const s = size(b);
      if (little) {
        // 되찾을 것이 없었다: 작은 고리 하나가 반 바퀴 돌고 만다
        gear(TARNISH, b.x, b.y, s * 0.6, { ms: ms + 120, spin: -300, grow: [1.1, 0.8], a: 0.5, cover: 0.2 });
        dust(5, GRAIN, SAND, b.x, b.y, { fast: [60, 200], g: 200, big: [14, 28] });
        return;
      }
      if (by !== b) trail(SAND, [by.x, by.y - by.h * 0.2], [(by.x + b.x) / 2, Math.min(by.y, b.y) - s * 0.7], [b.x, b.y], 46, { ms: ms * 0.6, long: 0.8 });
      shade(b.x, b.y, s * 1.3, s * 1.3, { ms: ms + 200, a: 0.55, hue: VOID });
      gear(TARNISH, b.x, b.y, s * 1.3, { ms: ms + 160, spin: -340, grow: [1.15, 0.95], a: 0.75, cover: 0.3 });
      put('sand', SAND, { x: b.x, y: b.y + b.h * 0.1, w: s * 1.5, h: s * 1.1, ms, spin: -420, grow: [1.3, 0.6], fade: [0.15, 0.25], cover: 0.25, a: 0.45 });
      for (let i = 0; i < 26; i++) {
        const a = rnd(0, Math.PI * 2);
        const d = s * rnd(0.6, 1.15);
        const w = rnd(22, 56);
        put('dust', i % 3 ? OLDGOLD : STONE, { n: one([CHIP, STRIP, COG, SPARK]), x: b.x + Math.cos(a) * d, y: b.y + Math.sin(a) * d * 0.9, to: [b.x + Math.cos(a) * s * 0.12, b.y + Math.sin(a) * s * 0.16], pull: true, bow: d * 0.4, w, h: w, ms: ms * rnd(0.55, 0.95), wait: rnd(0, ms * 0.25), turn: rnd(0, 360), spin: -500, fade: [0.25, 0.1], cover: 0.9 });
      }
      nova(OLDGOLD, b.x, b.y, s * 0.5, { wait: ms * 0.86, ms: 300 });
    },
    /** 되감기가 끊겼다: 톱니가 걸려 덜컥이다가 깨진다 */
    jammed(b: Box) {
      const s = size(b);
      for (let i = 0; i < 4; i++) gear(OLDGOLD, b.x + (i % 2 ? 7 : -7), b.y, s * 1.3, { wait: i * 62, ms: 66, spin: 0, turn: i % 2 ? 9 : -4, grow: [1, 1] });
      crater(OLDGOLD, b.x, b.y, s, { wait: 240, ms: 420 });
      for (let i = 0; i < 5; i++) needle(b.x, b.y, b.x + Math.cos(i * 1.26 - 0.6) * s, b.y + Math.sin(i * 1.26 - 0.6) * s * 0.9, 26, { wait: 240, ms: 320, hue: OLDGOLD });
      dust(26, [COG, STRIP, CHIP], BRASS, b.x, b.y, { fast: [360, 1400], g: 1500, wait: 240, big: [30, 80] });
    },
    /** 활시위로 빛이 모인다 */
    drawn(flank: Spot[], bow: Spot[], hand: Spot, tip: Spot, ms: number) {
      flank.forEach(([x, y], i) => i % 2 || trail(STARLIT, [x, y], [(x + hand[0]) / 2, hand[1] - 70], hand, 24, { ms: ms * 0.5, wait: (i * ms * 0.4) / flank.length, long: 0.7, pull: 1.3 }));
      for (const [x, y] of bow) needle(x, y, ...hand, 22, { ms: ms * 0.9, wait: ms * 0.1, wipe: 0.4 });
      gather(16, GLINT, STARLIT, ...hand, 170, ms * 0.8);
      needle(...hand, ...tip, 40, { wait: ms * 0.42, ms: ms * 0.62, wipe: 0.5 });
      nova(STARLIT, ...tip, 230, { wait: ms * 0.72, ms: ms * 0.4 });
      nova(STARLIT, ...hand, 150, { wait: ms * 0.5, ms: ms * 0.4, turn: 45 });
    },
    /** 군주가 별가루로 무너진다: 은빛 한 줄기가 솟고 몸이 있던 자리에서 빛이 흩어져 오른다 */
    broken(b: Box) {
      const { W, floor } = view();
      const f = full();
      const y = footOf(b);
      shade(W / 2, floor * 0.5, W * 1.3, floor * 1.3, { ms: 1100, a: 0.6, hue: VOID });
      beam(0, MOONLIT, b.x, y, f * 0.7, { ms: 1100 });
      nova(STARLIT, b.x, b.y, f * 1.3, { ms: 760 });
      nova(MOONLIT, b.x, b.y, f * 0.9, { ms: 620, wait: 90, turn: 45 });
      crater(STARLIT, b.x, y, f * 1.1, { ms: 720, wait: 30 });
      for (let i = 0; i < 3; i++) wave(i % 2 ? ASHEN : MOONLIT, b.x, y, W * (1 + i * 0.3), { wait: i * 120, ms: 820, n: i % 2 });
      for (let i = 0; i < 5; i++) smoke(SLATE, W * (0.1 + i * 0.2), floor * 0.84, f * 0.4, { wait: 60 + i * 40, ms: 1300, a: 0.7, cover: 1, vy: -110 });
      drift(56, [SPARK, CHIP, GRAIN], STARLIT, b, { art: 'dust', vy: [-620, -120], vx: [-260, 260], big: [14, 48], ms: [900, 1600], late: 420 });
    },
    /** 별 하나가 꺼진다 */
    snuffed(at: Spot) {
      nova(STARLIT, ...at, 120, { ms: 260 });
      dust(6, [SPARK, GRAIN], MOONLIT, ...at, { dir: 90, wide: 120, fast: [60, 340], g: 700, big: [12, 30] });
      smoke(SLATE, ...at, 60, { ms: 460, a: 0.5 });
    },
  };

  // ── 메아리가 울리는 곳의 적(art.ts cave) ──
  const scree = (n: number, bit: number | readonly number[], hue: Hue, x: number, y: number, o: Parameters<typeof spray>[5] = {}) => spray(n, bit, hue, x, y, { art: 'scree', big: [24, 62], ms: [360, 760], g: 1500, cover: 1, ...o });
  /** 돌에 간 금. flat이면 바닥에 눕는다 */
  const rift = (hue: Hue, x: number, y: number, w: number, o: { wait?: number; ms?: number; a?: number; flat?: number; turn?: number } = {}) => put('rift', hue, { x, y, w, h: w * (o.flat ?? 1), ms: o.ms ?? 460, wait: o.wait, a: o.a, turn: o.flat ? 0 : (o.turn ?? rnd(0, 360)), grow: [0.45, 1.08], fade: [0, 0.45], cover: 0.9 });
  /** 물감 가루가 피어오른다 */
  const puff = (hue: Hue, x: number, y: number, w: number, o: { wait?: number; ms?: number; vx?: number; vy?: number; a?: number } = {}) => put('scree', hue, { n: PUFF, x, y, w, h: w, ms: o.ms ?? 620, wait: o.wait, a: o.a ?? 0.9, vx: o.vx ?? 0, vy: o.vy ?? -30, drag: 2, turn: rnd(0, 360), spin: rnd(-40, 40), grow: [0.4, 1.3], fade: [0, 0.6], cover: 1 });
  /** 붓으로 그은 소리의 고리 */
  const sound = (hue: Hue, x: number, y: number, w: number, o: { wait?: number; ms?: number; a?: number; grow?: [number, number]; h?: number; fade?: [number, number] } = {}) => put('sounding', hue, { x, y, w, h: o.h ?? w, ms: o.ms ?? 460, wait: o.wait, a: o.a, turn: rnd(-30, 30), grow: o.grow ?? [0.2, 1.1], fade: o.fade ?? [0, 0.6], cover: 0.7 });
  /** 땅을 때린다: 바닥의 금과 흙먼지, 튀는 돌 */
  function pound(hue: Hue, x: number, z: number, wait: number) {
    const y = view().floor * 0.93;
    rift(hue, x, y, z * 1.7, { wait, ms: 620, flat: 0.34 });
    for (const s of [-1, 1]) smoke(EARTH, x + s * z * 0.4, y - 20, z * 0.6, { wait: wait + 20, vx: s * 150, vy: -50, cover: 0.9 });
    scree(12, [GRAVEL, FLINTY], EARTH, x, y - 10, { dir: -90, wide: 130, fast: [360, 1100], g: 1800, wait });
  }
  /** 굽은 몸(엄니, 더듬이, 창)이 a에서 b로 뻗는다. bow는 휘는 크기 */
  const reach = (art: 'tusk' | 'feeler' | 'flint', hue: Hue, a: Spot, b: Spot, w: number, o: { wait?: number; ms?: number; wipe?: number; bow?: number; a?: number } = {}) => {
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
    const d = Math.hypot(dx, dy) || 1;
    put(art, hue, { x: 0, y: 0, w, ms: o.ms ?? 420, wait: o.wait, a: o.a, wipe: o.wipe ?? 0.3, fade: [0, 0.3], cover: 0.95, path: (u) => {
      const k = Math.sin(u * Math.PI) * (o.bow ?? 0);
      return [a[0] + dx * u - (dy / d) * k, a[1] + dy * u + (dx / d) * k];
    } });
  };
  /** 창이 날아간다 */
  const cast1 = (hue: Hue, a: Spot, b: Spot, w: number, o: { wait?: number; ms?: number } = {}) => put('flint', hue, { x: a[0], y: a[1], to: b, pull: true, along: true, w, h: w * 0.17, ms: o.ms ?? 300, wait: o.wait, fade: [0, 0.1], cover: 1 });
  const cave = {
    /** 물에 젖은 입이 스치고 아가미가 휘감는다 */
    gills(_f, k, kind) {
      const { x, y, z } = front();
      const s = k % 2 ? -1 : 1;
      const px = x + s * z * 0.14;
      shade(px, y, z * 1.2, z, { ms: 460, a: 0.75, hue: PIT });
      put('foe', coat(kind), { n: 0, x: px, y, w: z * 1.05, h: z * 0.9, turn: s * 14, ms: 440, grow: [1.4, 0.92], fade: [0, 0.4], cover: 0.95 });
      for (let i = 0; i < 4; i++) reach('feeler', i % 2 ? coat(kind) : REDOCHRE, [px - s * z * 0.8, y - z * (0.4 - i * 0.2)], [px + s * z * 0.75, y + z * (0.34 - i * 0.18)], z * 0.17, { wait: i * 26, bow: s * z * (0.24 - i * 0.12) });
      sound(BONES, px, y, z * 0.95, { wait: 60, ms: 380 });
      spray(16, [DROP, BEAD], EARTH, px, y, { along: true, fast: [360, 1200], g: 1400, wait: 50 });
    },
    /** 뒷다리가 튀어 올라 걷어찬다 */
    kicks(_f, k, kind) {
      const { x, y, z } = front();
      const s = k % 2 ? -1 : 1;
      const px = x + s * z * (0.1 + (k % 4 > 1 ? 0.16 : 0));
      const py = y + (k % 3 - 1) * z * 0.12;
      if (!k) shade(x, y, z * 1.4, z * 1.2, { ms: 760, a: 0.7, hue: PIT });
      reach('feeler', coat(kind), [px + s * z * 0.8, py - z * 0.55], [px - s * z * 0.18, py + z * 0.12], z * 0.36, { ms: 340, wipe: 0.22, bow: -s * z * 0.3 });
      arc(2, BONES, px, py, z * 0.95, s * -34, { flip: s < 0, tall: 0.3, ms: 300, bare: true });
      rift(coat(kind), px, py, z * 0.62, { wait: 40, ms: 300 });
      scree(8, [FLINTY, GRAVEL], coat(kind), px, py, { fast: [320, 1000], wait: 40 });
    },
    /** 채찍 같은 앞다리가 휘감아 내려친다 */
    feelers(from, k, kind) {
      const { x, y, z } = front();
      const s = k % 2 ? -1 : 1;
      shade(x, y, z * 1.4, z * 1.2, { ms: 520, a: 0.75, hue: PIT });
      for (let i = 0; i < 3; i++) reach('feeler', [BONES, coat(kind), REDOCHRE][i], [from.x + s * i * 30, from.y - from.h * 0.2], [x - s * z * (0.5 - i * 0.2), y + z * 0.42], z * (0.24 - i * 0.04), { wait: i * 30, ms: 440, bow: s * z * (0.62 - i * 0.2) });
      arc(3, BONES, x, y + z * 0.08, z * 1.5, s * 30, { flip: s < 0, tall: 0.26, wait: 70, bare: true });
      rift(coat(kind), x - s * z * 0.2, y + z * 0.24, z * 0.85, { wait: 90 });
      scree(16, [FLINTY, GRAVEL], coat(kind), x, y + z * 0.2, { fast: [360, 1200], wait: 90 });
    },
    /** 별 모양 코가 더듬고 넓은 앞발이 긁어 판다 */
    digs(_f, k, kind) {
      const { x, y, z } = front();
      const s = k % 2 ? -1 : 1;
      const px = x + s * z * 0.13;
      shade(px, y, z * 1.3, z * 1.1, { ms: 480, a: 0.75, hue: PIT });
      put('foe', coat(kind), { n: 1, x: px, y, w: z * 1.25, h: z * 1.2, flip: s < 0, ms: 460, wipe: 0.22, fade: [0, 0.4], cover: 0.95 });
      put('star', REDOCHRE, { x: px, y: y - z * 0.08, w: z * 0.62, h: z * 0.62, ms: 380, spin: s * 160, grow: [0.3, 1.1], fade: [0, 0.5], cover: 0.95 });
      put('fangs', EARTH, { x: px, y: view().floor * 0.98, foot: 0.96, w: z * 1.4, h: z * 0.42, ms: 520, wait: 50, wipe: 0.4, flip: s < 0, fade: [0, 0.4], cover: 1 });
      scree(20, [GRAVEL, FLINTY], EARTH, px, y + z * 0.3, { dir: -90, wide: 150, fast: [420, 1400], g: 1700, wait: 50 });
      puff(EARTH, px, y + z * 0.3, z * 0.7, { wait: 60, vx: s * 120 });
    },
    /** 돌 부리가 맞물린다 */
    beaks(_f, k, kind) {
      const { x, y, z } = front();
      const s = k % 2 ? -1 : 1;
      const px = x + s * z * 0.14;
      shade(px, y, z * 1.2, z, { ms: 440, a: 0.75, hue: PIT });
      put('foe', coat(kind), { n: 0, x: px, y, w: z * 0.98, h: z * 0.95, turn: s * -12, ms: 420, grow: [1.45, 0.9], fade: [0, 0.4], cover: 1 });
      rift(BONES, px, y, z * 0.85, { wait: 70, ms: 380 });
      scree(18, [GRAVEL, FLINTY], coat(kind), px, y, { fast: [360, 1200], wait: 70, big: [28, 74] });
    },
    /** 종유석을 인 등딱지가 통째로 들이받는다 */
    bulwark(_f, _k, kind) {
      const { x, y, z } = front();
      const { floor } = view();
      const hue = coat(kind);
      shade(x, floor * 0.55, z * 2, z * 1.8, { ms: 860, a: 0.85, hue: PIT });
      put('foe', hue, { n: 2, x, y: floor * 0.52, w: z * 1.8, h: z * 1.8, ms: 620, grow: [1.4, 1.02], fade: [0, 0.35], cover: 1 });
      for (let i = 0; i < 3; i++) put('stalac', i % 2 ? hue : BONES, { x: x + (i - 1) * z * 0.62, y: floor * 0.02, foot: 0.02, w: z * 0.85, h: floor * (0.6 + (i % 2) * 0.16), ms: 620, wait: 60 + i * 46, grow: [0.75, 1.05], fade: [0, 0.35], cover: 1 });
      rift(BONES, x, y, z * 1.6, { wait: 70, ms: 620 });
      pound(EARTH, x, z * 1.05, 80);
      scree(34, [GRAVEL, FLINTY], hue, x, y, { fast: [600, 1800], wait: 80, big: [34, 96] });
    },
    /** 빛나는 실이 달라붙는다 */
    snags(from, k, kind) {
      const { x, y, z } = front();
      const s = k % 2 ? -1 : 1;
      shade(x, y, z * 1.4, z * 1.3, { ms: 560, a: 0.75, hue: PIT });
      for (let i = 0; i < 6; i++) line(i % 2 ? AMBERY : BONES, from.x + (i - 2.5) * 18, from.y, x + (i - 2.5) * z * 0.17, y + z * (0.3 - Math.abs(i - 2.5) * 0.06), 26, { wait: i * 18, ms: 420, wipe: 0.26 });
      put('strands', coat(kind), { x: x + s * z * 0.06, y: y + z * 0.02, w: z * 1.4, h: z * 1.35, ms: 620, wait: 70, grow: [0.9, 1.04], fade: [0.05, 0.4], cover: 0.8 });
      sound(AMBERY, x, y + z * 0.12, z * 0.8, { wait: 110, ms: 380, a: 0.7 });
      spray(18, [BEAD, DROP], AMBERY, x, y, { fast: [160, 700], g: 900, wait: 110, big: [16, 40] });
    },
    /** 두 뿔이 아래에서 치켜든다 */
    horns(_f, k, kind) {
      const { x, y, z } = front();
      const s = k % 2 ? -1 : 1;
      shade(x, y, z * 1.4, z * 1.2, { ms: 500, a: 0.75, hue: PIT });
      for (const q of [-1, 1]) reach('tusk', q === s ? BONES : coat(kind), [x + q * z * 0.75, y + z * 0.62], [x + q * z * 0.12, y - z * 0.34], z * 0.42, { bow: q * z * 0.34, wait: q === s ? 0 : 34, ms: 460 });
      rift(REDOCHRE, x, y - z * 0.06, z * 0.95, { wait: 90 });
      puff(REDOCHRE, x, y, z * 0.8, { wait: 90 });
      scree(18, [PAINTED, GRAVEL], coat(kind), x, y, { dir: -90, wide: 170, fast: [380, 1300], wait: 90 });
    },
    /** 벽화의 소 떼가 함께 달려든다 */
    stampede(_f, _k, kind) {
      const { W, floor } = view();
      const { x, y, z } = front();
      shade(x, floor * 0.55, W * 1.1, floor * 1.05, { ms: 900, a: 0.85, hue: PIT });
      for (let i = 0; i < 4; i++) {
        const q = i - 1.5;
        for (const p of [-1, 1]) reach('tusk', i % 2 ? CHAR : REDOCHRE, [x + q * z * 0.5 + p * z * 0.5, y + z * 0.2], [x + q * z * 0.42 + p * z * 0.08, y - z * 0.4], z * 0.3, { bow: p * z * 0.24, wait: i * 34, ms: 380 });
      }
      for (const p of [-1, 1]) reach('tusk', BONES, [x + p * z * 1.05, y + z * 0.7], [x + p * z * 0.14, y - z * 0.42], z * 0.62, { bow: p * z * 0.46, wait: 110, ms: 560 });
      rift(REDOCHRE, x, y, z * 1.7, { wait: 170, ms: 640 });
      pound(coat(kind), x, z * 1.4, 170);
      for (let i = 0; i < 4; i++) puff(i % 2 ? REDOCHRE : EARTH, x + (i - 1.5) * z * 0.5, y + z * 0.25, z * 0.9, { wait: 170 + i * 20, vx: (i - 1.5) * 170, ms: 860 });
      scree(34, [PAINTED, GRAVEL, FLINTY], coat(kind), x, y, { fast: [560, 1800], wait: 170, big: [34, 92] });
    },
    /** 젖은 진흙 주먹 */
    clayfist(_f, k, kind) {
      const { x, y, z } = front();
      const s = k % 2 ? -1 : 1;
      const px = x + s * z * 0.14;
      shade(px, y, z * 1.4, z * 1.3, { ms: 500, a: 0.75, hue: PIT });
      put('foe', coat(kind), { n: 2, x: px, y: y + z * 0.04, w: z * 1.25, h: z * 1.3, turn: s * -10, ms: 480, grow: [1.3, 1], fade: [0, 0.4], cover: 1 });
      put('splash', EARTH, { x: px, y: y + z * 0.1, w: z * 1.35, h: z * 1.1, ms: 520, wait: 60, flip: s < 0, fade: [0, 0.35], cover: 1 });
      sound(REDOCHRE, px, y, z, { wait: 60, ms: 420 });
      spray(16, [SPLAT, BEAD], coat(kind), px, y, { fast: [320, 1100], g: 1500, wait: 60, big: [26, 70], cover: 1 });
      pound(EARTH, px, z * 0.8, 90);
    },
    /** 횃불이 불의 호를 긋는다 */
    torchswing(_f, k) {
      const { x, y, z } = front();
      const s = k % 2 ? -1 : 1;
      shade(x, y, z * 1.4, z * 1.2, { ms: 520, a: 0.75, hue: PIT });
      put('torch', AMBERY, { x: x - s * z * 0.04, y: y + z * 0.1, w: z * 1.45, h: z * 1.2, flip: s < 0, turn: s * -16, spin: s * 60, ms: 500, wipe: 0.24, fade: [0, 0.35], cover: 0.9 });
      arc(2, REDOCHRE, x, y, z * 1.5, s * -26, { flip: s < 0, tall: 0.3, wait: 30, bare: true });
      scree(16, FLAMELET, AMBERY, x, y, { dir: s > 0 ? -40 : -140, wide: 110, fast: [320, 1100], g: -120, wait: 40, big: [22, 56] });
      smoke(CHAR, x, y - z * 0.2, z * 0.8, { wait: 120, ms: 760, vy: -150, a: 0.6, cover: 1 });
    },
    /** 읊는 소리가 고리로 밀려온다 */
    chant(from, _k, kind) {
      const { x, y, z } = front();
      shade(x, y, z * 1.4, z * 1.3, { ms: 640, a: 0.75, hue: PIT });
      for (let i = 0; i < 5; i++) put('sounding', i % 2 ? coat(kind) : REDOCHRE, { x: from.x, y: from.y - from.h * 0.2, to: [x, y + z * 0.05], pull: true, w: z * (1.25 - i * 0.12), h: z * (1.1 - i * 0.12), ms: 300, wait: i * 44, turn: i * 40, grow: [0.12, 1], fade: [0.05, 0.12], cover: 0.85 });
      rift(coat(kind), x, y + z * 0.05, z * 0.95, { wait: 260 });
      sound(REDOCHRE, x, y + z * 0.05, z * 0.9, { wait: 270, ms: 340 });
      scree(18, [RINGLET, PAINTED, GRAVEL], coat(kind), x, y, { fast: [300, 1150], wait: 260 });
    },
    /** 긴 송곳니 한 쌍이 내리찍는다 */
    sabers(_f, k, kind) {
      const { x, y, z } = front();
      const s = k % 2 ? -1 : 1;
      const px = x + (k % 3 - 1) * z * 0.18;
      shade(px, y, z * 1.3, z * 1.2, { ms: 480, a: 0.78, hue: PIT });
      for (const q of [-1, 1]) reach('tusk', BONES, [px + q * z * 0.3, y - z * 0.72], [px + q * z * 0.13, y + z * 0.34], z * 0.36, { bow: q * z * -0.16, ms: 400, wipe: 0.2, wait: q === s ? 0 : 20 });
      put('foe', coat(kind), { n: 1, x: px, y, w: z * 1.15, h: z * 1.1, flip: s < 0, ms: 420, wipe: 0.22, wait: 40, fade: [0, 0.4], cover: 0.95 });
      rift(REDOCHRE, px, y + z * 0.22, z * 0.75, { wait: 70, ms: 360 });
      puff(REDOCHRE, px, y + z * 0.2, z * 0.6, { wait: 70 });
      scree(16, [PAINTED, FLINTY], coat(kind), px, y + z * 0.1, { fast: [380, 1300], wait: 70 });
    },
    /** 온몸으로 덮쳐 문다 */
    saberleap(_f, _k, kind) {
      const { x, y, z } = front();
      const { floor } = view();
      shade(x, floor * 0.55, z * 2, z * 1.8, { ms: 860, a: 0.88, hue: PIT });
      for (const q of [-1, 1]) reach('tusk', BONES, [x + q * z * 0.62, y - z], [x + q * z * 0.2, y + z * 0.5], z * 0.62, { bow: q * z * -0.26, ms: 600, wipe: 0.2 });
      put('foe', BONES, { n: 0, x, y, w: z * 1.5, h: z * 1.35, ms: 520, wait: 60, grow: [1.5, 0.95], fade: [0, 0.4], cover: 1 });
      for (const q of [-1, 1]) put('foe', coat(kind), { n: 1, x: x + q * z * 0.42, y: y + z * 0.06, w: z * 1.1, h: z * 1.3, flip: q < 0, ms: 500, wait: 90, wipe: 0.24, fade: [0, 0.4], cover: 0.95 });
      rift(REDOCHRE, x, y + z * 0.1, z * 1.6, { wait: 110, ms: 620 });
      pound(coat(kind), x, z * 1.3, 120);
      for (const q of [-1, 1]) puff(REDOCHRE, x + q * z * 0.35, y + z * 0.2, z, { wait: 120, vx: q * 160, ms: 820 });
      scree(32, [PAINTED, FLINTY, GRAVEL], coat(kind), x, y, { fast: [560, 1800], wait: 110, big: [32, 90] });
    },
    /** 벽의 그림자 손이 창을 던진다 */
    wallspear(from, k) {
      const { x, y, z } = front();
      const s = k % 2 ? -1 : 1;
      const at: Spot = [x + s * z * 0.14, y + z * 0.14];
      shade(at[0], at[1], z * 1.4, z * 1.2, { ms: 520, a: 0.85, hue: PIT });
      const d = Math.hypot(at[0] - from.x, at[1] - from.y);
      const far: Spot = [from.x + (at[0] - from.x) * 0.6, from.y + (at[1] - from.y) * 0.6];
      cast1(CHAR, [from.x - 22, from.y - 16], [far[0] - 26, far[1] - 18], Math.max(z * 1.6, d), { ms: 320 });
      cast1(BONES, [from.x, from.y], far, Math.max(z * 1.5, d));
      rift(REDOCHRE, ...at, z * 0.95, { wait: 110 });
      sound(AMBERY, ...at, z * 0.7, { wait: 110, ms: 340, a: 0.75 });
      scree(18, [FLINTY, GRAVEL], BONES, ...at, { fast: [420, 1400], wait: 110 });
    },
    /** 벽을 가득 채운 큰 그림자의 창 */
    greatspear(from) {
      const { W, floor } = view();
      const { x, y, z } = front();
      const at: Spot = [x + z * 0.06, y + z * 0.18];
      shade(W / 2, floor * 0.5, W * 1.2, floor * 1.15, { ms: 960, a: 0.92, hue: PIT });
      for (const q of [-1, 1]) cast1(CHAR, [from.x + q * z * 0.4, from.y - z * 0.4], [at[0] + q * z * 0.36, at[1] + z * 0.1], Math.max(W * 0.9, z * 1.7), { ms: 340, wait: 20 + (q + 1) * 30 });
      cast1(BONES, [from.x, from.y - 20], [from.x + (at[0] - from.x) * 0.66, from.y + (at[1] - from.y) * 0.66], Math.max(W * 1.1, z * 2.3), { ms: 380 });
      rift(REDOCHRE, ...at, z * 1.8, { wait: 140, ms: 680 });
      sound(AMBERY, ...at, z * 1.35, { wait: 140, ms: 460 });
      sound(BONES, ...at, z * 1.9, { wait: 190, ms: 520, a: 0.6 });
      pound(CHAR, x, z * 1.4, 160);
      scree(36, [FLINTY, GRAVEL, PAINTED], BONES, ...at, { fast: [600, 1900], wait: 140, big: [32, 92] });
    },
    /** 두 엄니가 양쪽에서 떠받는다 */
    tusks(_f, k, kind) {
      const { x, y, z } = front();
      const s = k % 2 ? -1 : 1;
      shade(x, y, z * 1.6, z * 1.4, { ms: 560, a: 0.8, hue: PIT });
      reach('tusk', BONES, [x - s * z * 1.05, y + z * 0.5], [x + s * z * 0.55, y - z * 0.36], z * 0.7, { bow: s * z * 0.42, ms: 520, wipe: 0.26 });
      reach('tusk', coat(kind), [x + s * z * 0.95, y + z * 0.56], [x - s * z * 0.1, y - z * 0.1], z * 0.5, { bow: -s * z * 0.3, ms: 460, wait: 50 });
      arc(2, REDOCHRE, x, y, z * 1.7, s * -30, { flip: s < 0, tall: 0.3, wait: 50, bare: true });
      rift(BONES, x + s * z * 0.1, y - z * 0.04, z * 1.15, { wait: 100, ms: 460 });
      pound(EARTH, x, z, 120);
      scree(24, [GRAVEL, PAINTED, FLINTY], coat(kind), x, y, { dir: -90, wide: 200, fast: [460, 1600], wait: 100, big: [30, 84] });
    },
    /** 가까이 온 몸이 화면을 덮친다 */
    trample(_f, _k, kind) {
      const { W, floor } = view();
      const { x, y, z } = front();
      shade(W / 2, floor * 0.5, W * 1.25, floor * 1.2, { ms: 900, a: 0.7, hue: PIT });
      rift(REDOCHRE, x, floor * 0.8, z * 1.5, { wait: 110, ms: 640, flat: 0.6 });
      rift(BONES, x, floor * 0.94, W * 1.5, { wait: 90, ms: 820, flat: 0.24 });
      for (let i = 0; i < 6; i++) smoke(EARTH, W * (0.04 + i * 0.185), floor * 0.86, z * 0.62, { wait: 90 + i * 14, vx: (i - 2.5) * 110, vy: -90, ms: 1000, cover: 0.95 });
      scree(46, [GRAVEL, FLINTY, PAINTED], coat(kind), x, y + z * 0.1, { fast: [700, 2100], wait: 80, big: [36, 108], ms: [520, 980] });
    },
  } satisfies Record<string, Swoop>;
  /** 천장에서 떨어지는 돌가루와 부스러기 */
  function sift(n: number, wait: number) {
    const { W, floor } = view();
    for (let i = 0; i < 5; i++) smoke(EARTH, W * (0.06 + i * 0.22), -20, Math.min(W, floor) * 0.34, { wait: wait + i * 34, ms: 1100, vy: floor * 0.42, a: 0.5, cover: 0.8 });
    for (let i = 0; i < n; i++) put('scree', i % 3 ? EARTH : BONES, { n: one([GRAVEL, FLINTY]), x: rnd(0, 1) * W, y: rnd(-0.12, 0) * floor, w: rnd(12, 40), ms: rnd(620, 1000), wait: wait + rnd(0, 260), vx: rnd(-30, 30), vy: rnd(120, 460), g: 1300, turn: rnd(0, 360), spin: rnd(-260, 260), fade: [0.02, 0.2], cover: 1 });
  }
  const caveall = {
    /** 긴 앞다리가 바닥을 훑는다 */
    feelsweep(from, _k, kind) {
      const { W, floor } = view();
      shade(W / 2, floor * 0.7, W * 1.1, floor * 0.8, { ms: 760, a: 0.75, hue: PIT });
      for (let i = 0; i < 6; i++) {
        const s = i % 2 ? -1 : 1;
        reach('feeler', [coat(kind), BONES, REDOCHRE][i % 3], [from.x - s * W * 0.1, from.y - from.h * 0.1], [W / 2 + s * W * 0.62, floor * (0.62 + i * 0.07)], floor * 0.17, { wait: i * 46, ms: 540, bow: s * floor * 0.3, wipe: 0.34 });
      }
      for (let i = 0; i < 5; i++) {
        const x = W * (0.1 + i * 0.2);
        rift(BONES, x, floor * 0.93, W * 0.34, { wait: 120 + i * 34, flat: 0.4 });
        scree(6, [FLINTY, GRAVEL], coat(kind), x, floor * 0.9, { dir: -90, wide: 110, fast: [400, 1200], g: 1700, wait: 130 + i * 34 });
      }
    },
    /** 빛나는 실의 장막이 통째로 내려앉는다 */
    glowfall(from, _k, kind) {
      const { W, floor } = view();
      shade(W / 2, floor * 0.55, W * 1.1, floor, { ms: 900, a: 0.75, hue: PIT });
      const n = Math.max(3, Math.round(W / 260));
      for (let i = 0; i < n; i++) put('strands', i % 2 ? AMBERY : coat(kind), { x: W * ((i + 0.5) / n), y: -10, foot: 0.02, w: row((W / n) * 1.35), h: floor * rnd(0.9, 1.08), ms: 820, wait: i * 40, grow: [0.72, 1.04], fade: [0.05, 0.4], cover: 0.8 });
      sound(AMBERY, from.x, from.y, W * 0.7, { ms: 560, a: 0.6 });
      for (let i = 0; i < 26; i++) put('bits', AMBERY, { n: i % 2 ? BEAD : DROP, x: rnd(0.02, 0.98) * W, y: rnd(-0.1, 0.4) * floor, w: rnd(16, 40), ms: rnd(420, 760), wait: 100 + rnd(0, 260), vy: rnd(300, 760), g: 900, fade: [0.05, 0.3], cover: 0.9 });
    },
    /** 불씨가 바닥을 따라 번진다 */
    torchsea(from) {
      const { W, floor } = view();
      shade(W / 2, floor * 0.7, W * 1.1, floor * 0.85, { ms: 860, a: 0.78, hue: PIT });
      put('torch', AMBERY, { x: from.x, y: from.y, w: from.h * 1.3, h: from.h, ms: 460, wipe: 0.3, spin: 90, fade: [0, 0.4], cover: 0.9 });
      const n = Math.max(4, Math.round(W / 190));
      for (let i = 0; i < n; i++) {
        const x = W * ((i + 0.5) / n);
        const late = 70 + (Math.abs(x - from.x) / W) * 240;
        fire(i % 2 ? AMBERY : REDOCHRE, x, floor + 12, row((W / n) * 1.9), floor * rnd(0.34, 0.5), { wait: late, ms: 620 });
        scree(5, FLAMELET, AMBERY, x, floor * 0.85, { dir: -90, wide: 80, fast: [260, 860], g: -160, wait: late, big: [20, 48] });
        smoke(CHAR, x, floor * 0.6, row((W / n) * 1.3), { wait: late + 180, ms: 800, vy: -160, a: 0.55, cover: 1 });
      }
    },
    /** 큰 그림자가 벽에서 내려와 덮는다 */
    shadowfall(from) {
      const { W, floor } = view();
      for (let i = 0; i < 4; i++) put('smoke', PIT, { n: 3, x: W * (0.12 + i * 0.25), y: from.y, to: [W * (0.12 + i * 0.25), floor * 0.78], pull: true, w: W * 0.5 + 120, h: floor * 0.95, ms: 760, wait: i * 30, grow: [0.6, 1.15], fade: [0.08, 0.4], a: 0.92, cover: 1 });
      for (let i = 0; i < 5; i++) {
        const x = W * (0.1 + i * 0.2);
        cast1(i % 2 ? CHAR : BONES, [from.x, from.y - 30], [x, floor * 0.86], Math.min(W * 0.6, floor * 0.7), { wait: 60 + i * 44, ms: 260 });
        rift(REDOCHRE, x, floor * 0.93, W * 0.32, { wait: 290 + i * 44, flat: 0.42 });
        scree(6, [FLINTY, GRAVEL], BONES, x, floor * 0.9, { dir: -90, wide: 110, fast: [420, 1200], g: 1700, wait: 290 + i * 44 });
      }
    },
    /** 발 구르기: 땅이 꺼지고 천장에서 돌가루가 떨어진다 */
    stomps() {
      const { W, floor } = view();
      const { x, z } = front();
      const y = floor * 0.92;
      shade(W / 2, floor * 0.72, W * 1.2, floor * 0.8, { ms: 1000, a: 0.72, hue: PIT });
      // 되풀이는 멀리서 온다: 발은 보이지 않고 땅울림만 지나간다
      if (!past) shade(x, floor * 0.42, floor * 1.25, floor * 1.25, { ms: 560, a: 0.96, hue: PIT });
      if (!past) put('sole', PAD, { x, y: floor * 0.97, foot: 0.9, w: floor * 1.08, h: floor * 1.08, ms: 520, grow: [1.12, 1], fade: [0, 0.4], cover: 1 });
      rift(AMBERY, x, y, W * 1.35, { ms: 900, flat: 0.26, wait: 40 });
      rift(CHAR, x, y + 8, W * 1.1, { ms: 1000, flat: 0.3, wait: 50 });
      for (let i = 0; i < 3; i++) sound(i % 2 ? CHAR : EARTH, x, y, W * (1 + i * 0.35), { h: floor * (0.24 + i * 0.08), wait: 40 + i * 90, ms: 720, a: 0.85 });
      for (let i = 0; i < 6; i++) smoke(EARTH, W * (0.05 + i * 0.18), floor * 0.88, z * 0.5, { wait: 60 + Math.abs(i - 2.5) * 40, ms: 1050, vx: (i - 2.5) * 90, vy: -80, cover: 0.9 });
      scree(30, [GRAVEL, FLINTY], EARTH, x, y - 10, { dir: -90, wide: 165, fast: [500, 1600], g: 1900, wait: 40, big: [28, 84] });
      sift(30, 120);
    },
  } satisfies Record<string, Swoop>;
  /** 메아리와 벽화의 짐승 */
  const echoing = {
    /** 벽에서 온 고리가 맞을 곳으로 좁혀 든다. ms는 닿는 때 */
    closing(b: Box, ms: number, ours: boolean) {
      const { W, floor } = view();
      const far = Math.max(W, floor) * (ours ? 0.9 : 1.35);
      const near = Math.max(b.w, b.h) * (ours ? 1.1 : 0.5);
      for (let i = 0; i < 4; i++) sound(i % 2 ? ECHOED : BONES, b.x, b.y, far, { wait: i * 34, ms: ms - i * 22, a: 0.85 - i * 0.12, grow: [1, near / far], fade: [0.3, 0.06] });
    },
    /** 그 기술이 흙빛 그림자로 한 번 더 */
    replay(id: string, b: Box, n: number, dies: boolean) {
      const s = size(b);
      shade(b.x, b.y, s * 1.35, s * 1.25, { ms: 420, a: 0.5, hue: PIT });
      dense = 0.6;
      shadowed1(() => (hits[id] ?? hits.cut)(b, n, true));
      dense = 1;
      sound(AMBERY, b.x, b.y, s * 0.95, { ms: 360, a: 0.8 });
      rift(ECHOED, b.x, b.y, s * (dies ? 1.2 : 0.85), { ms: 420 });
      scree(12, [RINGLET, PAINTED, GRAVEL], ECHOED, b.x, b.y, { fast: [260, 1000], big: [18, 50] });
    },
    /** 방패와 회복과 힘도 흙빛으로 한 번 더 */
    rehelp(id: string, t: Box[]) {
      shadowed1(() => helps[id]?.(t));
      for (const b of t) {
        const w = Math.max(b.w, b.h);
        sound(AMBERY, b.x, b.y, w * 1.5, { ms: 420, a: 0.8, grow: [0.5, 1.1] });
        drift(7, [RINGLET, PUFF], ECHOED, b, { art: 'scree', vy: [-160, -50], late: 120, big: [18, 42] });
      }
    },
    /** 돌조각과 붉은 황토 가루가 떨어진다 */
    flaked(b: Box, deep: boolean) {
      const x = b.x + rnd(-0.16, 0.16) * b.w;
      const y = b.y + rnd(-0.16, 0.12) * b.h;
      const s = size(b);
      for (let i = 0; i < (deep ? 3 : 2); i++) puff(REDOCHRE, x + rnd(-0.12, 0.12) * s, y + rnd(-0.05, 0.12) * s, s * rnd(0.3, 0.44), { wait: i * 24, vy: rnd(20, 90), vx: rnd(-90, 90), ms: 760 });
      scree(deep ? 18 : 11, [PAINTED, GRAVEL], REDOCHRE, x, y, { dir: -90, wide: 230, fast: [200, 860], g: 1900, big: [32, 82], ms: [520, 940] });
    },
    /** 갈라지는 조각의 가장자리에서 떨어져 나가는 작은 돌 */
    chipped(x: number, y: number, w: number, wait: number) {
      scree(3, [PAINTED, GRAVEL, FLINTY], EARTH, x, y, { dir: 90, wide: 200, fast: [40, 260], g: 1500, wait, big: [w * 0.022, w * 0.06], ms: [620, 1050], from: w * 0.02 });
    },
    /** 그림이 벽에서 떨어지듯 무너진 자리에 물감 가루가 남는다 */
    crumbled(b: Box, lord: boolean) {
      const s = Math.max(size(b), b.w * 0.7);
      const y = footOf(b);
      shade(b.x, b.y, s * 1.5, s * 1.4, { ms: 620, a: 0.6, hue: PIT });
      for (let i = 0; i < (lord ? 12 : 7); i++) puff(i % 3 ? REDOCHRE : EARTH, b.x + rnd(-0.45, 0.45) * b.w, y - rnd(0, 0.35) * b.h, s * rnd(0.42, 0.7), { wait: (lord ? 900 : 560) + rnd(0, 300), ms: lord ? 1700 : 1300, vx: rnd(-70, 70), vy: rnd(-46, -8), a: 0.8 });
      for (let i = 0; i < 4; i++) scree(lord ? 7 : 4, [PAINTED, GRAVEL], i % 3 ? EARTH : REDOCHRE, b.x + rnd(-0.34, 0.34) * b.w, b.y + rnd(-0.3, 0.26) * b.h, { fast: [120, lord ? 900 : 640], g: 1700, wait: i * (lord ? 90 : 50), big: [38, lord ? 120 : 84], ms: [620, 1200], from: s * rnd(0.02, 0.1) });
      drift(lord ? 26 : 12, PAINTED, EARTH, { ...b, h: b.h * 0.5 }, { art: 'scree', vy: [80, 260], g: 900, late: 260, big: [18, 46], ms: [620, 1050], spin: 200 });
    },
    /** 군주의 몸에 금이 번지는 한 번 */
    splits(b: Box, k: number) {
      const s = size(b);
      const x = b.x + [-0.2, 0.18, 0.02, 0.3][k % 4] * b.w;
      const y = b.y + [-0.14, 0.02, 0.24, -0.2][k % 4] * b.h;
      puff(REDOCHRE, x, y, s * 0.6, { vy: 40 });
      scree(16, [PAINTED, GRAVEL], REDOCHRE, x, y, { fast: [260, 1100], g: 1900, big: [36, 104] });
    },
    /** 빛이 꺼지고 돌이 무너진다 */
    lordCrumbled(b: Box) {
      const { W, floor } = view();
      const f = full();
      const y = footOf(b);
      for (let i = 0; i < 3; i++) sound(EARTH, b.x, y, W * (1 + i * 0.3), { h: floor * 0.36, wait: 760 + i * 110, ms: 860, a: 0.7 });
      for (let i = 0; i < 6; i++) smoke(EARTH, W * (0.05 + i * 0.18), floor * 0.88, f * 0.32, { wait: 780 + i * 34, ms: 1400, a: 0.75, cover: 0.95, vy: -90 });
      echoing.crumbled(b, true);
      sift(26, 160);
    },
  };

  // ── 물이 누르는 곳의 적(art.ts abyss) ──
  const brine = (n: number, bit: number | readonly number[], hue: Hue, x: number, y: number, o: Parameters<typeof spray>[5] = {}) => spray(n, bit, hue, x, y, { art: 'brine', big: [22, 56], ms: [420, 860], g: 700, cover: 0.9, ...o });
  /** 물에 번지는 옥빛: 테나 눈금이 없는 빛 덩이 */
  const glow = (hue: Hue, o: { x: number; y: number; w: number; ms: number; wait?: number; grow?: [number, number]; fade?: [number, number]; a?: number }) => {
    put('smoke', hue, { n: 3, ...o, h: o.w * 0.94, turn: rnd(0, 360), a: (o.a ?? 1) * 0.8, cover: 0.25 });
    put('star', hue, { ...o, w: o.w * 0.8, h: o.w * 0.8, turn: rnd(0, 90), a: (o.a ?? 1) * 0.7 });
  };
  /** 떠오르는 물방울 */
  const bubbles = (n: number, b: Box, o: { wait?: number; late?: number; big?: [number, number]; vy?: [number, number]; ms?: [number, number]; a?: number } = {}) => drift(n, [AIR, AIR, FROTH], FOAM, b, { art: 'brine', vy: [-300, -90], vx: [-34, 34], big: [16, 46], ms: [620, 1200], late: 240, a: 0.85, spin: 20, fade: [0.12, 0.4], ...o });
  /** 바닥에서 이는 흙탕 */
  const silt = (x: number, y: number, w: number, o: { wait?: number; ms?: number; vx?: number; a?: number; h?: number; hue?: Hue } = {}) => put('silt', o.hue ?? SILT, { x, y, foot: 0.92, w, h: o.h ?? w * 0.6, flip: Math.random() < 0.5, ms: o.ms ?? 900, wait: o.wait, vx: o.vx ?? 0, vy: -14, a: o.a ?? 0.85, grow: [0.5, 1.15], fade: [0.04, 0.6], cover: 0.95 });
  /** 물살 한 가닥이 a에서 b로 흐른다 */
  const flow = (hue: Hue, a: Spot, b: Spot, w: number, o: { wait?: number; ms?: number; wipe?: number; bow?: number; a?: number; art?: 'gust' | 'current' | 'ribbons' | 'tentacle' | 'thrust' | 'tongue' | 'chainlash' | 'decree' | 'batstream' | 'cloth' | 'skein' | 'foil' | 'beetles' | 'sandlash' | 'bandage' | 'stonespear' | 'edge' | 'draft' | 'jets' | 'soot' | 'firegust' | 'ashgust' | 'basaltblade'; cover?: number } = {}) => {
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
    const d = Math.hypot(dx, dy) || 1;
    // 나란히 흐르는 가닥이 한 모양으로 겹쳐 보이지 않게 굽이를 저마다 달리한다
    const [turn0, bend, sway] = [rnd(0, 6.3), rnd(4.4, 8), rnd(0.03, 0.09) * w];
    put(o.art ?? 'gust', hue, { flip: Math.random() < 0.5, x: 0, y: 0, w, ms: o.ms ?? 480, wait: o.wait, a: o.a, wipe: o.wipe ?? 0.34, fade: [0, 0.35], cover: o.cover ?? 0.7, path: (u, k) => {
      const s = Math.sin(u * Math.PI) * (o.bow ?? 0) + Math.sin(u * bend + k * 5 + turn0) * sway;
      return [a[0] + dx * u - (dy / d) * s, a[1] + dy * u + (dx / d) * s];
    } });
  };
  /** 다리 하나가 후려친다. 끝이 b를 지나 말린다 */
  const limb = (hue: Hue, a: Spot, b: Spot, w: number, o: { wait?: number; ms?: number; bow?: number; wipe?: number; a?: number } = {}) => {
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
    const d = Math.hypot(dx, dy) || 1;
    put('tentacle', hue, { x: 0, y: 0, w, ms: o.ms ?? 460, wait: o.wait, a: o.a, wipe: o.wipe ?? 0.2, fade: [0, 0.28], cover: 1, path: (u, k) => {
      const s = Math.sin(u * Math.PI * 0.9) * (o.bow ?? 0) * (1 - k * 0.45);
      return [a[0] + dx * u - (dy / d) * s, a[1] + dy * u + (dx / d) * s];
    } });
  };
  /** 맞는 순간 물이 밀려나는 자국: 옥빛은 한 획, 나머지는 물빛 */
  function thud(hue: Hue, x: number, y: number, z: number, wait = 0) {
    put('impact', hue, { x, y, w: z, h: z, ms: 340, wait, turn: rnd(0, 360), grow: [0.6, 1.1], fade: [0, 0.35], cover: 0.85 });
    wave(FOAM, x, y + z * 0.1, z * 1.35, { wait: wait + 20, ms: 480, a: 0.7 });
    brine(9, [AIR, FROTH], FOAM, x, y, { wait, fast: [180, 820], g: -260, drag: 3, big: [18, 52] });
  }
  const abyss = {
    /** 등불이 흔들리고 이빨이 스친다 */
    nibble(_f, k, kind) {
      const { x, y, z } = front();
      const s = k % 2 ? -1 : 1;
      shade(x, y, z * 1.3, z * 1.1, { ms: 460, a: 0.8, hue: TRENCH });
      put('gnash', IVORY, { x: x + s * z * 0.1, y, w: z * 1.0, h: z * 0.92, turn: s * 7, ms: 400, grow: [1.4, 0.86], fade: [0, 0.35], cover: 1 });
      glow(JADE, { x: x - s * z * 0.2, y: y - z * 0.42, w: z * 0.5, ms: 420, grow: [0.5, 1.2], fade: [0, 0.6], a: 0.8 });
      thud(coat(kind), x + s * z * 0.1, y, z * 0.7, 40);
    },
    /** 등불 하나만 보이다가 어둠이 통째로 다문다 */
    lureswallow(_f, _k, kind) {
      const { W, floor } = view();
      const { x, z } = front();
      const y = floor * 0.52;
      shade(x, y, W * 1.3, floor * 1.4, { ms: 860, a: 0.95, hue: TRENCH });
      put('gnash', IVORY, { x, y, w: Math.min(W * 1.2, z * 1.9), h: floor * 1.2, ms: 620, grow: [1.5, 0.8], fade: [0, 0.3], cover: 1 });
      put('gnash', coat(kind), { x, y, w: Math.min(W * 1.3, z * 2.1), h: floor * 1.34, ms: 700, wait: 30, turn: 4, grow: [1.55, 0.86], fade: [0, 0.4], cover: 0.9, a: 0.75 });
      glow(JADE, { x, y, w: z * 0.9, ms: 520, wait: 40, grow: [0.3, 1.3], fade: [0, 0.7] });
      for (const s of [-1, 1]) flow(FOAM, [x + s * W * 0.62, y - floor * 0.2], [x + s * z * 0.1, y + z * 0.1], z * 0.34, { bow: s * z * 0.2, ms: 460 });
      brine(26, [AIR, FROTH], FOAM, x, y, { wait: 60, fast: [320, 1300], g: -320, drag: 2.6, big: [24, 80] });
    },
    /** 겹친 등딱지가 밀어붙인다 */
    platecrush(_f, k, kind) {
      const { floor } = view();
      const { x, y, z } = front();
      const s = k % 2 ? -1 : 1;
      shade(x, y, z * 1.4, z * 1.2, { ms: 520, a: 0.78, hue: TRENCH });
      for (let i = 0; i < 4; i++) put('slash', i % 2 ? IVORY : coat(kind), { n: 2, x: x + s * (i - 1.5) * z * 0.05, y: y - z * 0.36 + i * z * 0.23, w: z * (1.2 - i * 0.08), h: z * 0.34, turn: s * 6, flip: s < 0, ms: 460, wait: i * 22, wipe: 0.24, fade: [0, 0.35], cover: 1 });
      thud(coat(kind), x, y, z * 0.95, 60);
      silt(x, floor * 1.02, z * 1.3, { wait: 60 });
      brine(12, [SHELLY, SILTY], coat(kind), x, y + z * 0.1, { wait: 60, fast: [260, 1000], g: 1100 });
    },
    /** 눈에 보이지 않는 주먹이 물을 때려 터뜨린다 */
    clubs(from, k, kind) {
      const { x, y, z } = front();
      const [ox, oy] = [[-0.24, -0.16], [0.24, 0.02], [-0.12, 0.2], [0.18, -0.24]][k % 4];
      const [px, py] = [x + ox * z, y + oy * z];
      shade(px, py, z * 0.95, z * 0.85, { ms: 340, a: 0.72, hue: TRENCH });
      flow(coat(kind), [from.x + Math.sign(ox) * from.w * 0.2, from.y], [px, py], z * 0.24, { art: 'thrust', ms: 240, wipe: 0.3, cover: 1 });
      put('impact', k % 2 ? IVORY : coat(kind), { x: px, y: py, w: z * 0.62, h: z * 0.62, ms: 300, turn: k * 50, grow: [0.5, 1.12], fade: [0, 0.3], cover: 0.9 });
      put('ring', FOAM, { n: 1, x: px, y: py, w: z * 0.8, h: z * 0.7, ms: 340, grow: [0.25, 1.05], fade: [0, 0.6], a: 0.8, cover: 0.6 });
      brine(8, [AIR, FROTH], FOAM, px, py, { fast: [260, 1000], g: -200, drag: 3 });
    },
    /** 소용돌이 껍데기가 돌며 부딪힌다 */
    shellspin(from, k, kind) {
      const { x, y, z } = front();
      const s = k % 2 ? -1 : 1;
      shade(x, y, z * 1.3, z * 1.2, { ms: 520, a: 0.78, hue: TRENCH });
      flow(FOAM, [from.x, from.y], [x, y], z * 0.3, { bow: s * z * 0.3, ms: 380 });
      for (let i = 0; i < 2; i++) put('whirl', i ? IVORY : coat(kind), { x, y: y + z * 0.04, w: z * (1.15 - i * 0.34), h: z * (1.05 - i * 0.32), turn: i * 120, ms: 520, wait: i * 30, spin: s * 420, grow: [0.6, 1.08], fade: [0, 0.4], cover: 0.9 });
      thud(IVORY, x, y, z * 0.75, 50);
      brine(12, SHELLY, coat(kind), x, y, { wait: 50, fast: [280, 1000], g: 900 });
    },
    /** 긴 가시 몇이 꽂힌다 */
    spikejab(from, k, kind) {
      const { x, y, z } = front();
      shade(x, y, z * 1.2, z * 1.1, { ms: 480, a: 0.75, hue: TRENCH });
      for (let i = 0; i < 7; i++) {
        const q = (i - 3) * 0.13 + (k % 2 ? 0.1 : -0.1);
        line(i % 3 === 1 ? JADE : i % 2 ? IVORY : coat(kind), from.x + q * from.w, from.y, x + q * z * 1.5, y + z * (0.32 - Math.abs(i - 3) * 0.07), i % 3 === 1 ? 26 : 38, { wait: i * 16, ms: 360, wipe: 0.2 });
      }
      thud(coat(kind), x, y + z * 0.1, z * 0.7, 40);
      brine(12, SPINE, IVORY, x, y, { along: true, wait: 40, fast: [320, 1100], g: 300 });
    },
    /** 긴 지느러미 가시가 부채처럼 쓸고 간다 */
    finlash(_f, k, kind) {
      const { x, y, z } = front();
      const s = k % 2 ? -1 : 1;
      shade(x, y, z * 1.3, z * 1.15, { ms: 480, a: 0.76, hue: TRENCH });
      for (let i = 0; i < 6; i++) line(i % 2 ? coat(kind) : CORAL, x - s * z * 0.62, y - z * 0.36, x + s * z * (0.5 - Math.abs(i - 2) * 0.05), y - z * 0.34 + i * z * 0.16, 30, { wait: i * 20, ms: 380, wipe: 0.26 });
      flow(CORAL, [x - s * z * 0.7, y - z * 0.4], [x + s * z * 0.6, y + z * 0.36], z * 0.4, { art: 'ribbons', bow: s * z * 0.3, ms: 460 });
      thud(coat(kind), x + s * z * 0.08, y + z * 0.02, z * 0.66, 50);
      put('smoke', JADEDIM, { x, y, w: z * 0.8, h: z * 0.7, ms: 640, wait: 70, a: 0.5, vy: 30, grow: [0.6, 1.15], fade: [0.05, 0.6], cover: 0.7 });
    },
    /** 빈 갑옷의 창이 물을 뚫고 온다 */
    lanceride(from, k, kind) {
      const { W } = view();
      const { x, y, z } = front();
      const s = k % 2 ? -1 : 1;
      shade(x, y, z * 1.4, z * 1.1, { ms: 520, a: 0.78, hue: TRENCH });
      for (let i = 0; i < 3; i++) flow(i ? coat(kind) : IVORY, [i ? from.x + (i - 1.5) * 80 : from.x, from.y - 20], [x + s * z * 0.1 * i, y + z * (0.16 + i * 0.05)], z * (i ? 0.2 : 0.4), { art: 'thrust', wait: i * 30, ms: 400, wipe: 0.22, cover: 1 });
      flow(FOAM, [x - s * W * 0.5, y + z * 0.3], [x + s * z * 0.5, y - z * 0.1], z * 0.3, { wait: 40, ms: 420 });
      thud(IVORY, x, y + z * 0.12, z * 0.95, 40);
      glow(JADE, { x, y: y + z * 0.12, w: z * 0.42, ms: 360, wait: 40, grow: [0.3, 1.2], fade: [0, 0.7], a: 0.8 });
    },
    /** 녹슨 칼이 물을 가르고 따개비가 튄다 */
    cutlass(_f, k, kind) {
      const { x, y, z } = front();
      const s = k % 2 ? -1 : 1;
      shade(x, y, z * 1.3, z * 1.1, { ms: 480, a: 0.76, hue: TRENCH });
      arc(k % 2 ? 0 : 5, coat(kind), x, y, z * 1.35, s * 34, { flip: s < 0, tall: 0.36, ms: 420, bare: true });
      arc(3, JADEDIM, x + s * z * 0.05, y + z * 0.06, z * 1.2, s * 30, { flip: s < 0, tall: 0.18, wait: 40, ms: 360, bare: true });
      flow(FOAM, [x - s * z * 0.8, y - z * 0.42], [x + s * z * 0.7, y + z * 0.42], z * 0.26, { wait: 50, ms: 460, a: 0.8 });
      brine(14, [TEAR, AIR, FROTH], IVORY, x, y, { dir: s * 40, wide: 120, wait: 40, fast: [280, 1050], g: 500 });
    },
    /** 그물이 덮어 조인다 */
    netthrow(_f, k, kind) {
      const { x, y, z } = front();
      shade(x, y, z * 1.3, z * 1.2, { ms: 560, a: 0.74, hue: TRENCH });
      put('netting', coat(kind), { x, y, w: z * 1.3, h: z * 1.2, turn: k % 2 ? -14 : 12, spin: 24, ms: 620, grow: [1.12, 0.86], fade: [0, 0.35], cover: 1 });
      wave(FOAM, x, y + z * 0.2, z * 1.1, { ms: 460, a: 0.6 });
      brine(12, [AIR, FROTH], FOAM, x, y, { fast: [160, 700], g: -260 });
    },
    /** 물때 낀 등불의 물살이 때린다 */
    tidebolt(from, k, kind) {
      const { x, y, z } = front();
      const s = k % 2 ? -1 : 1;
      shade(x, y, z * 1.3, z * 1.2, { ms: 540, a: 0.76, hue: TRENCH });
      for (let i = 0; i < 3; i++) flow([JADE, coat(kind), DEEPSEA][i], [from.x, from.y - from.h * 0.24], [x + (i - 1) * z * 0.1, y + z * 0.14], z * (0.18 + i * 0.12), { wait: i * 24, bow: s * z * (0.34 - i * 0.24), ms: 420 });
      put('whirl', coat(kind), { x, y: y + z * 0.12, w: z * 0.86, h: z * 0.7, ms: 480, wait: 60, spin: s * 200, grow: [0.5, 1.1], fade: [0, 0.45], cover: 0.85 });
      thud(coat(kind), x, y + z * 0.12, z * 0.66, 60);
    },
    /** 노래 한 줄기가 휘감아 조인다 */
    songlance(from, k, kind) {
      const { x, y, z } = front();
      const s = k % 2 ? -1 : 1;
      shade(x, y, z * 1.4, z * 1.2, { ms: 560, a: 0.76, hue: TRENCH });
      for (let i = 0; i < 3; i++) flow(i === 1 ? JADE : i ? DEEPSEA : coat(kind), [from.x, from.y - from.h * 0.3], [x - s * z * 0.1 * i, y + z * 0.22], z * (0.44 - i * 0.12), { art: 'ribbons', wait: i * 40, bow: s * z * (0.5 - i * 0.36), ms: 520 });
      for (let i = 0; i < 2; i++) put('ring', i ? FOAM : coat(kind), { n: i, x, y: y + z * 0.1, w: z * (0.8 + i * 0.4), h: z * (0.7 + i * 0.34), ms: 460, wait: 70 + i * 60, grow: [1.2, 0.5], fade: [0.1, 0.3], cover: 0.7 });
      thud(coat(kind), x, y + z * 0.1, z * 0.7, 90);
    },
    /** 갈라진 높은 소리가 물을 찢는다 */
    highnote(from, _k, kind) {
      const { W, floor } = view();
      const { x, y, z } = front();
      shade(W / 2, floor * 0.5, W * 1.15, floor * 1.1, { ms: 820, a: 0.86, hue: TRENCH });
      for (let i = 0; i < 4; i++) put('ring', i % 2 ? DEEPSEA : coat(kind), { n: i % 2, x: from.x, y: from.y - from.h * 0.28, w: z * (1.1 + i * 0.5), h: z * (0.95 + i * 0.44), ms: 560, wait: i * 46, grow: [0.2, 1.1], fade: [0, 0.5], cover: 0.8 });
      for (let i = 0; i < 6; i++) {
        const q = (i - 2.5) / 2.5;
        line(i % 3 ? coat(kind) : JADE, from.x, from.y - from.h * 0.28, x + q * z * 0.5, floor * 1.0, i % 3 ? 70 : 44, { wait: i * 20, ms: 420, wipe: 0.18 });
      }
      thud(coat(kind), x, y + z * 0.14, z * 1.15, 50);
      brine(24, [AIR, FROTH, TEAR], FOAM, x, y, { wait: 50, fast: [380, 1400], g: -240, big: [22, 70] });
    },
    /** 갑주를 두른 주둥이가 문다 */
    sharkbite(_f, k, kind) {
      const { x, y, z } = front();
      const s = k % 2 ? -1 : 1;
      const px = x + s * z * 0.12;
      shade(px, y, z * 1.3, z * 1.15, { ms: 460, a: 0.82, hue: TRENCH });
      put('gnash', IVORY, { x: px, y, w: z * 1.2, h: z * 1.1, turn: s * -12, ms: 420, grow: [1.45, 0.82], fade: [0, 0.32], cover: 1 });
      flow(coat(kind), [px - s * z * 0.9, y - z * 0.4], [px + s * z * 0.6, y + z * 0.3], z * 0.4, { ms: 400 });
      thud(coat(kind), px, y, z * 0.8, 50);
      brine(8, TEAR, CORAL, px, y, { along: true, wait: 50, fast: [280, 900], g: 200 });
    },
    /** 갑주가 물기둥을 몰고 들이받는다 */
    sharkram(from, _k, kind) {
      const { W, floor } = view();
      const { x, y, z } = front();
      shade(x, floor * 0.52, W * 1.15, floor * 1.1, { ms: 820, a: 0.86, hue: TRENCH });
      for (let i = 0; i < 10; i++) {
        const q = (i / 10) * Math.PI * 2 + 0.2;
        flow(i % 3 ? DEEPSEA : FOAM, [from.x + Math.cos(q) * z * 0.2, from.y + Math.sin(q) * z * 0.16], [x + Math.cos(q) * W * 0.75, y + Math.sin(q) * floor * 0.8], z * 0.24, { wait: i * 8, ms: 460, wipe: 0.3 });
      }
      for (const s of [-1, 1]) flow(coat(kind), [x + s * W * 0.62, y - z * 0.5], [x - s * z * 0.1, y + z * 0.12], z * 0.62, { art: 'current', bow: s * z * 0.16, ms: 520, wipe: 0.26, cover: 0.9 });
      put('gnash', IVORY, { x, y: y + z * 0.06, w: z * 1.35, h: z * 1.1, ms: 520, wait: 20, grow: [1.4, 0.9], fade: [0, 0.35], cover: 1 });
      thud(IVORY, x, y, z * 1.3, 60);
      for (const s of [-1, 1]) silt(x + s * z * 0.5, floor * 1.03, z * 1.1, { wait: 70, vx: s * 90, ms: 1100 });
      brine(20, [AIR, FROTH], FOAM, x, y, { wait: 60, fast: [420, 1600], g: -160, big: [26, 84] });
      brine(7, SHELLY, IVORY, x, y, { wait: 60, fast: [420, 1400], g: 500, big: [22, 58] });
    },
    /** 다리가 하나씩 좌우 끝에서 후려친다 */
    armlash(_f, k, kind) {
      const { W, floor } = view();
      const { x, y, z } = front();
      const s = k % 2 ? -1 : 1;
      const px = x + s * z * [0.06, 0.1, 0.02, 0.12][k % 4];
      const py = y + z * [0.02, 0.16, -0.1, 0.1][k % 4];
      shade(px, py, z * 1.5, z * 1.25, { ms: 460, a: 0.82, hue: TRENCH });
      limb(coat(kind), [x - s * (W * 0.62 + 60), floor * [0.2, 0.34, 0.08, 0.26][k % 4]], [px + s * z * 0.62, py + z * 0.34], z * 0.62, { ms: 460, bow: -s * z * 0.42, wipe: 0.16 });
      flow(FOAM, [x - s * W * 0.6, floor * 0.14], [px + s * z * 0.5, py + z * 0.4], z * 0.3, { wait: 30, bow: -s * z * 0.5, ms: 420, a: 0.75 });
      thud(coat(kind), px, py + z * 0.08, z * 0.85, 40);
      silt(px, floor * 1.02, z * 0.9, { wait: 60, vx: s * 60, a: 0.7 });
    },
    /** 다리가 내려친 순간: 바닥이 꺼지고 흙탕이 벽처럼 인다 */
    armslam(_f, _k, kind) {
      const { W, floor } = view();
      const { x, z } = front();
      const y = floor * 0.94;
      put('slamarm', coat(kind), { x, y: floor * 1.03, foot: 0.98, w: floor * 1.02, h: floor * 1.2, ms: 620, grow: [1, 1.02], fade: [0, 0.35], cover: 1 });
      put('crack', IVORY, { x, y, w: W * 1.3, h: floor * 0.26, ms: 900, grow: [0.5, 1.05], fade: [0, 0.6], cover: 0.85 });
      put('ring', JADEDIM, { n: 0, x, y, w: W * 1.5, h: floor * 0.42, ms: 720, grow: [0.15, 1.1], fade: [0, 0.6], cover: 0.7 });
      for (const s of [-1, 1])
        for (let i = 0; i < 3; i++) silt(x + s * z * (0.22 + i * 0.34), floor * 1.04, z * (1 - i * 0.14), { wait: 10 + i * 50, h: floor * (0.62 - i * 0.12), vx: s * (110 + i * 60), ms: 1300, a: 0.95 });
      put('crest', FOAM, { x, y: floor, w: W * 1.35, h: floor * 0.4, ms: 720, grow: [0.4, 1.1], fade: [0, 0.55], cover: 0.85 });
      brine(8, SHELLY, IVORY, x, y - 20, { dir: -90, wide: 150, wait: 40, fast: [380, 1300], g: 600, big: [20, 56] });
      brine(26, [AIR, FROTH], FOAM, x, y - 20, { dir: -90, wide: 165, wait: 20, fast: [480, 1700], g: -60, drag: 2.4, big: [26, 96], ms: [620, 1200] });
      bubbles(18, { x, y: floor * 0.8, w: W, h: floor * 0.4 }, { wait: 220, big: [20, 64] });
    },
  } satisfies Record<string, Swoop>;
  const abyssall = {
    /** 가시가 사방으로 흩어진다 */
    spinefield(from, _k, kind) {
      const { W, floor } = view();
      const f = full();
      shade(W / 2, floor * 0.55, W * 1.1, floor, { ms: 760, a: 0.78, hue: TRENCH });
      put('burst', IVORY, { x: from.x, y: from.y, w: f * 0.9, h: f * 0.9, ms: 420, grow: [0.3, 1.15], fade: [0, 0.35], cover: 1 });
      put('burst', coat(kind), { x: from.x, y: from.y, w: f * 1.5, h: f * 1.3, turn: 24, ms: 520, wait: 30, grow: [0.3, 1.1], fade: [0, 0.4], cover: 1 });
      for (let i = 0; i < 11; i++) {
        const tx = W * (0.04 + i * 0.092);
        line(i % 4 === 1 ? JADE : i % 2 ? IVORY : coat(kind), from.x, from.y, tx, floor * (0.98 - (i % 3) * 0.05), i % 4 === 1 ? 22 : 34, { wait: 30 + (i % 5) * 22, ms: 360, wipe: 0.2 });
      }
      brine(30, SPINE, IVORY, from.x, from.y, { along: true, fast: [500, 1700], g: 160, drag: 1.8, big: [34, 84] });
      for (let i = 0; i < 3; i++) silt(W * (0.2 + i * 0.3), floor * 1.03, W * 0.3 + 90, { wait: 120 + i * 30, a: 0.65 });
    },
    /** 큰 그물이 통째로 내려앉는다 */
    netfall(_f, _k, kind) {
      const { W, floor } = view();
      shade(W / 2, floor * 0.55, W * 1.1, floor, { ms: 800, a: 0.72, hue: TRENCH });
      const n = Math.max(1, Math.round(W / 560));
      for (let i = 0; i < n; i++) put('netting', i % 2 ? HEMP : coat(kind), { x: W * ((i + 0.5) / n), y: floor * 0.56, w: row((W / n) * 1.32), h: floor * 1.12, turn: i % 2 ? 9 : -7, ms: 760, grow: [1.12, 0.96], fade: [0, 0.35], cover: 1 });
      for (let i = 0; i < 4; i++) silt(W * (0.12 + i * 0.25), floor * 1.03, W * 0.24 + 80, { wait: 60 + i * 24, a: 0.6 });
      bubbles(18, { x: W / 2, y: floor * 0.6, w: W, h: floor * 0.7 }, { wait: 60 });
    },
    /** 노래가 물결이 되어 모두를 지나간다 */
    lament(from, _k, kind) {
      const { W, floor } = view();
      const f = full();
      const y = from.y - from.h * 0.28;
      shade(W / 2, floor * 0.55, W * 1.1, floor, { ms: 820, a: 0.76, hue: TRENCH });
      for (let i = 0; i < 5; i++) flow(i === 2 ? JADE : i % 2 ? DEEPSEA : coat(kind), [from.x, y], [W * (0.02 + i * 0.24), floor * 1.02], f * (i === 2 ? 0.13 : 0.2), { art: 'ribbons', wait: i * 26, bow: (i - 2) * -W * 0.05, ms: 560 });
      for (let i = 0; i < 3; i++) put('ring', i % 2 ? FOAM : coat(kind), { n: i % 2, x: from.x, y, w: f * (0.9 + i * 0.4), h: f * (0.75 + i * 0.34), ms: 640, wait: i * 70, grow: [0.2, 1.1], fade: [0, 0.6], a: 0.75, cover: 0.7 });
      bubbles(16, { x: W / 2, y: floor * 0.7, w: W, h: floor * 0.6 }, { wait: 60 });
    },
    /** 물살이 화면을 통째로 쓸고 간다 */
    undertow(_f, _k, kind) {
      const { W, floor } = view();
      const f = full();
      shade(W / 2, floor * 0.6, W * 1.2, floor * 1.05, { ms: 900, a: 0.82, hue: TRENCH });
      limb(coat(kind), [-W * 0.16, floor * 0.5], [W * 1.12, floor * 0.92], f * 0.5, { ms: 620, bow: floor * 0.2, wipe: 0.22 });
      for (let i = 0; i < 6; i++) flow(i % 3 === 1 ? JADEDIM : i % 2 ? DEEPSEA : FOAM, [-W * 0.12, floor * (0.36 + i * 0.12)], [W * 1.12, floor * (0.42 + i * 0.11)], f * (i % 2 ? 0.34 : 0.22), { art: i % 2 ? 'current' : 'gust', wait: i * 26, bow: (i % 2 ? -1 : 1) * floor * 0.07, ms: 620, wipe: 0.4 });
      for (let i = 0; i < 5; i++) silt(W * (0.08 + i * 0.22), floor * 1.04, W * 0.24 + 100, { wait: i * 34, vx: 260, ms: 1000, a: 0.8 });
      brine(26, [AIR, FROTH, TEAR], FOAM, W * 0.3, floor * 0.7, { dir: 0, wide: 60, fast: [500, 1700], g: -80, drag: 1.4, big: [22, 70] });
    },
  } satisfies Record<string, Swoop>;
  /** 물이 누르는 곳의 사건들 */
  const deep = {
    /** 수압이 높을수록 때림이 조금 크고 무겁다. k는 0~1 */
    heavier(k: number) {
      heft = 1 + 0.09 * k;
    },
    /** 새 차례: 가장자리의 물이 한 번 조여들고 물방울이 아래로 눌렸다가 되돌아온다. k는 0~1 */
    pressed(k: number) {
      const { W, floor } = view();
      const w = Math.min(W, floor) * (0.34 + k * 0.1);
      // 양옆에서 굵은 붓 획 둘이 안으로 휘며 밀려든다
      for (const s of [-1, 1]) for (let i = 0; i < 2; i++) put('slash', i ? DEEPSEA : FOAM, { n: 0, x: W / 2 + s * (W * 0.5 - w * (0.06 + i * 0.04)), y: floor * (0.5 + i * 0.04), w: floor * (1.02 + i * 0.16), h: w * (0.62 + i * 0.3), turn: -s * 90, flip: s > 0, vx: -s * w * 0.55, drag: 2.4, ms: 560, wait: (1 - i) * 50, wipe: 0.4, fade: [0.04, 0.45], a: i ? 0.9 : 0.5, cover: 0.75, dry: 0.4 });
      const n = Math.round(9 + W / 110);
      for (let i = 0; i < n; i++) {
        const [x, y] = [W * ((i + rnd(0.1, 0.9)) / n), floor * rnd(0.12, 0.72)];
        const drop = floor * rnd(0.07, 0.13) * (0.8 + k * 0.5);
        put('brine', FOAM, { n: AIR, w: rnd(12, 34), ms: 620, wait: rnd(0, 60), fade: [0.15, 0.35], a: 0.8, cover: 0.5, x, y, vy: drop * 6, g: -drop * 19.4 });
      }
    },
    /** 그 적의 둘레에서 물이 아래로 끌려 내려간다 */
    dragged(b: Box) {
      const s = Math.max(size(b), b.w * 0.8);
      const y = footOf(b);
      shade(b.x, b.y + b.h * 0.1, s * 1.8, s * 1.7, { ms: 860, a: 0.7, hue: TRENCH });
      // 굵은 물살이 위에서 아래로 쏟아져 발밑으로 빨려 든다. 옥빛은 가운데 한 획뿐이다
      for (const [i, q] of [-0.86, 0.8, -0.46, 0.42, 0].entries()) flow(i === 4 ? JADE : i % 2 ? FOAM : DEEPSEA, [b.x + q * s * 0.78, b.y - b.h * 0.5 - s * (0.42 - Math.abs(q) * 0.16)], [b.x + q * s * 0.4, y + 22], s * (i === 4 ? 0.3 : 0.44), { art: 'gust', wait: i * 44, bow: q * s * 0.12, ms: 600, wipe: 0.42, a: i % 2 ? 0.75 : 1, cover: 0.85 });
      for (let i = 0; i < 20; i++) put('brine', FOAM, { n: one([AIR, AIR, FROTH]), x: b.x + rnd(-0.72, 0.72) * s, y: b.y - b.h * rnd(0.15, 0.7), to: [b.x + rnd(-0.2, 0.2) * s, y + 10], pull: true, w: rnd(18, 50), ms: rnd(440, 720), wait: rnd(40, 320), fade: [0.12, 0.1], a: 0.95, cover: 0.6 });
      wave(DEEPSEA, b.x, y, s * 1.9, { wait: 480, ms: 560 });
      for (const k of [-1, 1, 0]) silt(b.x + k * s * 0.42, y + 28, s * (k ? 0.95 : 1.2), { wait: 440 + Math.abs(k) * 50, vx: k * 110, ms: 1000, a: 0.85 });
    },
    /** 맞은 몸에서 물방울과 옅은 흙탕이 인다. 바닥에 선 몸은 발밑의 흙도 인다 */
    struck(b: Box, big: boolean, stands: boolean) {
      const s = size(b);
      bubbles(big ? 11 : 6, { x: b.x, y: b.y + b.h * 0.08, w: b.w * 0.6, h: b.h * 0.4 }, { late: 90, big: [16, big ? 62 : 44] });
      put('smoke', SILT, { x: b.x + rnd(-0.1, 0.1) * s, y: b.y + rnd(0, 0.12) * s, w: s * (big ? 0.9 : 0.62), ms: 760, a: 0.5, vy: -20, turn: rnd(0, 360), grow: [0.6, 1.3], fade: [0.04, 0.65], cover: 0.8 });
      if (stands && big) silt(b.x, footOf(b) + 20, s * 1.3, { wait: 40, a: 0.65 });
    },
    /** 쓰러진 몸이 어둠에 잠기며 남기는 물방울. sinks면 흙탕이 인다 */
    drowned(b: Box, sinks: boolean) {
      const s = size(b);
      shade(b.x, b.y, s * 1.7, s * 1.6, { ms: 900, a: 0.62, hue: TRENCH });
      put('impact', FOAM, { x: b.x, y: b.y, w: s * 1.05, h: s * 1.05, ms: 380, turn: rnd(0, 360), grow: [0.6, 1.12], fade: [0, 0.4], cover: 0.75 });
      bubbles(22, { ...b, w: b.w * 0.7, h: b.h * 0.7 }, { late: 420, big: [18, 64], vy: [-420, -120], ms: [800, 1500] });
      if (sinks) for (const k of [-1, 0, 1]) silt(b.x + k * s * 0.36, footOf(b) + 24, s * 0.95, { wait: 300 + Math.abs(k) * 60, vx: k * 60, ms: 1300 });
      else for (let i = 0; i < 3; i++) flow(DEEPSEA, [b.x + (i - 1) * s * 0.34, footOf(b)], [b.x + (i - 1) * s * 0.16, b.y - b.h * 0.8], s * 0.2, { wait: 90 + i * 60, ms: 720, a: 0.7 });
    },
    /** 그물이 날아간다(ms 뒤에 닿는다) */
    thrown(b: Box, ms: number, wideNet: boolean) {
      const { W, floor } = view();
      const { x, y, z } = front();
      const w = wideNet ? Math.min(W * 1.2, floor * 1.3) : z * 1.3;
      put('netting', coat('netcaster'), { x: b.x, y: b.y - b.h * 0.2, to: [x, wideNet ? floor * 0.5 : y], pull: true, bow: wideNet ? 120 : 60, w, h: w * 0.94, ms: ms + 16, spin: 160, grow: [0.14, 1], fade: [0.1, 0.02], cover: 1 });
    },
    /** 노래: 고운 띠가 천천히 번지다가(ms 뒤에) 갈라진다 */
    sung(b: Box, ms: number, big: boolean) {
      const { W, floor } = view();
      const y = b.y - b.h * 0.28;
      const f = full();
      shade(W / 2, floor * 0.5, W * 1.1, floor * 1.05, { ms: ms + 240, a: 0.6, hue: TRENCH });
      for (let i = 0; i < 6; i++) {
        const s = i % 2 ? -1 : 1;
        flow(i % 3 === 2 ? JADEDIM : i % 2 ? DEEPSEA : FOAM, [b.x, y], [W / 2 + s * W * 0.56, floor * (0.14 + i * 0.13)], f * (big ? 0.18 : 0.14), { art: 'ribbons', bow: s * floor * (0.16 - i * 0.03), wait: i * ms * 0.09, ms: ms * 0.86, wipe: 0.62, a: 0.85 });
      }
      for (let i = 0; i < 3; i++) glow(i === 1 ? JADEDIM : FOAM, { x: b.x, y, w: f * (0.42 + i * 0.12), ms: ms * 0.55, wait: i * ms * 0.2, grow: big ? [1.3, 0.4] : [0.4, 1.3], fade: [0.25, 0.5], a: 0.55 });
      bubbles(14, { x: W / 2, y: floor * 0.7, w: W * 0.9, h: floor * 0.5 }, { late: ms * 0.6, vy: [-160, -50] });
    },
    /** 등불만 남고 어두워진다(ms 동안) */
    lured(b: Box, ms: number, at: Spot) {
      const { W, floor } = view();
      shade(W / 2, floor * 0.5, W * 1.25, floor * 1.3, { ms: ms + 260, a: 0.88, hue: TRENCH });
      glow(VENOM, { x: at[0], y: at[1], w: Math.max(120, b.w * 0.5), ms: ms + 40, grow: [0.5, 1.25], fade: [0.2, 0.2], a: 0.95 });
      flare(VENOM, at[0], at[1], Math.max(90, b.w * 0.36), { ms: ms + 40, spin: 30 });
    },
    /** 물살이 한쪽으로 당겨진다(ms 동안) */
    drawnback(ms: number) {
      const { W, floor } = view();
      const f = full();
      for (let i = 0; i < 6; i++) flow(i % 2 ? DEEPSEA : FOAM, [W * 1.1, floor * (0.3 + i * 0.12)], [-W * 0.1, floor * (0.36 + i * 0.11)], f * 0.15, { wait: i * 18, ms, wipe: 0.5, a: 0.55 });
      bubbles(12, { x: W * 0.6, y: floor * 0.6, w: W * 0.8, h: floor * 0.6 }, { late: 80, ms: [360, 620] });
    },
    /** 다리가 화면 위로 솟아 그늘이 덮이고(ms 뒤에) 떨어진다 */
    looming(ms: number) {
      const { W, floor } = view();
      const { x } = front();
      const hue = coat('kraken');
      shade(x, floor * 0.6, W * 1.3, floor * 1.3, { ms: ms + 260, a: 0.8, hue: TRENCH });
      put('smoke', TRENCH, { n: 3, x, y: floor * 0.95, w: W * 1.1, h: floor * 0.5, ms: ms + 80, grow: [0.2, 1.1], fade: [0.2, 0.1], a: 0.95, cover: 1 });
      limb(hue, [x + W * 0.16, -floor * 0.42], [x - W * 0.03, floor * 1.0], floor * 0.62, { ms: ms * 0.52, wait: ms * 0.6, bow: -W * 0.1, wipe: 0.52 });
      for (const [i, q] of [-1.7, 0.9, 1.9, -0.7].entries()) flow(i % 2 ? DEEPSEA : FOAM, [x + q * W * 0.17, -30 - i * 22], [x + q * W * 0.22, floor * (0.8 + (i % 3) * 0.12)], floor * [0.24, 0.13, 0.17, 0.1][i], { wait: ms * 0.58 + i * 22, bow: (i % 2 ? -1 : 1) * W * 0.03, ms: ms * 0.42, wipe: 0.4, a: 0.85 });
      bubbles(12, { x, y: floor * 0.85, w: W * 0.8, h: floor * 0.2 }, { late: ms * 0.5, vy: [-420, -200] });
    },
    /** 다리 하나가 힘을 잃는다 */
    slackened(x: number, y: number, z: number) {
      bubbles(7, { x, y, w: z * 0.5, h: z * 0.4 }, { late: 60, big: [16, 50] });
      put('smoke', SILT, { x, y, w: z * 0.8, ms: 700, a: 0.55, vy: 50, grow: [0.6, 1.2], fade: [0.05, 0.6], cover: 0.8 });
    },
    /** 군주가 골짜기 아래로 가라앉는다(ms 동안) */
    foundered(b: Box, ms: number) {
      const { W, floor } = view();
      const f = full();
      const y = floor * 0.98;
      shade(W / 2, floor * 0.55, W * 1.3, floor * 1.3, { ms, a: 0.72, hue: TRENCH });
      glow(JADE, { x: b.x, y: b.y - b.h * 0.18, w: f * 0.7, ms: 620, grow: [1.2, 0.2], fade: [0.05, 0.3], a: 0.9 });
      for (const [i, q] of [-0.9, 0.84, -0.5, 0.44, 0.02].entries()) flow(i % 2 ? FOAM : DEEPSEA, [b.x + q * W * 0.62, -40 - i * 16], [b.x + q * W * 0.24, y + 20], f * (0.4 - (i % 3) * 0.07), { wait: ms * 0.14 + i * 90, bow: q * W * 0.08, ms: ms * 0.62, wipe: 0.42, a: i % 2 ? 0.7 : 0.95, cover: 0.85 });
      const n = Math.max(4, Math.round(W / 220));
      for (let i = 0; i < n * 2; i++) {
        const s = i / (n * 2 - 1) - 0.5;
        silt(W / 2 + s * W * 1.1, floor * 1.05, row((W / n) * 1.5), { wait: ms * 0.34 + Math.abs(s) * 300, ms: ms * 0.95, h: floor * rnd(0.36, 0.56), vx: s * 140 });
      }
      bubbles(44, { x: b.x, y: b.y + b.h * 0.2, w: b.w * 0.8, h: b.h * 0.6 }, { late: ms * 0.8, big: [18, 84], vy: [-520, -140], ms: [900, 1700] });
    },
  };

  // ── 낙인이 찍히는 곳의 적(art.ts hell) ──
  const slag = (n: number, bit: number | readonly number[], hue: Hue, x: number, y: number, o: Parameters<typeof spray>[5] = {}) => spray(n, bit, hue, x, y, { art: 'slag', big: [22, 58], ms: [440, 880], g: 1100, cover: 0.92, ...o });
  /** 재와 타다 남은 종이 */
  const cinders = (n: number, b: Box, o: Parameters<typeof drift>[4] = {}) => drift(n, BURNT, ASHES, b, { art: 'slag', vy: [-190, -40], vx: [-70, 70], big: [14, 40], ms: [700, 1300], late: 260, spin: 160, fade: [0.12, 0.5], ...o });
  /** 진홍의 불길. 뒤에 어두운 불을 한 겹 깔아 가장자리가 어둡다 */
  const pyre = (x: number, y: number, w: number, h: number, o: { wait?: number; ms?: number; a?: number } = {}) => {
    fire(CRIMDIM, x, y, w * 1.3, h * 1.16, { ...o, ms: (o.ms ?? 620) * 1.12, a: (o.a ?? 1) * 0.85 });
    fire(CRIMSON, x, y, w * 0.86, h, o);
  };
  /** 쇠가 부딪힌 자국: 재와 쇳조각. 진홍은 가운데 한 점뿐이다 */
  function clang(hue: Hue, x: number, y: number, z: number, o: { wait?: number; hot?: boolean; bit?: number | readonly number[] } = {}) {
    const { wait = 0, hot = true, bit = IRONCHIP } = o;
    put('impact', hue, { x, y, w: z, h: z, ms: 340, wait, turn: rnd(0, 360), grow: [0.6, 1.1], fade: [0, 0.35], cover: 0.9 });
    if (hot) flare(CRIMSON, x, y, z * 0.62, { wait, ms: 260 });
    slag(9, bit, hue, x, y, { wait, fast: [260, 1050] });
    smoke(ASHES, x, y + z * 0.1, z * 0.7, { wait: wait + 30, ms: 720, a: 0.5 });
  }
  /** 하늘에서 떨어지는 쇠도장의 크기와 바닥 */
  const anvil = (lord: boolean) => {
    const { W, floor } = view();
    return { w: Math.min(W * (lord ? 0.86 : 0.68), floor * (lord ? 0.96 : 0.76)), y: floor * 0.98 };
  };
  /** 낱장 하나와 아래로 지는 그림자 */
  const leaf = (hue: Hue, o: Parameters<typeof put>[2]) => {
    const w = o.w ?? 100;
    put('pages', PAGE_SHADE, { ...o, x: o.x + w * 0.025, y: o.y + w * 0.05, w: w * 1.03, a: 0.75 });
    put('pages', hue, o);
  };
  /** 장부의 낱장 여럿: 가까운 큰 장 몇과 먼 작은 장 여럿. 크기, 때, 빠르기가 저마다 다르다. 아래 칸(얼굴과 체력)에는 놓지 않는다 */
  const sheets = (n: number, near: number, at: () => [number, number], go: () => [number, number], o: { ms?: number; wait?: number; late?: number; big?: number; small?: number; g?: number; dry?: number } = {}) => {
    const { W, floor } = view();
    const z = Math.min(W * 1.2, floor);
    for (let i = 0; i < n; i++) {
      const close = i >= n - near;
      const w = close ? z * (o.big ?? 0.46) * rnd(0.72, 1.2) : z * (o.small ?? 0.11) * rnd(0.55, 1.5);
      const [x, y] = at();
      const [vx, vy] = go();
      const k = close ? 1.3 : rnd(0.55, 1);
      (close ? leaf : (h: Hue, q: Parameters<typeof put>[2]) => put('pages', h, q))(close || Math.random() < 0.6 ? PAGE : PAGE_MID, { x, y: Math.min(y, floor - w * 0.5), w, h: w * rnd(0.86, 1.14), flip: Math.random() < 0.5, turn: close ? rnd(-24, 30) : rnd(-70, 70), spin: close ? rnd(-26, 26) : rnd(-130, 130), vx: vx * k, vy: vy * k, g: o.g, ms: (o.ms ?? 700) * rnd(0.75, 1.15), wait: (o.wait ?? 0) + rnd(0, o.late ?? 160), grow: close ? [0.8, 1.1] : [0.85, 1], fade: [0.08, 0.4], dry: o.dry ?? 0.6, cover: 1 });
    }
  };
  const hell = {
    /** 검은 부리 셋이 한 점을 쫀다 */
    pecks(from, k, kind) {
      const { x, y, z } = front();
      const s = k % 2 ? -1 : 1;
      const [px, py] = [x + s * z * 0.14, y + (k % 2 ? 0.1 : -0.06) * z];
      shade(px, py, z * 1.2, z * 1.1, { ms: 460, a: 0.8, hue: PYRE });
      put('slash', coat(kind), { n: 2, x: px, y: py - z * 0.06, w: z * 1.25, h: z * 0.62, turn: s * 24, flip: s < 0, ms: 440, wipe: 0.22, fade: [0, 0.35], cover: 1 });
      for (let i = 0; i < 3; i++) line(i === 1 ? CRIMSON : coat(kind), from.x + (i - 1) * from.w * 0.2, from.y - from.h * 0.2, px + (i - 1) * z * 0.05, py + z * 0.1, i === 1 ? 40 : 84, { wait: i * 22, ms: 320, wipe: 0.22 });
      clang(coat(kind), px, py + z * 0.1, z * 0.6, { wait: 40, bit: BLACKFEATHER });
      slag(7, BLACKFEATHER, coat(kind), px, py, { wait: 30, fast: [200, 760], g: 160, big: [34, 84], ms: [700, 1200] });
    },
    /** 작은 불덩이가 여기저기 튄다 */
    spits(from, k) {
      const { x, y, z } = front();
      const [ox, oy] = [[-0.26, 0.04], [0.24, -0.12], [-0.06, 0.2], [0.14, 0.1]][k % 4];
      const [px, py] = [x + ox * z, y + oy * z];
      shade(px, py, z * 0.9, z * 0.85, { ms: 380, a: 0.74, hue: PYRE });
      flow(CRIMDIM, [from.x, from.y], [px, py], z * 0.26, { art: 'tongue', bow: (k % 2 ? -1 : 1) * z * 0.2, ms: 340, wipe: 0.3 });
      put('impact', CRIMSON, { x: px, y: py, w: z * 0.44, h: z * 0.44, ms: 260, turn: k * 70, grow: [0.5, 1.1], fade: [0, 0.4], cover: 0.8 });
      pyre(px, view().floor * 1.03, z * 0.4, z * 0.56, { wait: 30, ms: 440 });
      slag(5, BURNT, CRIMSON, px, py, { fast: [220, 760], g: 500, big: [14, 34] });
    },
    /** 쇠몽둥이가 비스듬히 떨어지고 쇠살 자국이 남는다 */
    keyclub(_f, k, kind) {
      const { W, floor } = view();
      const { x, y, z } = front();
      const s = k % 2 ? -1 : 1;
      shade(x, y, z * 1.5, z * 1.3, { ms: 540, a: 0.82, hue: PYRE });
      for (let i = 0; i < 4; i++) line(coat(kind), x + s * (i - 1.5) * z * 0.27, y - z * 0.62, x + s * (i - 1.5) * z * 0.27, floor * 0.98, 62, { wait: 40 + i * 14, ms: 420, wipe: 0.18, a: 0.9 });
      put('slash', IRON, { n: 5, x: x - s * z * 0.04, y, w: z * 1.5, h: z * 0.86, turn: s * 48, flip: s < 0, ms: 460, wipe: 0.2, fade: [0, 0.35], cover: 1 });
      clang(coat(kind), x + s * z * 0.1, y + z * 0.16, z * 0.94, { wait: 40 });
      put('crack', ASHES, { x, y: floor * 0.98, w: Math.min(W, z * 1.5), h: floor * 0.2, ms: 700, wait: 50, grow: [0.5, 1], fade: [0, 0.6], cover: 0.8 });
    },
    /** 사슬이 한 바퀴 감겨 조인다 */
    chaintie(from, k, kind) {
      const { x, y, z } = front();
      const s = k % 2 ? -1 : 1;
      shade(x, y, z * 1.35, z * 1.25, { ms: 560, a: 0.8, hue: PYRE });
      flow(coat(kind), [from.x, from.y], [x + s * z * 0.4, y + z * 0.1], z * 0.3, { art: 'chainlash', bow: s * z * 0.36, ms: 420, wipe: 0.2, cover: 1 });
      put('chainloop', coat(kind), { x, y: y + z * 0.04, w: z * 1.2, h: z * 1.06, turn: s * 14, spin: s * 60, ms: 560, wait: 30, grow: [1.3, 0.8], fade: [0, 0.35], cover: 1 });
      clang(coat(kind), x, y + z * 0.06, z * 0.6, { wait: 70, bit: [LINK, IRONCHIP] });
    },
    /** 등에 진 바위가 통째로 떨어진다 */
    boulder(_f, _k, kind) {
      const { W, floor } = view();
      const { x, z } = front();
      const y = floor * 0.94;
      shade(x, floor * 0.6, W * 1.05, floor * 1.05, { ms: 700, a: 0.82, hue: PYRE });
      put('foe', coat(kind), { n: 2, x, y: floor * 0.54, w: z * 1.25, h: floor * 1.2, ms: 560, grow: [1.15, 1], fade: [0, 0.45], cover: 1 });
      put('dent', ASHES, { x, y, w: Math.min(W * 1.1, z * 1.5), h: floor * 0.46, ms: 900, grow: [0.7, 1.05], fade: [0, 0.55], cover: 0.95 });
      put('crest', ASHES, { x, y: floor * 0.97, w: W * 1.25, h: floor * 0.36, ms: 700, grow: [0.45, 1.1], fade: [0, 0.6], cover: 0.85 });
      spray(24, ROCK, coat(kind), x, y, { dir: -90, wide: 160, fast: [420, 1350], g: 1900, big: [24, 78], cover: 1, ms: [520, 960] });
      flare(CRIMSON, x, y - 20, z * 0.6, { ms: 280 });
    },
    /** 뼈가 부채꼴로 쏟아진다 */
    bonehail(from, _k, kind) {
      const { floor } = view();
      const { x, y, z } = front();
      shade(x, y, z * 1.4, z * 1.25, { ms: 540, a: 0.8, hue: PYRE });
      for (let i = 0; i < 6; i++) line(i % 2 ? BONES : coat(kind), from.x + (i - 2.5) * from.w * 0.12, from.y - from.h * 0.3, x + (i - 2.5) * z * 0.2, y + z * (0.36 - Math.abs(i - 2.5) * 0.05), 66, { wait: i * 18, ms: 340, wipe: 0.22 });
      clang(coat(kind), x, y + z * 0.12, z * 0.86, { wait: 50, hot: false, bit: BONEBIT });
      slag(20, BONEBIT, BONES, x, y - z * 0.1, { wait: 20, fast: [260, 1150], g: 1300, big: [36, 92] });
      smoke(ASHES, x, floor * 0.9, z * 0.7, { wait: 60, ms: 800, a: 0.6 });
    },
    /** 갑옷의 큰 칼이 가로로 벤다 */
    ironcut(_f, k, kind) {
      const { x, y, z } = front();
      const s = k % 2 ? -1 : 1;
      shade(x, y, z * 1.4, z * 1.2, { ms: 520, a: 0.8, hue: PYRE });
      put('slash', coat(kind), { n: 0, x, y, w: z * 1.6, h: z * 0.72, turn: s * -16, flip: s < 0, ms: 480, wipe: 0.24, fade: [0, 0.35], cover: 1 });
      put('slash', CRIMSON, { n: 0, x, y: y + z * 0.05, w: z * 1.4, h: z * 0.26, turn: s * -16, flip: s < 0, ms: 360, wait: 20, wipe: 0.24, fade: [0, 0.4], cover: 0.7 });
      clang(coat(kind), x + s * z * 0.12, y, z * 0.62, { wait: 40 });
    },
    /** 목에서 솟은 불을 두른 칼이 위에서 아래로 가른다 */
    neckfire(_f, _k, kind) {
      const { W, floor } = view();
      const { x, y, z } = front();
      shade(W / 2, floor * 0.5, W * 1.15, floor * 1.1, { ms: 780, a: 0.86, hue: PYRE });
      put('slash', coat(kind), { n: 5, x, y: floor * 0.5, w: floor * 1.36, h: z * 0.86, turn: 84, ms: 560, wipe: 0.2, fade: [0, 0.35], cover: 1 });
      put('slash', CRIMSON, { n: 5, x: x + z * 0.04, y: floor * 0.5, w: floor * 1.26, h: z * 0.34, turn: 84, ms: 440, wait: 20, wipe: 0.2, fade: [0, 0.4], cover: 0.75 });
      for (const [i, q] of [-0.52, 0.5, -0.24, 0.2].entries()) pyre(x + q * z * 1.2, floor * 1.02, z * (0.5 - (i % 2) * 0.1), floor * (0.66 + (i % 2) * 0.2), { wait: 50 + i * 34, ms: 620, a: 0.9 });
      clang(coat(kind), x, floor * 0.82, z * 1.05, { wait: 50 });
      put('crack', CRIMDIM, { x, y: floor * 0.98, w: W * 1.1, h: floor * 0.24, ms: 820, wait: 40, grow: [0.5, 1.05], fade: [0, 0.6], cover: 0.85 });
      cinders(16, { x, y, w: z * 1.4, h: floor * 0.8 }, { wait: 160 });
    },
    /** 붓 한 획이 이름을 긋듯 지나간다 */
    strikeout(from, k, kind) {
      const { x, y, z } = front();
      const s = k % 2 ? -1 : 1;
      shade(x, y, z * 1.35, z * 1.1, { ms: 520, a: 0.7, hue: PYRE });
      sheets(9, 2, () => [from.x + rnd(-0.2, 0.2) * from.w, from.y + rnd(-0.1, 0.2) * from.h], () => [s * rnd(120, 620), rnd(-420, 60)], { ms: 620, late: 90, big: 0.24, small: 0.12, g: 700 });
      for (let i = 0; i < 2; i++) line(i ? CRIMDIM : coat(kind), x - s * z * 0.72, y - z * (0.16 - i * 0.05), x + s * z * 0.72, y + z * (0.16 + i * 0.03), i ? z * 0.13 : z * 0.3, { art: 'decree', wait: 30 + i * 40, ms: 420, wipe: 0.2 });
      cinders(8, { x, y, w: z, h: z * 0.5 }, { wait: 80 });
      clang(coat(kind), x + s * z * 0.2, y + z * 0.06, z * 0.5, { wait: 60, hot: false, bit: BURNT });
    },
    /** 옷자락이 스치고 가는 두 줄이 세로로 갈라진다 */
    hemcut(_f, k, kind) {
      const { floor } = view();
      const { x, y, z } = front();
      const s = k % 2 ? -1 : 1;
      shade(x, y, z * 1.2, z * 1.3, { ms: 500, a: 0.84, hue: PYRE });
      put('gust', coat(kind), { x, y, w: z * 1.5, h: z * 0.7, turn: s * 62, flip: s < 0, ms: 460, wipe: 0.3, fade: [0, 0.4], cover: 1 });
      for (const [i, q] of [-0.07, 0.09].entries()) line(i ? CRIMSON : IRON, x + s * (q + 0.16) * z, -30, x + s * (q - 0.16) * z, floor * 0.98, i ? 34 : 78, { wait: 20 + i * 36, ms: 380, wipe: 0.16 });
      cinders(9, { x, y, w: z * 0.7, h: z }, { wait: 60, big: [16, 44] });
      clang(coat(kind), x, y + z * 0.2, z * 0.46, { wait: 50, hot: false, bit: BURNT });
    },
    /** 세 머리가 왼쪽, 오른쪽, 가운데 차례로 문다 */
    maws(_f, k, kind) {
      const { W } = view();
      const { x, y, z } = front();
      const q = [-1, 1, 0][k % 3];
      const px = x + q * Math.min(W * 0.24, z * 0.3);
      const py = y + (q ? -0.03 : 0.08) * z;
      const w = z * (q ? 0.86 : 1.06);
      shade(px, py, w * 1.2, w * 1.1, { ms: 420, a: 0.82, hue: PYRE });
      put('foe', coat(kind), { n: 0, x: px, y: py, w: w * 1.12, h: w * 1.08, turn: q * -18, ms: 400, grow: [1.4, 0.88], fade: [0, 0.4], cover: 1 });
      put('foe', BONES, { n: 0, x: px, y: py, w, h: w * 0.94, turn: q * -18, ms: 360, grow: [1.4, 0.86], fade: [0, 0.4], cover: 0.9 });
      flare(CRIMSON, px, py, w * 0.6, { ms: 260 });
      slag(6, BURNT, CRIMSON, px, py, { fast: [260, 900], g: 400, big: [16, 40] });
    },
    /** 큰 도끼가 비스듬히 찍힌다 */
    axecut(_f, k, kind) {
      const { x, y, z } = front();
      const s = k % 2 ? -1 : 1;
      shade(x, y, z * 1.5, z * 1.3, { ms: 560, a: 0.82, hue: PYRE });
      put('slash', coat(kind), { n: 5, x, y, w: z * 1.7, h: z, turn: s * 36, flip: s < 0, ms: 500, wipe: 0.2, fade: [0, 0.35], cover: 1 });
      put('axe', BLACKIRON, { x: x + s * z * 0.1, y: y + z * 0.04, w: z * 0.94, h: z * 0.94, turn: s * -30, flip: s < 0, ms: 440, spin: s * 40, grow: [1.2, 0.96], fade: [0, 0.4], cover: 1 });
      clang(IRON, x + s * z * 0.1, y + z * 0.14, z * 0.86, { wait: 40 });
    },
    /** 돌던 도끼가 눈앞에 박힌다 */
    axefall(_f, _k, kind) {
      const { W, floor } = view();
      const { x, y, z } = front();
      shade(x, floor * 0.5, W * 1.15, floor * 1.1, { ms: 800, a: 0.86, hue: PYRE });
      put('axe', BLACKIRON, { x, y: y + z * 0.06, w: z * 1.5, h: z * 1.5, turn: 34, ms: 620, grow: [1.04, 1], fade: [0, 0.35], cover: 1 });
      put('crack', IRON, { x, y: y + z * 0.3, w: z * 2, h: z * 0.6, turn: 28, ms: 820, grow: [0.4, 1.06], fade: [0, 0.55], cover: 0.9 });
      put('dent', coat(kind), { x, y: floor * 0.95, w: W * 1.05, h: floor * 0.4, ms: 860, grow: [0.7, 1.05], fade: [0, 0.6], cover: 0.9 });
      clang(IRON, x, y + z * 0.2, z * 1.25, { wait: 0 });
      slag(16, IRONCHIP, BLACKIRON, x, y + z * 0.2, { fast: [420, 1500], big: [28, 78] });
      for (const s of [-1, 1]) smoke(ASHES, x + s * z * 0.6, floor * 0.92, z * 0.7, { ms: 900, vx: s * 180, a: 0.7, cover: 0.9 });
    },
    /** 판결봉이 내려온다. big이면 바닥까지 꺼진다 */
    gavelhit(_f, k, kind) {
      const { W, floor } = view();
      const { x, z } = front();
      const y = floor * 0.95;
      const s = k % 2 ? -1 : 1;
      shade(x, floor * 0.55, W * 1.1, floor * 1.05, { ms: 640, a: 0.84, hue: PYRE });
      put('foe', coat(kind), { n: 2, x: x + s * z * 0.08, y: floor * 0.54, w: z * 1.2, h: floor * 1.18, turn: s * 7, flip: s < 0, ms: 520, grow: [1.12, 1], fade: [0, 0.45], cover: 1 });
      put('dent', BLACKIRON, { x: x + s * z * 0.08, y, w: Math.min(W, z * 1.4), h: floor * 0.42, ms: 780, grow: [0.75, 1.03], fade: [0, 0.55], cover: 0.95 });
      put('crack', CRIMDIM, { x, y, w: W * 1.05, h: floor * 0.24, ms: 760, grow: [0.5, 1.05], fade: [0, 0.6], cover: 0.8 });
      clang(coat(kind), x + s * z * 0.08, floor * 0.8, z * 0.9);
      for (const q of [-1, 1]) smoke(ASHES, x + q * z * 0.5, floor * 0.92, z * 0.6, { ms: 820, vx: q * 160, a: 0.7, cover: 0.9 });
    },
    /** 온몸의 무게로 내려친다: 바닥이 네모로 꺼지고 불이 솟는다 */
    gavelcrush(from, k, kind) {
      const { W, floor } = view();
      const { x, z } = front();
      hell.gavelhit(from, k, kind);
      put('ring', CRIMDIM, { n: 0, x, y: floor * 0.95, w: W * 1.4, h: floor * 0.4, ms: 700, grow: [0.15, 1.1], fade: [0, 0.6], cover: 0.7 });
      for (const [i, q] of [-0.42, 0.42, -0.2, 0.2].entries()) pyre(W / 2 + q * W, floor * 1.03, z * 0.44, floor * (0.7 - (i % 2) * 0.2), { wait: 60 + i * 40, ms: 640, a: 0.9 });
      slag(18, IRONCHIP, BLACKIRON, x, floor * 0.92, { dir: -90, wide: 160, fast: [460, 1500], big: [26, 72] });
      sheets(12, 2, () => [x + rnd(-0.4, 0.4) * W, floor * rnd(0.4, 0.8)], () => [rnd(-420, 420), rnd(-760, -260)], { wait: 60, ms: 700, g: 700, big: 0.26 });
    },
  } satisfies Record<string, Swoop>;
  const hellall = {
    /** 굵은 사슬이 바닥을 쓸고 지나간다 */
    chainsweep(_f, _k, kind) {
      const { W, floor } = view();
      const f = full();
      shade(W / 2, floor * 0.6, W * 1.15, floor, { ms: 780, a: 0.8, hue: PYRE });
      for (let i = 0; i < 2; i++) flow(i ? BLACKIRON : coat(kind), [-W * 0.14, floor * (0.36 + i * 0.3)], [W * 1.12, floor * (0.74 + i * 0.12)], f * (0.42 - i * 0.12), { art: 'chainlash', wait: i * 60, bow: floor * (i ? -0.12 : 0.18), ms: 600, wipe: 0.24, cover: 1 });
      for (let i = 0; i < 5; i++) clang(coat(kind), W * (0.1 + i * 0.2), floor * (0.66 + (i % 2) * 0.12), f * 0.26, { wait: 30 + i * 40, hot: i === 2, bit: [LINK, IRONCHIP] });
      put('crest', ASHES, { x: W / 2, y: floor * 0.98, w: W * 1.3, h: floor * 0.32, ms: 760, wait: 60, grow: [0.5, 1.1], fade: [0, 0.6], cover: 0.8 });
    },
    /** 끓던 것이 넘쳐 모두에게 튄다 */
    scald(from, _k, kind) {
      const { W, floor } = view();
      const f = full();
      shade(W / 2, floor * 0.55, W * 1.12, floor * 1.05, { ms: 820, a: 0.8, hue: PYRE });
      put('boil', CRIMDIM, { x: from.x, y: from.y + from.h * 0.1, foot: 0.96, w: f * 1.15, h: floor * 1.05, ms: 640, grow: [0.5, 1.1], fade: [0, 0.4], cover: 0.95 });
      put('boil', CRIMSON, { x: from.x, y: from.y, foot: 0.96, w: f * 0.6, h: floor * 0.7, flip: true, ms: 460, grow: [0.5, 1.1], fade: [0, 0.45], cover: 0.8 });
      for (let i = 0; i < 5; i++) put('boil', i % 2 ? coat(kind) : CRIMDIM, { x: W * (0.1 + i * 0.2), y: floor * 1.02, foot: 0.96, w: W * 0.24 + 60, h: floor * (0.4 + (i % 2) * 0.14), flip: i % 2 > 0, ms: 600, wait: 70 + i * 26, grow: [0.5, 1.1], fade: [0, 0.4], cover: 0.95 });
      slag(24, SCALD, CRIMSON, from.x, from.y - from.h * 0.2, { along: true, dir: -90, wide: 170, fast: [420, 1400], g: 1700, big: [22, 58] });
      for (let i = 0; i < 4; i++) smoke(ASHES, W * (0.14 + i * 0.24), floor * 0.6, f * 0.4, { wait: 120 + i * 40, ms: 1000, vy: -150, a: 0.55 });
    },
    /** 세 입에서 불길이 갈라져 덮친다 */
    houndfire(from) {
      const { W, floor } = view();
      const f = full();
      const y = from.y - from.h * 0.12;
      shade(W / 2, floor * 0.55, W * 1.15, floor * 1.05, { ms: 820, a: 0.82, hue: PYRE });
      for (const [i, q] of [-1, 1, 0].entries()) {
        flow(CRIMDIM, [from.x + q * from.w * 0.24, y], [W * (0.5 + q * 0.42), floor * 1.02], f * 0.46, { art: 'tongue', wait: i * 50, bow: q * W * -0.06, ms: 640, wipe: 0.28, cover: 0.95 });
        flow(CRIMSON, [from.x + q * from.w * 0.24, y], [W * (0.5 + q * 0.4), floor * 1.0], f * 0.24, { art: 'tongue', wait: 20 + i * 50, bow: q * W * -0.06, ms: 520, wipe: 0.28, cover: 0.8 });
      }
      for (let i = 0; i < 5; i++) pyre(W * (0.08 + i * 0.21), floor * 1.03, W * 0.16 + 70, floor * (0.36 + (i % 2) * 0.12), { wait: 110 + i * 30, ms: 600, a: 0.85 });
      cinders(22, { x: W / 2, y: floor * 0.6, w: W, h: floor * 0.7 }, { wait: 120 });
    },
    /** 장부의 낱장이 바람을 타고 모두를 벤다 */
    leaves9(from, _k, kind) {
      const { W, floor } = view();
      const f = full();
      shade(W / 2, floor * 0.55, W * 1.15, floor * 1.05, { ms: 860, a: 0.8, hue: PYRE });
      sheets(26, 5, () => [rnd(-0.1, 0.7) * W, floor * rnd(0.08, 0.86)], () => [rnd(0.6, 1.5) * W, rnd(-160, 160)], { ms: 660, late: 200, big: 0.32 });
      for (const [i, y] of [0.44, 0.68, 0.88].entries()) line(i === 1 ? CRIMDIM : coat(kind), i % 2 ? W * 1.1 : -W * 0.1, floor * (y - 0.08), i % 2 ? -W * 0.1 : W * 1.1, floor * (y + 0.06), f * (i === 1 ? 0.1 : 0.2), { art: 'decree', wait: 40 + i * 46, ms: 480, wipe: 0.22 });
      put('ring', CRIMDIM, { n: 1, x: from.x, y: from.y, w: f * 1.5, h: f * 1.2, ms: 620, grow: [0.2, 1.1], fade: [0, 0.6], a: 0.7, cover: 0.7 });
      cinders(20, { x: W / 2, y: floor * 0.6, w: W, h: floor * 0.7 }, { wait: 160 });
    },
  } satisfies Record<string, Swoop>;
  /** 낙인과 판결 */
  const judge = {
    /** 달군 도장이 얼굴에 눌린다 */
    branded(b: Box) {
      const y = b.y;
      put('ring', CRIMSON, { n: 1, x: b.x, y, w: b.w * 1.7, h: b.h * 1.7, ms: 360, grow: [0.5, 1.1], fade: [0, 0.6], cover: 0.6 });
      slag(7, BURNT, CRIMSON, b.x, y - b.h * 0.2, { dir: -90, wide: 190, fast: [120, 480], g: 500, big: [10, 24], ms: [360, 640] });
      for (const k of [-1, 1]) smoke(ASHES, b.x + k * b.w * 0.36, y - b.h * 0.3, b.w * 0.6, { ms: 620, vy: -120, a: 0.6 });
    },
    /** 하늘에서 큰 쇠도장이 떨어진다(ms 뒤에 닿는다) */
    falls(x: number, ms: number, hot: boolean, lord: boolean) {
      const { W, floor } = view();
      const { w, y } = anvil(lord);
      shade(W / 2, floor * 0.5, W * 1.2, floor * 1.15, { ms: ms + 240, a: 0.72, hue: PYRE });
      put('smoke', PYRE, { n: 3, x, y: y - 8, w: w * 1.2, h: w * 0.26, ms: ms + 30, grow: [0.3, 1.1], fade: [0.2, 0.02], a: 0.95, cover: 1 });
      const drop = Math.min(ms, 260);
      put('stampfall', BLACKIRON, { x, y: -w * 0.7, to: [x, y - w * 0.46], pull: true, w, h: w, ms: drop, wait: ms - drop, fade: [0.02, 0], cover: 1 });
      // 닿는 순간의 그림(lands)이 올 때까지 그 자리에 버틴다
      put('stampfall', BLACKIRON, { x, y: y - w * 0.44, w: w * 1.02, h: w * 0.98, ms: 130, wait: ms - 8, fade: [0, 0.3], cover: 1 });
      if (hot) put('impact', CRIMDIM, { x, y: y - w * 0.04, w: w * 0.9, h: w * 0.22, ms: ms * 0.9, wait: ms * 0.1, grow: [0.3, 1], fade: [0.4, 0.05], a: 0.6, cover: 0.8 });
      for (const k of [-1, 1]) line(ASHES, x + k * w * 0.44, -60, x + k * w * 0.46, y - w * 0.4, 40, { wait: ms - drop * 0.6, ms: drop, wipe: 0.4, a: 0.6 });
    },
    /** 도끼가 돌며 날아온다(ms 뒤에 박힌다) */
    hurled(b: Box, ms: number) {
      const { x, y, z } = front();
      shade(x, y, z * 1.4, z * 1.4, { ms: ms + 60, a: 0.6, hue: PYRE });
      put('axe', BLACKIRON, { x: b.x - b.w * 0.2, y: b.y - b.h * 0.3, to: [x, y + z * 0.06], w: z * 1.5, h: z * 1.5, turn: 34 - 1080, spin: 1080, ms: ms * 0.72, wait: ms * 0.28, grow: [0.24, 1.04], pull: true, fade: [0.04, 0], cover: 1 });
      put('axe', BLACKIRON, { x, y: y + z * 0.06, w: z * 1.5, h: z * 1.5, turn: 34, ms: 130, wait: ms - 8, grow: [1.04, 1.04], fade: [0, 0.3], cover: 1 });
      for (let i = 0; i < 3; i++) line(ASHES, b.x - b.w * 0.2, b.y - b.h * 0.3 + (i - 1) * 24, x + (i - 1) * z * 0.2, y, 46, { wait: ms * 0.4 + i * 40, ms: ms * 0.45, wipe: 0.4, a: 0.5 });
    },
    /** 낙인 위에 찍혔다. hot이 아니면 빈 돌바닥이라 재만 인다 */
    lands(x: number, hot: boolean, lord: boolean) {
      const { W, floor } = view();
      const { w, y } = anvil(lord);
      // 금이 가며 부서진다: 250ms 뒤에는 쇳조각과 먼지만 남는다
      put('stampfall', BLACKIRON, { x, y: y - w * 0.44, w: w * 1.02, h: w * 0.98, ms: 240, fade: [0, 0.32], dry: 1.4, cover: 1 });
      for (const [i, [q, r]] of [[-0.2, 0.3], [0.16, 0.56], [0.02, 0.18]].entries()) put('crack', GLOWCRACK, { x: x + q * w, y: y - r * w, w: w * 0.62, h: w * 0.24, turn: [64, -52, 12][i], ms: 200, wait: 40 + i * 24, grow: [0.4, 1.05], fade: [0, 0.4], cover: 0.9 });
      slag(16, IRONCHIP, BLACKIRON, x, y - w * 0.46, { wait: 150, wide: 360, fast: [160, 900], g: 1900, big: [w * 0.07, w * 0.2], ms: [320, 560] });
      put('dent', hot ? CRIMDIM : ASHES, { x, y: y - 6, w: Math.min(W * 1.2, w * 1.6), h: w * 0.36, ms: 920, grow: [0.82, 1.04], fade: [0, 0.6], cover: 0.9, a: hot ? 1 : 0.8 });
      if (hot) {
        put('crack', CRIMDIM, { x, y, w: W * 1.2, h: floor * 0.26, ms: 900, grow: [0.4, 1.08], fade: [0, 0.6], cover: 0.85 });
        put('ring', CRIMDIM, { n: 0, x, y, w: W * 1.4, h: floor * 0.38, ms: 660, grow: [0.15, 1.1], fade: [0, 0.6], cover: 0.7 });
        for (const k of [-1, 1]) pyre(x + k * w * 0.6, y + 14, w * 0.4, floor * 0.56, { wait: 20, ms: 640, a: 0.95 });
        slag(20, [IRONCHIP, BURNT], CRIMSON, x, y - 14, { dir: -90, wide: 172, fast: [420, 1500], big: [16, 48] });
        slag(12, IRONCHIP, BLACKIRON, x, y - 14, { dir: -90, wide: 160, fast: [380, 1200], big: [26, 64] });
      }
      const n = hot ? 2 : 3;
      for (const k of [-1, 1]) for (let i = 0; i < n; i++) smoke(ASHES, x + k * w * (0.42 + i * 0.26), y - floor * 0.05, w * (0.62 - i * 0.08), { wait: i * 50, ms: 1050, vx: k * (170 + i * 70), vy: -70, a: hot ? 0.62 : 0.85, cover: 0.9 });
      cinders(hot ? 12 : 26, { x, y: y - floor * 0.2, w: w * 1.8, h: floor * 0.3 }, { late: 300, vy: [-300, -70] });
    },
    /** 판결봉을 들어 올리는 동안(ms) 장부가 들썩이고 낱장이 떠오른다 */
    raised(b: Box, ms: number) {
      const { W, floor } = view();
      shade(W / 2, floor * 0.5, W * 1.2, floor * 1.15, { ms: ms + 200, a: 0.6, hue: PYRE });
      sheets(18, 3, () => [b.x + rnd(-0.55, 0.55) * W, floor * rnd(0.45, 1)], () => [rnd(-190, 190), -floor * rnd(0.5, 1.5)], { ms: ms * 0.85, late: ms * 0.45, big: 0.24 });
      cinders(16, { x: W / 2, y: floor * 0.8, w: W, h: floor * 0.4 }, { late: ms * 0.7, vy: [-420, -160] });
    },
    /** 장부의 종이가 화면을 덮었다가 재가 된다 */
    papered() {
      const { W, floor } = view();
      // 세 겹: 뒤는 어둡고 작게, 앞은 밝고 크게. 사이로 뒤가 비친다. 우리 셋의 칸은 비운다
      const many = Math.min(2, floor / W / 0.79);
      sheets(16, 0, () => [rnd(0, 1) * W, floor * rnd(0, 0.9)], () => [rnd(-160, 160), rnd(-60, 200)], { ms: 860, late: 120, small: 0.1, dry: 0.7 });
      for (const [i, [count, size, hue]] of ([[10, 0.25, PAGE_BACK], [6, 0.32, PAGE_MID], [3, 0.42, PAGE_FORE]] as const).entries()) {
        const n = Math.round(count * many);
        const cols = Math.max(1, Math.round(Math.sqrt((n * W) / floor)));
        const rows = Math.ceil(n / cols);
        for (let q = 0; q < n; q++) {
          const w = Math.min(W * size, floor * size * 1.45) * rnd(0.82, 1);
          const y = floor * ((Math.floor(q / cols) + 0.5 + rnd(-0.3, 0.3)) / rows);
          leaf(hue, { x: W * (((q % cols) + 0.5 + (Math.floor(q / cols) % 2 ? 0.22 : -0.22) + rnd(-0.24, 0.24)) / cols), y: Math.min(Math.max(y, w * 0.3), floor - w * 0.5), w, h: w * rnd(0.94, 1.1), flip: Math.random() < 0.5, turn: rnd(-26, 30), spin: rnd(-22, 22), vx: rnd(-50, 50), vy: rnd(-40, 50), ms: 900 * rnd(0.86, 1.1), wait: i * 45 + rnd(0, 60), grow: [0.82, 1.06], fade: [0.08, 0.4], dry: 0.7, cover: 1 });
        }
      }
    },
    /** 쇠로 된 몸이 맞으면 불꽃과 쇳조각이, 뼈로 된 몸이 맞으면 뼛조각이 튄다. 나머지는 재만 인다 */
    struck(b: Box, what: 'iron' | 'bone' | '', big: boolean) {
      const s = size(b);
      const [x, y] = [b.x + rnd(-0.12, 0.12) * s, b.y + rnd(-0.1, 0.12) * s];
      if (what === 'iron') {
        spray(big ? 18 : 10, [STREAK, SLIVER], CRIMSON, x, y, { along: true, fast: [320, 1200], g: 900, big: [14, 38], ms: [260, 560] });
        slag(big ? 9 : 5, IRONCHIP, BLACKIRON, x, y, { fast: [240, 900], big: [18, 46] });
      } else if (what === 'bone') slag(big ? 12 : 7, BONEBIT, BONES, x, y, { fast: [240, 940], big: [24, 60], g: 1400 });
      else cinders(big ? 9 : 5, { x, y, w: b.w * 0.4, h: b.h * 0.3 }, { late: 60, ms: [420, 760] });
    },
    /** 쓰러진 몸이 가장자리부터 타서 재가 된다 */
    ashed(b: Box, what: 'iron' | 'bone' | '') {
      const s = size(b);
      const y = footOf(b);
      shade(b.x, b.y, s * 1.6, s * 1.5, { ms: 760, a: 0.6, hue: PYRE });
      put('impact', ASHES, { x: b.x, y: b.y, w: s * 1.1, h: s * 1.1, ms: 380, turn: rnd(0, 360), grow: [0.6, 1.12], fade: [0, 0.4], cover: 0.8 });
      for (const [i, q] of [-0.3, 0.3, 0].entries()) pyre(b.x + q * b.w, y + 12, s * 0.46, b.h * (0.7 + (i === 2 ? 0.25 : 0)), { wait: i * 60, ms: 620, a: 0.9 });
      cinders(26, { ...b, w: b.w * 0.8, h: b.h * 0.8 }, { wait: 160, late: 340, vy: [-420, -110], big: [16, 52], ms: [800, 1400] });
      if (what) slag(16, what === 'iron' ? IRONCHIP : BONEBIT, what === 'iron' ? BLACKIRON : BONES, b.x, b.y, { wait: 120, fast: [200, 860], g: 1700, big: [26, 74], ms: [600, 1000] });
      smoke(ASHES, b.x, b.y, s, { wait: 200, ms: 1000, a: 0.6 });
    },
    /** 군주: 떨어뜨린 봉에 바닥이 꺼지고, 장부가 통째로 타오르며 몸이 재로 무너진다(ms 동안) */
    lordAshed(b: Box, ms: number) {
      const { W, floor } = view();
      const f = full();
      const y = floor * 1.02;
      shade(W / 2, floor * 0.5, W * 1.25, floor * 1.2, { ms: ms + 200, a: 0.66, hue: PYRE });
      put('dent', CRIMDIM, { x: b.x, y: floor * 0.96, w: W * 1.2, h: floor * 0.42, ms, grow: [0.7, 1.05], fade: [0, 0.5], cover: 0.9 });
      const n = Math.max(4, Math.round(W / 200));
      for (let i = 0; i < n; i++) {
        const q = (i + 0.5) / n - 0.5;
        pyre(W / 2 + q * W * 1.05, y, row((W / n) * 1.2), floor * (0.86 - Math.abs(q) * 0.6), { wait: ms * 0.12 + Math.abs(q) * 260, ms: ms * 0.6, a: 0.92 });
      }
      sheets(34, 5, () => [b.x + rnd(-0.3, 0.3) * W, floor * rnd(0.4, 0.95)], () => [rnd(-330, 330), rnd(-820, -240)], { wait: ms * 0.08, late: ms * 0.4, ms: ms * 0.55, big: 0.26, g: 260, dry: 0.95 });
      cinders(70, { ...b, w: b.w * 0.9, h: b.h * 0.8 }, { wait: ms * 0.25, late: ms * 0.7, vy: [-520, -120], vx: [-160, 160], big: [16, 64], ms: [1000, 1900] });
      for (let i = 0; i < 5; i++) smoke(ASHES, W * (0.1 + i * 0.2), floor * 0.86, f * 0.44, { wait: ms * 0.4 + i * 50, ms: 1500, a: 0.7, cover: 1, vy: -120 });
    },
  };

  // ── 흡혈이 있는 곳의 적(art.ts castle) ──
  const relic = (n: number, bit: number | readonly number[], hue: Hue, x: number, y: number, o: Parameters<typeof spray>[5] = {}) => spray(n, bit, hue, x, y, { art: 'relic', big: [22, 58], ms: [440, 900], g: 900, cover: 0.95, ...o });
  /** 박쥐 하나하나: 크기와 빠르기가 저마다 다르고 날갯짓하듯 오르내린다. 아래 칸(얼굴과 체력)에는 들어가지 않는다 */
  function wings(n: number, at: () => Spot, to: () => Spot, o: { big?: [number, number]; ms?: [number, number]; wait?: number; late?: number; far?: number; a?: number } = {}) {
    const { floor } = view();
    for (let i = 0; i < n; i++) {
      const far = Math.random() < (o.far ?? 0.5);
      const w = rnd(...(o.big ?? [50, 130])) * (far ? 0.5 : 1);
      const [x, y] = at();
      const [tx, ty] = to();
      const small = far || Math.random() < 0.5;
      put(small ? 'relic' : 'batwing', far ? NIGHTFAR : NIGHTWING, { n: small ? BATLET : 0, x, y: Math.min(y, floor - w * 0.4), to: [tx, Math.min(ty, floor - w * 0.4)], bow: rnd(-90, 90), w, h: w * rnd(0.8, 1.05), flip: tx < x, turn: rnd(-24, 24), spin: rnd(-50, 50), ms: rnd(...(o.ms ?? [420, 760])), wait: (o.wait ?? 0) + rnd(0, o.late ?? 160), grow: [0.7, 1.15], fade: [0.08, 0.2], a: o.a, cover: 1 });
    }
  }
  /** 촛농이 튀고 흰 촛불이 한 번 인다 */
  const waxen = (x: number, y: number, z: number, o: { wait?: number; n?: number } = {}) => {
    put('relic', CANDLE, { n: CANDLELIT, x, y: y - z * 0.4, w: z * 0.8, h: z * 1.1, ms: 420, wait: o.wait, grow: [0.6, 1.1], fade: [0.05, 0.45] });
    spray(o.n ?? 8, [BEAD, SPLAT], [0xf4e8d0, 0xa88c64], x, y, { wait: o.wait, dir: -90, wide: 150, fast: [200, 760], g: 1700, big: [12, 34], cover: 0.95 });
  };
  /** 망토 네 자락: 어깨(위 바깥)에서 아래로 주름이 떨어지고 찢긴 끝이 바닥에 온다. 좌우의 너비와 기울기, 닫히는 때가 달라 왼 자락이 오른 자락을 덮는다. [쪽, 빛깔, 가운데 x, y, 너비, 길이, 기울기, 늦는 정도] */
  const CLOAK: [number, Hue, number, number, number, number, number, number][] = [
    [1, WINEDEEP, 0.66, 0.36, 1.2, 1.75, -3, 0.04],
    [-1, WINEDEEP, 0.3, 0.38, 1.2, 1.8, 7, 0],
    [1, WINE, 0.83, 0.42, 0.86, 1.5, -11, 0.16],
    [-1, WINE, 0.27, 0.45, 1.04, 1.56, 3, 0.24],
  ];
  /** 꺼진 심지에서 오르는 가는 연기 */
  const wisp = (x: number, y: number, z: number, o: { wait?: number; ms?: number; a?: number } = {}) => put('snuff', TARNSILVER, { x, y, foot: 0.96, w: z * 0.6, h: z, flip: Math.random() < 0.5, ms: o.ms ?? 900, wait: o.wait, vy: -40, grow: [0.6, 1.1], fade: [0.12, 0.55], a: o.a ?? 0.5, cover: 0.4 });
  /** 두꺼운 천 한 자락이 휘감아 지나간다 */
  const drape = (hue: Hue, a: Spot, b: Spot, w: number, o: { wait?: number; ms?: number; bow?: number; a?: number } = {}) => {
    flow(WINEDEEP, a, b, w * 1.16, { art: 'cloth', wipe: 0.3, cover: 1, ...o });
    flow(hue, a, b, w, { art: 'cloth', wipe: 0.3, cover: 1, ...o, wait: (o.wait ?? 0) + 24 });
  };
  /** 손톱 세 줄: 위에서 아래로 0.1초 안에 그어지고, 가장 또렷한 때는 짧고, 긋기 시작한 끝부터 찢겨 사라진다 */
  const gash = (hue: Hue, x: number, y: number, z: number, side: number, o: { wait?: number; turn?: number; h?: number } = {}) => {
    const s = { h: z * (o.h ?? 1), flip: side < 0, turn: o.turn ?? 0, down: true, wait: o.wait, wipe: 0.4, fade: [0, 0.35] as [number, number], cover: 1 };
    put('rend3', GLOAM, { ...s, x: x + 8, y: y + 10, w: z * 1.06, ms: 270, a: 0.8, dry: 0.5 });
    put('rend3', hue, { ...s, x, y, w: z, ms: 250, vx: -side * z * 0.12, vy: z * 0.16, cover: 0.9, dry: 0.92 });
  };
  const castle = {
    /** 작은 박쥐들이 스치며 문다 */
    batnip(from, k, kind) {
      const { W, floor } = view();
      const { x, y, z } = front();
      const s = k % 2 ? -1 : 1;
      if (!k) shade(x, y, z * 1.4, z * 1.1, { ms: 480, a: 0.7, hue: GLOAM });
      flow(coat(kind), [W * (0.5 - s * 0.62), floor * rnd(0.2, 0.5)], [W * (0.5 + s * 0.6), floor * rnd(0.55, 0.85)], z * 0.42, { art: 'batstream', bow: s * floor * 0.1, ms: 420, wipe: 0.5, cover: 1 });
      put('batwing', coat(kind), { x: from.x, y: from.y, to: [x - s * z * 0.16, y + z * 0.1], pull: true, w: z * 0.5, h: z * 0.42, turn: s * 14, ms: 240, grow: [0.4, 1.2], fade: [0.05, 0.3], cover: 1 });
      gash(TARNSILVER, x - s * z * 0.14, y + z * 0.08, z * 0.34, s, { wait: 60, turn: rnd(-20, 20) });
    },
    /** 묵은 큰 칼이 위에서 내려온다 */
    longsword(_f, k, kind) {
      const { x, y, z } = front();
      const s = k % 2 ? -1 : 1;
      shade(x, y, z * 1.4, z * 1.4, { ms: 370, a: 0.8, hue: GLOAM });
      put('slash', coat(kind), { n: 5, x, y, w: z * 1.5, h: z * 0.7, turn: s * 64, flip: s < 0, ms: 480, wipe: 0.2, fade: [0, 0.35], cover: 1, a: 0.8, dry: 0.3 });
      flow(TARNSILVER, [x + s * z * 0.34, y - z * 0.6], [x - s * z * 0.24, y + z * 0.46], z * 0.15, { art: 'foil', ms: 340, wipe: 0.24, cover: 0.9 });
      spray(12, [STREAK, SLIVER], CANDLE, x - s * z * 0.1, y + z * 0.24, { along: true, fast: [300, 1100], big: [14, 40], ms: [260, 560] });
      smoke(ASHES, x, y + z * 0.36, z * 0.6, { ms: 760, a: 0.5 });
    },
    /** 책이 위아래로 닫히며 문다 */
    bookbite(_f, k, kind) {
      const { x, y, z } = front();
      const s = k % 2 ? -1 : 1;
      const at = x - s * z * 0.16;
      shade(at, y, z * 1.2, z * 1.1, { ms: 310, a: 0.76, hue: GLOAM });
      put('bookjaw', coat(kind), { x: at, y, w: z * 0.52, h: z * 0.63, flip: s < 0, turn: s * 8, ms: 170, grow: [1.12, 1], fade: [0.1, 0], cover: 1 });
      put('bookjaw', coat(kind), { x: at, y, w: z * 0.54, h: z * 0.34, flip: s < 0, turn: s * 8, ms: 240, wait: 130, grow: [1.04, 0.96], fade: [0, 0.4], cover: 1 });
      relic(9, LEAFLET, PAGE_FORE, at, y, { wait: 90, fast: [220, 860], g: 500, big: [34, 86], ms: [600, 1100] });
    },
    /** 쇠 다리 둘이 좌우에서 찍힌다 */
    leghook(_f, k, kind) {
      const { x, y, z } = front();
      shade(x, y, z * 1.3, z * 1.2, { ms: 350, a: 0.78, hue: GLOAM });
      for (const s of [-1, 1]) {
        flow(coat(kind), [x + s * z * 0.66, y - z * 0.62], [x + s * z * 0.1, y + z * 0.34], z * 0.13, { art: 'foil', bow: s * -z * 0.2, wait: s > 0 ? 40 : 0, ms: 420, wipe: 0.24, cover: 1 });
        gash(coat(kind), x + s * z * 0.16, y + z * 0.12, z * 0.5, s, { wait: 60 + (s > 0 ? 90 : 0) });
        waxen(x + s * z * 0.18, y + z * 0.3, z * 0.2, { wait: 60, n: 5 });
      }
      spray(8, [STREAK, SLIVER], CANDLE, x, y + z * 0.2, { along: true, fast: [260, 900], big: [14, 34], ms: [240, 500], dir: k ? -60 : -120, wide: 160 });
    },
    /** 샹들리에째로 떨어진다 */
    chandfall(_f, _k, kind) {
      const { W, floor } = view();
      const { x, z } = front();
      const y = floor * 0.95;
      shade(x, floor * 0.5, W * 1.15, floor * 1.1, { ms: 560, a: 0.84, hue: GLOAM });
      put('chandelier', coat(kind), { x, y: floor * 0.56, w: z * 1.34, h: z * 1.2, ms: 640, turn: 5, spin: 9, grow: [1.04, 1], fade: [0, 0.4], cover: 1 });
      put('crack', TARNSILVER, { x, y, w: W * 1.1, h: floor * 0.26, ms: 860, grow: [0.4, 1.06], fade: [0, 0.6], cover: 0.8, a: 0.8 });
      for (let i = 0; i < 6; i++) waxen(x + (i - 2.5) * z * 0.24, floor * (0.74 + (i % 2) * 0.1), z * 0.26, { wait: 20 + i * 24, n: 6 });
      spray(18, [METAL, SLIVER], coat(kind), x, floor * 0.8, { dir: -90, wide: 170, fast: [380, 1400], big: [22, 64], g: 1500 });
      for (const s of [-1, 1]) smoke(ASHES, x + s * z * 0.6, floor * 0.9, z * 0.7, { ms: 980, vx: s * 190, a: 0.7, cover: 0.9 });
    },
    /** 한 바퀴 돌며 치맛자락과 금 간 손끝이 벤다 */
    pirouette(_f, k, kind) {
      const { x, y, z } = front();
      const s = k % 2 ? -1 : 1;
      shade(x, y, z * 1.4, z * 1.2, { ms: 380, a: 0.78, hue: GLOAM });
      put('ring', coat(kind), { n: 1, x, y: y + z * 0.1, w: z * 1.5, h: z * 0.56, turn: s * -12, spin: s * 40, ms: 520, grow: [0.4, 1.08], fade: [0, 0.5], cover: 0.9 });
      arc(2, coat(kind), x, y, z * 1.4, s * -14, { flip: s < 0, ms: 420 });
      relic(12, [LACE, PORCE], PORCELAIN, x, y, { fast: [260, 1000], big: [22, 66], g: 700 });
    },
    /** 찬 면사포가 얼굴을 스치고 힘을 걷어 간다 */
    veiltouch(from, k, kind) {
      const { W, floor } = view();
      const { x, y, z } = front();
      const s = k % 2 ? -1 : 1;
      shade(x, y, z * 1.4, z * 1.2, { ms: 440, a: 0.72, hue: GLOAM });
      flow(GAUZE, [W * (0.5 - s * 0.62), floor * 0.12], [W * (0.5 + s * 0.44), floor * 0.92], z * 0.4, { art: 'cloth', bow: s * -z * 0.24, ms: 640, wipe: 0.34, cover: 0.9, a: 0.86 });
      flow(GAUZE, [from.x, from.y - z * 0.1], [W * (0.5 - s * 0.4), floor * 0.9], z * 0.22, { art: 'cloth', bow: s * z * 0.2, ms: 560, wait: 50, wipe: 0.34, cover: 0.8, a: 0.7 });
      relic(9, LACE, coat(kind), x, y + z * 0.1, { fast: [140, 620], g: 260, big: [26, 68], ms: [700, 1200] });
    },
    /** 액자에서 나온 붓칠이 칼처럼 찌른다 */
    portraitcut(from, k, kind) {
      const { x, y, z } = front();
      const s = k % 2 ? -1 : 1;
      shade(x, y, z * 1.3, z * 1.2, { ms: 350, a: 0.76, hue: GLOAM });
      flow(coat(kind), [x + s * z * 0.62, y - z * 0.5], [x - s * z * 0.34, y + z * 0.38], z * 0.13, { art: 'foil', ms: 400, wipe: 0.26, cover: 1 });
      flow(WINE, [from.x, from.y - from.h * 0.12], [x - s * z * 0.2, y + z * 0.42], z * 0.24, { bow: s * z * 0.12, ms: 480, wait: 40, wipe: 0.3, cover: 0.9 });
      relic(7, PORCE, coat(kind), x, y + z * 0.12, { fast: [240, 900], big: [18, 48] });
      spray(9, [FLAKE, SLIVER], OLDGOLD, x, y, { fast: [200, 760], big: [14, 34] });
    },
    /** 은쟁반이 가로로 후려친다 */
    trayswing(_f, k, kind) {
      const { x, y, z } = front();
      const s = k % 2 ? -1 : 1;
      shade(x, y, z * 1.3, z * 1.1, { ms: 330, a: 0.74, hue: GLOAM });
      arc(3, coat(kind), x, y + z * 0.04, z * 1.5, s * 10, { flip: s < 0, ms: 420 });
      put('ring', TARNSILVER, { n: 1, x: x + s * z * 0.16, y, w: z * 0.6, h: z * 0.4, turn: s * 24, ms: 340, grow: [0.8, 1.1], fade: [0, 0.5], cover: 0.9 });
      spray(9, [STREAK, SLIVER], TARNSILVER, x, y, { along: true, fast: [280, 960], big: [14, 36], ms: [240, 500] });
    },
    /** 열쇠 꾸러미가 잇달아 꽂힌다 */
    keyjab(from, k, kind) {
      const { x, y, z } = front();
      const s = k % 2 ? -1 : 1;
      if (!k) shade(x, y, z * 1.3, z * 1.1, { ms: 440, a: 0.76, hue: GLOAM });
      for (let i = 0; i < 3; i++) {
        const [tx, ty] = [x - s * z * (0.16 - i * 0.1), y + z * (0.16 - i * 0.15)];
        put('relic', coat(kind), { n: OLDKEY, x: from.x + s * from.w * 0.2, y: from.y, to: [tx, ty], pull: true, w: z * 0.52, h: z * 0.4, turn: s > 0 ? 130 - i * 8 : 50 + i * 8, ms: 190 + i * 26, wait: i * 22, grow: [0.5, 1.1], fade: [0.04, 0.24], cover: 1 });
      }
      gash(TARNSILVER, x - s * z * 0.08, y + z * 0.04, z * 0.5, s, { wait: 90 });
      spray(9, [STREAK, SLIVER], OLDGOLD, x, y, { wait: 90, along: true, fast: [240, 900], big: [14, 34], ms: [240, 480] });
    },
    /** 손톱 셋이 좌우를 번갈아 찢는다 */
    moonclaws(_f, k, kind) {
      const { x, y, z } = front();
      const s = k % 2 ? -1 : 1;
      if (!k) shade(x, y, z * 1.6, z * 1.4, { ms: 520, a: 0.8, hue: GLOAM });
      gash(k > 1 ? TARNSILVER : coat(kind), x - s * z * 0.12, y + z * 0.02, z * (0.86 + k * 0.14), s, { turn: s * (k * 6 - 4) });
      spray(9, [TUFT, SLIVER], coat(kind), x, y, { fast: [260, 980], big: [16, 46], g: 800 });
    },
    /** 가는 칼끝이 곧게 들어온다 */
    fanthrust(_f, k, kind) {
      const { x, y, z } = front();
      const s = k % 2 ? -1 : 1;
      shade(x, y, z * 1.3, z * 1.2, { ms: 350, a: 0.76, hue: GLOAM });
      drape(WINE, [x + s * z * 0.7, y - z * 0.3], [x - s * z * 0.6, y + z * 0.36], z * 0.42, { ms: 520, bow: s * z * 0.24 });
      flow(TARNSILVER, [x + s * z * 0.66, y - z * 0.4], [x - s * z * 0.4, y + z * 0.34], z * 0.11, { art: 'foil', ms: 380, wait: 20, wipe: 0.22, cover: 1 });
      relic(9, LACE, coat(kind), x, y, { fast: [220, 840], g: 500, big: [24, 60] });
    },
    /** 군주의 손톱: 어둠을 가르고 자락이 뒤따른다 */
    nightclaw(_f, k) {
      const { W, floor } = view();
      const { x, y, z } = front();
      const s = k % 2 ? -1 : 1;
      if (!k) shade(W / 2, floor * 0.5, W * 1.15, floor * 1.05, { ms: 520, a: 0.82, hue: GLOAM });
      drape(WINE, [W * (0.5 + s * 0.66), floor * 0.1], [W * (0.5 - s * 0.62), floor * 0.84], z * 0.6, { ms: 560, bow: s * floor * 0.18 });
      gash(TARNSILVER, x - s * z * 0.06, y + z * 0.04, z * 1.05, s, { wait: 40, turn: s * 6 });
      wings(5, () => [x, y], () => [x + rnd(-0.6, 0.6) * W, floor * rnd(0.05, 0.8)], { wait: 90 });
    },
    /** 들이켜는 손: 실이 될 빛을 움켜쥔다. 넷이 같이 쓰고 빛깔만 다르다 */
    grasp(_f, _k, kind) {
      const { W, floor } = view();
      const { x, y, z } = front();
      shade(W / 2, floor * 0.52, W * 1.1, floor * 1.05, { ms: 560, a: 0.84, hue: GLOAM });
      for (const s of [-1, 1]) {
        put('cape', WINEDEEP, { x: x + s * z * 0.42, y: y + z * 0.1, w: z * 1.06, h: z * 1.1, flip: s > 0, turn: s * 24, ms: 430, grow: [1.3, 0.94], fade: [0.1, 0.5], cover: 1, a: kind === 'vampire' || kind === 'countess' ? 1 : 0.7 });
      }
      // 왼손 다음 오른손: 두 손의 각도와 길이가 다르다
      const hue = kind === 'werewolf' || kind === 'vampire' ? TARNSILVER : coat(kind);
      gash(hue, x - z * 0.22, y - z * 0.02, z * 0.7, -1, { turn: -14, h: 1.1 });
      gash(hue, x + z * 0.2, y + z * 0.1, z * 0.58, 1, { wait: 105, turn: 22, h: 0.92 });
    },
    /** 망토가 화면을 덮는다(curtain이 앞서 온다): 닿는 순간 안쪽에서 찢어지듯 열린다 */
    cloakfall() {
      const { W, floor } = view();
      const { x, y, z } = front();
      for (const [s, hue, cx, cy, wide, long, lean] of CLOAK) put('cape', hue, { x: W * cx, y: floor * cy, vx: s * W * (1.7 - wide * 0.4), w: floor * long, h: W * wide, flip: s > 0, turn: s * -90 + lean, ms: 460, spin: s * -70, grow: [1.03, 1.12], fade: [0, 0.5], dry: 0.5, cover: 1 });
      gash(TARNSILVER, x, y, z * 0.94, 1);
      wings(16, () => [x + rnd(-0.1, 0.1) * W, y], () => [x + rnd(-0.75, 0.75) * W, floor * rnd(-0.15, 0.85)], { ms: [460, 860], big: [60, 170] });
      relic(8, LACE, WINE, x, y, { fast: [300, 1000], big: [30, 80], g: 700 });
    },
  } satisfies Record<string, Swoop>;
  const castleall = {
    /** 촛불이 솟구치고 촛농이 비처럼 튄다 */
    waxrain(from, _k, kind) {
      const { W, floor } = view();
      const f = full();
      shade(W / 2, floor * 0.55, W * 1.12, floor * 1.05, { ms: 560, a: 0.78, hue: GLOAM });
      for (const s of [-1, 0, 1]) put('relic', s ? CANDLEDIM : CANDLE, { n: CANDLELIT, x: from.x + s * from.w * 0.26, y: from.y - from.h * (s ? 0.2 : 0.34), w: f * 0.2, h: f * (s ? 0.34 : 0.44), ms: 520, wait: s ? 40 : 0, grow: [0.5, 1.1], fade: [0.05, 0.45] });
      for (let i = 0; i < 6; i++) {
        const x = W * (0.08 + i * 0.168);
        put('splash', [0xe8d8b8, 0x7a6040], { x, y: floor * (0.86 + (i % 2) * 0.08), w: W * 0.13 + 50, h: floor * 0.24, ms: 520, wait: 60 + i * 26, fade: [0, 0.35], cover: 0.95 });
        waxen(x, floor * (0.8 + (i % 2) * 0.1), f * 0.13, { wait: 60 + i * 26, n: 4 });
      }
      spray(24, [BEAD, DROP], coat(kind), from.x, from.y - from.h * 0.3, { along: true, dir: -90, wide: 180, fast: [380, 1300], g: 1700, big: [14, 38], cover: 0.95 });
    },
    /** 면사포가 화면을 가로질러 끌린다 */
    veilsweep(_f, _k, kind) {
      const { W, floor } = view();
      const f = full();
      shade(W / 2, floor * 0.55, W * 1.12, floor * 1.05, { ms: 580, a: 0.74, hue: GLOAM });
      for (const [i, y] of [0.3, 0.56, 0.82].entries()) flow(GAUZE, i % 2 ? [W * 1.14, floor * (y - 0.12)] : [-W * 0.14, floor * (y - 0.1)], i % 2 ? [-W * 0.14, floor * (y + 0.06)] : [W * 1.14, floor * (y + 0.04)], f * (0.24 - i * 0.03), { art: 'cloth', wait: i * 70, bow: (i % 2 ? -1 : 1) * floor * 0.12, ms: 640, wipe: 0.34, cover: 0.85, a: 0.8 });
      relic(16, LACE, coat(kind), W / 2, floor * 0.6, { from: W * 0.2, fast: [120, 620], g: 240, big: [24, 66], ms: [800, 1300] });
    },
    /** 가면과 부채, 넓은 치맛자락이 둥글게 휘돈다 */
    masquerade(_f, _k, kind) {
      const { W, floor } = view();
      const f = full();
      shade(W / 2, floor * 0.55, W * 1.15, floor * 1.05, { ms: 600, a: 0.8, hue: GLOAM });
      for (const [i, s] of [1, -1].entries()) drape(WINE, [W * (0.5 + s * 0.66), floor * (0.16 + i * 0.1)], [W * (0.5 - s * 0.62), floor * (0.92 - i * 0.16)], f * 0.32, { wait: i * 80, bow: s * f * 0.36, ms: 680 });
      put('ring', OLDGOLD, { n: 1, x: W / 2, y: floor * 0.76, w: W * 1.24, h: floor * 0.46, ms: 640, wait: 40, grow: [0.24, 1.08], fade: [0, 0.6], a: 0.7, cover: 0.7 });
      relic(20, [LACE, PORCE], coat(kind), W / 2, floor * 0.56, { from: W * 0.14, wait: 60, fast: [240, 980], g: 420, big: [24, 72], ms: [700, 1200] });
    },
    /** 몸이 박쥐 떼로 흩어져 모두를 스친다(scattered가 앞서 온다) */
    batstorm() {
      const { W, floor } = view();
      const f = full();
      for (const [i, y] of [0.26, 0.52, 0.78].entries()) flow(i === 1 ? NIGHTFAR : NIGHTWING, i % 2 ? [W * 1.2, floor * y] : [-W * 0.2, floor * (y - 0.06)], i % 2 ? [-W * 0.2, floor * (y + 0.08)] : [W * 1.2, floor * (y + 0.06)], f * (0.42 + (i % 2) * 0.12), { art: 'batstream', wait: i * 50, bow: (i % 2 ? -1 : 1) * floor * 0.14, ms: 560, wipe: 0.5, cover: 1 });
      wings(10, () => [rnd(0.2, 0.8) * W, floor * rnd(0.2, 0.7)], () => [rnd(-0.1, 1.1) * W, floor * rnd(0.1, 0.9)], { big: [90, 220], far: 0.2, ms: [300, 520], late: 90 });
      gash(TARNSILVER, W * 0.25, floor * 0.62, f * 0.36, -1, { turn: -8 });
      gash(TARNSILVER, W * 0.75, floor * 0.7, f * 0.3, 1, { wait: 105, turn: 14, h: 0.9 });
    },
  } satisfies Record<string, Swoop>;
  const parlor = {
    /** 닳은 만큼을 실로 감아 간다: 사람마다 한 가닥, 들이켜면 세 가닥(ms 안에 닿는다) */
    sipped(faces: Box[], b: Box, big: boolean, ms: number) {
      const n = big ? 3 : Math.max(2, faces.length);
      for (let i = 0; i < n; i++) {
        const c = faces[i % faces.length];
        const [x0, y0] = [c.x + (i - (n - 1) / 2) * 10, view().floor - 4];
        const [x1, y1] = [b.x, b.y - b.h * 0.06];
        const [turns, r, turn0] = [rnd(0.9, 1.35), Math.min(64, Math.hypot(x1 - x0, y1 - y0) * 0.13) * (big ? 1.2 : 1), i * 2.1 + rnd(0, 1)];
        const [nx, ny] = [-(y1 - y0), x1 - x0].map((v) => v / (Math.hypot(x1 - x0, y1 - y0) || 1));
        put('gust', THREAD, { x: 0, y: 0, w: big ? 17 : 12, ms: ms * 1.12, wait: i * 26, wipe: 0.62, fade: [0, 0.3], cover: 0.5, path: (u, k) => {
          const s = Math.sin(u * turns * Math.PI * 2 + turn0 + k * 4) * r * Math.sin(u * Math.PI) ** 0.7;
          return [x0 + (x1 - x0) * u + nx * s, y0 + (y1 - y0) * u + ny * s];
        } });
      }
      put('ring', THREAD, { n: 1, x: b.x, y: b.y, w: b.w * (big ? 1.1 : 0.7), h: b.h * (big ? 0.8 : 0.5), ms: 300, wait: ms * 0.72, grow: [1.15, 0.4], fade: [0.3, 0.4], a: big ? 0.6 : 0.4, cover: 0.3 });
    },
    /** 다 막았다: 가다 만 실이 끊어져 두 끝이 튕겨 돌아간다 */
    snapped(c: Box, b: Box) {
      const y0 = view().floor - 4;
      const [mx, my] = [c.x + (b.x - c.x) * 0.46, y0 + (b.y - y0) * 0.46];
      for (const [i, far] of [0, 1].entries()) {
        const [x0, y1, x1] = far ? [b.x, b.y, mx] : [c.x, y0, mx];
        put('gust', THREAD, { x: 0, y: 0, w: 14, ms: 110, wipe: 0.4, fade: [0, 0], cover: 0.5, path: (u) => [x0 + (x1 - x0) * u, y1 + (my - y1) * u + Math.sin(u * 5) * 8] });
        // 끊어진 끝은 말리며 제 쪽으로 튄다
        for (let q = 0; q < 2; q++) put('gust', q ? TARNSILVER : THREAD, { x: 0, y: 0, w: q ? 7 : 14, ms: 380, wait: 100 + q * 20, wipe: 0.02, fade: [0, 0.6], cover: 0.5, path: (u, k) => {
          const back = 1 - k * 0.62;
          const e = u * back;
          const curl = u ** 3 * (30 + k * 60);
          return [x0 + (x1 - x0) * e + Math.cos(u * 6 + k * 7 + i * 3 + q) * curl, y1 + (my - y1) * e + Math.sin(u * 6 + k * 7 + i * 3 + q) * curl];
        } });
      }
      spray(9, [SLIVER, GLINT], THREAD, mx, my, { wait: 100, fast: [160, 620], big: [10, 24], g: 500, ms: [260, 520] });
    },
    /** 촛불이 하나 꺼진다, 켜진다 */
    doused: (x: number, y: number, z: number, wait = 0) => wisp(x, y, z * 1.5, { wait, ms: 800, a: 0.4 }),
    kindled(x: number, y: number, z: number, wait = 0) {
      put('relic', CANDLE, { n: CANDLELIT, x, y: y - z * 0.12, w: z * 0.42, h: z * 0.62, ms: 420, wait, grow: [0.3, 1.1], fade: [0.1, 0.6] });
    },
    /** 망토가 좌우에서 솟아 화면을 덮는다(ms 뒤에 닿는다). 얼굴과 체력의 칸은 비운다 */
    curtain(b: Box, ms: number) {
      const { W, floor } = view();
      shade(W / 2, floor * 0.5, W * 1.2, floor * 1.1, { ms: ms + 120, a: 0.7, hue: GLOAM });
      for (const [s, hue, cx, cy, wide, long, lean, off] of CLOAK) {
        const late = ms * (0.06 + off);
        // 닿기 조금 앞서 다 닫혀 화면이 천으로 덮이고, 그대로 버틴다
        const go = ms * 0.82 - late;
        const size = { w: floor * long, h: W * wide, flip: s > 0, cover: 1 };
        // 끝자락이 바깥에 들려 있다가 제 무게로 돌아 내려오며 닫힌다
        put('cape', hue, { ...size, x: W * (cx + s * 1.1), y: floor * (cy - 0.16), to: [W * cx, floor * cy], bow: s * floor * 0.1, turn: s * -90 + lean + s * -46, spin: (s * 46 * 1000) / go, ms: go, wait: late, grow: [0.94, 1.03], fade: [0.06, 0] });
        put('cape', hue, { ...size, x: W * cx, y: floor * cy, turn: s * -90 + lean, ms: ms * 0.18 + 50, wait: ms * 0.82 - 10, grow: [1.03, 1.05], fade: [0, 0] });
      }
      wings(9, () => [b.x + rnd(-0.3, 0.3) * W, floor * rnd(0.3, 0.8)], () => [W * rnd(0, 1), floor * rnd(0, 0.5)], { ms: [380, 620], late: ms * 0.4 });
    },
    /** 군주의 몸이 박쥐로 풀려 나간다(ms 동안) */
    scattered(b: Box, ms: number) {
      const { W, floor } = view();
      shade(W / 2, floor * 0.5, W * 1.2, floor * 1.1, { ms: ms + 260, a: 0.34, hue: GLOAM });
      smoke(NIGHTFAR, b.x, b.y, b.h * 0.8, { ms: 640, a: 0.8 });
      wings(34, () => [b.x + rnd(-0.36, 0.36) * b.w, b.y + rnd(-0.4, 0.4) * b.h], () => [rnd(-0.15, 1.15) * W, floor * rnd(-0.1, 0.9)], { ms: [ms * 0.8, ms * 1.3], late: ms * 0.4, big: [70, 190] });
      // 눈앞을 스치는 큰 박쥐 셋: 빨라서 번져 보인다(옅은 조각을 조금 어긋나게 겹친다)
      for (const [i, [x0, y0, x1, y1, q]] of [[-0.3, 0.7, 1.3, 0.02, 0.62], [1.3, 0.42, -0.3, 0.5, 0.76], [0.1, 1.05, 1.2, 0.3, 0.5]].entries()) {
        const w = Math.max(W, floor) * q;
        for (let j = 0; j < 2; j++) put('batwing', NEARWING, { x: W * x0, y: floor * y0, to: [W * x1, floor * y1], bow: floor * 0.1, w, h: w * 0.62, flip: x1 < x0, turn: (x1 < x0 ? 1 : -1) * 14, ms: 460, wait: ms * (0.3 + i * 0.34) + j * 13, grow: [0.9, 1.15], fade: [0.1, 0.2], a: j ? 0.4 : 0.75, cover: j ? 0.4 : 0.85 });
      }
    },
    /** 흩어진 박쥐가 다시 한 몸으로 모인다 */
    regathered(b: Box, ms: number) {
      const { W, floor } = view();
      wings(26, () => [rnd(-0.1, 1.1) * W, floor * rnd(-0.1, 0.85)], () => [b.x + rnd(-0.24, 0.24) * b.w, b.y + rnd(-0.34, 0.34) * b.h], { ms: [ms * 0.6, ms], late: ms * 0.3, big: [60, 150] });
      smoke(NIGHTFAR, b.x, b.y, b.h * 0.7, { wait: ms * 0.5, ms: 620, a: 0.6 });
    },
    /** 샹들리에가 위에서 떨어진다(ms 뒤에 닿는다): 바닥의 그림자가 커진다 */
    dropped(ms: number, kind: string) {
      const { W, floor } = view();
      const { x, z } = front();
      shade(W / 2, floor * 0.5, W * 1.15, floor * 1.1, { ms: ms + 80, a: 0.62, hue: GLOAM });
      put('smoke', GLOAM, { n: 3, x, y: floor * 0.93, w: z * 1.5, h: z * 0.3, ms: ms + 30, grow: [0.25, 1.1], fade: [0.2, 0.02], a: 0.95, cover: 1 });
      put('chandelier', coat(kind), { x, y: -z * 0.8, to: [x, floor * 0.54], pull: true, w: z * 1.34, h: z * 1.2, turn: -6, spin: 26, ms: ms * 0.46, wait: ms * 0.54, fade: [0.02, 0], cover: 1 });
      for (let i = 0; i < 5; i++) spray(1, BEAD, [0xf4e8d0, 0xa88c64], x + (i - 2) * z * 0.2, 0, { wait: ms * (0.1 + i * 0.09), dir: 90, wide: 6, fast: [300, 500], g: 1200, big: [14, 26], ms: [500, 640] });
    },
    /** 맞은 몸: 쇠는 흰 불꽃, 도자기와 액자는 흰 조각과 금빛 조각, 나머지는 먼지와 실밥 */
    struck(b: Box, what: string, big: boolean) {
      const s = size(b);
      const [x, y] = [b.x + rnd(-0.12, 0.12) * s, b.y + rnd(-0.1, 0.12) * s];
      if (what === 'iron') spray(big ? 18 : 10, [STREAK, SLIVER], CANDLE, x, y, { along: true, fast: [320, 1200], big: [14, 38], ms: [260, 560] });
      else if (what === 'white' || what === 'gilt') {
        relic(big ? 14 : 8, PORCE, PORCELAIN, x, y, { fast: [260, 1000], big: [20, 58], g: 1500 });
        if (what === 'gilt') relic(big ? 7 : 4, PORCE, OLDGOLD, x, y, { fast: [220, 840], big: [18, 46], g: 1500 });
      } else if (what === 'bats') wings(big ? 9 : 5, () => [x, y], () => [x + rnd(-1, 1) * b.w, y + rnd(-0.7, 0.4) * b.h], { big: [36, 86], late: 40, far: 0.3, ms: [360, 620] });
      else drift(big ? 10 : 6, [ASH, FLAKE], ASHES, { x, y, w: b.w * 0.4, h: b.h * 0.3 }, { late: 60, ms: [420, 760] });
    },
    /** 쓰러진 몸이 꺼진 촛불처럼 스러진다: 가는 연기, 몸마다의 조각 */
    faded(b: Box, what: string) {
      const s = size(b);
      shade(b.x, b.y, s * 1.6, s * 1.5, { ms: 760, a: 0.58, hue: GLOAM });
      put('impact', NIGHTFAR, { x: b.x, y: b.y, w: s * 1.1, h: s * 1.1, ms: 380, turn: rnd(0, 360), grow: [0.6, 1.12], fade: [0, 0.4], cover: 0.8 });
      if (what === 'bats') wings(20, () => [b.x + rnd(-0.3, 0.3) * b.w, b.y + rnd(-0.3, 0.3) * b.h], () => [b.x + rnd(-1.6, 1.6) * b.w, b.y - b.h * rnd(0.3, 1.5)], { ms: [600, 1100], late: 200 });
      else if (what === 'white' || what === 'gilt') relic(24, PORCE, what === 'gilt' ? OLDGOLD : PORCELAIN, b.x, b.y, { fast: [200, 900], g: 1800, big: [26, 84], ms: [600, 1100] });
      else if (what === 'iron') spray(20, [METAL, SLIVER], TARNSILVER, b.x, b.y, { fast: [200, 900], g: 1800, big: [22, 62], ms: [560, 1000] });
      else if (what === 'pages') relic(20, LEAFLET, PAGE_FORE, b.x, b.y, { fast: [160, 700], g: 260, big: [36, 96], ms: [900, 1500] });
      for (let i = 0; i < 3; i++) wisp(b.x + (i - 1) * b.w * 0.24, b.y + b.h * 0.2, b.h * (0.8 + (i % 2) * 0.24), { wait: 160 + i * 90, ms: 1100, a: 0.5 });
      drift(18, [ASH, FLAKE], ASHES, { ...b, w: b.w * 0.8, h: b.h * 0.8 }, { wait: 160, late: 340, vy: [-300, -70], ms: [800, 1400] });
    },
    /** 군주: 촛불이 모두 꺼지고 몸이 박쥐가 되어 달빛 속으로 흩어진다(ms 동안) */
    lordFaded(b: Box, ms: number) {
      const { W, floor } = view();
      shade(W / 2, floor * 0.5, W * 1.25, floor * 1.2, { ms: ms + 300, a: 0.3, hue: GLOAM });
      put('beam', [0x9fb0d0, 0x3c4a6c], { n: 0, x: b.x, y: floor * 0.98, w: Math.min(W * 0.9, b.h * 0.8), h: floor * 1.2, foot: 0.95, ms: ms * 1.25, grow: [0.9, 1], fade: [0.1, 0.4], a: 0.44, cover: 0.1 });
      for (let i = 0; i < 4; i++) wings(16, () => [b.x + rnd(-0.34, 0.34) * b.w, b.y + rnd(-0.4, 0.4) * b.h], () => [b.x + rnd(-0.6, 0.6) * W, -floor * rnd(0.1, 0.4)], { wait: ms * (0.06 + i * 0.15), late: ms * 0.16, ms: [700, 1300], big: [60, 170] });
      for (let i = 0; i < 6; i++) smoke(NIGHTFAR, b.x + (i - 2.5) * b.w * 0.14, b.y + b.h * 0.2, b.h * 0.4, { wait: ms * (0.3 + i * 0.05), ms: 1300, a: 0.6, vy: -100 });
    },
    /** 군주가 들어온 뒤: 박쥐 몇이 위로 흩어지고 어둠이 걷힌다 */
    entered() {
      const { W, floor } = view();
      for (let i = 0; i < 4; i++) smoke(NIGHTFAR, W * (0.1 + i * 0.27), floor * 0.9, floor * 0.55, { ms: 1100, wait: i * 60, a: 0.7, cover: 0.9 });
      wings(18, () => [W * rnd(0.2, 0.8), floor * rnd(0.4, 0.8)], () => [W * rnd(-0.1, 1.1), -floor * rnd(0.05, 0.3)], { ms: [700, 1200], late: 300 });
    },
  };

  // ── 역린. 얼음은 회청색이고 빛은 비늘의 틈과 금화에서만 난다. ──
  const rime: Hue = [0xe2edf2, 0x495971];
  const midnight: Hue = [0x273040, 0x070912];
  const minted: Hue = [0xffcf6a, 0x804016];
  const scalesplit: Hue = [0xfff2ac, 0xdd7b13];
  const coins = 0, scaleBit = 1, icicle = 2, teeth = 3, cinder = 4, hook = 5;
  const scatter = (n: number, bit: number, hue: Hue, x: number, y: number, o: Parameters<typeof spray>[5] = {}) =>
    spray(n, bit, hue, x, y, { art: 'hoard', g: 1350, fast: [280, 960], cover: 1, big: [18, 48], ...o });
  function snapFangs(k: number, span: number, hue: Hue) {
    const { x, y, z } = front();
    const w = z * span;
    const side = k % 2 ? -1 : 1;
    for (const s of [-1, 1]) {
      put('hoard', hue, { n: teeth, x: x + w * 0.11 * side, y: y - s * w * 0.37, w, h: w * 0.54, turn: s * side * 12 + (s < 0 ? 180 : 0), to: [x, y - s * w * 0.04], ms: 290, fade: [0.05, 0.57], cover: 1, dry: 0.75 });
    }
  }
  function splitIce(x: number, y: number, z: number) {
    put('floe', rime, { x, y, w: z, h: z * 0.84, foot: 0.88, ms: 510, grow: [0.23, 1.15], cover: 1, dry: 0.82, fade: [0.02, 0.65] });
    scatter(16, icicle, rime, x, y, { wide: 142, fast: [500, 1400], big: [32, 92] });
  }
  function cleave(s: number, thickness: number) {
    const { x, y, z } = front();
    const a: Spot = [x - s * z * 0.48, y - z * 0.55];
    const b: Spot = [x + s * z * 0.45, y + z * 0.62];
    for (const rim of [true, false]) flow(rim ? midnight : rime, a, b, thickness * (rim ? 1.6 : 1), { art: 'edge', ms: 350, bow: s * z * 0.12, wipe: 0.29, cover: 1 });
    scatter(5, cinder, minted, x, y, { dir: s > 0 ? 5 : 165, wide: 95, wait: 50 });
  }
  const dragon = {
    whelp(_b, k) {
      snapFangs(k, 0.43, minted);
      scatter(6, scaleBit, minted, front().x, front().y);
    },
    kobold(_b, k) {
      const { x, y, z } = front();
      const s = k % 2 ? -1 : 1;
      put('hoard', SLATE, { n: hook, x: x + s * z * 0.22, y: y - z * 0.24, w: z * 0.32, turn: s * 43, to: [x - s * z * 0.1, y + z * 0.19], ms: 210, spin: s * 90, cover: 1 });
      scatter(4, coins, minted, x, y, { wide: 136 });
    },
    chestmaw() {
      snapFangs(0, 0.72, [0xffe2b4, 0x6a3f22]);
      scatter(22, coins, minted, front().x, front().y, { big: [24, 66], wait: 70 });
    },
    icewolf(_b, k) {
      snapFangs(k, 0.52, rime);
      scatter(9, icicle, rime, front().x, front().y);
    },
    snowape() {
      const { x, y, z } = front();
      put('crack', SLATE, { x, y, w: z * 1.6, h: z, ms: 600, grow: [0.55, 1.2], cover: 1 });
      for (const s of [-1, 1]) flow(rime, [x, y], [x + s * z, y - z * 0.1], z * 0.21, { art: 'draft', bow: s * z * 0.1 });
      spray(22, FLAKE, rime, x, y, { wide: 180, fast: [250, 1040] });
    },
    iceserpent() {
      const { x, y, z } = front();
      snapFangs(0, 0.39, rime);
      for (const s of [-1, 1]) put('hoard', rime, { n: icicle, x: x + s * z * 0.1, y, w: z * 0.12, h: z * 0.69, turn: s * 12, ms: 310, vy: 420, dry: 0.9, cover: 1 });
    },
    relicblade() { cleave(1, 92); },
    frozenknight() {
      const { x, y, z } = front();
      cleave(-1, 130);
      splitIce(x, y + z * 0.36, z * 0.8);
    },
    wyrmkeeper(b) {
      const { x, y, z } = front();
      flow(minted, [b.x - b.w * 0.15, b.y - b.h * 0.35], [x, y + z * 0.38], z * 0.23, { art: 'jets', bow: z * 0.16, wipe: 0.25 });
      scatter(12, cinder, minted, x, y, { wait: 90 });
    },
    slayer() {
      cleave(-1, 68);
      const { x, y, z } = front();
      flow(SLATE, [x - z * 0.53, y + z * 0.18], [x + z * 0.64, y - z * 0.18], 98, { art: 'edge', wait: 100, wipe: 0.2, ms: 350 });
    },
    wyvern() {
      const { x, y, z } = front();
      for (const s of [-1, 1]) put('hoard', rime, { n: hook, x: x + s * 0.12 * z, y, w: z * 0.46, h: z * 0.68, vy: 420, turn: s * 17, ms: 340, wait: s > 0 ? 60 : 0, flip: s > 0, dry: 0.8, cover: 1 });
    },
    frostgiant() {
      const { x, y, z } = front();
      splitIce(x, y + z * 0.25, z * 0.76);
    },
    blackdragon(_b, k) {
      const { x, y, z } = front();
      const s = k % 2 ? -1 : 1;
      for (const rim of [true, false]) put('rake3', rim ? midnight : minted, { x: x + s * z * 0.08, y, w: (rim ? 1.08 : 1) * z * (k ? 0.78 : 0.63), h: z * (k ? 1.22 : 1), turn: k ? 13 : -6, flip: !!k, ms: 330, down: true, wipe: 0.3, cover: 1, fade: [0, 0.6], dry: 0.9 });
      scatter(12, cinder, scalesplit, x, y, { dir: s * 40 + 90, wide: 90, wait: 65 });
    },
  } satisfies Record<string, Swoop>;
  const lair = {
    drawSword(c: Box, b: Box, many: boolean) {
      const start: Spot = [c.x, c.y - c.h * 0.4];
      flow(SLATE, start, [b.x, b.y], 42, { art: 'edge', ms: 190, wipe: 0.54 });
      if (many) flow(rime, [b.x - b.w * 0.46, b.y - 54], [b.x + b.w * 0.37, b.y + 72], 65, { art: 'edge', ms: 240, bow: 28, a: 0.7 });
    },
    // 연달아 베어도 흰 빛이 쌓이지 않게 한 획씩 지운다.
    slash(b: Box, n: number, last: boolean) {
      const w = Math.min(full() * 0.91, size(b) * 1.68) * SLIM_ONE;
      const s = n % 2 ? -1 : 1;
      const cross = (d: number, wait: number) => {
        const start: Spot = [b.x - d * w * 0.54, b.y + w * 0.28];
        const end: Spot = [b.x + d * w * 0.5, b.y - w * (n ? 0.4 : 0.22)];
        flow(rime, start, end, w * (last ? 0.18 : 0.13), { art: 'edge', ms: last ? 340 : 240, wait, bow: d * w * 0.09, wipe: 0.33, cover: 1 });
      };
      cross(s, 0);
      if (last) cross(-s, 76);
      boom(rime, b.x, b.y, w * (last ? 0.58 : 0.34), { ms: 240, a: 0.72 });
      spray(8, STREAK, rime, b.x, b.y, { dir: s > 0 ? -22 : -152, along: true, wide: 58, fast: [320, 910] });
    },
    struck(b: Box, ice: boolean, reverse: boolean) {
      if (ice) scatter(9, icicle, rime, b.x, b.y);
      if (reverse) {
        scatter(13, scaleBit, scalesplit, b.x, b.y, { wide: 246, fast: [340, 1120] });
        flare(scalesplit, b.x, b.y, b.w * 1.9, { ms: 230 });
      }
    },
    close(b: Box) {
      const z = size(b);
      put('curled', SLATE, { x: b.x, y: b.y, w: z * 1.16, ms: 820, spin: -140, grow: [1.42, 0.64], fade: [0.32, 0.24], cover: 1 });
      scatter(9, scaleBit, SLATE, b.x, b.y, { wait: 620, wide: 174 });
    },
    frost(b: Box, to: Box) {
      flow(rime, [b.x, b.y], [to.x, to.y], 98, { art: 'draft', bow: -70, wipe: 0.64, ms: 540 });
      scatter(8, icicle, rime, to.x, to.y - to.h * 0.46, { wait: 300, big: [16, 42] });
    },
    wings() {
      const { W, floor } = view();
      for (const [beat, delay] of [180, 550].entries()) {
        for (const s of [-1, 1]) {
          const x = W * (0.5 + s * 0.44);
          const y = floor * (beat ? 0.81 : 0.64);
          const left = s < 0;
          flow(rime, [x, floor * (left ? 0.22 : 0.14)], [W * (left ? 0.6 : 0.24), y], floor * (beat ? 0.28 : 0.19), { art: 'draft', wait: delay - (left ? 120 : 62), ms: left ? 490 : 415, bow: -s * floor * (left ? 0.24 : 0.16), wipe: 0.32, cover: 1 });
          scatter(beat ? 13 : 6, coins, minted, W - x, y, { dir: s * 42 - 90, wide: 99, wait: delay, big: [24, 72], fast: [420, 1440] });
        }
        drift(28, FLAKE, rime, { x: W / 2, y: floor * 0.22, w: W, h: floor * 0.6 }, { vy: [290, 700], vx: [-270, 340], big: [9, 35], wait: delay, late: 160 });
      }
    },
    plunge(b: Box) {
      const { x, y, z } = front();
      flow(rime, [b.x + z * 0.33, -z * 0.2], [x, y + z * 0.26], z * 0.23, { art: 'draft', wait: 285, ms: 450, wipe: 0.5 });
      scatter(16, icicle, rime, x, y, { wait: 500, wide: 210, fast: [400, 1320] });
    },
    inhale(b: Box) {
      // 입가로 금빛 재가 빨려든다.
      for (let i = 0; i < 18; i++) {
        const d = full() * rnd(0.14, 0.43);
        const a = rnd(0.1, 3.8);
        put('hoard', minted, { n: cinder, x: b.x + Math.cos(a) * d, y: b.y + Math.sin(a) * d, w: rnd(11, 32), ms: rnd(410, 610), wait: rnd(0, 160), to: [b.x, b.y], pull: true, bow: d * 0.31, spin: 180, fade: [0.25, 0.12] });
      }
      shade(b.x, b.y, b.w * 0.56, b.h * 0.55, { hue: midnight, ms: 790 });
    },
    breath(b: Box) {
      const { W, floor } = view();
      const { x, y } = b;
      // 입에서 한 줄기로 뻗다가 가까이서 갈라진다. 앞쪽의 금빛 재가 마지막까지 남는다.
      for (const [i, side] of [0, 1, -1].entries()) {
        const wait = i * 95;
        const end = W * (0.48 + side * 0.52);
        flow(midnight, [x, y], [end, floor * 1.25], W * (i ? 0.78 : 0.52), { art: 'soot', wait, ms: 1460, bow: side * floor * 0.14, wipe: 0.15, cover: 1 });
        put('plume', i ? midnight : [0x43404a, 0x08090e], { x: end, y: floor * 0.55, w: W * (i ? 1.14 : 1.55), h: floor * 1.42, ms: 1720, wait: wait + 85, grow: [0.38, 1.22], spin: side * 16, flip: side === 1, vy: 58, fade: [0.12, 0.58], cover: 1, dry: 0.42 });
      }
      drift(43, cinder, minted, { x: W / 2, y: floor * 0.43, w: W, h: floor * 0.84 }, { art: 'hoard', vx: [-220, 260], vy: [42, 280], wait: 120, late: 860, ms: [620, 1080], big: [9, 42], spin: 240 });
    },
    charge(b: Box) {
      drift(12, cinder, minted, { ...b, w: b.w * 0.6 }, { art: 'hoard', vy: [-390, -150], big: [12, 42] });
      put('jets', minted, { x: b.x, y: b.y, w: b.h, h: b.w * 0.5, turn: -90, ms: 520, wipe: 0.58 });
    },
    fallen(b: Box, ice: boolean, lord: boolean) {
      const z = size(b);
      const y = footOf(b);
      smoke(midnight, b.x, y - z * 0.18, z * 1.22, { ms: 910, a: 0.8, cover: 1, vy: -80 });
      scatter(lord ? 24 : 12, ice ? icicle : scaleBit, ice ? rime : SLATE, b.x, b.y, { wide: 210 });
      if (lord) {
        drift(36, scaleBit, midnight, { ...b, h: b.h * 0.72 }, { art: 'hoard', vy: [40, 250], vx: [-130, 130], g: 750, spin: 240, big: [20, 72], late: 540 });
        for (const s of [-1, 1]) scatter(24, coins, minted, b.x + s * b.w * 0.15, y, { wait: 570, dir: -90 + s * 42, wide: 95, fast: [460, 1220], big: [18, 62] });
      }
    },
    landed() {
      const { W, floor } = view();
      for (const s of [-1, 1]) scatter(12, coins, minted, W * (0.5 + s * 0.22), floor * 0.94, { dir: -90 + s * 47, wide: 94, fast: [270, 940], big: [16, 54] });
    },
  };


  // ── 열기가 있는 곳. 큰 덩이는 검게, 틈으로 흐르는 용암만 밝게 둔다. ──
  const magma: Hue = [0xffdf86, 0xe02705];
  const crust: Hue = [0x64382d, 0x120e11];
  const coals: Hue = [0xff6322, 0x600e09];
  const obsidian: Hue = [0xb4aba7, 0x19151a];
  const sparks = (x: number, y: number, count: number, wait = 0, width = 0) => {
    spray(count, 2, magma, x, y, { art: 'cinders', fast: [230, 1080], wide: 145, big: [10, 38], g: 1080, wait, from: width, along: true });
  };
  const rockfall = (x: number, y: number, n: number, z: number, wait = 0) => spray(n, [1, 5], crust, x, y, { art: 'cinders', wide: 152, fast: [280, 1260], g: 1550, ms: [480, 1040], big: [z * 0.36, z], cover: 1, wait });
  const vent = (x: number, y: number, w: number, h: number, ms: number, wait = 0, turn = 0) => {
    const base = { x, y, ms, wait, turn, foot: 0.92, grow: [0.35, 1.18] as [number, number], fade: [0.05, 0.55] as [number, number], dry: 0.55, cover: 1 };
    put('lavajet', crust, { ...base, w: w * 1.18, h: h * 1.14 });
    put('lavajet', coals, { ...base, w, h, flip: true });
    put('lavajet', magma, { ...base, w: w * 0.57, h: h * 0.77 });
  };
  const smokeUp = (x: number, y: number, z: number, ms: number, wait = 0) => put('ashplume', ASHES, { x, y, w: z, h: z * 1.24, foot: 0.92, ms, wait, vy: -z * 0.31, grow: [0.45, 1.12], cover: 1, a: 0.84, dry: 0.48, fade: [0.16, 0.6] });
  const caldera = {
    change(b: Box, cool: boolean) {
      if (cool) smokeUp(b.x, b.y + 5, 87, 510);
      else sparks(b.x, b.y, 9);
    },
    gather(b: Box) {
      smokeUp(b.x, b.y + b.h * 0.42, Math.min(280, b.w * 0.85), 560);
      sparks(b.x, b.y + b.h * 0.26, 13, 60, b.w * 0.27);
    },
    stoke(b: Box) {
      const { W, floor } = view();
      const z = Math.min(W * 0.64, floor * 0.66);
      flow(coals, [b.x, b.y], [W / 2, floor + 24], z * 0.58, { art: 'firegust', ms: 620, bow: b.x < W / 2 ? -68 : 68, wipe: 0.54, cover: 1 });
      sparks(W / 2, floor, 28, 310, z * 0.31);
      vent(W / 2, floor + 12, z * 1.25, z * 0.64, 500, 320);
    },
    chips(b: Box) {
      rockfall(b.x, b.y, 9, 42);
      sparks(b.x, b.y, 9);
    },
    rumble() {
      const { W, floor } = view();
      shade(W / 2, floor * 0.54, W * 1.6, floor * 1.7, { hue: crust, ms: 1120, a: 0.84 });
      put('fault', magma, { x: W * 0.5, y: floor * 0.9, w: W * 1.24, h: floor * 0.36, ms: 880, wait: 40, wipe: 0.55, cover: 1 });
      sparks(W / 2, floor * 0.93, 30, 225, W * 0.43);
    },
    burst() {
      const { W, floor } = view();
      for (const [u, z, wait, turn] of [
        [0.48, 1.46, 0, -6],
        [0.14, 0.93, 68, 18],
        [0.83, 1.18, 107, -21],
      ]) {
        const x = W * u;
        vent(x, floor, W * 0.85, floor * z, 850, wait, turn);
        rockfall(x, floor * 0.68, 14, Math.min(W * 0.19, 124), wait);
        sparks(x, floor * 0.45, 19, wait, W * 0.22);
        smokeUp(x, floor, Math.min(W, floor) * 0.68, 900, wait + 220);
      }
    },
    bolt(all: boolean) {
      const { W, floor } = view();
      for (const [u, wait] of all
        ? [
            [0.31, 0],
            [0.66, 58],
            [0.86, 92],
          ]
        : [[0.49, 0]]) {
        const x = W * u;
        put('drybolt', [0xfffef5, 0x918887], { x, y: floor * 0.37, w: W * (all ? 0.51 : 0.77), h: floor * 1.19, ms: 124, wait, wipe: 0.14, down: true, cover: 1, flip: u < 0.5 });
        rockfall(x, floor * 0.83, 8, 55, wait);
        smokeUp(x, floor * 0.88, floor * 0.44, 500, wait);
      }
    },
    wings(b: Box, big: boolean) {
      const { W, floor } = view();
      const z = Math.max(b.w * 0.92, W * 0.79);
      for (const s of [-1, 1]) {
        const x = b.x + s * z * 0.38;
        for (const [n, hue] of [coals, crust].entries()) {
          put('coalwing', hue, {
            x,
            y: b.y + floor * 0.14,
            w: z,
            h: floor * (0.98 - n * 0.06),
            foot: 0.77,
            turn: s * (big ? 32 : 55),
            spin: -s * (big ? 55 : 120),
            flip: s < 0,
            wait: s < 0 ? 30 : 0,
            ms: big ? 1030 : 660,
            grow: [0.4, 1.38],
            fade: [0.18, 0.36],
            cover: 1,
            dry: 0.35,
          });
        }
        sparks(x, b.y, 17, 180, b.h * 0.33);
      }
      if (big) {
        // 0.8초에 첫 불깃이 꽂히고 1.5초까지 앞뒤로 갈라져 비스듬히 쏟아진다.
        for (const [u, v1, lag, size] of [
          [0.51, 0.86, 0, 0.81],
          [0.18, 0.72, 84, 0.47],
          [0.86, 0.79, 167, 0.65],
          [0.66, 0.95, 304, 0.86],
          [0.35, 0.82, 346, 0.55],
          [0.06, 0.88, 516, 0.78],
          [0.94, 0.62, 590, 0.41],
          [0.42, 0.98, 689, 1.03],
        ]) {
          const x = W * u,
            y = floor * v1,
            h = floor * size,
            turn = 8 + u * 26;
          for (const [n, hue] of [magma, crust].entries()) {
            const pin = { n: 0, w: h * (0.8 - n * 0.12), h: h * (1 - n * 0.06), turn, foot: 0.93, cover: 1 };
            put('cinders', hue, { ...pin, x: x + floor * 0.38, y: -30, ms: 190, wait: 610 + lag, to: [x, y], pull: true, fade: [0.04, 0.02] });
            put('cinders', hue, { ...pin, x, y, ms: 510, wait: 798 + lag, fade: [0.01, 0.62], dry: 0.66, vy: 35 });
          }
          sparks(x, y, 9, 800 + lag);
          rockfall(x, y, 4, 43, 800 + lag);
        }
      }
    },
    impact(big: boolean) {
      const { W, floor } = view();
      if (big) return rockfall(W * 0.5, floor * 0.88, 17, 90);
      for (const [h, t, z] of [
        [0.46, 0, 0.58],
        [0.68, 62, 0.38],
        [0.28, 144, 0.72],
      ]) {
        flow(coals, [-W * 0.23, floor * (h + 0.36)], [W * 1.24, floor * h], floor * z, { art: 'firegust', wait: t, bow: -floor * 0.32, ms: 720, wipe: 0.45, cover: 1 });
        flow(magma, [-W * 0.16, floor * (h + 0.34)], [W * 1.18, floor * h], floor * z * 0.55, { art: 'firegust', wait: t + 35, bow: -floor * 0.26, ms: 590, wipe: 0.42, cover: 1 });
      }
      sparks(W / 2, floor * 0.64, 40, 0, W * 0.46);
    },
    crumble(b: Box, lord: boolean) {
      const { floor } = view();
      const count = lord ? 7 : 2;
      for (let j = 0; j < count; j++) {
        const y = b.y + b.h * (j / count - 0.36);
        const wait = (lord ? 180 : 115) * j;
        spray(lord ? 26 : 10, [FLAKE, ASH], ASHES, b.x, y, { from: b.w * 0.4, dir: 24, wide: 110, fast: [65, 430], big: [12, 53], wait, g: 280 });
        smokeUp(b.x + rnd(-0.24, 0.24) * b.w, y + 44, b.h * 0.52, 680, wait);
      }
      if (lord) put('cinders', magma, { n: 0, x: b.x, y: b.y, w: 126, h: 136, turn: -50, spin: -33, wait: 740, ms: 1850, to: [b.x - b.w * 0.08, floor * 0.87], bow: 82, cover: 1, fade: [0.16, 0.32] });
    },
  };
  const volcano = {
    cinderhound(_b, k) {
      const { x, y, z } = front();
      for (const s of [-1, 1]) put('cinders', magma, { n: 3, x: x + (k ? 1 : -1) * z * 0.11, y: y + s * z * 0.1, w: z * 0.53, h: z * 0.45, turn: (s > 0 ? 180 : 0) + k * 28, ms: 300, vy: -s * 310, cover: 1, dry: 0.5 });
      sparks(x, y, 15);
    },
    sparkflock(b, k) {
      const { x, y, z } = front();
      for (let i = 0; i < 9; i++) put('cinders', magma, { n: 2, x: b.x, y: b.y, w: rnd(36, 89), h: z * 0.36, to: [x + rnd(-0.42, 0.42) * z, y + rnd(-0.26, 0.45) * z], bow: rnd(-124, 124), wait: i * 12, ms: 320, turn: k * 37, cover: 1 });
    },
    magmacrab() {
      const { x, y, z } = front();
      for (const s of [-1, 1]) put('firesickle', coals, { x: x + s * z * 0.19, y, w: z * 0.63, h: z * 0.9, vx: -s * 810, drag: 4, flip: s < 0, ms: 420, wait: s < 0 ? 0 : 65, turn: s * 19, cover: 1, dry: 0.5 });
      rockfall(x, y, 14, 53, 110);
    },
    lavaslug(b) {
      const { x, y, z } = front();
      flow(magma, [b.x, b.y], [x, y + z * 0.43], z * 0.36, { art: 'firegust', ms: 530, wipe: 0.42, cover: 1, bow: 93 });
      vent(x, y + z * 0.4, z * 0.8, z * 0.46, 420, 115);
    },
    glassblade() {
      const { x, y, z } = front();
      flow(obsidian, [x + z * 0.44, y - z * 0.59], [x - z * 0.31, y + z * 0.58], z * 0.31, { art: 'basaltblade', ms: 330, wipe: 0.28, cover: 1 });
      spray(14, 4, obsidian, x, y, { art: 'cinders', big: [34, 121], cover: 1 });
    },
    smokewraith(_b, k) {
      const { x, y, z } = front();
      const s = k ? 1 : -1;
      flow(ASHES, [x + s * z * 0.52, y + z * 0.45], [x - s * z * 0.63, y - z * 0.35], z * 0.57, { art: 'ashgust', ms: 540, wipe: 0.5, bow: s * 154, cover: 1 });
      smokeUp(x, y + z * 0.3, z * 0.72, 510);
    },
    basaltape() {
      const { x, y, z } = front();
      put('cinders', obsidian, { n: 5, x, y: y - z * 0.23, w: z * 0.73, h: z * 0.7, vy: 920, spin: 76, ms: 450, cover: 1, dry: 0.52 });
      rockfall(x, y + z * 0.3, 21, 87, 110);
    },
    ashwalker(b) {
      const { x, y, z } = front();
      flow(ASHES, [b.x, b.y], [x, y + z * 0.39], z * 0.45, { art: 'ashgust', bow: 134, ms: 540, wipe: 0.35, cover: 1 });
      spray(18, 4, obsidian, x, y, { art: 'cinders', wide: 81, dir: 85, big: [36, 95] });
    },
    emberdancer(_b, k) {
      const { x, y, z } = front();
      put('firesickle', magma, { x, y, w: z * 0.78, h: z * 0.69, turn: k * 97, spin: 390, flip: k % 2 === 1, ms: 345, wipe: 0.28, cover: 1 });
      sparks(x, y, 13);
    },
    boltcatcher() {
      caldera.bolt(false);
    },
    lavagiant() {
      const { x, y, z } = front();
      put('cinders', coals, { n: 5, x, y, w: z * 0.81, h: z * 0.92, ms: 420, turn: 25, vy: 630, cover: 1, dry: 0.41 });
      vent(x, y + z * 0.43, z * 1.2, z * 0.98, 630, 88);
      rockfall(x, y, 22, 96, 90);
    },
    thunderbeast(_b, k) {
      const { x, y, z } = front();
      put('taloncut', obsidian, { x, y, w: z * 0.79, h: z * 0.7, ms: 290, turn: k ? 68 : -18, flip: !!k, down: true, wipe: 0.33, cover: 1 });
      smokeUp(x, y + z * 0.41, z * 0.43, 480);
    },
    phoenix(_b, k) {
      const { x, y, z } = front();
      put('taloncut', magma, { x: x + (k ? 1 : -1) * z * 0.11, y, w: z * 0.89, h: z * (k ? 0.83 : 1), ms: 340, turn: k ? 18 : -8, flip: !!k, down: true, wipe: 0.29, cover: 1, dry: 0.46 });
      sparks(x, y, 20, 72, z * 0.23);
    },
  } satisfies Record<string, Swoop>;

  // ── 모래늪이 있는 곳의 적(art.ts bone) ──
  const rubble = (n: number, bit: number | readonly number[], hue: Hue, x: number, y: number, o: Parameters<typeof spray>[5] = {}) => spray(n, bit, hue, x, y, { art: 'oddment', big: [20, 54], ms: [440, 900], g: 1500, cover: 0.95, ...o });
  /** 굵은 모래 알갱이가 튄다. 뿌옇지 않게 덩이와 알갱이로 */
  const grit1 = (n: number, x: number, y: number, o: Parameters<typeof spray>[5] = {}) => {
    rubble(Math.ceil(n * 0.4), CLOD, DUNESAND, x, y, { big: [22, 60], ...o });
    spray(n, [DOT, FLAKE], DUNESAND, x, y, { big: [8, 22], g: 1500, ms: [380, 820], ...o, art: 'bits' });
  };
  /** 모래가 바닥에서 부채꼴로 솟는다 */
  const spout = (hue: Hue, x: number, y: number, w: number, h: number, o: { wait?: number; ms?: number; a?: number; turn?: number } = {}) => {
    const one = { x, y, foot: 0.97, flip: Math.random() < 0.5, turn: o.turn ?? 0, ms: o.ms ?? 520, wait: o.wait, grow: [0.5, 1.12] as [number, number], fade: [0.02, 0.45] as [number, number], cover: 1, dry: 0.4 };
    put('upburst', SANDRIM, { ...one, w: w * 1.1 + 6, h: h * 1.05 + 6, a: (o.a ?? 1) * 0.85 });
    put('upburst', hue, { ...one, w, h, a: o.a });
  };
  /** 바람에 실린 모래 획 하나 */
  const gust1 = (hue: Hue, a: Spot, b: Spot, w: number, o: { wait?: number; ms?: number; bow?: number; a?: number } = {}) => {
    flow(SANDRIM, a, b, w * 1.24 + 4, { art: 'sandlash', wipe: 0.42, ...o, a: (o.a ?? 1) * 0.8, cover: 1 });
    flow(hue, a, b, w, { art: 'sandlash', wipe: 0.42, cover: 0.95, ...o });
  };
  const dusk = (x: number, y: number, w: number, h: number, ms: number, a = 0.76) => shade(x, y, w, h, { ms, a, hue: DUSKSAND });
  const bone = {
    /** 마른 턱이 좌우에서 번갈아 문다 */
    jackalsnap(_f, k, kind) {
      const { x, y, z } = front();
      const s = k % 2 ? -1 : 1;
      if (!k) dusk(x, y, z * 1.4, z * 1.2, 460);
      const at = x - s * z * 0.15;
      put('foe', coat(kind), { n: 0, x: at, y: y + z * 0.02, w: z * 0.8, h: z * 0.76, turn: s * 13, ms: 360, grow: [1.4, 0.9], fade: [0.08, 0.45], dry: 0.4, cover: 1 });
      rubble(8, [BONECHIP, STONECHIP], DRYBONE, at, y, { wait: 80, fast: [240, 900] });
      grit1(8, at, y + z * 0.2, { wait: 70, dir: -90, wide: 160 });
    },
    /** 풍뎅이 떼가 0.75초에 걸쳐 발밑을 와르르 쓸고 간다 */
    scarabrush(_f, k, kind) {
      const { W, floor } = view();
      const { x, y, z } = front();
      const s = k % 2 ? -1 : 1;
      if (!k) dusk(x, y + z * 0.1, z * 1.5, z * 1.2, 820);
      for (const [i, far] of [0.16, -0.06].entries()) flow(i ? SANDFAR : coat(kind), [x + s * W * 0.62, floor * (0.86 + far * 0.4)], [x - s * W * 0.62, floor * (0.5 + far + k * 0.05)], z * (i ? 0.22 : 0.32), { art: 'beetles', bow: s * z * 0.1, ms: 560, wait: i * 60, wipe: 0.5, cover: 1 });
      for (let i = 0; i < 7; i++) put('oddment', coat(kind), { n: BEETLE, x: x + s * rnd(0.3, 0.6) * z, y: y + rnd(-0.1, 0.42) * z, to: [x - s * rnd(0.2, 0.6) * z, y + rnd(-0.3, 0.34) * z], bow: rnd(-40, 40), w: rnd(40, 96), ms: rnd(300, 460), wait: i * 26, turn: s * -90 + rnd(-24, 24), spin: rnd(-60, 60), fade: [0.05, 0.3], cover: 1 });
      grit1(7, x, y + z * 0.3, { dir: s > 0 ? 200 : -20, wide: 90, fast: [260, 900] });
    },
    /** 큰 턱 둘이 아래에서 닫힌다 */
    antjaws(_f, k, kind) {
      const { x, y, z } = front();
      dusk(x, y, z * 1.3, z * 1.3, 420);
      put('sinkhole', SANDDIM, { x, y: y + z * 0.42, w: z * 1.3, h: z * 0.4, ms: 560, spin: 0, grow: [0.6, 1.06], fade: [0.02, 0.5], cover: 1 });
      put('mandibles', coat(kind), { x, y: y + z * 0.5, to: [x, y], pull: true, w: z * 0.92, h: z * 0.8, turn: k ? 6 : -4, ms: 190, grow: [1.3, 1], fade: [0.06, 0], cover: 1 });
      put('mandibles', coat(kind), { x, y, w: z * 0.66, h: z * 0.8, turn: k ? 6 : -4, ms: 260, wait: 180, grow: [1, 0.94], fade: [0, 0.45], cover: 1 });
      grit1(16, x, y + z * 0.34, { wait: 60, dir: -90, wide: 170, fast: [320, 1200] });
    },
    /** 넓은 목을 편 채 곧게 찌르듯 문다 */
    hoodstrike(from, k, kind) {
      const { x, y, z } = front();
      const s = k % 2 ? -1 : 1;
      dusk(x, y, z * 1.2, z * 1.1, 380);
      gust1(coat(kind), [from.x, from.y - from.h * 0.2], [x - s * z * 0.08, y + z * 0.1], z * 0.2, { bow: s * z * 0.3, ms: 340 });
      for (const q of [-1, 1]) put('sickle', DRYBONE, { x: x + q * z * 0.13 - s * z * 0.06, y: y - z * 0.02, vy: z * 0.5, w: z * 0.2, h: z * 0.42, flip: q > 0, turn: q * 18, ms: 280, wait: 50, fade: [0.02, 0.4], dry: 0.5, cover: 1 });
      spray(9, [DROP, BEAD], DRYOCHRE, x, y + z * 0.12, { wait: 90, fast: [200, 760], big: [12, 30] });
    },
    /** 둥근 입이 앞에서 솟아 문다 */
    wormbite(_f, k, kind) {
      const { x, y, z } = front();
      dusk(x, y, z * 1.3, z * 1.2, 400);
      spout(SANDDIM, x, y + z * 0.56, z * 0.9, z * 0.7);
      put('mandibles', coat(kind), { x, y: y + z * 0.26, to: [x, y - z * 0.02], pull: true, w: z * 0.7, h: z * 0.66, turn: k ? 90 : 84, ms: 300, grow: [1.2, 0.86], fade: [0.04, 0.4], cover: 1 });
      grit1(14, x, y + z * 0.3, { dir: -90, wide: 150, fast: [360, 1200] });
    },
    /** 땅이 울다가(tremor) 발밑에서 통째로 솟구친다 */
    wormburst(_f, _k, kind) {
      const { W, floor } = view();
      const { x, z } = front();
      dusk(x, floor * 0.5, W * 1.15, floor * 1.1, 640, 0.84);
      put('sinkhole', SANDDIM, { x, y: floor * 0.93, w: W * 1.05, h: floor * 0.34, ms: 820, grow: [0.5, 1.1], fade: [0, 0.6], cover: 1 });
      for (const [i, q] of [0, -0.62, 0.62].entries()) spout(i ? SANDDIM : DUNESAND, x + q * z * 0.6, floor * 1.02, z * (i ? 0.8 : 1.1), floor * (i ? 0.72 : 1.04), { wait: i ? 50 : 0, ms: 640, turn: q * 24 });
      put('mandibles', coat(kind), { x, y: floor * 0.9, to: [x, floor * 0.3], pull: true, w: z * 0.86, h: z * 0.8, turn: 90, ms: 420, grow: [0.8, 1.15], fade: [0.02, 0.4], cover: 1 });
      grit1(44, x, floor * 0.8, { from: z * 0.2, dir: -90, wide: 130, fast: [500, 1900], ms: [560, 1100] });
      rubble(12, STONECHIP, WORNSTONE, x, floor * 0.76, { dir: -90, wide: 130, fast: [500, 1500], big: [30, 80] });
    },
    /** 붕대가 채찍처럼 감긴다 */
    bandlash(from, k, kind) {
      const { x, y, z } = front();
      const s = k % 2 ? -1 : 1;
      dusk(x, y, z * 1.4, z * 1.2, 420);
      for (let i = 0; i < 3; i++) flow(i === 2 ? SANDDIM : coat(kind), i ? [x + s * z * 0.72, y - z * (0.5 - i * 0.3)] : [from.x, from.y - from.h * 0.1], [x - s * z * (0.6 - i * 0.1), y + z * (0.36 - i * 0.24)], z * (0.17 - i * 0.03), { art: 'bandage', bow: s * z * (0.32 - i * 0.2), ms: 460, wait: i * 34, wipe: 0.3, cover: 1 });
      rubble(9, LINEN, GAUZEBAND, x, y, { wait: 60, fast: [180, 760], g: 460, ms: [600, 1100] });
      grit1(6, x, y, { wait: 60, fast: [160, 560] });
    },
    /** 돌창이 곧게 들어온다 */
    stonelance(_f, k, kind) {
      const { x, y, z } = front();
      const s = k % 2 ? -1 : 1;
      dusk(x, y, z * 1.3, z * 1.2, 400);
      flow(coat(kind), [x + s * z * 0.8, y - z * 0.5], [x - s * z * 0.3, y + z * 0.3], z * 0.2, { art: 'stonespear', ms: 420, wipe: 0.2, cover: 1 });
      put('impact', WORNSTONE, { x: x - s * z * 0.2, y: y + z * 0.22, w: z * 0.5, h: z * 0.5, ms: 280, wait: 70, turn: rnd(0, 360), grow: [0.6, 1.1], fade: [0, 0.4], cover: 0.8 });
      rubble(12, STONECHIP, WORNSTONE, x - s * z * 0.18, y + z * 0.2, { wait: 70, fast: [300, 1100] });
      grit1(8, x, y + z * 0.36, { wait: 80, dir: -90, wide: 160 });
    },
    /** 휜 칼이 0.1초와 0.28초에 엇갈려 벤다 */
    khopeshes(_f, k) {
      const { x, y, z } = front();
      const s = k % 2 ? -1 : 1;
      if (!k) dusk(x, y, z * 1.4, z * 1.2, 480);
      put('sickle', DUSKSAND, { x: x + 8, y: y + 10, w: z * 0.98, h: z * 0.92, flip: s < 0, turn: s * 8, spin: s * 130, ms: 250, fade: [0, 0.4], a: 0.8, cover: 1 });
      put('sickle', MOONPALE, { x, y, w: z * 0.94, h: z * 0.88, flip: s < 0, turn: s * 8, spin: s * 130, ms: 230, fade: [0, 0.45], dry: 0.6, cover: 0.95 });
      gust1(DUNESAND, [x + s * z * 0.7, y - z * 0.36], [x - s * z * 0.66, y + z * 0.38], z * 0.2, { wait: 30, ms: 420, bow: s * z * 0.2 });
      spray(7, [STREAK, SLIVER], MOONPALE, x - s * z * 0.14, y + z * 0.14, { along: true, fast: [260, 960], big: [12, 32], ms: [220, 460] });
    },
    /** 향로가 사슬에 매달려 돌아 때리고 재가 흩어진다 */
    censerswing(_f, k, kind) {
      const { x, y, z } = front();
      const s = k % 2 ? -1 : 1;
      dusk(x, y, z * 1.3, z * 1.2, 400);
      arc(3, coat(kind), x, y, z * 1.4, s * 24, { flip: s < 0, ms: 420 });
      boom(DRYOCHRE, x - s * z * 0.16, y + z * 0.12, z * 0.44, { ms: 260, wait: 50 });
      rubble(8, POTSHARD, DRYOCHRE, x - s * z * 0.16, y + z * 0.12, { wait: 50, fast: [240, 860] });
      drift(12, [ASH, FLAKE], ASHES, { x, y, w: z * 0.7, h: z * 0.5 }, { wait: 60, late: 180, vy: [-220, -40] });
    },
    /** 굽은 지팡이가 위에서 내려와 바닥의 모래를 친다 */
    crookfall(_f, _k, kind) {
      const { x, y, z } = front();
      dusk(x, y, z * 1.5, z * 1.4, 460, 0.82);
      put('sickle', DUSKSAND, { x: x + 8, y: y + 12, w: z * 1.04, h: z * 0.98, turn: -18, spin: 150, ms: 400, fade: [0, 0.4], a: 0.8, cover: 1 });
      put('sickle', coat(kind), { x, y, w: z, h: z * 0.94, turn: -18, spin: 150, ms: 380, fade: [0, 0.4], cover: 1 });
      put('crack', SANDDIM, { x, y: y + z * 0.44, w: z * 1.4, h: z * 0.3, ms: 700, wait: 60, grow: [0.4, 1.05], fade: [0, 0.6], cover: 0.9 });
      for (const s of [-1, 1]) spout(DUNESAND, x + s * z * 0.34, y + z * 0.54, z * 0.5, z * 0.6, { wait: 50, turn: s * 22 });
      grit1(18, x, y + z * 0.4, { wait: 50, dir: -90, wide: 170, fast: [320, 1200] });
      rubble(7, LINEN, GAUZEBAND, x, y, { g: 420, fast: [160, 620], ms: [600, 1000] });
    },
    /** 뼈 몽둥이가 가로로 후려친다 */
    boneclub(_f, k, kind) {
      const { x, y, z } = front();
      const s = k % 2 ? -1 : 1;
      dusk(x, y, z * 1.5, z * 1.3, 440, 0.82);
      for (const rim of [10, 0]) put('sickle', rim ? DUSKSAND : coat(kind), { x: x + rim, y: y - z * 0.06 + rim, w: z * 1.24, h: z * 1.04, flip: s < 0, turn: s * -20, spin: s * 150, ms: 420, fade: [0, 0.45], a: rim ? 0.8 : 1, cover: 1 });
      boom(DRYBONE, x - s * z * 0.14, y + z * 0.12, z * 0.6, { ms: 300, wait: 30 });
      rubble(16, BONECHIP, DRYBONE, x, y, { wait: 40, fast: [300, 1200], big: [26, 74] });
      grit1(10, x, y + z * 0.36, { wait: 40, dir: -90, wide: 160 });
    },
    /** 온몸의 뼈가 쏟아지듯 내려찍는다 */
    bonefall(_f, _k, kind) {
      const { W, floor } = view();
      const { x, z } = front();
      dusk(x, floor * 0.5, W * 1.15, floor * 1.1, 600, 0.84);
      for (let i = 0; i < 14; i++) put('oddment', i % 3 ? coat(kind) : SANDDIM, { n: BONECHIP, x: x + rnd(-0.5, 0.5) * W * 0.8, y: -floor * rnd(0.05, 0.3), to: [x + rnd(-0.44, 0.44) * W * 0.8, floor * rnd(0.6, 0.94)], pull: true, w: rnd(90, 210), ms: rnd(200, 300), wait: i * 16, turn: rnd(0, 360), spin: rnd(-300, 300), fade: [0.02, 0.1], cover: 1 });
      put('crack', SANDDIM, { x, y: floor * 0.93, w: W * 1.1, h: floor * 0.28, ms: 900, wait: 60, grow: [0.4, 1.06], fade: [0, 0.6], cover: 0.9 });
      boom(DRYBONE, x, floor * 0.78, z * 0.9, { ms: 320, wait: 50 });
      for (const s of [-1, 0, 1]) spout(s ? SANDDIM : DUNESAND, x + s * z * 0.6, floor * 1.02, z * 0.8, floor * (s ? 0.56 : 0.76), { wait: 60 + Math.abs(s) * 40, turn: s * 20 });
      rubble(24, BONECHIP, DRYBONE, x, floor * 0.76, { wait: 70, dir: -90, wide: 170, fast: [420, 1500], big: [26, 84] });
    },
    /** 군주의 앞발: 화면 한쪽을 덮으며 내려온다 */
    greatpaw(_f, k, kind) {
      const { W, floor } = view();
      const { x, z } = front();
      const s = k % 2 ? 1 : -1;
      const at = x + s * Math.min(W * 0.2, z * 0.3);
      if (!k) dusk(W / 2, floor * 0.5, W * 1.15, floor * 1.05, 620, 0.8);
      put('lionpaw', coat(kind), { x: at + s * z * 0.1, y: -z * 0.2, to: [at, floor * 0.56], pull: true, w: z * 0.72, h: z * 0.84, flip: s > 0, turn: s * 10, ms: 110, fade: [0, 0], cover: 1 });
      put('lionpaw', coat(kind), { x: at, y: floor * 0.56, w: z * 0.76, h: z * 0.8, flip: s > 0, turn: s * 4, ms: 330, wait: 100, grow: [1.03, 1], fade: [0, 0.4], cover: 1 });
      put('crack', SANDDIM, { x: at, y: floor * 0.93, w: z * 1.2, h: floor * 0.22, ms: 640, wait: 80, grow: [0.4, 1.05], fade: [0, 0.6], cover: 0.9 });
      for (const q of [-1, 1]) spout(DUNESAND, at + q * z * 0.36, floor * 1.01, z * 0.5, floor * 0.52, { wait: 80, turn: q * 28, ms: 460 });
      grit1(16, at, floor * 0.84, { wait: 80, dir: -90, wide: 170, fast: [380, 1400] });
      rubble(8, STONECHIP, WORNSTONE, at, floor * 0.8, { wait: 80, dir: -90, wide: 170, fast: [340, 1200] });
    },
    /** 군주가 통째로 떨어진다(leapt가 앞서 온다): 두 앞발이 함께 찍히고 모래가 벽처럼 선다 */
    pounceland(_f, _k, kind) {
      const { W, floor } = view();
      const { x, z } = front();
      dusk(W / 2, floor * 0.5, W * 1.2, floor * 1.1, 700, 0.8);
      for (const s of [-1, 1]) put('lionpaw', coat(kind), { x: x + s * Math.min(W * 0.25, z * 0.4), y: floor * 0.6, w: z * 0.8, h: z * 0.84, flip: s > 0, turn: s * 6, ms: 460, grow: [1.12, 1], fade: [0, 0.45], cover: 1 });
      put('ring', MOONPALE, { n: 1, x, y: floor * 0.88, w: W * 1.3, h: floor * 0.4, ms: 520, grow: [0.2, 1.1], fade: [0, 0.6], a: 0.6, cover: 0.6 });
      put('crack', SANDDIM, { x, y: floor * 0.92, w: W * 1.2, h: floor * 0.32, ms: 1000, grow: [0.4, 1.06], fade: [0, 0.6], cover: 0.9 });
      for (const [i, q] of [-0.46, 0.46, -0.16, 0.16].entries()) spout(i < 2 ? DUNESAND : SANDDIM, x + q * W, floor * 1.03, Math.max(W * 0.34, z * 0.7), floor * (i < 2 ? 0.98 : 0.6), { wait: 20 + i * 34, turn: q * 40, ms: 720 });
      grit1(46, x, floor * 0.84, { from: z * 0.26, dir: -90, wide: 170, fast: [500, 2000], ms: [560, 1200] });
      rubble(18, STONECHIP, WORNSTONE, x, floor * 0.8, { dir: -90, wide: 170, fast: [440, 1600], big: [28, 88] });
    },
  } satisfies Record<string, Swoop>;
  const boneall = {
    /** 회오리가 화면을 가로질러 돈다 */
    dustwheel() {
      const { W, floor } = view();
      const f = full();
      dusk(W / 2, floor * 0.55, W * 1.12, floor * 1.05, 560, 0.74);
      for (let i = 0; i < 6; i++) {
        const y = floor * (0.16 + i * 0.15);
        const s = i % 2 ? -1 : 1;
        gust1(i % 3 ? DUNESAND : SANDDIM, [W * (0.5 - s * 0.66), y + floor * 0.06], [W * (0.5 + s * 0.66), y - floor * 0.04], f * (0.13 + (i % 3) * 0.05), { wait: i * 30, bow: s * floor * 0.16, ms: 560 });
      }
      rubble(14, [CLOD, STONECHIP], SANDDIM, W / 2, floor * 0.6, { from: W * 0.2, fast: [300, 1200], big: [24, 66], g: 500 });
      grit1(20, W / 2, floor * 0.6, { from: W * 0.16, fast: [300, 1300], g: 400 });
    },
    /** 위에서 모래가 줄기로 쏟아진다 */
    sandpour() {
      const { W, floor } = view();
      const f = full();
      dusk(W / 2, floor * 0.55, W * 1.12, floor * 1.05, 620, 0.78);
      for (const [i, x] of [0.14, 0.38, 0.62, 0.87, 0.5].entries()) {
        gust1(i % 2 ? SANDDIM : DUNESAND, [W * x + rnd(-20, 20), -floor * 0.14], [W * x + rnd(-14, 14), floor * 0.98], f * (0.2 - (i % 3) * 0.04), { wait: i * 36, ms: 560 });
        grit1(7, W * x, floor * 0.92, { wait: 120 + i * 36, dir: -90, wide: 150, fast: [240, 900] });
      }
      rubble(8, LINEN, GAUZEBAND, W / 2, floor * 0.4, { from: W * 0.2, g: 420, fast: [120, 560], ms: [700, 1200] });
    },
    /** 군주의 모래바람: 언덕만 한 물결이 옆에서 덮치고 굵은 알갱이가 가로로 때린다 */
    sandgale() {
      const { W, floor } = view();
      const f = full();
      for (const [i, y] of [0.7, 0.86].entries()) for (const rim of [14, 0]) put('dunewave', rim ? SANDRIM : i ? DUNESAND : SANDDIM, { x: W * 1.3 - rim, y: floor * y - rim, to: [-W * 0.42 - rim, floor * (y - 0.06) - rim], w: Math.max(W * 0.86, f), h: floor * (0.94 - i * 0.24), ms: 620, wait: i * 70, fade: [0.02, 0.3], grow: [0.94, 1.08], cover: 1 });
      for (let i = 0; i < 6; i++) gust1(i % 3 ? DUNESAND : SANDFAR, [W * 1.2, floor * (0.08 + i * 0.16)], [-W * 0.2, floor * (0.16 + i * 0.15)], f * rnd(0.12, 0.24), { wait: i * 34, bow: rnd(-0.06, 0.06) * floor, ms: 520 });
      rubble(18, [CLOD, STONECHIP, POTSHARD], SANDDIM, W * 0.9, floor * 0.5, { from: floor * 0.3, dir: 184, wide: 36, fast: [900, 2200], g: 260, big: [24, 70], ms: [420, 760] });
      grit1(26, W * 0.94, floor * 0.5, { from: floor * 0.3, dir: 184, wide: 40, fast: [900, 2400], g: 200 });
    },
  } satisfies Record<string, Swoop>;
  const waste = {
    /** 힘을 올린다: 모래가 발치에서 몸을 감고 돌아 오르고, 밑에서 솟는다 */
    swelled(b: Box) {
      const s = size(b);
      const y = footOf(b);
      dusk(b.x, b.y, s * 1.3, s * 1.2, 620, 0.46);
      for (const q of [-1, 1]) spout(q > 0 ? DUNESAND : SANDDIM, b.x + q * s * 0.3, y + 16, s * 0.5, b.h * 0.7, { wait: q > 0 ? 50 : 0, turn: q * 10, ms: 560 });
      for (let i = 0; i < 3; i++) put('sandlash', i % 2 ? SANDDIM : DUNESAND, { x: 0, y: 0, w: s * 0.16, ms: 600, wait: i * 70, wipe: 0.4, fade: [0, 0.4], cover: 0.95, path: (u, k) => {
        const a = u * 5.6 + k * 3 + i * 2.1;
        return [b.x + Math.cos(a) * s * (0.56 - u * 0.16), y - u * b.h * 0.95 + Math.sin(a) * s * 0.12];
      } });
      grit1(12, b.x, y, { from: s * 0.3, dir: -90, wide: 70, fast: [360, 1100] });
    },
    /** 노린 사람의 발밑에서 모래가 돌며 꺼진다(ms 뒤에 꺼진다). on이 아니면 빈 모래만 */
    pitted(x: number, ms: number, on: boolean, from: Box) {
      const { W, floor } = view();
      const w = Math.min(W * 0.42, 330);
      const y = floor - w * 0.16;
      dusk(x, y - w * 0.1, w * 1.5, w, ms + 520, 0.7);
      gust1(SANDDIM, [from.x, from.y + from.h * 0.34], [x, y], w * 0.16, { ms: ms + 160, bow: w * 0.12 });
      put('sinkhole', on ? DUNESAND : SANDDIM, { x, y, w: w * 1.15, h: w * 0.44, ms: ms + 460, grow: [0.35, 1.04], fade: [0.1, 0.4], cover: 1 });
      put('sinkhole', SANDFAR, { x, y: y + w * 0.05, w: w * 0.72, h: w * 0.26, flip: true, ms: ms + 300, wait: ms * 0.7, grow: [1.1, 0.4], fade: [0.08, 0.3], cover: 1 });
      for (let i = 0; i < (on ? 12 : 7); i++) {
        const a = rnd(0, 6.28);
        put('oddment', DUNESAND, { n: CLOD, x: x + Math.cos(a) * w * 0.62, y: y + Math.sin(a) * w * 0.2, to: [x, y + w * 0.06], pull: true, bow: w * 0.2, w: rnd(24, 54), ms: rnd(200, 360), wait: ms * 0.5 + rnd(0, 160), grow: [1, 0.4], fade: [0.1, 0.1], cover: 1 });
      }
      if (on) grit1(9, x, y, { wait: ms, dir: -90, wide: 130, fast: [240, 760] });
    },
    /** 칸의 위 가장자리에서 모래가 조금 튄다. 칸 안에 차오르는 것은 칸의 그림이 한다 */
    mired: (b: Box, ms: number) => grit1(5, b.x, view().floor - 6, { wait: ms * 0.3, dir: -90, wide: 120, fast: [120, 380], big: [8, 24] }),
    climbed: (b: Box) => grit1(14, b.x, b.y + b.h * 0.2, { from: b.w * 0.2, dir: -90, wide: 170, fast: [260, 900], big: [10, 34], ms: [300, 640] }),
    /** 모래바람을 모은다(ms 뒤에 닿는다): 바닥의 모래가 군주 쪽으로 끌려 올라간다 */
    rising(b: Box, ms: number, lord: boolean) {
      const { W, floor } = view();
      shade(W / 2, floor * 0.5, W * 1.2, floor * 1.1, { ms: ms + 460, a: lord ? 0.6 : 0.42, hue: DUSKSAND });
      const n = lord ? 6 : 4;
      for (let i = 0; i < n; i++) {
        const s = i % 2 ? -1 : 1;
        gust1(i % 3 ? SANDDIM : SANDFAR, [W * (0.5 + s * 0.62), floor * (0.98 - i * 0.03)], [b.x + s * b.w * 0.1, b.y - b.h * (0.1 + i * 0.05)], Math.min(150, b.h * 0.24), { wait: i * ms * 0.09, ms: ms * 0.8, bow: s * floor * 0.2 });
      }
      grit1(12, b.x, floor * 0.9, { from: b.w * 0.3, dir: -90, wide: 60, fast: [200, 620], g: -200, ms: [ms, ms * 1.6] });
    },
    /** 벌레가 땅 밑을 지나온다(ms 동안): 모래가 줄지어 들썩인다 */
    tremor(ms: number) {
      const { W, floor } = view();
      dusk(W / 2, floor * 0.6, W * 1.1, floor * 1, ms + 60, 0.4);
      for (let i = 0; i < 6; i++) {
        const [x, y] = [W * (0.5 + (i % 2 ? 0.05 : -0.05) * (5 - i) * 0.6), floor * (0.5 + i * 0.085)];
        spout(i % 2 ? DUNESAND : SANDDIM, x, y, W * 0.1 + 40 + i * 20, floor * (0.1 + i * 0.03), { wait: ms * (0.24 + i * 0.12), ms: 300 });
        grit1(4, x, y, { wait: ms * (0.24 + i * 0.12), dir: -90, wide: 110, fast: [160, 520] });
      }
    },
    /** 군주가 뛰어오른다(ms 뒤에 떨어진다): 그림자가 커지며 우리를 덮는다 */
    leapt(b: Box, ms: number) {
      const { W, floor } = view();
      for (const s of [-1, 1]) spout(SANDDIM, b.x + s * b.w * 0.2, b.y + b.h * 0.46, b.w * 0.3, b.h * 0.4, { wait: ms * 0.16, turn: s * 20 });
      grit1(18, b.x, b.y + b.h * 0.4, { wait: ms * 0.16, from: b.w * 0.2, dir: -90, wide: 160, fast: [240, 900] });
      put('smoke', DUSKSAND, { n: 3, x: W / 2, y: floor * 0.86, w: W * 1.5, h: floor * 0.9, ms: ms * 0.8, wait: ms * 0.24, grow: [0.3, 1.15], fade: [0.3, 0.02], a: 0.92, cover: 1 });
      shade(W / 2, floor * 0.4, W * 1.3, floor * 1.3, { ms: ms * 0.62, wait: ms * 0.42, a: 0.6, hue: DUSKSAND });
    },
    /** 맞은 몸: 뼈와 붕대는 마른 조각, 돌과 질그릇은 부스러기, 나머지는 모래 */
    struck(b: Box, what: string, big: boolean) {
      const s = size(b);
      const [x, y] = [b.x + rnd(-0.12, 0.12) * s, b.y + rnd(-0.1, 0.12) * s];
      const n = big ? 13 : 7;
      if (what === 'bone') rubble(n, [BONECHIP, STONECHIP], DRYBONE, x, y, { fast: [240, 980], big: [16, 50] });
      else if (what === 'linen') rubble(n, LINEN, GAUZEBAND, x, y, { fast: [180, 760], g: 520, ms: [560, 1000] });
      else if (what === 'stone') rubble(n, STONECHIP, WORNSTONE, x, y, { fast: [240, 960], big: [16, 48] });
      else if (what === 'clay') rubble(n, POTSHARD, DRYOCHRE, x, y, { fast: [220, 860] });
      else if (what === 'shell') rubble(Math.ceil(n * 0.6), BEETLE, SANDDIM, x, y, { fast: [220, 860], big: [20, 46] });
      grit1(big ? 9 : 5, x, y, { fast: [160, 680], big: [8, 26] });
    },
    /** 쓰러진 몸이 모래로 흘러내린다(ms 동안) */
    sifted(b: Box, what: string, ms: number) {
      const s = size(b);
      dusk(b.x, b.y, s * 1.5, s * 1.4, ms + 160, 0.5);
      for (let i = 0; i < 5; i++) gust1(i % 2 ? SANDDIM : DUNESAND, [b.x + (i - 2) * b.w * 0.15, b.y - b.h * rnd(0.1, 0.36)], [b.x + (i - 2) * b.w * 0.16, b.y + b.h * 0.48], s * 0.13, { wait: ms * (0.14 + i * 0.09), ms: ms * 0.6 });
      this.struck(b, what, true);
      drift(22, [DOT, FLAKE], DUNESAND, { ...b, w: b.w * 0.7, h: b.h * 0.7 }, { wait: ms * 0.2, late: ms * 0.5, vy: [120, 420], vx: [-60, 60], big: [8, 26], g: 700, ms: [380, 700] });
      spout(SANDDIM, b.x, b.y + b.h * 0.52, b.w * 0.9, b.h * 0.24, { wait: ms * 0.6, ms: 460 });
    },
    /** 군주: 돌에 금이 가고, 달빛 아래 머리부터 모래가 되어 쏟아진다(ms 동안) */
    lordSifted(b: Box, ms: number) {
      const { W, floor } = view();
      shade(W / 2, floor * 0.5, W * 1.25, floor * 1.2, { ms: ms + 260, a: 0.34, hue: DUSKSAND });
      put('crack', DUSKSAND, { x: b.x - b.w * 0.12, y: b.y - b.h * 0.1, w: b.w * 0.5, h: b.h * 0.6, ms: ms * 0.5, grow: [0.5, 1], fade: [0.02, 0.5], cover: 1, a: 0.8 });
      put('beam', [0xa8b4d0, 0x444e68], { n: 0, x: b.x, y: floor * 0.98, w: Math.min(W * 0.9, b.h * 0.9), h: floor * 1.2, foot: 0.95, ms: ms * 1.1, wait: ms * 0.2, grow: [0.9, 1], fade: [0.2, 0.4], a: 0.38, cover: 0.1 });
      // 무너지는 선이 머리에서 발치로 내려가는 동안 그 선에서 모래가 곧게 떨어진다
      for (let i = 0; i < 15; i++) {
        const u = i / 14;
        const x = b.x + (((i * 7) % 15) / 14 - 0.5) * b.w * 0.8;
        const y = b.y + b.h * (-0.42 + u * 0.72);
        gust1(i % 3 ? SANDDIM : DUNESAND, [x, y - b.h * 0.04], [x + rnd(-0.03, 0.03) * b.w, Math.min(floor * 0.98, y + b.h * rnd(0.34, 0.5))], b.h * rnd(0.12, 0.2), { wait: ms * (0.16 + u * 0.56), ms: ms * 0.26 });
        grit1(3, x, y, { wait: ms * (0.16 + u * 0.56), fast: [60, 320], from: b.w * 0.06, big: [10, 34] });
      }
      for (let i = 0; i < 4; i++) rubble(9, STONECHIP, WORNSTONE, b.x + rnd(-0.3, 0.3) * b.w, b.y + b.h * (-0.3 + i * 0.16), { wait: ms * (0.06 + i * 0.17), fast: [160, 720], big: [26, 90], ms: [600, 1200] });
      drift(28, [DOT, FLAKE], SANDDIM, { ...b, w: b.w * 0.84, h: b.h * 0.7 }, { wait: ms * 0.15, late: ms * 0.6, vy: [160, 520], vx: [-80, 80], big: [8, 28], g: 700, ms: [460, 900] });
      for (const s of [-1, 0, 1]) spout(s ? SANDDIM : DUNESAND, b.x + s * b.w * 0.3, floor * 1, b.w * 0.44, b.h * 0.34, { wait: ms * (0.62 + Math.abs(s) * 0.05), ms: 700, turn: s * 14 });
    },
    /** 군주가 들어온 뒤: 모래가 옆으로 걷힌다 */
    entered() {
      const { W, floor } = view();
      for (let i = 0; i < 5; i++) {
        const s = i % 2 ? -1 : 1;
        gust1(i % 3 ? DUNESAND : SANDDIM, [W * (0.5 - s * 0.1), floor * (0.5 + i * 0.11)], [W * (0.5 + s * 0.72), floor * (0.36 + i * 0.12)], floor * 0.2, { wait: i * 60, ms: 760, bow: s * floor * 0.08 });
      }
      grit1(18, W / 2, floor * 0.88, { from: W * 0.2, dir: -90, wide: 170, fast: [200, 760] });
    },
  };

  return {
    dragon: dragon as Record<keyof typeof dragon, Swoop>, lair,
    volcano: volcano as Record<string, Swoop>, caldera,
    bone: bone as Record<keyof typeof bone, Swoop>, boneall: boneall as Record<keyof typeof boneall, Swoop>, waste,
    castle: castle as Record<keyof typeof castle, Swoop>, castleall: castleall as Record<keyof typeof castleall, Swoop>, parlor,
    hell: hell as Record<keyof typeof hell, Swoop>, hellall: hellall as Record<keyof typeof hellall, Swoop>, judge,
    abyss: abyss as Record<keyof typeof abyss, Swoop>, abyssall: abyssall as Record<keyof typeof abyssall, Swoop>, deep,
    /** 한 번 있었던 장면을 흙빛 그림자로 */
    ghost: shadowed1, cave: cave as Record<keyof typeof cave, Swoop>, caveall: caveall as Record<keyof typeof caveall, Swoop>, echoing,
    cloud: cloud as Record<keyof typeof cloud, Swoop>, star: star as Record<keyof typeof star, Swoop>, starry: starry as Record<keyof typeof starry, Swoop>, heaven,
    skies: skies as Record<keyof typeof skies, Swoop>,
    /** 얼굴 위에 먹구름이 모인다 */
    gathered(b: Box) {
      const y = b.y - b.h * 0.5;
      for (let i = 0; i < 6; i++) {
        const s = i % 2 ? 1 : -1;
        put('zap', STORM, { n: TUFT, x: b.x + s * b.w * rnd(0.9, 1.6), y: y + rnd(-60, 30), to: [b.x + s * b.w * 0.12, y], pull: true, w: b.w * rnd(0.5, 0.8), ms: 360, wait: i * 24, fade: [0.25, 0.1], cover: 1 });
      }
      billow(STORM, b.x, y, b.w * 1.5, { wait: 250, ms: 480, a: 0.8, grow: [0.6, 1.1] });
      zap(5, ZIG, VOLT, b.x, y, { wait: 300, fast: [90, 320], g: 300, big: [18, 40], from: 24 });
    },
    /** 막아 두었다: 방패 앞에 옅은 전기가 돈다 */
    warded(b: Box) {
      ring(VOLT, b.x, b.y, Math.max(b.w, b.h) * 1.35, { ms: 420, a: 0.75 });
      zap(6, ZIG, VOLT, b.x, b.y - b.h * 0.3, { fast: [120, 420], g: 200, big: [18, 42] });
    },
    /** 번개가 얼굴에 떨어진다: 짧고 날카롭게 */
    struck(b: Box) {
      const y = b.y - b.h * 0.1;
      shade(b.x, y - 120, b.w * 2.6, b.h * 4.4, { ms: 380, a: 0.6, hue: INKY });
      bolt(VOLT, b.x + 60, -50, b.x, y, 118, { ms: 280, wipe: 0.12 });
      boom(VOLT, b.x, y, b.w * 1.9, { ms: 260, wait: 20 });
      ring(VOLT, b.x, y, b.w * 1.5, { ms: 300, wait: 30 });
      zap(15, [ZIG, PRONG], VOLT, b.x, y, { along: true, fast: [380, 1250], g: 400, wait: 20, big: [26, 64] });
    },
    /** 번개가 실린 공격에 맞은 얼굴 */
    jolted(b: Box) {
      ring(VOLT, b.x, b.y, b.w * 1.3, { ms: 300, a: 0.8 });
      zap(5, [ZIG, PRONG], VOLT, b.x, b.y, { fast: [160, 620], big: [20, 46] });
    },
    /** 번개가 방패에 부딪쳐 멎는다(ms 뒤에 되쏘아진다) */
    caught(b: Box, ms: number) {
      const y = b.y - b.h * 0.2;
      const s = Math.max(b.w, b.h);
      shade(b.x, y - 100, s * 3, s * 4, { ms: ms + 260, a: 0.72, hue: INKY });
      bolt(VOLT, b.x + 60, -50, b.x, y, 124, { ms: ms + 90, wipe: 0.1 });
      put('shield', VOLT, { x: b.x, y: b.y, w: s * 1.45, h: s * 1.62, ms: ms + 170, grow: [1.25, 1], fade: [0.03, 0.4], cover: 0.8 });
      put('shield', [0xffffff, 0xdce8ff], { x: b.x, y: b.y, w: s * 1.36, h: s * 1.52, ms: ms * 0.8, fade: [0, 0.6], a: 0.8, cover: 0.4 });
      flare(VOLT, b.x, y, s * 2.1, { ms: ms + 60, spin: 20 });
      gather(9, STREAK, VOLT, b.x, y, s * 1.5, ms);
      zap(12, [ZIG, PRONG], VOLT, b.x, y, { along: true, dir: -90, wide: 190, fast: [340, 1100], g: 700, big: [24, 58] });
    },
    /** 방패에서 꺾인 번개가 적에게 꽂힌다 */
    bounced(b: Box, to: Box) {
      const { W, floor } = view();
      const y = b.y - b.h * 0.3;
      const s = Math.max(size(to), 250);
      const [x2, y2] = [to.x, to.y - to.h * 0.06];
      shade(x2, y2, s * 2.2, s * 2, { ms: 620, a: 0.76, hue: INKY });
      // 굵은 줄기 하나에 가는 것 둘이 감긴다
      bolt(VOLT, b.x, y, x2, y2, Math.max(120, s * 0.5), { ms: 520, wipe: 0.1 });
      for (const k of [-1, 1]) bolt(GOLD, b.x + k * 26, y, x2 + k * s * 0.2, y2 + k * s * 0.14, s * 0.24, { wait: 26, ms: 380, wipe: 0.12, thin: true });
      wave(VOLT, b.x, b.y, b.w * 3, { ms: 420 });
      const wait = 50;
      boom(VOLT, x2, y2, s * 1.5, { wait, ms: 420 });
      boom(GOLD, x2, y2, s * 1.05, { wait: wait + 60, ms: 420 });
      flare(VOLT, x2, y2, s * 2, { wait, ms: 380, spin: 24 });
      for (let i = 0; i < 3; i++) ring(i % 2 ? GOLD : VOLT, x2, y2, s * (1.1 + i * 0.45), { wait: wait + i * 80, ms: 460 });
      // 몸을 뚫고 땅으로 흘러 퍼진다
      const f = footOf(to);
      for (let i = 0; i < 6; i++) bolt(VOLT, x2, y2, x2 + (i - 2.5) * s * 0.42, Math.min(floor * 1.02, f + (i % 2) * 26), s * 0.15, { wait: wait + 40 + i * 22, ms: 340, thin: true });
      put('crack', VOLT, { x: x2, y: f, w: Math.min(W * 1.2, s * 2.4), h: s * 0.6, ms: 760, wait, grow: [0.4, 1.08], fade: [0, 0.6], cover: 0.8 });
      zap(30, [ZIG, PRONG], VOLT, x2, y2, { along: true, fast: [520, 1900], g: 500, wait, big: [32, 96], ms: [380, 820] });
      spray(20, [STREAK, GLINT, EMBER], GOLD, x2, y2, { along: true, fast: [420, 1500], g: 700, wait: wait + 20, ms: [500, 950] });
      flash(VOLT, 0.09, wait);
    },
    /** 비가 화면을 한 번 지나간다 */
    rained(from: Box, all: boolean) {
      const { W, floor } = view();
      const z = Math.min(floor, W);
      shade(W / 2, floor * 0.45, W, floor, { ms: 900, a: 0.5, hue: DEEP });
      gather(9, DROP, RAIN, from.x, from.y - from.h * 0.42, 190, 240);
      const n = Math.max(4, Math.round(W / 220));
      for (let i = 0; i < n; i++) billow(STORM, W * ((i + 0.5) / n), floor * 0.04, row((W / n) * 1.9), { wait: 40 + i * 30, ms: 980, grow: [0.75, 1.1] });
      pour(RAIN, { wait: 190, n: Math.max(6, Math.round(W / 95)), ms: 460 });
      pour(RAIN, { wait: 380, n: Math.max(5, Math.round(W / 130)), ms: 420, a: 0.6 });
      zap(all ? 26 : 16, SPURT, RAIN, W / 2, floor * 0.96, { along: true, dir: -90, wide: 175, fast: [200, 900], g: 1700, wait: 420, cover: 0.85, from: z * 0.2 });
    },
    /** 젖는다 */
    drenched(b: Box) {
      soak(RAIN, b.x, b.y - b.h * 0.1, Math.min(300, Math.max(120, b.w * 0.9)), { ms: 460 });
      zap(6, SPURT, RAIN, b.x, b.y - b.h * 0.2, { along: true, dir: -90, wide: 200, fast: [140, 520], g: 1300, big: [18, 44], cover: 0.9 });
    },
    /** 붙은 불이 꺼지며 김이 오른다 */
    steamed(b: Box, big: boolean) {
      const s = Math.min(420, Math.max(160, b.w));
      for (let i = 0; i < (big ? 6 : 3); i++) smoke(STEAM, b.x + rnd(-0.32, 0.32) * s, b.y + b.h * rnd(-0.05, 0.3), s * rnd(0.4, 0.62), { wait: i * 55, ms: 980, vy: -190, a: 0.7, cover: 0.75 });
      drift(big ? 12 : 6, [CURL, BUBBLE], STEAM, { x: b.x, y: b.y + b.h * 0.1, w: s, h: b.h * 0.5 }, { vy: [-330, -140], ms: [620, 1050] });
    },
    /** 맞을 때마다 몸에 전기가 하나 더 붙는다. k는 찬 비율 */
    charged(b: Box, k: number) {
      const s = size(b);
      const n = 1 + Math.round(k * 3);
      for (let i = 0; i < n; i++) {
        const a = rnd(0, Math.PI * 2);
        const [x, y] = [b.x + Math.cos(a) * b.w * 0.3, b.y + Math.sin(a) * b.h * 0.3];
        bolt(VOLT, x, y, b.x - Math.cos(a) * b.w * rnd(0.05, 0.3), b.y - Math.sin(a) * b.h * rnd(0.05, 0.3), s * 0.12, { wait: i * 30, ms: 300, thin: true });
      }
      if (k < 1) return;
      ring(VOLT, b.x, b.y, s * 1.35, { ms: 560 });
      flare(VOLT, b.x, b.y, s * 0.9, { ms: 340 });
      zap(14, [ZIG, PRONG], VOLT, b.x, b.y, { fast: [220, 800], g: 200 });
    },
    /** 북소리가 고리로 번져 나간다 */
    drummed(b: Box) {
      const s = size(b);
      for (let i = 0; i < 3; i++) put('shock', i % 2 ? MOLTEN : COATS.drummer, { x: b.x, y: b.y, w: s * (1.3 + i * 0.7), h: s * (1.1 + i * 0.6), ms: 560, wait: i * 110, turn: i * 50, grow: [0.15, 1.15], fade: [0, 0.55], cover: 0.6 });
      spray(12, [STREAK, DOT], MOLTEN, b.x, b.y, { along: true, fast: [260, 900] });
    },
    /** 북이 다른 적의 전기를 채운다 */
    conducted(a: Box, b: Box) {
      bolt(VOLT, a.x, a.y, b.x, b.y, 74, { ms: 360 });
    },
    /** 몸 안의 전기가 한 점으로 모인다(ms 동안) */
    swelling(b: Box, ms: number) {
      const s = size(b);
      shade(b.x, b.y, s * 2.2, s * 2, { ms: ms + 160, a: 0.74, hue: INKY });
      gather(16, STREAK, VOLT, b.x, b.y, s * 1.1, ms);
      for (let i = 0; i < 4; i++) ring(VOLT, b.x, b.y, s * (1.7 - i * 0.2), { wait: i * ms * 0.16, ms: ms * 0.55, grow: [1.15, 0.35], a: 0.85 });
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + 0.4;
        bolt(VOLT, b.x + Math.cos(a) * s * 0.75, b.y + Math.sin(a) * s * 0.7, b.x, b.y, s * 0.13, { wait: (i * ms) / 9, ms: 300, thin: true });
      }
    },
    /** 다 찬 전기가 모두에게 쏟아진다 */
    discharged(b: Box, lord: boolean) {
      const { W, floor } = view();
      const { z } = front();
      const s = Math.max(size(b), 260);
      shade(W / 2, floor * 0.5, W * 1.05, floor * 1.05, { ms: 900, a: 0.76, hue: INKY });
      // 밝은 곳은 몸 둘레에만: 멀리 가는 고리와 줄기는 짙은 푸른빛이다(눈 보호)
      boom(VOLT, b.x, b.y, s * 1.15, { ms: 420 });
      flare(ARCLIGHT, b.x, b.y, s * 2, { ms: 420, spin: 26 });
      const n = lord ? 12 : 9;
      for (let i = 0; i < n; i++) {
        const a = ((i + 0.5) / n) * Math.PI * 2;
        bolt(i % 3 ? ARCLIGHT : VOLT, b.x, b.y, b.x + Math.cos(a) * W * 0.85, b.y + Math.sin(a) * floor * 0.95, z * (i % 3 ? 0.14 : 0.2), { wait: (i % 4) * 34, ms: 460, thin: i % 3 > 0, wipe: 0.14 });
      }
      // 아래의 세 얼굴로 내려간다
      for (const k of [-1, 0, 1]) bolt(VOLT, b.x, b.y, W * (0.5 + k * 0.3), floor * 1.04, z * 0.22, { wait: 60 + Math.abs(k) * 50, ms: 480, wipe: 0.14 });
      for (let i = 0; i < 2; i++) ring(ARCLIGHT, b.x, b.y, z * (0.62 + i * 0.36), { wait: i * 110, ms: 460, a: 0.85 });
      wave(ARCLIGHT, b.x, footOf(b), W * 1.3, { ms: 640, wait: 40 });
      zap(lord ? 46 : 32, [ZIG, PRONG], VOLT, b.x, b.y, { along: true, fast: [520, 2000], big: [34, 104], ms: [360, 820] });
      flash(VOLT, 0.1, 30);
    },
    /** 쏟아 낸 몸에서 연기만 오른다 */
    spent(b: Box) {
      const s = size(b);
      for (let i = 0; i < 4; i++) smoke(STORM, b.x + rnd(-0.3, 0.3) * b.w, b.y + rnd(-0.1, 0.25) * b.h, s * 0.5, { wait: i * 50, ms: 900, a: 0.65, vy: -110 });
      zap(4, ZIG, VOLT, b.x, b.y, { fast: [60, 260], g: 500, big: [18, 38] });
    },
    /** 등의 빛이 꼬리부터 차례로 켜지고 입으로 모인다(ms 동안) */
    spined(tips: readonly { x: number; y: number }[], to: { x: number; y: number }, ms: number) {
      const { W, floor } = view();
      const gap = (ms * 0.66) / tips.length;
      shade(W / 2, floor * 0.45, W * 1.05, floor, { ms: ms + 260, a: 0.42, hue: INKY });
      tips.forEach((p, i) => {
        const wait = i * gap;
        flare(ARCLIGHT, p.x, p.y, 84, { wait, ms: 300, a: 0.8 });
        const q = tips[i + 1] ?? to;
        bolt(VOLT, p.x, p.y, q.x, q.y, 34, { wait: wait + gap * 0.5, ms: Math.max(160, ms * 0.8 - wait), wipe: 0.2, thin: i % 2 > 0 });
        zap(3, [ZIG, PRONG], VOLT, p.x, p.y, { wait, fast: [120, 460], g: 160, big: [20, 44] });
      });
      ring(ARCLIGHT, to.x, to.y, 280, { wait: ms * 0.6, ms: ms * 0.42, grow: [1.4, 0.3] });
      flare(VOLT, to.x, to.y, 250, { wait: ms * 0.82, ms: 320 });
    },
    /** 등의 빛 하나가 꺼진다 */
    dimmed(x: number, y: number) {
      zap(5, [ZIG, PRONG], VOLT, x, y, { fast: [80, 420], g: 600, big: [18, 46], ms: [360, 700] });
      smoke(STORM, x, y, 90, { ms: 620, a: 0.5 });
    },
    /** 빛을 잃은 군주가 구름 아래로 가라앉는다(ms 동안) */
    sank(b: Box, ms: number) {
      const { W, floor } = view();
      boom(ARCLIGHT, b.x, b.y, size(b) * 1.7, { ms: 560 });
      for (let i = 0; i < 3; i++) ring(ARCLIGHT, b.x, b.y, size(b) * (1.1 + i * 0.4), { wait: i * 100, ms: 560 });
      zap(40, [ZIG, PRONG], VOLT, b.x, b.y, { along: true, fast: [420, 1700], g: 700, big: [30, 96], ms: [500, 1000] });
      const n = Math.max(5, Math.round(W / 170));
      for (let i = 0; i < n * 2; i++) {
        const s = i / (n * 2 - 1) - 0.5;
        billow(i % 2 ? STORM : COATS.leviathan, W / 2 + s * W * 1.1, floor * 0.98, row((W / n) * 1.8), { wait: ms * 0.3 + Math.abs(s) * 260, ms: ms * 0.9, vy: -90, vx: s * 160, a: 0.9 });
      }
      drift(40, [TUFT, SPURT], STORM, { x: b.x, y: floor * 0.8, w: b.w, h: floor * 0.3 }, { art: 'zap', vy: [-420, -120], vx: [-160, 160], big: [30, 90], ms: [800, 1400], late: ms * 0.6, wait: ms * 0.2, g: 300 });
      wave(COATS.leviathan, b.x, floor * 0.96, W * 1.5, { wait: ms * 0.42, ms: 800 });
    },
    prism: prism as Record<keyof typeof prism, Swoop>,
    spans: spans as Record<keyof typeof spans, Swoop>,
    /** 때린 사람(n번째)의 빛이 몸에 남는다 */
    lit(b: Box, n: number) {
      const s = Math.min(300, size(b) * 0.62);
      const hue = LIGHTS[n] ?? LIGHTS[0];
      flare(hue, b.x, b.y, s, { ms: 300 });
      put('halo', hue, { x: b.x, y: b.y, w: s * 1.5, h: s * 0.62, ms: 460, spin: 120, grow: [0.4, 1.25], fade: [0, 0.6], a: 0.9 });
      glass(7, GEM, hue, b.x, b.y, { fast: [160, 560], g: 120, big: [16, 34], ms: [420, 760] });
    },
    /** 모인 빛이 한 점으로 빨려 들었다가(ms 동안) 흰빛으로 터진다. who는 빛을 남긴 사람들의 자리 */
    whited(b: Box, ms: number, who: readonly number[]) {
      const { W, floor } = view();
      const s = Math.max(size(b), 260);
      const { x } = b;
      const y = b.y - b.h * 0.04;
      shade(x, y, s * 2.3, s * 2, { ms: ms + 90, a: 0.78, hue: INKY });
      who.forEach((n, i) => {
        const a = (i / who.length) * Math.PI * 2 - 1.2;
        const hue = LIGHTS[n];
        const [fx, fy] = [x + Math.cos(a) * s * 0.78, y + Math.sin(a) * s * 0.46];
        for (let k = 0; k < 3; k++) put(k ? 'bits' : 'comet', hue, { ...(k ? { n: GLINT } : {}), x: fx, y: fy, to: [x, y], pull: true, bow: s * (0.42 - k * 0.05), along: true, w: k ? 66 : s * 0.62, h: k ? 66 : s * 0.22, ms: ms - k * 12, wait: k * 12, fade: [0.12, 0.02], cover: 0.6 });
        put('halo', hue, { x, y, w: s * (1.7 - i * 0.22), ms, spin: i % 2 ? -260 : 260, grow: [1.1, 0.08], fade: [0.25, 0.05], a: 0.9 });
      });
      gather(12, STREAK, WHITE, x, y, s * 1.05, ms);
      // 터짐
      flash(WHITE, 0.24, ms);
      put('flat', [0xdfe2ff, 0xdfe2ff], { x: W / 2, y: floor / 2, w: W * 1.1, h: floor * 1.2, ms: 520, wait: ms + 40, a: 0.09, cover: 0, fade: [0, 1] });
      flare(WHITE, x, y, s * 1.8, { wait: ms, ms: 380, spin: 30 });
      boom(WHITE, x, y, s * 1.25, { wait: ms, ms: 380 });
      for (const k of [0, 1]) line(WHITE, x + (k ? 1 : -1) * 10, y, x + (k ? 1 : -1) * s * 1.7, y, s * 0.24, { art: 'ray', wait: ms, ms: 420, wipe: 0.25 });
      rainbow(x, y, s * 2.1, { wait: ms + 20, ms: 760 });
      rainbow(x, footOf(b), s * 2.6, { wait: ms + 60, ms: 720, flat: true, a: 0.4 });
      for (const n of who) glass(9, [GEM, NEEDLE], LIGHTS[n], x, y, { wait: ms, fast: [420, 1500], g: 500, big: [26, 70], ms: [600, 1100] });
      spray(20, [STREAK, GLINT], WHITE, x, y, { wait: ms, along: true, fast: [500, 1700], g: 200, big: [22, 56] });
      SEVEN.forEach((hue, i) => drift(3, [GLINT, SIX], hue, { x, y, w: s * 1.7, h: s * 1.1 }, { wait: ms + 180 + i * 20, vy: [-120, -30], big: [18, 46], ms: [600, 1100] }));
    },
    /** 장막에 맞아 물결만 인다 */
    rippled(b: Box) {
      const x = b.x + rnd(-0.16, 0.16) * b.w;
      const y = b.y + rnd(-0.16, 0.12) * b.h;
      const s = size(b);
      for (let i = 0; i < 3; i++) put('halo', i % 2 ? PANE : SEVEN[(i * 3 + 3) % 7], { x, y, w: s * (0.5 + i * 0.26), ms: 420, wait: i * 45, grow: [0.2, 1.1], fade: [0, 0.65], a: 0.85 - i * 0.2, cover: 0.3 });
      glass(4, NEEDLE, PANE, x, y, { fast: [160, 520], g: 700, big: [14, 30], ms: [320, 560] });
    },
    /** 장막이 갈라져 날아간다 */
    unveiled(b: Box) {
      const s = Math.max(size(b), b.w * 0.85);
      put('panes', PANE, { x: b.x, y: b.y, w: s * 1.9, h: s * 1.8, ms: 640, turn: rnd(-12, 12), grow: [0.55, 1.5], fade: [0, 0.5], cover: 0.7 });
      SEVEN.forEach((hue, i) => glass(4, [BROKEN, NEEDLE], i % 2 ? PANE : hue, b.x + (i - 3) * b.w * 0.13, b.y, { fast: [420, 1500], g: 1100, big: [26, 84], ms: [600, 1150], from: s * 0.2 }));
      wave(PANE, b.x, footOf(b), s * 2, { ms: 520 });
    },
    /** 판이 내려와 닫힌다. 다 닫힐 때(ms) 테가 한 번 빛난다 */
    veiled(b: Box, ms: number) {
      const s = Math.max(size(b), b.w * 0.85);
      for (let i = 0; i < 5; i++) line(i % 2 ? PANE : SEVEN[(i * 2) % 7], b.x + (i - 2) * b.w * 0.24, b.y - b.h * 1.1, b.x + (i - 2) * b.w * 0.24, footOf(b), 30, { wait: i * 40, ms: 360, wipe: 0.5, a: 0.8 });
      put('halo', PANE, { x: b.x, y: b.y, w: s * 1.5, h: Math.max(s, b.h) * 1.4, ms: 480, wait: ms - 40, grow: [1.2, 0.95], fade: [0.1, 0.6], a: 0.9 });
      wave(PANE, b.x, footOf(b), s * 1.7, { wait: ms - 30, ms: 480 });
      glass(8, NEEDLE, PANE, b.x, footOf(b), { wait: ms - 30, dir: -90, wide: 150, fast: [180, 620], g: 900, big: [18, 42] });
    },
    /** 빛줄기가 다른 적에게 이어진다 */
    linked(a: Box, b: Box) {
      const ay = a.y - a.h * 0.22;
      [1, 3, 4, 6].forEach((k, i) => put('ray', SEVEN[k], { x: 0, y: 0, w: 46, ms: 520, wait: i * 18, wipe: 0.4, fade: [0, 0.4], a: 0.9, cover: 0.4, path: (u) => [a.x + (b.x - a.x) * u, ay + (b.y - ay) * u - Math.sin(u * Math.PI) * (70 + i * 14)] }));
    },
    /** 몸의 금이 벌어져 둘로 갈라진다 */
    parted(b: Box, ms: number, kind: string) {
      const s = Math.max(size(b), b.w * 0.8);
      shade(b.x, b.y, s * 1.5, s * 1.4, { ms: ms + 140, a: 0.55, hue: INKY });
      for (let i = 0; i < 2; i++) put('crack', GOLD, { x: b.x, y: b.y, w: b.h * 1.25, h: s * (0.3 + i * 0.12), turn: 84 + i * 10, ms: ms + 200, wait: i * 60, wipe: 0.4, fade: [0, 0.35], cover: 0.8 });
      line(GOLD, b.x + b.w * 0.05, b.y - b.h * 0.62, b.x - b.w * 0.04, footOf(b), 80, { wait: ms - 50, ms: 380, wipe: 0.2 });
      boom(GOLD, b.x, b.y, s * 1.3, { wait: ms, ms: 420 });
      for (const k of [-1, 1]) {
        smoke(coat(kind), b.x + k * b.w * 0.2, b.y + b.h * 0.2, s * 0.6, { wait: ms, ms: 620, vx: k * 320, vy: -20, a: 0.55 });
        glass(11, [BROKEN, NEEDLE], k < 0 ? GOLD : coat(kind), b.x, b.y, { wait: ms, dir: k < 0 ? 180 : 0, wide: 110, fast: [320, 1150], g: 900, big: [24, 62] });
      }
    },
    /** 뿔 끝에 일곱 빛이 차례로 켜졌다가 한 점에 모인다 */
    horned(tips: readonly { x: number; y: number }[], to: { x: number; y: number }, ms: number) {
      const { W, floor } = view();
      const gap = (ms * 0.62) / tips.length;
      shade(W / 2, floor * 0.45, W * 1.05, floor, { ms: ms + 260, a: 0.7, hue: INKY });
      tips.forEach((p, i) => {
        const wait = i * gap;
        flare(SEVEN[i], p.x, p.y, 210, { wait, ms: 420 });
        put('star', SEVEN[i], { x: p.x, y: p.y, w: 84, h: 84, wait, ms: Math.max(120, ms * 0.8 - wait), spin: 60, fade: [0.15, 0.1] });
        put('comet', SEVEN[i], { x: p.x, y: p.y, to: [to.x, to.y], pull: true, bow: 40, along: true, w: 170, h: 64, wait: ms * 0.7, ms: ms * 0.3, fade: [0.1, 0.03], cover: 0.5 });
        glass(3, GEM, SEVEN[i], p.x, p.y, { wait, fast: [120, 420], g: 160, big: [16, 36] });
      });
      flare(WHITE, to.x, to.y, 380, { wait: ms * 0.84, ms: 320 });
      put('halo', WHITE, { x: to.x, y: to.y, w: 420, wait: ms * 0.62, ms: ms * 0.38, spin: 260, grow: [1.3, 0.15], fade: [0.3, 0.05] });
    },
    /** 뿔의 빛 하나가 꺼진다 */
    snuffed(x: number, y: number, n: number) {
      flare(SEVEN[n % 7], x, y, 170, { ms: 260 });
      glass(5, [GEM, NEEDLE], SEVEN[n % 7], x, y, { fast: [80, 360], g: 700, big: [16, 38], ms: [500, 900] });
      smoke(GHOST, x, y, 70, { ms: 620, a: 0.4 });
    },
    cliff: cliff as Record<keyof typeof cliff, Swoop>,
    sweeps: sweeps as Record<keyof typeof sweeps, Swoop>,
    /** 차례가 바뀌며 바람이 한 번 크게 휩쓴다. 순풍은 우리 쪽에서 적 쪽으로, 맞바람은 적 쪽에서 우리 쪽으로 */
    blow(to: 'tail' | 'head') {
      const { W, floor } = view();
      const [hue, s] = to === 'tail' ? [TAIL, 1] : [HEAD, -1];
      for (let i = 0; i < 5; i++) stream(hue, s, (i * 2) % 5, 5, { wait: i * 42, a: 0.62 });
      for (let i = 0; i < 16; i++) put('grit', hue, { n: one([QUILL, DOWN, WISP]), x: W / 2 - s * rnd(0.2, 0.75) * W, y: rnd(0.1, 1.1) * floor, w: rnd(24, 58), ms: rnd(560, 880), wait: rnd(0, 200), vx: s * rnd(1.1, 1.9) * W, vy: -s * rnd(0.2, 0.55) * floor, spin: rnd(-320, 320), turn: rnd(0, 360), fade: [0.12, 0.3], cover: 0.9 });
    },
    /** 적이 맞바람을 부른다 */
    galed(b: Box) {
      const { W, floor } = view();
      const { z } = front();
      shade(W / 2, floor * 0.5, W, floor, { ms: 900, a: 0.55, hue: DUSK });
      put('twister', HEAD, { x: b.x, y: footOf(b) + 14, foot: 0.96, w: Math.max(b.w * 1.25, z * 0.5), h: Math.max(b.h * 1.35, z * 0.75), ms: 860, grow: [0.6, 1.15], fade: [0.1, 0.45], cover: 0.6 });
      for (let i = 0; i < 9; i++) stream(i % 3 ? HEAD : GHOST, -1, (i * 4) % 9, 9, { wait: 190 + i * 30, w: floor * rnd(0.18, 0.32) });
      for (let i = 0; i < 22; i++) put('grit', HEAD, { n: one([QUILL, WISP, DOWN, FLINT]), x: W / 2 + rnd(0.1, 0.75) * W, y: rnd(-0.15, 0.9) * floor, w: rnd(26, 70), ms: rnd(600, 950), wait: 190 + rnd(0, 260), vx: -rnd(1.1, 2) * W, vy: rnd(0.2, 0.6) * floor, spin: rnd(-420, 420), fade: [0.1, 0.3], cover: 0.9 });
      flash(HEAD, 0.24, 220);
    },
    /** 떠 있는 적이 맞아 깃털이 빠진다 */
    plucked(b: Box, kind: string) {
      grit(9, [QUILL, DOWN], coat(kind), b.x, b.y, { fast: [180, 620], g: 320, ms: [700, 1200], big: [30, 66] });
      molt(5, coat(kind), { ...b, h: b.h * 0.5 });
    },
    /** 땅에 떨어져 박힌다. b는 땅에 닿은 몸 */
    crashed(b: Box, kind: string, lord: boolean) {
      const { W } = view();
      const y = footOf(b);
      const s = Math.max(size(b), b.w * 0.85) * (lord ? 1.25 : 1);
      const hue = coat(kind);
      flash(GOLD, lord ? 0.42 : 0.26);
      shade(b.x, y - s * 0.2, s * 1.9, s * 1.1, { ms: 620, a: 0.7 });
      boom(GOLD, b.x, y - s * 0.12, s * 1.5, { ms: 460 });
      put('crack', GOLD, { x: b.x, y: y + 6, w: s * 2.2, h: s * 0.56, ms: 1000, grow: [0.45, 1], fade: [0, 0.55], cover: 0.9 });
      put('plates', RUBBLE, { x: b.x, y: y - s * 0.1, w: s * 1.7, h: s * 0.95, ms: 560, grow: [0.35, 1.2], fade: [0, 0.5], cover: 1 });
      put('crest', DUST, { x: b.x, y: y - 6, w: s * 2.5, h: s * 0.75, ms: 760, grow: [0.35, 1.12], fade: [0, 0.6], cover: 0.9 });
      for (let i = 0; i < (lord ? 3 : 2); i++) wave(i ? DUST : GOLD, b.x, y, (lord ? W * 1.15 : s * 2.2) * (1 + i * 0.3), { wait: i * 80, ms: 640, n: i % 2 });
      for (const k of [-1, 0, 1]) smoke(DUST, b.x + k * s * 0.6, y - s * 0.12, s * 0.75, { wait: 40, ms: 1000, vx: k * 150, vy: -70, a: 0.7, cover: 0.85 });
      grit(lord ? 26 : 16, [BOULDER, FLINT, PLATE], STONE, b.x, y - 10, { dir: -90, wide: 160, fast: [380, 1300], g: 1800, big: [22, 62], cover: 1, ms: [550, 1000] });
      grit(lord ? 24 : 13, [QUILL, DOWN], hue, b.x, y - s * 0.2, { dir: -90, wide: 210, fast: [300, 1050], g: 300, big: [32, 84], ms: [1000, 1700] });
      molt(lord ? 18 : 9, hue, { x: b.x, y: y - s * 0.75, w: s * 1.6, h: s * 0.6 }, { wait: 160, ms: [1000, 1600], vy: [60, 190] });
    },
    /** 날개를 쳐 다시 떠오른다 */
    soared(b: Box, kind: string) {
      const y = footOf(b);
      const s = Math.max(size(b), b.w * 0.8);
      const hue = coat(kind);
      put('plumes', hue, { x: b.x, y: b.y, w: s * 1.8, h: s * 1.15, ms: 560, grow: [0.45, 1.15], fade: [0.05, 0.55], a: 0.8, cover: 0.5 });
      for (let i = 0; i < 2; i++) wave(DUST, b.x, y, s * (1.7 + i * 0.6), { wait: i * 110, ms: 560, n: 1 });
      for (const k of [-1, 1]) smoke(DUST, b.x + k * s * 0.4, y, s * 0.6, { ms: 760, vx: k * 260, vy: -20, a: 0.6 });
      grit(12, [QUILL, DOWN], hue, b.x, y - s * 0.2, { dir: 90, wide: 200, fast: [240, 760], g: 120, ms: [800, 1300] });
    },
    /** 큰 새가 화면 위로 솟은 동안 땅의 그림자가 커진다 */
    shadowed(b: Box, ms: number) {
      const { floor } = view();
      put('smoke', SOOT, { n: 3, x: b.x, y: floor * 0.93, w: b.w * 1.5, h: floor * 0.32, ms, grow: [0.25, 1.15], fade: [0.15, 0.12], a: 0.95, cover: 1 });
      molt(8, GOLD, { x: b.x, y: floor * 0.2, w: b.w, h: floor * 0.3 }, { late: ms * 0.5 });
    },
    /** 겨눈다: 가는 빛이 보는 사람에게 닿아 조여 든다 */
    aiming(b: Box, ms: number, STEEL: Hue = IRONLIGHT) {
      const { x, y, z } = front();
      const ty = y + z * 0.1;
      const fx = b.x - b.w * 0.3;
      const fy = b.y - b.h * 0.2;
      flare(STEEL, fx, fy, 150, { ms, spin: 200 });
      line(STEEL, fx, fy, x, ty, 22, { ms: ms + 60, wipe: 0.3, a: 0.85 });
      for (let i = 0; i < 2; i++) put('halo', i ? BLOOD : STEEL, { x, y: ty, w: z * (0.9 - i * 0.2), ms: ms + 40, spin: i ? -160 : 160, grow: [1.6, 0.35], fade: [0.25, 0.1], a: 0.9, cover: 0.7 });
    },
    /** 껍질에 튕긴다 */
    chipped(b: Box) {
      const x = b.x + rnd(-0.18, 0.18) * b.w;
      const y = b.y + rnd(-0.18, 0.14) * b.h;
      boom(STONE, x, y, size(b) * 0.36, { ms: 200 });
      grit(9, [FLINT, PLATE], STONE, x, y, { fast: [260, 820], g: 1500, big: [16, 38], ms: [380, 700], cover: 1 });
      spray(5, STREAK, GOLD, x, y, { along: true, fast: [300, 800] });
    },
    /** 껍질이 산산이 날아간다 */
    shattered(b: Box) {
      const s = Math.max(size(b), b.w * 0.8);
      flash(STONE, 0.34);
      shade(b.x, b.y, s * 1.6, s * 1.5, { ms: 420, a: 0.6 });
      put('plates', STONE, { x: b.x, y: b.y, w: s * 1.7, h: s * 1.6, ms: 620, turn: rnd(-10, 10), grow: [0.55, 1.5], fade: [0, 0.5], cover: 1 });
      boom(GOLD, b.x, b.y, s * 1.35, { ms: 420 });
      put('crack', GOLD, { x: b.x, y: b.y, w: s * 1.7, h: s * 0.6, turn: -24, ms: 560, grow: [0.6, 1.1], fade: [0, 0.6] });
      grit(34, [PLATE, BOULDER, FLINT], STONE, b.x, b.y, { fast: [420, 1650], g: 1500, big: [28, 86], ms: [600, 1100], cover: 1, from: s * 0.2 });
      smoke(DUST, b.x, b.y + b.h * 0.2, s, { wait: 60, ms: 820, a: 0.55 });
    },
    /** 돌이 아래에서 위로 붙는다 */
    hardened(b: Box) {
      const s = Math.max(size(b), b.w * 0.8);
      const y = footOf(b);
      put('crack', STONE, { x: b.x, y: y + 6, w: s * 1.7, h: s * 0.42, ms: 620, grow: [0.5, 1], fade: [0, 0.6], cover: 0.85 });
      for (let i = 0; i < 22; i++) {
        const u = i / 21;
        const side = i % 2 ? 1 : -1;
        const tx = b.x + side * rnd(0.05, 0.42) * b.w;
        const ty = y - u * b.h * 0.95;
        put('grit', i % 3 ? STONE : RUBBLE, { n: one([PLATE, BOULDER, FLINT]), x: tx + side * rnd(60, 190), y: y + rnd(-10, 30), to: [tx, ty], pull: true, w: rnd(38, 86), ms: 270, wait: u * 170, turn: rnd(0, 360), spin: rnd(-300, 300), fade: [0.1, 0.12], cover: 1 });
      }
      put('wall', STONE, { x: b.x, y: y + 14, foot: 0.95, w: s * 1.1, h: Math.max(s, b.h * 1.05), ms: 520, wait: 120, grow: [0.7, 1.05], fade: [0.15, 0.5], a: 0.6, cover: 0.4 });
      grit(10, FLINT, STONE, b.x, y, { wait: 380, dir: -90, wide: 160, fast: [240, 700], g: 1500, big: [16, 38], cover: 1 });
    },
    wood: wood as Record<keyof typeof wood, Blow>,
    wide: wide as Record<keyof typeof wide, Blow>,
    /** 얼굴 칸에 감긴다, 끊어져 흩어진다 */
    bound(b: Box, tie: Tie) {
      const w = Math.max(210, b.w * 1.9);
      if (tie === 'web') web(b.x, b.y, w, { ms: 560 });
      else put('wreath', BRIAR, { x: b.x, y: b.y, w, h: w * 0.95, ms: 560, spin: 120, grow: [1.5, 0.8], fade: [0.08, 0.4], cover: 0.9 });
      chips(8, tie === 'web' ? SCRAP : [LEAF1, SPRIG], tie === 'web' ? SILK : LEAFY, b.x, b.y, { fast: [140, 460], g: 400, big: [18, 38] });
    },
    loosed(b: Box, tie: Tie) {
      const hue = tie === 'web' ? SILK : LEAFY;
      flare(hue, b.x, b.y, 190, { ms: 260, a: 0.8 });
      for (const k of [-1, 1]) line(hue, b.x + k * 14, b.y, b.x + k * b.w * 0.95, b.y - b.h * 0.42, 34, { ms: 300 });
      chips(16, tie === 'web' ? SCRAP : [SPRIG, LEAF1], hue, b.x, b.y, { fast: [240, 820], g: 900, big: [22, 48], ms: [460, 860] });
    },
    /** 가시가 솟는다 */
    bristle(b: Box) {
      const s = size(b);
      put('thorns', BRIAR, { x: b.x, y: b.y, w: s * 1.9, h: s * 1.9, ms: 520, grow: [0.3, 1.1], fade: [0, 0.5], cover: 0.85 });
      put('crack', BRIAR, { x: b.x, y: footOf(b) + 6, w: s * 1.7, h: s * 0.42, ms: 620, grow: [0.5, 1], fade: [0, 0.6], cover: 0.8 });
      chips(18, [THORN, SPRIG], BRIAR, b.x, footOf(b) - 20, { dir: -90, wide: 140, along: true, fast: [320, 1000], g: 1100 });
    },
    /** 가시가 때린 사람의 얼굴로 튄다 */
    pricked(from: Box, to: Box) {
      const x = from.x + rnd(-0.18, 0.18) * from.w;
      const y = from.y + rnd(-0.1, 0.16) * from.h;
      put('thorns', BRIAR, { x, y, w: size(from) * 0.8, h: size(from) * 0.8, turn: rnd(0, 90), ms: 260, grow: [0.4, 1.1], fade: [0, 0.5], cover: 0.85 });
      for (let i = 0; i < 5; i++) put('chips', BRIAR, { n: THORN, x, y, to: [to.x + rnd(-22, 22), to.y + rnd(-18, 18)], bow: rnd(-70, 70), along: true, w: rnd(54, 78), ms: 200, wait: i * 12, fade: [0.05, 0.05], cover: 1 });
      boom(BLOOD, to.x, to.y, 170, { wait: 150, ms: 300 });
      chips(6, THORN, BRIAR, to.x, to.y, { wait: 160, along: true, fast: [180, 560], g: 700, big: [20, 38] });
    },
    /** 부하를 부른다 */
    called(b: Box, tie: Tie) {
      const s = size(b);
      const hue = tie === 'web' ? SILK : LEAFY;
      for (let i = 0; i < 3; i++) put('foe', hue, { n: 3, x: b.x, y: b.y - b.h * 0.16, w: s * 1.9, h: s * 1.7, ms: 640, wait: 470 + i * 80, turn: i * 40, grow: [0.12, 1.15], fade: [0.05, 0.5], a: 0.85 - i * 0.15 });
      wave(hue, b.x, footOf(b), view().W * 1.2, { wait: 560, ms: 700 });
      drift(18, tie === 'web' ? SCRAP : [LEAF1, LEAF5], hue, { ...b, h: b.h * 0.8 }, { art: 'chips', vy: [-260, -90], big: [24, 54] });
    },
    /** 쓰러진 자리에서 뿌리나 거미줄이 솟아 몸이 다시 선다 */
    woke(b: Box, tie: Tie) {
      const y = footOf(b);
      const w = Math.max(170, b.w * 1.5);
      if (tie === 'web') {
        web(b.x, b.y, w * 1.15, { ms: 760 });
        for (const k of [-1, 0, 1]) put('silk', SILK, { x: 0, y: 0, w: 54, ms: 620, wait: 40 + (k + 1) * 30, wipe: 0.4, cover: 0.7, path: (u) => [b.x + k * w * 0.4 * (1 - u), y - u * b.h * 1.25] });
      } else {
        put('roots', BARK, { x: b.x, y: y + 16, foot: 0.97, w: w * 1.1, h: Math.max(150, b.h * 1.35), ms: 780, grow: [0.3, 1.04], fade: [0.03, 0.4], cover: 1 });
        put('coil', LEAF, { x: b.x, y: y + 8, foot: 0.95, w: w * 0.8, h: Math.max(170, b.h * 1.5), ms: 760, wait: 90, grow: [0.8, 1.05], fade: [0.12, 0.5] });
      }
      put('crest', DUST, { x: b.x, y, w: w * 1.4, ms: 520, grow: [0.4, 1.1], fade: [0, 0.6], cover: 0.8 });
      chips(12, tie === 'web' ? SCRAP : [LEAF1, SPRIG], tie === 'web' ? SILK : LEAFY, b.x, y - 16, { dir: -90, wide: 120, fast: [220, 720], g: 900, big: [20, 46] });
    },
    /** 우두머리를 따라 시든다 */
    wilted(b: Box) {
      smoke(SOOT, b.x, b.y + b.h * 0.2, Math.max(150, b.w * 1.3), { ms: 760, a: 0.7, cover: 1, vy: -40 });
      drift(14, [LEAF5, LEAF1], MAPLE, b, { art: 'chips', vy: [-40, 130], vx: [-90, 90], big: [20, 44], ms: [620, 1050], spin: 220, late: 160 });
    },
    /** 랜드마크의 손님의 것(guestScenes.ts) */
    guest,
    /** 지금 기술을 쓰는 사람. 손님이면 그 색으로 물든다 */
    by(at: GuestCast) {
      doer = at.who;
      guest.begin(at);
    },
    /** draw가 그리는 것을 x의 세로줄로 뒤집어 수정의 빛깔로 비춘다. x가 null이면 그대로 */
    reflect(x: number | null, draw: () => void, local = false) {
      pane = x;
      // 갈래로 비춘 빛은 물건에만 남긴다. 본디 장면의 화면 전체 번쩍임은 옮기지 않는다.
      framed = local;
      try {
        draw();
      } finally {
        pane = null;
        framed = false;
      }
    },
    /** 둘이 함께 쓰기 직전에: 두 사람과 우리 셋의 칸 */
    together(at: PairCast) {
      paired.of(at);
    },
    /** fork는 이 기술에 고른 갈래 */
    cast(id: string, c: Box, t: Box[], fork?: ForkOf) {
      forked.aim(c, t);
      inFork(id, fork, () => (fork ? forked.cast(fork, id, c, t, CAST[id] ?? 120) : casts[id]?.(c, t, CAST[id] ?? 120)));
    },
    hit(id: string, b: Box, n: number, last: boolean, tier: Tier, fork?: ForkOf) {
      inFork(id, fork, () => {
        dense = FEEL[tier].bits;
        if (fork) forked.hit(fork, id, b, n, last);
        else (hits[id] ?? hits.cut)(b, n, last);
        dense = 1;
        if (last) after[id]?.(b);
      });
      if (fork) this.signed(id, b, n, last, fork);
    },
    /** 갈래의 표시만 덧그린다 */
    signed(id: string, b: Box, n: number, last: boolean, fork: ForkOf) {
      slim = SLIM[id] ?? SLIM_ONE;
      forked.signed(fork, b, n, last);
      slim = 1;
    },
    help(id: string, t: Box[], fork?: ForkOf) {
      if (!t.length) return;
      inFork(id, fork, () => {
        if (fork) forked.help(fork, id, t);
        else helps[id]?.(t);
        after[id]?.(t[0]);
      });
    },
    foes,
    guard,
    /** 끊었다 */
    broke(b: Box) {
      const s = size(b);
      flash(GOLD, 0.34);
      boom(GOLD, b.x, b.y, s * 1.6, { ms: 520 });
      put('crack', GOLD, { x: b.x, y: b.y, w: s * 1.7, h: s * 0.6, turn: -24, ms: 560, grow: [0.6, 1.1], fade: [0, 0.6] });
      spray(30, [...SHARD, STREAK], GOLD, b.x, b.y, { fast: [380, 1300], g: 1200, big: [20, 56], ms: [500, 950] });
    },
    burned(b: Box) {
      const s = size(b);
      fire(FLAME, b.x, footOf(b) + 10, s, b.h * 0.95, { ms: 560 });
      spray(12, [EMBER, TONGUE], FLAME, b.x, b.y + s * 0.2, { dir: -90, wide: 70, fast: [200, 620], g: -200 });
    },
    poisoned(b: Box) {
      put('splash', VENOM, { x: b.x, y: b.y, w: 220, h: 250, ms: 460, fade: [0, 0.3], cover: 0.8 });
      drift(10, [BUBBLE, BEAD], VENOM, b, { vy: [-220, -80], late: 120, ms: [450, 760] });
    },
    healed(b: Box, pale = false) {
      const hue = wet ? JADE : pale ? ASHES : LEAF;
      const s = Math.min(420, Math.max(190, Math.min(b.w, b.h) * 1.1));
      put('coil', hue, { x: b.x, y: footOf(b) + 10, foot: 0.95, w: s * 0.9, h: Math.max(s * 1.2, b.h * 1.05), ms: 720, grow: [0.8, 1.05], fade: [0.12, 0.5] });
      drift(12, [CROSS, PETAL], hue, b, { vy: [-240, -90], late: 160 });
    },
    /** 덧그림: 앞사람이 낸 자국 위에 숯으로 세 번 더 긋는다 */
    retraced(b: Box) {
      const s = size(b);
      for (let i = 0; i < 3; i++) put('slash', OCHRE, { n: i, x: b.x + (i - 1) * s * 0.12, y: b.y + (i - 1) * s * 0.16, w: s * (1.7 - i * 0.15), h: s * 0.34, turn: -32 + i * 7, flip: i === 1, wipe: 0.3, wait: i * 60, ms: 520, fade: [0, 0.5], cover: 1, dry: 0.5 });
      smoke(DUST, b.x, b.y, s * 0.9, { wait: 120, ms: 700, a: 0.5 });
      spray(14, SHARD, OCHRE, b.x, b.y, { fast: [220, 760], g: 1100, big: [12, 30], wait: 120 });
    },
    /** 몸에 붙은 것이 떨어진다: 물기, 모래, 빠진 힘 */
    shed(b: Box, what: 'wet' | 'sand' | 'sap') {
      const hue = what === 'wet' ? WATER : what === 'sand' ? POWDER : GHOST;
      spray(what === 'sap' ? 12 : 20, what === 'wet' ? [DROP, BEAD] : SHARD, hue, b.x, b.y - b.h * 0.3, { dir: -90, wide: 190, along: what === 'wet', fast: [260, 760], g: 1300, big: what === 'wet' ? [22, 48] : [10, 26], cover: 0.9 });
      put('halo', hue, { x: b.x, y: b.y, w: Math.max(170, b.w * 1.3), ms: 420, grow: [0.5, 1.25], fade: [0, 0.6], a: 0.75 });
    },
    /** 부른 이름이 닿아 쓰러진 사람이 다시 선다. 한 싸움에 한 번이라 필살기만큼 크다 */
    recalled(b: Box) {
      const { W, floor } = view();
      const s = Math.max(190, Math.min(b.w, b.h) * 1.2);
      flash(GILT, 0.16);
      beam(0, GILT, b.x, footOf(b) + 24, Math.max(340, b.w * 2.6), { ms: 1500, a: 0.9 });
      beam(1, MOLTEN, b.x, footOf(b) + 24, Math.max(190, b.w * 1.4), { ms: 1150, wait: 60, a: 0.7 });
      for (let i = 0; i < 4; i++) put('halo', i % 2 ? MOLTEN : GILT, { x: b.x, y: b.y, w: s * (1.2 + i * 0.75), ms: 1100, wait: i * 85, spin: i % 2 ? -80 : 80, grow: [0.25, 1.15], fade: [0.04, 0.6], a: 0.95 - i * 0.14 });
      put('coil', GILT, { x: b.x, y: footOf(b) + 12, foot: 0.95, w: s * 1.2, h: Math.max(s * 1.7, b.h * 1.7), ms: 980, wait: 90, grow: [0.6, 1.1], fade: [0.08, 0.5] });
      for (let i = 0; i < 3; i++) wave(i % 2 ? GILT : MOLTEN, b.x, footOf(b), W * (0.9 + i * 0.45), { wait: i * 130, ms: 820, n: i % 2 });
      put('wall', GILT, { x: W / 2, y: floor + 26, foot: 0.95, w: W * 1.2, h: floor * 0.55, ms: 900, wait: 150, grow: [0.8, 1.05], fade: [0.1, 0.6], dry: 0.4, a: 0.55 });
      flare(GILT, b.x, b.y, s * 2.4, { wait: 90, ms: 640 });
      spray(34, [PETAL, FEATHER, STREAK], GILT, b.x, b.y, { dir: -90, wide: 170, fast: [420, 1250], g: 620, big: [26, 64], ms: [700, 1300], cover: 0.6 });
      drift(38, [PETAL, FEATHER, GLINT], GILT, { x: W / 2, y: floor * 0.75, w: W, h: floor * 0.7 }, { vy: [-260, -90], late: 420, ms: [800, 1400] });
    },
    boosted(b: Box, foe = false, earthy = false, crimson = false, wine = false) {
      const s = Math.min(480, Math.max(200, Math.min(b.w, b.h) * 1.2));
      if (wet && foe) {
        // 물속에서는 불이 서지 않는다: 붉은 흙탕이 끓어오르고 김과 물방울이 솟는다
        const y = footOf(b);
        shade(b.x, b.y, s * 1.3, s * 1.2, { ms: 640, a: 0.5, hue: TRENCH });
        for (let i = 0; i < 7; i++) put('smoke', i % 3 === 1 ? DEEPSEA : RUSTMUD, { x: b.x + ((i % 4) - 1.5) * s * 0.24, y: y - (i % 3) * b.h * 0.14, w: s * rnd(0.46, 0.7), h: s * rnd(0.46, 0.7), ms: 860, wait: i * 42, vy: -b.h * 0.75, drag: 1.2, turn: rnd(0, 360), spin: rnd(-50, 50), grow: [0.45, 1.25], fade: [0.08, 0.6], a: 0.85, cover: 0.9 });
        silt(b.x, y + 24, s * 1.35, { hue: RUSTMUD, a: 0.85, ms: 820 });
        bubbles(20, { x: b.x, y: y - b.h * 0.2, w: s * 0.9, h: b.h * 0.5 }, { late: 300, vy: [-520, -220], big: [16, 56] });
        return;
      }
      const hue = wine ? WINE : crimson ? CRIMSON : earthy ? KINDLED : foe ? BLOOD : GOLD;
      put('wall', hue, { x: b.x, y: footOf(b) + 16, foot: 0.95, w: s, h: Math.max(s, b.h), ms: 560, grow: [0.75, 1.08], fade: [0.08, 0.5], dry: 0.4 });
      drift(10, [STREAK, EMBER], hue, b, { vy: [-420, -180], late: 120, ms: [360, 620], spin: 0 });
    },
    sapped(b: Box, dusty = false, ashy = false) {
      const hue = ashy ? ASHES : dusty ? EARTH : wet ? DEEPSEA : GHOST;
      smoke(hue, b.x, b.y, 200, { ms: 620, vy: 70, a: 0.65 });
      drift(7, ASH, hue, b, { vy: [60, 190], late: 90, ms: [380, 620] });
    },
    marked(b: Box) {
      put('halo', GLASS, { x: b.x, y: b.y - b.h * 0.12, w: size(b) * 0.75, ms: 520, spin: 120, grow: [1.5, 0.8], fade: [0.1, 0.5] });
    },
    item(b: Box) {
      flare(GOLD, b.x, b.y, 170, { ms: 380 });
      spray(12, [GLINT, PETAL], GOLD, b.x, b.y, { fast: [120, 420], g: 200 });
    },
    /** 물에 잠기고 솟는다 */
    water(b: Box, up: boolean) {
      const y = b.y + b.h * 0.5;
      const w = b.w * (up ? 1.9 : 1.4);
      put('splash', WATER, { x: b.x, y: y - w * 0.2, w, h: w * (up ? 1.5 : 1.05), ms: up ? 720 : 560, fade: [0, 0.25], cover: 0.8 });
      for (let i = 0; i < 2; i++) wave(WATER, b.x, y, b.w * (1.6 + i * 0.7), { wait: i * 90, ms: 720, n: 1 });
      spray(up ? 26 : 12, [DROP, BEAD], WATER, b.x, y, { dir: -90, wide: 80, along: true, fast: up ? [420, 1150] : [200, 520], g: 1700, cover: 0.8, ms: [480, 900] });
      if (up) for (const k of [-1, 1]) smoke(WATER, b.x + k * b.w * 0.4, y - 20, b.w * 0.7, { ms: 760, vy: -40, a: 0.45 });
    },
    /** 쓰러진다: 몸이 재와 빛으로 흩어진다 */
    fell(b: Box) {
      const s = size(b);
      boom(MOLTEN, b.x, b.y, s * 1.25, { ms: 460 });
      smoke(SOOT, b.x, b.y + b.h * 0.1, s * 1.2, { ms: 900, a: 0.8, cover: 1 });
      wave(DUST, b.x, footOf(b), s * 1.8, { ms: 560 });
      drift(26, ASH, SOOT, { ...b, w: b.w * 0.8 }, { vy: [-330, -60], vx: [-120, 160], big: [18, 48], ms: [600, 1100], late: 140 });
      drift(20, [EMBER, GLINT], MOLTEN, { ...b, w: b.w * 0.7 }, { vy: [-460, -140], late: 200 });
    },
    /** 군주가 쓰러지는 동안의 터짐 하나(k는 차례) */
    cracking(b: Box, k: number) {
      const s = size(b);
      const x = b.x + [-0.22, 0.2, -0.04, 0.1][k % 4] * b.w;
      const y = b.y + [-0.16, 0.08, 0.26, -0.3][k % 4] * b.h;
      boom(GOLD, x, y, s * (0.8 + k * 0.16), { ms: 420 });
      put('crack', GOLD, { x, y, w: s * 1.3, h: s * 0.5, turn: [-52, 30, 74, -20][k % 4], ms: 900, grow: [0.5, 1.1], fade: [0, 0.5] });
      line(GOLD, x, y, x + [-1, 1, -0.5, 0.7][k % 4] * s * 1.5, y - s * 1.1, 60, { ms: 520 });
      spray(16, [STREAK, ASH], MOLTEN, x, y, { fast: [300, 1100], along: true });
    },
    lordFell(b: Box) {
      const f = full();
      const { W, floor } = view();
      const y = footOf(b);
      flash(GOLD, 0.55);
      beam(0, GOLD, b.x, y, f * 0.9, { ms: 1100 });
      boom(GOLD, b.x, b.y, f * 1.35, { ms: 720 });
      boom(MOLTEN, b.x, b.y, f * 0.9, { ms: 560, wait: 110 });
      for (let i = 0; i < 3; i++) wave(i % 2 ? MOLTEN : GOLD, b.x, y, W * (1.1 + i * 0.3), { wait: i * 120, ms: 820, n: i % 2 });
      for (let i = 0; i < 5; i++) smoke(SOOT, W * (0.1 + i * 0.2), floor * 0.82, f * 0.42, { wait: 60 + i * 40, ms: 1300, a: 0.8, cover: 1, vy: -110 });
      drift(60, [ASH, EMBER, GLINT], GOLD, { ...b, w: b.w, h: b.h }, { vy: [-620, -120], vx: [-260, 260], big: [18, 56], ms: [900, 1600], late: 420 });
    },
    /** 군주가 들어올 때와 큰 기술의 그림이 들어올 때 뒤에 깔리는 바람 */
    enter(big: boolean, ashy = false) {
      const { W, floor } = view();
      for (let i = 0; i < 4; i++) smoke(SOOT, W * (0.1 + i * 0.27), floor * 0.9, floor * 0.55, { ms: 1100, wait: i * 60, a: 0.7, cover: 0.9 });
      if (wet) bubbles(big ? 34 : 14, { x: W / 2, y: floor * 0.75, w: W, h: floor * 0.6 }, { vy: [-420, -120], late: 500, ms: [800, 1400], big: [18, 58] });
      else drift(big ? 40 : 16, [EMBER, ASH], ashy ? CRIMDIM : MOLTEN, { x: W / 2, y: floor * 0.75, w: W, h: floor * 0.6 }, { vy: [-420, -120], late: 500, ms: [800, 1400] });
    },
    /** 이긴 순간: 글씨 뒤가 한 번 밝아졌다가 천천히 가라앉고 금빛 조각이 내린다. 빛살은 돌지도 커지지도 않는다: 가는 살이 지나가면 같은 자리가 거듭 번쩍인다 */
    won(lord: boolean) {
      wet = false;
      const { W, H } = view();
      const y = H * 0.4;
      const z = Math.min(Math.max(W, H), Math.min(W, H) * 1.7);
      const calmly = { x: W / 2, y, fade: [0.14, 0.8] as [number, number], grow: [1, 1.03] as [number, number] };
      put('smoke', FLAME, { ...calmly, n: 3, w: W * 1.7, h: H * 0.9, ms: 1500, a: 0.26, cover: 0.2 });
      put('star', GILT, { ...calmly, w: z * 1.45, h: z * 1.45, turn: 12, ms: 1500, a: 0.5, cover: 0.85 });
      put('impact', GILT, { ...calmly, w: z * 1.05, h: z * 1.05, turn: 40, ms: 1150, a: 0.95, cover: 0.95 });
      put('halo', GILT, { ...calmly, w: z * 0.8, turn: 30, ms: 1300, a: 0.4 });
      for (let i = 0; i < (lord ? 26 : 16); i++) put('bits', i % 3 ? GOLD : FLAME, { n: one([PETAL, FEATHER, SLIVER]), x: rnd(0, 1) * W, y: rnd(-0.1, 0.3) * H, w: rnd(20, 48), ms: rnd(1100, 1700), wait: rnd(0, 300), vx: rnd(-30, 30), vy: rnd(140, 300), spin: rnd(-90, 90), turn: rnd(0, 360), fade: [0.15, 0.45], a: 0.75, cover: 0.8 });
      for (const k of [-1, 1]) spray(lord ? 12 : 8, [STREAK, PETAL], GOLD, W / 2 + k * W * 0.42, H * 0.72, { dir: -90 - k * 24, wide: 50, along: true, fast: [500, 1300], g: 900, big: [18, 42], ms: [800, 1300], drag: 1.1 });
    },
  };
}
