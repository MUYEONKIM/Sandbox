import { isAdventure, MAPS, type MapId } from '../game/maps';
import { isHomeId } from '../game/homes';
import { isCityRoom } from '../game/cityRooms';
import { isHillMap } from '../game/hillMaps';
import { isRunMap, runRegion } from '../game/runMaps';
import { WEAPONS, type WeaponId } from '../items';
import { isCurtain, isOff, type BlockId } from '../blocks';

/**
 * 소리 목록(2026-11-27). 파일은 public/sound/bgm/, public/sound/sfx/ 아래에 두고 file에 이름을 적는다.
 * file이 없는 소리는 부르더라도 아무것도 하지 않는다(파일이 오기 전의 빈 소리).
 * 이름(키)과 붙는 자리는 공유 노트 sound-plan.md 1절(BGM), 3절(효과음)을 따른다.
 */
/** 곡마다 코드에서 더 곱할 크기(0~1). 파일 이름과 반복 구간은 public/sound/bgm/bgm.json이 정한다(곡을 다시 만들면 바뀜). */
export interface BgmDef {
  volume?: number;
  /** 틀 때마다 반복 구간 앞에서 시작한다(멈춘 자리를 기억하지 않음) */
  fresh?: boolean;
}

/**
 * 효과음 규칙(sound-plan.md 3-4·3-5 표). 소리 크기는 파일이 등급대로 맞춰 나오므로 코드에서 곱하지 않는다.
 */
export interface SfxDef {
  /** 같은 키(group이면 묶음)가 동시에 이만큼이면 새 소리를 버린다('동시 N') */
  max?: number;
  /** 같은 키가 이 ms 안에 또 오면 버린다('간격 Nms') */
  gap?: number;
  /** 남의 것이 들리는 칸 수. 없으면 남의 것은 내지 않는다('안 남') */
  range?: number;
  /** 겹침을 함께 세는 묶음(발소리 여섯, 총 넷, 작업 셋, 휘두르기 둘) */
  group?: string;
  /** 사람마다 1: 같은 사람의 새 소리가 앞 소리를 끊는다 */
  perWho?: boolean;
  /** 내 것만, 남의 것만 동시 수(총: 내 것 2, 남 6. 남 발소리 3, 남 작업 4) */
  mineMax?: number;
  othersMax?: number;
  /** 같은 사람 간격(ms, 총 40) */
  whoGap?: number;
  /** 남의 것만 간격(ms, 남이 나타나고 사라질 때 포탈 3000) */
  otherGap?: number;
  /** 남의 것 추가 배율(포탈 ×0.5) */
  otherScale?: number;
  /** 낼 때마다 빠르기를 0.95~1.05에서 고른다(자주 나는 소리) */
  vary?: boolean;
  /** 끝맺음 소리: 부르면 맵 곡 위에 얹은 곡(전투)이 줄어 조용해진다 */
  ends?: boolean;
  /** 소리가 몇 가지인지. 묶음에 키, 키_2, 키_3으로 들어 있고, 바로 앞과 다른 것을 골라 크기를 조금 바꿔 낸다 */
  takes?: number;
  /** 큰 소리: 이만큼(초) 음악이 비켜 준 뒤 돌아온다(engine.ts duck) */
  duck?: number;
}

/** 받을 효과음 묶음(public/sound/sfx/<이름>.json + 그 안 resources). 0.65MB를 넘으면 도박장·대장간 몫을 sfx_more로 나눈다(3-2). */
export const SFX_SPRITES: readonly string[] = ['sfx'];
/** 원정의 효과음 묶음. 깃발 창을 열거나 원정 맵에 들어올 때 받는다(engine.ts needTrip) */
export const TRIP_SPRITE = 'trip';
/** 번화가의 종과 전차 소리 묶음. 그 맵에 들어올 때 받는다(engine.ts needTown) */
export const TOWN_SPRITE = 'town';
/** 그 지역에서만 나는 소리의 묶음. 그 지역의 갈림길 지도나 맵이 열릴 때 받는다. 두 지역에서 나는 소리는 TRIP_SPRITE에 둔다 */
export const LAND_SPRITES: Readonly<Record<string, string>> = { marsh: 'trip_marsh', forest: 'trip_forest', cliff: 'trip_cliff', prism: 'trip_prism', cloud: 'trip_cloud', star: 'trip_star', cave: 'trip_cave', abyss: 'trip_abyss', hell: 'trip_hell', bone: 'trip_dune', castle: 'trip_castle', dragon: 'trip_dragon', volcano: 'trip_volcano' };

const STEP: SfxDef = { group: 'step', perWho: true, range: 6, othersMax: 3, vary: true };
const GUN: SfxDef = { group: 'gun', mineMax: 2, othersMax: 6, whoGap: 40, range: 16, vary: true };
const STRIKE: SfxDef = { group: 'strike', perWho: true, range: 10, othersMax: 4, vary: true };
const SWING: SfxDef = { group: 'swing', perWho: true, range: 12 };
const ONE: SfxDef = { max: 1 };

/** sound-plan.md 3-5 효과음 92가지(발소리는 셋씩이라 키 96개, sell은 2026-11-27에 빠짐) */
const SFX_LIST = {
  // 이동
  step_grass_1: STEP,
  step_grass_2: STEP,
  step_grass_3: STEP,
  step_floor_1: STEP,
  step_floor_2: STEP,
  step_floor_3: STEP,
  jump: { group: 'jump', perWho: true, range: 8 },
  land: { group: 'land', perWho: true, range: 8 },
  portal: { max: 1, range: 10, otherScale: 0.5, otherGap: 3000 },
  elevator: ONE,
  secret: ONE,
  door_open: { whoGap: 600, range: 10 },
  door_close: { whoGap: 600, range: 10 },
  sit: { perWho: true, range: 8 },
  down: { perWho: true, range: 12 },
  respawn: ONE,
  // 짓기와 방
  block_place: { max: 3, gap: 40, range: 12 },
  block_remove: { max: 3, gap: 40, range: 12 },
  switch_on: { gap: 100, range: 10 },
  switch_off: { gap: 100, range: 10 },
  curtain: { gap: 300, range: 10 },
  box_open: ONE,
  box_close: ONE,
  torch_on: { group: 'torch', perWho: true, range: 10 },
  torch_off: { group: 'torch', perWho: true, range: 10 },
  // 작업
  strike_stone: STRIKE,
  strike_wood: STRIKE,
  strike_gather: STRIKE,
  fish_cast: { perWho: true, range: 10 },
  fish_bite: ONE,
  resource_get: { gap: 300 },
  resource_rare: { max: 1, range: 12 },
  plant: { gap: 80, range: 10 },
  crop_harvest: { gap: 80, range: 10 },
  // 필드 전투(전쟁터·던전)
  gun_pistol: GUN,
  gun_mg: GUN,
  gun_sniper: { ...GUN, range: 20 },
  gun_shotgun: GUN,
  swing_light: SWING,
  swing_heavy: SWING,
  reload_out: ONE,
  reload_in: ONE,
  bullet_wall: { max: 4, gap: 60, range: 8 },
  hit_me: { gap: 80, vary: true },
  hit_other: { max: 4, gap: 40, range: 12, vary: true },
  dodge: { gap: 100, range: 10 },
  potion: { perWho: true, range: 8 },
  kill: ONE,
  monster_attack: { max: 3, gap: 60, range: 12 },
  monster_die: { max: 3, range: 12 },
  gold_drop: { gap: 150, range: 10 },
  pickup: { gap: 100 },
  paper: ONE,
  // 모험 전투
  battle_start: ONE,
  battle_boss: ONE,
  adv_hit: { max: 2, gap: 60, vary: true },
  adv_crit: { max: 1, vary: true },
  adv_hurt: { max: 2, gap: 60, vary: true },
  adv_heal: ONE,
  battle_win: ONE,
  battle_lose: ONE,
  level_tick: { gap: 50 },
  item_drop: { max: 2 },
  boss_clear: ONE,
  run_dead: ONE,
  run_home: ONE,
  equip: { gap: 100 },
  stat_up: { gap: 60 },
  // 원정(2026-12-27): 기술마다 하나. 파일이 오기 전에는 소리가 나지 않는다
  sk_cut: { gap: 60 },
  sk_flurry: { gap: 60, duck: 0.8 },
  sk_stand: { gap: 60 },
  sk_pour: { gap: 60 },
  sk_shot: { gap: 60 },
  sk_cup: { gap: 60, duck: 0.8 },
  sk_hammer: { gap: 60 },
  sk_forge: { gap: 60, duck: 0.75 },
  sk_anvil: { gap: 60 },
  sk_point: { gap: 60 },
  sk_dose: { gap: 60, duck: 0.65 },
  sk_aid: { gap: 60 },
  sk_ray: { gap: 60 },
  sk_meteor: { gap: 60, duck: 0.9 },
  sk_chart: { gap: 60 },
  sk_pick: { gap: 60 },
  sk_rope: { gap: 60 },
  sk_gale: { gap: 60, duck: 0.75 },
  sk_pan: { gap: 60 },
  sk_flame: { gap: 60, duck: 0.7 },
  sk_meal: { gap: 60 },
  // 원정: 맞고 막고 쓰러지는 것
  trip_hit: { max: 3, gap: 50, vary: true, takes: 3 },
  trip_hit_big: { max: 2, gap: 60, vary: true, takes: 3 },
  trip_break: { max: 1, duck: 0.35 },
  trip_guard: { max: 2, gap: 60 },
  trip_hurt: { max: 2, gap: 60, vary: true, takes: 3 },
  trip_hurt_big: { max: 1, vary: true, duck: 0.35 },
  trip_down: ONE,
  trip_foe_die: { max: 2, gap: 60 },
  trip_lord_die: { max: 1, duck: 1.3 },
  trip_heal: { max: 2, gap: 80 },
  trip_buff: { max: 2, gap: 80 },
  trip_burn: { max: 2, gap: 80 },
  trip_poison: { max: 2, gap: 80 },
  trip_dive: ONE,
  trip_rise: ONE,
  trip_item: ONE,
  trip_bind: { max: 2, gap: 80 },
  trip_free: { max: 2, gap: 80 },
  trip_thorn: { max: 2, gap: 80 },
  trip_prick: { max: 3, gap: 50, vary: true, takes: 3 },
  trip_call: { max: 1, duck: 0.8 },
  trip_wake: { max: 3, gap: 80, vary: true },
  trip_wind_tail: ONE,
  trip_wind_head: ONE,
  trip_gale: { max: 1, duck: 0.8 },
  trip_fall: { max: 2, gap: 80, duck: 0.4 },
  trip_soar: { max: 2, gap: 80 },
  trip_crust: { max: 3, gap: 50, vary: true, takes: 3 },
  trip_crack: { max: 2, gap: 80, duck: 0.35 },
  trip_harden: { max: 2, gap: 80 },
  // 사람마다의 빛이 차례로 남고(셋째에서 화음이 찬다) 흰빛으로 터짐, 장막, 갈라짐
  trip_light_1: { max: 2, gap: 60 },
  trip_light_2: { max: 2, gap: 60 },
  trip_light_3: { max: 2, gap: 60 },
  trip_flash: { max: 2, gap: 120, duck: 0.9 },
  trip_veil: { max: 2, gap: 80 },
  trip_unveil: { max: 2, gap: 80 },
  trip_split: { max: 2, gap: 80, duck: 0.5 },
  // 먹구름이 모이고 번개가 떨어지거나 튕김, 비, 불이 꺼짐, 칸이 참(셋째가 다 찬 소리), 북, 방전. trip_ward는 trip_guard에 얹는다
  trip_gather: ONE,
  trip_bolt: { max: 2, gap: 120, duck: 0.5 },
  trip_bounce: { max: 1, duck: 0.9 },
  trip_rain: ONE,
  trip_douse: { max: 2, gap: 80 },
  trip_charge_1: { max: 3, gap: 50 },
  trip_charge_2: { max: 3, gap: 50 },
  trip_charge_3: { max: 2, gap: 80 },
  trip_drum: { max: 1, duck: 0.4 },
  trip_discharge: { max: 2, gap: 200, duck: 0.9 },
  trip_ward: ONE,
  // 별자리가 뜨고 별이 차례로 켜져(셋이 화음) 빛이 쏟아짐, 별이 나타나고 가까워지고 떨어지거나 방향을 틂, 되감기와 그것이 끊김
  trip_sign: ONE,
  trip_star_1: { max: 2, gap: 60 },
  trip_star_2: { max: 2, gap: 60 },
  trip_star_3: { max: 2, gap: 60 },
  trip_starfall: { max: 1, duck: 0.9 },
  trip_comet: { max: 1, duck: 0.4 },
  trip_comet_near: ONE,
  trip_impact: { max: 1, duck: 0.9 },
  trip_swerve: { max: 1, duck: 0.9 },
  trip_rewind: { max: 2, gap: 120 },
  trip_jam: { max: 2, gap: 80, duck: 0.35 },
  // 메아리가 울리고 적에게 듦, 적의 되풀이, 발구름과 돌진, 그림 짐승이 맞아 부서짐, 횃불, 벽에서 나온 창
  trip_echo: ONE,
  trip_ring: { max: 3, gap: 60, vary: true },
  trip_again: ONE,
  trip_stomp: { max: 1, duck: 0.9 },
  trip_charge: { max: 1, duck: 1.4 },
  trip_flake: { max: 3, gap: 50, vary: true },
  trip_torch: { gap: 60, vary: true },
  trip_wall: { gap: 60, vary: true },
  // 물이 조여 옴, 더 깊이 조임, 다리가 때림, 다리 내려치기, 노래, 물기, 그물, 가시, 껍데기가 맞음(trip_hit에 얹는다)
  trip_press: ONE,
  trip_deepen: { max: 1, duck: 0.4 },
  trip_tentacle: { max: 2, gap: 60, vary: true },
  trip_slam: { max: 1, duck: 1.4 },
  trip_siren: { max: 1, duck: 0.9 },
  trip_jaws: { gap: 60, vary: true },
  trip_net: { gap: 60, vary: true },
  trip_spines: { gap: 60, vary: true },
  trip_shell: { max: 3, gap: 50, vary: true },
  // 달군 쇠가 닿음, 쇠망치가 내려침, 빈 돌을 침, 아주 큰 망치, 사슬이 감김, 큰 도끼, 세 번 묾, 끓어 넘침, 뼈와 속이 빈 쇠가 맞음(trip_hit에 얹는다)
  trip_brand: ONE,
  trip_verdict: { max: 1, duck: 0.8 },
  trip_miss: ONE,
  trip_gavel: { max: 1, duck: 1.4 },
  trip_chain: { gap: 60, vary: true },
  trip_axe: { max: 1, gap: 60 },
  trip_maw: { gap: 60, vary: true },
  trip_boil: { gap: 60, vary: true },
  trip_bone: { max: 3, gap: 50, vary: true },
  trip_iron: { max: 3, gap: 50, vary: true },
  // 발이 모래에 빠짐, 빠져나옴, 발밑이 꺼짐, 모래바람, 작은 것들이 와르르, 바닥에서 솟구침, 칼이 두 번, 돌 앞발, 크게 내려찍기, 마른 것이 맞음(trip_hit에 얹는다), 빈 모래만 꺼짐
  trip_mire: ONE,
  trip_unmire: { max: 2, gap: 60, vary: true },
  trip_bury: { max: 2, gap: 80 },
  trip_sand: { max: 1, duck: 0.6 },
  trip_swarm: { gap: 60, vary: true },
  trip_burst: { max: 1, duck: 0.9 },
  trip_khopesh: { gap: 60, vary: true },
  trip_paw: { max: 2, gap: 60, vary: true },
  trip_pounce: { max: 1, duck: 1.4 },
  trip_dry: { max: 3, gap: 50, vary: true },
  trip_sift: { max: 2, gap: 80 },
  // 짧게 빨아들임, 덮쳐서 크게 빨아들임, 막혀서 그침, 작은 날개 떼, 촛불이 터짐, 매달린 것이 떨어짐, 세 번 할큄, 큰 망토, 깨지는 것이 맞음(trip_hit에 얹는다)
  trip_sip: { max: 2, gap: 80, vary: true },
  trip_drink: { max: 1, duck: 0.8 },
  // 덮쳤지만 다 막힘: trip_drink 대신 내고 trip_balk가 뒤를 잇는다
  trip_lunge: { max: 1, duck: 0.4 },
  trip_balk: { max: 1, gap: 120, vary: true },
  trip_batswarm: { gap: 60, vary: true },
  trip_wax: { max: 2, gap: 60, vary: true },
  trip_drop: { max: 1, duck: 1 },
  trip_claws: { gap: 60, vary: true },
  trip_cloak: { max: 1, duck: 1.4 },
  trip_brittle: { max: 3, gap: 50, vary: true },
  // 맑은 쇳소리, 그 자리를 맞힘(때림에 얹는다), 짧은 으르렁, 몸을 말아 닫음, 얼음 기운, 내리꽂힘, 큰 날갯짓, 화면을 덮는 숨, 얼음으로 된 것이 맞음(trip_hit에 얹는다)
  trip_scale: ONE,
  trip_reverse: { max: 2, gap: 60, vary: true },
  trip_rage: { max: 1, gap: 200, vary: true },
  trip_coil: ONE,
  trip_frostbite: { gap: 60, vary: true },
  trip_plunge: { max: 1, duck: 0.8 },
  trip_wing: { max: 1, duck: 0.6 },
  trip_breath: { max: 1, duck: 1.6 },
  trip_ice: { max: 3, gap: 50, vary: true },
  // 숯이 달아오름(부를 때 rate로 높인다), 식음, 끝까지 참, 땅이 터짐, 불을 돋움, 질고 뜨거운 것이 맞음(trip_hit에 얹는다), 마른번개, 불바람, 화면을 덮는 불깃
  trip_heat: { max: 2, gap: 60 },
  trip_cool: { max: 1, gap: 100, vary: true },
  trip_brim: ONE,
  trip_erupt: { max: 1, duck: 1.6 },
  trip_stoke: { gap: 60, vary: true },
  trip_magma: { max: 3, gap: 50, vary: true },
  trip_ashbolt: { max: 2, gap: 60, vary: true },
  trip_firewind: { max: 1, duck: 0.6 },
  trip_pinion: { max: 1, duck: 1.6 },
  // 원정: 적의 공격(무는, 베는, 내려치는, 쏘는, 모두에게)
  foe_bite: { gap: 60, vary: true, takes: 3 },
  foe_slash: { gap: 60, vary: true },
  foe_smash: { gap: 60, vary: true },
  foe_shot: { gap: 60, vary: true },
  foe_all: { gap: 60, vary: true },
  // 원정: 장면
  trip_start: ONE,
  trip_lord: { max: 1, duck: 1.6 },
  trip_great: { max: 1, duck: 0.7 },
  trip_turn: ONE,
  trip_end: ONE,
  trip_win: { max: 1, ends: true, duck: 1.2 },
  trip_lose: { max: 1, ends: true },
  plain_rise: ONE,
  trip_glow: { max: 3, gap: 120, takes: 3 },
  trip_chase: { max: 1, gap: 600, vary: true },
  trip_lift: ONE,
  trip_land: ONE,
  trip_swoop: { max: 2, gap: 200, range: 10, otherScale: 1.4, vary: true },
  camp_in: ONE,
  camp_rest: ONE,
  nook_in: ONE,
  trip_pick: { gap: 40 },
  // 원정의 갈림길: 지도의 붓, 챙기기, 바위(부딪히면 구르던 소리가 끊긴다), 상자와 쇠사슬, 풀숲
  run_brush: ONE,
  run_take: { max: 2, gap: 80 },
  run_roll: { group: 'boulder', perWho: true },
  run_crash: { group: 'boulder', perWho: true, duck: 0.5 },
  run_chest: { max: 1, duck: 0.6 },
  run_chain: { max: 2, gap: 80 },
  run_rustle: { max: 2, gap: 160, vary: true, takes: 3 },
  // 먼 천둥, 쇠막대가 일어섬, 번개가 막대에 떨어짐, 발판이 와 닿음, 꽃봉오리가 벌어짐
  run_thunder: { max: 1, gap: 1500, vary: true, takes: 3 },
  run_rod: ONE,
  run_strike: { max: 1, duck: 0.6 },
  run_float: { max: 1, gap: 400, range: 10, otherScale: 1.4 },
  run_bud: { max: 2, gap: 80 },
  // 빛이 몸에 옮아 붙음, 톱니가 돌기 시작함, 놋쇠 공이 돌아와 침, 돌에서 뛰어오름(넷이 차례로 높아진다), 별이 켜짐, 별똥별이 물에 비침
  run_tail: ONE,
  run_gear: ONE,
  run_orbit: { max: 1, duck: 0.6 },
  run_leap: { max: 2, gap: 80 },
  run_leap_2: { max: 2, gap: 80 },
  run_leap_3: { max: 2, gap: 80 },
  run_leap_4: { max: 2, gap: 80 },
  run_chart: { max: 2, gap: 80 },
  run_glint: { max: 1, gap: 1500, vary: true },
  // 돌판을 침, 그림자들이 달려가 찌름, 등잔이 꺼짐, 빛벌레가 켜짐, 작은 울림과 큰 울림, 물방울
  run_gong: { max: 1, duck: 0.6 },
  // 번화가: 시계탑의 종 한 번, 정류장을 떠나는 전차의 종
  town_bell: { max: 3, range: 60, otherScale: 1.5 },
  town_tram: { max: 1, range: 12 },
  run_hunt: ONE,
  run_snuff: ONE,
  run_worms: { max: 3, gap: 60, takes: 3 },
  run_knock: { max: 2, gap: 200 },
  run_knock_big: { max: 1, gap: 200 },
  run_drip: { max: 1, gap: 1500, vary: true, takes: 3 },
  // 큰 물방울이 솟음, 갇혀 떠오름, 터짐, 소라를 불어 물살이 옴, 가라앉음, 떠오름, 먹물, 상자가 꿈틀함
  run_bubble: { max: 2, gap: 120, vary: true },
  run_trap: { max: 2, gap: 120 },
  run_pop: { max: 2, gap: 80, vary: true },
  run_conch: { max: 1, duck: 3.6 },
  run_sink: ONE,
  run_rise: ONE,
  run_squirt: ONE,
  run_twitch: { max: 1, gap: 600, vary: true },
  // 줄지어 걷는 발소리, 추가 떨어져 저울이 기욺, 코 고는 소리, 눈을 뜨며 으르렁, 콧김, 연기가 누움, 쇠문
  run_march: { max: 2, gap: 300, vary: true, takes: 3 },
  run_scale: { max: 1, duck: 2 },
  run_snore: { max: 1, gap: 1500, vary: true },
  run_wake: ONE,
  run_puff: ONE,
  run_smoke: { max: 1, gap: 800, vary: true },
  run_gate: ONE,
  // 모래로 흩어짐, 맑게 닿음, 모래가 소용돌이치며 빠짐, 발자국, 모래가 흘러내림, 항아리가 미끄러짐, 바람에 우는 소리
  run_mirage: { max: 2, gap: 80, vary: true },
  run_true: ONE,
  run_drain: { max: 1, duck: 2.2 },
  run_print: { max: 2, gap: 120, vary: true, takes: 3 },
  run_reveal: ONE,
  run_urns: { max: 1, gap: 200, vary: true },
  run_flute: { max: 1, gap: 2000, vary: true },
  // 액자를 드나듦, 태엽 악기의 왈츠, 미늘창이 내려옴, 올라감, 걸려 밀려남, 반들거리는 바닥, 창이 덜컹
  run_frame: ONE,
  run_waltz: { max: 1, duck: 4 },
  run_halberd: { max: 2, gap: 80, vary: true },
  run_raise: { max: 2, gap: 80, vary: true },
  run_nudge: { max: 1, gap: 200 },
  run_polish: { max: 2, gap: 120, vary: true, takes: 3 },
  run_shutter: { max: 1, gap: 1500, vary: true },
  // 얼음판을 미끄러짐, 부딪침, 큰 쇠뇌, 큰 알을 굴림, 알이 깨짐, 얼음이 녹아 떨어짐, 입김, 금화 한 닢
  run_slide: { max: 1, gap: 200, vary: true },
  run_slam: ONE,
  run_ballista: { max: 1, duck: 2 },
  run_egg: { max: 1, gap: 400, vary: true },
  run_hatch: ONE,
  run_thaw: ONE,
  run_breath: { max: 1, gap: 500, vary: true },
  run_coin: { max: 1, gap: 800, vary: true },
  // 타들어 가는 불씨, 재가 터짐, 마개돌(밀어 넣고 튀어 올라 떨어짐), 깃털, 발밑이 굳음, 김 구멍 셋(낮음, 가운데, 높음), 돌뚜껑, 먼 마른천둥
  run_fuse: { max: 2, gap: 100, vary: true },
  run_ashpod: { max: 2, gap: 100, vary: true },
  run_plug: { max: 1, duck: 2.6 },
  run_plume: ONE,
  run_harden: { max: 2, gap: 120, vary: true, takes: 3 },
  run_vent1: { max: 1, gap: 200 },
  run_vent2: { max: 1, gap: 200 },
  run_vent3: { max: 1, gap: 200 },
  run_lid: ONE,
  run_rumble: { max: 1, gap: 3000, vary: true },
  // 돈과 가게
  gold_get: { gap: 150 },
  gold_big: ONE,
  buy: { gap: 100 },
  deny: { gap: 2000 },
  anvil: { max: 2 },
  forge_success: ONE,
  forge_keep: ONE,
  forge_drop: ONE,
  forge_break: ONE,
  chip: { gap: 80 },
  bowl_shake: ONE,
  bowl_lift: ONE,
  marble: { gap: 60 },
  ladder_open: ONE,
  ladder_run: ONE,
  race_start: ONE,
  race_finish: ONE,
  casino_win: ONE,
  casino_lose: ONE,
  // 성장과 알림
  level_up: ONE,
  notice: { gap: 1500 },
  disconnect: { gap: 5000 },
  // 화면
  ui_click: { gap: 30 },
  ui_tab: { gap: 30 },
  ui_open: { gap: 100 },
  ui_close: { gap: 100 },
  chat_send: { gap: 200 },
  chat_get: { gap: 1000 },
} satisfies Record<string, SfxDef>;

export type SfxKey = keyof typeof SFX_LIST;
export const SFX: Record<SfxKey, SfxDef> = SFX_LIST;

/** sound-plan.md 1절 BGM 14곡의 이름. 파일·반복 구간은 public/sound/bgm/bgm.json(사운드 세션 1이 만듦)을 읽는다. */
const BGM_LIST = {
  village_day: {},
  village_night: {},
  fields: {},
  indoor: {},
  casino: {},
  battlefield: {},
  adv_gate: {},
  adv_wild: {},
  adv_fire: {},
  adv_sky: {},
  adv_deep: {},
  adv_ruin: {},
  boss: {},
  secret: {},
  // 원정(2026-12-27): 맵 곡 열넷, 전투, 강적, 군주, 쉼터
  trip_plain: {},
  trip_marsh: {},
  trip_forest: {},
  trip_cliff: {},
  trip_prism: {},
  trip_cloud: {},
  trip_star: {},
  trip_cave: {},
  trip_abyss: {},
  trip_hell: {},
  trip_dune: {},
  trip_castle: {},
  trip_dragon: {},
  trip_volcano: {},
  trip_battle: { fresh: true },
  trip_elite: { fresh: true },
  trip_lord: { fresh: true },
  trip_camp: {},
} satisfies Record<string, BgmDef>;

export type BgmKey = keyof typeof BGM_LIST;
export const BGM: Record<BgmKey, BgmDef> = BGM_LIST;



/** 원정 맵의 곡 */
const TRIP_BGM: Partial<Record<string, BgmKey>> = {
  duskfield: 'trip_plain', goldpath: 'trip_plain', bramble: 'trip_plain', beasthill: 'trip_plain',
  marshgate: 'trip_marsh', isleway: 'trip_marsh', blackpool: 'trip_marsh', wraithfen: 'trip_marsh',
  rootgate: 'trip_forest', gladeway: 'trip_forest', thornway: 'trip_forest', oldgrove: 'trip_forest',
  cragfoot: 'trip_cliff', ledgepath: 'trip_cliff', windgap: 'trip_cliff', cragtop: 'trip_cliff',
  prismgate: 'trip_prism', raypath: 'trip_prism', halomere: 'trip_prism', sevenaltar: 'trip_prism',
};

/** 작은 맵(runMaps.ts)의 곡: 지역마다 하나 */
const RUN_BGM: Record<string, BgmKey> = { plain: 'trip_plain', marsh: 'trip_marsh', forest: 'trip_forest', cliff: 'trip_cliff', prism: 'trip_prism', cloud: 'trip_cloud', star: 'trip_star', cave: 'trip_cave', abyss: 'trip_abyss', hell: 'trip_hell', bone: 'trip_dune', castle: 'trip_castle', dragon: 'trip_dragon', volcano: 'trip_volcano' };

/** 모험 지역 번호 → 지역 곡(sound-plan.md 1절 8~12번) */
const ZONE_BGM: Record<number, BgmKey> = {
  1: 'adv_wild', 3: 'adv_wild', 4: 'adv_wild',
  2: 'adv_fire', 14: 'adv_fire',
  5: 'adv_sky', 6: 'adv_sky', 7: 'adv_sky',
  8: 'adv_deep', 9: 'adv_deep', 10: 'adv_deep',
  11: 'adv_ruin', 12: 'adv_ruin', 13: 'adv_ruin',
};

/** 지역 보스 마당(sound-plan.md 1절 13번) */
const BOSS_YARDS = new Set<string>(['adv_1c', 'adv_2b', 'adv_3', 'adv_4', 'adv_5', 'adv_6b', 'adv_7', 'adv_8', 'adv_9b', 'adv_10b', 'adv_11b', 'adv_12b', 'adv_13b', 'adv_14b']);
/** 비밀 방 곡을 트는 맵: 이름 없는 방, 그 발코니, 4층 숨은 방(2026-11-27부터 따로 된 맵) */
const SECRET_MAPS = new Set<string>(['annex', 'balcony', 'hideout']);
/** 건물 안 곡(sound-plan.md 1절 4번). 4층 발코니(balcony4)는 옥상·바깥 계단처럼 4층에 딸려 건물 안 곡(에이전트가 정함) */
const INDOOR_MAPS = new Set<string>(['mart', 'labor', 'farmcoop', 'clinic', 'kitchen', 'smithy', 'exchange', 'tower1', 'tower4', 'tower7', 'tower8', 'rooftop', 'elevator', 'stairs', 'balcony4']);

export const isBossYard = (id: MapId) => BOSS_YARDS.has(id);

/** 모험 지역 곡. 보스 마당도 보스를 잡았으면 이 곡으로 돌아간다. */
export function zoneBgm(id: MapId): BgmKey {
  const zone = Number(/^adv_(\d+)/.exec(id)?.[1]);
  return ZONE_BGM[zone] ?? 'adv_gate';
}

/**
 * 맵에 들어가면 트는 곡. 시작마을은 night면 밤 곡이다. 보스 마당은 보스 곡(잡은 뒤의 지역 곡은 GameScene이 고른다).
 * 처음 보는 맵(새로 생긴 맵)은 조용히 둔다.
 */
export function bgmForMap(id: MapId, night: boolean): BgmKey | null {
  if (id === 'plains') return night ? 'village_night' : 'village_day';
  // 캠프파이어 맵은 늘 밤이라 마을 밤 곡(2026-11-28, 제가 정한 것). 캠핑 곡이 생기면 바꾼다(디자인 camp-map.json sounds).
  if (id === 'campfire') return 'village_night';
  if (SECRET_MAPS.has(id)) return 'secret';
  // 시작마을 빌라(로비·엘리베이터·2층 복도·방 열·옥상)는 건물 안 곡. 옥상도 아이티공간 옥상처럼 같은 곡(PM이 정함).
  // 단독주택 안(2026-12-18, game/homes.ts)도 건물 안 곡(제가 정한 것).
  if (INDOOR_MAPS.has(id) || id.startsWith('villa') || isHomeId(id) || isCityRoom(id)) return 'indoor';
  if (id === 'meadow') return 'adv_wild';
  if (id === 'inferno') return 'adv_fire';
  if (id === 'adv_gate') return 'adv_gate';
  if (isAdventure(id)) return isBossYard(id) ? 'boss' : zoneBgm(id);
  if (TRIP_BGM[id]) return TRIP_BGM[id];
  if (isRunMap(id)) return RUN_BGM[runRegion(id)] ?? 'trip_plain';
  if (id === 'farm' || id === 'snow' || MAPS[id].work || isHillMap(id)) return 'fields';
  if (id === 'casino') return 'casino';
  if (id === 'forest') return 'battlefield';
  return null;
}

/** 등·커튼을 바꾼 뒤의 id로 고르는 소리: 커튼·블라인드는 curtain, 등은 켬·끔 */
export function toggleSfx(next: BlockId): SfxKey {
  if (isCurtain(next)) return 'curtain';
  return isOff(next) ? 'switch_off' : 'switch_on';
}

/** 무기를 쓸 때 나는 소리(권총·대형 권총, 기관총, 저격총, 산탄총, 가벼운·무거운 근접 무기) */
export function weaponSfx(id: WeaponId): SfxKey {
  if (WEAPONS[id].melee) return id === 'dagger' || id === 'scimitar' || id === 'rapier' ? 'swing_light' : 'swing_heavy';
  if (id === 'machinegun') return 'gun_mg';
  if (id === 'sniper') return 'gun_sniper';
  if (id === 'shotgun') return 'gun_shotgun';
  return 'gun_pistol';
}

/** 건물 안(바닥을 맵 자료로 깔지 않는 맵)을 드나들면 문 소리, 그 밖은 포탈 소리 */
export function doorBetween(from: MapId, to: MapId) {
  const inside = (id: MapId) => MAPS[id].floor.length === 0;
  return inside(from) !== inside(to);
}
