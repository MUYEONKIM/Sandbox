import { sound } from '../../sound/engine';
import { SFX, type SfxKey } from '../../sound/catalog';
import { tripGuard, tripMost, tripPlay, tripVenom, type TripEvent, type TripFoe, type TripMove } from '../../game/tripRules';
import { aimAlly, aimFoe, aimHelp, aimHurt, joinIn, lastWord, shelter, signTeam, stirring } from './aim';
import { landAction, scaleAttack, type LandAction } from './landAction';
import { TRIP_ART as Art } from './art';
import { signOf } from './forks';
import { folkScene } from './folk';
import { hasTool } from './forkTools';
import type { ForkOf } from './forkScenes';
import { delayed, gaugeOf, isFour, likeOf, sawSpecial, seenSpecial, specialOf, vowsOf } from './four';
import { dot, ink } from './ink';
import { FEEL, PEAK, PEAK_MS, ZOOM_BACK, ZOOM_IN, type Tier } from './feel';
import { COMMANDS, commandsOf, GLYPH, hpLine, pictured, loadSoon, markOf, maskAt, src, type TripKit } from './kit';
import { AGAIN, MEET_MS, pairArt, PAIRS, seamHtml, STAND_MS, clashHtml } from './pairs';
import { PAIR_SOFT, PAIR_SOUND } from './pairScenes';
import { guestMarks } from './guestMarks';
import { isGuest } from './guests';
import { GUEST_VOICE, type GuestHost } from './guestScenes';
import { breakGuide, fightGuide, flowGuide, landGuide, forgetGuides, GUIDE_AGAIN, guided } from './guide';
import { flowClock, flowPanel, manHtml, PACE, ringHtml, type FlowHost } from './flow';
import { paint, press as dab, rise, shake, stamp } from './motion';
import type { TripRun } from './run';
import type { LandGuide, LandStep } from './guide';
import { signAt } from './signs';
import { josa } from '../../ui/notice';
import { CAST, GAP, scenes, type Box, type Scenes, type Tie } from './scenes';
import { shardsOf } from './shards';
import { moreOf, warmVfx, type Vfx } from './vfx';

/**
 * 전투 화면(2026-12-27 ui.ts에서 나눔): 적, 사람 셋, 지금 고른 사람의 명령 넷. 규칙은 TripRun에게만 묻는다.
 * 고른 것은 바로 적용되고 명령 줄은 다음 사람으로 넘어간다. 움직임은 그 뒤를 따라가며 눌러도 넘어가지 않는다. 움직이는 동안 고른 것은 하나만 받아 두었다가 이어서 한다.
 * 모두 붓으로 그은 자국이다(ink.ts, ink.css). 움직임은 transform과 opacity만 쓰고(획을 긋는 짧은 동안만 자른 자리를 다시 그린다) 끝나면 스스로 치운다.
 * 기술과 공격의 효과는 효과 층(vfx.ts)에 장면(scenes.ts)으로 그린다. 그 층을 쓸 수 없으면 여기의 붓 자국(slash, fx, rake)으로 그린다.
 * 아무것도 누르지 않으면 몬스터의 숨만 돈다.
 */
export interface FightHost {
  R: TripRun;
  app: HTMLElement;
  screen: HTMLElement;
  /** 큰 기술과 군주의 등장이 나오는 곳 */
  cut: HTMLElement;
  kit: TripKit;
  calm: MediaQueryList;
  /** 창이 닫힐 때 함께 끊긴다 */
  signal: AbortSignal;
  /** 자판(shell.ts가 보내는 trip-key)이 오는 곳 */
  root: ShadowRoot;
  /** 싸움이 끝나고 움직임도 다 보였다 */
  over(): Promise<void> | void;
  /** 비어 있는 자리의 사람. 칸을 숨긴다 */
  absent?: string | null;
  /** 내 차례에 스스로 할 것 하나('a:hammer:0', 'i:salve:me', 't'). 없으면 null. 켠 뒤에는 root에 TRIP_AUTO를 보내 깨운다 */
  auto?: () => string | null;
  /** 스스로 흘러가는 싸움(flow.ts). 있으면 아래 칸에 세 사람의 스킬이 모두 보이고 차례 마치기가 없다 */
  flow?: FlowHost;
  /** 얼굴 칸에 다른 그림을 쓸 사람의 HTML */
  bustOf?: (id: string) => string | undefined;
  /** 오른쪽 위에 단추가 하나 더 있다: 할 일이 다 보이고 단추에 가리지 않게 자리를 비운다 */
  headroom?: boolean;
}
export const TRIP_AUTO = 'trip-auto';
export interface FightScreen {
  size(): void;
  close(): void;
}

const FX: Record<string, string> = { cut: 'slash', flurry: 'slash', pour: 'fire', hammer: 'thud', forge: 'thud', point: 'star', dose: 'ice', meteor: 'star', ray: 'star', pick: 'ice', gale: 'ice', rope: 'thud', pan: 'thud', flame: 'fire' };
/** 제 소리가 없는 장면이 빌리는 소리 */
const VOICE: Record<string, string> = { bloom: 'aid', lantern: 'chart', ...GUEST_VOICE };
/** 효과마다의 색 */
const TINT: Record<string, string> = { fire: 'var(--fire)', ice: 'var(--steel)', star: 'var(--glow)', guard: 'var(--steel)', heal: 'var(--leafy)', thud: 'var(--bone)', shatter: 'var(--fire)' };
/** 적마다의 공격 갈래: 물기, 할퀴기, 칼, 내려치기, 쏘기, 떼의 침, 돌진. 적지 않은 적은 할퀸다 */
type Blow = 'bite' | 'claw' | 'blade' | 'smash' | 'shot' | 'sting' | 'charge' | keyof Scenes['wood'] | keyof Scenes['cliff'] | keyof Scenes['prism'] | keyof Scenes['cloud'] | keyof Scenes['star'] | keyof Scenes['cave'] | keyof Scenes['abyss'] | keyof Scenes['hell'] | keyof Scenes['castle'] | keyof Scenes['bone'];
const BLOWS: Record<string, Blow> = { rat: 'bite', dog: 'bite', leech: 'bite', snake: 'bite', hydra: 'bite', spear: 'blade', bandit: 'blade', knight: 'blade', chief: 'smash', mossman: 'smash', troll: 'smash', toad: 'smash', slime: 'smash', minotaur: 'smash', boar: 'charge', archer: 'shot', lizard: 'shot', hag: 'shot', fungus: 'shot', swarm: 'sting', spider: 'bite', broodmother: 'bite', wolf: 'fang', bear: 'maul', snapper: 'snap', owl: 'talon', puppet: 'jab', stag: 'gore', shaman: 'hex', sprout: 'stab', warden: 'reap', treant: 'arm', vulture: 'rip', harpy: 'rip', bats: 'flock', ram: 'butt', golem: 'slam', centipede: 'jaws', gargoyle: 'rip', raider: 'hook', gunner: 'bolt', windcaller: 'twist', harpyqueen: 'rip', sentinel: 'pillar', griffin: 'rip', prismslime: 'glob', scorpion: 'stinger', mantis: 'cross', mirrorwraith: 'scrape', duelist: 'lunge', lightserpent: 'squeeze', lampbearer: 'lamp', prismist: 'ray', gazer: 'glare', porcupine: 'quills', colossus: 'mallet', mirrorwitch: 'shardfan', qilin: 'hoof', stormmass: 'fist', skyray: 'whisk', boltjelly: 'tendril', cloudeel: 'gulp', topiary: 'rend', gardener: 'snip', rainpriest: 'jet', lancer: 'joust', drummer: 'club', stormgiant: 'column', chimera: 'heads', leviathan: 'devour', gnawer: 'gnaw', panther: 'prowl', domecrab: 'clamp', ringeye: 'gaze', diver: 'harpoon', hourkeeper: 'sandfall', starcaller: 'starbolt', moonhare: 'pestle', weigher: 'weight', armillar: 'gearfist', gemini: 'twinblade', centaur: 'arrows', olm: 'gills', cricket: 'kicks', whipspider: 'feelers', starmole: 'digs', tortoise: 'beaks', wormveil: 'snags', aurochs: 'horns', clayman: 'clayfist', torchman: 'torchswing', chanter: 'chant', sabertooth: 'sabers', bigshadow: 'wallspear', mammoth: 'tusks', angler: 'nibble', isopod: 'platecrush', mantisprawn: 'clubs', nautilus: 'shellspin', urchin: 'spikejab', lionfish: 'finlash', seahorse: 'lanceride', captain: 'cutlass', netcaster: 'netthrow', tidepriest: 'tidebolt', siren: 'songlance', armorshark: 'sharkbite', kraken: 'armlash', hellcrow: 'pecks', emberimp: 'spits', jailer: 'keyclub', chainbound: 'chaintie', burden: 'boulder', skullheap: 'bonehail', headless: 'ironcut', scribe: 'strikeout', reaper: 'hemcut', cerberus: 'maws', executioner: 'axecut', yama: 'gavelhit', bloodbats: 'batnip', walkarmor: 'longsword', bitebook: 'bookbite', chandspider: 'leghook', porcelain: 'pirouette', veilghost: 'veiltouch', framed: 'portraitcut', butler: 'trayswing', housekeeper: 'keyjab', werewolf: 'moonclaws', countess: 'fanthrust', vampire: 'nightclaw', censer: 'censerswing', jackal: 'jackalsnap', scarab: 'scarabrush', antlion: 'antjaws', wrapped: 'bandlash', sandworm: 'wormbite', dustdevil: 'jackalsnap', hoodsnake: 'hoodstrike', tombguard: 'stonelance', dunerunner: 'khopeshes', oldking: 'crookfall', bonecolossus: 'boneclub', sphinx: 'greatpaw', whelp: 'bite', kobold: 'claw', chestmaw: 'bite', icewolf: 'bite', snowape: 'smash', iceserpent: 'bite', relicblade: 'blade', frozenknight: 'blade', wyrmkeeper: 'shot', slayer: 'blade', wyvern: 'claw', frostgiant: 'smash', blackdragon: 'claw' };
/** 예고한 큰 공격만 다른 적 */
const BIG_BLOWS: Record<string, Blow> = { minotaur: 'charge', knight: 'smash', hydra: 'smash', spear: 'smash', owl: 'swoop', warden: 'briar', treant: 'uproot', vulture: 'dive', ram: 'ram', gunner: 'snipe', harpyqueen: 'dive', sentinel: 'monolith', griffin: 'skyfall', gazer: 'stare', colossus: 'toll', mirrorwitch: 'mirrorfall', qilin: 'pour', topiary: 'pounce', stormgiant: 'crush', leviathan: 'surge', panther: 'ambush', moonhare: 'moonfall', armillar: 'orbitcrush', centaur: 'greatarrow', tortoise: 'bulwark', aurochs: 'stampede', sabertooth: 'saberleap', bigshadow: 'greatspear', mammoth: 'trample', angler: 'lureswallow', siren: 'highnote', armorshark: 'sharkram', kraken: 'armslam', headless: 'neckfire', executioner: 'axefall', yama: 'gavelcrush', chandspider: 'chandfall', vampire: 'cloakfall', sandworm: 'wormburst', bonecolossus: 'bonefall', sphinx: 'pounceland' };
/** 화면 위로 솟았다가 내리꽂는 적과 그 동안(ms) */
const DIVES: Record<string, number> = { vulture: 720, harpyqueen: 940, griffin: 1240, topiary: 640, panther: 640 };
/** 겨눈 뒤에 쏘는 적의 큰 공격과 겨누는 동안(ms) */
const AIMS: Record<string, number> = { gunner: 460, gazer: 520 };
/** 겨누는 빛의 빛깔(적지 않으면 쇠의 빛) */
const AIM_HUES: Record<string, [number, number]> = { gazer: [0xffd6de, 0xff2648] };
/** 뿔에 빛을 모으는 동안(ms) */
const HORN_MS = 980;
/** 세 빛이 한 점에 모이는 동안, 판이 내려와 닫히는 동안, 몸이 떨리는 동안(ms) */
const FLASH_MS = 310;
const VEIL_MS = 420;
const SPLIT_MS = 340;
/** 등의 빛이 차례로 켜지는 동안, 몸에 전기가 모이는 동안, 막은 번개가 방패에 멎어 있는 동안, 군주가 가라앉는 동안(ms) */
const SPINE_MS = 940;
const SWELL_MS = 420;
const CATCH_MS = 200;
/** 방전 소리가 차오르다 터지기까지 */
const BURST_MS = 300;
const SINK_MS = 1150;
/** 별자리가 멎은 듯 번쩍이는 동안, 별빛이 적마다 꽂히는 사이, 별이 떨어지는 동안과 꺾여 꽂히는 동안, 시계가 거꾸로 도는 동안, 활을 다 당기는 동안(ms) */
const ALIGN_MS = 330;
const NEEDLE_MS = 90;
const FALL_MS = 520;
const SWERVE_MS = 760;
const REWIND_MS = 760;
const DRAW_MS = 900;
/** 메아리의 고리가 맞을 곳에 닿기까지, 군주가 발을 들었다가 구르기까지, 달려와 화면을 덮기까지(ms) */
const ECHO_MS = 260;
const STOMP_MS = 520;
const CHARGE_MS = 620;
/** 별자리의 별마다의 명령과 표식 */
const SIGN_ACTS = { attack: [0, 'cut'], skill: [1, 'flurry'], guard: [2, 'stand'] } as const;
/** 별의 가로 자리와, 차례마다 돌려 쓰는 높이(px). 별의 수마다 */
const SIGN_X = [[], [126], [78, 178], [42, 132, 222]];
const SIGN_Y = [[], [[6], [3]], [[12, 0], [0, 12], [6, 2]], [[10, 0, 12], [0, 13, 3], [13, 4, 0], [2, 12, 7]]];
/** 몸에 흐르는 전기의 수 */
const ARCS = 6;
/** 걷힐 때 판마다 날아가는 쪽(판 크기의 백분율) */
const AWAY = [[-70, -60], [75, -55], [-95, 10], [90, 25], [30, -100], [-40, 70]];
/** 묶는 공격만 다른 적과, 무엇으로 묶는지(적지 않은 적은 덩굴) */
const TIE_BLOWS: Record<string, Blow> = { spider: 'web', snapper: 'lash', treant: 'lash' };
const WEAVERS = ['spider', 'broodmother'];
const tieOf = (kind: string): Tie => (WEAVERS.includes(kind) ? 'web' : 'vine');
/** 모두에게 하는 공격. 적지 않은 적은 땅을 울린다 */
const WIDE_BLOWS: Record<string, 'scream' | 'venom' | 'spore' | 'cold' | keyof Scenes['wide'] | keyof Scenes['sweeps'] | keyof Scenes['spans'] | keyof Scenes['skies'] | keyof Scenes['starry'] | keyof Scenes['caveall'] | keyof Scenes['abyssall'] | keyof Scenes['hellall'] | keyof Scenes['castleall'] | keyof Scenes['boneall']> = { banshee: 'scream', drowned: 'cold', slime: 'venom', toad: 'venom', hydra: 'venom', fungus: 'spore', broodmother: 'web', moth: 'dust', treant: 'storm', harpy: 'shriek', harpyqueen: 'shriek', centipede: 'scythe', griffin: 'beat', prismslime: 'ooze', mirrorwraith: 'wail', lightserpent: 'tail', prismist: 'fan', mirrorwitch: 'mirrors', qilin: 'seven', stormmass: 'squall', skyray: 'drench', boltjelly: 'mesh', weeper: 'tears', chimera: 'spit', leviathan: 'deluge', ringeye: 'orbits', weigher: 'scales', cometbird: 'feathertail', whipspider: 'feelsweep', wormveil: 'glowfall', torchman: 'torchsea', bigshadow: 'shadowfall', mammoth: 'stomps', urchin: 'spinefield', netcaster: 'netfall', siren: 'lament', kraken: 'undertow', chainbound: 'chainsweep', cauldron: 'scald', cerberus: 'houndfire', yama: 'leaves9', candelabra: 'waxrain', veilghost: 'veilsweep', countess: 'masquerade', vampire: 'batstorm', dustdevil: 'dustwheel', oldking: 'sandpour', sphinx: 'sandgale' };
/** 제 소리가 따로 있는 적의 공격 */
const OWN_SOUNDS: Record<string, string> = { torchman: 'trip_torch', bigshadow: 'trip_wall', urchin: 'trip_spines' };
/** 소리가 먼저 나고 그만큼(ms) 뒤에 맞는 공격: 소리 이름과, 한 사람(hit), 모두(all), 크게(big)의 때 */
const LEADS: Record<string, { key: string; hit?: number; all?: number; big?: number }> = { angler: { key: 'trip_jaws', hit: 100, big: 100 }, armorshark: { key: 'trip_jaws', hit: 100, big: 100 }, netcaster: { key: 'trip_net', hit: 240, all: 240 }, siren: { key: 'trip_siren', all: 850, big: 850 }, kraken: { key: 'trip_tentacle', hit: 130, all: 130 }, chainbound: { key: 'trip_chain', all: 320 }, cauldron: { key: 'trip_boil', all: 280 }, cerberus: { key: 'trip_maw', hit: 100 }, executioner: { key: 'trip_axe', big: 500 } };
/** 다리가 솟았다가 내려치기까지, 물살이 당겨졌다가 쓸고 가기까지, 아귀의 등불만 남는 동안, 쓰러진 몸이 어둠에 잠기는 동안, 군주가 가라앉는 동안(ms) */
const SLAM_MS = 800;
const DRAWN_MS = 340;
const LURE_MS = 420;
const DROWN_MS = 720;
const FOUNDER_MS = 1500;
/** 쇠도장이 떨어지기까지, 군주의 판결봉이 내려오기까지, 낙인이 눌리기까지, 몸이 타서 재가 되는 동안, 군주가 무너지는 동안(ms) */
const SEAL_MS = 300;
const GAVEL_MS = 800;
/** 찍힌 도장이 금이 가며 부서지기까지(ms) */
const SHATTER_MS = 250;
const SEAR_MS = 190;
const ASH_MS = 640;
const RUIN_MS = 1700;
/** 흡혈이 있는 곳에서 소리가 먼저 나는 공격: 소리 이름과 닿는 때(ms) */
const NIGHTS: Record<string, Partial<Record<'hit' | 'all' | 'big', [string, number]>>> = { bloodbats: { hit: ['trip_batswarm', 170] }, candelabra: { all: ['trip_wax', 220] }, chandspider: { big: ['trip_drop', 600] }, werewolf: { hit: ['trip_claws', 100] }, vampire: { all: ['trip_batswarm', 450], big: ['trip_cloak', 800] } };
/** 들이켜기가 닿는 때, 실이 감기는 동안과 들이켤 때의 동안, 실이 끊기는 동안, 몸이 스러지는 동안, 군주가 흩어지는 동안(ms) */
const DRINK_MS = 250;
const SIP_MS = 300;
const GULP_MS = 560;
const SNAP_MS = 300;
const FADE_MS = 620;
const DAWN_MS = 1900;
/** 모래늪이 있는 곳에서 소리가 먼저 나는 공격: 소리 이름과 닿는 때(ms) */
const DUNES: Record<string, Partial<Record<'hit' | 'all' | 'big', [string, number]>>> = { scarab: { hit: ['trip_swarm', 170] }, dunerunner: { hit: ['trip_khopesh', 100] }, dustdevil: { all: ['trip_sand', 450] }, oldking: { all: ['trip_sand', 450] }, sandworm: { big: ['trip_burst', 500] }, sphinx: { hit: ['trip_paw', 150], all: ['trip_sand', 450], big: ['trip_pounce', 800] } };
/** 발밑이 꺼지기까지, 모래가 차오르는 동안, 털고 솟는 동안, 몸이 모래로 무너지는 동안, 군주가 무너지는 동안(ms) */
const PIT_MS = 200;
const MIRE_MS = 600;
const CLIMB_MS = 260;
const CRUMBLE_MS = 660;
const TOPPLE_MS = 1900;
/** 번개가 실린 공격만 다른 적 */
const VOLT_BLOWS: Record<string, keyof Scenes['skies']> = { chimera: 'roar' };
const BLOW_SOUNDS: Record<Blow, SfxKey> = { bite: 'foe_bite', claw: 'foe_slash', blade: 'foe_slash', smash: 'foe_smash', shot: 'foe_shot', sting: 'foe_shot', charge: 'foe_smash', web: 'foe_shot', fang: 'foe_bite', maul: 'foe_slash', dust: 'foe_all', snap: 'foe_bite', lash: 'foe_slash', talon: 'foe_slash', swoop: 'foe_smash', jab: 'foe_shot', gore: 'foe_smash', hex: 'foe_shot', stab: 'foe_shot', reap: 'foe_slash', briar: 'foe_smash', arm: 'foe_smash', uproot: 'foe_smash', rip: 'foe_slash', dive: 'foe_smash', flock: 'foe_shot', butt: 'foe_smash', ram: 'foe_smash', slam: 'foe_smash', jaws: 'foe_bite', hook: 'foe_slash', bolt: 'foe_shot', snipe: 'foe_shot', twist: 'foe_shot', pillar: 'foe_smash', monolith: 'foe_smash', skyfall: 'foe_smash', glob: 'foe_smash', stinger: 'foe_bite', cross: 'foe_slash', scrape: 'foe_slash', lunge: 'foe_slash', squeeze: 'foe_bite', lamp: 'foe_smash', ray: 'foe_shot', glare: 'foe_shot', stare: 'foe_shot', quills: 'foe_shot', mallet: 'foe_smash', toll: 'foe_smash', shardfan: 'foe_shot', mirrorfall: 'foe_smash', hoof: 'foe_smash', pour: 'foe_smash', fist: 'foe_smash', whisk: 'foe_slash', tendril: 'foe_shot', gulp: 'foe_bite', rend: 'foe_slash', pounce: 'foe_smash', snip: 'foe_slash', jet: 'foe_shot', joust: 'foe_shot', club: 'foe_smash', column: 'foe_smash', crush: 'foe_smash', heads: 'foe_bite', devour: 'foe_bite', surge: 'foe_smash', gnaw: 'foe_bite', prowl: 'foe_slash', ambush: 'foe_smash', clamp: 'foe_bite', gaze: 'foe_shot', harpoon: 'foe_shot', sandfall: 'foe_shot', starbolt: 'foe_shot', pestle: 'foe_smash', moonfall: 'foe_smash', weight: 'foe_smash', gearfist: 'foe_smash', orbitcrush: 'foe_smash', twinblade: 'foe_slash', arrows: 'foe_shot', greatarrow: 'foe_smash', gills: 'foe_bite', kicks: 'foe_slash', feelers: 'foe_slash', digs: 'foe_slash', beaks: 'foe_bite', bulwark: 'foe_smash', snags: 'foe_shot', horns: 'foe_smash', stampede: 'foe_smash', clayfist: 'foe_smash', torchswing: 'foe_slash', chant: 'foe_shot', sabers: 'foe_bite', saberleap: 'foe_smash', wallspear: 'foe_shot', greatspear: 'foe_smash', tusks: 'foe_smash', trample: 'foe_smash', nibble: 'foe_bite', lureswallow: 'foe_bite', platecrush: 'foe_smash', clubs: 'foe_smash', shellspin: 'foe_smash', spikejab: 'foe_shot', finlash: 'foe_slash', lanceride: 'foe_shot', cutlass: 'foe_slash', netthrow: 'foe_shot', tidebolt: 'foe_shot', songlance: 'foe_shot', highnote: 'foe_shot', sharkbite: 'foe_bite', sharkram: 'foe_smash', armlash: 'foe_smash', armslam: 'foe_smash', pecks: 'foe_bite', spits: 'foe_shot', keyclub: 'foe_smash', chaintie: 'foe_slash', boulder: 'foe_smash', bonehail: 'foe_shot', ironcut: 'foe_slash', neckfire: 'foe_smash', strikeout: 'foe_slash', hemcut: 'foe_slash', maws: 'foe_bite', axecut: 'foe_smash', axefall: 'foe_smash', gavelhit: 'foe_smash', gavelcrush: 'foe_smash', batnip: 'foe_bite', longsword: 'foe_slash', bookbite: 'foe_bite', leghook: 'foe_slash', chandfall: 'foe_smash', pirouette: 'foe_slash', veiltouch: 'foe_slash', portraitcut: 'foe_slash', trayswing: 'foe_smash', keyjab: 'foe_slash', moonclaws: 'foe_slash', fanthrust: 'foe_slash', nightclaw: 'foe_slash', grasp: 'foe_slash', cloakfall: 'foe_smash', jackalsnap: 'foe_bite', scarabrush: 'foe_shot', antjaws: 'foe_bite', hoodstrike: 'foe_bite', wormbite: 'foe_bite', wormburst: 'foe_smash', bandlash: 'foe_slash', stonelance: 'foe_slash', khopeshes: 'foe_slash', censerswing: 'foe_smash', crookfall: 'foe_smash', boneclub: 'foe_smash', bonefall: 'foe_smash', greatpaw: 'foe_smash', pounceland: 'foe_smash' };
/** 이 전투에서만 더 읽는 그림: 묶는 적이 있으면 감기는 것, 가시를 세우는 적이 있으면 가시, 껍질을 두르는 적이 있으면 돌을 두른 몸, 겹빛이 있으면 그 표식과 유리판, 낙뢰가 치면 그 표식과 먹구름 */
export const extras = (R: TripRun) => {
  const { foes } = R.fight!;
  const moves = foes.flatMap((f) => R.rules.foes[f.kind].moves);
  const veils = foes.some((f) => f.veil) || moves.some((m) => m.t === 'veil');
  return [...(R.glow(0) ? ['marks-prism', ...(veils ? ['panes'] : [])] : []), ...(R.storm() ? ['marks-cloud', 'gloom', ...foes.filter((e) => Art.veins[e.kind]).map((e) => `volt-${e.kind}`)] : []), ...(R.sky() ? ['marks-star', 'starfall', 'dial', ...foes.flatMap((e) => (Art.archer[e.kind] ? ['body', 'cape', 'tail'].map((n) => `${e.kind}-${n}`) : []))] : []), ...(R.echo() ? ['marks-cave', 'echoring', ...foes.flatMap((e) => (Art.tusked[e.kind] ? ['body', 'head', 'glow'].map((n) => `${e.kind}-${n}`) : []))] : []), ...(R.press() ? ['marks-abyss', ...foes.flatMap((e) => (Art.armed[e.kind] ? ['body', 'arms'].map((n) => `${e.kind}-${n}`) : []))] : []), ...(R.brand() ? ['marks-hell', 'brand'] : []), ...(R.sips() ? ['marks-castle', ...(R.fight!.kind === 'boss' ? ['bg-nightroom-out'] : [])] : []), ...(R.fight!.heat !== undefined ? ['marks-volcano', 'fissure'] : []), ...(R.scale() ? ['marks-dragon', 'scales-dragon'] : []), ...(R.sand() ? ['marks-bone', 'sandbank'] : []), ...(moves.some((m) => m.bind) ? ['snare'] : []), ...(moves.some((m) => m.t === 'thorn') ? ['briar'] : []), ...new Set(foes.filter((f) => R.rules.foes[f.kind].crust).map((f) => `foe-${f.kind}-crust`)), ...new Set(foes.filter((f) => Art.prone[f.kind]).map((f) => `fell-${f.kind}`))];
};
/** 몸이 번쩍이는 것은 1초에 세 번을 넘지 않는다(눈 보호) */
const BLINK_MS = 340;
/** 같은 명령을 이보다 빨리 다시 누르면 다음 사람에게 넘기지 않는다 */
const TWICE_MS = 280;
/** 새 차례가 시작되고 [차례 마치기]를 받지 않는 동안 */
const END_HOLD_MS = 1000;
/** 표시의 뜻 한 줄이 남아 있는 동안 */
const SIGN_MS = 4200;
const STILL = { transform: 'none' };

interface Pick {
  /** 기술이나 아이템 */
  id: string;
  item?: boolean;
  /** 적 번호나 사람 */
  at?: number | string;
}

/** 무리의 자리(키 큰 적부터): 가로 자리와 바닥에서 들린 높이(둘 다 들판의 비율). 서로 겹쳐 서고, 작은 적이 앞에 선다. ROOM은 한 몸이 쓸 수 있는 너비와 높이 */
const TALL_SPOTS: [number, number][][] = [[[0.5, 0.12]], [[0.34, 0.27], [0.68, 0.04]], [[0.24, 0.36], [0.77, 0.3], [0.48, 0]]];
const WIDE_SPOTS: [number, number][][] = [[[0.48, 0.04]], [[0.34, 0.12], [0.68, 0.02]], [[0.5, 0.17], [0.21, 0.08], [0.79, 0.02]]];
const TALL_ROOM = [[0.84, 0.6], [0.76, 0.5], [0.62, 0.4]];
const WIDE_ROOM = [[0.6, 0.62], [0.62, 0.64], [0.46, 0.6]];
/** 넷이 설 때(갈라진 뒤에만 있다). 넓으면 앞뒤로 엇갈려 한 줄, 좁으면 둘씩 두 줄이다. 이름과 할 일이 다른 이름과 할 일을 덮지 않는 간격이다 */
const WIDE_FOUR: [number, number][] = [[0.385, 0.19], [0.865, 0.15], [0.135, 0.04], [0.615, 0]];
/** 좁은 화면의 넷: 할 일의 높이, 이름과 체력의 높이, 오른쪽 위 단추의 높이(px) */
const TALL_FOUR = { plan: 58, base: 42, corner: 56 };

/** line: 군주를 보고 한마디 하는 사람. fresh: 막 들어왔는지(이어 하기면 아니다) */
export function fightScreen({ R, app, screen, cut, kit, calm, signal, root, over, absent, auto, flow, bustOf, headroom }: FightHost, line: string | null, fresh: boolean): FightScreen {
  const { name, short, icon, giftIcon, itemIcon, face, bust, setMood, low, numbers } = kit;
  const $ = <T extends Element = HTMLElement>(q: string, at: Element = screen) => at.querySelector<T>(q)!;
  const $$ = <T extends Element = HTMLElement>(q: string, at: Element = screen) => [...at.querySelectorAll<T>(q)];
  const play1 = (key: SfxKey) => sound.play(key);
  /** 소리 목록에 아직 없는 이름이면 조용히 넘어간다 */
  const cue = (key: string) => {
    if (key in SFX) sound.play(key as SfxKey);
  };
  const f0 = R.fight!;
  const kindOf = (i: number) => R.rules.foes[f0.foes[i].kind];
  /** 잠기거나 서로 돕거나 머리가 여럿인 적이 있는 무리. 힘을 올리는 모습이 더 크다 */
  const wild = f0.foes.some((_, i) => kindOf(i).heads || kindOf(i).moves.some((m) => m.t === 'dive' || m.t === 'cheer' || m.t === 'mend' || m.t === 'thorn' || m.t === 'call' || m.bind));
  const wood = f0.foes.some((f) => Art.wood.includes(f.kind));
  /** 바람이 부는 판. 날기와 껍질도 여기에만 있다 */
  const sky = !!R.wind();
  /** 겹빛이 있는 판. 장막과 갈라지기도 여기에만 있다 */
  const prism = !!R.glow(0);
  const veils = extras(R).includes('panes');
  /** 낙뢰가 치는 판. 젖음과 충전도 여기에만 있다 */
  const storm = !!R.storm();
  /** 별자리가 뜨는 판. 떨어지는 별과 되감기도 여기에만 있다 */
  const star = !!R.sky();
  /** 메아리가 울리는 판. 되풀이하는 적과 벽화의 짐승도 여기에만 있다 */
  const caves = !!R.echo();
  /** 수압이 있는 판. 수압을 더 올리는 적도 여기에만 있다 */
  const sea = !!R.press();
  /** 낙인이 찍히는 판. 낙인 찍힌 사람만 치는 판결도 여기에만 있다 */
  const court = !!R.brand();
  /** 흡혈이 있는 판. 들이켜기도 여기에만 있다 */
  const manor = !!R.sips();
  // 다음 비늘은 차례를 끝까지 돌려 보는 값이라, 명령을 낼 때만 다시 센다.
  let scalesNow = R.scale();
  const nest = !!scalesNow;
  const scaleBonus = scalesNow?.more;
  /** 모래늪이 있는 판. 파묻기도 여기에만 있다 */
  const dune = !!R.sand();
  const heat = R.heat();
  // 적의 움직임이 끝나기 전에는 판보다 늦게 바뀌는 금과 분출 예고를 읽는다.
  let heatShown = heat;
  let levelShown = heat?.now ?? 0;
  const lastLands = !!flow && (nest || !!heat || court || manor);
  const stuffOf = (i: number) => Art.stuff[f0.foes[i].kind] ?? '';
  const painted = (i: number) => caves && Art.painted.includes(f0.foes[i].kind);
  const liftOf = (i: number) => (sky && kindOf(i).fly ? (Art.lift[f0.foes[i].kind] ?? 0.15) : 0);
  const [ties, barbs] = ['snare', 'briar'].map((n) => extras(R).includes(n));
  const boss = f0.kind === 'boss';
  const elite = f0.kind === 'elite';
  /** 군주의 번호. 부하와 함께 서면 첫째가 아니다 */
  const chief = Math.max(0, f0.foes.findIndex((_, i) => kindOf(i).root));
  const party = R.s.party;
  const ends = new AbortController();
  const stop = AbortSignal.any([signal, ends.signal]);
  const gone = () => stop.aborted;

  // ── 시간: 닫힌 뒤에는 이어지지 않는다 ──
  const waits = new Set<number>();
  const wait = (ms: number) =>
    new Promise<void>((r) => {
      if (gone()) return;
      const t = window.setTimeout(() => (waits.delete(t), r()), ms * (calm.matches ? 0.6 : 1));
      waits.add(t);
    });
  /** 스스로 흘러가는 싸움의 시계. 아래의 때(turnAt, lastAt, foeAt, free)는 모두 이 시계의 것이다 */
  const clock = flow && flowClock(flow, root, stop);

  // ── 효과 층: 그림이 올라오기 전이나 움직임을 줄인 기기에서는 없다 ──
  let vfx: Vfx | null = null;
  let show: Scenes | null = null;
  /** 지금 장면을 그릴 수 있으면 장면들 */
  const stage = () => (vfx?.ok() && !calm.matches ? show : null);
  if (!calm.matches) void warmVfx(moreOf(f0.foes)).then((v) => {
    if (!v || gone()) return;
    vfx = v;
    // 함께 싸우는 사람이 실제로 고른 갈래의 조각만 받는다.
    if (R.s.party.some((h) => R.rules.heroes[h.id].skills.some((k) => folkScene(k) && R.forkOf(k)))) void v.odds();
    if (R.s.party.some((h) => R.rules.heroes[h.id].skills.some((k) => hasTool(k) && R.forkOf(k)))) void v.tools();
    show = scenes(v, () => ({ W: app.clientWidth, H: app.clientHeight, floor: field.clientHeight }), sea);
    show.guest.lend(props);
    if (sea) show.deep.heavier(R.press()!.now / 100);
    v.size(app.clientWidth, app.clientHeight);
    if (!manor && !dune && !heat && !nest) return top.prepend(v.canvas);
    // 흡혈, 모래늪, 역린이 있는 곳에서는 효과 층이 따로 있어, 적의 공격 동안 우리 셋의 칸과 군주의 이름 뒤로 간다. 숫자와 방패는 그 앞이다
    const air = document.createElement('div');
    air.className = 'vl-air';
    air.append(v.canvas);
    top.before(air);
  });

  let busy = false;
  /** 적이 움직이는 중: 아무것도 받지 않는다 */
  let theirs = false;
  /** 움직이는 동안 고른 것 하나. 앞의 움직임이 다 끝나면 이어서 한다 */
  let queued: 'end' | Pick | null = null;
  let cur = '';
  let aim: number | null = null;
  /** 받을 사람을 고르는 중인 것 */
  let pending: (Pick & { at: string }) | null = null;
  let list = false;
  let last = { slot: -1, t: 0 };
  /** 적이 움직이는 동안 누르기 시작했다: 떼는 때가 내 차례여도 단추를 누른 것이 아니다 */
  let early = false;

  const hero = (id: string) => R.s.party.find((p) => p.id === id)!;
  const alive = (i: number) => R.fight!.foes[i]?.hp > 0;
  /** 노리는 적. 모두 물속이면 -1 */
  const foeNow = () => (aim !== null && R.reach().includes(aim) ? aim : aimFoe(R));
  const aimAt = (foe: TripFoe) => {
    // 막아 선 사람, 없으면 도발한 사람
    const c = tripGuard({ ...R.s, fight: R.fight });
    if (c) return c.id;
    return foe.at && hero(foe.at).hp > 0 ? foe.at : R.up()[0]?.id;
  };
  const skillsOf = (id: string) => commandsOf(R, id);
  const four = isFour(R);
  /** 랜드마크의 손님이 함께 있는 판. 없으면 아래의 것은 아무것도 만들지 않는다 */
  const seven = party.some(h => Art.guests.indexOf(h.id) >= 6);
  const guestly = party.some((h) => isGuest(h.id));
  /** 함께 간 둘의 열린 필살기. 없으면 화면은 아무것도 달라지지 않는다 */
  const duo = R.rules.pair && party.length === 3 ? R.rules.pair : undefined;
  const duoReady = () => !!duo && R.canUse(duo.id);
  /** 매듭을 눌러 이름과 숫자를 보는 중 */
  let tied = false;
  /** 필살기까지 이 사람이 낼 수 있는 것 */
  const deedsOf = (id: string) => (specialOf(R, id) ? [...skillsOf(id), specialOf(R, id)!] : skillsOf(id));
  const canMove = (id: string) => deedsOf(id).some((k) => R.canUse(k));
  const ready = (id: string) => !!specialOf(R, id) && R.canUse(specialOf(R, id)!);
  /** 다음에 움직일 사람: 지금 사람부터 차례로 */
  function nextOf(from: string) {
    const i = party.findIndex((p) => p.id === from);
    const ring = [0, 1, 2].map((n) => R.s.party[(i + n) % 3]);
    return (ring.find((p) => canMove(p.id)) ?? ring.find((p) => p.hp > 0 && !p.acted) ?? ring.find((p) => p.hp > 0) ?? ring[0]).id;
  }
  /** 이번 차례에 더 할 것이 있는지. 기력을 채우는 아이템으로 움직일 수 있는 사람도 센다 */
  function more() {
    if (duoReady() || R.s.party.some((p) => canMove(p.id))) return true;
    const extra = Math.max(0, ...R.items().filter((it) => it.energy && R.canItem(it.id)).map((it) => it.energy));
    return !!extra && R.s.party.some((p) => p.hp > 0 && !p.acted && skillsOf(p.id).some((k) => R.skill(k).cost <= R.fight!.energy + extra && (R.reach().length > 0 || !/^(foe|random)$/.test(R.skill(k).to))));
  }

  // ── 그리기 ──
  const pips = (left: number, all: number) => `<span class="pips">${GLYPH.brk}${Array.from({ length: all }, (_, i) => `<span class="${i < left ? '' : 'off'}">${ink('tick')}</span>`).join('')}</span>`;
  /** 적의 할 일: 먹 얼룩 위의 표식과 숫자 */
  /** 떨어지기까지 남은 횟수: 끊기 칸과 같은 자리에 깃털로 */
  const wings = (foe: TripFoe) => (foe.air ? `<span class="pips wing">${Array.from({ length: R.rules.foes[foe.kind].fly ?? foe.air }, (_, i) => `<span class="${i < foe.air! ? '' : 'off'}">${GLYPH.plume}</span>`).join('')}</span>` : '');
  function plan(i: number, p: HTMLElement, sips?: ReturnType<typeof R.sips>): [string, string] {
    const foe = R.fight!.foes[i];
    // 움직임을 보여 주는 동안 판은 이미 다음 차례다. 그림과 설명에 같은 갈래를 쓴다.
    const move = foe.hp <= 0 ? null : foe.broken ? 'broken' : delayed(R, i) ? 'delay' : R.moveOf(foe);
    const kind = typeof move === 'string' ? move : move?.t ?? '';
    if (p.dataset.move !== kind) p.dataset.move = kind;
    const [cls, blots, body] = deed(foe, move);
    if (prism && body) return [`${cls} lit`, `${blots}${cls === 'big' ? body : `<span class="blow">${body}</span>`}<span class="row">${cls === 'big' ? brks(foe) : ''}${lamps(i)}</span>`];
    if (storm && body && R.charge(i)) return [`${cls} lit`, `${blots}${cls.startsWith('big') ? body : `<span class="blow">${body}</span>`}<span class="row">${cls === 'big' ? brks(foe) : ''}${volts(i)}</span>`];
    if (flow && manor && body && ['hit', 'big', 'drink', 'all'].includes(kind)) {
      const n = (sips ?? R.sips())?.find((x) => x.i === i)?.n ?? 0;
      const blow = cls.startsWith('big') ? body : `<span class="blow">${body}</span>`;
      return [`${cls} ch-drain`, `${blots}${blow}<span class="ch-sip" data-n="${n}">흡혈 +${n}</span>`];
    }
    return foe.air && body ? [`${cls} air`, `${blots}${cls === 'big' ? body : `<span class="blow">${body}</span>`}${wings(foe)}`] : [cls, blots + body];
  }
  const brks = (foe: TripFoe) => {
    const n = R.moveOf(foe).brk ?? 0;
    return n ? pips(foe.brk, n) : '';
  };
  /** 화면에 보이는 빛: 적마다 빛을 남긴 사람의 자리. 판은 먼저 끝까지 가 있으므로 사건을 따라 켠다 */
  const lights: Set<number>[] = [];
  /** 빛이 모이는 칸. 남길 사람마다 하나이고, 다 모여 터진 뒤에는 모두 희다 */
  function lamps(i: number) {
    const g = R.glow(i);
    if (!g) return '';
    const all = [...g.lit, ...g.need];
    const on = lights[i];
    return `<span class="lights${on.size >= all.length ? ' full' : ''}">${party.map((h, n) => (all.includes(h.id) ? `<i class="cell l${n}${on.has(n) ? ' on' : ''}">${GLYPH[`light${n}`]}</i>` : '')).join('')}</span>`;
  }
  /** 화면에 보이는 찬 칸. 판은 먼저 끝까지 가 있으므로 사건을 따라 켠다 */
  const cells: number[] = [];
  function volts(i: number) {
    const c = R.charge(i);
    return c ? `<span class="volts">${Array.from({ length: c.max }, (_, n) => `<i class="vt${n < cells[i] ? ' on' : ''}">${GLYPH.volt}</i>`).join('')}</span>` : '';
  }
  /** 할 일의 갈래, 먹 얼룩, 내용 */
  function deed(foe: TripFoe, m: TripMove | 'broken' | 'delay' | null): [string, string, string] {
    if (!m) return ['', '', ''];
    const blot = (n: number, c = 'var(--ink)') => ink('splat', n, `--c:${c}`, 'blot');
    if (m === 'broken') return ['off', blot(2), '<b>휘청</b>'];
    if (m === 'delay') return ['off', blot(2), GLYPH.delay];
    // 맞바람 차례에는 늘어난 피해가 바람의 빛깔이다
    // 번개는 맞을 사람이 젖은 것까지 센다
    const rage = scalesNow && scalesNow.now === R.fight!.foes.indexOf(foe) ? R.rage(foe) : null;
    const single = m.t === 'hit' || m.t === 'big' || m.t === 'drink' || (m.t === 'echo' && m.as !== 'all');
    const who = single ? aimAt(foe) : m.t === 'verdict' ? foe.at ?? undefined : undefined;
    const power = R.power(foe, who);
    const n = rage && rage.then > rage.now ? `${power}<span class="dr-then">→${R.power({ ...foe, rage: true }, who)}</span>` : sky && R.wind()?.now === 'head' ? `<span class="gusty">${power}</span>` : power;
    if (m.t === 'echo') return [`cv-plan${m.as === 'big' ? ' cv-deep' : ''}`, blot(2), `${GLYPH.twice}<b>${n}${(m.hits ?? 1) > 1 ? `×${m.hits}` : ''}</b>${m.as === 'all' ? '<b class="every">모두</b>' : face(aimAt(foe))}`];
    if (court) {
      // 판결은 낙인 찍힌 사람만 친다(앞에 선 사람이 있어도). 낙인이 없으면 빗나갈 봉이 옅게 보인다
      if (m.t === 'verdict') return ['big jd-plan', `${blot(2, '#5a0d18')}${blot(0)}`, `<span class="blow">${GLYPH.gavel}<b>${n}</b>${face(foe.at!)}</span>${pips(foe.brk, m.brk ?? 0)}`];
      if (m.t === 'still' && kindOf(R.fight!.foes.indexOf(foe)).moves[foe.move]?.t === 'verdict') return ['soft lone jd-void', blot(2), GLYPH.gavel];
    }
    // 들이켜기는 큰 공격처럼 끊을 수 있다. 이빨이 아니라 기울인 잔이다
    if (m.t === 'drink') return ['big vl-plan', `${blot(2, '#4a1a38')}${blot(0)}`, `<span class="blow">${GLYPH.goblet}<b>${n}</b>${face(aimAt(foe))}</span>${pips(foe.brk, m.brk ?? 0)}`];
    if (m.t === 'stoke') return ['big vc-plan', `${blot(2, '#71220e')}${blot(0)}`, `<span class="blow">${GLYPH.stoke}<b>+${m.n}</b></span>${pips(foe.brk, m.brk ?? 0)}`];
    // 피해가 없는 일: 꺼지는 모래와 노리는 사람의 얼굴만
    if (m.t === 'coil') return ['soft lone dr-coil', blot(2), GLYPH.coil];
    if (m.t === 'bury') return ['bn-plan', blot(2, '#4a3a24'), `${GLYPH.sinkhole}${face(foe.at!)}`];
    if (m.t === 'deepen') return ['soft lone ab-plan', blot(2), GLYPH.deepen];
    if (m.t === 'discharge') return ['big flood', `${blot(2, '#1d2f8c')}${blot(0)}`, `<span class="blow">${GLYPH.discharge}<b>${n}</b></span>`];
    if (m.t === 'comet') return ['soft fallen', blot(2), `${GLYPH.comet}<b>${n}</b>`];
    if (m.t === 'rewind') return ['wound', blot(2), `<span class="blow">${GLYPH[m.ally ? 'hour' : 'rewind']}</span>${brks(foe)}`];
    if (m.t === 'rain') return ['soft lone', blot(2), `${GLYPH.rain}${m.all ? '<b class="every">모두</b>' : ''}`];
    if (m.t === 'drum') return ['soft', blot(2), `${GLYPH.drum}<b>+${m.n}</b>`];
    if ((storm || star || caves || sea || court || manor || dune || !!heat || nest) && m.t === 'mend' && m.all) return ['soft', blot(2), `${GLYPH.mend}<b>+${m.n}</b><b class="every">모두</b>`];
    // 막지 못하면 쌓이는 독, 빠지는 힘, 묶임
    const ail = (['poison', 'sap', 'bind', 'wet', 'volt'] as const).map((k) => (m[k] ? `<span class="ail w-${k}">${GLYPH[k]}</span>` : '')).join('');
    if (m.t === 'big') return ['big', `${blot(2, 'var(--clot)')}${blot(0)}`, `<span class="blow">${heat && foe.kind === 'phoenix' ? GLYPH.pinion : GLYPH.big}<b>${n}</b>${ail}${face(aimAt(foe))}</span>${prism || (storm && R.charge(R.fight!.foes.indexOf(foe))) ? '' : m.brk || !sky ? pips(foe.brk, m.brk ?? 0) : ''}`];
    if (m.t === 'hit') return ['', blot(0), `${GLYPH.hit}<b>${n}${(m.hits ?? 1) > 1 ? `×${m.hits}` : ''}</b>${ail}${face(aimAt(foe))}`];
    if (m.t === 'all') return ['', blot(2), `${heat && foe.kind === 'thunderbeast' ? GLYPH.ashbolt : tusked ? GLYPH.stomp : armed ? GLYPH.sweep : manor && lordly(R.fight!.foes.indexOf(foe)) ? GLYPH.swarm : dune && DUNES[foe.kind]?.all ? GLYPH.gale9 : GLYPH.all}<b>${n}</b>${ail}`];
    if (m.t === 'veil') return ['soft lone', blot(2), `${GLYPH.veil}${m.all ? '<b class="every">모두</b>' : ''}`];
    if (m.t === 'still') return ['soft lone still', blot(2), GLYPH.still];
    if (m.t === 'dive' || m.t === 'call' || m.t === 'gale') return ['soft lone', blot(2), GLYPH[m.t]];
    return ['soft', blot(2), `${GLYPH[m.t]}<b>${m.t === 'guard' ? m.shield : m.t === 'thorn' || m.t === 'harden' ? m.n : `+${m.n}`}</b>`];
  }
  /** 이 사람이 이번에 잃을 체력: 방패를 뺀 피해와 차례 끝에 닳을 독 */
  function coming(id: string) {
    if (seven || storm || star || caves || sea || court || manor || dune || !!heat || nest) return Math.max(0, ahead.get(id) ?? 0);
    let { shield, poison = 0 } = hero(id);
    let n = 0;
    for (const i of R.foes()) {
      const e = R.fight!.foes[i];
      if (e.broken || !e.dmg || delayed(R, i)) continue;
      const m = R.moveOf(e);
      if (m.t !== 'all' && aimAt(e) !== id) continue;
      const power = R.power(e, id);
      for (let k = m.hits ?? 1; k > 0; k--) {
        const left = Math.max(0, power - shield);
        shield = Math.max(0, shield - power);
        n += left;
        if (left && m.poison) poison += tripVenom(R.rules, R.s, m.poison);
      }
    }
    return n + poison;
  }
  /** 낙뢰가 치는 판에서 차례를 마치면 사람마다 잃을 체력. 비에 젖는 차례와 막는 사람까지 규칙으로 한 번 돌려 본다 */
  let ahead = new Map<string, number>();
  const arrows = new Map<number, number>();
  function foresee() {
    arrows.clear();
    ahead = new Map();
    if (R.over) return;
    for (const e of tripPlay(R.rules, structuredClone(R.s), 't')) {
      if (e.e === 'hurt' || e.e === 'bolt' || e.e === 'poisoned') ahead.set(e.who, (ahead.get(e.who) ?? 0) + e.n);
      if (e.e === 'bloom' && e.bud) ahead.set(e.who, (ahead.get(e.who) ?? 0) - e.n);
      if (e.e === 'loose') arrows.set(e.i, e.n);
    }
  }
  /** 화면에 보이는 먹구름: 누구 위에 모였고 막아 두었는지 */
  let omen: { who: string; held: boolean } | null = null;
  /** 얼굴 위의 먹구름과 떨어질 피해, 튕겨 갈 적과 피해. id는 지금 가리킨 기술 */
  function drawOmen(id = '') {
    const b = theirs || R.over ? null : R.storm()?.bolt;
    mates.forEach((m) => {
      const on = omen?.who === m.dataset.hero;
      flag(m, 'omened', on);
      flag(m, 'held', on && omen!.held);
      if (b && on) set($('.jolt', m), omen!.held ? `${GLYPH.back}${b.back}` : `${GLYPH.volt}${b.n}`);
    });
    // 막을 수 있는 사람이 있으면 흐리게, 막는 기술을 가리키거나 막아 두었으면 또렷하게
    const sure = !!b && (!!omen?.held || (!!id && guards(id)));
    const may = !!b && (sure || R.up().some((h) => deedsOf(h.id).some((k) => R.canUse(k) && guards(k))));
    foes.forEach((f, i) => {
      const on = may && b!.to === i;
      if (on) set($('.rebound', f), `${GLYPH.back}−${b!.back}`);
      flag($('.rebound', f), 'on', on);
      flag($('.rebound', f), 'sure', on && sure);
    });
  }
  /** 그 기술을 쓰면 낙뢰를 막는지 */
  const guards = (id: string) => R.holds(id, R.skill(id).to === 'ally' ? (pending?.id === id ? pending.at : aimAlly(R, id)) : undefined);
  /** 가리킨 명령(0 공격, 1 스킬, 2 방어). 가리키지 않으면 공격 */
  let eyed = 0;
  /** 지금 사람이 가리킨 기술로 노린 적을 때리면 가시에 잃을 체력 */
  function backlash() {
    if (!barbs || theirs || R.over || !cur) return 0;
    const id = skillsOf(cur)[eyed];
    if (!id || !R.canUse(id)) return 0;
    const k = R.skill(id);
    const live = R.reach();
    const foesNow = R.fight!.foes;
    if (k.to !== 'foe' && k.to !== 'random') return 0;
    if (k.to === 'random' && live.length > 1) {
      // 누가 맞을지는 때려 봐야 안다: 가장 많이 잃을 때를 보인다
      const h = hero(cur);
      return Math.max(0, Math.min(h.hp - 1, k.hits * Math.max(...live.map((i) => foesNow[i].thorn ?? 0)) - h.shield));
    }
    const i = k.to === 'foe' ? foeNow() : live[0];
    if (!foesNow[i]?.thorn) return 0;
    return tripPlay(R.rules, structuredClone(R.s), k.to === 'foe' ? `a:${id}:${i}` : `a:${id}`).reduce((n, e) => n + (e.e === 'prick' ? e.n : 0), 0);
  }
  function spikes() {
    if (!barbs) return;
    const n = backlash();
    mates.forEach((b, i) => set($('.prick', b), n && party[i].id === cur ? `${GLYPH.thorn}−${n}` : ''));
  }
  /** 고른 명령으로 노린 적에게 들어갈 피해(방패를 뺀 값)와, 그것으로 떨어지거나 깨지는지 */
  function deals() {
    if (!sky && !prism && !storm && !star && !caves && !sea && !court && !manor && !dune && !heat && !nest) return;
    const id = theirs || R.over || !cur ? '' : skillsOf(cur)[eyed];
    const k = id && R.canUse(id) ? R.skill(id) : null;
    const live = R.foes();
    // 아무나 때리는 기술은 하나만 남았을 때만 안다
    const to = !k?.dmg ? [] : k.to === 'foes' ? live : k.to === 'foe' ? [foeNow()] : live.length === 1 ? live : [];
    const link = star && k ? R.links(id, k.to === 'foe' ? String(foeNow()) : k.to === 'ally' ? (pending?.id === id ? pending.at : aimAlly(R, id)) : undefined) : null;
    const comet = star && !theirs && !R.over ? R.sky()?.comet : null;
    foes.forEach((b, i) => {
      if (star) return foretell(b, i, id, to.includes(i), link, comet?.to === i ? comet.back : 0);
      let html = '';
      if (to.includes(i)) {
        const { hits, fall, crack, flash, unveil, cut, split, fill, full } = R.strike(id, i);
        const brim = full && !R.charge(i)?.full;
        html = `−${Math.max(0, hits.reduce((a, n) => a + n, flash) - R.fight!.foes[i].shield)}${fall ? GLYPH.fall : ''}${crack ? GLYPH.crack : ''}${flash ? GLYPH.flash : ''}${unveil ? GLYPH.unveil : ''}${(prism || storm || caves || sea || court || manor || dune || !!heat || nest) && cut ? GLYPH.brk : ''}${split ? GLYPH.split : ''}${brim ? GLYPH.discharge : ''}`;
        flag($('.deal', b), 'sure', fall || crack || flash || unveil || split || brim || ((prism || storm || caves || sea || court || manor || dune || !!heat || nest) && cut));
        if (caves || sea || court || manor || dune || !!heat || nest) flag($('.deal', b), 'fatal', hits.reduce((a, n) => a + n, 0) - R.fight!.foes[i].shield >= R.fight!.foes[i].hp);
        if (storm) $$('.vt', planOf(i)).forEach((c, n) => flag(c, 'soon', n >= cells[i] && n < cells[i] + fill));
      } else if (storm) $$('.vt.soon', planOf(i)).forEach((c) => c.classList.remove('soon'));
      set($('.deal', b), html);
    });
    if (storm) drawOmen(id);
    if (caves) drawEcho();
    if (court) drawBrand();
    drawSips();
    drawSand();
    drawHeat();
  }
  // 열기 칸은 기술의 마지막 사건에서만 실제로 바뀐다. 차례를 마친 뒤에는 적이 불을 돋울 때까지 기다린다.
  function rift(n: number, preview = n, erupts = n === heat?.max) {
    if (!heat) return;
    const el = $('.vc-rift');
    set($('b', el), flow ? `${n}/${heat.max}　+${n * heat.more}%` : `+${n * heat.more}%`);
    flag(el, 'full', n === heat.max);
    flag(el, 'due', erupts);
    if (flow && n !== levelShown) {
      levelShown = n;
      if (theirs && !n) heatShown = R.over ? null : R.heat();
      if (readingHeat) writeNote(heatNote());
    }
    $$('span i', el).forEach((x, i) => {
      flag(x, 'hot', i < n);
      flag(x, 'rise', i >= n && i < preview);
      flag(x, 'cool', i < n && i >= preview);
    });
    const ground = $('.vc-ground');
    if (ground.dataset.n !== String(n)) {
      ground.dataset.n = String(n);
      ground.style.opacity = String(n / heat.max);
    }
  }
  function drawHeat() {
    if (!heat || busy || R.over) return;
    const id = pending && !pending.item ? pending.id : ((pointed >= 0 && cur && skillsOf(cur)[pointed]) || '');
    const preview = id && R.canUse(id);
    const next = preview ? R.heat(id, takes(id)) : R.heat();
    if (flow && !preview) heatShown = next;
    // 적의 공격과 분출을 합친 수 한 번만 보인다. 기술로 달라지는 방패와 끊기도 반영한다.
    let total = ahead;
    if (preview && next && 'sure' in next && next.sure) {
      const s = structuredClone(R.s);
      const at = takes(id);
      tripPlay(R.rules, s, `a:${id}${at === undefined ? '' : ':' + at}`);
      total = new Map();
      for (const e of tripPlay(R.rules, s, 't')) {
        if (e.e === 'hurt') total.set(e.who, (total.get(e.who) ?? 0) + e.n);
        if (e.e === 'bloom' && e.bud) total.set(e.who, (total.get(e.who) ?? 0) - e.n);
      }
    }
    rift(R.fight!.heat!, next?.now, !!next?.erupts);
    const show = next && (next.erupts || next.now === next.max - 1);
    const loss = (el: HTMLElement, max: number, x?: { n: number; hp: number }) => {
      const mark = $('.vc-loss', el);
      flag(mark, 'on', !!show && !!x);
      if (!show || !x) return;
      flag(mark, 'faint', !next.erupts || ('sure' in next && !next.sure));
      flag(mark, 'fatal', next.erupts && !x.hp);
      mark.style.setProperty('--start', `${100 * x.hp / max}%`);
      mark.style.setProperty('--end', `${Math.max(0, 100 - 100 * (x.hp + x.n) / max)}%`);
      if (!el.classList.contains('mate')) set($('b', mark), x.n ? `−${x.n}` : '0');
    };
    mates.forEach((m, i) => {
      const h = party[i];
      const x = next?.party.find(p => p.who === h.id);
      loss(m, h.max, x);
      const hit = next && Math.max(0, total.get(h.id) ?? 0);
      const el = $('.in', m);
      set(el, hit && h.hp > 0 ? `${dread(hit, h.hp)}${next.erupts && x?.n ? GLYPH.eruption : ''}<i class="less">−</i>${hit}` : '');
      flag(el, 'fatal', !!hit && hit >= h.hp);
    });
    foes.forEach((_, i) => loss(bodyOf(i), f0.foes[i].max, next?.foes.find(x => x.i === i)));
  }
  // ── 흡혈: 적의 체력 줄에서 남은 체력 바로 뒤에, 차례가 끝나면 되찾을 만큼 그은 옅은 획과 숫자 ──
  function drawSips() {
    if (!manor || theirs) return;
    const id = pending && !pending.item ? pending.id : ((pointed >= 0 && cur && skillsOf(cur)[pointed]) || '');
    const k = id && !R.over && R.canUse(id) ? R.skill(id) : null;
    // 아무나 때리는 기술은 미리 알 수 없으니 지금 그대로 둔다
    const by = k && k.to !== 'random' ? (R.sips(id, takes(id)) ?? []) : R.sips()!;
    const live = R.foes();
    foes.forEach((_, i) => {
      const e = R.fight!.foes[i];
      const n = R.over || !alive(i) ? 0 : (by.find((x) => x.i === i)?.n ?? 0);
      const hit = k?.dmg && k.to !== 'random' && (k.to === 'foes' ? live.includes(i) : k.to === 'foe' && foeNow() === i) ? R.strike(id, i) : null;
      const left = Math.max(0, e.hp - (hit ? Math.max(0, hit.hits.reduce((a, x) => a + x, hit.flash) - e.shield) : 0));
      sipping(i, left / e.max, n / e.max, n);
    });
  }
  /** 되찾을 획을 from에서 far만큼 긋는다(모두 최대 체력의 비율). 숫자는 획의 끝에 붙고 남은 체력의 숫자를 덮지 않는다 */
  function sipping(i: number, from: number, far: number, n: number) {
    const s = $('.vl-sip', bodyOf(i));
    flag(s, 'on', n > 0);
    if (n <= 0) return;
    s.style.setProperty('--from', from.toFixed(4));
    s.style.setProperty('--to', Math.min(1, from + far).toFixed(4));
    set($('b', s), String(n));
  }
  // ── 모래늪: 빠진 사람은 어깨까지 묻히고, 차례를 마치면 빠질 사람은 발치에 모래가 얇게 고인다 ──
  /** 적의 차례에는 판이 이미 다음 차례라, 그동안은 sink와 turn에서만 다시 그린다 */
  function drawSand(turned = false) {
    if (!dune || (theirs && !turned)) return;
    const s = R.sand()!;
    // 스스로 흘러가는 싸움에서는 세 사람이 차례로 움직인다: 계획대로면 쉴 사람만 빠진다
    const idle = flow && !theirs && !R.over ? resting(s) : [];
    mates.forEach((b) => {
      const id = b.dataset.hero!;
      const up = !R.over && hero(id).hp > 0;
      const now = up && s.now.includes(id);
      flag(b, 'bn-in', now);
      const due = up && (flow ? idle.includes(id) || s.bury.some((x) => x.who === id) : !now && s.next.includes(id));
      flag(b, 'bn-due', due);
      if (flow) flag(b, 'bn-stir', !!boot(id, idle));
      if (up) b.setAttribute('aria-label', `${name(id)} ${hero(id).hp}/${hero(id).max}${now ? ', 모래에 빠짐' : s.next.includes(id) ? ', 차례를 마치면 빠짐' : ''}`);
    });
  }
  // ── 촛불: 군주의 방에서 불이 하나씩 꺼지고 켜진다. 꺼진 방의 그림 위에 켜진 방을 불마다 오려 둔 것을 켜고 끈다 ──
  const wick = (n: number): [number, number, number] => {
    const [x, y, r] = Art.candles[n];
    const b = room!.getBoundingClientRect();
    const a = app.getBoundingClientRect();
    return [b.left - a.left + (b.width * x) / 100, b.top - a.top + (b.height * y) / 100, (b.width * r) / 100];
  };
  /** 적의 공격이 지나는 동안 효과 층을 우리 셋의 칸 뒤에 둔다: 큰 그림이 얼굴과 체력을 덮지 않는다 */
  let tucked = 0;
  const tuck = (on: boolean, late = 0) => {
    if (!manor && !dune && !heat && !nest) return;
    clearTimeout(tucked);
    if (late) tucked = window.setTimeout(() => !gone() && tuck(on), late);
    else flag($('.fight'), 'vl-tuck', on);
  };
  let lighting: Animation[] = [];
  const dim = (to: number, ms: number, wait1 = 0) => {
    const a = $('.vl-out', room!).animate([{ opacity: to }], { duration: ms, delay: wait1, fill: 'forwards', easing: 'ease-in-out' });
    lighting.push(a);
    return a;
  };
  /** ms 동안 하나씩 꺼진다 */
  function douse(ms: number) {
    if (!room) return;
    for (const a of lighting) a.cancel();
    lighting = [];
    room.classList.add('on');
    const all1 = $$('.vl-c', room);
    dim(1, ms * 0.7);
    all1.forEach((c, n) => {
      const late = (ms * 0.85 * (all1.length - 1 - n)) / all1.length;
      lighting.push(c.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 130, delay: late, fill: 'both' }));
      const [x, y, z] = wick(n);
      if (y < field.clientHeight) stage()?.parlor.doused(x, y, z, late);
    });
  }
  /** 가까운 것부터 하나씩 다시 켜지고, 다 켜지면 방이 본디대로 돌아온다 */
  function relight(ms: number, late0 = 0) {
    if (!room?.classList.contains('on')) return;
    const all1 = $$('.vl-c', room);
    all1.forEach((c, n) => {
      const late = late0 + (ms * 0.8 * n) / all1.length;
      lighting.push(c.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 170, delay: late, fill: 'forwards' }));
      const [x, y, z] = wick(n);
      if (y < field.clientHeight) stage()?.parlor.kindled(x, y, z, late);
    });
    dim(0, ms * 0.4, late0 + ms * 0.75).onfinish = () => {
      for (const a of lighting) a.cancel();
      lighting = [];
      room.classList.remove('on');
    };
  }
  // ── 낙인: 찍힌 사람(jd-hot), 지금 마치면 찍힐 사람(jd-due), 가리킨 명령을 쓰면 찍힐 사람(jd-may) ──
  /** 가리킨 명령. 없으면 -1(eyed는 가리키지 않아도 공격이다) */
  let pointed = -1;
  function drawBrand(turned = false) {
    // 적의 차례에는 판이 이미 다음 차례라, brand 사건에서만 다시 그린다
    if (!court || (theirs && !turned)) return;
    const b = R.over ? null : R.brand();
    const id = turned ? '' : pending && !pending.item ? pending.id : ((pointed >= 0 && cur && skillsOf(cur)[pointed]) || '');
    const may = b && id && R.canUse(id) ? R.brands(id, takes(id)) : null;
    const next = turned ? null : b?.next;
    const moved = !!may?.who && may.who !== next;
    mates.forEach((m) => {
      const h = m.dataset.hero!;
      flag(m, 'jd-hot', b?.now === h);
      flag(m, 'jd-due', next === h && !moved);
      flag(m, 'jd-was', next === h && moved);
      flag(m, 'jd-may', moved && may!.who === h);
      flag(m, 'jd-maybe', moved && !may!.sure);
      set($('.jd-dealt', m), !turned && b?.dealt[h] ? `${ink('slash', 1, '', 'jd-cut1')}${b.dealt[h]}` : '');
      flag(m, 'jd-sum', !turned && b?.dealt[h]);
    });
  }
  /** 판결의 획: 판결을 준비한 적의 할 일에서 낙인 찍힌 사람까지 곧게 */
  const lines = new Map<number, HTMLElement>();
  const EMBERS = [4, 9, 13, 19, 24, 77, 82, 88, 92, 96].map((x, n) => `<b style="left:${x}%;top:${[18, 74, 40, 88, 26, 70, 12, 56, 84, 30][n]}%;--z:${[5, 3, 4, 3, 3, 3, 4, 5, 3, 4][n]}px"></b>`).join('');
  function unline(i: number) {
    const l = lines.get(i);
    if (!l) return;
    lines.delete(i);
    l.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: 'forwards' }).onfinish = () => l.remove();
  }
  /** 움직임을 뺀 제자리에서 얼굴 칸의 위쪽 가운데(아래 칸은 들어올 때 미끄러져 올라온다) */
  function headOf(m: HTMLElement): [number, number] {
    let [x, y] = [m.offsetWidth / 2, m.offsetHeight * 0.08];
    for (let e: HTMLElement | null = m; e && e !== app; e = e.offsetParent as HTMLElement | null) {
      x += e.offsetLeft;
      y += e.offsetTop;
    }
    return [x, y];
  }
  function drawLines() {
    if (!court || theirs) return;
    foes.forEach((_, i) => {
      const e = R.fight!.foes[i];
      const m = mates.find((x) => x.dataset.hero === e.at);
      if (R.over || !alive(i) || e.broken || R.moveOf(e).t !== 'verdict' || !m) return unline(i);
      const a = boxOf(planOf(i));
      if (!a.h) return;
      const [x0, y0] = [a.x, a.y + a.h * 0.5];
      const [x1, y1] = headOf(m).map((v, k) => v - (k ? 14 : 0));
      let l = lines.get(i);
      const fresh1 = !l;
      if (!l) {
        l = document.createElement('i');
        l.className = 'jd-line';
        // 거친 붓 획 두 가닥과 거기 묻은 불티
        l.innerHTML = `${ink('claw', i, '--c:#8e1424', 'jd-under')}${ink('stroke', i + 1, '--c:#c62437')}${ink('claw', i + 1, '--c:#ff9d80', 'jd-spine')}${EMBERS}`;
        $('.jd-lines').append(l);
        lines.set(i, l);
      }
      l.style.cssText = `left:${Math.round(x0)}px;top:${Math.round(y0)}px;width:${Math.round(Math.hypot(x1 - x0, y1 - y0))}px;rotate:${Math.atan2(y1 - y0, x1 - x0).toFixed(3)}rad`;
      if (fresh1) l.querySelectorAll('.k').forEach((k) => paint(k, 240));
    });
  }
  // ── 메아리: 마지막 명령이 울릴 곳과 숫자. 지금 차례를 마치면 울릴 것 하나만 보인다. 고르는 명령이 울릴 양은 명령 단추에 있다 ──
  type Heard = NonNullable<NonNullable<ReturnType<TripRun['echo']>>['last']>;
  let heard = '';
  const said = (e: Heard) => (e.dmg ? `${e.dmg}` : e.shield ? `${e.shield}` : e.heal ? `${e.heal}` : `+${e.boost}`);
  const gains = (e: Heard) => `${e.shield ? `${GLYPH.guard}${e.shield}` : ''}${e.heal ? `${GLYPH.heal}${e.heal}` : ''}${e.boost ? `${GLYPH.boost}+${e.boost}` : ''}`;
  const takes = (id: string) => (R.skill(id).to === 'ally' ? (pending?.id === id ? pending.at : aimAlly(R, id)) : R.skill(id).to === 'foe' ? String(foeNow()) : undefined);
  function drawEcho() {
    // 적의 차례에는 마지막 명령이 울릴 때까지 그대로 남는다
    if (theirs) return;
    hear(R.over ? null : R.echo()!.last);
  }
  function hear(e: Heard | null) {
    foes.forEach((b, i) => {
      const t = $('.cv-say', b);
      const on = !!e?.dmg && e.foes.includes(i);
      if (on) set(t, `${ink('splat', 2, '--c:#140a05', 'blot')}${GLYPH.echo}−${e.dmg}`);
      flag(t, 'on', on);
    });
    mates.forEach((b) => {
      const t = $('.cv-gain', b);
      const on = !!e && !!(e.shield || e.heal || e.boost) && e.to.includes(b.dataset.hero!);
      if (on) set(t, gains(e));
      flag(t, 'on', on);
      flag(b, 'cv-from', e?.who === b.dataset.hero);
    });
    // 새로 남은 것은 한 번 옅게 울리고 머문다
    const key = e ? `${e.who}:${e.id}` : '';
    if (key && key !== heard) anim($('.cv-face', mates.find((b) => b.dataset.hero === e!.who)!), [{ transform: 'scale(.6)', opacity: 0 }, { transform: 'scale(1.14)', opacity: 1, offset: 0.4 }, { transform: 'none', opacity: 0.72 }], 520);
    heard = key;
  }
  /** 벽화의 짐승: 남은 체력만큼 몸에 금이 늘어난다 */
  function cracks(i: number, hp = R.fight!.foes[i].hp) {
    if (!painted(i)) return;
    const k = hp / R.fight!.foes[i].max;
    const n = String(hp <= 0 ? 3 : k <= 0.3 ? 3 : k <= 0.6 ? 2 : k <= 0.85 ? 1 : 0);
    if (foes[i].dataset.cracks !== n) foes[i].dataset.cracks = n;
  }
  /** 별자리가 뜨는 판의 미리 보기: 기술의 피해(deal), 이어지면 들 별빛과 튼 별(rebound). 이번에 쓰러지면 붉다 */
  function foretell(b: HTMLElement, i: number, id: string, hit: boolean, link: ReturnType<TripRun['links']>, back: number) {
    const e = R.fight!.foes[i];
    const s = hit ? R.strike(id, i) : null;
    const raw = s ? s.hits.reduce((a, n) => a + n, 0) : 0;
    const dealt = Math.max(0, raw - e.shield);
    let shield = Math.max(0, e.shield - raw);
    const pass = (n: number) => {
      const left = Math.max(0, n - shield);
      shield = Math.max(0, shield - n);
      return left;
    };
    const lit = link?.shine.find((x) => x.i === i);
    const beam = lit ? pass(lit.n) : 0;
    const turn = link?.comet?.i === i ? pass(link.comet.n) : 0;
    const dies = e.hp > 0 && dealt + beam + turn >= e.hp;
    const deal = $('.deal', b);
    set(deal, s ? `−${dealt}${s.cut ? GLYPH.brk : ''}` : '');
    flag(deal, 'sure', s?.cut || dies);
    flag(deal, 'fatal', dies);
    const more = $('.rebound', b);
    const sure = !!lit || link?.comet?.i === i;
    if (sure) set(more, `${lit ? `${GLYPH.needle}−${beam}` : ''}${link!.comet?.i === i ? `${GLYPH.swerve}−${turn}` : ''}`);
    else if (back) set(more, `${GLYPH.swerve}−${back}`);
    flag(more, 'on', e.hp > 0 && (sure || back));
    flag(more, 'sure', sure);
    flag(more, 'fatal', sure && dies);
  }
  const drawn = new WeakMap<Element, string>();
  const set = (el: Element, html: string) => {
    if (drawn.get(el) === html) return;
    drawn.set(el, html);
    el.innerHTML = html;
  };
  const flag = (el: Element, cls: string, on: unknown) => {
    if (el.classList.contains(cls) !== !!on) el.classList.toggle(cls, !!on);
  };
  const tags = (all: [string, number | string][]) =>
    all
      .filter(([, n]) => n !== 0)
      .map(([g, n]) => `<span class="w-${g}" data-sign="${g}">${GLYPH[g]}${n}</span>`)
      .join('');

  const plain = R.items().length > 0;
  const slots = four || plain ? 4 : 3;
  /** 아이템은 네 기술일 때 기력 옆의 주머니에 있다 */
  const ITEMS = four ? 5 : 3;
  const LORD_BAR = `<div class="lordbar">${ink('wide', 1, '', 'back')}<b>${kindOf(chief).name}</b>${hpLine(1)}<div class="tags"></div></div><div class="plan"></div>`;
  const mask = (n: string) => `-webkit-mask-image:url(${src(n)});mask-image:url(${src(n)})`;
  /** 발치의 물: 몸 뒤의 웅덩이와 물결, 몸과 물이 만나는 선을 따라 휜 물띠(ink-pond의 세 줄). 둘째부터는 좌우를 뒤집어 같은 모양이 나란히 서지 않게 한다 */
  const turned = (i: number) => (i % 2 ? 'transform:scaleX(-1)' : '');
  const water = (i: number) => `<div class="pond">${ink('pond', 0, turned(i), 'deep')}${ink('pond', 2, turned(i), 'ripple')}</div>`;
  const shore = (i: number) => ink('pond', 1, turned(i), 'shore');
  const wets0 = f0.foes.map((_, i) => !boss && !!kindOf(i).water);
  /** 처지는 머리: 같은 그림에서 머리 하나를 잘라 뒤에 두고 돌린다. 남은 몸은 그 자리가 뚫린다 */
  const limp = (kind: string) => {
    const d = Art.droop[kind];
    if (!d) return '';
    const cut = d.cut.map(([x, y]) => `${x}% ${y}%`);
    return `<style>.limp{clip-path:polygon(${cut.join()});transform-origin:${d.at[0]}% ${d.at[1]}%;--turn:${d.turn}deg}.droop .body>:not(.limp){clip-path:polygon(evenodd,0 0,100% 0,100% 100%,0 100%,0 0,${cut.join()},${cut[0]},0 0)}</style><img class="limp" src="${src(`foe-${kind}`)}" alt="" draggable="false">`;
  };
  const briar = (i: number) => (kindOf(i).moves.some((m) => m.t === 'thorn') ? (['back', 'front'] as const).map((c) => `<i class="briar ${c}" style="background-image:url(${src('briar')})"></i>`) : ['', '']);
  /** 돌을 두른 몸: 껍질이 있는 동안 본디 몸을 덮는다 */
  const husk = (i: number) => (kindOf(i).crust ? `<img class="husk" src="${src(`foe-${f0.foes[i].kind}-crust`)}" alt="" draggable="false">` : '');
  /** 떨어져 엎드린 몸. 안 보일 때도 그려 둔 채로 있어 떨어지는 순간에 풀지 않는다(style.css) */
  const prone = (kind: string) => (Art.prone[kind] ? `<span class="prone"><img src="${src(`fell-${kind}`)}" alt="" draggable="false"><i class="sil" style="${mask(`fell-${kind}`)}"></i><i class="sil flare" style="${mask(`fell-${kind}`)}"></i></span>` : '');
  /** 장막: 몸을 비스듬히 둘러 선 얇은 유리판들(panes.webp의 여섯 칸). 둘은 몸 뒤, 넷은 앞 */
  const glass = (from: number, to: number, cls: string) => (veils ? `<span class="veil ${cls}">${Array.from({ length: to - from }, (_, n) => `<i class="gl gl${from + n}" style="background-image:url(${src('panes')})"></i>`).join('')}</span>` : '');
  /** 갈라질 수 있는 몸의 금(whole). 몸의 모양 안에만 보인다 */
  const seam = (i: number) => {
    if (!prism || !kindOf(i).split) return '';
    const lines = '<path d="M55 20 52.7 22.7 52.7 26.1 50.7 30.2 49 34 48.6 37 50 39.9 51.6 42.1 55 46 52.4 50.2 48.8 52.4 48.8 57.5 46 60 47.8 62.8 51.1 65 52.1 68.5 52 72 49.2 78.2 48.7 86.7 46.8 93.2 47 100M49 34 45.2 35.8 40.5 37.2 36 40 31.1 43.5 30 47.9 26 52M55 46 58 48.2 62.2 49.6 66 52 69.4 57 69.7 61.5 73 66M46 60 42.1 63.3 38.8 65 34 68 33.7 72 29.7 77.8 28 82M52 72 53.7 75.3 56.3 79 61 82 62.3 86.5 63 90.3 62 95"/><path class="thin" d="M36 40 33.9 38.1 31 36M66 52 71.2 51 76 50M34 68 29.7 68.4 24 68M55 46 57.4 43.2 60 40 61.1 35.2 64 30"/>';
    return `<i class="seam" style="${mask(`foe-${f0.foes[i].kind}`)}"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><g class="a">${lines}</g><g class="b">${lines}</g></svg></i>`;
  };
  const orbs = () => (prism ? `<span class="orbs">${party.map((_, n) => `<i class="orb l${n}">${GLYPH[`light${n}`]}</i>`).join('')}</span>` : '');
  const horned = prism && boss ? Art.horns[f0.foes[chief].kind] : undefined;
  const horns = (i: number) => (horned && i === chief ? horned.tips.map(([x, y], n) => `<i class="horn h${n}" style="left:${x}%;top:${y}%"></i>`).join('') : '');
  const steps = (i: number) => (horned && i === chief ? `<span class="steps">${horned.hooves.map(([x, y], n) => `<i style="left:${x}%;top:${y}%;--n:${n}"></i>`).join('')}</span>` : '');
  const spined = storm && boss ? Art.spine[f0.foes[chief].kind] : undefined;
  const spine = (i: number) => (spined && i === chief ? spined.lights.map((_, n) => vein(f0.foes[i].kind, ARCS + n, 'lamplet')).join('') : '');
  /** 몸의 전기와 등의 빛 한 줄: 몸 위의 제자리에 그대로 얹는다 */
  const vein = (kind: string, n: number, cls: string) => {
    const [x, y, w, h, sw, sh, px, py] = Art.veins[kind][n];
    return `<i class="${cls}${w * 1.3 > h ? ' over' : ''}" style="left:${x}%;top:${y}%;width:${w}%;height:${h}%;background:url(${src(`volt-${kind}`)}) ${px}% ${py}% / ${sw}% ${sh}% no-repeat"></i>`;
  };
  /** 젖은 몸의 물기와 떨어지는 방울, 찬 만큼 몸에 흐르는 전기 */
  const damp = (i: number) => (storm ? `<i class="sheen" style="${mask(`foe-${f0.foes[i].kind}`)}"></i><span class="drips">${'<i></i>'.repeat(5)}</span>${kindOf(i).charge ? `<span class="arcs">${Array.from({ length: ARCS }, (_, n) => vein(f0.foes[i].kind, n, `ar ar${n}`)).join('')}</span>` : ''}${spine(i)}` : '');
  /** 얼굴 위의 먹구름 */
  const nimbus = storm ? `<i class="omen" style="--gloom:url(${src('gloom')})"><i class="cl"></i><i class="fl"></i></i><span class="jolt"></span>` : '';
  /** 활을 당긴 군주: 망토와 꼬리가 따로 천천히 눕고, 옆구리에 별자리가 있다 */
  const rider = star && boss ? Art.archer[f0.foes[chief].kind] : undefined;
  const cloth = (i: number) => {
    if (!rider || i !== chief) return '';
    const { kind } = f0.foes[i];
    const at = ([x, y]: [number, number]) => `transform-origin:${x}% ${y}%`;
    const pts = (l: [number, number][]) => l.map((p) => p.join()).join(' ');
    return `<img class="tl" src="${src(`${kind}-tail`)}" alt="" draggable="false" style="${at(rider.tail)}"><img class="cp" src="${src(`${kind}-cape`)}" alt="" draggable="false" style="${at(rider.cape)}"><svg class="flank" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${[rider.flank, ...rider.twigs].map((l) => `<polyline points="${pts(l)}"/>`).join('')}</svg>${rider.flank.map(([x, y], n) => `<i class="fs" style="left:${x}%;top:${y}%;--n:${n % 5}"></i>`).join('')}`;
  };
  /** 머리와 코, 엄니가 따로 흔들리고 몸의 금에서 빛이 새는 군주 */
  const tusked = caves && boss ? Art.tusked[f0.foes[chief].kind] : undefined;
  const trunk = (i: number) => (tusked && i === chief ? `<i class="cv-glow" style="background-image:url(${src(`${f0.foes[i].kind}-glow`)})"></i><img class="cv-head" src="${src(`${f0.foes[i].kind}-head`)}" alt="" draggable="false" style="transform-origin:${tusked.neck[0]}% ${tusked.neck[1]}%">` : '');
  /** 여러 다리가 따로 말렸다 펴지는 군주. 뒤의 다리와 앞의 다리를 몸의 앞뒤에 놓는다 */
  const armed = sea && boss ? Art.armed[f0.foes[chief].kind] : undefined;
  const limbs = (i: number, front: number) =>
    armed && i === chief
      ? armed.arms.map(([f, x, y, w, h, sw, sh, px, py, ox, oy], n) => (f === front ? `<i class="ab-arm" data-arm="${n}" style="left:${x}%;top:${y}%;width:${w}%;height:${h}%;transform-origin:${ox}% ${oy}%;background:url(${src(`${f0.foes[i].kind}-arms`)}) ${px}% ${py}% / ${sw}% ${sh}% no-repeat;--lean:${[2.6, -2.8, -2.6, 3, 1.5, 1.7, -2.4, -1.9][n]}deg;--slow:${[5.2, 6.4, 5.8, 4.9, 7, 6.1, 5.4, 6.7][n]}s;--on:${-n * 1.7}s"></i>` : '')).join('') + (front ? armed.eyes.map(([x, y]) => `<i class="ab-eye" style="left:${x}%;top:${y}%"></i>`).join('') : '')
      : '';
  /** 넓은 화면에서 좌우 끝의 어둠 속에 걸친 먼 다리 둘 */
  const FAR = armed ? [0, 1].map((n) => { const [, , , w, h, sw, sh, px, py] = armed.arms[7]; return `<i class="ab-far f${n}" style="aspect-ratio:${((w / h) * Art.foes[f0.foes[chief].kind][0]) / Art.foes[f0.foes[chief].kind][1]};"><i style="background:url(${src(`${f0.foes[chief].kind}-arms`)}) ${px}% ${py}% / ${sw}% ${sh}% no-repeat"></i></i>`; }).join('') : '';
  /** 가장자리의 어둠 다섯 장과 한 번 조여드는 물, 깊이를 재는 줄과 납추, 위아래의 물결에 눌리는 수압의 숫자 */
  const DEPTHS = sea ? `<div class="ab-rims" aria-hidden="true">${'<i></i>'.repeat(5)}<b></b></div>${FAR}<div class="ab-gauge" role="status"><i class="ab-rope"></i><i class="ab-rope ab-down"></i>${`<span class="ab-knot">${GLYPH.knot}</span>`.repeat(5)}<span class="ab-lead ab-then">${GLYPH.lead}</span><span class="ab-lead">${GLYPH.lead}</span><span class="ab-now">${ink('splat', 2, '', 'blot')}<b></b>${ink('stroke', 2, '', 'ab-over')}${ink('stroke', 5, '', 'ab-under')}</span><span class="ab-next"></span></div>` : '';
  /** 벽화의 짐승에 가는 금(세 번에 나누어 늘어난다). 몸의 모양 안에만 보인다 */
  const tips = (d: string) => d.slice(1).split('M').map((l) => `M${l.split(' ').slice(-4).join(' ')}`).join('');
  const splits = (i: number) => {
    if (!painted(i)) return '';
    const g = ['M40 18 43 26 41 33 47 41 45 50M43 26 50 29 55 26M47 41 54 43 59 49', 'M59 49 57 57 62 64 60 74M57 57 50 61 48 69M70 22 67 31 72 38 69 46M72 38 79 41', 'M45 50 38 55 40 64 34 72M62 64 70 67 74 77M69 46 76 52 75 60 83 65M28 28 33 34 30 42M55 26 58 17 65 13', 'M47 41 36 44 27 52 24 63M57 57 52 66 54 78 49 88M79 41 86 47 91 58M38 55 29 60 22 72', 'M62 64 58 72 62 82 59 92M33 34 24 36 17 44M72 38 80 30 88 31M70 67 79 71 84 82M43 26 36 14 28 10'];
    return `<i class="cv-cracks" style="${mask(`foe-${f0.foes[i].kind}`)}"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${g.map((d, n) => `<g class="cv-c${n + 1}"><path class="cv-dk" d="${d}"/><path class="cv-lt" d="${d}"/><path class="cv-tip" d="${tips(d)}"/></g>`).join('')}</svg></i>`;
  };
  /** 되풀이하는 적의 뒤에 겹치는 옅은 잔상 */
  const ghosted = (i: number) => (caves && kindOf(i).moves.some((m) => m.t === 'echo') ? `<i class="cv-past" style="${mask(`foe-${f0.foes[i].kind}`)}"></i>` : '');
  /** 되감는 적의 몸 뒤에서 도는 낡은 고리 */
  const dial = star ? `<i class="dial" style="background-image:url(${src('dial')})"></i>` : '';
  /** 하늘: 마지막 차례의 옅은 물듦, 떨어지는 별과 남은 차례, 별자리 */
  const HEAVEN = star ? `<div class="gloam"></div><div class="comet" aria-hidden="true" style="--hx:${Art.starfall[0]};--hy:${Art.starfall[1]};--lean:${Art.starfall[2]}deg"><i style="background-image:url(${src('starfall')})"></i></div><div class="omened-by" role="status"></div><div class="sign" role="status"></div>` : '';
  /** 갈라진 몸은 좌우를 뒤집고 조금 작다. 이어 하기에서도 같은 종류의 앞 번호가 있으면 그렇게 선다 */
  const twin = (i: number) => prism && kindOf(i).split && f0.foes.some((e, k) => k < i && e.kind === f0.foes[i].kind);
  const lordly = (i: number) => boss && i === chief;
  const TILT = [-1.1, 0.8, 0.7, -1];
  function scales(kind: string) {
    if (!nest) return '';
    const [x, y, ex, ey, mx, my] = Art.lair[kind];
    return `<i class="dr-scale" style="left:${x}%;top:${y}%;${maskAt(Art.dragon.indexOf(kind), 4, 4)}">${flow ? `<span class="ch-scale">${GLYPH.hit}</span>` : ''}</i><i class="dr-eye" style="left:${ex}%;top:${ey}%"></i><i class="dr-smoke" style="left:${mx}%;top:${my}%"></i>`;
  }
  const standing = (e: TripFoe, i: number) => `<div class="foe ${wets0[i] ? 'wade' : Art.hover[e.kind] ? 'hover' : ''}${boss && i !== chief ? ' kin' : ''}${twin(i) ? ' twin' : ''}${spined && i === chief ? ' swim' : ''}${rider && i === chief ? ' rider' : ''}${tusked && i === chief ? ' cv-lord' : ''}${armed && i === chief ? ' ab-lord' : ''}" data-foe="${i}" role="button" tabindex="-1" aria-label="${R.rules.foes[e.kind].name}">${ink('stroke', i + 2, '', 'ground')}${wets0[i] ? water(i) : ''}${steps(i)}<div class="art">${dial}${ghosted(i)}${briar(i)[0]}${glass(0, 2, 'back')}<div class="body" style="animation-delay:${i * -0.9}s">${limp(e.kind)}${limbs(i, 0)}<img src="${src((rider || tusked || armed) && i === chief ? `${e.kind}-body` : `foe-${e.kind}`)}" alt="" draggable="false">${limbs(i, 1)}${cloth(i)}${trunk(i)}${splits(i)}${husk(i)}${seam(i)}${horns(i)}${damp(i)}<i class="sil" style="${mask(`foe-${e.kind}`)}"></i><i class="sil flare" style="${mask(`foe-${e.kind}`)}"></i>${prone(e.kind)}${scales(e.kind)}</div>${briar(i)[1]}${glass(2, 6, 'front')}${orbs()}<div class="spot"></div></div>${wets0[i] ? shore(i) : ''}${sky || prism || storm || star || caves || sea || court || manor || dune || nest || !!heat ? '<div class="deal"></div>' : ''}${caves ? '<div class="cv-say"></div>' : ''}${storm || star ? '<div class="rebound"></div>' : ''}${lordly(i) ? '' : `<div class="plan"></div><div class="base"><b>${R.rules.foes[e.kind].name}</b>${hpLine(1, i)}<div class="tags"></div></div>`}</div>`;
  const manOf = (id: string, i: number, face: string) => (flow ? manHtml(R, id, i, face) : face);
  const SACK = `<button class="sack" aria-label="아이템">${ink('stroke', 1, '', 'lay')}<span></span></button>`;
  screen.innerHTML = `<section class="fight ${flow ? 'flow ' : ''}${four ? 'four ' : ''}${duo ? 'paired ' : ''}${boss ? 'boss' : elite ? 'elite' : ''}${wood ? ' deep' : ''}${sky ? ' sky' : ''}${prism ? ' prism' : ''}${storm ? ' storm' : ''}${star ? ' star' : ''}${caves ? ' caves' : ''}${sea ? ' seabed' : ''}${court ? ' court' : ''}${manor ? ' manor' : ''}${dune ? ' dune' : ''}${nest ? ' nest' : ''}${heat ? ' volcanic' : ''}"${prism ? ` style="--img-prism:url(${src('marks-prism')})"` : storm ? ` style="--img-cloud:url(${src('marks-cloud')})"` : star ? ` style="--img-star:url(${src('marks-star')})"` : caves ? ` style="--img-cave:url(${src('marks-cave')})"` : sea ? ` style="--img-abyss:url(${src('marks-abyss')})"` : court ? ` style="--img-hell:url(${src('marks-hell')});--img-brand:url(${src('brand')})"` : manor ? ` style="--img-castle:url(${src('marks-castle')})"` : heat ? ` style="--img-volcano:url(${src('marks-volcano')});--fissure:url(${src('fissure')})"` : dune ? ` style="--img-bone:url(${src('marks-bone')});--img-sand:url(${src('sandbank')})"` : ''}><div class="field">${heat ? '<div class="vc-ground" aria-hidden="true"><i></i><i></i><i></i></div>' : ''}${HEAVEN}${DEPTHS}${sky ? `<div class="breeze" aria-hidden="true">${'<i></i>'.repeat(7)}</div>` : ''}<div class="dark"></div>${court ? '<div class="jd-lines" aria-hidden="true"></div>' : ''}${f0.foes.map(standing).join('')}</div>${boss ? LORD_BAR : ''}
    <div class="hud">${heat ? `<div class="vc-rift"><span>${'<i></i>'.repeat(heat.max)}</span><b></b>${GLYPH.eruption}</div>` : ''}${ink('pool')}<div class="mates">${party.map((h, i) => manOf(h.id, i, `<button class="mate" data-hero="${h.id}" aria-label="${name(h.id)}">${ink('face', i, `transform:rotate(${[-3, 2, -2][i]}deg)`, 'halo')}${flow ? ringHtml(i, [-3, 2, -2][i]) : ''}<span class="pic" style="--n:${i}">${bustOf?.(h.id) ?? bust(h.id)}<i class="tint"></i><i class="tint venom"></i>${gaugeOf(R, h.id) === null ? '' : '<i class="gauge"></i>'}${storm ? '<i class="damp"></i>' : ''}</span>${dune ? `<span class="bn-pit" aria-hidden="true" style="--n:${i}"><i class="bn-thin"></i><i class="bn-run"><i></i><i></i></i><i class="bn-deep"></i></span>${flow ? `<i class="ch-stir">${GLYPH.boot}</i>` : ''}` : ''}${ties ? `<i class="snare" style="background-image:url(${src('snare')})"></i>` : ''}<span class="nm${short(h.id).length > 5 ? ' long' : ''}">${short(h.id)}</span>${prism ? `<i class="lamp l${i}">${GLYPH[`light${i}`]}</i>` : ''}${nimbus}${caves ? `<i class="cv-face" style="background-image:url(${src('echoring')})"></i><span class="cv-gain"></span>` : ''}${court ? `<i class="jd-mark"></i><i class="jd-stamp"></i><span class="jd-dealt"></span>${flow ? '<span class="ch-brand">낙인</span>' : ''}` : ''}<span class="in"></span>${barbs ? '<span class="in prick"></span>' : ''}${hpLine(1, i)}<span class="tags"></span><span class="fin">${flow ? '끝' : '마침'}</span>${flow ? '<b class="ch-ult">필살기</b>' : ''}<span class="spot"></span></button>`)).join('')}${duo ? seamHtml(duo.need, duo.name) : ''}</div>
      <div class="en" role="status"><small>기력</small><b></b><span></span>${sky ? `<i class="winds"><i>${GLYPH.wind}</i><i class="next">${GLYPH.wind}</i></i>` : ''}</div>${four && plain ? SACK : ''}
      ${flow ? '' : `<div class="cmds n${slots}">${COMMANDS.slice(0, slots).map((_, i) => `<button class="cmd ${i % 2 ? 'turn' : ''}" data-slot="${i}" style="--tilt:${TILT[i]}deg"><span class="wet">${ink('stroke', i * 2, '', 'lay')}${ink('stroke', i * 2, '', 'lay red')}<span class="c"></span></span></button>`).join('')}</div>
      <button class="end"><span class="wet">${ink('stroke', 5, '', 'lay')}<b>차례 마치기</b></span></button>`}
      <b class="whom" role="status">누구에게 쓸까요?</b><p class="sign-note" role="status"></p>
      <div class="list" hidden>${ink('face', 1, '', 'lay')}${ink('face', 0, 'transform:rotate(180deg)', 'lay')}<div class="rows"></div></div></div><div class="top"><div class="hurt"></div><div class="preload" aria-hidden="true">${ink('claw')}${ink('slash')}${ink('splat')}${ink('wide')}<i class="fx"></i>${veils ? `<i class="gl" style="background-image:url(${src('panes')})"></i>` : ''}</div></div></section>`;
  if (nest) {
    const style = $('.fight').style;
    style.setProperty('--img-dragon', `url(${src('marks-dragon')})`);
    style.setProperty('--scales', `url(${src('scales-dragon')})`);
  }
  const foes = $$('.foe');
  const mates = $$('.mate');
  const hud = $('.hud');
  // 칸의 자리는 남긴다: 모두에게 하는 것의 움직임이 칸마다 자리를 묻는다
  if (absent) for (const m of mates) if (m.dataset.hero === absent) (flow ? m.parentElement! : m).style.cssText += ';visibility:hidden;order:9';
  const cmds = $$('.cmd');
  /** 단추는 그대로 두고 안쪽만 긋는다: 자른 자리는 눌리지 않기 때문이다 */
  const wets = $$('.cmd .wet');
  // 스스로 흘러가는 싸움에는 차례 마치기가 없다
  const endBtn = flow ? document.createElement('button') : $('.end');
  foes.forEach((_, i) => (lights[i] = new Set()));
  // 되감기로 돌아갈 자리: 남은 체력 바로 뒤의 옅은 금빛
  if (star) foes.forEach((b, i) => $('.hp > .cut:not(.late)', lordly(i) ? screen : b).insertAdjacentHTML('beforebegin', `<span class="cut again">${ink('bar', i + 1)}</span>`));
  // 필살기의 표식은 찬 얼굴에만 보인다
  if (four) mates.forEach((b, i) => gaugeOf(R, party[i].id) !== null && b.insertAdjacentHTML('beforeend', `<span class="great-mark">${icon(specialOf(R, party[i].id)!)}</span>`));
  const seamEl = duo ? $('.sewn') : null;
  const tieName = seamEl && document.createElement('div');
  if (tieName) {
    tieName.className = 'tie-name';
    tieName.hidden = true;
    seamEl!.append(tieName);
  }
  const sack = screen.querySelector<HTMLElement>('.sack');
  // 되찾을 양: 남은 체력 바로 뒤에 이어 긋는 획. 숫자(em)보다 아래에 놓는다
  if (manor) foes.forEach((b, i) => $('.hp > em', lordly(i) ? screen : b).insertAdjacentHTML('beforebegin', `<span class="vl-sip">${ink('bar', i + 2)}<b></b></span>`));
  if (heat) $$('.hp > em').forEach((el, i) => el.insertAdjacentHTML('beforebegin', `<span class="vc-loss">${ink('bar', i % 2)}<b></b></span>`));
  const energy = $('.en');
  /** 종탑, 우물, 과녁, 다른 모습의 얼굴(guestMarks.ts) */
  const marks = guestly ? guestMarks(R, mates, foes, energy) : null;
  const pack = $('.list');
  const rows = $('.rows', pack);
  const field = $('.field');
  const top = $('.top');
  const back = $('#back', app);
  $('.vl-room', app)?.remove();
  /** 군주의 방: 촛불이 꺼진 그림과, 불이 모인 곳마다 켜진 그림을 오려 낸 조각. 쓰지 않을 때는 감춘다 */
  const room = manor && boss ? document.createElement('div') : null;
  if (room) {
    room.className = 'vl-room';
    room.innerHTML = `<img class="vl-out" src="${src('bg-nightroom-out')}" alt="">${Art.candles.map(([x, y, w, h]) => `<i class="vl-c" style="left:${x - w}%;top:${y - h}%;width:${w * 2}%;height:${h * 2}%;background-image:url(${src('bg-nightroom')});background-size:${10000 / (w * 2)}% ${10000 / (h * 2)}%;background-position:${((x - w) / (100 - w * 2)) * 100}% ${((y - h) / (100 - h * 2)) * 100}%"></i>`).join('')}`;
    back.append(room);
  }
  const bodyOf = (i: number) => (lordly(i) ? $('.lordbar') : $('.base', foes[i]));

  // ── 수압: 지금과 다음 차례. 적의 차례에는 판이 이미 다음 차례라 press 사건에서 그린다 ──
  const gauge = sea ? $('.ab-gauge') : null;
  function drawPress(turned = false) {
    const p = R.press();
    if (!gauge || !p || (theirs && !turned && gauge.dataset.now)) return;
    const next = R.over ? p.now : p.deep;
    gauge.dataset.now = String(p.now);
    gauge.dataset.next = String(next);
    if (readingPress) writeNote(deepNote());
    gauge.style.setProperty('--at', String(p.now / 20));
    gauge.style.setProperty('--to', String(next / 20));
    gauge.style.setProperty('--p', String(p.now / 100));
    set($('.ab-now b', gauge), p.now ? `+${p.now}%` : '0%');
    set($('.ab-next', gauge), next > p.now ? `<small>다음</small><b>+${next}%</b>` : '');
    flag(gauge, 'ab-more', next > p.next);
    flag(gauge, 'ab-end', next <= p.now);
    gauge.setAttribute('aria-label', `지금 수압 +${p.now}%${next > p.now ? `, 다음 차례 +${next}%` : ''}`);
    $$('.ab-knot', gauge).forEach((k, i) => flag(k, 'on', i < p.now / 20));
    const step = Math.round(p.now / 20);
    $$('.ab-rims > i', field).forEach((e, i) => flag(e, 'on', i + 1 === step));
    show?.deep.heavier(p.now / 100);
  }
  /** 가장자리의 물이 안쪽으로 한 번 조여들고 화면이 조금 눌린다 */
  function tighten() {
    const k = R.press()!.now / 100;
    timed($('.ab-rims > b', field), [{ transform: 'scale(1.3)', opacity: 0 }, { transform: 'scale(1)', opacity: 0.62 + 0.3 * k, offset: 0.42, easing: 'cubic-bezier(.4,0,.3,1)' }, { transform: 'scale(1.18)', opacity: 0 }], 560);
    timed($('.ab-now', gauge!), [STILL, { transform: 'scale(1.16, .66)', offset: 0.4 }, { transform: 'scale(.97, 1.06)', offset: 0.7 }, STILL], 520);
    if (!calm.matches) for (const el of [field, back]) el.animate([{ translate: '0 0' }, { translate: `0 ${3 + Math.round(3 * k)}px`, offset: 0.4 }, { translate: '0 0' }], { duration: 480, easing: 'ease-in-out' });
  }
  const armOf = (n: number) => $(`.ab-arm[data-arm="${n}"]`, foes[chief]);
  /** 다리 하나가 뒤로 젖혔다가 후려친다. at은 닿는 때까지(ms) */
  function whip(n: number, at: number, far = 1) {
    const e = armOf(n);
    const s = n === 1 || n === 5 || n === 6 || n === 7 || n === 0 ? 1 : -1;
    timed(e, [STILL, { transform: `rotate(${s * 9 * far}deg) scale(1.03)`, offset: 0.34, easing: 'cubic-bezier(.7,0,.9,.4)' }, { transform: `rotate(${s * -11 * far}deg) scale(1.1)`, offset: 0.52 }, { transform: `rotate(${s * -8 * far}deg) scale(1.07)`, offset: 0.68 }, STILL], at / 0.52);
  }

  const WINDS = { tail: '순풍', head: '맞바람' };
  /** 이번 바람과 다음 바람의 표식, 들판에 흐르는 바람결 */
  function drawWind() {
    const w = R.wind();
    if (!w) return;
    const marks = [...$('.winds', energy).children] as HTMLElement[];
    [w.now, w.next].forEach((to, i) => {
      if (marks[i].dataset.w === to) return;
      if (marks[i].dataset.w) stamp(marks[i].firstElementChild!, 220, i * 90);
      marks[i].dataset.w = to;
    });
    $('.breeze', field).dataset.w = w.now;
  }
  /** 우리 차례에 떨어지거나 깨지거나 쓰러지면 다른 적의 할 일과 다음 바람이 바로 바뀐다. 적의 차례에는 판이 이미 다음 차례라 끝나고 그린다 */
  function reread(but: number) {
    if ((!sky && !prism && !storm && !star && !caves && !sea && !court && !manor && !dune && !heat && !nest) || theirs) return;
    drawWind();
    drawPress();
    foes.forEach((_, i) => i !== but && alive(i) && drawPlan(i));
    drawLines();
  }

  /** 두 얼굴 사이의 네 땀. 방금 기술을 쓴 사람 쪽에서 실이 건너온다. 앞 무리에서 이어진 땀은 움직임 없이 차 있다 */
  let stitched = R.fight!.pair ?? 0;
  let sewer = '';
  function drawSeam(off: boolean) {
    if (!duo || !seamEl) return;
    const n = R.fight!.pair ?? 0;
    $$('.stitch', seamEl).forEach((e, i) => {
      const on = i < n;
      if (on && !e.classList.contains('on') && i >= stitched) paint($('.dyed', e), 260, 60, sewer === party[2].id);
      flag(e, 'on', on);
    });
    stitched = n;
    const ready1 = !off && !pending && duoReady();
    if (ready1 && shownFor && !seamEl.classList.contains('ready')) stamp($('.knot-mark', seamEl), 220, 120);
    if (!ready1) tied = false;
    flag(seamEl, 'full', n >= duo.need);
    flag(seamEl, 'ready', ready1);
    flag(seamEl, 'tied', tied || !!flow?.orders.at(duo.id) || (!!queued && queued !== 'end' && queued.id === duo.id));
    if (flow) flag(seamEl, 'later', !!flow.orders.at(duo.id) && (off || !flow.orders.thisTurn(R, duo.id)));
    mates.forEach((b, i) => i && flag(b, 'tied-in', tied));
    tieName!.hidden = !tied;
    if (!tied) return;
    const v = numbers(duo.id, hero(R.skill(duo.id).who).boost, sky || sea);
    set(tieName!, `${ink('stroke', 3)}<b>${duo.name}</b><span>${v.all}${v.main}${v.rest}</span>`);
  }
  /** 매듭: 한 번 누르면 이름과 숫자, 다시 누르거나 적을 누르면 쓴다 */
  function tie() {
    if (flow && duo) return order(duo.id);
    if (theirs || !duo || R.over) return;
    pending = null;
    list = false;
    if (!duoReady()) {
      tied = false;
      play1('deny');
      return board();
    }
    if (tied) return submit({ id: duo.id });
    tied = true;
    play1('trip_pick');
    board();
  }

  /** 고른 사람, 명령, 기력. 고른 것을 낸 때 바로 바뀐다 */
  let shownFor = '';
  function board() {
    if (!cur || hero(cur).hp <= 0) cur = nextOf(cur || party[0].id);
    const f = R.fight!;
    const off = theirs || !!R.over;
    /** 받아 둔 기술이나 아이템 */
    const keep = queued && queued !== 'end' ? queued : null;
    flag(endBtn, 'kept', queued === 'end');
    mates.forEach((b, i) => {
      const h = R.s.party[i];
      flag(b, 'on', !off && !pending && h.id === (doing || cur));
      flag(b, 'acted', h.acted && !(flow && (theirs || doing === h.id)));
      flag(b, 'may', pending && mayTake(h.id));
      flag(b, 'to', pending?.at === h.id);
      if (flow) faceOrder(b);
      else flag(b, 'kept', !!keep && !keep.item && (keep.id === specialOf(R, h.id) || (h.id !== cur && R.skill(keep.id).who === h.id)));
      if (guestly) flag(b, 'gs-spent', pending && !pending.item && !!R.skill(pending.id).again && h.acted && h.hp > 0 && h.id !== R.skill(pending.id).who);
      const g = four ? gaugeOf(R, h.id) : null;
      if (g === null) return;
      const v = String(h.hp > 0 ? g : 0);
      const fill = $('.gauge', b);
      if (fill.style.getPropertyValue('--g') !== v) fill.style.setProperty('--g', v);
      flag(b, 'ready', flow ? g >= 1 && h.hp > 0 && !R.over : !off && !pending && ready(h.id));
    });
    drawSeam(off);
    if (sack) {
      const left = R.items().reduce((n, it) => n + R.left(it.id), 0);
      set($('span', sack), `${itemIcon(R.items()[0].id)}<b>${left}</b>`);
      flag(sack, 'no', off || !left || f.used);
      flag(sack, 'on', list || pending?.item || keep?.item);
    }
    flag(field, 'theirs', theirs);
    flag(hud, 'theirs', theirs);
    flag(hud, 'asks', !off && pending);
    if (prism) {
      const n = off ? '' : String(party.findIndex((p) => p.id === cur));
      const f = $('.fight');
      if (f.dataset.cur !== n) f.dataset.cur = n;
      badges();
    }
    panel?.draw();
    const ids = skillsOf(cur);
    /** 발이 빠져 더 드는 기력. 비용에는 이미 들어 있다 */
    const mired = dune && hero(cur).sunk ? R.sand()!.more : 0;
    // 다른 사람의 차례가 되면 명령을 새로 긋는다
    if (shownFor && shownFor !== cur) wets.forEach((b, i) => paint(b, 230, (performance.now() - marked < 60 ? 190 : 0) + i * 35));
    shownFor = cur;
    cmds.forEach((b, i) => {
      const id = ids[i];
      if (i === ITEMS) {
        const left = R.items().reduce((n, it) => n + R.left(it.id), 0);
        set($('.c', b), `${itemIcon(R.items()[0].id)}<b>${COMMANDS[3]}</b><span class="v"><span class="w"><b>${left}</b></span></span>`);
        flag(b, 'no', off || !left || f.used);
        flag(b, 'on', list || pending?.item || keep?.item);
        return;
      }
      const k = R.skill(id);
      const can = !off && R.canUse(id);
      const v = numbers(id, hero(cur).boost, sky || sea);
      if (nest && !R.over && k.dmg && (k.to === 'foe' || (k.to === 'random' && R.foes().length === 1))) {
        const i = foeNow();
        const { hits } = R.strike(id, i);
        const n = hits.every((v) => v === hits[0]) ? hits[0] + (hits.length > 1 ? `×${hits.length}` : '') : hits.reduce((sum, v) => sum + v, 0);
        v.main = `<span class="w w-hit${scalesNow?.now === i ? ' dr-more' : ''}">${GLYPH.hit}<b>${n}</b></span>`;
      }
      const back1 = caves && can ? R.echoes(id, takes(id)) : null;
      const mark1 = court && can ? R.brands(id, takes(id)) : null;
      const rest = v.all + v.rest + (mark1?.who && mark1.who !== R.brand()!.next ? `<span class="w jd-w${mark1.sure ? '' : ' jd-dim'}">${GLYPH.stamp}${face(mark1.who)}</span>` : '') + (back1 ? `<span class="w cv-w">${GLYPH.echo}<b>${said(back1)}</b></span>` : '') + (storm && !off && !R.storm()!.bolt?.held && guards(id) ? `<span class="w w-back">${GLYPH.back}<b>${R.storm()!.bolt!.back}</b></span>` : '');
      /** 모자란 기력. 움직일 수 있는 사람의 기술에만 센다 */
      const short1 = off || hero(cur).acted || hero(cur).hp <= 0 ? 0 : Math.max(0, k.cost - f.energy);
      const fork = R.forkOf(id);
      const named = fork?.name ?? k.name;
      if (four) b.setAttribute('aria-label', named);
      set($('.c', b), `${icon(id)}${k.mirror ? `<span class="gs-seen">${markOf(`${k.mirror}${R.fight!.fx?.[k.who]?.facet ? 'd' : ''}`)}</span>` : ''}${fork ? signOf(fork.sign!, fork.fine) : ''}<b>${four ? named : COMMANDS[i]}<span class="cost" aria-label="기력 ${k.cost}">${price(k.cost, hero(cur).bound ? 1 : 0, mired, short1)}</span></b>${four ? '' : `<small>${named}</small>`}<span class="v">${short1 ? '<span class="w lacking">기력 부족</span>' : `${v.main}${rest && `<span class="r">${rest}</span>`}`}</span>`);
      flag(b, 'no', !can);
      b.setAttribute('aria-disabled', String(!can));
      if (court) flag(b, 'jd-marks', mark1?.who && mark1.who !== R.brand()!.next);
      if (star) flag(b, 'starry', can && R.lights(id));
      flag(b, 'on', pending?.id === id);
      flag(b, 'kept', keep?.id === id);
    });
    const all = Math.max(R.rules.cfg.energy, f.energy);
    // 끝보다 많은 때에 "5/4"로 적으면 잘못 센 것으로 보인다
    set($('b', energy), flow && f.energy > R.rules.cfg.energy ? String(f.energy) : `${f.energy}<i>/${R.rules.cfg.energy}</i>`);
    // 점은 수가 바뀔 때만 새로 만들고, 쓰고 찬 것은 클래스로 움직인다
    const dots = $('span', energy);
    const had = $$('.dot:not(.off)', dots).length;
    set(dots, dot().repeat(all));
    [...dots.children].forEach((el, i) => flag(el, 'off', i >= f.energy));
    if (refill) refilled([...dots.children], had);
    refill = false;
    flag(endBtn, 'due', !off && !busy && !duoReady() && !R.s.party.some((p) => canMove(p.id)));
    eager();
    const w = R.wind();
    energy.setAttribute('aria-label', `기력 ${f.energy}${w ? `, 지금 ${WINDS[w.now]}, 다음 ${WINDS[w.next]}` : ''}`);
    drawList();
    spikes();
    deals();
  }
  /** 기술의 비용: 남은 기력과 같은 점. 묶이거나 발이 빠져 더 드는 것은 빛깔이 다르고, 모자란 것은 붉다 */
  const price = (cost: number, bound: number, mired: number, lack: number) =>
    Array.from({ length: cost }, (_, i) => dot(i >= cost - lack ? 'lack' : i >= cost - mired ? 'sand' : i >= cost - mired - bound ? 'more' : '')).join('');
  /** 가리키거나 받을 사람을 고르는 중인 명령이 쓸 점이 깜빡인다 */
  let over1: HTMLElement | null = null;
  function eager() {
    if (flow) return;
    const at = pending && !pending.item ? skillsOf(cur).indexOf(pending.id) : over1 ? +over1.dataset.slot! : -1;
    const id = theirs || R.over ? undefined : skillsOf(cur)[at];
    const n = id && R.canUse(id) ? R.skill(id).cost : 0;
    const left = R.fight!.energy;
    [...$('span', energy).children].forEach((el, i) => flag(el, 'due', i < left && i >= left - n));
    cmds.forEach((b, i) => flag(b, 'eyed', n && i === at));
  }
  /** 새 차례: 남은 점이 스러지고 하나씩 다시 찬다 */
  let refill = false;
  function refilled(dots: Element[], had: number) {
    dots.forEach((el, i) => {
      if (el.classList.contains('off')) return;
      const at = 110 + i * Math.min(70, 280 / dots.length);
      const ms = at + 110;
      anim($('.full', el), [{ opacity: i < had ? 1 : 0, transform: 'none' }, { opacity: 0, transform: 'scale(.4)', offset: 90 / ms }, { opacity: 0, transform: 'scale(1.7)', offset: at / ms }, { opacity: 1, transform: 'none' }], ms);
    });
  }
  /** 쓴 점이 그 사람에게 날아가 사라진다. 판이 바뀌기 전에 부른다 */
  function spend(n: number, who: string) {
    if (!n) return;
    // 자리를 먼저 다 읽고 나서 놓는다
    const to = mateBox(who);
    const from = $$('.dot:not(.off)', energy).slice(-n).map(boxOf);
    const less = keep(`-${n}`, () => {
      const b = boxOf($('b', energy));
      return put(`${ink('splat', n)}<b class="num gold" style="font-size:30px">-${n}</b>`, b.x + b.w * 0.1, b.y - b.h * 0.06 - 34, 90, 90, n % 2 ? 6 : -4);
    });
    from.forEach((at, i) => {
      const e = keep(`dot${i}`, () => put(ink('dot', 0, '--c:var(--fire)'), at.h / 2, at.h / 2, at.h, at.h));
      const go = (k: number, up = 0) => `translate(${at.x - at.h / 2 + (to.x - at.x) * k}px, ${at.y - at.h / 2 + (to.y - at.y) * k - up}px)`;
      e.style.transform = go(0);
      anim(e, [{ transform: `${go(0)} scale(1.5)`, opacity: 1 }, { transform: `${go(0.3, 26)} scale(1.7)`, opacity: 1, offset: 0.4 }, { transform: `${go(1)} scale(.7)`, opacity: 1, offset: 0.92 }, { transform: `${go(1)} scale(.3)`, opacity: 0 }], 380 + i * 60);
    });
    blot(less, 620);
  }
  /** 얼굴 옆의 빛: 노린 적에게 이미 남긴 사람의 것은 어둡다 */
  function badges() {
    const on = theirs || R.over ? undefined : lights[foeNow()];
    mates.forEach((b, n) => flag($('.lamp', b), 'spent', on?.has(n)));
  }
  const mayTake = (id: string) => hero(id).hp > 0 && (!pending?.item || R.canItem(pending.id, id));
  function drawList() {
    pack.hidden = !list;
    if (!list) return;
    const bag = R.s.gifts;
    set(
      rows,
      `${R.items()
        .map((it, i) => {
          const can = !theirs && (it.heal ? R.up().some((p) => R.canItem(it.id, p.id)) : R.canItem(it.id));
          return `<button class="use ${can ? '' : 'no'}" data-item="${i}" aria-disabled="${!can}">${itemIcon(it.id)}<b>${it.name}</b><span class="w w-${it.heal ? 'heal' : 'energy'}">${it.heal ? `${GLYPH.heal}체력 ${it.heal}%` : `${dot()}기력 +${it.energy}`}</span><em>${R.left(it.id)}</em></button>`;
        })
        .join('')}${bag.length ? `<div class="held">${bag.map((g) => `<div>${giftIcon(g)}<b>${R.gift(g).name}</b><span>${R.gift(g).text}</span></div>`).join('')}</div>` : ''}`,
    );
  }
  /** 적의 할 일 하나를 다시 쓴다 */
  function drawPlan(i: number, sips?: ReturnType<typeof R.sips>) {
    const p = planOf(i);
    const [cls, html] = plan(i, p, sips);
    if (p.dataset.c !== cls) {
      p.dataset.c = cls;
      p.className = `plan ${cls}`;
    }
    set(p, html && `<span class="in-plan">${html}</span>`);
    if (flow && !lordly(i) && dodged[i] !== `${cls} ${html}`) {
      dodged[i] = `${cls} ${html}`;
      // 체력까지 다 그려야 적이 제자리에 선다: 한 번에 모아 그린 다음에 잰다
      if (!astray.size) queueMicrotask(() => {
        for (const n of astray) dodge(n);
        astray.clear();
      });
      astray.add(i);
    }
  }
  /** 좁은 화면에서 할 일이 오른쪽 위의 단추에 가리면 그 아래로 내린다. 할 일이 바뀌거나 화면의 크기가 달라진 때만 잰다 */
  const dodged: string[] = [];
  const astray = new Set<number>();
  function dodge(i: number) {
    const p = planOf(i);
    p.style.translate = '';
    const a = p.getBoundingClientRect();
    if (!a.width) return;
    // 낮은 화면에서 떠 있는 적의 할 일이 위로 넘치면 내려온다
    let down = Math.max(0, Math.ceil(2 - (a.top - root.host.getBoundingClientRect().top)));
    for (const c of root.host.parentElement!.querySelectorAll('.trip-corner > *')) {
      const b = c.getBoundingClientRect();
      if (b.width && b.left < a.right + 4 && b.right > a.left - 4 && b.top < a.bottom + down) down = Math.max(down, Math.round(b.bottom + 2 - a.top));
    }
    // 좁은 화면에서 옆의 할 일과 글자가 겹치면 한 줄 위로 비켜 선다. 위에 자리가 없으면 그대로 둔다. 안쪽(in-plan)은 튀어나오는 중이라 크기가 다르므로 바깥 상자로 잰다
    if (!down) {
      for (let j = 0; j < foes.length; j++) {
        const o = j !== i && !foes[j].classList.contains('down') && planOf(j).childElementCount && planOf(j).getBoundingClientRect();
        if (!o || !o.width || Math.min(o.right, a.right) - Math.max(o.left, a.left) < 12 || Math.min(o.bottom, a.bottom) - Math.max(o.top, a.top) < 6) continue;
        down = Math.min(down, Math.round(o.top - a.bottom) + 4);
      }
      const ceil = Math.max(0, ...[...root.host.parentElement!.querySelectorAll('.trip-corner > *')].map((c) => c.getBoundingClientRect()).filter((c) => c.width && c.left < a.right && c.right > a.left).map((c) => c.bottom));
      if (a.top + down < ceil) down = 0;
    }
    if (down) p.style.translate = `0 ${down}px`;
  }
  /** 적과 체력, 상태. 움직임을 다 보인 뒤에 맞춘다 */
  function bodies() {
    const f = R.fight!;
    const target = R.over ? null : flow ? mine : foeNow();
    const many = R.reach().length > 1;
    if (storm) {
      foresee();
      const b = R.over ? null : R.storm()?.bolt;
      omen = b ? { who: b.who, held: b.held } : null;
    }
    if (star) {
      foresee();
      drawSky();
    }
    if (caves || sea || court || manor || dune || !!heat || nest || (seven && !storm && !star)) foresee();
    drawPress();
    const sips = flow && manor ? R.sips() : null;
    foes.forEach((b, i) => {
      const e = f.foes[i];
      if (storm) {
        cells[i] = R.charge(i)?.n ?? 0;
        current(i);
        flag(b, 'soaked', e.wet && e.hp > 0);
      }
      if (prism) {
        lights[i] = new Set(theirs ? [] : R.glow(i)!.lit.map((id) => party.findIndex((p) => p.id === id)));
        shine(i);
        flag(b, 'veiled', e.veil && e.hp > 0);
        flag(b, 'whole', e.whole && e.hp > 0);
        flag(b, 'born', e.born && e.hp > 0);
        if (horned && i === chief) flag(b, 'charged', !e.broken && R.moveOf(e).t === 'big');
      }
      drawPlan(i, sips);
      flag(b, 'down', e.hp <= 0);
      flag(b, 'stun', e.broken && e.hp > 0);
      flag(b, 'under', e.under);
      flag(b, 'droop', e.droop);
      if (star) wind(i);
      if (caves) {
        cracks(i);
        const past = e.hp > 0 && !e.broken && !R.over && R.moveOf(e).t === 'echo';
        // 되풀이할 차례가 되면 같은 몸의 잔상이 한 번 지나가고 옅게 남는다
        if (past && !b.classList.contains('cv-repeats')) anim($('.cv-past', b), [{ transform: 'translateX(16%) scale(1.04)', opacity: 0, visibility: 'visible' }, { transform: 'translateX(-15%) scale(1.05)', opacity: 0.6, visibility: 'visible', offset: 0.6 }, { transform: 'translateX(-6%) scale(1.02)', opacity: 0.34, visibility: 'visible' }], 760);
        flag(b, 'cv-repeats', past);
      }
      flag(b, 'thorny', e.thorn && e.hp > 0);
      if (sky) pose(b, e.hp > 0 && e.air ? 'aloft' : e.hp > 0 && e.fell ? 'fell' : '', !!e.crust && e.hp > 0);
      if (nest) {
        flag(b, 'dr-open', scalesNow?.now === i);
        flag(b, 'dr-next', scalesNow?.next === i);
        flag(b, 'dr-angry', e.hp > 0 && e.rage);
        flag(planOf(i), 'dr-hot', e.rage && !e.broken && e.dmg > 0);
        flag(planOf(i), 'dr-chosen', target === i);
      }
      flag(b, 'aim', many && target === i);
      const base = bodyOf(i);
      if (lordly(i)) flag(base, 'aim', many && target === i);
      hpBar(base, e.hp, e.max, String(e.hp));
      set($('.tags', base), tags([['guard', e.shield], ['mark', e.mark ? '' : 0], ['burn', e.burn], ['weak', e.weak], ['up', e.up], ['thorn', e.thorn ?? 0], ['harden', e.crust ?? 0], ['wet', e.wet ?? 0]]));
    });
    mates.forEach((b, i) => {
      const h = R.s.party[i];
      const hit = R.over ? 0 : coming(h.id);
      b.setAttribute('aria-label', `${name(h.id)} ${h.hp}/${h.max}`);
      flag(b, 'dead', h.hp <= 0);
      if (h.bound && !b.dataset.tie) b.dataset.tie = f.foes.some((e) => WEAVERS.includes(e.kind)) ? 'web' : 'vine';
      flag(b, 'bound', h.bound);
      setMood($('.pt', b), low(h) ? 'sad' : '');
      hpBar(b, h.hp, h.max, String(h.hp));
      flag($('.hp', b), 'low', low(h));
      const inn = $('.in', b);
      set(inn, hit && h.hp > 0 ? `${dread(hit, h.hp)}<i class="less">−</i>${hit}` : '');
      flag(inn, 'fatal', hit >= h.hp);
      if (four) vowed.set(b, vowsOf(R, h.id));
      worn(b, h.shield, h.boost, h.poison ?? 0, f.cover === h.id, h.wet ?? 0);
    });
    marks?.sync(arrows);
    spikes();
    if (prism) badges();
    if (!sky && !prism && !storm && !star && !caves && !sea && !court && !manor && !dune && !heat && !nest) return;
    drawWind();
    deals();
    drawLines();
  }
  // ── 하늘: 별자리와 떨어지는 별 ──
  const [signEl, cometEl, dueEl, gloam] = star ? ['.sign', '.comet', '.omened-by', '.gloam'].map((q) => $(q, field)) : [];
  /** 화면에 보이는 별자리. 판은 먼저 끝까지 가 있으므로 사건을 따라 켠다 */
  let sign = '';
  let turnNo = 0;
  function drawSign(stars: readonly (keyof typeof SIGN_ACTS)[], lit: number, shine: number) {
    const key = stars.join();
    if (key !== sign) {
      sign = key;
      const xs = SIGN_X[stars.length] ?? [];
      const shapes = SIGN_Y[stars.length] ?? [[]];
      // 이어 하기에서도 같은 모양이 서게 차례의 수로 고른다
      turnNo = R.fight?.turn ?? 0;
      const ys = shapes[turnNo % shapes.length];
      const at = xs.map((x, i) => [x, ys[i] + 17] as const);
      signEl.innerHTML = `${at.slice(1).map(([x, y], i) => {
        const [x0, y0] = at[i];
        return `<i class="ln" style="left:${x0}px;top:${y0}px;width:${Math.hypot(x - x0, y - y0).toFixed(1)}px;rotate:${Math.atan2(y - y0, x - x0).toFixed(3)}rad"><i></i></i>`;
      }).join('')}${stars.map((a, i) => `<span class="st" style="left:${xs[i]}px;top:${ys[i]}px"><i class="sl">${GLYPH.unlit}${GLYPH.lit}</i><span class="do">${icon(SIGN_ACTS[a][1])}<b>${COMMANDS[SIGN_ACTS[a][0]]}</b></span>${flow ? '<span class="by"></span>' : ''}</span>`).join('')}<span class="beam" style="left:${(xs.at(-1) ?? 0) + 30}px;top:${(ys.at(-1) ?? 0) + 17}px">${GLYPH.needle}${shine}</span>`;
      signEl.setAttribute('aria-label', stars.map((a) => COMMANDS[SIGN_ACTS[a][0]]).join(', '));
    }
    $$('.st', signEl).forEach((s, i) => {
      flag(s, 'lit', i < lit);
      flag(s, 'next', i === lit);
    });
    $$('.ln', signEl).forEach((l, i) => flag(l, 'lit', i + 1 < lit));
    flag(signEl, 'full', stars.length > 0 && lit >= stars.length);
  }
  /** 떨어지는 별: 남은 차례가 적을수록 크고 꼬리가 길다. 다음에 떨어지면 하늘이 옅게 물든다 */
  function drawComet(c: { n: number; in: number } | null) {
    const was = cometEl.classList.contains('on');
    flag(cometEl, 'on', c);
    flag(cometEl, 'close', c && c.in <= 1);
    flag(gloam, 'on', c && c.in <= 1);
    flag(dueEl, 'on', c);
    if (!c) return;
    set(dueEl, `<b>−${tripMost(R.rules, R.s, c.n)}</b><span>${c.in}차례</span>`);
    hang(!was);
  }
  function drawSky() {
    const s = R.over ? null : R.sky();
    flag(signEl, 'on', s && s.stars.length && !theirs);
    if (s) drawSign(s.stars, s.lit, s.shine);
    if (flow) drawWoven();
    drawComet(s?.comet ?? null);
  }
  /** 눌러 둔 스킬이 켤 별마다 그 사람의 얼굴. 아직 아무도 맡지 않은 첫 별을 돌려준다 */
  function woven() {
    const s = theirs || R.over ? null : R.sky();
    if (!s || !flow) return null;
    const by: Record<number, string> = {};
    let at = s.lit;
    for (const id of flow.orders.ids) if (at < s.stars.length && R.act(id) === s.stars[at]) by[at++] = R.skill(id).who;
    return { by, next: s.stars[at] };
  }
  function drawWoven() {
    const w = woven();
    $$('.by', signEl).forEach((e, i) => set(e, w?.by[i] ? face(w.by[i]) : ''));
  }
  const starsAt = () => $$('.sl', signEl).map((e): [number, number] => {
    const { x, y } = boxOf(e);
    return [x, y];
  });
  /** 떨어지는 별의 머리 */
  const cometAt = (): [number, number] => {
    const b = boxOf(cometEl);
    return [b.x, b.y];
  };
  type Rect = readonly [number, number, number, number];
  /** 떨어지는 별이 비켜 갈 것: 오른쪽 위의 단추, 별자리, 할 일, 적의 몸. 활을 당긴 군주의 등 뒤는 망토의 어깨부터다 */
  function crowdOf(W: number): Rect[] {
    const o = field.getBoundingClientRect();
    const rect = (el: Element, x = 0, y = 0): Rect => {
      const r = el.getBoundingClientRect();
      return [r.left - o.left - x, r.top - o.top - y, r.right - o.left + x, r.bottom - o.top + y];
    };
    const list: Rect[] = [[W - 104, -40, W + 40, 54], rect(signEl, 4, 2)];
    foes.forEach((b, i) => {
      if (R.fight!.foes[i].hp <= 0) return;
      const [x0, y0, x1, y1] = rect($('.art', b));
      const up = (y1 - y0) * float(i);
      const w = x1 - x0;
      if (rider && i === chief) list.push([x0, y0, x0 + w * 0.55, y1], [x0 + w * 0.55, y0 + (y1 - y0) * 0.17, x1, y1]);
      else list.push([x0 + w * 0.06, y0 - up, x1 - w * 0.06, y1 - up]);
      const p = planOf(i);
      if (p.childElementCount) list.push(rect(p, 18, p.classList.contains('big') ? 24 : 18));
    });
    if (boss) list.push(rect($('.lordbar'), 20, 10));
    return list;
  }
  /** 별이 걸릴 빈 하늘을 고른다: 머리와 왼쪽의 숫자가 아무것에도 가리지 않는 곳 가운데 오른쪽 위. 지금 자리가 비어 있으면 그대로 둔다 */
  let hung: [number, number] | null = null;
  function hang(anew = false) {
    const W = field.clientWidth;
    const H = field.clientHeight;
    const cs = parseFloat(getComputedStyle(cometEl).getPropertyValue('--cs'));
    const r = cs * 0.2;
    const [lw, lh] = [dueEl.offsetWidth, dueEl.offsetHeight];
    const block = crowdOf(W);
    const gap = (x: number, y: number) => {
      let m = 40;
      for (const [x0, y0, x1, y1] of block) {
        m = Math.min(m, Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(y0 - y, 0, y - y1)) - r);
        const lx = x - r - 8;
        m = Math.min(m, Math.max(x0 - lx, lx - lw - x1, y0 - y - lh / 2, y - lh / 2 - y1));
      }
      return m;
    };
    if (!anew && hung && gap(...hung) >= 0) return;
    let best = -Infinity;
    for (let x = W - r - 14; x > W * 0.3; x -= 8)
      for (let y = r + 60; y < H * 0.5; y += 6) {
        const n = Math.min(gap(x, y), 14) * 4 - (Math.abs(x - (W - cs * 0.62)) / W) * 80 - (y / H) * 20;
        if (n > best) {
          best = n;
          hung = [x, y];
        }
      }
    const [x, y] = hung!;
    cometEl.style.left = `${Math.round(x)}px`;
    cometEl.style.top = `${Math.round(y)}px`;
    dueEl.style.left = `${Math.round(x - r - 8 - lw)}px`;
    dueEl.style.top = `${Math.round(y - lh / 2)}px`;
  }
  /** 별자리가 하나씩 떠오르고 줄이 이어진다 */
  function rises() {
    cue('trip_sign');
    flag(signEl, 'on', true);
    $$('.st', signEl).forEach((s, i) => anim(s, [{ opacity: 0, transform: 'translateX(-50%) scale(.3)' }, { opacity: 0, transform: 'translateX(-50%) scale(.3)', offset: (i * 0.22) || 0.01 }, { opacity: 1, transform: 'translateX(-50%) scale(1.12)', offset: i * 0.22 + 0.3 }, { transform: 'translateX(-50%)' }], 620));
    $$('.ln', signEl).forEach((l, i) => anim(l, [{ transform: 'scaleX(0)' }, { transform: 'scaleX(0)', offset: i * 0.22 + 0.2 }, { transform: 'none', offset: i * 0.22 + 0.5 }, STILL], 620));
  }
  /** 되감기가 걸린 적: 몸 뒤의 고리와 체력 줄의 돌아갈 자리. 활을 당긴 군주는 할 일마다 옆구리의 빛이 다르다 */
  function wind(i: number) {
    const e = R.fight!.foes[i];
    const on = !R.over && e.hp > 0;
    const r = on ? R.rewinds().find((x) => x.i === i) : undefined;
    const m = on && !e.broken ? R.moveOf(e) : null;
    flag(foes[i], 'winding', r || (m?.t === 'rewind' && !m.ally));
    const a = $('.again', bodyOf(i));
    a.style.setProperty('--v', String(r ? r.to / e.max : 0));
    flag(a, 'on', r);
    if (rider && i === chief) foes[i].dataset.glow = m?.t ?? '';
  }
  /** 몸 둘레를 도는 빛. 다 모여 터진 뒤에는 없다 */
  function shine(i: number) {
    const g = R.glow(i)!;
    const on = alive(i) && lights[i].size < g.lit.length + g.need.length ? lights[i] : null;
    [...$('.orbs', foes[i]).children].forEach((o, n) => flag(o, 'on', on?.has(n)));
  }
  /** 찬 만큼 몸에 흐르는 전기와 등의 빛 */
  function current(i: number) {
    const c = R.charge(i);
    if (!c) return;
    const k = alive(i) ? cells[i] / c.max : 0;
    $$('.ar', foes[i]).forEach((a, n) => flag(a, 'on', n < Math.ceil(k * ARCS)));
    flag(foes[i], 'brim', k >= 1);
    $$('.lamplet', foes[i]).forEach((l, n) => flag(l, 'on', n < cells[i]));
  }
  /** 몸의 모습: 떠 있음, 떨어져 있음, 땅에 섬. 껍질은 따로다 */
  function pose(b: HTMLElement, how: 'aloft' | 'fell' | '', crust = b.classList.contains('crusted')) {
    flag(b, 'aloft', how === 'aloft');
    flag(b, 'fell', how === 'fell');
    flag(b, 'crusted', crust);
  }
  /** 얼굴 칸의 상태. 움직임 가운데 독과 힘 빠짐이 바뀌면 그것만 고쳐 다시 그린다(wear) */
  const wearing = new WeakMap<Element, [number, number, number, boolean, number]>();
  const vowed = new WeakMap<Element, [string, number | string][]>();
  function worn(b: Element, shield: number, boost: number, poison: number, cover: boolean, wet: number) {
    wearing.set(b, [shield, boost, poison, cover, wet]);
    const vows = vowed.get(b) ?? [];
    if (storm) flag(b, 'soaked', wet);
    set($('.tags', b), tags([['guard', shield], ['boost', boost > 0 ? `+${boost}` : 0], ['sap', boost < 0 ? `−${-boost}` : 0], ['poison', poison], ['cover', cover ? '' : 0], ['wet', wet], ...vows]));
  }
  function wear(b: Element, to: { boost?: number; poison?: number; wet?: number }) {
    const [shield, boost, poison, cover, wet] = wearing.get(b)!;
    worn(b, shield, to.boost ?? boost, to.poison ?? poison, cover, to.wet ?? wet);
  }
  const planOf = (i: number) => (lordly(i) ? $('.fight > .plan') : $('.plan', foes[i]));
  const hpBar = (el: HTMLElement, v: number, max: number, text: string) => {
    $('.hp', el).style.setProperty('--v', String(v / max));
    $('.hp em', el).textContent = text;
  };
  const draw = () => {
    bodies();
    board();
  };

  function selectTarget() {
    bodies();
    if (nest) board();
  }

  /** 떠 있는 적이 들린 높이(px) */
  const lifts: number[] = [];
  /** 엎드린 몸의 너비, 높이, 옆으로 민 거리 */
  const lows: [number, number, number][] = [];
  /** 적의 크기와 자리. 군주는 화면을 거의 다 쓰고, 강적은 들판 몬스터의 1.4배쯤이다. 그림의 본디 크기를 넘지 않는다 */
  /** 서 있는 적들. 쓰러져도 남은 적은 자리를 지키고, 갈라질 때만 다시 선다(겹빛이 있는 판만) */
  let seats = f0.foes.map((_, i) => i).filter((i) => alive(i));
  function size() {
    // 적과 할 일이 새 자리에 선 다음에 획을 다시 잇는다
    if (court) queueMicrotask(drawLines);
    if (room) {
      const w = Math.max(back.clientWidth, back.clientHeight * 1.5);
      room.style.cssText = `width:${Math.ceil(w)}px;height:${Math.ceil(w / 1.5)}px`;
    }
    restock();
    vfx?.size(app.clientWidth, app.clientHeight);
    const W = app.clientWidth;
    const all = app.clientHeight;
    const H = field.clientHeight;
    const tall = W < 700;
    const art = f0.foes.map((e) => Art.foes[e.kind] ?? [1, 1, 1]);
    const hudH = all - H;
    const place = (i: number, h: number, x: number, lift: number) => {
      const b = foes[i];
      const a = $('.art', b);
      const wide = (h * art[i][0]) / art[i][1];
      if (nest) {
        b.style.setProperty('--dr-x', `${Math.round(W * x)}px`);
        b.style.setProperty('--scale-size', `${Math.round(Math.max(36, Math.min(h * 0.25, lordly(i) ? 88 : 64)))}px`);
      }
      a.style.height = `${Math.round(h)}px`;
      a.style.width = `${Math.round(wide)}px`;
      b.style.left = `${Math.round(W * x - wide / 2)}px`;
      b.style.bottom = `${Math.round(lift)}px`;
      const { kind } = f0.foes[i];
      if (wets0[i]) {
        b.style.setProperty('--pool', `${Math.round(wide * 0.25)}px`);
        b.style.setProperty('--bow', `${Math.round(wide * 0.06)}px`);
        b.style.setProperty('--wade', `${Math.round(h * 0.05)}px`);
        b.style.setProperty('--dip', `${Math.round(h * (1 - (Art.peek[kind] ?? 0.3)))}px`);
      } else if (Art.hover[kind]) b.style.setProperty('--fly', `${Math.round(h * -Art.hover[kind])}px`);
      if (sky) {
        lifts[i] = Math.round(h * liftOf(i));
        b.style.setProperty('--fly', `${-lifts[i]}px`);
        b.style.setProperty('--tall', `${Math.round(h)}px`);
        const flat = Art.prone[kind];
        if (flat) {
          // 엎드린 몸은 옆으로 길다: 화면 밖으로 나가는 만큼 안으로 민다
          const w = Math.min(wide * flat[2], W * 0.97);
          const low = (w * flat[1]) / flat[0];
          const slide = Math.max(w / 2 + 6 - W * x, Math.min(0, W - 6 - w / 2 - W * x));
          lows[i] = [w, low, slide];
          b.style.setProperty('--wide', `${Math.round(w)}px`);
          b.style.setProperty('--low', `${Math.round(low)}px`);
          b.style.setProperty('--slide', `${Math.round(slide)}px`);
        }
      }
      if (prism) {
        b.style.setProperty('--rx', `${Math.round(Math.min(wide * 0.52, W * 0.3))}px`);
        b.style.setProperty('--ry', `${Math.round(h * 0.15)}px`);
        b.style.setProperty('--pane', `${Math.round(Math.max(h, wide * 0.72) * 0.6)}px`);
      }
      if (barbs) b.style.setProperty('--thorns', `${Math.round(Math.max(h, wide) * 1.24)}px`);
    };
    if (boss && horned) {
      // 뿔 끝부터 갈기까지 화면 안에 들고, 좁은 화면에서는 꼬리만 밖으로 나간다. 할 일은 꼬리 위의 빈 곳에
      const low1 = all < 500;
      const [aw, ah] = art[chief];
      const top0 = low1 ? 26 : tall ? 172 : 92;
      const foot = low1 ? 12 : 40;
      const h = Math.min(ah, H - top0 - foot, ((tall ? 0.985 / horned.keep : 0.96) * W * ah) / aw);
      const wide = (h * aw) / ah;
      place(chief, h, tall ? (3 + wide / 2) / W : low1 ? 0.6 : 0.5, foot + Math.max(0, H - top0 - foot - h) * (tall ? 0.42 : 0.3));
      const p = planOf(chief);
      p.style.left = tall || low1 ? '' : `${Math.round(Math.min(W - 112, W * 0.5 + wide * 0.4))}px`;
      p.style.top = tall || low1 ? '' : `${Math.round(top0 + 4)}px`;
      return;
    }
    if (boss && rider) {
      // 활과 머리, 옆구리의 별까지 화면 안에 들고, 좁은 화면에서는 뒷몸과 꼬리만 밖으로 나간다. 할 일은 활 위의 빈 하늘에
      const low1 = all < 500;
      const [aw, ah] = art[chief];
      // 챕터의 휴대폰에서는 별자리가 군주의 할 일보다 한 줄 위에 있어 그만큼 낮게 선다
      const top0 = low1 ? 14 : tall ? (flow ? 196 : 176) : 92;
      const foot = low1 ? 12 : tall && flow ? 26 : 40;
      const h = Math.min(ah, H - top0 - foot, ((tall ? 1.3 : 0.98) * W * ah) / aw);
      const wide = (h * aw) / ah;
      place(chief, h, tall ? (wide / 2 - 2) / W : low1 ? 0.6 : 0.5, foot + Math.max(0, H - top0 - foot - h) * (tall ? 0.4 : 0.2));
      const p = planOf(chief);
      p.style.left = tall || low1 ? '' : `${Math.round(Math.max(96, W * 0.5 - wide * 0.4))}px`;
      p.style.top = tall || low1 ? '' : '112px';
      return;
    }
    if (boss && tusked) {
      // 머리와 두 엄니, 든 발까지 화면 안에 들고, 좁은 화면에서는 뒷몸만 밖으로 나간다. 할 일은 등 위의 빈 곳에
      const low1 = all < 500;
      const [aw, ah] = art[chief];
      const top0 = low1 ? 14 : tall ? 178 : 86;
      const foot = low1 ? 12 : 34;
      const h = Math.min(ah, H - top0 - foot, ((tall ? 1.52 : 0.98) * W * ah) / aw);
      const wide = (h * aw) / ah;
      place(chief, h, tall ? (wide / 2 + 4) / W : low1 ? 0.6 : 0.5, foot + Math.max(0, H - top0 - foot - h) * (tall ? 0.3 : 0.2));
      const p = planOf(chief);
      p.style.left = tall || low1 ? '' : `${Math.round(Math.min(W - 118, W * 0.5 + wide * 0.36))}px`;
      p.style.top = tall || low1 ? '' : '70px';
      return;
    }
    if (boss && armed) {
      // 두 눈과 부리가 늘 화면 안에 들고, 좁은 화면에서는 바깥쪽 다리가 좌우 끝을 넘어간다. 할 일은 돛대와 머리 사이의 빈 곳 위에
      const low1 = all < 500;
      const [aw, ah] = art[chief];
      const top0 = low1 ? 12 : tall ? 174 : 78;
      const foot = low1 ? 4 : tall ? 10 : 16;
      const h = Math.min(ah, H - top0 - foot, ((tall ? 1.6 : 1) * W * ah) / aw);
      const wide = (h * aw) / ah;
      place(chief, h, low1 ? 0.55 : tall ? 0.49 : 0.5, foot + Math.max(0, H - top0 - foot - h) * (tall ? 0.36 : 0.2));
      field.style.setProperty('--far', `${Math.round(Math.max(0, W - wide))}px`);
      flag(field, 'ab-wide', W - wide > 60);
      const p = planOf(chief);
      p.style.left = tall || low1 ? '' : `${Math.round(Math.min(W - 118, W * 0.5 + wide * 0.36))}px`;
      p.style.top = tall || low1 ? '' : '66px';
      return;
    }
    if (boss && lastLands) {
      // 날개와 옷자락까지 화면 안에 두고, 휴대폰에서는 이름과 할 일 아래에 선다.
      const low = all < 500;
      const [aw, ah] = art[chief];
      const top = low ? 22 : tall ? (manor ? 206 : 178) : 80;
      const foot = (low ? 12 : 24) + (heat ? (low ? 32 : 42) : 0);
      const h = Math.min(ah, H - top - foot, (W * 0.975 * ah) / aw);
      const width = (h * aw) / ah;
      place(chief, h, 0.5, foot + Math.max(0, H - top - foot - h) * 0.45);
      const p = planOf(chief);
      p.style.left = tall || low ? '' : `${Math.round(Math.min(W - 124, W * 0.5 + width * 0.4))}px`;
      p.style.top = tall || low ? '' : '66px';
      return;
    }
    if (boss && nest) {
      const low = all < 500;
      const [aw, ah] = art[chief];
      const h = Math.min(ah, H - (low ? 16 : tall ? 155 : 50), W * (tall ? 1.92 : 1.22) * ah / aw);
      place(chief, h, tall ? 0.57 : 0.53, Math.max(4, (H - h) * 0.1));
      const plan = planOf(chief);
      plan.style.left = low || tall ? '' : `${W * 0.79}px`;
      plan.style.top = low || tall ? '' : '70px';
      return;
    }
    if (boss && (court || manor || dune || !!heat) && Art.seated[f0.foes[chief].kind]) {
      // 얼굴과 판결봉이 늘 화면 안에 들고, 좁은 화면에서는 뒤에 쌓인 장부만 좌우 끝을 넘어간다
      const low1 = all < 500;
      const [aw, ah] = art[chief];
      const [a, b] = Art.seated[f0.foes[chief].kind];
      const top0 = low1 ? 10 : tall ? (heat ? 124 : 168) : 74;
      const foot = low1 ? 2 : tall ? 8 : 12;
      const h = Math.min(ah, H - top0 - foot, (((tall ? 0.97 : 0.98) * W) / ((tall ? b - a : 100) / 100)) * (ah / aw));
      const wide = (h * aw) / ah;
      const mid = wide <= W ? (low1 ? 0.56 : 0.5) : 0.5 + ((50 - (a + b) / 2) / 100) * (wide / W);
      place(chief, h, mid, foot + Math.max(0, H - top0 - foot - h) * (tall ? 0.34 : 0.2));
      const p = planOf(chief);
      p.style.left = tall || low1 ? '' : `${Math.round(Math.min(W - 118, W * 0.5 + wide * 0.36))}px`;
      p.style.top = tall || low1 ? '' : '66px';
      return;
    }
    if (boss && spined) {
      // 날개와 꼬리 끝까지 화면 안에 들고, 좁은 화면에서는 날개 끝만 조금 걸친다. 이름과 할 일 아래의 하늘에 떠 있다
      const low1 = all < 500;
      const [aw, ah] = art[chief];
      const top0 = low1 ? 24 : tall ? 178 : 96;
      const foot = low1 ? 10 : 40;
      const h = Math.min(ah, (H - top0 - foot) / (1 + spined.lift), ((tall ? 1.16 : 0.97) * W * ah) / aw);
      place(chief, h, tall ? 0.53 : low1 ? 0.58 : 0.5, foot + h * spined.lift + Math.max(0, H - top0 - foot - h * (1 + spined.lift)) * (tall ? 0.5 : 0.3));
      const p = planOf(chief);
      p.style.left = tall || low1 ? '' : `${Math.round(Math.min(W - 150, W * 0.5 + (h * aw) / ah * 0.32))}px`;
      p.style.top = tall || low1 ? '' : '66px';
      return;
    }
    if (boss) {
      const low1 = all < 500;
      const many = !!kindOf(chief).heads;
      const [aw, ah] = art[chief];
      // 날개를 편 군주: 날개 끝이 화면 안에 들고, 이름과 할 일 아래에 떠 있다
      if (sky && aw > ah) {
        const top0 = low1 ? 30 : tall ? 176 : 96;
        const foot = low1 ? 14 : 46;
        const h = Math.min(ah, (H - top0 - foot) / (1 + liftOf(chief)), ((tall ? 0.985 : 0.96) * W * ah) / aw);
        place(chief, h, 0.5, low1 ? foot : Math.max(foot, (H - top0 - h * (1 + liftOf(chief))) * (tall ? 0.42 : 0.3)));
        const p = planOf(chief);
        p.style.left = tall || low1 ? '' : `${Math.round(Math.max(74, W * 0.5 - (h * aw) / ah / 2 + 10))}px`;
        p.style.top = tall || low1 ? '' : '112px';
        return;
      }
      const head = low1 ? 8 : tall ? (many ? 98 : 84) : 22;
      const sink = low1 ? 14 : 44;
      const h = Math.min(ah, all - hudH - head + sink, ((tall ? 1.04 : 0.8) * W * ah) / aw);
      place(chief, h, tall ? (many ? 0.545 : 0.52) : 0.56, -sink);
      // 할 일은 얼굴과 뿔을 비켜 머리 왼쪽에. 좁거나 낮은 화면에서는 이름 아래(style.css)
      const p = planOf(chief);
      // 머리가 여럿이면 옆으로 뻗은 머리를 더 비켜 둔다
      p.style.left = tall || low1 ? '' : `${Math.round(Math.max(120, W * 0.56 - (h * aw) / ah / 2 - (many ? 110 : 0)))}px`;
      p.style.top = tall || low1 ? '' : `${Math.round(head + h * 0.2)}px`;
      // 부하는 군주의 양옆 발치에, 군주보다 앞에 선다
      const kin = f0.foes.map((_, i) => i).filter((i) => i !== chief);
      kin.forEach((i, n) => {
        const hk = Math.min(art[i][1], H * (low1 ? 0.36 : tall ? 0.21 : 0.29), (W * 0.3 * art[i][1]) / art[i][0]);
        place(i, hk, (tall ? [0.17, 0.84] : low1 ? [0.36, 0.76] : W < 1000 ? [0.15, 0.89] : [0.29, 0.83])[n % 2], low1 ? 38 : 62);
        $('.art', foes[i]).style.zIndex = '8';
      });
      return;
    }
    // 별자리가 뜨는 하늘 한 줄은 비워 둔다
    if (star) {
      // 큰 일격과 되감기의 할 일은 두 줄이라 별자리와 닿지 않게 더 비운다
      const deep = f0.foes.some((_, i) => kindOf(i).moves.some((m) => m.t === 'big' || (m.t === 'rewind' && !m.ally)));
      return stand(W, H - (all < 500 ? 48 : tall ? 74 : 62) - (deep && all >= 500 ? (tall ? 12 : 28) : 0), tall, all < 500, art, place);
    }
    if (lastLands) {
      // 체력 줄과 스킬 칸 사이에 설명 한 줄과 열기의 금이 들어갈 자리를 남긴다.
      const gap = (tall ? 58 : all < 500 ? 18 : 44) + (heat ? (all < 500 || tall ? 32 : 42) : 0);
      return stand(W, H - gap, tall, all < 500, art, (i, h, x, lift) => place(i, h, x, lift + gap));
    }
    if (prism || storm || caves || sea || court || manor || dune || !!heat || nest) return stand(W, H, tall, all < 500, art, place);
    const n = elite ? 2 : f0.foes.length;
    const [mw, mh] = (tall ? TALL_ROOM : WIDE_ROOM)[n - 1];
    const fits = (i: number, a = mw, b = mh) => Math.min((a * W * art[i][1]) / art[i][0], (b * H) / (1 + liftOf(i)), art[i][1]);
    const u = Math.min(520, ...art.map((a, i) => fits(i) / a[2]));
    // 넓은 화면에서도 무리가 흩어지지 않게 가운데로 모은다
    const near = Math.min(1, (u * 2.7) / W);
    const order = elite ? [0, 1] : f0.foes.map((_, i) => i).sort((a, b) => art[b][2] - art[a][2]);
    const spots = elite ? (f0.foes.length > 1 ? (tall ? [[0.45, 0.3], [0.79, 0.01]] : [[0.4, 0.02], [0.82, 0.1]]) : [[tall ? 0.5 : 0.48, 0.04]]) : (tall ? TALL_SPOTS : WIDE_SPOTS)[n - 1];
    // 이름 아래에 가시나 껍질의 수치가 설 자리
    const spare = (elite && barbs) || f0.foes.some((_, i) => kindOf(i).crust) ? 20 : 0;
    f0.foes.forEach((_, i) => {
      const h = u * art[i][2];
      const at = order.indexOf(i);
      // 낮은 화면에서는 단추가 하나 더 있는 만큼 왼쪽으로 비킨다
      const x = 0.5 + (spots[at][0] - 0.5) * near - (headroom && all <= 500 ? 0.07 : 0);
      const lift = spots[at][1];
      const big = elite && !i ? Math.min(h * 1.4, fits(i, tall ? 0.94 : 0.62, tall ? 0.66 : 0.74), (H - (headroom && all > 500 ? (tall ? 240 : 156) : wild ? 114 : 96) - spare - (sky ? 34 : 0)) / (1 + liftOf(i))) : h;
      // 할 일 표시가 오른쪽 위 단추와 겹치지 않게
      place(i, big, x, Math.max(60 + spare, Math.min(lift * H + 60 + spare, H - big * (1 + (wood ? (Art.hover[f0.foes[i].kind] ?? 0) : liftOf(i))) - (liftOf(i) ? 30 : 0) - (x > 0.55 ? (tall ? 168 : 112) : tall ? 112 : 104))));
      // 겹쳐도 이름과 할 일은 모든 몸 위에 보인다(.plan, .base의 z-index): 앞뒤는 몸에만 준다
      $('.art', foes[i]).style.zIndex = String(10 - Math.round(lift * 10));
      // 물띠는 제 몸 바로 앞이라 앞에 선 적은 덮지 않는다
      if (wets0[i]) $('.shore', foes[i]).style.zIndex = $('.art', foes[i]).style.zIndex;
    });
    // 낮은 화면에서 나는 적들이 같은 높이에 모이면 몸은 그대로 두고 이름과 체력만 벌린다.
    if (sky && foes.length > 1) {
      const labels = foes.map((b) => ({
        base: $('.base', b),
        x: parseFloat(b.style.left) + parseFloat($('.art', b).style.width) / 2,
        y: parseFloat(b.style.bottom),
      })).sort((a, b) => a.x - b.x);
      const gap = Math.min(W / labels.length, tall ? 148 : 140);
      const tight = (tall || all <= 500) && labels.some((a, i) => i > 0 && a.x - labels[i - 1].x < gap && Math.abs(a.y - labels[i - 1].y) < 48);
      const half = (gap * labels.length) / 2;
      const mid = Math.max(half, Math.min(W - half, (labels[0].x + labels[labels.length - 1].x) / 2));
      labels.forEach(({ base, x }, i) => {
        base.style.marginLeft = tight ? `${Math.round(mid - half + gap * (i + 0.5) - x)}px` : '';
        base.style.maxWidth = tight ? `${Math.floor(gap) - 8}px` : '';
        $('b', base).style.fontSize = tight && gap < 116 ? '17px' : '';
      });
    }
    // 좁은 화면에서 둘이 함께 엎드리면 뒤의 이름이 앞의 몸에 묻힌다: 뒤의 몸은 떠 있던 발 높이까지만 올려 눕힌다
    const z = (i: number) => +$('.art', foes[i]).style.zIndex;
    foes.forEach((b, i) => {
      const y = parseFloat(b.style.bottom);
      const hide = lows.reduce((m, l, k) => (l && (z(k) - z(i) || k - i) > 0 ? Math.max(m, parseFloat(foes[k].style.bottom) + l[1] + 48 - y) : m), 0);
      if (tall && lows[i]) b.style.setProperty('--hike', `${Math.round(Math.max(0, Math.min(hide, lifts[i])))}px`);
      else b.style.removeProperty('--hike');
    });
  }

  /** 낙뢰가 치는 판에서 떠 있는 적이 들린 높이(그림 높이의 비율) */
  const float = (i: number) => (storm || star || caves || sea || court || manor || dune || !!heat || nest ? (Art.hover[f0.foes[i].kind] ?? 0) : 0);
  /** 겹빛이 있는 판과 낙뢰가 치는 판의 무리(셋까지는 다른 곳과 같은 자리, 갈라져 넷이 되면 넷의 자리) */
  function stand(W: number, H: number, tall: boolean, low1: boolean, art: (readonly number[])[], place: (i: number, h: number, x: number, lift: number) => void) {
    const n = Math.max(1, seats.length);
    const order = [...seats].sort((a, b) => art[b][2] - art[a][2] || a - b);
    flag($('.fight'), 'crowd', n === 4);
    const seat = (i: number, h: number, x: number, lift: number) => {
      // 넷이면 끝에 선 몸도 화면 안에 다 든다
      const edge = n === 4 ? ((h * art[i][0]) / art[i][1] / 2 + 4) / W : 0;
      place(i, h, edge ? Math.max(edge, Math.min(1 - edge, x)) : x, lift);
      $('.art', foes[i]).style.zIndex = String(10 - Math.round((lift / H) * 10));
    };
    foes.forEach((b, i) => !seats.includes(i) && !b.style.left && place(i, H * 0.3, 0.5, 60));
    const fits = (i: number, a: number, b: number) => Math.min((a * W * art[i][1]) / art[i][0], (b * H) / (1 + float(i)), art[i][1], (low1 ? H - 118 : H) / (1 + float(i)));
    if (n === 4 && tall) {
      const { plan: up, base, corner } = TALL_FOUR;
      const floor = 56;
      // 오른쪽 줄이 단추 아래에 들어가는 만큼이 한 몸의 높이다
      const most = (H - floor - up * 2 - base - corner) / 2;
      const u = Math.min(...order.map((i) => Math.min(most, fits(i, 0.52, 1)) / art[i][2]));
      const h = (i: number) => u * art[i][2];
      const [a, b, c, d] = order;
      const rest = H - 16 - up * 2 - base - floor - h(a) - h(c);
      seat(c, h(c), 0.265, floor + Math.min(14, rest * 0.3));
      seat(d, h(d), 0.735, floor);
      seat(a, h(a), 0.265, floor + h(c) + up + base + Math.min(40, rest * 0.85));
      seat(b, h(b), 0.735, floor + h(d) + up + base);
      return;
    }
    if ((dune || heat || nest || lastLands) && tall && (n === 2 || n === 3)) {
      // 두 줄로 엇갈려 서서, 앞에 선 적의 할 일이 뒤에 선 적의 몸에 얹히지 않는다
      const floor = 60;
      const head = lastLands ? (manor ? 138 : 114) : 102;
      const tier = 112;
      const [a, b, c] = order;
      const tallest = (i: number) => art[i][2] * (1 + float(i));
      let u = Math.min(520, ...order.map((i) => fits(i, lastLands ? 0.5 : n === 2 ? 0.68 : 0.56, n === 2 ? 0.43 : 0.36) / art[i][2]));
      if (n === 3) u = Math.min(u, (H - floor - head - tier) / (tallest(a) + tallest(c)));
      const h = (i: number) => u * art[i][2];
      const side = (i: number, right: boolean) => {
        const radius = (h(i) * art[i][0]) / art[i][1] / 2;
        const half = (lastLands ? Math.max(Math.min(94, W * 0.26), radius + 5) : Math.max(84, radius - 8)) / W;
        return right ? 1 - half : half;
      };
      const top = (i: number) => H - head - u * tallest(i);
      seat(a, h(a), side(a, false), top(a));
      if (n === 2) return seat(b, h(b), side(b, true), floor);
      seat(b, h(b), side(b, true), floor + (top(b) - floor) * 0.5);
      return seat(c, h(c), side(c, false), floor);
    }
    const lone = elite && n === 1;
    const [mw, mh] = n === 4 ? [0.29, low1 ? 0.46 : 0.45] : (tall ? TALL_ROOM : WIDE_ROOM)[lone ? 1 : n - 1];
    const u = Math.min(520, ...order.map((i) => fits(i, mw, mh) / art[i][2]));
    // 가로가 넓고 낮아도 이름과 체력, 할 일이 몸과 함께 가운데로 몰리지 않는다.
    const pair = lastLands && n === 2;
    const near = Math.min(1, Math.max(pair ? 800 : 0, u * (n === 4 ? (low1 ? 4.6 : 3.9) : 2.7)) / W);
    // 수압의 줄이 걸린 왼쪽 위는 조금 더 비운다
    const hung = (x: number) => (sea && x < 0.55 ? (low1 ? 0 : tall ? (lone ? 78 : 62) : 36) : 0);
    const spots = n === 4 ? WIDE_FOUR : (tall ? TALL_SPOTS : WIDE_SPOTS)[n - 1];
    order.forEach((i, at) => {
      // 낮은 화면에서는 오른쪽 위의 그만두기 왼편까지가 두 할 일이 설 자리다.
      const x = pair && low1 ? (at ? 0.54 : 0.28) : 0.5 + (spots[at][0] - 0.5) * near;
      const h = lone ? Math.min(u * art[i][2] * 1.4, fits(i, tall ? 0.94 : 0.62, tall ? 0.66 : 0.74), sea && tall ? (H - 252) / (1 + float(i)) : H - (low1 ? 118 : 142)) : u * art[i][2];
      // 할 일 아래에 빛이 모이는 칸이 한 줄 더 있다
      seat(i, h, x, Math.max(60, Math.min(spots[at][1] * H + 60, H - h * (1 + float(i)) - (x > 0.55 ? (tall ? 168 : 118) : low1 ? 56 : 112) - hung(x))));
    });
  }

  // ── 누르기 ──
  /** 명령 하나(0 공격, 1 스킬, 2 방어, 3 아이템) */
  function press(slot: number) {
    if (R.over || theirs || (slot >= slots && !four) || (slot === ITEMS && !plain)) return;
    const now = performance.now();
    if (slot === last.slot && now - last.t < TWICE_MS) return;
    last = { slot, t: now };
    tied = false;
    if (slot === ITEMS) {
      if (pending?.item) return submit(pending);
      pending = null;
      list = !list;
      play1('trip_pick');
      return board();
    }
    list = false;
    const id = deedsOf(cur)[slot];
    if (id) offer(id);
  }
  /** 고른 기술을 낸다. 아군에게 쓰는 것은 받을 사람을 먼저 고른다 */
  function offer(id: string) {
    list = false;
    tied = false;
    if (!R.canUse(id)) {
      pending = null;
      play1('deny');
      const b = cmds[skillsOf(cur).indexOf(id)];
      if (b) timed($('.wet', b), [STILL, ...[-7, 6, -4, 3].map((x) => ({ transform: `translateX(${x}px)` })), STILL], 260);
      return board();
    }
    if (R.skill(id).to !== 'ally') return submit({ id });
    if (pending?.id === id) return submit(pending);
    pending = { id, at: aimAlly(R, id) };
    play1('trip_pick');
    board();
  }
  function useItem(i: number) {
    const it = R.items()[i];
    if (!it || theirs) return;
    const who = it.heal ? aimHurt(R) : undefined;
    if (!R.canItem(it.id, who)) return play1('deny');
    list = false;
    if (!who) return submit({ id: it.id, item: true });
    pending = { id: it.id, item: true, at: who };
    play1('trip_pick');
    board();
  }
  let chosen = 0;
  function choose(id: string) {
    if (flow) {
      if (dune && mates.find((m) => m.dataset.hero === id)!.classList.contains('bn-stir')) {
        const skill = boot(id);
        return skill ? order(skill) : drawSand();
      }
      if (full(id)) order(specialOf(R, id)!);
      return;
    }
    if (theirs || hero(id).hp <= 0) return;
    if (pending) {
      if (mayTake(id)) submit({ ...pending, at: id });
      return;
    }
    tied = false;
    // 다 찬 얼굴: 고른 사람의 얼굴을 다시 누르면 필살기
    if (id === cur && ready(id) && performance.now() - chosen > TWICE_MS) return offer(specialOf(R, id)!);
    list = false;
    if (id !== cur) chosen = performance.now();
    cur = id;
    play1('trip_pick');
    board();
  }
  screen.addEventListener(
    'pointerdown',
    (e) => {
      early = theirs;
      const at = e.target as Element;
      let foe = foeAtPoint(at);
      // 몸이 겹친 자리에서는 누른 곳에서 몸 가운데가 가장 가까운 적을 고른다
      if (lastLands && at.closest('.dr-scale, .ch-sip')) return;
      if (foe && at.closest('.art') && !at.closest('.ab-arm')) {
        const far = (f: HTMLElement) => {
          const r = $(down(f) ? '.prone' : sky || storm || star || caves || sea || court || manor || dune || !!heat || nest ? '.body' : '.art', f).getBoundingClientRect();
          return Math.hypot((e.clientX - r.left) / r.width - 0.5, (e.clientY - r.top) / r.height - 0.5);
        };
        foe = foes.filter((f) => R.reach().includes(+f.dataset.foe!)).reduce((a, b) => (far(b) < far(a) ? b : a), foe);
      }
      if (foe && R.reach().includes(+foe.dataset.foe!)) aim = +foe.dataset.foe!;
      if (flow) return void (foe && R.reach().includes(+foe.dataset.foe!) && target(+foe.dataset.foe!));
      if (foe && !busy) selectTarget();
      if (tied && !early && !at.closest('.hud')) {
        // 매듭을 누른 다음 적을 누르면 그 적에게 쓴다. 우리에게 쓰는 것과 빈 곳은 거둔다
        const { to } = R.skill(duo!.id);
        if (foe && R.reach().includes(+foe.dataset.foe!) && to !== 'allies' && to !== 'ally') return submit({ id: duo!.id });
        tied = false;
        board();
      }
      if (!at.closest('.hud') && (pending || list)) {
        pending = null;
        list = false;
        board();
      }
    },
    { signal: stop },
  );
  // 손을 뗄 때까지 자동 수가 이 기술과 상대를 앞질러 가지 않게 한다.
  let pressedLand: { pointer: number; turn: number; action: LandAction } | undefined;
  if (flow && lastLands) {
    let timeout = 0;
    const releaseLand = () => {
      clearTimeout(timeout);
      if (!pressedLand) return;
      pressedLand = undefined;
      flow.halt('land', false);
    };
    screen.addEventListener('pointerdown', (e) => {
      if (theirs || R.over || pressedLand || !e.isPrimary || e.button !== 0) return;
      const at = e.target as Element;
      const foe = at.closest('.dr-open .dr-scale') && foeAtPoint(at);
      const id = at.closest<HTMLElement>('.ch-cell')?.dataset.skill;
      const marked = actionNow();
      const action = foe ? scaleAttack(R.rules, R.s, +foe.dataset.foe!, [...chosenActions.values()]) : marked?.id === id ? marked : undefined;
      if (!action) return;
      pressedLand = { pointer: e.pointerId, turn: R.fight!.turn, action };
      flow.halt('land', true);
    }, { capture: true, signal: stop });
    // click은 pointerup 다음이다. 화면 밖에서 놓거나 누르기가 취소된 때도 멈춤을 푼다.
    window.addEventListener('pointerup', (e) => {
      if (pressedLand?.pointer === e.pointerId) timeout = window.setTimeout(releaseLand, 380);
    }, { signal: stop });
    window.addEventListener('click', () => {
      if (pressedLand) {
        clearTimeout(timeout);
        timeout = window.setTimeout(releaseLand, 0);
      }
    }, { capture: true, signal: stop });
    window.addEventListener('pointercancel', releaseLand, { signal: stop });
    window.addEventListener('blur', releaseLand, { signal: stop });
    stop.addEventListener('abort', releaseLand, { once: true });
  }
  function pressedAction() {
    if (pressedLand && !theirs && !R.over && pressedLand.turn === R.fight!.turn && R.canUse(pressedLand.action.id)) return pressedLand.action;
  }
  screen.addEventListener(
    'click',
    (e) => {
      if (lastLands && (e.target as Element).closest('.ch-brand')) return;
      if (flow && nest && (e.target as Element).closest('.dr-open .dr-scale')) {
        // 적의 차례에는 판이 이미 한 차례 앞서 있으므로 화면의 비늘을 다음 적에게 쓰지 않는다.
        if (theirs) return;
        const foe = foeAtPoint(e.target as Element);
        const held = pressedAction();
        const strike = foe && !R.over && (held?.kind === 'scale' && R.fight!.scale === +foe.dataset.foe! ? held : scaleAttack(R.rules, R.s, +foe.dataset.foe!, [...chosenActions.values()]));
        if (strike) return order(strike.id, strike);
        told = ['역린', '지금 쓸 수 있는 공격이 없습니다.'];
        return;
      }
      const b = (e.target as Element).closest<HTMLElement>('.cmd, .mate, .end, .use, .sack, .knot');
      if (!b || (!flow && early && (e as MouseEvent).detail > 0)) return;
      if (b.classList.contains('knot')) tie();
      else if (b.dataset.slot) press(+b.dataset.slot);
      else if (b.dataset.hero) choose(b.dataset.hero);
      else if (b.dataset.item) useItem(+b.dataset.item);
      else if (b === sack) press(ITEMS);
      else pressEnd();
    },
    { signal: stop },
  );
  // 적과 우리 곁의 표시를 누르면 이름과 하는 일 한 줄. 누른 것이 하는 일(적 겨누기, 사람 고르기)은 그대로 된다
  let noted = 0;
  let readUntil = 0;
  const note = $('.sign-note');
  let readingPress = false;
  let readingHeat = false;
  /** 적이 앞뒤로 엇갈려 서므로 설명이 뜰 때 예고와 이름 사이에서 가장 넓은 빈 줄을 찾는다. */
  function placeNote() {
    const floor = hud.getBoundingClientRect().top;
    const busy = $$('.plan:not(:empty), .foe .base, .lordbar, .vc-rift')
      .map((el) => el.getBoundingClientRect())
      .filter((r) => r.height)
      .sort((a, b) => a.top - b.top);
    let y = field.getBoundingClientRect().top + 64;
    let gap = 0;
    let lift = (floor - y) / 2;
    for (const r of [...busy, { top: floor - 18, bottom: floor }]) {
      if (r.top - y > gap) {
        gap = r.top - y;
        lift = floor - y - gap / 2;
      }
      y = Math.max(y, r.bottom);
    }
    hud.style.setProperty('--note-lift', `${lift}px`);
  }
  function writeNote(sign: readonly [string, string]) {
    set(note, `<b>${sign[0]}</b>${sign[1]}`);
  }
  function showNote(sign?: readonly [string, string] | null) {
    clearTimeout(noted);
    const left = readUntil - performance.now();
    if (!sign && left > 0) {
      noted = window.setTimeout(() => showNote(), Math.ceil(left));
      return;
    }
    readingPress = sign?.[0] === '수압';
    readingHeat = !!sign?.[0].startsWith('열기 +');
    note.classList.toggle('on', !!sign);
    if (!sign) return;
    if (flow) placeNote();
    writeNote(sign);
    noted = window.setTimeout(() => showNote(), SIGN_MS);
  }
  /** 수압 설명은 눈금과 함께 다시 쓴다. 나머지는 판이 바뀌면 거둔다. */
  function clearForecast() {
    if (!readingPress) showNote();
  }
  /** 첫 안내를 끝내며 직접 누른 표시만 곧바로 설명한다. */
  let taught = false;
  function teaching(on: boolean) {
    taught = on;
    if (on) showNote();
    flow?.halt('guide', on);
  }
  screen.addEventListener(
    'click',
    (e) => {
      const just = told;
      told = undefined;
      if (taught && !(e.target as Element).closest('.ab-now, .dr-scale, .vc-rift, .ch-brand, .ch-sip')) return;
      // 방패가 올라오는 동안 얼굴 위의 피해는 아직 전 기술의 수다. draw()에서 다시 셀 때까지 읽지 않는다.
      if (!just && flow && busy && (e.target as Element).closest('.mate .in')) return;
      const at = e.target as Element;
      const sign = just ?? (pending ? undefined : flow && at.closest('.sign') ? weave() : (flow && (landNote(at) || foretold(at))) || signAt(at, !!flow) || (flow && (faceNote(at) || foeNote(at))));
      if (sign) readUntil = taught && lastLands ? performance.now() + 1550 : 0;
      showNote(sign);
    },
    { signal: stop },
  );
  // 가리키거나 누르고 있는 명령이 쓸 기력
  for (const type of ['pointerover', 'pointerdown', 'focusin', 'focusout', 'pointerleave'])
    screen.addEventListener(
      type,
      (e) => {
        const cmd = type === 'focusout' || type === 'pointerleave' ? null : (e.target as Element).closest<HTMLElement>('.cmd');
        if (cmd === over1 || (cmd && type === 'focusin' && !cmd.matches(':focus-visible'))) return;
        over1 = cmd;
        eager();
      },
      { signal: stop },
    );
  for (const type of ['pointerup', 'pointercancel'])
    root.addEventListener(
      type,
      (e) => {
        if ((e as PointerEvent).pointerType !== 'touch') return;
        over1 = null;
        eager();
      },
      { signal: stop },
    );
  // 가리킨 명령마다 되받을 피해(가시)와 들어갈 피해(날기, 껍질)가 다르다
  if (barbs || sky || prism || storm || star || caves || sea || court || manor || dune || !!heat || nest) {
    const eye = (e: Event) => {
      const cmd = (e.target as Element).closest<HTMLElement>('.cmd');
      const n = +(cmd?.dataset.slot ?? 0);
      // 손가락으로 누른 단추에 남는 초점은 가리킨 것이 아니다
      const p = cmd && (e.type !== 'focusin' || cmd.matches(':focus-visible')) ? n : -1;
      if (p !== pointed) {
        pointed = p;
        drawBrand();
        drawSips();
        if (n === eyed) drawHeat();
      }
      if (n === eyed) return;
      eyed = n;
      if (!theirs) spikes();
      deals();
    };
    for (const type of ['pointerover', 'pointerdown', 'focusin']) screen.addEventListener(type, eye, { signal: stop });
    // 손가락은 떼면 가리키는 것이 없다: 다음 사람은 공격부터 본다
    if (sky || prism || storm || star || caves || sea || court || manor || dune || !!heat || nest)
      for (const type of ['pointerup', 'pointercancel'])
        root.addEventListener(
          type,
          (e) => {
            if ((e as PointerEvent).pointerType !== 'touch') return;
            if (pointed >= 0) {
              pointed = -1;
              drawBrand();
              drawSips();
              if (!eyed) drawHeat();
            }
            if (!eyed) return;
            eyed = 0;
            deals();
          },
          { signal: stop },
        );
  }
  // 자판: 1~4 명령(네 기술이면 5 필살기, 6 아이템. 열린 짝이 있는 판은 6 둘의 필살기, 7 아이템), Tab 다음 사람, 화살표 상대, Space 차례 마치기
  const step = <T,>(all: T[], now: T, by: number) => all[(all.indexOf(now) + by + all.length) % all.length];
  root.addEventListener(
    'trip-key',
    (event) => {
      const e = (event as CustomEvent<KeyboardEvent>).detail;
      if (flow) return flowKey(e);
      const n = (duo ? ['1', '2', '3', '4', '5', '', '7'] : [...(four ? '123456' : '1234')]).indexOf(e.key);
      if (duo && e.key === '6') {
        e.preventDefault();
        return e.repeat ? undefined : tie();
      }
      const side = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (n < 0 && !side && e.key !== 'Tab' && e.key !== ' ') return;
      e.preventDefault();
      if (e.repeat || R.over) return;
      if (n >= 0) return void (list && n < R.items().length ? useItem(n) : press(n === 6 ? ITEMS : n));
      if (e.key === ' ') return pressEnd();
      if (theirs) return;
      const by = side || (e.shiftKey ? -1 : 1);
      if (pending) {
        pending.at = step(R.up().map((p) => p.id).filter(mayTake), pending.at, by);
        return board();
      }
      if (side) {
        if (R.reach().length) aim = step(R.reach(), foeNow(), by);
        if (!busy) selectTarget();
        return;
      }
      choose(step(R.up().map((p) => p.id), cur, by));
    },
    { signal: stop },
  );

  /** 누른 명령에 붉은 획이 그어졌다 마른다. 명령 줄은 바로 다음 사람 것으로 바뀌므로 누른 모습을 베껴 위에 잠깐 남긴다 */
  let marked = 0;
  function mark(b?: HTMLElement) {
    if (!b || calm.matches) return;
    marked = performance.now();
    const g = b.cloneNode(true) as HTMLElement;
    g.classList.add('ghost');
    g.removeAttribute('data-slot');
    g.style.left = `${b.offsetLeft}px`;
    g.style.top = `${b.offsetTop}px`;
    g.style.width = `${b.offsetWidth}px`;
    g.style.height = `${b.offsetHeight}px`;
    b.after(g);
    dab($('.c', g));
    paint($('.red', g), 150);
    const a = g.animate([{ opacity: 1 }, { opacity: 1, offset: 0.6 }, { opacity: 0 }], 330);
    a.onfinish = a.oncancel = () => g.remove();
  }
  /** 새 차례가 시작된 때. 앞 차례를 마치려던 누르기가 새 차례를 그냥 끝내지 않게 잠깐 받지 않는다 */
  let opened = -Infinity;
  const pressEnd = () => {
    if (performance.now() - opened > END_HOLD_MS) submit('end');
  };
  /** 고른 것을 낸다. 움직이는 중이면 받아 두고, 다른 것을 고르면 바뀐다 */
  function submit(what: 'end' | Pick) {
    if (R.over || theirs) return;
    if (busy) {
      queued = what;
      pending = null;
      tied = false;
      list = false;
      play1('trip_pick');
      return board();
    }
    if (what !== 'end' && !what.item) mark(cmds[skillsOf(cur).indexOf(what.id)]);
    if (what === 'end') dab($('.end .wet'));
    pending = null;
    tied = false;
    list = false;
    void (what === 'end' ? finish() : use(what));
  }
  async function use(c: Pick, sign?: readonly [string, string]) {
    let at: number | string | undefined = c.at;
    if (c.item ? !R.canItem(c.id, c.at as string | undefined) : !R.canUse(c.id)) return done();
    if (!c.item && R.skill(c.id).to === 'foe') at = foeNow();
    busy = true;
    if (lastLands) unmark();
    if (clock) {
      lastAt = clock.now();
      doing = R.skill(c.id).who;
    }
    if (heat) {
      rift(R.fight!.heat!);
      $$('.vc-loss.on').forEach(x => x.classList.remove('on'));
    }
    if (flow) {
      const k = c.item ? null : R.skill(c.id);
      flag($('.fight'), 'ch-out', !!k && ['foe', 'foes', 'random'].includes(k.to) && !k.shield && !k.heal);
    }
    const cost = c.item ? 0 : R.skill(c.id).cost;
    const left = R.fight!.energy - cost;
    if (!c.item) {
      sewer = R.skill(c.id).who;
      spend(cost, sewer);
    }
    // 첫 안내가 풀리자마자 예약한 기술이 나가도 그 누름의 한 줄은 보인다.
    if (sign) showNote(sign);
    else clearForecast();
    const delay = !c.item && R.skill(c.id).delay;
    const ev = R.play(`${c.item ? 'i' : 'a'}:${c.id}${at === undefined ? '' : `:${at}`}`);
    if (dune && flow) drawSand();
    if (nest) scalesNow = R.over ? null : R.scale();
    // 명령 줄은 바로 다음 사람으로 넘어가고, 움직임은 그 뒤를 따라간다
    if (!R.over && !canMove(cur)) cur = nextOf(cur);
    board();
    // 기술이나 장비가 돌려준 기력
    const back1 = R.fight!.energy - left;
    if (!c.item && back1 > 0) window.setTimeout(() => !gone() && pop($('span', energy), `+${back1}`, 'gold', 30), 420);
    await play(ev);
    if (delay && !gone() && !R.over) {
      const hits = new Set(ev.flatMap((e) => e.e === 'foeHit' ? [e.i] : []));
      for (const i of hits) {
        const f = R.fight!.foes[i];
        const fx = R.fight!.fx?.[i];
        if (f.hp <= 0 || fx?.delay) continue;
        pop($('.spot', foes[i]), fx?.waited ? '연달아 못 미뤄요' : f.broken ? '이미 휘청' : '보통 공격만 미뤄요', 'word', 24);
      }
    }
    if (!flow) bodies();
    if (!flow && !R.over && !queued && !more()) return finish();
    return done();
  }
  /** 적마다 이번에 하는 일. 판은 바로 다음 차례로 넘어가므로 적어 둔다 */
  let acts: (TripMove | null)[] = [];
  async function finish() {
    clearForecast();
    busy = theirs = true;
    if (lastLands) unmark();
    hint = undefined;
    if (dune && flow) for (const m of mates) flag(m, 'bn-stir', false);
    queued = null;
    if (flow) flag($('.fight'), 'ch-out', false);
    if (heat) {
      rift(R.fight!.heat!);
      $$('.vc-loss.on').forEach(x => x.classList.remove('on'));
    }
    play1('trip_end');
    board();
    if (star) flag(signEl, 'on', false);
    if (caves) hear(R.echo()!.last);
    turnSign('적의 차례', true);
    foeAt = 0;
    if (clock) await clock.until(clock.now() + PACE.foes);
    else await wait(300);
    acts = R.fight!.foes.map((f) => (f.hp > 0 && !f.broken ? R.moveOf(f) : null));
    // 적이 움직이기 직전에 누른 표시의 설명은 다음 내 차례까지 읽을 수 있다.
    if (!lastLands) clearForecast();
    const ev = R.play('t');
    if (nest) scalesNow = R.over ? null : R.scale();
    if (prism)
      foes.forEach((_, i) => {
        lights[i].clear();
        shine(i);
      });
    aim = null;
    await play(ev);
    if (clock && foeAt && !R.over) await clock.until(foeAt + PACE.last);
    clearForecast();
    theirs = false;
    if (!R.over) {
      cur = nextOf(party[0].id);
      refill = true;
      opened = performance.now();
      turnSign('내 차례');
      openTurn();
    }
    return done();
  }
  async function done(): Promise<void> {
    if (gone()) return;
    if (R.over) return verdict(R.over === 'win');
    busy = false;
    doing = '';
    if (flow) {
      aim = null;
      if (mine !== null && !alive(mine)) mine = null;
      due = Math.max(due, clock!.now() + PACE.rest);
      if (flow.orders.size) free = Math.max(free, clock!.now() + PACE.stored);
    }
    draw();
    if (lastLands && !nest) seekLand();
    if (flow) return void teachLand().then((shown) => (shown ? undefined : teachBreak())).then(run);
    const q = queued;
    queued = null;
    if (q) submit(q);
    else {
      self();
      teachBreak();
    }
  }
  /** 저절로: 내 차례에 하나씩 낸다. 끝나면 done()이 다시 부른다 */
  function self() {
    if (!auto || busy || theirs || queued || R.over || gone()) return;
    const m = auto();
    if (!m) return;
    if (m === 't') return submit('end');
    const [k, id, at] = m.split(':');
    // use()는 늘 겨눈 적을 때린다
    if (k === 'a' && R.skill(id).to === 'foe') aim = +at;
    submit(k === 'i' ? { id, item: true, at } : { id, at: aim !== null && R.skill(id).to === 'foe' ? aim : at });
  }
  if (auto) root.addEventListener(TRIP_AUTO, self, { signal: stop });

  // ── 스스로 흘러가는 싸움(flow.ts) ──
  /** 사람이 겨눈 적. 살아 있는 동안 스스로 하는 공격도 그 적에게 간다 */
  let mine: number | null = null;
  /** 지금 움직이는 사람 */
  let doing = '';
  /** 마지막 움직임, 마지막 적의 시작 */
  let lastAt = -Infinity;
  let foeAt = 0;
  /** 이때부터 누른 것이 나가고, 이때 스스로 움직인다 */
  let free = 0;
  let due = 0;
  /** 다음에 스스로 할 것. 사람이 누르면 버리고 다시 묻는다 */
  let soon: string | null = null;
  const full = (id: string) => hero(id).hp > 0 && (gaugeOf(R, id) ?? 0) >= 1;
  const panel = flow && flowPanel({ R, kit, host: flow, stop, hud, placeNote, theirs: () => theirs, blown: sky || sea, price, mark: suits, press: order });
  /** 이 지역의 규칙에 드는 스킬: 별자리의 다음 별을 켜는 것, 먹구름이 모인 사람의 번개를 튕기는 것 */
  function suits(id: string) {
    if (!R.canUse(id)) return '';
    const action = lastLands && actionNow();
    if (action && action.id === id) {
      if (action.kind === 'scale') return '';
      return heat ? GLYPH.eruption : court ? GLYPH.gavel : GLYPH.goblet;
    }
    if (star) return R.act(id) === woven()?.next ? GLYPH.lit : '';
    if (caves) return id === (flow!.orders.last ?? hint) && flow!.orders.thisTurn(R, id) ? GLYPH.echo : '';
    if (!storm || !R.storm()?.bolt || omen?.held) return '';
    // 막는 것이 여럿이면 가장 나은 하나만 가리킨다. 판이 그대로인 동안은 다시 셈하지 않는다
    const now = `${R.fight!.turn} ${R.fight!.energy} ${party.map((h) => +hero(h.id).acted + hero(h.id).hp).join()}`;
    if (now !== shelterAt) {
      shelterAt = now;
      sheltered = shelter(R, panel!.cells.map((b) => b.dataset.skill!).filter((k) => R.canUse(k) && guards(k)), aimedAt);
    }
    return id === sheltered ? GLYPH.back : '';
  }
  /** 지금 누르면 좋은 것 하나: 쉴 사람의 기술(모래늪), 맨 뒤에서 울릴 스킬(메아리). 차례가 열릴 때 한 번만 찾고, 쓸 수 없게 되면 그 차례에는 더 붙이지 않는다 */
  let hint: string | undefined;
  /** 찾는 일이 끝나는 때. 첫 안내가 기다린다 */
  let sought: Promise<void> = Promise.resolve();
  const resting = (sand = R.sand()!) => flow!.resting(soon).filter((who) => !sand.bury.some((x) => x.who === who) && !flow!.orders.of(who));
  function boot(who: string, idle?: readonly string[]) {
    if (!dune || theirs || R.over || !hint || R.skill(hint).who !== who || !flow!.orders.thisTurn(R, hint)) return;
    return (idle ?? resting()).includes(who) ? hint : undefined;
  }
  function seek() {
    hint = undefined;
    if (!flow || R.over || (!dune && !caves)) return;
    const { turn } = R.fight!;
    const it = dune ? stirring(R, resting(), aimedAt) : lastWord(R, panel!.cells.map((b) => b.dataset.skill!).filter((id) => R.canUse(id)), aimedAt);
    sought = new Promise((found) => {
      const step = () => {
        if (gone() || theirs || R.over || R.fight!.turn !== turn) return found();
        const x = it.next();
        if (!x.done) return void window.setTimeout(step, 0);
        // 찾는 동안 누른 것이 있으면 이미 쓸 수 없을 수 있다
        if (x.value && R.canUse(x.value) && !flow.orders.of(R.skill(x.value).who)) hint = x.value;
        panel!.marks();
        drawSand();
        found();
      };
      step();
    });
  }
  // 표시는 한 차례에 하나. 열기와 남은 눈금은 우리 쪽 기술 하나만으로도 바뀐다.
  let advice: LandAction | undefined;
  const chosenActions = new Map<string, LandAction & { sign: readonly [string, string] }>();
  let generation = 0;
  let usedTurn = -1;
  /** 표시를 그릴 때와 누를 때 똑같이 확인한다. 이미 줄에 넣은 기술이 있으면 앞서 쓰지 않는다. */
  function actionNow() {
    if (advice && !theirs && !flow!.orders.size && flow!.orders.thisTurn(R, advice.id)) return advice;
  }
  function unmark() {
    generation++;
    if (advice?.kind === 'scale') $('.fight').classList.remove('ch-strike');
    advice = undefined;
  }
  function seekLand() {
    if (!flow || !lastLands || R.over || theirs || flow.orders.size || usedTurn === R.fight!.turn) return;
    const ticket = ++generation;
    let it: ReturnType<typeof landAction> | undefined;
    sought = new Promise((found) => {
      const step = () => {
        if (ticket !== generation || gone() || theirs || R.over || flow.orders.size) return found();
        if (window.document?.hidden) {
          document.addEventListener('visibilitychange', step, { once: true, signal: stop });
          return;
        }
        if (!it) {
          // 적을 바꿀 때 이미 줄에서 꺼내 놓은 첫 수도 함께 겨눈다.
          const plan = [...flow.plan()];
          if (soon && soon !== 't') plan.unshift(soon);
          it = landAction(R.rules, R.s, panel!.cells.map((b) => b.dataset.skill!), plan, mine);
        }
        const x = it.next();
        if (!x.done) return void window.setTimeout(step, 0);
        advice = x.value;
        const action = actionNow();
        if (action?.kind === 'scale') $('.fight').classList.add('ch-strike');
        else if (action) panel!.marks();
        found();
      };
      step();
    });
  }
  let shelterAt = '';
  let sheltered: string | undefined;
  /** 누른 스킬이 지금 나가면 받을 이까지('a:ram:0') */
  function aimedAt(id: string) {
    const { to } = R.skill(id);
    return to === 'foe' ? `a:${id}:${mine !== null && R.reach().includes(mine) ? mine : aimFoe(R)}` : to === 'ally' ? `a:${id}:${aimHelp(R, id, coming)}` : `a:${id}`;
  }
  /** 사람이 적을 누른 차례. 그 차례에는 누르지 않은 사람도 그 적에게 빛을 모으거나 그 적을 떨어뜨린다 */
  let pull = -1;
  /** 차례가 열렸다: 띠가 지나가면 누른 것이 나가고, 조금 더 있으면 스스로 움직인다 */
  function openTurn(first = false, after = 0) {
    if (!clock) return;
    const at = clock.now() + after;
    free = at + PACE.sign;
    due = at + (star && R.sky()?.stars.length ? PACE.star : first ? PACE.first : PACE.turn);
    soon = null;
    flow!.orders.closing = false;
    seek();
    if (lastLands) {
      showNote();
      chosenActions.clear();
      if (nest || !busy) seekLand();
    }
  }
  /** 판이 바뀌어 정말 쓸 수 없게 된 때에만 맨 뒤 예약을 푼다. */
  function checkEcho() {
    const id = flow?.orders.last;
    if (!flow || !id || R.over || R.canUse(id)) return;
    const k = R.skill(id);
    const fallen = hero(k.who).hp <= 0;
    flow.orders.ordinary();
    if (fallen) flow.orders.drop(id);
    hint = undefined;
    soon = null;
    flow.again();
    const why = fallen ? '쓰러져서 메아리 예약을 거두었습니다.' : k.cost > R.fight!.energy ? '기력이 모자라 다음 차례로 미뤘습니다.' : '이번 차례에는 쓸 수 없어 다음 차례로 미뤘습니다.';
    showNote([R.forkOf(id)?.name ?? k.name, why]);
    relit();
  }
  /** 다음 것을 잡아 둔다. 누른 것이 먼저이고, 없으면 틈이 지난 뒤 스스로 */
  function run() {
    if (!flow || !clock || gone()) return;
    clock.off(run);
    if (busy || theirs || R.over || clock.halted) return ring(null);
    checkEcho();
    const top = Math.max(R.rules.cfg.energy, R.fight!.energy);
    // 쓰러지거나 묶여 이제 쓸 수 없는 것은 조용히 거둔다
    flow.orders.tidy((id) => hero(R.skill(id).who).hp > 0 && R.skill(id).cost <= top && (id !== specialOf(R, R.skill(id).who) || full(R.skill(id).who)) && (id !== duo?.id || (R.fight!.pair ?? 0) >= duo.need));
    const now = clock.now();
    const told = flow.orders.first((id) => flow.orders.thisTurn(R, id));
    if (told) {
      ring(null);
      if (now < free) return clock.at(free, run);
      flow.orders.drop(told);
      const action = chosenActions.get(told);
      flow.again(action?.after);
      soon = null;
      const { to } = R.skill(told);
      const saved = action?.at;
      chosenActions.delete(told);
      aim = to === 'foe' && saved !== undefined ? +saved : mine;
      return void use({ id: told, at: saved ?? (to === 'ally' ? aimHelp(R, told, coming) : undefined) }, action?.sign);
    }
    if (soon === null) {
      const { last } = flow.orders;
      const end = last && R.canUse(last) ? aimedAt(last) : undefined;
      soon = flow.orders.closing ? 't' : flow.next(end);
      // 다 움직였으면 맨 뒤에 둔 것이 나간다
      if (soon === 't' && end) soon = end;
      const join = mine !== null && pull === R.fight!.turn && soon ? joinIn(R, mine, soon, (who) => flow.orders.of(who)) : null;
      if (join && join !== soon) {
        soon = join;
        flow.again();
      }
    }
    const at = Math.max(due, lastAt + PACE.step);
    if (now < at) {
      ring(soon === 't' ? null : R.skill(soon.split(':')[1]).who, at - now);
      return clock.at(at, run);
    }
    ring(null);
    const [k, id, to] = soon.split(':');
    soon = null;
    if (k === 't') return void finish();
    if (id === flow.orders.last) {
      flow.orders.drop(id);
      flow.orders.closing = true;
    }
    if (k === 'i') return void use({ id, item: true, at: to });
    if (R.skill(id).to === 'foe') {
      aim = mine !== null && R.reach().includes(mine) ? mine : +to;
      aimed(aim);
    }
    return void use({ id, at: to });
  }
  /** 다음 사람의 얼굴에 테가 차오른다. 붙인 두 겹을 서로 반대로 밀어, 그리는 것은 합성뿐이다 */
  let rung: Animation[] = [];
  let ringed = '';
  function ring(who: string | null, ms = 0) {
    const key = who ? `${who} ${Math.round((clock!.now() + ms) / 50)}` : '';
    if (key === ringed) return;
    ringed = key;
    for (const a of rung) a.cancel();
    rung = [];
    mates.forEach((m) => flag(m, 'next', m.dataset.hero === who));
    if (!who) return;
    if (cur !== who) {
      cur = who;
      mates.forEach((m) => flag(m, 'on', m.dataset.hero === who));
    }
    const out = $('.ch-ring', mates.find((m) => m.dataset.hero === who)!);
    const go = (e: Element, y: number) => e.animate([{ transform: `translateY(${y}%)` }, { transform: 'none' }], { duration: ms, fill: 'forwards' });
    rung = [go(out, 100), go(out.firstElementChild!, -100)];
  }
  clock?.turned((halted) => {
    for (const a of rung) halted ? a.pause() : a.play();
    if (!halted) run();
  });
  /** 누른 스킬을 줄에 담거나 거둔다. 아무도 움직이지 않으면 바로 나간다 */
  function order(id: string, scale?: LandAction) {
    if (!flow || !clock) return;
    const { who } = R.skill(id);
    if (R.over || hero(who).hp <= 0) {
      play1('deny');
      return void panel!.refuse(id);
    }
    const at = caves && !theirs && panel!.marked(id) && !!suits(id);
    const stir = dune && id === boot(who);
    const held = pressedAction();
    const action = scale ?? (held?.id === id ? held : lastLands && actionNow());
    const old = flow.orders.of(who);
    if (old) chosenActions.delete(old);
    const kept = flow.orders.press(who, id, at, !!scale);
    play1(kept ? 'trip_pick' : 'ui_close');
    const named = R.forkOf(id)?.name ?? R.skill(id).name;
    if (lastLands) {
      if (kept && action && action.id === id && (scale || action.kind !== 'scale')) {
        usedTurn = R.fight!.turn;
        const cast = `${josa(named, '을', '를')} 먼저 씁니다.`;
        switch (action.kind) {
          case 'scale': told = ['역린', `${cast} 살아남으면 성이 납니다.`]; break;
          case 'heat': told = ['열기', `${cast} 열기가 ${action.cool === 2 ? '두' : '한'} 칸 내립니다.`]; break;
          case 'brand': told = ['판결', `${cast} 낙인 찍힌 이를 지킵니다.`]; break;
          case 'break': told = ['들이켜기', `${cast} 들이켜기를 끊습니다.`]; break;
          case 'leech': told = ['흡혈', `${cast} 흡혈을 줄입니다.`]; break;
        }
        if (told) chosenActions.set(id, { ...action, sign: told });
      }
      unmark();
      panel!.marks();
    }
    if (kept && (theirs || !flow.orders.thisTurn(R, id))) told = [named, '다음 내 차례에 나갑니다.'];
    else if (at) told = ['메아리', kept ? `${josa(named, '이', '가')} 이번 차례의 맨 뒤에 나가 한 번 더 울립니다.` : '맨 뒤에 쓰려던 것을 거두었습니다.'];
    else if (stir) told = [name(who), kept ? `${josa(named, '을', '를')} 먼저 씁니다. 발이 빠지지 않습니다.` : '먼저 쓰려던 것을 거두었습니다.'];
    flow.again();
    soon = null;
    relit();
    run();
  }
  /** 방금 누른 것을 말할 한 줄. 누르기가 화면까지 올라오면 보인다 */
  let told: readonly [string, string] | undefined;
  /** 칸이 없는 것(필살기, 기본 공격)을 받아 둔 사람: 얼굴이 대신 붉다 */
  function faceOrder(m: HTMLElement) {
    const id = flow!.orders.of(m.dataset.hero!);
    const kept = !!id && id !== duo?.id && !panel!.cells.some((b) => b.dataset.skill === id);
    flag(m, 'kept', kept);
    flag(m, 'later', kept && (theirs || !flow!.orders.thisTurn(R, id)));
  }
  /** 줄이 바뀌었다: 켜진 칸과 얼굴, 별마다 맡은 사람 */
  function relit() {
    panel!.lit();
    for (const m of mates) faceOrder(m);
    drawSeam(theirs || !!R.over);
    if (dune) drawSand();
    if (caves) panel!.marks();
    if (!star) return;
    panel!.marks();
    drawWoven();
  }
  /** 별자리를 누르면 남은 별을 셋이 차례로 잇는다. 다시 누르면 거둔다. 할 말이 있으면 돌려준다 */
  function weave(): readonly [string, string] | undefined {
    if (!flow || theirs || R.over || !R.sky()?.stars.length) return;
    const ids = signTeam(R, aimedAt);
    if (!ids) {
      play1('deny');
      if (R.sky()!.full) return ['별자리', '이번 차례에는 다 이었습니다.'];
      return ['별자리', '이번 차례에는 다 이을 수 없습니다.'];
    }
    const off = ids.every((id, i) => flow.orders.at(id) === i + 1);
    flow.orders.clear();
    if (!off) for (const id of ids) flow.orders.press(R.skill(id).who, id);
    play1(off ? 'ui_close' : 'trip_pick');
    dab(signEl);
    flow.again();
    soon = null;
    relit();
    run();
    return undefined;
  }
  /** 겨눈 적의 둘레. 판의 다른 것은 다시 그리지 않아 누가 움직이는 동안에도 부른다 */
  function aimed(i: number | null) {
    const many = R.reach().length > 1;
    foes.forEach((b, n) => {
      flag(b, 'aim', many && i === n);
      if (lordly(n)) flag(bodyOf(n), 'aim', many && i === n);
    });
  }
  function target(i: number) {
    if (R.over) return;
    const changed = mine !== i;
    if (changed) play1('trip_pick');
    mine = i;
    if (!busy) aim = i;
    aimed(i);
    if (changed && lastLands && !busy) {
      unmark();
      panel!.marks();
      seekLand();
    }
    if (!flow || (!sky && !prism)) return;
    pull = R.fight!.turn;
    soon = null;
    run();
  }
  /** 이만큼 받으면 쓰러진다: 붉은 수 곁의 깨진 하트 */
  function dread(hit: number, hp: number) {
    return flow && hit >= hp ? '<i class="ch-fall" aria-hidden="true"><i></i><i></i></i>' : '';
  }
  /** 받을 피해가 있는 얼굴을 누르면 그것을 먼저 말한다. 방패가 아닌 표시는 저마다의 뜻(signs.ts)을 말한다 */
  function foretold(at: Element): readonly [string, string] | undefined {
    const m = at.closest<HTMLElement>('.mate');
    const sign = at.closest<HTMLElement>('.tags [data-sign]')?.dataset.sign;
    if (busy || !m || full(m.dataset.hero!) || (sign && sign !== 'guard')) return;
    const harm = $('.in', m);
    if (!harm.textContent || m.classList.contains('dead')) return;
    const h = hero(m.dataset.hero!);
    const [, text] = signAt(harm, true)!;
    if (harm.classList.contains('fatal')) return [name(h.id), text];
    const guard = $$('.tags [data-sign=guard]', m)[0]?.textContent;
    return [name(h.id), `${text}${guard ? ` 방패 ${guard}만큼은 이미 뺀 수입니다.` : ''}${h.bound ? ' 묶여서 기술의 기력이 1 더 듭니다.' : ''}`];
  }
  function heatNote(): readonly [string, string] {
    const h = theirs || R.over ? heatShown : R.heat();
    if (!h) return ['열기', '분출이 끝났습니다.'];
    // 좁은 화면에는 얼굴이 위에서 아래로 놓인다. 쓰러진 자리도 남겨 수가 밀리지 않는다.
    const loss = innerWidth < 460 && h.party.length > 1
      ? '위부터 ' + party.map((p) => h.party.find((x) => x.who === p.id)?.n ?? '–').join(' · ')
      : h.party.map((p) => `${short(p.who)} ${p.n}`).join(' · ');
    const foes = h.foes.map(({ i, n }) => `${kindOf(i).name} ${n}`).join(' · ');
    const both = foes ? `${loss}${innerWidth < 460 ? '<br>' : '　'}${foes}` : loss;
    return [`열기 +${levelShown * h.more}%`, `${h.erupts ? '곧 분출' : '분출 피해'} ${both}`];
  }
  /** 각 땅의 표시를 누르면 그때 화면에 뜬 수를 설명한다. */
  function landNote(at: Element): readonly [string, string] | undefined {
    // 적의 차례에는 판이 이미 다음 차례라 수를 적지 않는다
    if (theirs && at.closest('.omened-by, .comet')) return ['떨어지는 별', '남은 차례가 지나면 모두에게 떨어집니다. 그 전에 별자리를 다 이으면 적에게 떨어집니다.'];
    if (at.closest('.ab-gauge')) return deepNote();
    if (at.closest('.dr-scale')) return ['역린', at.closest('.dr-next') ? '다음 내 차례에 비늘이 벌어집니다.' : `기본 피해의 ${scaleBonus}% 추가 · 살아남으면 성이 납니다.`];
    if (at.closest('.vc-rift')) return heatNote();
    if (at.closest('.ch-brand')) return ['낙인', '지난 차례에 가장 세게 때렸습니다.'];
    const sip = at.closest<HTMLElement>('.ch-sip')?.dataset.n;
    if (sip) return [`흡혈 +${sip}`, sip === '0' ? '지금은 되찾을 체력이 없습니다.' : '적이 이번 공격으로 되찾을 체력입니다.'];
    if (theirs && at.closest('.jolt')) return ['번개', '이 사람에게 떨어집니다. 방패 스킬로 지키면 적에게 튕깁니다.'];
    if (theirs || R.over) return;
    const who = (i: number) => (i < 0 ? '적' : kindOf(i).name);
    const c = star ? R.sky()?.comet : null;
    if (c && at.closest('.omened-by, .comet')) return ['떨어지는 별', `${['이번', '다음'][c.in - 1] ?? `${c.in}번째`} 차례 뒤 모두가 많게는 ${tripMost(R.rules, R.s, c.n)}만큼 다칩니다. 별자리를 다 이으면 ${who(c.to)}에게 떨어집니다.`];
    const b = storm ? R.storm()?.bolt : null;
    if (b && at.closest('.jolt')) return ['번개', omen?.held ? `방패로 막았습니다. 차례가 끝나면 ${who(b.to)}에게 ${b.back}만큼 튕깁니다.` : `차례가 끝나면 이 사람에게 ${b.n}만큼 떨어집니다. 방패 스킬로 지키면 적에게 튕깁니다.`];
    if (at.closest('.rebound.on')) {
      const i = +at.closest<HTMLElement>('.foe')!.dataset.foe!;
      if (b) return ['튕길 번개', `번개를 방패로 막으면 이 적이 ${b.back}만큼 다칩니다.`];
      if (c?.to === i) return ['되돌릴 별', `별자리를 다 이으면 떨어지는 별이 이 적에게 ${c.back}만큼 떨어집니다.`];
      return ['별빛', '별자리를 다 이으면 별빛이 이 적을 때립니다.'];
    }
    const m = dune && !at.closest('.in, .tags') ? at.closest<HTMLElement>('.mate') : null;
    if (m && !full(m.dataset.hero!) && m.classList.contains('bn-in')) return [name(m.dataset.hero!), `모래에 발이 빠졌습니다. 다음 기술의 기력이 ${R.sand()!.more} 더 듭니다. 한 번 쓰면 빠져나옵니다.`];
    if (m && !full(m.dataset.hero!) && m.classList.contains('bn-due')) return [name(m.dataset.hero!), R.sand()!.bury.some((x) => x.who === m.dataset.hero) ? '적이 파묻으려고 합니다. 다음 차례에 발이 빠집니다.' : '이번 차례에 아무것도 쓰지 않으면 다음 차례에 모래에 발이 빠집니다.'];
    // 빛은 받을 피해보다 먼저 말한다
    if (at.closest('.lamp')) return signAt(at, true);
    const hp = star && at.closest('.hp') && at.closest<HTMLElement>('.foe, .lordbar');
    const back = hp ? R.rewinds().find((r) => r.i === (hp.dataset.foe ? +hp.dataset.foe : chief)) : undefined;
    return back && ['되감기', `적의 차례에 체력이 ${back.to}까지 돌아갑니다.${R.fight!.foes[back.by].brk > 0 ? ' 주황 눈금을 모두 없애면 멈춥니다.' : ''}`];
  }
  /** 적이 움직이는 동안 판은 한 차례 앞서 있으므로 화면의 눈금을 읽는다. */
  function deepNote(): readonly [string, string] {
    const p = { now: Number(gauge!.dataset.now), deep: Number(gauge!.dataset.next) };
    const all = '우리와 적의 피해가 모두';
    if (p.deep <= p.now) return ['수압', `지금 ${all} ${p.now}% 큽니다. 더는 커지지 않습니다.`];
    return ['수압', p.now ? `지금 ${all} ${p.now}% 큽니다. 다음 차례에는 ${p.deep}%입니다.` : `지금은 0%입니다. 다음 차례에는 ${all} ${p.deep}% 커집니다.`];
  }
  function foeAtPoint(at: Element) {
    return armed && at.closest('.ab-far') ? foes[chief] : at.closest<HTMLElement>('.foe');
  }
  /** 홀로 선 적의 몸을 누르면 이름과 체력: 겨눌 것이 하나뿐이라 달리 보이는 것이 없다. 장막을 두른 적은 여럿이어도 장막을 말한다 */
  function foeNote(at: Element): readonly [string, string] | undefined {
    const b = foeAtPoint(at);
    if (!b || theirs || R.over) return;
    const e = R.fight!.foes[+b.dataset.foe!];
    if (e.hp <= 0 || (R.reach().length !== 1 && !e.veil)) return;
    return [kindOf(+b.dataset.foe!).name, `체력 ${e.hp}/${e.max}${e.veil ? '. 장막이 있어 피해가 절반만 들어갑니다.' : ''}`];
  }
  /** 필살기가 차지 않은 얼굴을 누르면 이름과 지금 걸린 것 */
  function faceNote(at: Element): readonly [string, string] | undefined {
    const m = at.closest<HTMLElement>('.mate');
    if (!m || full(m.dataset.hero!)) return;
    const h = hero(m.dataset.hero!);
    const on = $$('.tags [data-sign]', m).map((e) => signAt(e)).filter((x) => x) as [string, string][];
    if (h.bound) on.unshift(['묶임', '기술의 기력이 1 더 듭니다.']);
    if (h.hp <= 0) return [name(h.id), '쓰러졌습니다.'];
    if (on.length) return [name(h.id), on.slice(0, 2).map(([a, b]) => `${a}: ${b}`).join(' ')];
    const g = gaugeOf(R, h.id);
    return [name(h.id), `체력 ${h.hp}/${h.max}${g === null ? '' : `, 필살기 ${Math.floor(g * 100)}%`}`];
  }
  /** 자판: 1~9 스킬 칸, 화살표 겨눌 적 */
  function flowKey(e: KeyboardEvent) {
    const by = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    const id = /^[1-9]$/.test(e.key) ? panel!.nth(+e.key - 1) : undefined;
    if (!by && !id) return;
    e.preventDefault();
    // 창에서 넘겨 준 자판은 inert를 지나오므로 처음 0.6초는 여기서도 받지 않는다.
    if (e.repeat || R.over || app.inert) return;
    if (id) {
      order(id);
      showNote(told);
      told = undefined;
      return;
    }
    const all = R.reach();
    if (all.length) target(mine === null || !all.includes(mine) ? all[0] : step(all, mine, by));
  }
  /** 누구의 차례인지 붓글씨 한 줄. 누르기를 막지 않고 스스로 치운다 */
  function turnSign(text: string, foe = false) {
    const e = keep(text, () => {
      const w = Math.min(app.clientWidth * 0.72, 430);
      return put(`<i class="stroke-in"><i>${ink('stroke', foe ? 3 : 1, `--c:${foe ? 'var(--clot)' : 'var(--ink)'}`)}</i></i><b class="turn-sign">${text}</b>`, app.clientWidth / 2, field.clientHeight * 0.5, w, w * 0.2, -2);
    });
    // 획은 바깥 창과 안의 그림을 서로 반대로 밀어 긋는다. 자르는 자리를 움직이는 것(paint)과 모습이 같고 다시 칠하지 않는다
    const [out, word] = e.children;
    const from = foe ? 100 : -100;
    if (!calm.matches) {
      anim(out, [{ transform: `translateX(${from}%)` }, { transform: 'none' }], 170);
      anim(out.firstElementChild, [{ transform: `translateX(${-from}%)` }, { transform: 'none' }], 170);
    }
    stamp(word, 150, 50);
    e.animate([{ opacity: 1 }, { opacity: 1, offset: 0.74 }, { opacity: 0 }], 640);
  }
  /** 승리와 패배: 넓은 획 위에 글씨 한 번. 그대로 두고 창이 닫힌다. 뒤에 싸움이 더 있으면 승리라고 하지 않는다 */
  async function verdict(won: boolean) {
    const next = won && flow && !flow.last;
    draw();
    await wait(won ? (flow ? PACE.won : 200) : 420);
    if (gone()) return;
    busy = false;
    play1(won ? 'trip_win' : 'trip_lose');
    if (won) stage()?.won(boss);
    cut.innerHTML = `${ink('wide', 0, '', 'w0')}${ink('stroke', 3, `--c:var(--${won ? 'blood' : 'ash'})`, 'w1')}<b>${next ? '다음 싸움' : won ? '승리' : '패배'}</b>`;
    cut.className = `on verdict ${next ? 'ch-onward' : ''}`;
    const [a, b, c] = cut.children;
    paint(a, 240);
    stamp(c, 160, 110);
    paint(b, 220, 200);
    await wait(won ? (stage() ? 1050 : 560) : 760);
    if (!gone()) await over();
  }

  // ── 움직임 ──
  function anim(el: Element | null | undefined, frames: Keyframe[], ms: number) {
    if (!el) return;
    if (calm.matches) frames = frames.map(({ opacity = 1 }) => ({ opacity }));
    return el.animate(frames, { duration: ms, easing: 'cubic-bezier(.2,.8,.3,1)' });
  }
  /** 적은 때(offset)가 그대로 지켜지는 움직임. anim은 전체에 가속이 걸려 가운데가 앞으로 당겨진다 */
  function timed(el: Element | null | undefined, frames: Keyframe[], ms: number) {
    const a = anim(el, frames.map((k) => ({ easing: 'ease-in-out', ...k })), ms);
    a?.effect?.updateTiming({ easing: 'linear' });
    return a;
  }
  const fleeting = (e: Element, a: Animation | undefined) => {
    if (a) a.onfinish = a.oncancel = () => e.remove();
    else e.remove();
  };
  /** 화면(.top)에서의 가운데와 크기 */
  const boxOf = (el: Element) => {
    const a = top.getBoundingClientRect();
    const b = el.getBoundingClientRect();
    return { x: b.left + b.width / 2 - a.left, y: b.top + b.height / 2 - a.top, w: b.width, h: b.height };
  };
  /** 차례마다, 기술마다 나오는 조각: 한 번 놓아 두고 움직일 때만 보인다(style.css의 .stock). 놓고 치울 때마다 배치와 칠이 다시 되지 않는다 */
  const stock = new Map<string, HTMLElement>();
  function keep(key: string, make: () => HTMLElement) {
    let e = stock.get(key);
    if (!e) {
      e = make();
      e.classList.add('stock');
      stock.set(key, e);
    }
    for (const a of e.getAnimations({ subtree: true })) a.cancel();
    return e;
  }
  /** 화면의 크기가 바뀌면 자리가 달라지니 버린다 */
  function restock() {
    for (const e of stock.values()) e.remove();
    stock.clear();
  }
  /** 잠깐 보이고 사라지는 조각을 화면 위에 놓는다 */
  function put(html: string, x: number, y: number, w: number, h: number, turn = 0) {
    const e = document.createElement('div');
    // 스스로 흘러가는 싸움에서 적 쪽의 조각은 아래 칸 뒤로 지나간다(flow.css)
    e.className = flow && y < field.clientHeight ? 'bit low' : 'bit';
    e.style.cssText = `left:${x - w / 2}px;top:${y - h / 2}px;width:${w}px;height:${h}px;transform:rotate(${turn}deg)`;
    e.innerHTML = html;
    top.append(e);
    return e;
  }
  /** 한 획이 지나가고 끝에서부터 마른다. 먹 획이 뒤에 깔린다 */
  function sweep(kind: 'slash' | 'claw', n: number, x: number, y: number, w: number, h: number, turn: number, c: string, delay = 0) {
    if (calm.matches) return;
    const e = put(ink(kind, n, 'inset:-6% -2%') + ink(kind, n, `--c:${c}`), x, y, w, h, turn);
    [...e.children].forEach((k, i) => {
      const a = k.animate([{ clipPath: 'inset(-10% 100% -10% 0)', opacity: 1, easing: 'cubic-bezier(.1,.9,.2,1)' }, { clipPath: 'inset(-10% 0 -10% 0)', opacity: 1, offset: 0.34 }, { clipPath: 'inset(-10% 0 -10% 0)', opacity: 1, offset: 0.6, easing: 'ease-in' }, { clipPath: 'inset(-10% 0 -10% 65%)', opacity: 0 }], { duration: 330, delay, fill: 'both' });
      if (i) a.onfinish = a.oncancel = () => e.remove();
    });
  }
  /** 랜드마크의 손님의 물건: 붓 그림을 놓고 움직임(transform, opacity)만 준다 */
  const props: GuestHost = {
    prop(what, color, { x, y, w, wait: late = 0, cut: top0 = 0, back }, ms, steps) {
      if (gone()) return;
      const next = Art.nextProps.indexOf(what);
      const p = what === 'thread' ? 'mask:none;-webkit-mask:none;top:47%;height:6%' :
        what === 'send' ? maskAt(Art.nextSigns.send, 12, 6) + ';--img-props-guests:var(--img-marks-next7);mask-size:1200% 600%;-webkit-mask-size:1200% 600%' :
        next < 0 ? maskAt(Art.guestProps.indexOf(what), 3, 3) :
        maskAt(next, 5, 4) + ';--img-props-guests:var(--img-props-next7);mask-size:500% 400%;-webkit-mask-size:500% 400%';
      const clip = top0 ? `;clip-path:inset(${(top0 * 100).toFixed(1)}% 0 0 0)` : '';
      const e = put(`${top0 ? '' : `<i class="gs-prop back" style="${p}"></i>`}<i class="gs-prop" style="${p}${clip};background:${color}"></i>`, x, y, w, w);
      if (back) foes[0].before(e);
      fleeting(e, e.animate(steps.map(([offset, dx, dy, scale, turn, opacity, wide = 1]) => ({ offset, transform: `translate(${dx}px, ${dy}px) rotate(${turn}deg) scale(${scale * wide}, ${scale})`, opacity, easing: 'cubic-bezier(.4,0,.5,1)' })), { duration: ms, delay: late, fill: 'backwards' }));
    },
    pic(what, { x, y, w, wait: late = 0, sill, back, ours }, ms, steps, veils = []) {
      if (gone()) return;
      const [who, sx, sy, sw, sh, ratio] = Art.guestUlts[what];
      const h = w / ratio;
      const at = `${sw < 1 ? (sx / (1 - sw)) * 100 : 0}% ${sh < 1 ? (sy / (1 - sh)) * 100 : 0}% / ${100 / sw}% ${100 / sh}% no-repeat`;
      const img = `url(${src(`ult-${who}`)}) ${at}`;
      const e = put(`<i class="gs-pic" style="background:${img}"></i>${veils.map((v) => `<i class="gs-pic" style="background:${v.color};-webkit-mask:${img};mask:${img}"></i>`).join('')}`, x, y, w, h);
      let whole = e;
      if (sill !== undefined) {
        // 땅이나 물 아래에 잠긴 만큼은 보이지 않는다
        whole = put('', app.clientWidth / 2, sill / 2, app.clientWidth, sill);
        whole.style.overflow = 'hidden';
        whole.append(e);
      }
      // 적의 몸보다 앞, 이름과 체력과 예고보다는 뒤
      if (!ours) {
        if (!back) whole.style.zIndex = '12';
        foes[0].before(whole);
      }
      const time = { duration: ms, delay: late, fill: 'both' } as const;
      // 장면의 길이에 따라 때가 엇갈려도 차례는 지킨다
      const inTurn = () => { let last = 0; return (u: number) => (last = Math.min(1, Math.max(last, u))); };
      veils.forEach((v, i, _, u = inTurn()) => e.children[i + 1].animate(v.steps.map(([offset, opacity, cut = 0]) => ({ offset: u(offset), opacity, clipPath: `inset(0 0 ${(cut * 100).toFixed(1)}% 0)` })), time));
      const u = inTurn();
      fleeting(whole, e.animate(steps.map(([offset, dx, dy, scale, turn, opacity, wide = 1]) => ({ offset: u(offset), transform: `translate(${dx}px, ${dy}px) rotate(${turn}deg) scale(${scale * wide}, ${scale})`, opacity })), time));
    },
  };
  let pops = 0;
  /** 얼룩이 번지고 숫자가 내려찍혔다가 떨어진다 */
  function blot(e: HTMLElement, ms: number, stain = e) {
    const a = anim(stain.firstElementChild, [{ transform: 'scale(.3)', opacity: 0 }, { transform: 'none', opacity: 0.88, offset: 0.16 }, { transform: 'none', opacity: 0.88, offset: 0.68 }, { transform: 'scale(1.1)', opacity: 0 }], ms);
    if (stain !== e) fleeting(stain, a);
    const start = e.lastElementChild!.classList.contains('word') ? 'scale(.8)' : 'scale(var(--impact, 2.5))';
    return anim(e.lastElementChild, [{ transform: start, opacity: 0 }, { transform: 'none', opacity: 1, offset: 0.17 }, { transform: 'translateY(-4px)', opacity: 1, offset: 0.68 }, { transform: 'translateY(24px)', opacity: 0 }], ms);
  }
  /** 끝에 걸린 숫자를 화면 안으로 당긴다. 넉넉히 안쪽이면 재지 않는다 */
  function inward(e: HTMLElement, x: number, size: number, text: string) {
    const W = app.clientWidth;
    const far = size * (0.4 * text.replace(/<[^>]*>/g, '0').length + 1);
    const n = e.lastElementChild as HTMLElement;
    const large = flow && /\d{4}/.test(text);
    // 글은 먹 얼룩보다 길 수 있어 글 자체의 가운데를 맞추고 실제 폭을 잰다.
    if (n.classList.contains('word')) e.style.justifyContent = 'center';
    else if (!large && x > far && x < W - far) return;
    // 기울기와 그림자의 몫
    const edge = size * 0.12 + 6;
    const fit = (W - edge * 2) / n.offsetWidth;
    if (fit < 1) n.style.fontSize = `${Math.floor(size * fit)}px`;
    const mid = e.offsetLeft + n.offsetLeft + n.offsetWidth / 2;
    const half = n.offsetWidth / 2 + edge;
    // 가장 크게 찍히는 첫 순간부터 그림자까지 들어오게 한다.
    const room = large ? Math.min(W / 2, half * 1.3) : half;
    const by = Math.max(room, Math.min(W - room, mid)) - mid;
    if (large) e.style.setProperty('--impact', String(Math.min(2.5, Math.min(mid + by, W - mid - by) / half)));
    if (by) e.style.left = `${e.offsetLeft + by}px`;
  }
  /** 먹 얼룩 위로 내려찍히는 숫자. size는 글씨 크기 */
  function pop(at: Element | null, text: string | number, cls = '', size = 44, ms = flow ? PACE.num : 620) {
    if (!at) return;
    const b = boxOf(at);
    const n = pops++;
    const mate = !!at.closest('.mate');
    const side = [-0.2, 0.18, -0.02, 0.22, -0.16][n % 5];
    const turn = [-9, 8, -4, 6, -7][n % 5];
    const word = cls.includes('word');
    const r = size * (word ? 1.9 : cls === 'white' ? 2.3 : 3);
    const x = b.x + (mate ? 0 : b.w * side);
    let y = b.y + (mate ? -b.h * 0.12 : b.h * [-0.12, -0.02, 0.1, -0.16, 0.04][n % 5]);
    const num = `<b class="num ${cls}" style="font-size:${size}px">${text}</b>`;
    if (!flow) {
      const e = put(ink('splat', n) + num, x, y, r, r, turn);
      inward(e, x, size, String(text));
      return fleeting(e, blot(e, ms));
    }
    // 얼룩은 아래 칸의 뒤로, 숫자는 늘 맨 위에. 적의 숫자는 칸까지 내려오지 않는다
    y = Math.max(size * 0.65, Math.min((y < field.clientHeight ? field : app).clientHeight - size * 0.65, y));
    const stain = put(ink('splat', n), x, y, r, r, turn);
    const e = put(num, x, y, r, r, turn);
    e.classList.add('ch-hit');
    inward(e, x, size, String(text));
    stain.style.left = e.style.left;
    fleeting(e, blot(e, ms, stain));
  }
  /** 그 사람의 얼굴 위에 잠깐 찍히는 표식 */
  function brisk(who: string | undefined, g: string) {
    const b = mates.find((m) => m.dataset.hero === who);
    if (!b) return;
    const { x, y, w } = boxOf(b);
    const e = put(`${ink('splat', 2)}<span class="brisk">${GLYPH[g] ?? icon(g)}</span>`, x, y - w * 0.42, 92, 92);
    fleeting(e, anim(e, [{ transform: 'scale(1.7)', opacity: 0 }, { transform: 'none', opacity: 1, offset: 0.2 }, { transform: 'none', opacity: 1, offset: 0.7 }, { transform: 'translateY(-14px)', opacity: 0 }], 560));
    anim(b, [STILL, { transform: 'translate(8px, -14px)', offset: 0.3 }, STILL], 300);
  }
  let blinked = -BLINK_MS;
  /** 맞은 몸이 두 장면 번쩍인다 */
  function blink(lit: Element | null, dim = false) {
    const now = performance.now();
    if (now - blinked < BLINK_MS) return;
    blinked = now;
    // 벽화의 짐승은 뼈빛으로 조금만 밝아진다
    const o = dim ? 0.24 : 0.8;
    anim(lit, [{ opacity: o, visibility: 'visible' }, { opacity: o, visibility: 'visible', offset: 0.99 }, { opacity: 0 }], dim ? 90 : 50);
  }
  /** 큰 기술 동안 뒤가 어두워지고 맞을 적만 앞에 선다 */
  function spotlight(list: HTMLElement[], ms: number, behind = false) {
    const dark = $('.dark');
    const a = anim(dark, [{ opacity: 0 }, { opacity: 0.62, offset: 0.14 }, { opacity: 0.62, offset: 0.66 }, { opacity: 0 }], ms);
    if (!a) return;
    // 몸과 이름 사이에 그림이 서는 장면에서는 적을 앞으로 빼지 않고 어둠을 적들의 뒤에 깐다
    dark.classList.toggle('under', behind);
    if (behind) return;
    for (const f of list) f.classList.add('front');
    a.onfinish = a.oncancel = () => list.forEach((f) => f.classList.remove('front'));
  }
  /** 붓으로 그린 효과 하나(ink-fx) */
  function fx(at: Element | null, kind: string, turn = 0) {
    if (!at) return;
    const b = boxOf(at);
    const s = at.closest('.mate') ? b.w * 1.25 : Math.min(440, Math.max(170, Math.min(b.w, b.h) * 0.95));
    const p = maskAt(Art.fx[kind], 3, 3);
    const e = put(`<i class="fx" style="${p};inset:-5%"></i><i class="fx" style="${p};--c:${TINT[kind] ?? 'var(--bone)'}"></i>`, b.x, b.y, s, s, turn);
    fleeting(e, anim(e, [{ transform: `rotate(${turn - 14}deg) scale(.4)`, opacity: 0 }, { transform: `rotate(${turn}deg)`, opacity: 1, offset: 0.24 }, { transform: `rotate(${turn}deg) scale(1.05)`, opacity: 1, offset: 0.6 }, { transform: `rotate(${turn}deg) scale(1.16)`, opacity: 0 }], 360));
  }
  /** 칼자국: 때릴 때마다 다른 각도 */
  function slash(at: Element, n: number, big = false) {
    const b = boxOf(at);
    const s = Math.min(app.clientWidth * 0.98, Math.max(200, Math.min(b.w * 1.25, b.h * 0.95))) * (big ? 1.25 : 1);
    const turn = [-28, 34, -64, 12, 58][n % 5];
    sweep('slash', big ? 2 : [0, 1, 3][n % 3], b.x, b.y, s, s * (big ? 0.3 : 0.27), turn, 'var(--bone)');
  }
  /** 물이 갈라진다: 물결이 퍼지고, 솟을 때는 물줄기가 위로 튄다 */
  function splash(foe: HTMLElement, up: boolean) {
    if (calm.matches) return;
    const b = boxOf(foe);
    const y = b.y + b.h / 2;
    const c = '--c:#b9d3d6';
    for (let i = 0; i < 2; i++) {
      const w = b.w * (up ? 1.5 : 1.15);
      const e = put(ink('stroke', i * 2, c), b.x, y - 4 + i * 9, w, w * 0.11);
      fleeting(e, e.animate([{ transform: 'scale(.35, .6)', opacity: 0 }, { transform: 'scale(.7, 1)', opacity: 0.85, offset: 0.3 }, { transform: 'scale(1.1, .7)', opacity: 0 }], { duration: up ? 520 : 440, delay: i * 70, fill: 'both', easing: 'ease-out' }));
    }
    if (!up) return;
    for (let i = 0; i < 5; i++) {
      const s = (i - 2) / 2;
      const h = b.h * (0.62 - Math.abs(s) * 0.26);
      const e = put(ink('slash', i, c), b.x + s * b.w * 0.3, y - h / 2, h, h * 0.16);
      const at = `rotate(${-90 + s * 34}deg)`;
      fleeting(e, e.animate([{ transform: `translateY(${h * 0.5}px) ${at} scale(.2, .8)`, opacity: 0.95 }, { transform: `${at} scale(1)`, opacity: 0.9, offset: 0.4 }, { transform: `translate(${s * 26}px, ${h * 0.3}px) ${at} scale(.8, .5)`, opacity: 0 }], { duration: 480, delay: i * 14, fill: 'both', easing: 'cubic-bezier(.15,.8,.4,1)' }));
    }
  }
  /** 머리마다 한 번씩 문다: 획 하나가 왼쪽, 가운데, 오른쪽 차례로 */
  function bite(n: number) {
    const W = app.clientWidth;
    const H = app.clientHeight;
    const z = Math.min(H * 0.6, W * 1.1);
    const k = n % 3;
    sweep('claw', n, W / 2 + (k - 1) * z * 0.34, H * 0.42 + (k % 2) * 26, z, z * 0.2, [62, 92, 122][k], '#c22f20');
    anim($('.hurt', top), [{ opacity: 0.8 }, { opacity: 0 }], 260);
  }
  /** 적의 공격이 화면을 할퀸다 */
  function rake(big: boolean) {
    const W = app.clientWidth;
    const H = app.clientHeight;
    const z = Math.min(H * 0.66, W * 1.2) * (big ? 1.15 : 0.8);
    for (let i = 0; i < 3; i++) sweep('claw', i, W / 2 + (i - 1) * z * 0.25, H * 0.44 + (i - 1) * 10, z, z * 0.17, 112 + i * 5, '#c22f20', i * 26);
    anim($('.hurt', top), [{ opacity: 1 }, { opacity: 0 }], big ? 620 : 420);
  }
  const quake = (tier: Tier) => {
    shake(field, FEEL[tier].quake);
    shake(back, FEEL[tier].quake);
  };
  /** 배경과 적이 (x, y)로 당겨졌다가 돌아온다. 아래 명령 칸은 그대로다. 흔들림(transform)과 겹치게 scale만 쓴다 */
  function punch({ x, y }: { x: number; y: number }, tier: Tier, delay = 0, stay = FEEL[tier].stop) {
    const { zoom } = FEEL[tier];
    if (!zoom || !stage()) return;
    const ms = delay + ZOOM_IN + stay + ZOOM_BACK;
    const near = String(1 + zoom);
    for (const el of [field, back]) {
      el.style.transformOrigin = `${x - el.offsetLeft}px ${y - el.offsetTop}px`;
      el.animate([{ scale: '1' }, { scale: '1', offset: delay / ms, easing: 'cubic-bezier(.1,.9,.2,1)' }, { scale: near, offset: (delay + ZOOM_IN) / ms }, { scale: near, offset: (delay + ZOOM_IN + stay) / ms, easing: 'cubic-bezier(.4,0,.3,1)' }, { scale: '1' }], ms);
    }
  }
  const artBox = (i: number): Box => {
    const b = boxOf($('.art', foes[i]));
    b.y -= b.h * float(i);
    if (!sky) return b;
    // 떠 있으면 그만큼 위에, 떨어져 있으면 바닥에 누운 몸에
    if (foes[i].classList.contains('aloft')) b.y -= lifts[i];
    else if (foes[i].classList.contains('fell')) {
      const [w, low, slide] = lows[i] ?? [b.w, b.h * 0.5, 0];
      return { x: b.x + slide, y: b.y + b.h / 2 - low / 2, w, h: low };
    }
    return b;
  };
  const mateBox = (id: string): Box => boxOf($('.spot', mates.find((m) => m.dataset.hero === id)!));
  let reddened = -BLINK_MS;
  /** 적의 공격 한 번. k는 이어지는 공격의 몇 번째인지 */
  function strike(i: number, big: boolean, all: boolean, k: number, again = false, drink = false, early1 = false) {
    const { kind } = f0.foes[i];
    const tie = !!acts[i]?.bind;
    const blow = drink ? 'grasp' : (big && BIG_BLOWS[kind]) || (tie && TIE_BLOWS[kind]) || BLOWS[kind] || 'claw';
    const own = OWN_SOUNDS[kind];
    // 앞서 낸 소리가 있으면(lead) 다시 내지 않는다
    const early = (heat && early1) || (sea || court || manor || dune || !!heat || nest) && !calm.matches && (LEADS[kind]?.[all ? 'all' : big ? 'big' : 'hit'] !== undefined || (!!armed && big) || ((manor || dune || nest) && early1));
    if (heat && !early) cue(({ cinderhound: 'foe_bite', basaltape: 'foe_smash', magmacrab: 'foe_smash', lavagiant: 'foe_smash', sparkflock: 'foe_shot', ashwalker: 'foe_shot', lavaslug: 'foe_shot' } as Record<string, string>)[kind] ?? 'foe_slash');
    else if (own && own in SFX) cue(own);
    else if (!early && !(tusked && i === chief && (all || big))) play1(all ? 'foe_all' : BLOW_SOUNDS[blow]);
    const to = stage();
    if (!to) return false;
    const from = artBox(i);
    const wide = (acts[i]?.volt && VOLT_BLOWS[kind]) || WIDE_BLOWS[kind];
    // 되풀이하는 공격은 앞의 모습이 흙빛 그림자로 한 번 더 지나간다
    if (heat) {
      if (kind === 'phoenix' && (big || all)) to.caldera.impact(big);
      else if (kind === 'thunderbeast' && all) to.caldera.bolt(true);
      else to.volcano[kind]?.(from, k, kind);
    } else if (nest) {
      if (kind === 'blackdragon' && big) to.lair.breath(maw(i));
      else if ((kind === 'blackdragon' || kind === 'wyvern') && all) {
        if (!early1) to.lair.wings();
      } else if (kind === 'frostgiant' && big) {
        to.dragon.snowape(from, k, kind);
        to.dragon.frostgiant(from, k, kind);
      } else to.dragon[kind as keyof Scenes['dragon']](from, k, kind);
    } else if (caves && (all ? !!wide && wide in to.caveall : blow in to.cave)) {
      const draw = () => (all ? to.caveall[wide as keyof Scenes['caveall']] : to.cave[blow as keyof Scenes['cave']])(from, k, kind);
      if (again) to.ghost(draw);
      else draw();
    } else if (sea && (all ? !!wide && wide in to.abyssall : blow in to.abyss)) {
      (all ? to.abyssall[wide as keyof Scenes['abyssall']] : to.abyss[blow as keyof Scenes['abyss']])(from, k, kind);
    } else if (court && (all ? !!wide && wide in to.hellall : blow in to.hell)) {
      (all ? to.hellall[wide as keyof Scenes['hellall']] : to.hell[blow as keyof Scenes['hell']])(from, k, kind);
    } else if (manor && (all ? !!wide && wide in to.castleall : blow in to.castle)) {
      (all ? to.castleall[wide as keyof Scenes['castleall']] : to.castle[blow as keyof Scenes['castle']])(from, k, kind);
    } else if (dune && (all ? !!wide && wide in to.boneall : blow in to.bone)) {
      (all ? to.boneall[wide as keyof Scenes['boneall']] : to.bone[blow as keyof Scenes['bone']])(from, k, kind);
    } else if (all) {
      if (wide === 'scream') to.foes.scream(from);
      else if (wide && wide in to.skies) to.skies[wide as keyof Scenes['skies']](from, k, kind);
      else if (wide && wide in to.starry) to.starry[wide as keyof Scenes['starry']](from, k, kind);
      else if (wide && wide in to.spans) to.spans[wide as keyof Scenes['spans']](from, k, kind);
      else if (wide && wide in to.sweeps) to.sweeps[wide as keyof Scenes['sweeps']](from, k, kind);
      else if (wide && wide in to.wide) to.wide[wide as keyof Scenes['wide']](from, k, tie);
      else to.foes.all(from, (wide as 'venom') ?? 'quake');
    } else if (blow in to.star) to.star[blow as keyof Scenes['star']](rider && i === chief ? { ...from, x: from.x + from.w * (rider.tip[0] / 100 - 0.5), y: from.y + from.h * (rider.tip[1] / 100 - 0.5) } : from, k, kind);
    else if (blow in to.cloud) to.cloud[blow as keyof Scenes['cloud']](from, k, kind);
    else if (blow in to.prism) to.prism[blow as keyof Scenes['prism']](from, k, kind);
    else if (blow in to.cliff) to.cliff[blow as keyof Scenes['cliff']](from, k, kind);
    else if (blow in to.wood) to.wood[blow as keyof Scenes['wood']](from, k, tie);
    else if (blow === 'bite') to.foes.bite(big, undefined, kindOf(i).heads ? k : -1);
    else if (blow === 'smash') to.foes.smash(big);
    else if (blow === 'charge') to.foes.charge();
    else if (blow === 'shot') to.foes.shot(from, big);
    else if (blow === 'sting') to.foes.sting(k);
    else to.foes.slash(big, blow === 'blade');
    return true;
  }
  // 이어지는 공격에서는 붉은 가장자리를 1초에 세 번 넘게 켜지 않는다
  function flashHurt(big: boolean, again = false) {
    const now = performance.now();
    if (now - reddened >= BLINK_MS) {
      reddened = now;
      anim($('.hurt', top), [{ opacity: again ? 0.5 : big ? 1 : 0.75 }, { opacity: 0 }], big ? 620 : 380);
    }
  }
  /** 앞서 내는 소리: 닿기까지 ms가 남았을 때 부른다 */
  const lead = (kind: string, how: 'hit' | 'all' | 'big', ms: number) => {
    const l = LEADS[kind];
    if (l?.[how] === undefined) return;
    window.setTimeout(() => !gone() && cue(l.key), Math.max(0, ms - l[how]!));
  };
  /** 크라켄의 팔이 움직이는 차례: 앞의 큰 다리들부터 좌우를 번갈아 */
  const STRIKES = [7, 4, 5, 6];
  /** 물속의 적이 공격을 시작한다. 닿는 때까지의 시간을 돌려준다. 따로 할 것이 없으면 0 */
  function wind1(i: number, all: boolean, big: boolean) {
    const { kind } = f0.foes[i];
    const how = all ? 'all' : big ? 'big' : 'hit';
    const to = stage();
    const art = $('.art', foes[i]);
    const box = artBox(i);
    if (armed && i === chief) {
      if (big) {
        cue('trip_slam');
        to?.deep.looming(SLAM_MS);
        for (const n of [0, 1, 2, 3, 7, 4]) whip(n, SLAM_MS, 1.5);
        timed(art, [STILL, { transform: 'translateY(2%) scale(1.01, .97)', offset: 0.2 }, { transform: 'translateY(-4%) scale(1.03, 1.05)', offset: 0.44, easing: 'cubic-bezier(.8,0,1,.7)' }, { transform: 'translateY(3%) scale(1.04, .95)', offset: 0.62 }, STILL], SLAM_MS / 0.62);
        return SLAM_MS;
      }
      if (all) {
        lead(kind, how, DRAWN_MS);
        window.setTimeout(() => !gone() && play1('foe_all'), DRAWN_MS - 60);
        to?.deep.drawnback(DRAWN_MS);
        for (let n = 0; n < 8; n++) whip(n, DRAWN_MS, 0.8);
        timed(art, [STILL, { transform: 'translateX(2.4%) rotate(1deg)', offset: 0.34, easing: 'cubic-bezier(.7,0,.9,.4)' }, { transform: 'translateX(-2.6%) rotate(-1.4deg) scale(1.03)', offset: 0.54 }, STILL], DRAWN_MS / 0.52);
        return DRAWN_MS;
      }
      lead(kind, how, 200);
      whip(STRIKES[0], 200);
      timed(art, [STILL, { transform: 'translateY(1.4%) scale(1.02, .985)', offset: 0.4 }, { transform: 'translateY(.6%) scale(1.03)', offset: 0.7 }, STILL], 900);
      return 200;
    }
    if (kind === 'siren' && (all || big)) {
      const ms = LEADS.siren.all!;
      lead(kind, how, ms);
      to?.deep.sung(box, ms, big);
      timed(art, [STILL, { transform: 'translateY(-2.4%) rotate(-1.2deg)', offset: 0.3 }, { transform: 'translateY(-3.4%) rotate(1.4deg) scale(1.02)', offset: 0.66, easing: 'cubic-bezier(.7,0,.9,.4)' }, { transform: `translateY(4%) scale(${big ? 1.2 : 1.1})`, offset: 0.78 }, STILL], ms / 0.74);
      return ms;
    }
    if (kind === 'netcaster') {
      const ms = LEADS.netcaster.hit!;
      lead(kind, how, ms);
      to?.deep.thrown(box, ms, all);
      timed(art, [STILL, { transform: 'translateX(-3%) rotate(-4deg)', offset: 0.24, easing: 'cubic-bezier(.7,0,.9,.4)' }, { transform: 'translate(3%, 4%) rotate(5deg) scale(1.1)', offset: 0.5 }, STILL], ms / 0.5);
      return ms;
    }
    if (kind === 'angler' && big && to) {
      lead(kind, how, LURE_MS);
      const at = Art.lure[kind];
      to.deep.lured(box, LURE_MS, [box.x + box.w * (at[0] / 100 - 0.5), box.y + box.h * (at[1] / 100 - 0.5)]);
      timed(art, [STILL, { transform: 'translateY(-1%) scale(.95)', offset: 0.5, easing: 'cubic-bezier(.8,0,.9,.4)' }, { transform: 'translateY(10%) scale(1.5)', offset: 0.74 }, STILL], LURE_MS / 0.7);
      return LURE_MS;
    }
    lead(kind, how, big ? 250 : 170);
    return 0;
  }
  /** 소리가 먼저 나는 공격의 움츠림: 닿는 때까지의 시간. 따로 할 것이 없으면 0 */
  function heft(i: number, all: boolean, big: boolean) {
    const { kind } = f0.foes[i];
    const how = all ? 'all' : big ? 'big' : 'hit';
    const ms = LEADS[kind]?.[how];
    if (ms === undefined) return 0;
    lead(kind, how, ms);
    const art = $('.art', foes[i]);
    if (big) {
      stage()?.judge.hurled(artBox(i), ms);
      timed(art, [STILL, { transform: 'translateX(-4%) rotate(-7deg) scale(1.02)', offset: 0.24, easing: 'cubic-bezier(.7,0,.9,.4)' }, { transform: 'translate(3%, 3%) rotate(8deg) scale(1.08)', offset: 0.42 }, STILL], ms / 0.7);
    } else if (all) timed(art, [STILL, { transform: 'translateY(3%) scale(1.05, .92)', offset: 0.36, easing: 'cubic-bezier(.7,0,.9,.4)' }, { transform: 'translateY(-4%) scale(1.02, 1.1)', offset: 0.56 }, STILL], ms / 0.52);
    else timed(art, [STILL, { transform: 'translateY(9%) scale(1.24)', offset: 0.22, easing: 'cubic-bezier(.2,.8,.3,1)' }, { transform: 'translate(-3%, 10%) scale(1.28) rotate(-3deg)', offset: 0.36 }, { transform: 'translate(3%, 10%) scale(1.28) rotate(3deg)', offset: 0.56 }, { transform: 'translateY(11%) scale(1.32)', offset: 0.74 }, STILL], 560);
    return ms;
  }
  /** 흡혈이 있는 곳의 움츠림: 소리를 내고 닿는 때까지의 시간을 돌려준다. 따로 할 것이 없으면 0 */
  function stalk(i: number, how: 'hit' | 'all' | 'big', hits1: number) {
    const { kind } = f0.foes[i];
    const own = NIGHTS[kind]?.[how];
    if (!own || (kind === 'werewolf' && hits1 !== 3)) return 0;
    const [key, ms] = own;
    cue(key);
    const art = $('.art', foes[i]);
    const box = artBox(i);
    const to = stage();
    if (kind === 'vampire' && how === 'all') {
      // 몸이 박쥐로 풀려 모두를 스치고 돌아와 다시 선다
      to?.parlor.scattered(box, ms);
      timed(art, [STILL, { transform: 'scale(1.03, .97)', opacity: 1, offset: 0.06 }, { transform: 'scale(1.12)', opacity: 0, offset: 0.24 }, { transform: 'scale(1.08)', opacity: 0, offset: 0.68 }, { transform: 'none', opacity: 1 }], ms * 2.6);
      window.setTimeout(() => !gone() && stage()?.parlor.regathered(artBox(i), 480), ms * 1.35);
    } else if (kind === 'vampire') {
      // 망토가 화면을 덮으며 촛불이 하나씩 꺼지고, 걷히면 다시 켜진다
      douse(ms * 0.9);
      to?.parlor.curtain(box, ms);
      timed(art, [STILL, { transform: 'translateY(-1.6%) scale(1.02, 1.03)', offset: 0.3 }, { transform: 'translateY(-2%) scale(1.05, 1.06)', offset: 0.5, easing: 'cubic-bezier(.8,0,1,.6)' }, { transform: 'translateY(3%) scale(1.12, 1.08)', offset: 0.64 }, STILL], ms / 0.62);
      relight(1150, ms + 420);
    } else if (kind === 'chandspider') {
      // 줄을 타고 위로 사라졌다가 통째로 떨어진다
      to?.parlor.dropped(ms, kind);
      timed(art, [STILL, { transform: 'translateY(4%) scale(1.04, .94)', opacity: 1, offset: 0.1, easing: 'cubic-bezier(.6,0,.9,.4)' }, { transform: 'translateY(-120%)', opacity: 0, offset: 0.34 }, { transform: 'translateY(-60%)', opacity: 0, offset: 0.66 }, { transform: 'translateY(4%) scale(1.06, .92)', opacity: 1, offset: 0.84 }, STILL], ms / 0.56);
    } else if (how === 'all') timed(art, [STILL, { transform: 'translateY(3%) scale(1.05, .92)', offset: 0.36, easing: 'cubic-bezier(.7,0,.9,.4)' }, { transform: 'translateY(-4%) scale(1.02, 1.1)', offset: 0.56 }, STILL], ms / 0.52);
    else {
      const z = foes[i].style.zIndex;
      foes[i].style.zIndex = '30';
      const a = timed(art, [STILL, { transform: 'translateY(9%) scale(1.22)', offset: 0.2, easing: 'cubic-bezier(.2,.8,.3,1)' }, { transform: 'translate(-3%, 10%) scale(1.26) rotate(-3deg)', offset: 0.4 }, { transform: 'translate(3%, 10%) scale(1.26) rotate(3deg)', offset: 0.6 }, { transform: 'translateY(10%) scale(1.28)', offset: 0.78 }, STILL], ms + 520);
      if (a) a.onfinish = a.oncancel = () => (foes[i].style.zIndex = z);
    }
    return ms;
  }
  /** 군주의 앞발 하나: 소리를 내고 ms 뒤에 닿게 든다. n은 몇 번째인지(왼발, 오른발) */
  function pawed(i: number, n: number, ms: number) {
    const s = n % 2 ? 1 : -1;
    window.setTimeout(() => !gone() && cue(DUNES.sphinx.hit![0]), Math.max(0, ms - DUNES.sphinx.hit![1]));
    timed($('.art', foes[i]), [STILL, { transform: `translate(${s * -1.4}%, -2.6%) rotate(${s * -2.2}deg) scale(1.02, 1.03)`, offset: 0.24, easing: 'cubic-bezier(.8,0,1,.6)' }, { transform: `translate(${s * 1.6}%, 3.4%) rotate(${s * 2}deg) scale(1.05, .96)`, offset: 0.42 }, { transform: `translate(${s}%, 2.4%) rotate(${s}deg) scale(1.03, .98)`, offset: 0.62 }, STILL], ms / 0.4);
  }
  /** 모래늪이 있는 곳의 움츠림: 소리를 내고 닿는 때까지의 시간을 돌려준다. 따로 할 것이 없으면 0 */
  function prowl(i: number, how: 'hit' | 'all' | 'big') {
    const { kind } = f0.foes[i];
    const own = DUNES[kind]?.[how];
    if (!own) return 0;
    const [key, ms] = own;
    const art = $('.art', foes[i]);
    const box = artBox(i);
    const to = stage();
    if (kind === 'sphinx' && how === 'hit') {
      pawed(i, 0, ms);
      return ms;
    }
    cue(key);
    if (kind === 'sphinx' && how === 'big') {
      // 몸을 일으켜 위로 사라지고, 그림자가 먼저 우리를 덮은 뒤 떨어진다
      to?.waste.leapt(box, ms);
      timed(art, [STILL, { transform: 'translateY(3%) scale(1.04, .93)', opacity: 1, offset: 0.12, easing: 'cubic-bezier(.5,0,.8,.4)' }, { transform: 'translateY(-46%) scale(1.12)', opacity: 1, offset: 0.3 }, { transform: 'translateY(-92%) scale(1.18)', opacity: 0, offset: 0.37 }, { transform: 'translateY(-70%) scale(1.3)', opacity: 0, offset: 0.5, easing: 'cubic-bezier(.8,0,1,.7)' }, { transform: 'translateY(4%) scale(1.16, 1.06)', opacity: 1, offset: 0.585 }, { transform: 'translateY(3%) scale(1.1, .97)', opacity: 1, offset: 0.72 }, STILL], ms / 0.58);
    } else if (kind === 'sandworm') {
      // 땅속으로 꺼졌다가 발밑에서 솟구친다
      to?.waste.tremor(ms);
      timed(field, [STILL, ...[2, -2, 3, -3, 4, -4].map((x) => ({ transform: `translateX(${x}px)` })), STILL], ms);
      timed(art, [STILL, { transform: 'translateY(8%) scale(1.03, .94)', opacity: 1, offset: 0.14, easing: 'cubic-bezier(.6,0,.9,.4)' }, { transform: 'translateY(78%) scale(.94, .7)', opacity: 0, offset: 0.32 }, { transform: 'translateY(60%) scale(.96, .8)', opacity: 0, offset: 0.72 }, STILL], ms / 0.48);
    } else if (how === 'all') {
      to?.waste.rising(box, ms, lordly(i));
      timed(art, [STILL, { transform: 'translateY(2.4%) scale(1.04, .94)', offset: 0.3, easing: 'cubic-bezier(.7,0,.9,.4)' }, { transform: 'translateY(-3%) scale(1.02, 1.07)', offset: 0.52 }, STILL], ms / 0.5);
    } else {
      // 떼와 칼잡이: 낮게 미끄러지듯 앞으로 온다
      const z = foes[i].style.zIndex;
      foes[i].style.zIndex = '30';
      const a = timed(art, [STILL, { transform: 'translate(-5%, 8%) scale(1.2) rotate(-4deg)', offset: 0.18, easing: 'cubic-bezier(.2,.8,.3,1)' }, { transform: 'translate(5%, 10%) scale(1.26) rotate(4deg)', offset: 0.5 }, { transform: 'translate(2%, 9%) scale(1.22)', offset: 0.72 }, STILL], ms + 460);
      if (a) a.onfinish = a.oncancel = () => (foes[i].style.zIndex = z);
    }
    return ms;
  }
  /** 위에서부터 y%까지 모래가 되어 없어진 몸: 무너지는 선이 울퉁불퉁하다 */
  const EDGE = [6, -5, 9, 1, -9, 4, 12, -3, 7, -11, 2, 10, -6, 3, -8, 8];
  const worn1 = (y: number) => `polygon(${EDGE.map((e, n) => `${(-20 + (140 * n) / (EDGE.length - 1)).toFixed(1)}% ${y < 0 ? y - 20 : y + e}%`).join(', ')}, 120% 120%, -20% 120%)`;
  /** 쓰러진 몸이 모래로 무너져 흘러내린다 */
  async function sifts(i: number) {
    const b = foes[i];
    const what = Art.dry[f0.foes[i].kind] ?? '';
    play1('trip_foe_die');
    if (what === 'bone' || what === 'linen') cue('trip_dry');
    stage()?.waste.sifted(artBox(i), what, CRUMBLE_MS);
    const s1 = i % 2 ? 1 : -1;
    const a = timed($('.art', b), [{ transform: 'none', opacity: 1, clipPath: worn1(-30) }, { transform: `translateX(${s1 * 5}px) rotate(${s1 * 2}deg)`, opacity: 1, clipPath: worn1(-10), offset: 0.18 }, { transform: `translateY(8%) rotate(${s1 * 3}deg) scale(1.03, .9)`, opacity: 1, clipPath: worn1(34), offset: 0.6 }, { transform: `translateY(20%) rotate(${s1 * 3}deg) scale(1.08, .66)`, opacity: 0, clipPath: worn1(88) }], CRUMBLE_MS);
    await wait(CRUMBLE_MS - 60);
    if (a) void a.finished.then(() => a.cancel(), () => 0);
  }
  /** 군주가 앞발을 꿇고, 돌에 금이 가며 머리부터 모래로 무너져 쌓인다 */
  async function lordTopples(i: number) {
    const b = foes[i];
    const art = $('.art', b);
    play1('trip_lord_die');
    tuck(true);
    b.classList.add('front');
    timed(art, [STILL, ...[3, -3, 3, -2].map((x) => ({ transform: `translateX(${x}px)` })), { transform: 'translateY(4%) rotate(-1.4deg)' }], 460)?.effect!.updateTiming({ fill: 'forwards' });
    await wait(460);
    cue('trip_dry');
    quake('big');
    stage()?.waste.lordSifted(artBox(i), TOPPLE_MS);
    const a = timed(art, [{ transform: 'translateY(4%) rotate(-1.4deg)', opacity: 1, clipPath: worn1(-10) }, { transform: 'translateY(6%) rotate(-1.8deg) scale(1.01, .98)', opacity: 1, clipPath: worn1(0), offset: 0.24 }, { transform: 'translateY(11%) rotate(-2.2deg) scale(1.03, .9)', opacity: 1, clipPath: worn1(52), offset: 0.72 }, { transform: 'translateY(16%) rotate(-2.4deg) scale(1.05, .82)', opacity: 0, clipPath: worn1(94) }], TOPPLE_MS);
    await wait(TOPPLE_MS * 0.55);
    quake('mid');
    await wait(TOPPLE_MS * 0.45 - 40);
    if (a) void a.finished.then(() => art.getAnimations().forEach((x) => x.cancel()), () => 0);
  }
  /** 실이 닿았다: 마신 적만 어둠 앞으로 떠오르고 실의 빛이 발치에서 머리로 몸을 타고 오른다 */
  function glut(i: number, big: boolean) {
    if (calm.matches) return;
    foes[i].classList.add('vl-lit');
    const glow = document.createElement('i');
    glow.className = 'sil vl-rise';
    glow.style.cssText = mask(`foe-${f0.foes[i].kind}`);
    $('.body', foes[i]).append(glow);
    const ms = big ? 620 : 480;
    const a = glow.animate([{ backgroundPosition: '0 340%', opacity: 1 }, { opacity: 1, offset: 0.7 }, { backgroundPosition: '0 -240%', opacity: 0 }], { duration: ms, easing: 'ease-out' });
    a.onfinish = a.oncancel = () => {
      glow.remove();
      foes[i].classList.remove('vl-lit');
    };
  }
  /** 쓰러진 몸이 꺼진 촛불처럼 어두워지며 스러진다 */
  async function fades(i: number) {
    const b = foes[i];
    const what = stuffOf(i);
    play1('trip_foe_die');
    if (what === 'white' || what === 'gilt') cue('trip_brittle');
    stage()?.parlor.faded(artBox(i), what);
    const s1 = i % 2 ? 1 : -1;
    const a = timed($('.art', b), [STILL, { transform: `translateX(${s1 * 5}px) rotate(${s1 * 3}deg)`, opacity: 1, offset: 0.16 }, { transform: `translateY(4%) rotate(${s1 * 4}deg) scale(.99, .97)`, opacity: 1, offset: 0.5 }, { transform: `translateY(9%) rotate(${s1 * 5}deg) scale(.96, .9)`, opacity: 0 }], FADE_MS);
    anim($('.body > .sil:not(.flare)', b), [{ opacity: 0, visibility: 'visible' }, { opacity: 0.9, visibility: 'visible', offset: 0.5 }, { opacity: 0.95, visibility: 'visible' }], FADE_MS + 60);
    await wait(FADE_MS - 60);
    if (a) void a.finished.then(() => a.cancel(), () => 0);
  }
  /** 촛불이 하나씩 꺼지고, 군주의 몸이 박쥐가 되어 부서진 창의 달빛 속으로 흩어진다. 이긴 화면이 뜰 때까지 방은 어둡다 */
  async function lordScatters(i: number) {
    const b = foes[i];
    const art = $('.art', b);
    play1('trip_lord_die');
    tuck(true);
    b.classList.add('front');
    timed(art, [STILL, ...[5, -6, 7, -6].map((x) => ({ transform: `translateX(${x}px)` })), { transform: 'translateY(2%) rotate(-1.2deg)' }], 460)?.effect!.updateTiming({ fill: 'forwards' });
    douse(900);
    quake('big');
    await wait(240);
    stage()?.parlor.lordFaded(artBox(i), DAWN_MS);
    await wait(220);
    const a = timed(art, [{ transform: 'translateY(2%) rotate(-1.2deg)', opacity: 1 }, { transform: 'translateY(1%) scale(1.01)', opacity: 1, offset: 0.34 }, { transform: 'translateY(-5%) scale(1.05, 1.08)', opacity: 0, offset: 0.82 }, { transform: 'translateY(-5%) scale(1.05, 1.08)', opacity: 0 }], DAWN_MS);
    anim($('.body > .sil:not(.flare)', b), [{ opacity: 0, visibility: 'visible' }, { opacity: 0.55, visibility: 'visible', offset: 0.22 }, { opacity: 0.9, visibility: 'visible', offset: 0.7 }, { opacity: 0.95, visibility: 'visible' }], DAWN_MS + 60);
    await wait(DAWN_MS - 40);
    if (a) void a.finished.then(() => art.getAnimations().forEach((x) => x.cancel()), () => 0);
  }
  /** 도장이 떨어질 가로 자리: 맞을 사람 쪽으로 치우친다 */
  const sealAt = (id?: string) => {
    const W = app.clientWidth;
    return id ? W / 2 + (mateBox(id).x - W / 2) * 0.82 : W * 0.5;
  };
  /** 낙인 위에 도장이 찍힌다 */
  function sealed(i: number, id: string) {
    const to = stage();
    if (!to) return false;
    to.judge.lands(sealAt(id), true, lordly(i));
    reddened = performance.now();
    anim($('.hurt', top), [{ opacity: 1 }, { opacity: 0 }], 620);
    return true;
  }
  /** 쓰러진 몸이 타서 재가 된다 */
  async function ashes(i: number) {
    const b = foes[i];
    const what = Art.made[f0.foes[i].kind] ?? '';
    play1('trip_foe_die');
    if (what) cue(`trip_${what}`);
    stage()?.judge.ashed(artBox(i), what);
    const s = i % 2 ? 1 : -1;
    const a = timed($('.art', b), [STILL, { transform: `translateX(${s * 5}px) rotate(${s * 3}deg)`, opacity: 1, offset: 0.16 }, { transform: `translateY(5%) rotate(${s * 4}deg) scale(1, .95)`, opacity: 1, offset: 0.55 }, { transform: `translateY(12%) rotate(${s * 5}deg) scale(1.04, .8)`, opacity: 0 }], ASH_MS);
    anim($('.body > .sil:not(.flare)', b), [{ opacity: 0, visibility: 'visible' }, { opacity: 0.9, visibility: 'visible', offset: 0.5 }, { opacity: 0.95, visibility: 'visible' }], ASH_MS + 60);
    await wait(ASH_MS - 60);
    if (a) void a.finished.then(() => a.cancel(), () => 0);
  }
  /** 군주가 힘을 잃고 주저앉으며 봉이 떨어지고, 쌓인 장부가 타오른 뒤 몸이 재로 무너진다 */
  async function lordRuins(i: number) {
    const b = foes[i];
    const art = $('.art', b);
    play1('trip_lord_die');
    anim($('.dark'), [{ opacity: 0 }, { opacity: 0.6, offset: 0.15 }, { opacity: 0.6, offset: 0.78 }, { opacity: 0 }], 520 + RUIN_MS);
    b.classList.add('front');
    timed(art, [STILL, ...[5, -6, 7, -6].map((x) => ({ transform: `translateX(${x}px)` })), { transform: 'translateY(3%) rotate(-1.6deg)' }], 460)?.effect!.updateTiming({ fill: 'forwards' });
    await wait(460);
    cue('trip_iron');
    quake('big');
    stage()?.judge.lordAshed(artBox(i), RUIN_MS);
    const a = timed(art, [{ transform: 'translateY(3%) rotate(-1.6deg)', opacity: 1 }, { transform: 'translateY(6%) rotate(-2.4deg) scale(1.01, .97)', opacity: 1, offset: 0.55 }, { transform: 'translateY(18%) rotate(-3deg) scale(1.03, .82)', opacity: 0 }], RUIN_MS);
    anim($('.body > .sil:not(.flare)', b), [{ opacity: 0, visibility: 'visible' }, { opacity: 0.88, visibility: 'visible', offset: 0.55 }, { opacity: 0.95, visibility: 'visible' }], RUIN_MS + 60);
    await wait(RUIN_MS * 0.6);
    quake('mid');
    await wait(RUIN_MS * 0.4 - 40);
    if (a) void a.finished.then(() => art.getAnimations().forEach((x) => x.cancel()), () => 0);
  }
  /** 쓰러진 몸이 어둠에 잠긴다: 무거운 것은 가라앉고 떠 있던 것은 떠오른다 */
  async function drowns(i: number) {
    const b = foes[i];
    const sinks = !Art.hover[f0.foes[i].kind];
    play1('trip_foe_die');
    stage()?.deep.drowned(artBox(i), sinks);
    const s = i % 2 ? 1 : -1;
    const a = timed($('.art', b), [STILL, { transform: `translateY(${sinks ? -2 : 2}%) rotate(${s * 4}deg) scale(1.02, .98)`, opacity: 1, offset: 0.2 }, { transform: `translateY(${sinks ? 9 : -8}%) rotate(${s * 9}deg) scale(.96)`, opacity: 1, offset: 0.62 }, { transform: `translateY(${sinks ? 17 : -20}%) rotate(${s * 13}deg) scale(.9)`, opacity: 0 }], DROWN_MS);
    anim($('.body > .sil:not(.flare)', b), [{ opacity: 0, visibility: 'visible' }, { opacity: 0.86, visibility: 'visible', offset: 0.6 }, { opacity: 0.9, visibility: 'visible' }], DROWN_MS + 60);
    await wait(DROWN_MS - 60);
    if (a) void a.finished.then(() => a.cancel(), () => 0);
  }
  /** 다리가 하나씩 힘을 잃고 눈빛이 꺼진 뒤, 몸이 골짜기 아래로 가라앉는다 */
  async function lordFounders(i: number) {
    const b = foes[i];
    const art = $('.art', b);
    play1('trip_lord_die');
    anim($('.dark'), [{ opacity: 0 }, { opacity: 0.6, offset: 0.15 }, { opacity: 0.6, offset: 0.78 }, { opacity: 0 }], 900 + FOUNDER_MS);
    b.classList.add('front', 'ab-dying');
    timed(art, [STILL, ...[6, -7, 8, -8, 6].map((x) => ({ transform: `translateX(${x}px) rotate(${x * 0.08}deg)` })), STILL], 820);
    const limp1: Animation[] = [];
    for (const [k, n] of [2, 0, 3, 1, 6, 5, 4, 7].entries()) {
      const e = armOf(n);
      const s = [2, 3, 4].includes(n) ? 1 : -1;
      const at = boxOf(e);
      stage()?.deep.slackened(at.x, at.y, at.w);
      const a = timed(e, [STILL, { transform: `rotate(${s * -5}deg)`, offset: 0.25 }, { transform: `rotate(${s * (n > 3 ? 8 : 15)}deg) scale(.99, 1.02)` }], 640);
      a?.effect!.updateTiming({ fill: 'forwards' });
      if (a) limp1.push(a);
      if (k % 3 === 0) quake('small');
      await wait(92);
    }
    b.classList.add('ab-blind');
    await wait(180);
    stage()?.deep.foundered(artBox(i), FOUNDER_MS);
    vfx?.hold(FEEL.big.stop, PEAK_MS);
    punch(artBox(i), 'lord', PEAK_MS);
    sink(12);
    const a = timed(art, [{ transform: 'none', opacity: 1 }, { transform: 'translateY(-2%) rotate(-1.4deg)', opacity: 1, offset: 0.14, easing: 'cubic-bezier(.5,0,.9,.6)' }, { transform: 'translateY(34%) rotate(3.4deg) scale(.95)', opacity: 1, offset: 0.7 }, { transform: 'translateY(58%) rotate(5deg) scale(.9)', opacity: 0 }], FOUNDER_MS);
    a?.effect!.updateTiming({ fill: 'forwards' });
    anim($('.body > .sil:not(.flare)', b), [{ opacity: 0, visibility: 'visible' }, { opacity: 0.8, visibility: 'visible', offset: 0.7 }, { opacity: 0.9, visibility: 'visible' }], FOUNDER_MS + 80);
    await wait(FOUNDER_MS);
  }
  /** 화면이 한 번 무겁게 내려앉는다. 흔들림(transform)과 겹치게 translate만 쓴다 */
  function sink(px: number) {
    if (calm.matches) return;
    for (const el of [field, back]) el.animate([{ translate: '0 0', easing: 'cubic-bezier(.1,.9,.2,1)' }, { translate: `0 ${px}px`, offset: 0.16 }, { translate: `0 ${px}px`, offset: 0.3, easing: 'cubic-bezier(.4,0,.3,1)' }, { translate: `0 ${px * -0.2}px`, offset: 0.66 }, { translate: '0 0' }], 620);
  }
  /** 발을 들었다가 구른다. 닿는 때까지의 시간을 돌려준다 */
  function tread(i: number) {
    cue('trip_stomp');
    timed($('.art', foes[i]), [STILL, { transform: 'translateY(-1.6%) rotate(1.1deg) scale(1.006, 1.012)', offset: 0.3 }, { transform: 'translateY(-3.4%) rotate(2.2deg) scale(1.012, 1.03)', offset: 0.5, easing: 'cubic-bezier(.8,0,1,.6)' }, { transform: 'translateY(1.8%) rotate(-.6deg) scale(1.02, .97)', offset: 0.62 }, { transform: 'translateY(1.2%) scale(1.014, .98)', offset: 0.74 }, STILL], STOMP_MS / 0.62);
    return STOMP_MS;
  }
  /** 달려와 얼굴이 화면을 덮을 만큼 커졌다가 물러난다 */
  function chargeIn(i: number) {
    const b = foes[i];
    const art = $('.art', b);
    const at = boxOf(art);
    cue('trip_charge');
    if (!('trip_charge' in SFX)) play1('foe_smash');
    // 머리의 가운데가 들판의 가운데로 온다
    const near = Math.max(1.7, Math.min(2.5, (app.clientWidth * 1.5) / at.w));
    const foot = at.y + at.h / 2;
    const to = `translate(${Math.round(app.clientWidth / 2 - at.x + 0.06 * at.w * near)}px, ${Math.round(field.clientHeight * 0.5 - (foot - 0.7 * at.h * near))}px)`;
    const z = b.style.zIndex;
    b.style.zIndex = '30';
    const a = timed(art, [STILL, { transform: 'translate(2.4%, -1%) scale(.94) rotate(1.4deg)', offset: 0.2 }, { transform: 'translate(2.8%, -1%) scale(.93) rotate(1.6deg)', offset: 0.3, easing: 'cubic-bezier(.7,0,.9,.5)' }, { transform: `${to} scale(${near})`, offset: 0.52 }, { transform: `${to} scale(${(near * 1.03).toFixed(3)})`, offset: 0.64, easing: 'cubic-bezier(.3,0,.2,1)' }, STILL], CHARGE_MS / 0.52);
    if (a) a.onfinish = a.oncancel = () => (b.style.zIndex = z);
    else b.style.zIndex = z;
    return CHARGE_MS - 30;
  }
  /** 벽화의 몸이 벽에서 떨어지는 그림처럼 조각조각 무너진다. 조각은 미리 붙여 두고(그림을 푸는 동안 몸이 비지 않게), 돌려준 것을 부르면 떨어진다 */
  function crumble(i: number) {
    const foe = foes[i];
    const { kind } = f0.foes[i];
    if (calm.matches) return () => {};
    const a = $('.art', foe);
    const list = lordly(i) ? shardsOf(7, 5) : shardsOf(4, 4);
    const box = document.createElement('div');
    box.className = 'shards cv-fall';
    box.style.cssText = `width:${a.style.width};height:${a.style.height};opacity:.01`;
    box.innerHTML = list.map((p) => `<i style="background-image:url(${src(`foe-${kind}`)});transform-origin:${p.x}% ${p.y}%;clip-path:${p.clip}"></i>`).join('');
    foe.append(box);
    const h = parseFloat(a.style.height);
    const slow = lordly(i) ? 1.9 : 1.35;
    return () => {
      box.style.opacity = '';
      let last: Animation | undefined;
      let latest = -1;
      const all = artBox(i);
      [...box.children].forEach((e, n) => {
        const p = list[n];
        const side = p.x / 100 - 0.5;
        // 아래 조각부터 떨어져 바닥에 부딪혔다가 가라앉는다
        const down = h * (0.95 - p.y / 100);
        const turn = side * 70 + (((n * 5) % 7) - 3) * 9;
        const late = ((1 - p.y / 100) * 180 + ((n * 3) % 5) * 16) * slow;
        const w = e.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${side * 14}px, 5px) rotate(${turn * 0.08}deg)`, opacity: 1, offset: 0.2, easing: 'cubic-bezier(.5,0,.9,.6)' }, { transform: `translate(${side * h * 0.3}px, ${down}px) rotate(${turn}deg)`, opacity: 1, offset: 0.66 }, { transform: `translate(${side * h * 0.34}px, ${down * 0.97}px) rotate(${turn * 1.1}deg)`, opacity: 1, offset: 0.76 }, { transform: `translate(${side * h * 0.35}px, ${down + 12}px) rotate(${turn * 1.1}deg) scale(.86)`, opacity: 0 }], { duration: 820 * slow, delay: late, fill: 'both' });
        // 갈라지는 가장자리에서 작은 돌이 먼저 떨어진다
        stage()?.echoing.chipped(all.x + (p.edge[0] / 100 - 0.5) * all.w, all.y + (p.edge[1] / 100 - 0.5) * all.h, all.w, late);
        if (late > latest) [last, latest] = [w, late];
      });
      if (last) last.onfinish = last.oncancel = () => window.setTimeout(() => box.remove(), 200);
    };
  }
  /** 몸의 빛이 한껏 밝아졌다가 꺼지고, 돌이 된 몸이 무너진다 */
  async function lordCrumbles(i: number) {
    const b = foes[i];
    const art = $('.art', b);
    play1('trip_lord_die');
    anim($('.dark'), [{ opacity: 0 }, { opacity: 0.6, offset: 0.15 }, { opacity: 0.6, offset: 0.75 }, { opacity: 0 }], 2800);
    b.classList.add('front', 'cv-dying');
    timed(art, [STILL, ...[3, -4, 5, -5, 6].map((x) => ({ transform: `translateX(${x}px) rotate(${x * 0.06}deg)` })), STILL], 760);
    const fall = crumble(i);
    for (let k = 0; k < 4; k++) {
      b.dataset.cracks = String(k + 2);
      stage()?.echoing.splits(artBox(i), k);
      if (k % 2 === 0) quake('small');
      await wait(190);
    }
    b.classList.remove('cv-dying');
    b.classList.add('cv-out');
    await wait(230);
    cue('trip_flake');
    const box = artBox(i);
    stage()?.echoing.lordCrumbled(box);
    vfx?.hold(FEEL.lord.stop, PEAK_MS);
    punch(box, 'lord', PEAK_MS);
    sink(12);
    fall();
  }
  /** 날던 몸이 땅에 떨어져 박힌다 */
  async function drop(i: number) {
    const b = foes[i];
    const kind = f0.foes[i].kind;
    const lord = lordly(i);
    window.setTimeout(() => !gone() && b.classList.contains('aloft') && pose(b, ''), calm.matches ? 0 : 150);
    // 소리(trip_fall)는 부른 지 0.33초에 땅에 박힌다: 날개를 잃고 버둥거리다 떨어진다
    timed($('.art', b), [{ transform: 'translateY(-6%) rotate(9deg)', easing: 'ease-out' }, { transform: 'translateY(-9%) rotate(-11deg) scale(.98, 1.03)', offset: 0.5, easing: 'cubic-bezier(.7,0,1,.6)' }, { transform: 'translateY(2%) rotate(-4deg)' }], 290);
    await wait(285);
    // 땅에 박히는 섬광 뒤에서 엎드린 몸으로 바뀐다
    pose(b, 'fell');
    stage()?.crashed(artBox(i), kind, lord);
    const tier: Tier = lord ? 'lord' : 'big';
    quake(tier);
    vfx?.hold(FEEL[tier].stop, PEAK_MS);
    punch(artBox(i), tier, PEAK_MS);
    anim($('.art', b), [{ transform: 'translateY(5%) scale(1.1, .8)' }, { transform: 'translateY(5%) scale(1.1, .8)', offset: 0.32 }, { transform: 'translateY(-5%) scale(.97, 1.05)', offset: 0.6 }, STILL], 430);
  }
  /** 화면 위로 솟았다가 내리꽂힌다. 닿는 때까지의 시간을 돌려준다 */
  function plunge(i: number) {
    const ms = DIVES[f0.foes[i].kind];
    const b = foes[i];
    const art = $('.art', b);
    const lord = lordly(i);
    const at = boxOf(art);
    // 발끝까지 화면 위로 나간다
    const far = `translateY(${-Math.round(at.y + at.h / 2 + 30)}px) scale(${lord ? 0.86 : 0.84})`;
    const z = b.style.zIndex;
    b.style.zIndex = '30';
    const a = timed(art, [STILL, { transform: 'translateY(4%) scale(1.05, .9)', offset: 0.14, easing: 'cubic-bezier(.3,0,.5,1)' }, { transform: far, offset: 0.4 }, { transform: far, offset: 0.58, easing: 'cubic-bezier(.8,0,1,.7)' }, { transform: `translateY(${lord ? 13 : 16}%) scale(${lord ? 1.22 : 1.36})`, offset: 0.7 }, { transform: `translateY(${lord ? 12 : 15}%) scale(${lord ? 1.2 : 1.34})`, offset: 0.82 }, STILL], ms);
    if (a) a.onfinish = a.oncancel = () => (b.style.zIndex = z);
    else b.style.zIndex = z;
    timed($('.ground', b), [{ transform: 'none', opacity: 0.6 }, { transform: 'scale(.35)', opacity: 0.35, offset: 0.4 }, { transform: 'scale(1.7, 2.1)', opacity: 1, offset: 0.7 }, { transform: 'none' }], ms);
    window.setTimeout(() => !gone() && stage()?.shadowed(boxOf(art), ms * 0.34), ms * 0.36);
    return ms * 0.68;
  }
  /** 군주는 몸 곳곳이 갈라지며 빛이 새다가 한 번에 터진다 */
  async function lordDies(i: number) {
    const art = $('.art', foes[i]);
    play1('trip_lord_die');
    anim(art, [STILL, ...[8, -9, 10, -11, 12, -12].map((x) => ({ transform: `translateX(${x}px)` })), STILL], 620);
    anim($('.dark'), [{ opacity: 0 }, { opacity: 0.6, offset: 0.2 }, { opacity: 0.6, offset: 0.7 }, { opacity: 0 }], 1500);
    foes[i].classList.add('front');
    if (horned)
      $$('.horn', foes[i]).forEach((h, n) =>
        window.setTimeout(() => {
          if (gone()) return;
          const { x, y } = boxOf(h);
          h.classList.add('off');
          stage()?.snuffed(x, y, n);
        }, n * 85),
      );
    for (let k = 0; k < 4; k++) {
      stage()?.cracking(artBox(i), k);
      quake('mid');
      await wait(150);
    }
    const box = artBox(i);
    stage()?.lordFell(box);
    vfx?.hold(FEEL.lord.stop, PEAK_MS);
    punch(box, 'lord', PEAK_MS);
    quake('lord');
  }
  /** 등의 빛이 하나씩 꺼지고, 빛을 잃은 몸이 구름 아래로 가라앉는다 */
  async function lordSinks(i: number) {
    const b = foes[i];
    const art = $('.art', b);
    play1('trip_lord_die');
    anim($('.dark'), [{ opacity: 0 }, { opacity: 0.6, offset: 0.15 }, { opacity: 0.6, offset: 0.75 }, { opacity: 0 }], 2200);
    b.classList.add('front');
    const all = $$('.lamplet', b);
    for (const l of all) l.classList.add('on');
    timed(art, [STILL, ...[7, -8, 9, -10, 9, -8].map((x) => ({ transform: `translateX(${x}px) rotate(${x * 0.08}deg)` })), STILL], 800);
    for (const [n, l] of [...all].reverse().entries()) {
      const { x, y } = boxOf(l);
      l.classList.remove('on');
      stage()?.dimmed(x, y);
      if (n % 3 === 0) {
        stage()?.cracking(artBox(i), n / 3);
        quake('mid');
      }
      await wait(78);
    }
    stage()?.sank(artBox(i), SINK_MS);
    vfx?.hold(FEEL.lord.stop, PEAK_MS);
    punch(artBox(i), 'lord', PEAK_MS);
    quake('lord');
    blink(lit(b));
    const a = timed(art, [{ transform: 'none', opacity: 1 }, { transform: 'translateY(-3%) rotate(-2deg)', opacity: 1, offset: 0.16, easing: 'cubic-bezier(.5,0,.9,.6)' }, { transform: 'translateY(34%) rotate(5deg) scale(.97)', opacity: 1, offset: 0.72 }, { transform: 'translateY(62%) rotate(8deg) scale(.94)', opacity: 0 }], SINK_MS);
    if (a) a.effect!.updateTiming({ fill: 'forwards' });
    await wait(SINK_MS);
  }
  /** 몸 위의 한 점(그림의 백분율)이 화면의 어디인지 */
  const pointOf = (b: Box, [x, y]: [number, number]): [number, number] => [b.x + b.w * (x / 100 - 0.5), b.y + b.h * (y / 100 - 0.5)];
  /** 활시위에 별빛을 모은다. 옆구리의 별이 차례로 밝아진다 */
  async function bend(i: number) {
    const b = artBox(i);
    foes[i].classList.add('drawing');
    stage()?.heaven.drawn(rider!.flank.map((p) => pointOf(b, p)), rider!.bow.map((p) => pointOf(b, p)), pointOf(b, rider!.hand), pointOf(b, rider!.tip), DRAW_MS);
    timed($('.art', foes[i]), [STILL, { transform: 'translate(1.2%, .6%) rotate(.8deg) scale(1.01, .99)', offset: 0.3 }, { transform: 'translate(2.4%, 0) rotate(1.6deg) scale(1.02)', offset: 0.85 }, { transform: 'translate(2.4%, 0) rotate(1.6deg) scale(1.02)' }], DRAW_MS);
    await wait(DRAW_MS);
    foes[i].classList.remove('drawing');
  }
  /** 옆구리의 별이 하나씩 꺼지고, 빛을 잃은 몸이 별가루로 무너진다 */
  async function lordFades(i: number) {
    const b = foes[i];
    const art = $('.art', b);
    play1('trip_lord_die');
    anim($('.dark'), [{ opacity: 0 }, { opacity: 0.62, offset: 0.15 }, { opacity: 0.62, offset: 0.75 }, { opacity: 0 }], 2300);
    b.classList.add('front', 'fading');
    timed(art, [STILL, { transform: 'translate(-1%, 1%) rotate(-1.4deg)', offset: 0.3 }, { transform: 'translate(1%, 1.4%) rotate(1deg)', offset: 0.6 }, { transform: 'translateY(2.4%) rotate(-1deg) scale(1.01, .97)' }], 1150);
    const all = $$('.fs', b);
    for (const [n, l] of [...all].reverse().entries()) {
      const { x, y } = boxOf(l);
      l.classList.add('off');
      stage()?.heaven.snuffed([x, y]);
      if (n % 4 === 3) quake('small');
      await wait(82);
    }
    await wait(150);
    stage()?.heaven.broken(artBox(i));
    vfx?.hold(FEEL.lord.stop, PEAK_MS);
    punch(artBox(i), 'lord', PEAK_MS);
    quake('lord');
    blink(lit(b));
    const a = timed(art, [{ transform: 'translateY(2.4%)', opacity: 1 }, { transform: 'translateY(5%) scale(1.01, .94)', opacity: 1, offset: 0.35, easing: 'ease-in' }, { transform: 'translateY(16%) scale(1.03, .7)', opacity: 0 }], 900);
    a?.effect!.updateTiming({ fill: 'forwards' });
    await wait(900);
  }
  /** 막아 튕긴 번개: 방패에 멎었다가 꺾여 적에게 꽂힌다 */
  async function rebound(who: HTMLElement, i: number) {
    const from = mateBox(who.dataset.hero!);
    const to = stage();
    cue('trip_bounce');
    to?.caught(from, CATCH_MS);
    if (!to) fx($('.spot', who), 'guard');
    const up = 'translateY(-12px) scale(1.1)';
    timed(who, [{ transform: 'translateY(9px) scale(.95)' }, { transform: 'translateY(9px) scale(.95)', offset: 0.38, easing: 'cubic-bezier(.1,.9,.2,1)' }, { transform: up, offset: 0.5 }, { transform: up, offset: 0.72 }, STILL], CATCH_MS * 2.6);
    quake('small');
    vfx?.hold(110, 50);
    await wait(CATCH_MS);
    const box = artBox(i);
    stage()?.bounced(from, box);
    vfx?.hold(FEEL.big.stop, 95);
    await wait(60);
    if (!stage()) fx($('.spot', foes[i]), 'star');
    blink(lit(foes[i]));
    quake('big');
    punch(box, 'big', 40);
    const push = 'translateY(-14px) scale(1.09, 1.06) rotate(2deg)';
    anim($('.art', foes[i]), [{ transform: push }, { transform: push, offset: 0.36 }, { transform: 'translate(8px, 3px) scale(.97, .97)', offset: 0.68 }, STILL], 520);
  }
  /** 얼굴에 감긴다 */
  function snare(b: HTMLElement, tie: Tie) {
    b.dataset.tie = tie;
    flag(b, 'bound', true);
    stage()?.bound(mateBox(b.dataset.hero!), tie);
    play1('trip_bind');
    anim($('.snare', b), [{ transform: 'scale(1.7) rotate(-16deg)', opacity: 0 }, { transform: 'scale(.92) rotate(2deg)', opacity: 1, offset: 0.68 }, STILL], 440);
  }
  /** 감긴 것이 끊어져 양쪽으로 흩어진다 */
  function loose(b: HTMLElement) {
    if (!b.classList.contains('bound')) return;
    flag(b, 'bound', false);
    play1('trip_free');
    stage()?.loosed(mateBox(b.dataset.hero!), (b.dataset.tie as Tie) ?? 'vine');
    if (!calm.matches)
      for (const s of [-1, 1]) {
        const half = $('.snare', b).cloneNode() as HTMLElement;
        half.style.cssText += `;opacity:1;visibility:visible;clip-path:inset(0 ${s < 0 ? 50 : 0}% 0 ${s < 0 ? 0 : 50}%)`;
        if (b.dataset.tie === 'vine') half.style.backgroundPosition = '0 100%';
        b.append(half);
        fleeting(half, half.animate([STILL, { transform: `translate(${s * 34}px, 16px) rotate(${s * 26}deg)`, opacity: 0 }], { duration: 340, easing: 'cubic-bezier(.1,.8,.3,1)' }));
      }
    delete b.dataset.tie;
  }
  const down = (b: HTMLElement) => b.classList.contains('fell') && !!$('.prone', b);
  /** 번쩍이는 자리: 지금 보이는 몸의 모양 */
  const lit = (b: HTMLElement) => $(down(b) ? '.prone > .flare' : '.body > .flare', b);
  /** 검은 조각으로 흩어진다 */
  function scatter(foe: HTMLElement, kind: string) {
    if (calm.matches) return;
    const N = 7;
    const flat = down(foe);
    const box = document.createElement('div');
    box.className = flat ? 'shards flat' : 'shards';
    const y = (i: number, k: number) => `${((i + k) * 100) / N - 2 + ((i + k) % 3) * 2}%`;
    box.innerHTML = Array.from({ length: N }, (_, i) => `<i class="sil" style="${mask(`${flat ? 'fell' : 'foe'}-${kind}`)};clip-path:polygon(0 ${y(i, 0)},100% ${((i * 100) / N - 3 + ((i + 1) % 3) * 2).toFixed(1)}%,100% ${(((i + 1) * 100) / N - 3 + ((i + 2) % 3) * 2 + 0.6).toFixed(1)}%,0 ${y(i, 1)})"></i>`).join('');
    const a = $('.art', foe);
    if (!flat) box.style.cssText = `width:${a.style.width};height:${a.style.height}`;
    foe.append(box);
    let last: Animation | undefined;
    [...box.children].forEach((e, i) => {
      const d = (i % 2 ? 1 : -1) * (36 + (i % 3) * 44);
      last = e.animate([{ transform: 'none', opacity: 1 }, { transform: `translateX(${d * 0.12}px)`, opacity: 1, offset: 0.3, easing: 'ease-in' }, { transform: `translate(${d}px, ${22 + i * 3}px) scaleY(.7)`, opacity: 0 }], { duration: 430, delay: i * 18, fill: 'both' });
    });
    if (last) last.onfinish = last.oncancel = () => box.remove();
  }
  const BANDS = ink('wide', 0, '', 'w0') + ink('wide', 1, '--c:var(--clot)', 'w1') + ink('wide', 0, '--c:#2a1712', 'w2');
  async function great(who: string, id: string) {
    const drawn = await loadSoon(`${who}-great`);
    if (gone()) return;
    cut.dataset.tone = who;
    cut.innerHTML = `${BANDS}${drawn && pictured(who) ? `<img class="big" src="${src(`${who}-great`)}" alt="">` : ''}<div class="txt"><b>${R.forkOf(id)?.name ?? R.skill(id).name}</b><p>${R.line(who, 'cry')}</p></div>`;
    // 큰 그림은 다 푼 뒤에 보인다: 들어오는 순간에 걸리지 않게
    await cut.querySelector<HTMLImageElement>('.big')?.decode().catch(() => undefined);
    if (gone()) return clearCut();
    cut.className = 'on';
    await wait(540);
    clearCut();
  }
  /** 둘이 함께 쓰는 필살기: 두 얼굴이 양쪽에서 들어와 부딪치고, 둘이 함께 그려진 그림이 선다 */
  async function clash(id: string, two: readonly [string, string]) {
    const art = pairArt(id);
    if (!art) return;
    if (!(await loadSoon(art)) || gone()) return;
    cut.dataset.tone = '';
    cut.innerHTML = clashHtml(id, R.skill(id).name, src(art), two.map((who) => R.line(who, `pair_${id}`)));
    const drawn = await cut.querySelector('img')!.decode().then(() => true, () => false);
    if (!drawn || gone()) return clearCut();
    cut.className = 'on pair';
    // 이 기기에서 두 번째부터는 같은 장면이 짧고 가볍게 지나간다
    const first = !seenSpecial(id);
    const pace = first ? 1 : AGAIN;
    if (!first) for (const a of cut.getAnimations({ subtree: true })) a.playbackRate = 1 / pace;
    await wait(MEET_MS * pace);
    play1('trip_great');
    quake(id === PAIR_SOFT || !first ? 'small' : 'big');
    await wait((STAND_MS + 50) * pace);
    if (first) sawSpecial(id);
    clearCut();
  }
  const clearCut = () => {
    cut.className = '';
    cut.innerHTML = '';
  };
  async function arrive() {
    busy = theirs = true;
    cut.innerHTML = `${BANDS}<img class="big" src="${src(`foe-${f0.foes[chief].kind}`)}" alt=""><div class="txt"><b>${kindOf(chief).name}</b>${line ? `<div class="said">${face(line)}${R.line(line, 'boss')}</div>` : ''}</div>`;
    if (heat) $('.vc-rift').style.visibility = 'hidden';
    cut.className = nest ? 'on lord dr-cut' : tusked ? 'on lord cv-cut' : armed ? 'on lord ab-cut' : court ? 'on lord jd-cut' : manor ? 'on lord vl-cut' : heat ? 'on lord vc-cut' : dune ? 'on lord bn-cut' : sky || spined ? 'on lord broad' : rider ? 'on lord rider' : horned ? 'on lord horned' : kindOf(chief).heads ? 'on lord many' : kindOf(chief).root ? 'on lord vast' : 'on lord';
    // 가려진 동안 촛불이 꺼져 있다가, 군주가 서면 하나씩 켜진다
    douse(1);
    await wait(1700);
    clearCut();
    if (scalesNow?.now === chief) uncoil(chief);
    if (manor) stage()?.parlor.entered();
    else if (dune) stage()?.waste.entered();
    else if (heat) {
      $('.vc-rift').style.visibility = '';
      stage()?.caldera.gather(artBox(chief));
    }
    else if (nest) stage()?.lair.landed();
    else stage()?.enter(true, court);
    relight(1100, 200);
    punch(artBox(chief), 'lord', 0, 0);
    firstWind();
    if (star) rises();
    turnSign('내 차례');
    theirs = false;
    openTurn(true);
    return done();
  }
  /** 등의 판 사이에 빛이 꼬리부터 차례로 켜져 입으로 모인다 */
  async function kindle(i: number) {
    const all = $$('.lamplet', foes[i]);
    const box = artBox(i);
    stage()?.spined(all.map(boxOf), { x: box.x + box.w * (spined!.maw[0] / 100 - 0.5), y: box.y + box.h * (spined!.maw[1] / 100 - 0.5) }, SPINE_MS);
    all.forEach((l, n) => window.setTimeout(() => !gone() && l.classList.add('on', 'hot'), (n * SPINE_MS * 0.66) / all.length));
    timed($('.art', foes[i]), [STILL, { transform: 'translateY(1.5%) scale(1.012, .98)', offset: 0.2 }, { transform: 'translateY(-2.5%) scale(1.03) rotate(-1.4deg)', offset: 0.8 }, { transform: 'translateY(-2.5%) scale(1.03) rotate(-1.4deg)' }], SPINE_MS);
    await wait(SPINE_MS);
    window.setTimeout(() => {
      for (const l of all) l.classList.remove('hot');
      if (!gone()) current(i);
    }, 420);
  }
  /** from이 갈라져 to가 생긴다: 같은 자리에서 둘이 옆으로 밀려 나오고, 나머지도 새 자리로 미끄러진다 */
  function part(from: number, to: number) {
    const spotOf = (b: HTMLElement) => ({ x: b.offsetLeft + b.offsetWidth / 2, y: b.offsetTop + b.offsetHeight, h: b.offsetHeight });
    const was = foes.map(spotOf);
    const t = document.createElement('template');
    t.innerHTML = standing(f0.foes[to], to);
    const b = t.content.firstElementChild as HTMLElement;
    // 갈라져 나온 몸은 앞의 몸과 반대쪽을 본다
    b.style.setProperty('--flip', String(-(+foes[from].style.getPropertyValue('--flip') || (foes[from].classList.contains('twin') ? -1 : 1))));
    foes.at(-1)!.after(b);
    foes.push(b);
    lights[to] = new Set();
    foes[from].classList.remove('whole');
    flag(b, 'born', f0.foes[to].born);
    flag(b, 'veiled', f0.foes[to].veil);
    seats = foes.map((_, i) => i).filter((i) => alive(i) || i === from || i === to);
    size();
    foes.forEach((o, i) => {
      flag(o, 'whole', f0.foes[i].whole && alive(i));
      if (!seats.includes(i)) return;
      const a = was[i] ?? was[from];
      const z = spotOf(o);
      const dx = a.x - z.x;
      const dy = a.y - z.y;
      if (Math.abs(dx) + Math.abs(dy) < 2 && a.h === z.h) return;
      anim($('.art', o), [{ transform: `translate(${dx}px, ${dy}px) scale(${a.h / z.h})` }, { transform: `translate(${dx * -0.04}px, 0) scale(1.03, .97)`, offset: 0.7 }, STILL], 430);
      for (const q of ['.plan', '.base']) anim($(q, o), [{ opacity: 0 }, { opacity: 0, offset: 0.4 }, { opacity: 1 }], 430);
    });
    foes.forEach((_, i) => alive(i) && drawPlan(i));
  }
  /** 붙어 있던 것을 털어 낸다: 표식이 사라지고 몸을 흔든다 */
  function shed(b: HTMLElement, id: string, what: 'wet' | 'sand' | 'sap') {
    wear(b, what === 'wet' ? { wet: 0 } : { boost: 0 });
    stage()?.shed(mateBox(id), what);
    timed(b, [STILL, ...[-5, 5, -4, 3].map((r) => ({ transform: `rotate(${r}deg) scale(1.04)` })), STILL], 320);
    pop($('.spot', b), '털었다', 'word shed', 40, 760);
  }
  /** 쓰러진 사람을 부른다: 이름이 들판에 크게 그어지고, 그 이름이 얼굴로 떨어지면 다시 일어선다 */
  async function recall(b: HTMLElement, id: string, healed?: TripEvent) {
    const rise = () => {
      b.classList.remove('dead');
      if (healed?.e === 'heal') hpBar(b, healed.n, hero(id).max, String(healed.n));
    };
    const from = { x: app.clientWidth / 2, y: field.clientHeight * 0.46 };
    const w = Math.min(app.clientWidth * 0.86, 620);
    const e = put(`<div class="called">${ink('wide', 0, '--c:var(--ink)')}${ink('stroke', 0, '--c:var(--blood)')}<b>${short(id)}</b></div>`, from.x, from.y, w, w * 0.34, -3);
    const [bed, red, word] = e.firstElementChild!.children;
    anim($('.dark'), [{ opacity: 0 }, { opacity: 0.7, offset: 0.12 }, { opacity: 0.7, offset: 0.7 }, { opacity: 0 }], 1500);
    paint(bed, 200);
    paint(red, 240, 70);
    paint(word, 300, 110);
    play1('trip_wake');
    await wait(560);
    if (gone()) return;
    const to = mateBox(id);
    fleeting(e, anim(e.firstElementChild, [STILL, { transform: 'scale(1.06)', offset: 0.25 }, { transform: `translate(${to.x - from.x}px, ${to.y - from.y}px) scale(.24)`, opacity: 0.9 }], 240));
    await wait(210);
    if (gone()) return;
    rise();
    play1('trip_great');
    cue('trip_unveil');
    stage()?.recalled(mateBox(id));
    if (!stage()) fx($('.spot', b), 'heal');
    vfx?.hold(FEEL.mid.stop, PEAK_MS);
    quake('big');
    timed(b, [{ transform: 'translateY(26px) scale(.9, .8)' }, { transform: 'translateY(-34px) scale(1.2, 1.24) rotate(-2deg)', offset: 0.26 }, { transform: 'translateY(-26px) scale(1.16) rotate(1deg)', offset: 0.6 }, STILL], 900);
    anim($('.tint:not(.venom)', b), [{ opacity: 0.9, background: '#ffd98a' }, { opacity: 0, background: '#ffd98a' }], 700);
    await wait(760);
  }
  /** 얼굴 위의 먹구름이 걷힌다 */
  function scud() {
    omen = null;
    drawOmen();
  }
  // ── 역린과 몸 말기, 날갯짓과 검은 숨 ──
  const icy = (i: number) => ['iceserpent', 'frozenknight', 'frostgiant'].includes(f0.foes[i].kind);
  function maw(i: number) {
    const b = artBox(i);
    const [, , , , mx, my] = Art.lair[f0.foes[i].kind];
    const [x, y] = pointOf(b, [mx, my]);
    return { ...b, x, y };
  }
  function uncoil(i: number) {
    for (const [k, b] of foes.entries()) {
      flag(b, 'dr-open', i === k);
      flag(b, 'dr-next', false);
    }
    cue('trip_scale');
    timed($('.dr-scale', foes[i]), [{ opacity: 0, transform: 'scale(.45) rotate(-18deg)' }, { opacity: 1, transform: 'scale(1.26)', offset: 0.42 }, STILL], 360);
  }
  function soar(i: number, all: boolean, big: boolean) {
    const { kind } = f0.foes[i];
    const art = $('.art', foes[i]);
    if (all) {
      cue('trip_wing');
      stage()?.lair.wings();
      const up = { transform: 'translateY(-4%) scale(.93, 1.04)' };
      const beat = { transform: 'translateY(3%) scale(1.09, .95)' };
      timed(art, [STILL, { ...up, offset: 0.11 }, { ...beat, offset: 0.2 }, { ...up, offset: 0.46 }, { ...beat, offset: 0.61 }, STILL], 900);
      return 550;
    }
    if (big && kind === 'wyvern') {
      cue('trip_plunge');
      stage()?.lair.plunge(artBox(i));
      timed(art, [STILL, { transform: 'translate(22%, -96%) scale(.6)', offset: 0.37 }, { transform: 'translate(-8%, 16%) rotate(-9deg) scale(1.4)', offset: 0.63 }, STILL], 800);
      return 500;
    }
    if (big && kind === 'blackdragon') {
      cue('trip_breath');
      stage()?.lair.inhale(maw(i));
      timed(art, [STILL, { transform: 'translate(3%, -2%) scale(1.04) rotate(3deg)', offset: 0.39 }, { transform: 'translate(-4%, 9%) rotate(-5deg) scale(1.12)', offset: 0.5 }, STILL], 1600);
      return 800;
    }
    return 0;
  }
  /** 적의 차례에서 다음 적이 움직이기 시작하는 사건인지. 한 번에 여럿에게 하는 것(북돋기, 모두 막기)은 하나로 친다 */
  const STARTS = /^(swing|stun|foeShield|foeUp|foeHeal|dive|call|thorn|harden|gale|veil|rain|drum|comet|rewind|deepen|bury|coil|stoke|drink|verdict|discharge|echo)$/;
  function begins(ev: TripEvent[], at: number) {
    const e = ev[at];
    if (!('i' in e) || !STARTS.test(e.e)) return false;
    const was = ev.slice(0, at).reverse().find((x) => STARTS.test(x.e) && 'i' in x) as (TripEvent & { i: number }) | undefined;
    if (!was) return true;
    if (was.i === e.i) return false;
    return e.e !== was.e || /^(swing|stun)$/.test(e.e) || (acts[e.i]?.t !== 'cheer' && acts[was.i]?.t === acts[e.i]?.t);
  }
  async function play(ev: TripEvent[]) {
    // 분출 피해를 먼저 양쪽에 한꺼번에 보이고, 쓰러지는 동작은 그 뒤에 한다.
    const atBurst = heat ? ev.findIndex(x => x.e === 'erupt') : -1;
    let burstEnd = -1;
    if (atBurst >= 0) {
      const group = ev.slice(atBurst + 1);
      const end = group.findIndex(x => !['blast', 'hurt', 'foeDown', 'down'].includes(x.e));
      const batch = group.slice(0, end < 0 ? undefined : end);
      const hits = batch.filter(x => x.e === 'blast' || x.e === 'hurt');
      burstEnd = atBurst + hits.length;
      ev = [...ev.slice(0, atBurst + 1), ...hits, ...batch.filter(x => x.e === 'down' || x.e === 'foeDown'), ...group.slice(batch.length)];
    }
    let reversed = false;
    let anger: Promise<void> | undefined;
    let how: string | null = 'thud';
    /** 기술을 쓴 사람 */
    let doer = '';
    /** 마지막 한 번은 앞사람의 자국을 덧그린 것이다 */
    let redraws = false;
    /** 지금 보이는 기술과 그 터짐의 수 */
    let id = '';
    /** 그 기술에 고른 갈래 */
    let fork: ForkOf | undefined;
    let drawSword = false;
    let hits = 0;
    let all = 0;
    /** 앞 사람의 기술을 되비추는 중 */
    let glassy = false;
    /** 큰 종이나 포탄이 때리는 중: 기술의 터짐이 아니다 */
    let falling: 'toll' | 'shell' | null = null;
    let fallen = 0;
    /** 우리에게 하는 기술의 장면이 이미 나왔다(보호막, 회복의 작은 효과를 겹치지 않는다) */
    let helped = false;
    let swung: { i: number; big: boolean; all: boolean; n: number; of: number; again?: boolean; seal?: boolean; drink?: boolean; early?: boolean } | null = null;
    /** 지금 울리는 메아리 */
    let rung: Extract<TripEvent, { e: 'echo' }> | null = null;
    let heavy = false;
    let duet: readonly [string, string] | null = null;
    let raked = false;
    /** 모두를 치는 한 번의 충격: 피해가 한 순간에 나오게 다음 사람까지 기다리지 않는다 */
    /** 이 공격에 체력이 닳은 사람들 */
    let drained: string[] = [];
    const atOnce = (next?: TripEvent) => (caves || sea || court || manor || dune || !!heat || nest) && !!swung?.all && /^(hurt|sap|down)$/.test(next?.e ?? '');
    let bigSwing = false;
    let fell = false;
    /** 머리가 여럿인 적이 여러 번 무는 중이면 몇 번째인지, 아니면 -1 */
    let bites = -1;
    let cheered = false;
    let lordFell = false;
    /** 부르는 적이 부하를 일으키는 것 */
    let tie: Tie = 'vine';
    const max = (i: number) => R.fight!.foes[i].max;
    /** 울리는 방패와 회복과 힘: 받는 사람들에게 한 번만 그린다 */
    const rehelp = (r: Extract<TripEvent, { e: 'echo' }>) => {
      stage()?.echoing.rehelp(r.id, r.to.map(mateBox));
      return true;
    };
    for (const [at, e] of ev.entries()) {
      if (gone()) return;
      const foe = 'i' in e ? foes[e.i] : null;
      const who = 'who' in e && e.who ? (mates.find((h) => h.dataset.hero === e.who) ?? null) : null;
      const art = foe && $('.art', foe);
      const spot = foe ? $('.spot', foe) : who && $('.spot', who);
      if (clock && theirs && begins(ev, at)) {
        if (foeAt) await clock.until(foeAt + PACE.foe);
        if (gone()) return;
        foeAt = clock.now();
      }
      switch (e.e) {
        case 'use':
          tuck(false);
          hits = 0;
          falling = null;
          {
            // 되비추는 기술이면 비친 기술의 장면을, 모습이 바뀌는 기술이면 바뀌기 전 모습의 장면을 쓴다
            const seen = ev[at + 1];
            const turned = guestly ? ev.find((x) => x.e === 'form' && x.who === e.who) : undefined;
            glassy = seen?.e === 'mirror';
            id = seen?.e === 'mirror' ? likeOf(seen.id, !!R.fight!.fx?.[e.who]?.facet) : likeOf(e.id, turned?.e === 'form' && !turned.n);
            const g = R.forkOf(e.id);
            if (g && id.startsWith('g7_')) {
              const move = R.skill(e.id);
              if (move.to === 'ally' && move.send) id = 'g7_star';
              if (move.to === 'ally' && move.join) id = 'g7_cups';
              if (move.to === 'foe' && move.pull) id = 'g7_grab';
              if (move.to === 'foe' && move.pin) id = 'g7_hold';
              if (move.to === 'foe' && move.pass) id = 'g7_gull';
            }
            fork = g && { id: g.fork!, sign: g.sign!, fine: !!g.fine, other: turned?.e === 'form' && !turned.n };
            drawSword = nest && (id === 'cut' || id === 'flurry') && (!fork || !hasTool(e.id));
          }
          how = FX[id] ?? null;
          heavy = !!R.skill(e.id).big || !!R.skill(e.id).special;
          {
            const toll = ev.findIndex((x) => x.e === 'toll');
            all = ev.filter((x, n) => x.e === 'foeHit' && (toll < 0 || n < toll)).length;
          }
          doer = e.who;
          redraws = !!R.skill(e.id).trace && all > R.skill(e.id).hits;
          if (redraws) all--;
          /** 둘이 함께 쓴 것이면 그림에서 왼쪽 사람과 오른쪽 사람 */
          duet = e.with ? (PAIRS[e.id]?.two ?? [e.who, e.with]) : null;
          if (duet) await clash(e.id, duet);
          else if (heavy) {
            play1('trip_great');
            await great(e.who, e.id);
          } else {
            anim(who, [STILL, { transform: 'translate(12px, -24px) rotate(3deg) scale(1.08)', offset: 0.3 }, { transform: 'translate(12px, -24px) rotate(3deg) scale(1.08)', offset: 0.55 }, STILL], 320);
            if (!stage()) await wait(60);
          }
          // 쓰는 순간 묶은 것이 끊어진다(free는 바로 뒤에 온다)
          if (ev[at + 1]?.e === 'free') loose(who!);
          play1(duet ? (PAIR_SOUND[id as keyof typeof PAIR_SOUND] ?? 'trip_great') : (`sk_${VOICE[id] ?? id}` as SfxKey));
          {
            const to = stage();
            if (!to && !id.startsWith('g7_')) break;
            if (to) vfx?.free();
            const at = [...new Set(ev.filter((x) => x.e === 'foeHit').slice(0, all + (redraws ? 1 : 0)).flatMap((x) => (x.e === 'foeHit' ? [x.i] : [])))];
            const whom = [...new Set(ev.flatMap((x) => (x.e === 'shield' || x.e === 'heal' || x.e === 'boost' || x.e === 'join' || x.e === 'bud' || x.e === 'send' ? [x.who] : [])))];
            if (id.startsWith('g7_')) {
              for (const x of ev) if ((x.e === 'pin' || x.e === 'pull') && !at.includes(x.i)) at.push(x.i);
              if (calm.matches) {
                const seat = at.length ? foes[at[0]] : mates.find(m => m.dataset.hero === (whom[0] ?? e.who));
                const badge = document.createElement('span');
                badge.className = 'gs-still';
                badge.innerHTML = markOf(e.id);
                seat?.append(badge);
                window.setTimeout(() => badge.remove(), 300);
              }
            }
            if (!to) break;
            if (heavy) spotlight(at.map((i) => foes[i]), 1250, isGuest(e.who) && !duet);
            if (guestly) to.by({ who: e.who, skill: e.id, fork: fork?.sign, energy: id === 'g7_sack' ? boxOf(energy) : undefined, all: party.map((p) => mateBox(p.id)), hits: all });
            if (glassy && !fork) to.guest.paned(mateBox(e.who));
            const seen = glassy ? (at.length ? at.map(artBox) : whom.map(mateBox)) : [];
            const axis = seen.length ? seen.reduce((n, b) => n + b.x, 0) / seen.length : null;
            if (duet) to.together({ two: [mateBox(duet[0]), mateBox(duet[1])], all: party.map((p) => mateBox(p.id)), hits: R.skill(id).hits });
            // 비친 장면의 좌우를 바꾸기 전에 쓴 사람 쪽에만 갈래를 그린다.
            if (glassy && fork) to.cast(likeOf(e.id), mateBox(e.who), [], fork);
            if (drawSword) to.lair.drawSword(mateBox(e.who), artBox(at[0]), id === 'flurry');
            else to.reflect(axis, () => to.cast(id, mateBox(e.who), at.length ? at.map(artBox) : whom.map(mateBox), glassy ? undefined : fork), glassy && !!fork);
            await wait(CAST[id] ?? 120);
            if (all || id === 'g7_hold' || id === 'g7_grab') break;
            helped = true;
            stage()?.reflect(axis, () => stage()?.help(id, (whom.length ? whom : [e.who]).map(mateBox), glassy ? undefined : fork), glassy && !!fork);
            if (heavy) quake('mid');
            await wait(70);
          }
          break;
        case 'item':
          play1('trip_item');
          stage()?.item(e.n ? boxOf(energy) : { x: app.clientWidth / 2, y: field.clientHeight, w: 1, h: 1 });
          if (e.n) {
            pop(energy, `+${e.n}`, 'gold', 34);
            await wait(160);
          }
          break;
        case 'gear':
          brisk(e.who, 'accessory');
          await wait(90);
          break;
        case 'bank':
          brisk(e.who, 'bank');
          break;
        case 'carry':
          pop(energy, `+${e.n}`, 'gold', 32);
          break;
        case 'bud':
        case 'join':
        case 'send':
          if (e.n && (e.e !== 'send' || calm.matches)) brisk(e.who, e.e);
          break;
        case 'bloom':
          if (!e.bud) break;
          const bud = who?.querySelector<HTMLElement>('.gs-bud');
          if (bud) {
            bud.innerHTML = GLYPH.heal;
            bud.style.color = '#ff9abc';
            fleeting(bud, timed(bud, [{ scale: .8 }, { scale: 1.3 }, { scale: 1, opacity: 0 }], 250));
          }
          stage()?.healed(mateBox(e.who));
          if (e.n) pop(spot, `+${e.n}`, 'good', 38);
          play1('trip_heal');
          await wait(130);
          break;
        case 'lend':
          pop(spot, `−${e.n}`, 'gold', 29);
          break;
        case 'pull': {
          const from = artBox(e.i), to = mateBox(e.who);
          const piece = put(`<span class="gs-transfer">${GLYPH.guard}${e.n}</span>`, from.x, from.y, 54, 30);
          if (!calm.matches) fleeting(piece, timed(piece, [
            { translate: '0 0', opacity: 1 },
            { translate: `${to.x - from.x}px ${to.y - from.y}px`, opacity: 1, offset: .76 },
            { translate: `${to.x - from.x}px ${to.y - from.y}px`, opacity: 0 },
          ], 305));
          else {
            piece.remove();
            pop(spot, `−${e.n}`, 'gold', 30);
            pop(who, `+${e.n}`, 'gold', 30);
          }
          break;
        }
        case 'pass':
          if (foe) {
            const badge = document.createElement('span');
            badge.className = 'gs-pass';
            badge.innerHTML = GLYPH.pass;
            planOf(e.i).append(badge);
            if (!calm.matches) {
              const b = artBox(e.i);
              const w = Math.min(95, b.w * .45);
              props.prop('gull', '#ffe0c8', { x: b.x, y: b.y, w }, 260, [[0, -w, 0, .5, 0, 0], [.5, 0, 0, 1, 0, 1], [1, w * .5, -w * .3, .8, -18, 0]]);
            }
            window.setTimeout(() => badge.remove(), 300);
          }
          break;
        case 'pin':
          marks?.sync(arrows);
          if (ev[at + 1]?.e !== 'pin') await wait(250);
          break;
        case 'loose': {
          const arrow = foe?.querySelector<HTMLElement>('.gs-pin');
          if (arrow && !calm.matches) arrow.animate([{ translate: '-50% -50%' }, { translate: '80% -50%', opacity: 0 }], { duration: 120, fill: 'forwards' });
          play1('sk_shot');
          await wait(180);
          arrow?.remove();
          break;
        }
        case 'foeHit':
          // 적의 차례에 우리가 때린 것: 적이 움직인 뒤면 반격이고, 그 앞이면 부른 것이다
          if (falling === 'shell') {
            // 다음 포탄은 앞의 것이 터지는 사이에 이미 떨어지고 있다
            stage()?.guest.shell(artBox(e.i), fallen, 170);
            await wait(170);
          } else if (four && theirs && !rung && ev[at - 1]?.e !== 'gear' && ev[at - 1]?.e !== 'loose') {
            brisk(e.by, swung ? 'counter' : 'summon');
            await wait(110);
          }
          {
            const to = stage();
            const lastOne = !falling && hits === all - 1;
            const redrawn = redraws && hits === all;
            if (redrawn) {
              brisk(e.by, 'trace');
              await wait(150);
            }
            /** 크게 들어갔다: 큰 기술의 마지막, 적의 체력의 4분의 1 넘게 */
            const deep = e.n >= max(e.i) * 0.25;
            const tier: Tier = falling ? 'mid' : duet && id === PAIR_SOFT ? 'small' : redrawn ? 'mid' : !lastOne ? 'small' : heavy ? 'big' : 'mid';
            const box = artBox(e.i);
            const veiled = foe!.classList.contains('veiled');
            const cut = e.cut || veiled;
            const next = ev[at + 1]?.e;
            if (to && ev[at - 1]?.e === 'loose') to.hit('g7_arrow', box, 0, true, 'mid');
            else if (to && falling) falling === 'toll' ? to.guest.toll(box) : to.guest.burst(box, fallen);
            else if (to && redrawn) to.retraced(box);
            else if (to && drawSword) {
              to.lair.slash(box, hits, id === 'flurry' && lastOne);
              if (fork && !theirs) to.signed(id, box, hits, lastOne, fork);
            }
            else if (to) to.reflect(glassy ? box.x : null, () => to.hit(id, box, hits, lastOne, tier, theirs || glassy ? undefined : fork), glassy && !!fork);
            else if (how === 'slash') {
              slash(spot!, hits, heavy);
            } else fx(spot, how ?? 'thud');
            if (falling) fallen++;
            else hits++;
            if (veiled) {
              to?.rippled(box);
              play1('trip_hit');
              anim($('.veil.front', foe!), [{ transform: 'scale(1.06)' }, { transform: 'scale(.98)', offset: 0.4 }, STILL], 300);
            } else if (cut) {
              to?.chipped(box);
              cue('trip_crust');
            } else play1(heavy || deep ? 'trip_hit_big' : 'trip_hit');
            // 맞는 순간 번쩍이고, 밀린 채로 잠깐 멈췄다가 돌아온다
            blink(lit(foe!), painted(e.i) || !!armed || nest || ((court || manor || dune || !!heat) && lordly(e.i)));
            const { stop } = FEEL[tier];
            const peak = lastOne ? (PEAK[id] ?? PEAK_MS) : 0;
            vfx?.hold(stop, peak);
            punch(box, tier, peak);
            const hold = peak + stop;
            const ms = hold + 220;
            const side = hits % 2 ? -1 : 1;
            const push = `translate(${side * (heavy ? 24 : 12)}px, -${heavy ? 8 : 3}px) skewX(${side * (heavy ? -6 : -3.5)}deg) scale(${heavy ? '1.05, .95' : '1.02, .98'})`;
            anim(art, [{ transform: push }, { transform: push, offset: hold / ms }, { transform: `translateX(${side * -6}px)`, offset: 0.7 }, STILL], ms);
            if (heavy || to) quake(tier);
            const n = redrawn && !cut ? 'traced' : cut ? 'dull' : (heavy && lastOne) || deep || next === 'crack' ? 'great' : foe!.classList.contains('stun') ? 'gold' : '';
            pop(spot, e.n || '막힘', e.n ? n : 'word', e.n ? (cut ? 32 : Math.min(112, (44 + e.n) * (n === 'great' ? 1.35 : 1))) : 28);
            hpBar(bodyOf(e.i), e.hp, max(e.i), String(e.hp));
            if (sea && e.n) {
              to?.deep.struck(box, deep || (heavy && lastOne), !Art.hover[f0.foes[e.i].kind]);
              if (Art.shelled.includes(f0.foes[e.i].kind)) cue('trip_shell');
            }
            if (court && e.n) {
              const what = Art.made[f0.foes[e.i].kind] ?? '';
              to?.judge.struck(box, what, deep || (heavy && lastOne));
              if (what) cue(`trip_${what}`);
            }
            if (manor && e.n) {
              const what = stuffOf(e.i);
              to?.parlor.struck(box, what, deep || (heavy && lastOne));
              if (what === 'white' || what === 'gilt') cue('trip_brittle');
              else if (what === 'iron') cue('trip_iron');
              drawSips();
            }
            if (heat && e.n && ['magmacrab', 'lavaslug', 'lavagiant'].includes(f0.foes[e.i].kind)) {
              cue('trip_magma');
              to?.caldera.chips(box);
            }
            if (nest) {
              const ice = icy(e.i);
              if (ice) cue('trip_ice');
              if (e.reverse && !reversed) {
                reversed = true;
                cue('trip_reverse');
                // 여러 대를 칠 때는 첫 대부터 센다. 뒤의 때림을 늦추지 않는다.
                if (next === 'rage') anger = wait(400).then(() => {
                  if (gone()) return;
                  cue('trip_rage');
                  flag(foe!, 'dr-angry', true);
                  timed($('.dr-eye', foe!), [{ opacity: 0 }, { transform: 'scale(1.8)', offset: 0.45 }, STILL], 410);
                });
              }
              if (ice || e.reverse) to?.lair.struck(e.reverse ? boxOf($('.dr-scale', foe!)) : box, ice, !!e.reverse);
            }
            if (dune && e.n) {
              const what = Art.dry[f0.foes[e.i].kind] ?? '';
              to?.waste.struck(box, what, deep || (heavy && lastOne));
              if (what === 'bone' || what === 'linen') cue('trip_dry');
            }
            if (painted(e.i)) {
              cracks(e.i, e.hp);
              if (e.n) to?.echoing.flaked(box, deep || heavy);
            }
            // 떨어지거나 깨지는 것은 맞은 순간에 이어진다
            await wait(next === 'fall' || next === 'crack' || next === 'glow' ? 40 : falling ? (falling === 'toll' ? 60 : 30) : to ? (lastOne ? (heavy ? 70 : 110) : (GAP[id] ?? 110)) : hits > 1 ? 85 : 130);
          }
          break;
        case 'air':
          {
            const [, ...rest] = [...($('.wing', planOf(e.i))?.children ?? [])].slice(e.n - 1);
            for (const p of rest) {
              if (p.classList.contains('off')) continue;
              p.classList.add('off');
              anim(p.firstElementChild, [{ transform: 'none', opacity: 1 }, { transform: 'translate(10px, 30px) rotate(110deg)', opacity: 0 }], 420);
            }
            drawn.delete(planOf(e.i));
          }
          stage()?.plucked(artBox(e.i), f0.foes[e.i].kind);
          {
            const s = e.n % 2 ? -1 : 1;
            anim(art, [{ transform: `translate(${s * 14}px, 4%) rotate(${s * 9}deg)` }, { transform: `translate(${s * -10}px, 2%) rotate(${s * -7}deg)`, offset: 0.45 }, { transform: `rotate(${s * 3}deg)`, offset: 0.75 }, STILL], 460);
          }
          await wait(50);
          break;
        case 'fall':
          cue('trip_fall');
          await drop(e.i);
          pop(spot, ev[at + 1]?.e === 'break' ? '끊었다' : '떨어졌다', 'word great', 54);
          foe!.classList.add('stun');
          drawPlan(e.i);
          reread(e.i);
          await wait(lordly(e.i) ? 420 : 300);
          break;
        case 'crack':
          pose(foe!, '', false);
          stage()?.shattered(artBox(e.i));
          if (!stage()) fx(spot, 'shatter');
          cue('trip_crack');
          quake('big');
          vfx?.hold(FEEL.big.stop, PEAK_MS);
          punch(artBox(e.i), 'big', PEAK_MS);
          anim(art, [{ transform: 'scale(1.09, .9)' }, { transform: 'scale(1.09, .9)', offset: 0.3 }, { transform: 'scale(.97, 1.04)', offset: 0.65 }, STILL], 400);
          reread(-1);
          await wait(260);
          break;
        case 'glow': {
          const n = party.findIndex((p) => p.id === e.who);
          const g = R.glow(e.i)!;
          lights[e.i].add(n);
          const k = lights[e.i].size;
          const full = k >= g.lit.length + g.need.length;
          if (!full) shine(e.i);
          else $(`.orb.l${n}`, foe!).classList.add('on');
          drawPlan(e.i);
          stamp($(`.cell.l${n}`, planOf(e.i)) ?? planOf(e.i), 200);
          cue(`trip_light_${full ? 3 : Math.min(2, k)}`);
          stage()?.lit(artBox(e.i), n);
          await wait(full ? 130 : 50);
          break;
        }
        case 'flash':
          {
            const box = artBox(e.i);
            const to = stage();
            cue('trip_flash');
            for (const o of $('.orbs', foe!).children) o.classList.remove('on');
            if (to) {
              // 세 빛이 빨려 드는 동안 몸이 움츠러들었다가 터질 때 부푼다
              to.whited(box, FLASH_MS, [...lights[e.i]]);
              timed(art, [STILL, { transform: 'scale(.95, .96)' }], FLASH_MS);
              await wait(FLASH_MS);
            } else fx(spot, 'star');
            blink(lit(foe!));
            const { stop } = FEEL.big;
            vfx?.hold(stop, PEAK_MS);
            punch(box, 'big', PEAK_MS);
            quake('big');
            const push = 'scale(1.1, 1.08) translateY(-10px)';
            anim(art, [{ transform: push }, { transform: push, offset: 0.36 }, { transform: 'scale(.97, .98)', offset: 0.7 }, STILL], 460);
            pop(spot, e.n || '막힘', e.n ? 'white' : 'word', e.n ? Math.min(128, 72 + e.n) : 30, 1500);
            hpBar(bodyOf(e.i), e.hp, max(e.i), String(e.hp));
            await wait(ev[at + 1]?.e === 'foeDown' ? 80 : 300);
          }
          break;
        case 'unveil':
          cue('trip_unveil');
          stage()?.unveiled(artBox(e.i));
          for (const o of $('.orbs', foe!).children) o.classList.remove('on');
          foe!.classList.remove('veiled');
          // 판이 하나씩 떨어져 날아간다
          if (!calm.matches)
            $$('.gl', foe!).forEach((g, k) => {
              const [x, y] = AWAY[k];
              g.animate([{ transform: 'none', opacity: 1, visibility: 'visible' }, { transform: 'scale(1.12)', opacity: 1, visibility: 'visible', offset: 0.2, easing: 'cubic-bezier(.2,.6,.5,1)' }, { transform: `translate(${x}%, ${y}%) rotate(${x > 0 ? 70 : -70}deg) scale(.7)`, opacity: 0, visibility: 'visible' }], { duration: 520, delay: k * 35, fill: 'backwards' });
            });
          reread(-1);
          await wait(ev[at + 1]?.e === 'break' ? 170 : 260);
          break;
        case 'veil': {
          const first = ev[at - 1]?.e !== 'veil';
          if (first) {
            timed($('.art', foes[e.by]), [STILL, { transform: 'translateY(5px) scale(1.04, .95)', offset: 0.25 }, { transform: 'translateY(-10px) scale(1.01, 1.05)', offset: 0.6 }, STILL], 520);
            await wait(130);
            cue('trip_veil');
          }
          if (e.by !== e.i) stage()?.linked(artBox(e.by), artBox(e.i));
          stage()?.veiled(artBox(e.i), VEIL_MS);
          foe!.classList.add('veiled');
          if (!calm.matches) $$('.gl', foe!).forEach((g, k) => g.animate([{ transform: `translateY(-150%) rotate(${k % 2 ? 24 : -24}deg)`, opacity: 0 }, { transform: 'translateY(6%)', opacity: 1, offset: 0.7 }, STILL], { duration: VEIL_MS - 200, delay: k * 40, fill: 'backwards', easing: 'cubic-bezier(.3,.1,.4,1)' }));
          if (!stage()) fx(spot, 'guard');
          await wait(ev[at + 1]?.e === 'veil' ? 90 : VEIL_MS + 60);
          break;
        }
        case 'split':
          cue('trip_split');
          stage()?.parted(artBox(e.i), SPLIT_MS, f0.foes[e.i].kind);
          timed(art, [STILL, ...[5, -6, 7, -8, 9].map((x, k) => ({ transform: `translateX(${x}px) scale(${1 + k * 0.012}, ${1 - k * 0.008})` })), STILL], SPLIT_MS);
          await wait(SPLIT_MS);
          quake('mid');
          vfx?.hold(FEEL.mid.stop, PEAK_MS);
          part(e.i, e.to);
          hpBar(bodyOf(e.i), e.hp, max(e.i), String(e.hp));
          hpBar(bodyOf(e.to), e.n, max(e.to), String(e.n));
          await wait(360);
          break;
        case 'soar':
          stage()?.soared(artBox(e.i), f0.foes[e.i].kind);
          foe!.classList.remove('stun');
          pose(foe!, 'aloft');
          cue('trip_soar');
          timed(art, [{ transform: 'scale(1.09, .84)' }, { transform: 'translateY(-3%) scale(.93, 1.06)', offset: 0.2 }, { transform: 'scale(1.09, .88)', offset: 0.44 }, { transform: 'translateY(-9%) scale(.9, 1.1)', offset: 0.72 }, STILL], 730);
          await wait(500);
          break;
        case 'harden':
          if (foe!.classList.contains('aloft') || foe!.classList.contains('fell')) {
            pose(foe!, '');
            await wait(170);
          }
          stage()?.hardened(artBox(e.i));
          cue('trip_harden');
          pose(foe!, '', true);
          timed($('.husk', foe!), [{ clipPath: 'inset(100% -5% -5% -5%)' }, { clipPath: 'inset(-5%)' }], 440);
          timed(art, [STILL, { transform: 'scale(1.05, .94)', offset: 0.35 }, { transform: 'scale(1.05, 1.06)', offset: 0.64 }, STILL], 640);
          if (!stage()) fx(spot, 'guard');
          await wait(430);
          pop(spot, e.n, 'dull', 40);
          quake('mid');
          await wait(160);
          break;
        case 'gale':
          stage()?.galed(artBox(e.i));
          cue('trip_gale');
          timed(art, [STILL, { transform: 'translateY(5px) scale(1.05, .93)', offset: 0.22 }, { transform: 'translateY(-14px) scale(1.04, 1.08)', offset: 0.58 }, { transform: 'translateY(-14px) scale(1.04, 1.08)', offset: 0.74 }, STILL], 790);
          await wait(420);
          quake('mid');
          await wait(180);
          break;
        case 'wind':
          drawWind();
          stage()?.blow(e.to);
          cue(`trip_wind_${e.to}`);
          await wait(240);
          break;
        case 'break':
          // 떨어지면서 끊긴 것은 떨어지는 장면에 들어 있다
          if (ev[at - 1]?.e === 'fall') break;
          if (star && R.rules.foes[f0.foes[e.i].kind].moves[R.fight!.foes[e.i].move].t === 'rewind') {
            // 돌던 톱니가 걸려 덜컥이다가 깨진다
            cue('trip_jam');
            stage()?.heaven.jammed(artBox(e.i));
            timed($('.dial', foe!), [{ transform: 'rotate(0)', opacity: 0.9, visibility: 'visible' }, ...[8, -5, 9, -6].map((x) => ({ transform: `rotate(${x}deg)`, opacity: 0.9, visibility: 'visible' })), { transform: 'rotate(4deg) scale(1.15)', opacity: 0, visibility: 'visible' }], 300);
            await wait(210);
          }
          if (star) foe!.classList.remove('winding');
          if (star) $('.again', bodyOf(e.i)).classList.remove('on');
          if (stage()) stage()!.broke(artBox(e.i));
          else fx(spot, 'shatter');
          const stopped = flow && manor && R.rules.foes[f0.foes[e.i].kind].moves[R.fight!.foes[e.i].move].t === 'drink';
          pop(spot, stopped ? '흡혈 차단' : '끊었다', 'word great', stopped ? 38 : 58);
          quake('big');
          vfx?.hold(FEEL.big.stop, PEAK_MS);
          play1('trip_break');
          foe!.classList.add('stun');
          reread(e.i);
          await wait(320);
          break;
        case 'foeDown':
          if (lordly(e.i)) lordFell = true;
          if (foe!.classList.contains('aloft')) {
            cue('trip_fall');
            await drop(e.i);
            await wait(60);
          }
          if (spined && lordly(e.i) && !calm.matches) {
            await lordSinks(e.i);
            foe!.classList.add('down');
            foe!.classList.remove('front', 'soaked');
            await wait(120);
            break;
          }
          if (rider && lordly(e.i) && !calm.matches) {
            await lordFades(e.i);
            foe!.classList.add('down');
            foe!.classList.remove('front', 'winding');
            await wait(120);
            break;
          }
          if (painted(e.i) && !calm.matches) {
            if (lordly(e.i)) await lordCrumbles(e.i);
            else {
              play1('trip_foe_die');
              foe!.dataset.cracks = '4';
              const fall = crumble(e.i);
              timed(art, [STILL, ...[4, -5, 6, -5].map((x) => ({ transform: `translateX(${x}px)` })), STILL], 250);
              await wait(110);
              foe!.dataset.cracks = '5';
              await wait(130);
              cue('trip_flake');
              stage()?.echoing.crumbled(artBox(e.i), false);
              fall();
            }
            foe!.classList.add('down');
            foe!.classList.remove('front', 'cv-repeats');
            reread(e.i);
            await wait(lordly(e.i) ? 1500 : 560);
            break;
          }
          if (sea && !calm.matches) {
            if (armed && lordly(e.i)) await lordFounders(e.i);
            else await drowns(e.i);
            foe!.classList.add('down');
            foe!.classList.remove('front', 'ab-dying');
            reread(e.i);
            await wait(lordly(e.i) ? 160 : 60);
            break;
          }
          if (court && !calm.matches) {
            unline(e.i);
            if (lordly(e.i)) await lordRuins(e.i);
            else await ashes(e.i);
            foe!.classList.add('down');
            foe!.classList.remove('front');
            reread(e.i);
            await wait(lordly(e.i) ? 260 : 60);
            break;
          }
          if (manor && !calm.matches) {
            if (lordly(e.i)) await lordScatters(e.i);
            else await fades(e.i);
            foe!.classList.add('down');
            foe!.classList.remove('front');
            reread(e.i);
            await wait(lordly(e.i) ? 200 : 60);
            break;
          }
          if (heat && !calm.matches) {
            const lord = lordly(e.i);
            tuck(true);
            play1(lord ? 'trip_lord_die' : 'trip_foe_die');
            const ms = lord ? 1450 : 420;
            stage()?.caldera.crumble(artBox(e.i), lord);
            const a = timed(art, [STILL, { clipPath: worn1(-10), offset: .12 }, { clipPath: worn1(48), transform: 'translateY(6%) rotate(2deg)', offset: .62 }, { clipPath: worn1(105), transform: 'translateY(13%) scale(1,.76)', opacity: 0 }], ms);
            await wait(ms - 30);
            foe!.classList.add('down');
            foe!.classList.remove('front');
            a?.cancel();
            reread(e.i);
            await wait(lord ? 440 : 50);
            break;
          }
          if (dune && !calm.matches) {
            if (lordly(e.i)) await lordTopples(e.i);
            else await sifts(e.i);
            foe!.classList.add('down');
            foe!.classList.remove('front');
            reread(e.i);
            await wait(lordly(e.i) ? 200 : 60);
            break;
          }
          if (nest && !calm.matches) {
            const lord = lordly(e.i);
            play1(lord ? 'trip_lord_die' : 'trip_foe_die');
            stage()?.lair.fallen(artBox(e.i), icy(e.i), lord);
            foe!.classList.remove('dr-open', 'dr-angry', 'dr-next');
            const ms = lord ? 1060 : 400;
            timed(art, [STILL, { transform: 'translateY(5%) rotate(-4deg)', offset: 0.4 }, { transform: 'translateY(18%) rotate(-7deg) scale(1.06,.76)', opacity: 0 }], ms);
            if (lord) {
              await wait(570);
              quake('big');
            }
            await wait(lord ? ms - 590 : ms - 20);
            foe!.classList.add('down');
            foe!.classList.remove('front');
            reread(e.i);
            await wait(lord ? 260 : 60);
            break;
          }
          if (lordly(e.i) && stage()) await lordDies(e.i);
          else if (lordFell && !lordly(e.i)) {
            // 군주를 따라 시들어 주저앉는다
            play1('trip_foe_die');
            stage()?.wilted(artBox(e.i));
            anim(art, [STILL, { transform: 'rotate(7deg) scale(.96, .8)', filter: 'brightness(.7) sepia(.6)', opacity: 1, offset: 0.45 }, { transform: 'rotate(16deg) scale(.8, .25)', filter: 'brightness(.35) sepia(.8)', opacity: 0 }], 460);
            await wait(440);
            foe!.classList.add('down');
            await wait(60);
            break;
          } else {
            play1(lordly(e.i) ? 'trip_lord_die' : 'trip_foe_die');
            stage()?.fell(artBox(e.i));
          }
          if (foe!.classList.contains('under')) splash(foe!, false);
          else scatter(foe!, f0.foes[e.i].kind);
          foe!.classList.add('down');
          foe!.classList.remove('front', 'thorny', 'fell', 'crusted');
          if (caves) foe!.classList.remove('cv-repeats');
          if (storm) foe!.classList.remove('soaked', 'brim');
          if (star) foe!.classList.remove('winding');
          if (prism) {
            foe!.classList.remove('veiled', 'whole', 'born');
            for (const o of $('.orbs', foe!).children) o.classList.remove('on');
          }
          reread(e.i);
          // 부하가 쓰러지면 깨우는 적의 할 일이 바로 바뀐다. 적의 차례에는 판이 이미 다음 차례라 끝나고 그린다
          if (!theirs && wood) foes.forEach((_, i) => i !== e.i && alive(i) && kindOf(i).moves.some((m) => m.t === 'call') && drawPlan(i));
          await wait(lordly(e.i) && stage() ? 620 : 180);
          break;
        case 'burned':
          if (stage()) stage()!.burned(artBox(e.i));
          else fx(spot, 'fire');
          play1('trip_burn');
          pop(spot, e.n, 'gold', 40);
          hpBar(bodyOf(e.i), e.hp, max(e.i), String(e.hp));
          await wait(180);
          break;
        case 'scale':
          uncoil(e.i);
          break;
        case 'rage':
          // 소리와 눈빛은 첫 타에서 예약했다. 여기서 공격 숫자도 바꾼다.
          drawPlan(e.i);
          flag(planOf(e.i), 'dr-hot', !!R.rage(R.fight!.foes[e.i])?.now);
          break;
        case 'coil':
          cue('trip_coil');
          tuck(true);
          stage()?.lair.close(artBox(e.i));
          timed(art, [STILL, { transform: 'translateY(-3%) scale(1.04)', offset: 0.34 }, { transform: 'translateY(7%) scale(.86,.8)', offset: 0.74 }, STILL], 840);
          await wait(620);
          for (const b of foes) b.classList.remove('dr-open', 'dr-next');
          await wait(160);
          break;
        case 'swing':
          drained = [];
          raked = false;
          bigSwing = e.big || lordly(e.i);
          {
            const end = ev.findIndex((x, k) => k > at && !/^(hurt|poison|sap|down|bind|wet)$/.test(x.e));
            const n = ev.slice(at, end < 0 ? undefined : end).filter((x) => x.e === 'hurt').length;
            swung = { i: e.i, big: e.big, all: e.all, n: 0, of: n };
            bites = kindOf(e.i).heads && !e.all && n > 1 ? 0 : -1;
          }
          if (tusked && lordly(e.i) && (e.all || e.big) && !calm.matches) {
            await wait(e.all ? tread(e.i) : chargeIn(e.i));
            break;
          }
          if (sea && !calm.matches) {
            const ms = wind1(e.i, e.all, e.big);
            if (ms) {
              await wait(ms);
              break;
            }
          }
          tuck(true);
          if (heat) {
            const kind = f0.foes[e.i].kind;
            const pinion = kind === 'phoenix' && e.big;
            const wind = kind === 'phoenix' && e.all;
            const bolt = kind === 'boltcatcher' || (kind === 'thunderbeast' && e.all);
            if (pinion || wind || bolt) {
              swung.early = true;
              cue(pinion ? 'trip_pinion' : wind ? 'trip_firewind' : 'trip_ashbolt');
              const ms = pinion ? 800 : wind ? 450 : 100;
              if (!bolt && !calm.matches) {
                stage()?.caldera.wings(artBox(e.i), pinion);
                timed(art, [STILL, { transform: 'translateY(4%) scale(.91)', offset: .28 }, { transform: 'translateY(-5%) scale(1.16)', offset: .72 }, { transform: 'translateY(2%) scale(1.04)', offset: .84 }, STILL], ms * 1.2);
              }
              await wait(ms);
              break;
            }
          }
          if (nest && !calm.matches) {
            const ms = soar(e.i, e.all, e.big);
            if (ms) {
              swung.early = true;
              await wait(ms);
              break;
            }
          }
          if (manor && !calm.matches) {
            const ms = stalk(e.i, e.all ? 'all' : e.big ? 'big' : 'hit', swung!.of);
            if (ms) {
              swung!.early = true;
              await wait(ms);
              break;
            }
          }
          if (dune && !calm.matches) {
            const ms = prowl(e.i, e.all ? 'all' : e.big ? 'big' : 'hit');
            if (ms) {
              swung!.early = true;
              await wait(ms);
              break;
            }
          }
          if (court && !calm.matches) {
            const ms = heft(e.i, e.all, e.big);
            if (ms) {
              await wait(ms);
              break;
            }
          }
          if (e.big && DIVES[f0.foes[e.i].kind] && !calm.matches) {
            await wait(plunge(e.i));
            break;
          }
          if (e.big && AIMS[f0.foes[e.i].kind] && stage()) {
            const ms = AIMS[f0.foes[e.i].kind];
            stage()!.aiming(artBox(e.i), ms, AIM_HUES[f0.foes[e.i].kind]);
            timed(art, [STILL, { transform: 'translateX(5px) scale(1.03, .97)', offset: 0.3 }, { transform: 'translateX(5px) scale(1.03, .97)' }], ms);
            await wait(ms);
          }
          if (spined && e.big && lordly(e.i) && stage()) await kindle(e.i);
          if (horned && e.big && lordly(e.i) && stage()) {
            // 뿔에 일곱 빛이 차례로 켜지는 동안 고개를 든다
            const all = $$('.horn', foe!).map(boxOf);
            const box = artBox(e.i);
            stage()!.horned(all, { x: box.x + box.w * (horned.brow[0] / 100 - 0.5), y: box.y + box.h * (horned.brow[1] / 100 - 0.5) }, HORN_MS);
            timed(art, [STILL, { transform: 'translateY(4px) scale(1.015, .97)', offset: 0.2 }, { transform: 'translateY(-1.5%) scale(1.02, 1.035)', offset: 0.8 }, { transform: 'translateY(-1.5%) scale(1.02, 1.035)' }], HORN_MS);
            await wait(HORN_MS);
          }
          if (rider && lordly(e.i) && foe) {
            // 활을 쏘는 몸은 달려들지 않는다: 뒤로 당겼다가 놓는 순간 튕긴다
            if (e.big && stage()) await bend(e.i);
            const back = `translate(${e.big ? 2.4 : 1.4}%, 0) rotate(${e.big ? 1.6 : 1}deg) scale(1.02)`;
            timed(art, [e.big ? { transform: back } : STILL, { transform: back, offset: 0.42, easing: 'cubic-bezier(.1,.9,.2,1)' }, { transform: `translate(${e.big ? -3.4 : -2}%, .5%) rotate(-1.4deg) scale(1.03)`, offset: 0.54 }, STILL], e.big ? 460 : 340);
            await wait(e.big ? 170 : 140);
            break;
          }
          if (foe) {
            // 웅크렸다가 화면 앞으로 달려든다. 그동안은 어둠과 다른 적보다 앞에 선다
            const z = foe.style.zIndex;
            foe.style.zIndex = '30';
            const near = bigSwing ? 1.24 : 1.34;
            const a = anim(art, [STILL, { transform: 'translateY(-8px) scale(.95) rotate(-1.5deg)', offset: 0.28, easing: 'cubic-bezier(.7,0,.9,.4)' }, { transform: `translateY(12%) scale(${near}) rotate(2deg)`, offset: e.big ? 0.5 : 0.46 }, { transform: `translateY(11%) scale(${near - 0.02}) rotate(2deg)`, offset: 0.66 }, STILL], e.big ? 520 : 400);
            if (a) a.onfinish = a.oncancel = () => (foe.style.zIndex = z);
            else foe.style.zIndex = z;
          }
          await wait(e.big ? 250 : 170);
          break;
        case 'hurt':
          if (swung && (!raked || (!swung.all && swung.n))) {
            if (swung.n) await wait(70);
            if (swung.seal ? sealed(swung.i, e.who) : strike(swung.i, swung.big, swung.all, swung.n, swung.again, swung.drink, swung.early)) {
              raked = true;
              bites = -1;
              // 이어지는 공격은 마지막 한 대에만 크게 준다
              const tier: Tier = swung.again || (!swung.all && swung.n < swung.of - 1) ? 'small' : swung.big || e.n >= hero(e.who).max * 0.3 ? 'big' : 'mid';
              if (tusked && lordly(swung.i) && (swung.all || swung.big)) sink(swung.again ? 6 : 13);
              else if ((armed && swung.big) || swung.seal) sink(16);
              else quake(tier);
              vfx?.hold(FEEL[tier].stop, PEAK_MS);
            }
            swung.n++;
            // 이어지는 공격의 다음 소리와 다리: 200ms 뒤에 닿는다
            // 다음 앞발은 내리치기 0.15초 앞에 소리가 난다
            if (dune && lordly(swung.i) && !swung.all && !swung.big && swung.n < swung.of && !calm.matches) pawed(swung.i, swung.n, 230);
            if (sea && !swung.all && swung.n < swung.of && !calm.matches) {
              lead(f0.foes[swung.i].kind, 'hit', 200);
              if (armed) whip(STRIKES[swung.n % 4], 200);
            }
          }
          if (bites >= 0) {
            if (bites) await wait(70);
            bite(bites++);
            raked = true;
            quake('small');
          }
          if (storm && swung && acts[swung.i]?.volt) stage()?.jolted(mateBox(e.who));
          // 전체 공격은 앞사람이 막았어도 처음으로 체력이 닳은 사람에게서 한 번만 켠다.
          if (e.n && swung && !swung.seal && raked && (!swung.all || !drained.length)) flashHurt(swung.big, swung.again);
          if (e.n) drained.push(e.who);
          if (e.n) {
            if (!raked) {
              raked = true;
              rake(bigSwing);
              if (bigSwing || e.n >= hero(e.who).max * 0.3) quake(bigSwing ? 'big' : 'mid');
            }
            setMood($('.pt', who!), 'sad');
            anim(who, [STILL, { transform: 'translate(-9px, 10px) rotate(-5deg)', offset: 0.12 }, { transform: 'translate(-9px, 10px) rotate(-5deg)', offset: 0.32 }, { transform: 'translate(7px, -3px) rotate(3deg)', offset: 0.5 }, STILL], 280);
            anim($('.tint:not(.venom)', who!), [{ opacity: 0.85 }, { opacity: 0 }], 460);
            play1(e.n >= hero(e.who).max * 0.3 ? 'trip_hurt_big' : 'trip_hurt');
          } else {
            play1('trip_guard');
            // 흡혈이 있는 곳에서는 효과 층이 칸 뒤에 있으니 방패는 숫자와 같은 층에 그린다
            if (stage() && !manor && !dune && !heat && !nest) stage()!.guard(mateBox(e.who));
            else fx(spot, 'guard');
          }
          if (flow && at > atBurst && burstEnd >= at) pop(spot, `분출 ${e.n || '막음'}`, e.n ? 'bad' : 'word', 24);
          else pop(spot, e.n || '막음', e.n ? 'bad' : 'word', e.n ? (e.n >= hero(e.who).max * 0.3 ? 62 : 46) : 26);
          hpBar(who!, e.hp, hero(e.who).max, String(e.hp));
          if (at > atBurst && burstEnd >= at) {
            if (at === burstEnd) await wait(490);
            break;
          }
          // 떨어진 별은 하나가 모두를 친다: 세 사람의 피해가 한 순간에 나온다
          if (fell && ev[at + 1]?.e === 'hurt') break;
          fell = false;
          if (atOnce(ev[at + 1])) break;
          if (heat && swung && lordly(swung.i) && swung.big) await wait(600);
          // 찍힌 도장이 부서진 다음에 다음 적이 움직인다
          if (nest && swung) {
            if (swung.big && lordly(swung.i) && stage()) await wait(1520);
            if (swung.all || swung.n === swung.of) foes[swung.i].classList.remove('dr-angry');
          }
          if (swung?.seal && stage()) await wait(SHATTER_MS - 60);
          // 세 머리가 잇달아 문다: 소리가 한 번에 셋이라 사이를 맞춘다
          await wait(court && swung && !swung.all && swung.n < swung.of && LEADS[f0.foes[swung.i].kind]?.hit ? 50 : swung?.early && !swung.all && swung.n < swung.of ? (f0.foes[swung.i].kind === 'werewolf' ? 90 : dune && lordly(swung.i) ? 160 : f0.foes[swung.i].kind === 'dunerunner' ? 110 : 40) : 130);
          break;
        case 'erupt':
          tuck(true);
          swung = null;
          bites = -1;
          raked = true;
          cue('trip_erupt');
          stage()?.caldera.rumble();
          await wait(600);
          rift(0);
          stage()?.caldera.burst();
          quake('big');
          break;
        case 'blast':
          hpBar(bodyOf(e.i), e.hp, max(e.i), String(e.hp));
          if (flow) pop(spot, `분출 ${e.n || '막음'}`, e.n ? 'great' : 'word', 30);
          else pop(spot, e.n || '막음', e.n ? 'great' : 'word', e.n ? 56 : 26);
          blink(lit(foe!), lordly(e.i));
          break;
        case 'heat':
        case 'cool':
          if (e.e === 'heat') sound.play('trip_heat', { rate: 1 + 0.06 * (e.n - 1) });
          if (e.e === 'cool') cue('trip_cool');
          const cell = $$('.vc-rift span i')[e.e === 'cool' ? e.n : e.n - 1];
          if (cell) stage()?.caldera.change(boxOf(cell), e.e === 'cool');
          rift(e.n);
          break;
        case 'brim':
          if (!ev.slice(at + 1).some(x => x.e === 'erupt')) cue('trip_brim');
          break;
        case 'stoke':
          tuck(true);
          cue('trip_stoke');
          stage()?.caldera.stoke(artBox(e.i));
          await wait(350);
          rift(e.n);
          await wait(230);
          break;
        case 'drink': {
          // 잔을 기울이듯 몸을 뒤로 젖혔다가 덮친다. 다 막힌 것이면 덮치는 소리만 난다
          const end = ev.findIndex((x, k) => k > at && !/^(hurt|poison|sap|down|bind|wet)$/.test(x.e));
          const rest1 = ev.slice(at, end < 0 ? undefined : end + 1);
          drained = [];
          raked = false;
          bites = -1;
          bigSwing = true;
          tuck(true);
          swung = { i: e.i, big: true, all: false, n: 0, of: rest1.filter((x) => x.e === 'hurt').length, drink: true, early: true };
          cue(rest1.at(-1)?.e === 'balk' ? 'trip_lunge' : 'trip_drink');
          if (foe) {
            const z = foe.style.zIndex;
            foe.style.zIndex = '30';
            const near = lordly(e.i) ? 1.1 : 1.28;
            const a = timed(art, [STILL, { transform: 'translateY(-3%) rotate(-3deg) scale(.97, 1.03)', offset: 0.24, easing: 'cubic-bezier(.7,0,.9,.4)' }, { transform: `translateY(9%) scale(${near}) rotate(1.5deg)`, offset: 0.48 }, { transform: `translateY(8%) scale(${near - 0.02})`, offset: 0.72 }, STILL], DRINK_MS / 0.46);
            if (a) a.onfinish = a.oncancel = () => (foe.style.zIndex = z);
            else foe.style.zIndex = z;
          }
          await wait(DRINK_MS);
          break;
        }
        case 'sip': {
          // 닳은 만큼이 실로 감겨 올라가 적의 체력 줄이 찬다
          const ms = e.big ? GULP_MS : SIP_MS;
          const base = bodyOf(e.i);
          if (!e.big) cue('trip_sip');
          const from = drained.map(mateBox);
          // 흡혈을 반으로 줄이는 사람이 서 있으면 실의 절반이 끊긴다
          const cutter = R.s.party.find((p) => p.hp > 0 && R.rules.heroes[p.id].perks?.reclaim)?.id;
          if (cutter) {
            brisk(cutter, 'cut');
            stage()?.parlor.snapped(mateBox(cutter), artBox(e.i));
            cue('trip_balk');
            await wait(SNAP_MS * 0.6);
          }
          if (from.length) stage()?.parlor.sipped(from, artBox(e.i), e.big, ms);
          sipping(e.i, (e.hp - e.n) / max(e.i), e.n / max(e.i), e.n);
          await wait(ms * 0.55);
          glut(e.i, e.big);
          base.style.setProperty('--fill', `${Math.round(ms * 0.55)}ms`);
          base.classList.add('vl-fill');
          hpBar(base, e.hp, max(e.i), String(e.hp));
          pop(lordly(e.i) ? spot : $('.spot', foe!), flow ? `흡혈 +${e.n}` : `+${e.n}`, 'vl-pop', flow ? 30 : e.big ? 46 : 34);
          if (e.big) anim(art, [STILL, { transform: 'translateY(-1.5%) scale(1.03, 1.04)', offset: 0.4 }, STILL], 420);
          await wait(ms * 0.55);
          sipping(e.i, 0, 0, 0);
          window.setTimeout(() => !gone() && base.classList.remove('vl-fill'), 60);
          break;
        }
        case 'balk':
          if (flow) pop(spot, '흡혈 차단', 'word', 30);
          cue('trip_balk');
          sipping(e.i, 0, 0, 0);
          if (swung) stage()?.parlor.snapped(mateBox(ev.slice(0, at).reverse().find((x) => x.e === 'hurt')?.who ?? party[0].id), artBox(e.i));
          timed(art, [STILL, { transform: 'translateY(-3%) scale(.96, 1.02) rotate(2deg)', offset: 0.3 }, STILL], 320);
          await wait(SNAP_MS);
          break;
        case 'bury':
        case 'miss': {
          if (dune) {
            // 노린 사람의 발밑이 0.2초에 꺼진다. 헛치면 빈 모래만 꺼진다
            tuck(true);
            cue(e.e === 'bury' ? 'trip_bury' : 'trip_sift');
            const x = who ? mateBox(e.e === 'bury' ? e.who : '').x : app.clientWidth / 2;
            stage()?.waste.pitted(x, PIT_MS, !!who, artBox(e.i));
            timed(art, [STILL, { transform: 'translateY(-3%) scale(.98, 1.04)', offset: 0.3, easing: 'cubic-bezier(.8,0,1,.6)' }, { transform: 'translateY(4%) scale(1.05, .94)', offset: 0.5 }, STILL], PIT_MS / 0.45);
            await wait(PIT_MS);
            if (who) {
              anim(who, [STILL, { transform: 'translateY(13px) rotate(-3deg)', offset: 0.24 }, { transform: 'translateY(10px) rotate(2deg)', offset: 0.6 }, STILL], 420);
              if (!stage()) fx($('.spot', who), 'thud');
            } else {
              if (!stage()) fx(spot, 'thud');
              pop($('.spot', foe!), '빗나감', 'word', 30);
            }
            quake('small');
            await wait(stage() ? 380 : 160);
            break;
          }
        }
        // falls through
        case 'verdict': {
          if (e.e === 'bury') break;
          const lord = lordly(e.i);
          const ms = lord ? GAVEL_MS : SEAL_MS;
          const who1 = e.e === 'verdict' ? e.who : undefined;
          raked = false;
          bites = -1;
          bigSwing = true;
          swung = { i: e.i, big: true, all: false, n: 0, of: 1, seal: true };
          const key = who1 ? (lord ? 'trip_gavel' : 'trip_verdict') : 'trip_miss';
          if (!who1 && lord) window.setTimeout(() => !gone() && cue(key), ms - SEAL_MS);
          else cue(key);
          const box = artBox(e.i);
          const x = sealAt(who1);
          stage()?.judge.falls(x, ms, !!who1, lord);
          if (lord) {
            stage()?.judge.raised(box, ms);
            timed(art, [STILL, { transform: 'translateY(-1.5%) rotate(-1.2deg) scale(1.015, 1.03)', offset: 0.34 }, { transform: 'translateY(-2.4%) rotate(-1.6deg) scale(1.02, 1.04)', offset: 0.54, easing: 'cubic-bezier(.8,0,1,.6)' }, { transform: 'translateY(3.4%) rotate(1.2deg) scale(1.05, .965)', offset: 0.64 }, { transform: 'translateY(2.6%) scale(1.03, .98)', offset: 0.78 }, STILL], ms / 0.62);
          } else timed(art, [STILL, { transform: 'translateY(-4%) rotate(-3deg) scale(1.02, 1.05)', offset: 0.34, easing: 'cubic-bezier(.8,0,1,.6)' }, { transform: 'translateY(4%) rotate(3deg) scale(1.08, .96)', offset: 0.6 }, STILL], ms / 0.58);
          if (lord) {
            await wait(ms - 130);
            stage()?.judge.papered();
            await wait(130);
          } else await wait(ms);
          unline(e.i);
          if (who1) break;
          stage()?.judge.lands(x, false, lord);
          if (!stage()) fx(spot, 'thud');
          quake('mid');
          pop(spot, '빗나감', 'word', 30);
          await wait(stage() ? 420 : 160);
          break;
        }
        case 'brand': {
          // 매달려 있던 도장이 달아올라 떨어지고, 앞의 낙인은 식어 사라진다
          for (const m of mates) if (m !== who) m.classList.remove('jd-hot');
          const st = $('.jd-stamp', who!);
          window.setTimeout(() => !gone() && cue('trip_brand'), SEAR_MS - 52);
          who!.classList.add('jd-fire');
          anim(st, [{ transform: 'none', opacity: 1, visibility: 'visible' }, { transform: 'translateY(-26%) scale(1.06)', opacity: 1, visibility: 'visible', offset: 0.24, easing: 'cubic-bezier(.8,0,1,.6)' }, { transform: 'translateY(66%) scale(1.5)', opacity: 1, visibility: 'visible', offset: 0.45 }, { transform: 'translateY(66%) scale(1.5, 1.44)', opacity: 1, visibility: 'visible', offset: 0.66 }, { transform: 'translateY(-30%) scale(1.2)', opacity: 0, visibility: 'visible' }], SEAR_MS / 0.45);
          await wait(SEAR_MS);
          drawBrand(true);
          stage()?.judge.branded(mateBox(e.who));
          anim(who, [STILL, { transform: 'translateY(7px) scale(1.03, .94)', offset: 0.2 }, { transform: 'translateY(7px) scale(1.03, .94)', offset: 0.45 }, STILL], 300);
          anim($('.jd-mark', who!), [{ transform: 'scale(1.1)', opacity: 0 }, { transform: 'scale(.98)', opacity: 1, offset: 0.3 }, STILL], 300);
          quake('small');
          await wait(230);
          who!.classList.remove('jd-fire');
          break;
        }
        case 'heal':
          if (rung) {
            helped ||= rehelp(rung);
            if (e.n) pop(spot, `+${e.n}`, 'cv-num', 34);
            play1('trip_heal');
            await wait(110);
            break;
          }
          if (stage()) {
            if (!helped) stage()!.healed(mateBox(e.who));
          } else fx(spot, 'heal');
          if (e.n) pop(spot, `+${e.n}`, 'good', 42);
          play1('trip_heal');
          await wait(130);
          if (R.rules.heroes[doer]?.perks?.clearWet && wearing.get(who!)?.[4] && !hero(e.who).wet) {
            shed(who!, e.who, 'wet');
            await wait(300);
          }
          if (R.rules.heroes[doer]?.perks?.clearSand && who!.classList.contains('bn-in') && !hero(e.who).sunk) {
            cue('trip_unmire');
            who!.classList.add('bn-out');
            who!.classList.remove('bn-in');
            window.setTimeout(() => !gone() && who!.classList.remove('bn-out'), CLIMB_MS);
            shed(who!, e.who, 'sand');
            await wait(300);
          }
          break;
        case 'recall':
          await recall(who!, e.who, ev.slice(at).find((x) => x.e === 'heal' && x.who === e.who));
          break;
        case 'shield':
          if (rung) {
            helped ||= rehelp(rung);
            pop(spot, `${GLYPH.guard}${e.n}`, 'cv-num', 34);
            await wait(110);
            break;
          }
          if (!stage()) fx(spot, 'guard');
          else if (!helped) stage()!.guard(mateBox(e.who));
          await wait(80);
          break;
        case 'boost':
          if (rung) {
            helped ||= rehelp(rung);
            play1('trip_buff');
            pop(spot, `+${e.n}`, 'cv-num', 34);
            await wait(110);
            break;
          }
          if (!e.n) {
            shed(who!, e.who, 'sap');
            await wait(300);
            break;
          }
          if (stage()) {
            if (!helped) stage()!.boosted(mateBox(e.who));
          } else fx(spot, 'star');
          play1('trip_buff');
          pop(spot, `+${e.n}`, 'gold', 38);
          await wait(130);
          break;
        case 'foeShield':
          if (stage()) stage()!.guard(artBox(e.i));
          else fx(spot, 'guard');
          play1('trip_guard');
          await wait(170);
          break;
        case 'foeUp':
          play1('trip_buff');
          if (heat) stage()?.caldera.gather(artBox(e.i));
          else if (nest) stage()?.lair.charge(artBox(e.i));
          else if (dune) stage()?.waste.swelled(artBox(e.i));
          else stage()?.boosted(artBox(e.i), true, caves, court, manor);
          if (wild) {
            // 부추기는 적이 먼저 몸을 세우고, 힘이 오른 적은 밝아지며 부푼다
            const by = foes.findIndex((_, i) => i !== e.i && alive(i) && acts[i]?.t === 'cheer');
            if (by >= 0 && !cheered) {
              anim($('.art', foes[by]), [STILL, { transform: 'translateY(-14px) scale(1.04) rotate(-2deg)', offset: 0.35 }, { transform: 'translateY(-14px) scale(1.04) rotate(-2deg)', offset: 0.6 }, STILL], 420);
              await wait(170);
            }
            cheered = true;
            if (!stage()) fx(spot, 'star');
            anim(lit(foe!), [{ opacity: 0, visibility: 'visible' }, { opacity: 0.4, visibility: 'visible', offset: 0.35 }, { opacity: 0, visibility: 'visible' }], 380);
            anim(art, [STILL, { transform: 'scale(1.07, 1.09)', offset: 0.35 }, STILL], 380);
          }
          pop(spot, `힘 +${e.n}`, 'word', 32);
          await wait(180);
          break;
        case 'foeHeal':
          if (stage()) stage()!.healed(artBox(e.i), court || manor || dune || !!heat || nest);
          else fx(spot, 'heal');
          play1('trip_heal');
          anim(art, [STILL, { transform: 'scale(1.03, .97)', offset: 0.25 }, { transform: 'scale(.99, 1.04)', offset: 0.6 }, STILL], 420);
          pop(spot, `+${e.n}`, 'good', 46);
          hpBar(bodyOf(e.i), e.hp, max(e.i), String(e.hp));
          await wait(260);
          break;
        case 'dive':
          if (stage()) stage()!.water(artBox(e.i), false);
          else splash(foe!, false);
          play1('trip_dive');
          foe!.classList.add('under');
          await wait(320);
          break;
        case 'rise':
          if (stage()) stage()!.water(artBox(e.i), true);
          else splash(foe!, true);
          play1('trip_rise');
          foe!.classList.remove('under');
          anim(art, [{ transform: 'scale(.96, 1.02)' }, { transform: 'translateY(-7%) scale(.98, 1.06)', offset: 0.45 }, STILL], 420);
          quake('mid');
          await wait(300);
          break;
        case 'droop':
          foe!.classList.add('droop');
          await wait(260);
          break;
        case 'poison':
          wear(who!, { poison: e.n });
          play1('trip_poison');
          anim($('.venom', who!), [{ opacity: 0.6 }, { opacity: 0 }], 360);
          await wait(60);
          break;
        case 'poisoned':
          stage()?.poisoned(mateBox(e.who));
          play1('trip_poison');
          anim($('.venom', who!), [{ opacity: 0.9 }, { opacity: 0.75, offset: 0.4 }, { opacity: 0 }], 620);
          anim(who, [STILL, { transform: 'translateY(5px) rotate(-2deg)', offset: 0.3 }, STILL], 260);
          pop(spot, e.n, 'sick', 42);
          hpBar(who!, e.hp, hero(e.who).max, String(e.hp));
          wear(who!, { poison: e.left });
          await wait(190);
          break;
        case 'cure':
          wear(who!, { poison: e.n });
          break;
        case 'sap':
          wear(who!, { boost: e.n });
          if (nest && swung && f0.foes[swung.i].kind === 'iceserpent') {
            cue('trip_frostbite');
            stage()?.lair.frost(maw(swung.i), mateBox(e.who));
            await wait(300);
          } else if (e.n < 0) stage()?.sapped(mateBox(e.who), caves, court || manor || dune || !!heat || nest);
          if (e.n < 0) pop(spot, `힘 −${-e.n}`, 'word weary', 26);
          if (atOnce(ev[at + 1])) break;
          await wait(120);
          break;
        case 'bind':
          snare(who!, swung ? tieOf(f0.foes[swung.i].kind) : 'vine');
          await wait(150);
          break;
        case 'free':
          loose(who!);
          break;
        case 'thorn':
          flag(foe!, 'thorny', true);
          if (stage()) stage()!.bristle(artBox(e.i));
          else fx(spot, 'shatter');
          play1('trip_thorn');
          anim(art, [STILL, { transform: 'scale(1.05, .92)', offset: 0.25 }, { transform: 'scale(.98, 1.06)', offset: 0.55 }, STILL], 420);
          anim($('.briar.back', foe!), [{ transform: 'scale(.45) rotate(-14deg)', opacity: 0 }, { transform: 'scale(1.1) rotate(3deg)', opacity: 1, offset: 0.5 }, STILL], 420);
          anim($('.briar.front', foe!), [{ transform: 'translateY(40%) scale(.9, .2)', opacity: 0 }, { transform: 'scale(1.02, 1.16)', opacity: 1, offset: 0.55 }, STILL], 420);
          pop(spot, e.n, 'thorns', 38);
          await wait(320);
          break;
        case 'thornEnd':
          flag(foe!, 'thorny', false);
          await wait(80);
          break;
        case 'prick':
          stage()?.pricked(artBox(e.i), mateBox(e.who));
          anim($('.briar.back', foe!), [STILL, { transform: 'scale(1.12)', offset: 0.3 }, STILL], 200);
          await wait(stage() ? 140 : 40);
          play1('trip_prick');
          if (e.n) {
            setMood($('.pt', who!), 'sad');
            anim(who, [STILL, { transform: 'translate(-6px, 7px) rotate(-4deg)', offset: 0.2 }, STILL], 200);
            anim($('.tint:not(.venom)', who!), [{ opacity: 0.8 }, { opacity: 0 }], 340);
          }
          pop(spot, e.n || '막음', e.n ? 'bad' : 'word', e.n ? 42 : 26);
          hpBar(who!, e.hp, hero(e.who).max, String(e.hp));
          await wait(60);
          break;
        case 'call':
          tie = tieOf(f0.foes[e.i].kind);
          stage()?.called(artBox(e.i), tie);
          play1('trip_call');
          anim(art, [STILL, { transform: 'translateY(6px) scale(1.03, .95)', offset: 0.3 }, { transform: 'translateY(7px) scale(1.035, .945)', offset: 0.55 }, { transform: 'translateY(-12px) scale(1.02, 1.09)', offset: 0.78 }, STILL], 950);
          await wait(560);
          quake('mid');
          await wait(60);
          break;
        case 'wake':
          stage()?.woke(artBox(e.i), tie);
          if (!stage()) fx(spot, 'heal');
          play1('trip_wake');
          await wait(70);
          $('.shards', foe!)?.remove();
          foe!.classList.remove('down', 'stun', 'under');
          hpBar(bodyOf(e.i), e.hp, max(e.i), String(e.hp));
          set($('.tags', bodyOf(e.i)), '');
          anim(art, [{ transform: 'translateY(38%) scale(.7, .3)', opacity: 0 }, { transform: 'translateY(-6%) scale(.96, 1.1)', opacity: 1, offset: 0.55 }, STILL], 440);
          await wait(200);
          break;
        case 'stun':
          // 멀쩡한 몸이 쉬는 것은 미뤄진 차례다
          if (acts[e.i]) pop(spot, GLYPH.delay, 'word', 44);
          else pop(spot, '휘청', 'word', 34);
          await wait(180);
          break;
        case 'mirror':
          break;
        case 'bell': {
          const tower = marks?.bell(e.who, e.n);
          if (tower) timed(tower, e.n ? [{ transform: 'rotate(-5deg) scale(1.16)' }, { transform: 'rotate(4deg) scale(1.08)', offset: 0.4 }, STILL] : [{ transform: 'translateY(-22px) scale(1.3)', opacity: 0 }, { transform: 'translateY(2px)', opacity: 1, offset: 0.5 }, STILL], 300);
          if (tower && e.n) stage()?.guest.chimed(boxOf(tower));
          if (e.n) cue(`trip_star_${Math.min(3, e.n)}`);
          await wait(e.n === 5 ? 200 : 60);
          break;
        }
        case 'toll': {
          falling = 'toll';
          fallen = 0;
          const struck = ev.slice(at + 1).flatMap((x) => (x.e === 'foeHit' ? [x.i] : []));
          if (struck.length) stage()?.guest.tolled([...new Set(struck)].map(artBox));
          cue('trip_ring');
          await wait(260);
          quake('mid');
          marks?.bell(e.who, 0);
          break;
        }
        case 'encore':
          marks?.again(e.who, true);
          who!.classList.remove('acted');
          cue('trip_glow');
          timed(who, [{ filter: 'brightness(1)' }, { filter: 'brightness(1.9)', offset: 0.3 }, { filter: 'brightness(1)' }], 460);
          await wait(220);
          break;
        case 'aim': {
          const ring = marks?.aim(e.i, e.n);
          if (ring) timed(ring, [{ scale: '1.7', opacity: 0 }, { scale: '.94', opacity: 1, offset: 0.6 }, { scale: '1', opacity: 1 }], 300);
          cue('trip_sign');
          await wait(120);
          break;
        }
        case 'round': {
          const dot = marks?.aim(e.i, e.n)?.querySelectorAll('.gs-dots > i')[e.n - 1];
          timed(dot, [{ transform: 'scale(2.6)' }, { transform: 'scale(.9)', offset: 0.6 }, STILL], 260);
          break;
        }
        case 'shell':
          falling = 'shell';
          fallen = 0;
          cue('trip_swoop');
          if (e.n) await wait(120);
          break;
        case 'well': {
          const basin = marks?.well(e.who, e.n);
          if (!basin) break;
          const from = boxOf(basin);
          if (e.n === 3) {
            timed(basin, [{ transform: 'translateY(16px) scale(.5)', opacity: 0 }, { transform: 'translateY(-3px) scale(1.1)', opacity: 1, offset: 0.6 }, STILL], 340);
            await wait(80);
            break;
          }
          cue('trip_drop');
          stage()?.guest.splashed(from, R.up().map((h) => mateBox(h.id)));
          stage()?.guest.filled(from, boxOf(energy));
          pop(energy, '+1', 'gold', 30);
          await wait(260);
          break;
        }
        case 'form':
          stage()?.guest.winged(mateBox(e.who), !!e.n);
          cue('trip_wing');
          await wait(130);
          marks?.form(e.who, !!e.n);
          await wait(110);
          break;
        case 'mark':
          stage()?.marked(artBox(e.i));
          break;
        case 'weak':
          stage()?.sapped(artBox(e.i), caves, court || manor || dune || !!heat || nest);
          break;
        case 'sink':
          // 여럿이 빠져도 한 번에 차오른다
          if (ev[at - 1]?.e !== 'sink') cue('trip_mire');
          who!.classList.remove('bn-due');
          who!.classList.add('bn-in');
          stage()?.waste.mired(mateBox(e.who), MIRE_MS);
          if (ev[at + 1]?.e !== 'sink') await wait(MIRE_MS - 140);
          break;
        case 'climb':
          cue('trip_unmire');
          who!.classList.add('bn-out');
          who!.classList.remove('bn-in');
          window.setTimeout(() => !gone() && who!.classList.remove('bn-out'), CLIMB_MS);
          stage()?.waste.climbed(mateBox(e.who));
          anim(who, [{ transform: 'translateY(12px)' }, { transform: 'translate(4px, -26px) rotate(3deg) scale(1.05)', offset: 0.45 }, STILL], CLIMB_MS);
          break;
        case 'turn':
          falling = null;
          marks?.aim(-1, 0);
          drawSand(true);
          rung = null;
          // 돌아가는 박쥐와 걷히는 천이 다 지나간 뒤에 앞으로 나온다. 우리가 먼저 움직이면 그때 나온다(use)
          tuck(false, 900);
          // 아무도 찍히지 않았으면 앞의 낙인만 식는다
          if (court && ev[at - 1]?.e !== 'brand') drawBrand(true);
          play1('trip_turn');
          break;
        case 'deepen':
          // 다음 차례의 자리는 이미 줄에 표시되어 있다: 납추의 그림자가 한 번 당겨진다
          cue('trip_deepen');
          stage()?.deep.dragged(artBox(e.i));
          if (!stage()) fx(spot, 'ice');
          timed(art, [STILL, { transform: 'translateY(-3%) scale(.99, 1.03)', offset: 0.24 }, { transform: 'translateY(4%) scale(1.03, .95)', offset: 0.62 }, STILL], 780);
          timed($('.ab-lead.ab-then .g', gauge!), [STILL, { transform: 'translateY(-7px)', offset: 0.4 }, { transform: 'translateY(9px) scale(1.12, .92)', offset: 0.64 }, STILL], 760);
          await wait(480);
          quake('small');
          await wait(200);
          break;
        case 'press':
          cue('trip_press');
          drawPress(true);
          stage()?.deep.pressed(e.n / 100);
          tighten();
          await wait(300);
          break;
        case 'echo': {
          // 남아 있던 고리가 번지고, 벽에서 돌아온 고리가 맞을 곳으로 좁혀 든다
          rung = e;
          helped = false;
          // 앞의 공격 그림이 모두 옅어진 다음에 시작한다
          for (let n = 0, ms = vfx?.left() ?? 0; ms > 20 && n < 7; n++, ms = vfx!.left()) await wait(Math.min(ms, 100));
          cue('trip_echo');
          const to = stage();
          for (const b of e.foes.length ? e.foes.map(artBox) : e.to.map(mateBox)) to?.echoing.closing(b, ECHO_MS, !e.foes.length);
          anim($('.cv-face', who!), [{ transform: 'none', opacity: 0.9 }, { transform: 'scale(1.7)', opacity: 0 }], 420);
          await wait(to ? ECHO_MS : 140);
          hear(null);
          break;
        }
        case 'ring': {
          const next = ev[at + 1]?.e;
          const n = ev.slice(0, at).filter((x) => x.e === 'ring').length;
          const to = stage();
          if (!n) cue('trip_ring');
          if (!('trip_ring' in SFX) && !n) play1('trip_hit');
          if (to && rung) to.echoing.replay(rung.id, artBox(e.i), n, next === 'foeDown');
          else fx(spot, 'thud');
          blink(lit(foe!), painted(e.i) || !!armed);
          vfx?.hold(FEEL.mid.stop, PEAK_MS);
          if (!n) quake('mid');
          const push = 'translateY(5px) scale(1.03, .965)';
          anim(art, [{ transform: push }, { transform: push, offset: 0.3 }, { transform: 'translateY(-4px) scale(.985, 1.015)', offset: 0.6 }, STILL], 340);
          pop(spot, e.n ? `${e.n}<small>메아리</small>` : '막힘', e.n ? 'cv-num' : 'word', e.n ? Math.min(92, 46 + e.n) : 28, 760);
          hpBar(bodyOf(e.i), e.hp, max(e.i), String(e.hp));
          cracks(e.i, e.hp);
          await wait(next === 'ring' ? 60 : next === 'foeDown' ? 110 : 240);
          break;
        }
        case 'again': {
          // 같은 몸의 그림자가 앞의 움직임을 한 번 더 한다
          const m = acts[e.i];
          const end = ev.findIndex((x, k) => k > at && !/^(hurt|poison|sap|down|bind|wet)$/.test(x.e));
          raked = false;
          bites = -1;
          bigSwing = false;
          swung = { i: e.i, big: m?.as === 'big', all: e.all, n: 0, of: ev.slice(at, end < 0 ? undefined : end).filter((x) => x.e === 'hurt').length, again: true };
          cue('trip_again');
          anim(planOf(e.i).firstElementChild, [STILL, { transform: 'scale(1.3)', offset: 0.35 }, STILL], 320);
          timed(art, [STILL, { transform: 'translateX(-1.4%) rotate(-.8deg)', offset: 0.35 }, { transform: 'translateX(1%)', offset: 0.7 }, STILL], 480);
          const near = lordly(e.i) ? 1.2 : 1.34;
          timed($('.cv-past', foe!), [{ transform: 'translateX(-6%) scale(1.02)', opacity: 0.4, visibility: 'visible' }, { transform: 'translate(-10%, -4%) scale(.98)', opacity: 0.75, visibility: 'visible', offset: 0.3, easing: 'cubic-bezier(.7,0,.9,.4)' }, { transform: `translate(-3%, 11%) scale(${near})`, opacity: 0.8, visibility: 'visible', offset: 0.6 }, { transform: `translate(0, 13%) scale(${near + 0.08})`, opacity: 0, visibility: 'visible' }], 520);
          foe!.classList.remove('cv-repeats');
          await wait(290);
          break;
        }
        case 'down':
          play1('trip_down');
          who!.classList.add('dead');
          if (flow) {
            if (flow.orders.of(e.who) && flow.orders.of(e.who) === flow.orders.last) checkEcho();
            // 담아 둔 것도 거둔다. 둘의 필살기는 둘이 다 서 있어야 한다
            flow.orders.tidy((id) => R.skill(id).who !== e.who && (id !== duo?.id || e.who === 'me'));
            flag(who!, 'kept', false);
            panel!.lit();
            drawSeam(true);
          }
          who!.classList.remove('bn-in', 'bn-due');
          flag(who!, 'bound', false);
          if (storm) {
            flag(who!, 'soaked', false);
            // 표시된 사람이 먼저 쓰러지면 번개는 떨어지지 않는다
            if (omen?.who === e.who) scud();
          }
          if (atOnce(ev[at + 1])) break;
          await wait(200);
          break;
        case 'gather':
          omen = { who: e.who, held: false };
          drawOmen();
          {
            const b = R.storm()?.bolt;
            set($('.jolt', who!), b ? `${GLYPH.volt}${b.n}` : '');
          }
          cue('trip_gather');
          stage()?.gathered(mateBox(e.who));
          anim($('.omen', who!), [{ transform: 'translateY(-26px) scale(.4)', opacity: 0 }, { transform: 'translateY(3px) scale(1.12)', opacity: 1, offset: 0.62 }, STILL], 460);
          anim($('.jolt', who!), [{ opacity: 0 }, { opacity: 0, offset: 0.55 }, { opacity: 1 }], 460);
          await wait(340);
          break;
        case 'hold':
          omen = { who: e.who, held: true };
          drawOmen();
          stage()?.warded(mateBox(e.who));
          cue('trip_ward');
          stamp($('.jolt', who!), 200);
          await wait(90);
          break;
        case 'bolt':
          // 낮게 으르렁거린 구름에서 바로 떨어진다
          anim($('.omen', who!), [STILL, { transform: 'translateX(-4px) scale(1.12)', offset: 0.35 }, { transform: 'translateX(4px) scale(1.18)', offset: 0.7 }, { transform: 'scale(1.22, .92)' }], 150);
          await wait(140);
          cue('trip_bolt');
          stage()?.struck(mateBox(e.who));
          if (!stage()) fx(spot, 'star');
          vfx?.hold(FEEL.mid.stop, 85);
          quake('mid');
          scud();
          if (e.n) {
            setMood($('.pt', who!), 'sad');
            anim(who, [{ transform: 'translateY(13px) scale(1.04, .93)' }, { transform: 'translateY(13px) scale(1.04, .93)', offset: 0.24 }, { transform: 'translateY(-4px) rotate(2deg)', offset: 0.5 }, STILL], 300);
            anim($('.tint:not(.venom)', who!), [{ opacity: 0.8 }, { opacity: 0 }], 420);
          }
          pop(spot, e.n || '막음', e.n ? 'volt' : 'word', e.n ? (e.n >= hero(e.who).max * 0.3 ? 62 : 48) : 26);
          hpBar(who!, e.hp, hero(e.who).max, String(e.hp));
          await wait(260);
          break;
        case 'bounce':
          anim($('.omen', who!), [STILL, { transform: 'translateX(-4px) scale(1.12)', offset: 0.35 }, { transform: 'translateX(4px) scale(1.18)', offset: 0.7 }, { transform: 'scale(1.22, .92)' }], 150);
          await wait(130);
          scud();
          await rebound(who!, e.i);
          pop(spot === $('.spot', foe!) ? spot : $('.spot', foe!), e.n || '막힘', e.n ? 'volt' : 'word', e.n ? Math.min(128, 66 + e.n) : 30, 1100);
          hpBar(bodyOf(e.i), e.hp, max(e.i), String(e.hp));
          await wait(ev[at + 1]?.e === 'foeDown' ? 150 : 460);
          break;
        case 'rain':
          cue('trip_rain');
          stage()?.rained(artBox(e.i), e.all);
          timed(art, [STILL, { transform: 'translateY(4px) scale(1.03, .96)', offset: 0.18 }, { transform: 'translateY(-14px) scale(1.02, 1.06)', offset: 0.5 }, { transform: 'translateY(-14px) scale(1.02, 1.06)', offset: 0.72 }, STILL], 640);
          await wait(420);
          break;
        case 'wet':
          wear(who!, { wet: e.n });
          stage()?.drenched(mateBox(e.who));
          await wait(36);
          break;
        case 'foeWet':
          flag(foe!, 'soaked', true);
          stage()?.drenched(artBox(e.i));
          await wait(36);
          break;
        case 'douse':
        case 'fizz':
          cue('trip_douse');
          stage()?.steamed(artBox(e.i), e.e === 'douse');
          await wait(e.e === 'douse' ? 160 : 60);
          break;
        case 'dry':
          wear(who!, { wet: 0 });
          break;
        case 'foeDry':
          flag(foe!, 'soaked', false);
          break;
        case 'charge': {
          const full = e.n >= e.max;
          const was = cells[e.i];
          cells[e.i] = e.n;
          cue(`trip_charge_${full ? 3 : e.n * 2 > e.max ? 2 : 1}`);
          stage()?.charged(artBox(e.i), e.n / e.max);
          current(e.i);
          if (full && !theirs) drawPlan(e.i);
          else drawn.delete(planOf(e.i));
          $$('.vt', planOf(e.i)).forEach((c, n) => {
            flag(c, 'soon', false);
            flag(c, 'on', n < e.n);
            if (n >= was && n < e.n) stamp(c, 200);
          });
          if (full) {
            if (!theirs) stamp(planOf(e.i).firstElementChild!, 220);
            anim(art, [STILL, { transform: 'scale(1.05, 1.06)', offset: 0.3 }, { transform: 'scale(.99)', offset: 0.65 }, STILL], 380);
          }
          await wait(full ? 170 : theirs ? 70 : 24);
          break;
        }
        case 'drum': {
          const beat = { transform: 'translateY(5px) scale(1.06, .93)' };
          timed(art, [STILL, { transform: 'translateY(-10px) scale(.98, 1.05)', offset: 0.18 }, { ...beat, offset: 0.34 }, { transform: 'translateY(-6px)', offset: 0.55 }, { ...beat, offset: 0.7 }, STILL], 560);
          await wait(110);
          cue('trip_drum');
          await wait(60);
          stage()?.drummed(artBox(e.i));
          quake('mid');
          await wait(200);
          for (const x of ev.slice(at + 1)) {
            if (x.e !== 'foeUp' && x.e !== 'charge') break;
            if (x.e === 'charge') stage()?.conducted(artBox(e.i), artBox(x.i));
          }
          quake('small');
          break;
        }
        case 'discharge': {
          swung = null;
          bigSwing = true;
          bites = -1;
          raked = false;
          const lord = lordly(e.i);
          if (stage()) {
            const rise = (spined && lord ? SPINE_MS : SWELL_MS) - BURST_MS;
            window.setTimeout(() => !gone() && cue('trip_discharge'), rise);
            if (spined && lord) await kindle(e.i);
            else {
              stage()!.swelling(artBox(e.i), SWELL_MS);
              timed(art, [STILL, ...[3, -4, 5, -6, 7, -7].map((x, k) => ({ transform: `translateX(${x}px) scale(${1 - k * 0.012}, ${1 - k * 0.008})` })), { transform: 'scale(.93, .95)' }], SWELL_MS);
              await wait(SWELL_MS);
            }
          } else cue('trip_discharge');
          if (stage()) {
            raked = true;
            stage()!.discharged(artBox(e.i), lord);
            anim($('.hurt', top), [{ opacity: 0.8 }, { opacity: 0 }], 560);
            vfx?.hold(FEEL.big.stop, 60);
            quake(lord ? 'lord' : 'big');
            punch(artBox(e.i), 'big', 60);
          }
          {
            const push = 'scale(1.12, 1.1) translateY(-8px)';
            anim(art, [{ transform: push }, { transform: push, offset: 0.4 }, { transform: 'scale(.97, .98)', offset: 0.75 }, STILL], 520);
          }
          cells[e.i] = 0;
          current(e.i);
          $$('.vt', planOf(e.i)).forEach((c) => c.classList.remove('on'));
          drawn.delete(planOf(e.i));
          await wait(120);
          break;
        }
        case 'stars':
          // 새 차례의 하늘. 판은 이미 다음 차례다
          {
            const s = R.sky();
            if (!s) break;
            sign = '';
            drawSign(e.list, 0, s.shine);
            rises();
            await wait(260);
          }
          break;
        case 'star': {
          const s = $$('.st', signEl)[e.at];
          const stars = $$('.st', signEl).length;
          if (!s) break;
          const full = e.at + 1 >= stars;
          const [x, y] = starsAt()[e.at];
          stage()?.heaven.kindled(mateBox(e.who), [x, y], full);
          await wait(stage() ? 150 : 0);
          cue(`trip_star_${e.at + 1}`);
          drawSign(sign.split(',') as (keyof typeof SIGN_ACTS)[], e.at + 1, 0);
          anim($('.sl', s), [{ transform: 'scale(2.1)', opacity: 0.4 }, { transform: 'scale(.92)', opacity: 1, offset: 0.4 }, STILL], 340);
          await wait(full ? 90 : 60);
          break;
        }
        case 'align': {
          // 이어진 순간: 모든 것이 짧게 멎고 별자리가 번쩍인 뒤, 은빛 줄기가 적마다 꽂힌다
          const to = stage();
          const at1 = starsAt();
          const aims = ev.slice(at + 1).flatMap((x) => (x.e === 'shine' ? [x.i] : []));
          if (to) {
            to.heaven.aligned(at1);
            spotlight(aims.map((i) => foes[i]), 1000);
            vfx?.hold(150, 90);
          }
          anim(signEl, [{ scale: '1' }, { scale: '1.09', offset: 0.28 }, { scale: '1.05', offset: 0.7 }, { scale: '1' }], 560);
          // 소리(trip_starfall)는 부른 지 0.3초에 터진다: 첫 별빛이 꽂히는 때에 맞춘다
          window.setTimeout(() => !gone() && cue('trip_starfall'), to ? ALIGN_MS - 210 : 0);
          await wait(to ? ALIGN_MS : 160);
          aims.forEach((i, n) => stage()?.heaven.needled(at1, artBox(i), n * NEEDLE_MS));
          await wait(to ? 90 : 0);
          break;
        }
        case 'shine': {
          const first = !ev.slice(0, at).some((x) => x.e === 'shine');
          if (first) quake('big');
          if (!stage()) fx(spot, 'star');
          vfx?.hold(FEEL.mid.stop, 30);
          blink(lit(foe!));
          const push = 'translateY(6px) scale(1.05, .95)';
          anim(art, [{ transform: push }, { transform: push, offset: 0.3 }, { transform: 'translateY(-5px) scale(.98, 1.02)', offset: 0.6 }, STILL], 380);
          pop(spot, e.n || '막힘', e.n ? 'beam' : 'word', e.n ? Math.min(108, 58 + e.n) : 28, 860);
          hpBar(bodyOf(e.i), e.hp, max(e.i), String(e.hp));
          await wait(ev[at + 1]?.e === 'shine' ? NEEDLE_MS : 170);
          break;
        }
        case 'swerve': {
          // 별자리의 빛이 떨어지던 별을 붙들어 하늘에서 꺾는다
          const box = artBox(e.i);
          const to = stage();
          const from = cometAt();
          // 소리는 부른 지 0.46초에 꽂힌다
          window.setTimeout(() => !gone() && cue('trip_swerve'), to ? SWERVE_MS - 460 : 0);
          drawComet(null);
          if (to) {
            // 붙들리는 곳은 서 있는 모든 몸과 할 일보다 위의 하늘이다
            const o = field.getBoundingClientRect().top - top.getBoundingClientRect().top;
            const skyline = Math.min(...foes.flatMap((b, i) => (b.classList.contains('down') ? [] : [artBox(i).y - artBox(i).h / 2, planOf(i).getBoundingClientRect().top - field.getBoundingClientRect().top + o])));
            to.heaven.swerved(starsAt(), from, box, SWERVE_MS, skyline);
            spotlight([foe!], SWERVE_MS + 500);
            await wait(SWERVE_MS);
          } else fx(spot, 'star');
          vfx?.hold(FEEL.lord.stop, PEAK_MS);
          punch(box, 'lord', PEAK_MS);
          quake('lord');
          blink(lit(foe!));
          const push = 'translate(14px, 10px) scale(1.12, .86) rotate(3deg)';
          anim(art, [{ transform: push }, { transform: push, offset: 0.34 }, { transform: 'translate(-8px, -4px) scale(.96, 1.05)', offset: 0.66 }, STILL], 560);
          pop(spot, e.n || '막힘', e.n ? 'beam' : 'word', e.n ? Math.min(128, 76 + e.n) : 30, 1200);
          hpBar(bodyOf(e.i), e.hp, max(e.i), String(e.hp));
          await wait(ev[at + 1]?.e === 'foeDown' ? 170 : 460);
          break;
        }
        case 'comet':
          cue('trip_comet');
          timed(art, [STILL, { transform: 'translateY(5px) scale(1.03, .95)', offset: 0.2 }, { transform: 'translateY(-12px) scale(1.01, 1.05)', offset: 0.5 }, { transform: 'translateY(-12px) scale(1.01, 1.05)', offset: 0.75 }, STILL], 760);
          stage()?.heaven.called(artBox(e.i), cometAt());
          if (!stage()) fx(spot, 'star');
          await wait(stage() ? 370 : 60);
          drawComet({ n: e.n, in: e.in });
          anim(cometEl, [{ opacity: 0 }, { opacity: 1 }], 420);
          await wait(260);
          break;
        case 'near':
          cue('trip_comet_near');
          stage()?.heaven.neared(cometAt());
          drawComet({ n: R.sky()?.comet?.n ?? 0, in: e.in });
          await wait(380);
          break;
        case 'crash': {
          swung = null;
          bigSwing = true;
          bites = -1;
          const from = cometAt();
          drawComet(null);
          // 소리는 부른 지 0.17초에 가장 크다: 땅에 닿는 때에 맞춘다
          window.setTimeout(() => !gone() && cue('trip_impact'), stage() ? FALL_MS - 150 : 0);
          if (stage()) {
            stage()!.heaven.starfall(from, FALL_MS);
            anim($('.dark'), [{ opacity: 0.46 }, { opacity: 0.7, offset: 0.4 }, { opacity: 0.46 }], FALL_MS + 300);
            await wait(FALL_MS);
          }
          raked = !!stage();
          vfx?.hold(FEEL.lord.stop, PEAK_MS);
          quake('lord');
          punch({ x: app.clientWidth / 2, y: field.clientHeight * 0.9 }, 'lord', PEAK_MS);
          fell = true;
          foes.forEach((b, i) => alive(i) && anim($('.art', b), [{ transform: 'translateY(-9px) scale(.99, 1.02)' }, { transform: 'translateY(4px) scale(1.02, .97)', offset: 0.5 }, STILL], 420));
          await wait(30);
          break;
        }
        case 'rewind': {
          const by = artBox(e.by);
          const mine = e.by === e.i;
          const box = mine ? by : artBox(e.i);
          cue('trip_rewind');
          if (!mine) timed($('.art', foes[e.by]), [STILL, { transform: 'translateY(-10px) scale(1.03) rotate(-2deg)', offset: 0.35 }, { transform: 'translateY(-10px) scale(1.03) rotate(-2deg)', offset: 0.7 }, STILL], REWIND_MS);
          // 되찾은 것이 없으면 짧고 작게 끝낸다
          const span = e.n ? REWIND_MS : 300;
          stage()?.heaven.rewound(by, box, span, !e.n);
          if (!stage()) fx(spot, 'heal');
          foe!.classList.add('winding', 'turning');
          // 맞던 몸짓이 거꾸로 지나간다
          if (e.n) timed(art, [STILL, { transform: 'translateX(8px) skewX(3deg)', offset: 0.16 }, { transform: 'translateX(-10px) skewX(-4deg) scale(1.02, .98)', offset: 0.34 }, { transform: 'translateX(9px) skewX(3deg)', offset: 0.52 }, { transform: 'translateX(-6px) skewX(-2deg)', offset: 0.7 }, { transform: 'scale(1.03, 1.04)', offset: 0.88 }, STILL], REWIND_MS + 120);
          await wait(span * 0.4);
          hpBar(bodyOf(e.i), e.hp, max(e.i), String(e.hp));
          await wait(span * 0.55);
          foe!.classList.remove('winding', 'turning');
          foes[e.by].classList.remove('winding');
          $('.again', bodyOf(e.i)).classList.remove('on');
          if (e.n) pop(spot, `+${e.n}`, 'good', 46);
          await wait(e.n ? 240 : 60);
          break;
        }
        case 'open':
          foe!.classList.add('stun');
          stage()?.spent(artBox(e.i));
          await wait(220);
          break;
      }
    }
    if (anger) await anger;
  }

  /** 어둠 속 그림자 → 드러남 → 이름 → 아래 칸. 기다리게 하지 않고 뒤에서 그어진다 */
  function open(at: number) {
    // 군주는 큰 그림이 먼저 들어온다. 그동안 뒤의 몸은 감추고, 이미 드러났으니 그림자는 없다
    if (boss) foes[chief].animate([{ opacity: 0 }, { opacity: 0, offset: 0.99 }, { opacity: 1 }], at);
    foes.forEach((b, i) => {
      if (!lordly(i)) $(down(b) ? '.prone > .sil' : '.body > .sil', b).animate([{ opacity: 1, visibility: 'visible' }, { opacity: 1, visibility: 'visible', offset: 0.45 }, { opacity: 0, visibility: 'visible' }], { duration: 760, delay: at + i * 60, fill: 'backwards' });
      if (!calm.matches) $('.art', b).animate([{ transform: 'scale(1.06)' }, STILL], { duration: 760, delay: at + i * 60, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'backwards' });
      const base = bodyOf(i);
      paint($(':scope > b', base), 260, at + 420 + i * 60);
      paint($('.hp', base), 300, at + 500 + i * 60);
      stamp(planOf(i).firstElementChild ?? planOf(i), 180, at + 640 + i * 60);
    });
    rise($('.hud > .k'), 380, at + 40);
    if (!calm.matches) (flow ? $$('.ch-man') : mates).forEach((b, i) => b.animate([{ transform: 'translateY(270px)', zIndex: 3 }, { ...STILL, zIndex: 3 }], { duration: 360, delay: at + 140 + i * 60, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'backwards' }));
    stamp(energy, 180, at + 420);
    wets.forEach((b, i) => paint(b, 260, at + 300 + i * 60));
    if (!flow) paint($('.end .wet'), 260, at + 540);
  }

  cur = nextOf(party[0].id);
  size();
  draw();
  if (fresh) open(boss ? (calm.matches ? 880 : 1480) : 60);
  // 평원에서는 장막이 내려올 때 이미 났다(plainTrip.ts)
  if (fresh && boss) play1('trip_lord');
  else if (fresh && !R.plain) play1('trip_start');
  /** 전투를 열 때는 wind 사건이 오지 않는다: 첫 순풍은 여기서 한 번 분다 */
  function firstWind() {
    const w = R.wind();
    if (!w || gone()) return;
    stage()?.blow(w.now);
    cue(`trip_wind_${w.now}`);
  }
  if (sky && fresh && !boss) window.setTimeout(firstWind, 620);
  if (star && fresh && !boss) window.setTimeout(() => !gone() && rises(), 640);
  if (fresh && !boss) window.setTimeout(() => !gone() && turnSign('내 차례'), 900);
  if (flow && !(fresh && boss)) openTurn(fresh, fresh ? 900 : 0);
  if (scalesNow?.now != null && !(fresh && boss)) cue('trip_scale');
  if (fresh && boss) void arrive();
  // ── 처음 안내(guide.ts): 기기마다 한 번, 또는 ? 안의 다시 보기 ──
  let tutor: { close(): void } | null = null;
  /** 주황 눈금이 처음 보일 때 한 번. 첫 전투의 안내나 저절로가 도는 동안에는 나오지 않는다 */
  async function teachBreak() {
    if (busy || theirs || gone() || R.over || !guided(flow ? 'flow' : 'fight') || guided(flow ? 'flowBrk' : 'brk')) return;
    const i = R.fight!.foes.findIndex((f) => f.hp > 0 && !f.broken && f.brk > 0 && R.moveOf(f).t === 'big');
    const row = i < 0 ? null : planOf(i).querySelector('.pips:not(.wing)');
    if (!row) return;
    teaching(true);
    await breakGuide(root, row, stop, flow ? 'flowBrk' : 'brk');
    teaching(false);
  }
  /** 지역의 규칙이 처음 보일 때 한 번(챕터 원정): 밝힐 곳과 글 한 줄, 많아야 둘 */
  async function teachLand(): Promise<boolean> {
    if (!flow || busy || theirs || gone() || R.over || !guided('flow')) return false;
    const list = R.reach();
    const body = (i: number) => (lordly(i) ? bodyOf(i) : $('.body', foes[i]));
    // 고를 적이 하나뿐이면 누를 것은 때리는 스킬이다
    const strikes = () => panel!.cells.filter((b) => {
      const k = R.skill(b.dataset.skill!);
      return R.canUse(k.id) && k.dmg > 0 && k.to !== 'ally' && k.to !== 'self';
    });
    const near = (i: number, text: string) => [list.length > 1 ? { at: () => [body(i)], text: '적을 누르면 이번 차례에 모두 그 적을 때립니다.' } : { at: strikes, text }];
    const flier = sky ? list.find((i) => R.fight!.foes[i].air && !R.fight!.foes[i].broken) : undefined;
    const bolt = storm ? R.storm()?.bolt : null;
    if ((dune && !guided('flowSand')) || (caves && !guided('flowEcho'))) await sought;
    if (busy || theirs || gone() || R.over) return false;
    const idle = dune ? resting().filter((who) => R.rules.heroes[who].skills.some((id) => R.canUse(id))) : [];
    const at = (who: string) => mates.find((m) => m.dataset.hero === who)!;
    const [id, steps] = ((): readonly [LandGuide, readonly LandStep[]] | readonly [] => {
      if (nest && scalesNow?.now != null) return ['flowScale', [{ at: () => [$('.dr-open .dr-scale')], text: '금빛으로 벌어진 비늘을 누르면 그 적에게 가장 센 공격이 먼저 나갑니다. 살아남은 적은 성이 납니다.' }]];
      if (heat) return ['flowHeat', [{ at: () => [$('.vc-rift')], text: '이 금을 누르면 열기와 분출 피해가 보입니다. 때리면 열기가 오르고, 때리지 않는 스킬을 쓰면 내려갑니다.' }]];
      if (court && R.fight!.brand) return ['flowBrand', [{ at: () => [$('.jd-hot .ch-brand')], text: '낙인을 누르면 찍힌 까닭이 나옵니다. 방패에 판결봉이 붙으면 이 사람을 지킬 수 있다는 뜻입니다.' }]];
      if (manor && $$('.ch-sip').length) return ['flowLeech', [{ at: () => [$('.ch-sip')], text: '흡혈을 누르면 적이 되찾는 체력을 알 수 있습니다. 스킬에 잔이 붙으면 들이켜기를 막거나 줄일 수 있다는 뜻입니다.' }]];
      if (flier !== undefined) return ['flowFly', [{ at: () => [planOf(flier).querySelector('.wing')], text: '깃털 수만큼 맞히면 떨어집니다.' }, ...near(flier, '적을 때리는 스킬을 누르면 깃털이 줄어듭니다.')]];
      if (prism && list.length) return ['flowLight', [{ at: () => [planOf(list[0]).querySelector('.lights')], text: '셋이 같은 적을 때리면 흰빛이 터집니다.' }, ...near(list[0], '한 사람에 하나씩, 적을 때리는 스킬을 누르세요.')]];
      if (bolt) return ['flowBolt', [{ at: () => mates.filter((m) => m.dataset.hero === omen?.who), text: '차례가 끝나면 이 사람에게 번개가 떨어집니다.' }, { at: () => panel!.cells.filter((b) => R.canUse(b.dataset.skill!) && guards(b.dataset.skill!)), text: '방패 스킬을 누르면 번개가 적에게 튕깁니다.' }]];
      if (star && guided('flowSign') && R.sky()?.comet && R.sky()?.stars.length && signEl.classList.contains('on'))
        return ['flowComet', [{ at: () => [dueEl, cometEl.firstElementChild], text: '이 별이 떨어지면 모두 크게 다칩니다.' }, { at: () => [signEl], text: '그 전에 별자리를 눌러 다 이으면 별이 적에게 떨어집니다.' }]];
      if (star && R.sky()?.stars.length && signEl.classList.contains('on')) return ['flowSign', [{ at: () => [signEl], text: '별자리를 누르면 셋이 이 순서대로 움직입니다. 다 이으면 별빛이 적을 때립니다.' }]];
      if (idle.length) {
        const marked = idle.find((id) => boot(id, idle));
        const who = marked ?? idle[0];
        const why = '이번 차례에 쉬면 발이 모래에 빠져 기력이 더 듭니다.';
        return ['flowSand', [marked ? { at: () => [at(who)], text: `${why} 이 얼굴을 누르면 먼저 움직입니다.` } : { at: () => [at(who).parentElement!.querySelector('.ch-cells')], text: `${why} 이 사람의 스킬을 누르면 먼저 움직입니다.` }]];
      }
      if (caves && hint && !flow.orders.last && panel!.marked(hint)) return ['flowEcho', [{ at: () => panel!.cells.filter((b) => b.dataset.skill === hint), text: '차례의 마지막에 쓴 것은 한 번 더 울립니다. 표시가 붙은 스킬을 누르면 맨 뒤에 나갑니다.' }]];
      if (sea) return ['flowDeep', [{ at: () => [$('.ab-now', gauge!)], text: '수압입니다. 차례마다 우리와 적의 피해가 함께 커집니다. 누르면 지금과 다음 차례의 수가 나옵니다.' }]];
      return [];
    })();
    if (!id || !steps || guided(id)) return false;
    teaching(true);
    await landGuide(root, id, steps, stop);
    // 안내를 늦게 연 기기에서도 첫 입력과 설명이 자동 공격에 밀리지 않게 한다. 예약은 그대로 나간다.
    if (lastLands) due = Math.max(due, clock!.now() + PACE.turn);
    teaching(false);
    return true;
  }
  const teach = (delay: number) => {
    tutor?.close();
    pending = null;
    list = tied = false;
    board();
    tutor = fightGuide(
      {
        R,
        root,
        stop,
        still: () => !busy && !theirs,
        cur: () => cur,
        pick: choose,
        canMove,
        asking: () => pending?.at,
        skills: skillsOf,
        name,
        plan: planOf,
        aim: (i) => aimAt(R.fight!.foes[i]),
        mate: (id) => mates.find((m) => m.dataset.hero === id)!,
        sore: (id) => +($('.in', mates.find((m) => m.dataset.hero === id)!).textContent ?? '').replace(/\D/g, ''),
        energy,
        cmds,
        end: endBtn,
      },
      delay,
    );
  };
  if (!flow) root.addEventListener(
    GUIDE_AGAIN,
    () => {
      forgetGuides();
      teach(0);
    },
    { signal: stop },
  );
  /** 스스로 흘러가는 싸움의 첫 안내: 떠 있는 동안 멈추고, 닫으면 이어진다. 그 전에 누른 것은 남는다 */
  async function first() {
    teaching(true);
    stop.addEventListener('abort', () => flow!.halt('guide', false), { once: true });
    await wait(fresh ? 1600 : 500);
    while (busy && !gone()) await wait(100);
    const i = R.fight!.foes.findIndex((f) => f.hp > 0 && !f.broken && ['hit', 'big', 'all'].includes(R.moveOf(f).t));
    if (!gone()) await flowGuide(root, i < 0 ? null : planOf(i), $$('.ch-cells'), stop);
    // 띠는 벌써 지나갔다: 안내 전에 누른 것이 바로 나간다
    free = clock!.now();
    due = free + PACE.turn;
    teaching(false);
    if (lastLands && !gone()) await teachLand();
  }
  // 들어오는 움직임과 '내 차례'가 지나간 뒤에
  if (flow) {
    if (!guided('flow')) void first();
    else if (!(fresh && boss)) window.setTimeout(() => void teachLand().then((shown) => (shown ? undefined : teachBreak())).then(run), fresh ? 1500 : 300);
  } else if (!guided('fight')) teach(fresh && !boss ? 1600 : 500);
  // 저절로가 켜져 있으면 그것이 먼저 움직인다(chapter/fight.ts는 fresh에서 1500ms 뒤에 깨운다)
  if (!flow) window.setTimeout(teachBreak, fresh ? 1900 : 1000);
  if (import.meta.env.DEV) Object.assign(window, { __trip: { R, submit, press, choose, bodies, clash, order, pop, get orders() { return flow?.orders; }, get busy() { return busy; }, get vfx() { return vfx; }, get show() { return show; }, at: 'fight' } });

  return {
    size() {
      size();
      if (flow) {
        dodged.length = 0;
        foes.forEach((_, i) => alive(i) && drawPlan(i));
        if (hud.querySelector('.sign-note.on, .ch-tip.on')) placeNote();
      }
      // 화면이 바뀌면 떨어지는 별도 빈 하늘을 새로 찾는다
      if (cometEl?.classList.contains('on')) hang(true);
    },
    close() {
      ends.abort();
      for (const t of waits) clearTimeout(t);
      waits.clear();
      vfx?.rest();
    },
  };
}
