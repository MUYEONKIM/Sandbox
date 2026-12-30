import { quests } from './quests';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { isCropId, REGION_CROPS, type CropId, type Grade, type Plot } from '../game/farm';
import type { Economy } from '../game/economy';
import { BLOCKS, type BlockId } from '../blocks';
import { BASE_HP, CEIL_Z, MAX_MAP_SIZE, MAX_STACK, TEAM_SIZE } from '../config';
import { parseLevel } from '../game/level';
import { parseGold, toGold, type Gold } from '../game/gold';
import type { BetResult, GameId } from '../game/casino';
import type { StatId } from '../game/stats';
import { isWeapon, type WeaponId } from '../items';
import { LEVEL_MAX, type ForgeOutcome, type Gear, type ScrollId } from '../game/forge';
import type { Profile } from './auth';
import type { BoardPost, PostCategory, WriteResult } from '../ui/board';
import type { Notice } from '../ui/notice';
import type { WantedEntry } from '../ui/wanted';
import type { TendAct } from '../ui/farmPanel';
import type { Quote } from '../game/market';
import { isTitleId, type MyTitles, type TitleKind } from '../game/titles';
import type { RideNote } from '../game/otherRides';
import { parseMate, type MateNote } from './mates';
import type { HeldArm } from '../game/weaponGlow';
import { cleanPetName, isPetKind, isSentMood, type PetKind, type SentMood } from '../game/pets';
import { isPetAct, type PetAct } from './pets';
import { XMAS } from '../game/season';
import { noteMapVisit } from './mapVisits';
import { isRiverAct, parseRiverNote, type RiverAct, type RiverNote, type RiverSent } from './river';
import { supabase } from './supabase';
import { decorRowKey, readTownDecor, readTownFloor, removeTownDecor, removeTownFloor } from './townDecor';

/** glide는 솟는 바람에 실려 감(2026-12-27, plainGusts.ts). 모르는 화면은 walk로 읽고, 멀어서 바로 옮겨 그린다. */
export type Motion = 'walk' | 'run' | 'jump' | 'glide';

/** 작업 한 번의 결과. 레벨은 아주 커질 수 있어 문자열로 온다. */
export interface HarvestResult {
  item: string;
  count: number;
  level: string;
  /** 지금 레벨에서 모은 경험치 */
  exp: number;
  /** 이번에 얻은 경험치 */
  gained: number;
}

export type HarvestFail = 'elsewhere' | 'failed';

/** 구획 돌보기 한 번의 결과(SQL tend_plots). seeds는 든 씨앗의 남은 수(씨앗을 안 들었으면 null) */
export interface TendResult {
  harvested: { crop: CropId; grade: Grade; count: number; stack: number }[];
  planted: number;
  praised: number;
  seeds: number | null;
  savedSeeds: [CropId, number][];
  plots: Plot[];
}

/** 농장 서버 함수가 거절한 까닭(서버 메시지 그대로) */
function farmFail(message: string) {
  for (const reason of ['taken', 'not enough gold', 'cannot sell', 'not a plot', 'no seed', 'cannot plant', 'not ripe', 'nothing to harvest', 'too soon', 'already ripe', 'nothing growing', 'not on the farm', 'unknown crop']) {
    if (message.includes(reason)) return reason;
  }
  return 'failed';
}

function parsePlot(row: Record<string, unknown>): Plot | null {
  const x = Number(row.x);
  const y = Number(row.y);
  if (!Number.isInteger(x) || !Number.isInteger(y) || typeof row.owner !== 'string') return null;
  const crop = isCropId(row.crop) ? row.crop : null;
  const planted = typeof row.planted_at === 'string' ? Date.parse(row.planted_at) : NaN;
  return {
    x,
    y,
    owner: row.owner,
    nickname: typeof row.nickname === 'string' ? row.nickname : '',
    crop,
    plantedAt: crop && Number.isFinite(planted) ? planted : null,
    praise: Number(row.praise) || 0,
    blame: Number(row.blame) || 0,
  };
}

/** 몬스터를 잡고 받은 것. level과 exp는 받은 뒤의 내 레벨과 경험치다. */
export interface KillReward {
  gold: Gold;
  level: string;
  exp: number;
  gained_gold: Gold;
  gained_exp: number;
}

/** 대장간에서 산 자루 */
export interface BoughtGear {
  gear: Gear;
  gold: Gold;
  paid: Gold;
  /** 친밀도 할인으로 깎은 골드(2026-12-12). 옛 서버는 보내지 않아 0이다. */
  saved: Gold;
}

/** 망치질 한 번의 결과(서버 forge_gear). saved는 두루마리가 결과를 유지로 바꿨을 때다. level은 파괴면 null이다. */
export interface ForgeResult {
  result: ForgeOutcome;
  saved: 'guard' | 'hold' | null;
  level: number | null;
  gold: Gold;
  paid: Gold;
  /** 새 판매가. 파괴면 0이다. */
  price: Gold;
  /** 최고 강화 기록(2026-11-28). 옛 서버는 보내지 않아 null이다. */
  best: number | null;
  /** 이번 성공으로 처음 얻은 강화 칭호 이름. 없으면 null이다. */
  title: string | null;
  /** 친밀도 할인으로 강화비에서 깎은 골드(2026-12-12, 서버 'cut'). 옛 서버는 보내지 않아 0이다. */
  discount: Gold;
}

/** 대장간 요청이 거절된 까닭 */
export type ForgeFail = 'gold' | 'too-many' | 'fast' | 'elsewhere' | 'gone' | 'failed';

function forgeFail(message: string): ForgeFail {
  if (message.includes('not enough gold')) return 'gold';
  if (message.includes('too many')) return 'too-many';
  if (message.includes('too fast')) return 'fast';
  if (message.includes('not at the smithy')) return 'elsewhere';
  if (message.includes('not owned')) return 'gone';
  return 'failed';
}

/** 던전 몬스터 알림. 몬스터를 움직이는 사람(호스트)과 나머지 사람이 맵 채널로 주고받는다(src/game/monsters.ts). */
export type MonsterMessage =
  | { event: 'mstate'; from: string; list: number[][] }
  | { event: 'mhit'; id: number; damage: number; by: string }
  | { event: 'mdead'; id: number; kind: string; by: string }
  | { event: 'matk'; id: number; kind: string; target: string };

const MONSTER_EVENTS = ['mstate', 'mhit', 'mdead', 'matk'] as const;

function parseMonsterMessage(event: string, p: Record<string, unknown> | undefined): MonsterMessage | null {
  if (!p) return null;
  const num = (v: unknown) => typeof v === 'number' && Number.isFinite(v);
  const str = (v: unknown) => typeof v === 'string' && v.length > 0 && v.length <= 64;
  if (event === 'mstate' && str(p.from) && Array.isArray(p.list) && p.list.length <= 60 && p.list.every((row) => Array.isArray(row) && row.length <= 8 && row.every(num))) {
    return { event, from: p.from as string, list: p.list as number[][] };
  }
  if (event === 'mhit' && num(p.id) && num(p.damage) && str(p.by)) return { event, id: p.id as number, damage: Math.max(0, Math.min(10_000, p.damage as number)), by: p.by as string };
  if (event === 'mdead' && num(p.id) && str(p.kind) && str(p.by)) return { event, id: p.id as number, kind: p.kind as string, by: p.by as string };
  if (event === 'matk' && num(p.id) && str(p.kind) && str(p.target)) return { event, id: p.id as number, kind: p.kind as string, target: p.target as string };
  return null;
}

/** 닉네임을 못 바꾼 까닭: 이미 쓰는 이름, 지금 이름과 같음, 2~12자가 아님, 변경권 없음, 그 밖 */
export type RenameFail = 'taken' | 'same' | 'bad' | 'ticket' | 'failed';

function renameFail(message: string): RenameFail {
  if (message.includes('name taken')) return 'taken';
  if (message.includes('same name')) return 'same';
  if (message.includes('bad name')) return 'bad';
  if (message.includes('no ticket')) return 'ticket';
  return 'failed';
}

export interface PlayerMove {
  id: string;
  nickname: string;
  x: number;
  y: number;
  ms: number;
  hp: number;
  /** 최대 체력. HP 스텟에 따라 사람마다 다르다. */
  maxHp: number;
  level: bigint;
  motion: Motion;
  /** 고른 캐릭터. 옛 계정은 null이다. */
  skin: number | null;
  /** 꾸민 캐릭터의 버전(2026-12-06 캐릭터 꾸미기 3단계, avatar_looks.ver). 꾸미지 않았거나 옛 화면이면 null이고 기본 캐릭터로 그린다. */
  look: number | null;
  /** 일하고 있는 자원 칸. 일하지 않으면 null이다. 같은 맵 사람들이 작업 동작을 그리는 데 쓴다. */
  work: { x: number; y: number } | null;
  /** 모험 판 레벨(모험 맵에서 판이 있을 때만, 큰 수라 글자). 모험 맵 이름표에 쓴다. */
  run: string | null;
  /** 횃불을 들었는지(2026-11-24). 옛 화면은 이 칸을 보내지 않아 false다. */
  torch: boolean;
  /** 가구에 앉았거나 누웠는지(2026-11-27). 이때 x, y는 그 가구 칸이다. 옛 화면은 이 칸을 보내지 않아 null이다. */
  pose: Posture | null;
  /** 단 칭호 id(2026-11-28). 달지 않았거나 옛 화면이면 null이다. */
  title: string | null;
  /** 골드 1위 '갑부'인지(단 칭호 옆에 늘 함께 보임) */
  rich: boolean;
  /** 고른 칸의 무기와 그 자루의 단계(2026-11-28 무기 금빛, 손에 든 모습). 무기를 고르지 않았거나 옛 화면이면 null이다. */
  arm: HeldArm | null;
  /** 데리고 다니는 펫(2026-11-28). 없거나(잃음 포함) 옛 화면이면 null이다. 7종 목록에 있는 값만 믿는다. */
  pet: PetKind | null;
  /** 펫 기분 얼굴(좋음·보통·시무룩·배고픔·졸림·외로움·힘없음). 펫이 없으면 null */
  petMood: SentMood | null;
  /** 지어 준 펫 이름(2026-11-30 ③, 머리 위 이름표). 짓지 않았거나 펫이 없거나 옛 화면이면 null. 이름 규칙(cleanPetName)에 맞는 것만 믿는다. */
  petName: string | null;
  /** 탄 탈것(2026-12-26). 타지 않았거나 옛 화면이면 null이다. 모르는 탈것이면 그리지 않는다. */
  ride: RideNote | null;
  /** 강변의 놀이: 자전거를 탔거나 연을 날린다(riverPlay.ts). 옛 화면은 이 칸을 모른다 */
  play: RiverAct | null;
  /** 데리고 다니는 사람(2026-12-26). 없거나 옛 화면이면 null이다. */
  mate: MateNote | null;
}

/** 가구를 쓰는 자세 */
export type Posture = 'sit' | 'lie';

/** 다른 플레이어의 공격. 화면에 보여 주기만 하고 피해 판정은 공격한 쪽이 한다. */
export interface PlayerShot {
  id: string;
  weapon: WeaponId;
  /** 쏜 자루의 강화 단계(기본 권총 0). E 배포의 강화 빛에 쓴다. */
  level: number;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
}

export interface ChatMessage {
  id: string;
  author: string;
  text: string;
  /** true면 모든 맵에 보낸 전체 채팅, false면 같은 맵의 일반 채팅 */
  everyone: boolean;
  /** 서버가 붙인 단 칭호 이름(2026-11-28). 없으면 null이다. */
  title: string | null;
  /** 골드 1위 '갑부'인지 */
  rich: boolean;
}

/** 현상범이 잡혀 넘어간 현상금 */
export interface Bounty {
  killer: string;
  victim: string;
  gold: Gold;
  items: { item: string; count: number }[];
}

export type TradeResult =
  | { ok: true; gold: Gold; shares: number; cost: number; price: number }
  | { ok: false; reason: 'gold' | 'shares' | 'failed' };

export interface KillEntry {
  nickname: string;
  kills: number;
  deaths: number;
}

/** 명예의 전당 탭(2026-11-28, SQL ranking). 마을이 처음이다. */
export type FameKind = 'village' | 'forge' | 'adventure' | 'gold' | 'kills';

/** 명예의 전당 한 줄. value는 글자(레벨·골드는 큰 수), extra는 킬 탭의 데스 */
export interface FameRow {
  rank: number;
  name: string;
  title: string | null;
  rich: boolean;
  value: string;
  extra: string | null;
  me: boolean;
}

export interface PlacedBlock {
  x: number;
  y: number;
  /** 쌓인 높이. 0이 바닥이다. */
  z: number;
  id: BlockId;
}

/** 땅에 놓인 메모나 골드(2026-11-13 사용자 요청). 메모 글은 주울 때 받는다. */
export interface GroundItem {
  id: number;
  x: number;
  y: number;
  /** 골드면 액수, 메모·물건이면 null */
  amount: number | null;
  /** 거둔 작물(등급)·말 안 듣는 붕어·길가의 그냥 풀(2026-11-30 ②). 골드·메모면 null */
  stuff: GroundStuff | null;
}

/** 땅에 떨어진 물건: 작물이면 grade가 있고, 붕어·풀이면 null */
export interface GroundStuff {
  id: string;
  grade: Grade | null;
  count: number;
}

/** 내가 들고 있는 메모 */
export interface HeldMemo {
  id: number;
  body: string;
  /** 쓴 사람 닉네임 */
  author: string;
}

/** 상자 안의 한 줄(2026-11-27): 골드면 amount, 메모면 memo */
export interface BoxItem {
  id: number;
  amount: number | null;
  memo: HeldMemo | null;
}

/** 상자에 넣기가 안 된 까닭: 가득 참, 골드 부족, 상자가 없어짐, 그 밖 */
export type BoxFail = 'full' | 'gold' | 'gone' | 'failed';

function boxFail(message: string): BoxFail {
  if (message.includes('full')) return 'full';
  if (message.includes('not enough gold')) return 'gold';
  if (message.includes('no box')) return 'gone';
  return 'failed';
}

function parseBoxItem(row: { id?: unknown; amount?: unknown; memo?: unknown } | null): BoxItem | null {
  const id = Number(row?.id);
  if (!row || !Number.isSafeInteger(id)) return null;
  const amount = row.amount === null || row.amount === undefined ? null : Number(row.amount);
  const memo = amount === null ? parseMemo(row.memo as Parameters<typeof parseMemo>[0]) : null;
  if (amount === null ? !memo : !(Number.isSafeInteger(amount) && amount > 0)) return null;
  return { id, amount, memo };
}

/** 땅에 놓기가 안 된 까닭: 맵이 서버와 다름, 땅에 둔 것이 너무 많음, 골드 부족, 그 밖 */
export type DropFail = 'wrong-map' | 'too-many' | 'gold' | 'not-enough' | 'failed';

export type PickResult =
  | { ok: true; kind: 'gold'; amount: number; gold: Gold }
  | { ok: true; kind: 'memo'; memo: HeldMemo }
  | { ok: true; kind: 'stuff'; stuff: GroundStuff; total: number; totalStack: number | null }
  | { ok: false; reason: 'gone' | 'failed' };

function parseGround(row: { id?: unknown; x?: unknown; y?: unknown; amount?: unknown; stuff?: unknown; grade?: unknown; count?: unknown }): GroundItem | null {
  const id = Number(row.id);
  if (!Number.isSafeInteger(id) || !isTileCoord(row.x) || !isTileCoord(row.y)) return null;
  const amount = row.amount === null || row.amount === undefined ? null : Number(row.amount);
  if (amount !== null && !(Number.isSafeInteger(amount) && amount > 0)) return null;
  const stuff = parseStuff(row);
  if (row.stuff !== null && row.stuff !== undefined && !stuff) return null;
  return { id, x: row.x, y: row.y, amount, stuff };
}

function parseStuff(row: { stuff?: unknown; grade?: unknown; count?: unknown }): GroundStuff | null {
  const count = Number(row.count);
  if (typeof row.stuff !== 'string' || !Number.isSafeInteger(count) || count < 1) return null;
  const grade = row.grade === 'normal' || row.grade === 'praise' || row.grade === 'blame' ? row.grade : null;
  if (grade === null && row.grade !== null && row.grade !== undefined) return null;
  return { id: row.stuff, grade, count };
}

function parseMemo(row: { id?: unknown; body?: unknown; author?: unknown } | null | undefined): HeldMemo | null {
  const id = Number(row?.id);
  if (!row || !Number.isSafeInteger(id) || typeof row.body !== 'string' || typeof row.author !== 'string') return null;
  return { id, body: row.body, author: row.author };
}

function dropFail(message: string): DropFail {
  if (message.includes('wrong map')) return 'wrong-map';
  if (message.includes('too many')) return 'too-many';
  if (message.includes('not enough gold')) return 'gold';
  if (message.includes('not enough')) return 'not-enough';
  return 'failed';
}

/** 전등이 있는 방(SQL room_lights의 map) */
const ROOM_LIGHT_MAPS: ReadonlySet<string> = new Set(['annex']);

export interface SessionEvents {
  /** 내 현재 칸. 새로 들어온 플레이어에게 위치를 알릴 때 쓴다. */
  currentTile(): { x: number; y: number };
  /** 내 현재 체력과 최대 체력. 새로 들어온 플레이어에게 알릴 때 쓴다. */
  currentHp(): number;
  currentMaxHp(): number;
  /** 내가 일하고 있는 자원 칸 */
  currentWork(): { x: number; y: number } | null;
  /** 내 현재 레벨 */
  currentLevel(): bigint;
  /** 모험 맵에서 판이 있으면 판 레벨(글자), 아니면 null */
  currentRun(): string | null;
  /** 횃불을 들었는지(이동 알림과 접속 명단에 싣는다) */
  currentTorch(): boolean;
  /** 고른 무기와 단계(이동 알림과 접속 명단에 싣는다) */
  currentArm(): HeldArm | null;
  /** 내가 가구에 앉았거나 누웠는지 */
  currentPose(): Posture | null;
  /** 내 펫과 기분, 지어 준 이름(이동 알림과 접속 명단에 싣는다). 펫이 없으면 null, 이름을 짓지 않았으면 name null */
  currentPet(): { kind: PetKind; mood: SentMood; name: string | null } | null;
  /** 지금 탄 탈것(이동 알림과 접속 명단에 싣는다). 타지 않았으면 null */
  currentRide(): RideNote | null;
  /** 강변에서 자전거를 탔거나 연을 날리는지 */
  currentPlay(): RiverAct | null;
  /** 데리고 다니는 사람(이동 알림과 접속 명단에 싣는다). 없으면 null */
  currentMate(): MateNote | null;
  /** 이 사람(id)이 쉬다가 돌아왔거나 막았다: 그 사람을 데리고 다니던 모습은 모두 끝난다. */
  onMateEnd(id: string): void;
  /** 같은 맵 사람(id)이 남의 펫(owner의 펫)을 돌봤다(2026-11-30 ③). 그 펫의 돌보기 동작과, 내 펫이면 값 다시 읽기에 쓴다. */
  onPetCare(id: string, owner: string, act: PetAct): void;
  onMove(move: PlayerMove): void;
  onShot(shot: PlayerShot): void;
  /** 서버가 알려 주는 체력 변화. max는 그 사람의 최대 체력이고, 옛 서버 함수는 보내지 않아 null이다. */
  onHp(id: string, hp: number, max: number | null): void;
  /** 서버가 판정한 회피 */
  onDodge(id: string): void;
  /** 서버가 모두에게 보내는 알림(입장, 처치) */
  onNotice(notice: Notice): void;
  /** 현상금이 넘어갔다. 잡은 사람과 잡힌 사람의 화면이 골드와 자원을 맞춘다. */
  onBounty(bounty: Bounty): void;
  /** 접속 명단에 실린 다른 사람의 위치와 상태. 맵에 들어오자마자 오며, 아직 안 보이는 사람만 그리면 된다. */
  onPresence(move: PlayerMove): void;
  onOrchard(): void;
  /** 같은 축사의 누가 구역이나 동물을 바꿨다 */
  onRanch(): void;
  /** 같은 맵의 다른 사람이 자원을 하나 얻었다. rare면 희귀 자원이다. */
  onHarvest(id: string, rare: boolean): void;
  /** 같은 모험 필드의 다른 사람이 전투를 시작하거나(on) 끝냈다. 머리 위 칼 표시에 쓴다(2026-11-17). 끝날 때는 바뀐 판 레벨도 온다. */
  onFight(id: string, on: boolean, run: string | null): void;
  /** 같은 맵 사람이 캠프파이어에 장작을 넣었다(2026-11-28). 그 사람 자리에서 던지기와 큰 불꽃을 보인다. */
  onFuel(id: string): void;
  onSnowman(stage: number): void;
  /** 같은 맵 사람이 가게에서 음식을 사 먹기 시작했다(2026-12-26). 모르는 음식이면 아무것도 그리지 않는다. */
  onSnack(id: string, food: string): void;
  /** 강변에서 다른 사람이 돌을 던졌거나, 연을 올리고 내리거나, 등불을 띄웠다 */
  onRiver(note: RiverNote): void;
  /** 서버가 알려 주는 레벨과 경험치 변화 */
  onLevel(id: string, level: bigint, exp: number): void;
  /** 지금 같은 맵에 접속 중인 플레이어 id 목록 */
  onRoster(ids: Set<string>): void;
  onChat(message: ChatMessage): void;
  onBlocksLoaded(blocks: PlacedBlock[]): void;
  onBlockPlaced(block: PlacedBlock): void;
  onBlockRemoved(x: number, y: number, z: number): void;
  /** 놓인 블록의 id가 바뀌었다(등을 켜고 끔, 커튼을 여닫음) */
  onBlockChanged(block: PlacedBlock): void;
  /** 지금 맵 땅에 놓인 것 전부. 맵 채널에 들거나 다시 붙을 때 온다. */
  onGroundLoaded(items: GroundItem[]): void;
  onGroundAdded(item: GroundItem): void;
  onGroundRemoved(id: number): void;
  /** 맵 채널 연결 상태. 끊겼으면 reason에 이유가 온다. */
  onConnection(connected: boolean, reason: string | null): void;
  /** 던전 몬스터 알림 */
  onMonster(message: MonsterMessage): void;
  /** 농장 땅 한 칸이 바뀌었다(샀거나 심었거나 거뒀거나 칭찬·비난). 닉네임은 비어 온다. */
  onFarmPlot(plot: Plot): void;
  /** 농장 땅 한 칸이 팔려 빈 땅이 됐다. */
  onFarmPlotRemoved(x: number, y: number): void;
  /** 방 전등이 켜지거나 꺼졌다(SQL room_lights, 전등이 있는 맵에서만 받음). */
  onRoomLight(map: string, off: boolean): void;
  /** 시작마을 큰 트리 장식이 바뀜(INSERT·UPDATE·DELETE, 2026-12-04 크리스마스) */
  onOrnament(event: string, row: unknown, old: unknown): void;
  /** 시작마을 장식 하나를 누가 지웠다(2026-12-13, town_decor_removed INSERT, 시작마을에서만 받음). key는 장식 왼쪽 위 칸 "x,y" */
  onDecorRemoved(key: string): void;
  /** 시작마을에서 지운 장식 모두(시작마을 채널에 들거나 다시 붙을 때) */
  onDecorLoaded(keys: string[]): void;
  /** 시작마을 깔린 바닥 한 칸을 누가 지웠다(2026-12-13 PM 덧붙임, town_floor_removed INSERT, 시작마을에서만 받음). key는 칸 "x,y" */
  onFloorRemoved(key: string): void;
  /** 시작마을에서 지운 바닥 모두(시작마을 채널에 들거나 다시 붙을 때) */
  onFloorLoaded(keys: string[]): void;
}

interface ProfilePatch {
  map?: string;
  x?: number;
  y?: number;
  /** 단축키 9칸 + 횃불 표시(inventory.ts Inventory.saved) */
  inventory?: unknown[];
}

const MAX_NAME = 12;
const MAX_TEXT = 100;
/** 칭호 이름 글자 수 상한(가장 긴 것이 6자, 넉넉히) */
const MAX_TITLE = 20;
const MAX_STEP_MS = 1000;
const SAVE_DELAY_MS = 2000;
/** 블록을 한 번에 읽는 줄 수. Supabase API가 한 번에 돌려주는 최대(max_rows)와 같다. */
const BLOCK_PAGE = 1000;
/** 내 위치나 상태가 바뀌면 이만큼 뒤에 접속 명단을 고친다. */
const PRESENCE_DELAY_MS = 800;
/**
 * 접속 명단은 이 간격보다 자주 고치지 않는다. Supabase는 한 사람이 30초에 명단을 5번(채널에 들 때 포함)까지만 고치게 하고,
 * 넘으면 그 채널을 닫아 버린다(ClientPresenceRateLimitReached). 2026-11-11에 멈출 때마다 고치다가 이 제한에 걸려
 * "서버에 연결하는 중입니다 (채널이 닫힘)"이 계속 떴다. 15초면 채널에 들 때 1번 + 2번이라 맵을 몇 번 옮겨도 남는다.
 */
const PRESENCE_GAP_MS = 15000;
/** 여러 사람이 한꺼번에 들어와도 내 위치는 이 간격에 한 번만 다시 알린다. */
const ANNOUNCE_GAP_MS = 300;
/** 맵 채널이 끊기면 이만큼 기다렸다가 채널을 새로 만들어 다시 든다. 실패할 때마다 두 배로 늘린다. */
const REJOIN_MS = 3000;
const REJOIN_MAX_MS = 30000;

const DROP_REASONS: Record<string, string> = {
  CHANNEL_ERROR: '채널 오류',
  TIMED_OUT: '서버 응답 없음',
  CLOSED: '채널이 닫힘',
};

/** 연결이 끊긴 이유를 짧게. 화면 문구 옆에 띄워 원인을 알 수 있게 한다. */
function dropReason(status: string, error?: Error) {
  const name = DROP_REASONS[status] ?? status;
  const detail = error?.message?.trim();
  return detail ? `${name}: ${detail.slice(0, 60)}` : name;
}

/**
 * 같은 이름의 채널이 남아 있으면 치운다. 라이브러리는 같은 이름으로 채널을 만들면 남아 있던 것을 돌려주는데,
 * 다 나가지 못하고 남은 채널을 다시 쓰면 구독이 꼬여 연결 문구가 계속 떠 있을 수 있다.
 */
async function dropChannel(channel: RealtimeChannel | null) {
  if (!channel) return;
  const status = await supabase.removeChannel(channel);
  if (status !== 'ok') {
    channel.teardown();
    supabase.realtime.channels = supabase.realtime.channels.filter((c) => c !== channel);
  }
}

async function dropTopic(topic: string) {
  for (const channel of supabase.getChannels().filter((c) => c.topic === `realtime:${topic}`)) await dropChannel(channel);
}

const isTileCoord = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0 && (v as number) < MAX_MAP_SIZE;
const isGridCoord = (v: unknown): v is number => typeof v === 'number' && v >= -1 && v <= MAX_MAP_SIZE + 1;
const isHp = (v: unknown): v is number => Number.isSafeInteger(v) && (v as number) >= 0;
const isMaxHp = (v: unknown): v is number => Number.isSafeInteger(v) && (v as number) >= BASE_HP;
const isBlockId = (v: unknown): v is BlockId => typeof v === 'string' && Object.hasOwn(BLOCKS, v);
const isLevel = (v: unknown): v is number => Number.isInteger(v) && (((v as number) >= 0 && (v as number) < MAX_STACK) || v === CEIL_Z);
const isSkin = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0 && (v as number) < TEAM_SIZE;

/** 다른 플레이어가 보낸 값은 믿을 수 없으므로 형식을 확인한다. */
export function parseMove(value: unknown): PlayerMove | null {
  const m = value as (Partial<Omit<PlayerMove, 'level'>> & { level?: unknown }) | null;
  if (!m || typeof m.id !== 'string' || typeof m.nickname !== 'string') return null;
  if (!isTileCoord(m.x) || !isTileCoord(m.y) || typeof m.ms !== 'number') return null;
  const maxHp = isMaxHp(m.maxHp) ? m.maxHp : BASE_HP;
  const work = m.work as { x?: unknown; y?: unknown } | null | undefined;
  return {
    id: m.id,
    nickname: m.nickname.slice(0, MAX_NAME),
    x: m.x,
    y: m.y,
    ms: Math.min(Math.max(m.ms, 0), MAX_STEP_MS),
    hp: isHp(m.hp) ? Math.min(m.hp, maxHp) : maxHp,
    maxHp,
    level: parseLevel(m.level) ?? 1n,
    motion: m.motion === 'run' || m.motion === 'jump' || m.motion === 'glide' ? m.motion : 'walk',
    skin: isSkin(m.skin) ? m.skin : null,
    look: ((v) => (Number.isSafeInteger(v) && (v as number) > 0 ? (v as number) : null))((m as { look?: unknown }).look),
    work: work && isTileCoord(work.x) && isTileCoord(work.y) ? { x: work.x, y: work.y } : null,
    run: parseRun(m.run),
    torch: (m as { torch?: unknown }).torch === true,
    pose: ((v) => (v === 'sit' || v === 'lie' ? v : null))((m as { pose?: unknown }).pose),
    title: ((v) => (isTitleId(v) ? v : null))((m as { title?: unknown }).title),
    rich: (m as { rich?: unknown }).rich === true,
    arm: parseArm((m as { arm?: unknown }).arm),
    ...parsePet((m as { pet?: unknown }).pet, (m as { petMood?: unknown }).petMood, (m as { petName?: unknown }).petName),
    ride: parseRide((m as { ride?: unknown }).ride),
    play: ((v) => (isRiverAct(v) ? v : null))((m as { play?: unknown }).play),
    mate: parseMate((m as { mate?: unknown }).mate),
  };
}

/** 탄 탈것: 이름과 숫자의 꼴만 본다. 그 맵에 있는 탈것인지는 그리는 쪽이 본다. */
function parseRide(value: unknown): RideNote | null {
  const r = value as { id?: unknown; n?: unknown; start?: unknown; age?: unknown } | null | undefined;
  if (!r || typeof r !== 'object' || typeof r.id !== 'string' || !r.id || r.id.length > 40) return null;
  const whole = (v: unknown): v is number => Number.isSafeInteger(v) && (v as number) >= 0;
  return whole(r.n) && r.n < 64 && whole(r.start) && whole(r.age) ? { id: r.id, n: r.n, start: r.start, age: r.age } : null;
}

/** 펫 칸: 종류 목록에 있을 때만. 기분·이름은 펫이 있을 때만(모르는 기분, 이름 규칙에 맞지 않는 이름이면 null) */
function parsePet(pet: unknown, mood: unknown, name: unknown): { pet: PetKind | null; petMood: SentMood | null; petName: string | null } {
  if (!isPetKind(pet)) return { pet: null, petMood: null, petName: null };
  return { pet, petMood: isSentMood(mood) ? mood : null, petName: typeof name === 'string' ? cleanPetName(name) : null };
}

/** 손에 든 무기: 종류가 무기이고 단계가 0~LEVEL_MAX 정수일 때만(기본 권총은 0). 옛 화면은 이 칸이 없어 null이다. */
function parseArm(value: unknown): HeldArm | null {
  const a = value as { kind?: unknown; level?: unknown } | null | undefined;
  if (!a || typeof a !== 'object' || !isWeapon(a.kind)) return null;
  const level = a.level;
  if (typeof level !== 'number' || !Number.isInteger(level) || level < 0 || level > LEVEL_MAX) return null;
  return { kind: a.kind, level: a.kind === 'pistol' ? 0 : level };
}

/** 판 레벨 글자(숫자만, 너무 길지 않게). 아니면 null */
function parseRun(value: unknown): string | null {
  return typeof value === 'string' && /^[1-9][0-9]{0,40}$/.test(value) ? value : null;
}

function parseShot(value: unknown): PlayerShot | null {
  const s = value as Partial<PlayerShot> | null;
  if (!s || typeof s.id !== 'string') return null;
  if (!isGridCoord(s.fromX) || !isGridCoord(s.fromY) || !isGridCoord(s.toX) || !isGridCoord(s.toY)) return null;
  const weapon = isWeapon(s.weapon) ? s.weapon : 'pistol';
  const level = Number.isInteger(s.level) && s.level! >= 0 && s.level! <= LEVEL_MAX ? s.level! : 0;
  return { id: s.id, weapon, level, fromX: s.fromX, fromY: s.fromY, toX: s.toX, toY: s.toY };
}

const isName = (v: unknown): v is string => typeof v === 'string' && v.length > 0;

/** 서버 workplace_monster의 답 */
export interface WorkMonsterState {
  kind: string;
  waitMs: number;
}

function parseWorkMonster(value: unknown): WorkMonsterState | null {
  const d = value as { kind?: unknown; wait_ms?: unknown } | null;
  const wait = Number(d?.wait_ms);
  return d && isName(d.kind) && Number.isFinite(wait) && wait >= 0 ? { kind: d.kind, waitMs: wait } : null;
}

function parseNotice(value: unknown): Notice | null {
  const n = value as { kind?: unknown; name?: unknown; killer?: unknown; victim?: unknown } | null;
  if (n?.kind === 'join' && isName(n.name)) return { kind: 'join', name: n.name.slice(0, MAX_NAME) };
  const r = value as { id?: unknown; from?: unknown; to?: unknown } | null;
  if (n?.kind === 'rename' && typeof r?.id === 'string' && isName(r.from) && isName(r.to)) {
    return { kind: 'rename', id: r.id, from: r.from.slice(0, MAX_NAME), to: r.to.slice(0, MAX_NAME) };
  }
  const forge = value as { name?: unknown; item?: unknown; level?: unknown } | null;
  if ((n?.kind === 'forge' || n?.kind === 'forge_first') && isName(forge?.name) && isWeapon(forge.item) && Number.isInteger(forge.level)) {
    return { kind: n.kind, name: forge.name.slice(0, MAX_NAME), item: forge.item, level: Number(forge.level) };
  }
  if (n?.kind === 'kill' && isName(n.killer) && isName(n.victim)) {
    const { wanted, monster } = n as { wanted?: unknown; monster?: unknown };
    return {
      kind: 'kill',
      killer: n.killer.slice(0, MAX_NAME),
      victim: n.victim.slice(0, MAX_NAME),
      wanted: typeof wanted === 'number' && wanted >= 0 && wanted <= 5 ? wanted : 0,
      ...(monster === true ? { monster: true as const } : {}),
    };
  }
  return null;
}

function parseBounty(value: unknown): Bounty | null {
  const b = value as { killer?: unknown; victim?: unknown; gold?: unknown; items?: unknown } | null;
  const gold = parseGold(b?.gold);
  if (!b || typeof b.killer !== 'string' || typeof b.victim !== 'string' || gold === null || !Array.isArray(b.items)) {
    return null;
  }
  const items = b.items.filter(
    (i): i is { item: string; count: number } => typeof i?.item === 'string' && Number.isInteger(i?.count) && i.count > 0,
  );
  return { killer: b.killer, victim: b.victim, gold, items };
}

/** 칭호 이름 글(서버가 붙임). 너무 길면 버린다. */
const parseTitleName = (v: unknown) => (typeof v === 'string' && v.length > 0 && v.length <= MAX_TITLE ? v : null);

function parseChat(value: unknown, everyone: boolean): ChatMessage | null {
  const m = value as Partial<ChatMessage> | null;
  if (!m || typeof m.id !== 'string' || typeof m.author !== 'string' || typeof m.text !== 'string') return null;
  return { id: m.id, author: m.author.slice(0, MAX_NAME), text: m.text.slice(0, MAX_TEXT), everyone, title: parseTitleName(m.title), rich: m.rich === true };
}

const isTitleKind = (v: unknown): v is TitleKind => v === 'forge' || v === 'rank' || v === 'rich';

/** 서버 my_titles의 답을 읽는다. 이상한 줄은 건너뛴다. */
function parseMyTitles(value: unknown): MyTitles | null {
  const d = value as { titles?: unknown; worn?: unknown; best?: unknown } | null;
  if (!d || !Array.isArray(d.titles)) return null;
  const titles = (d.titles as (Record<string, unknown> | null)[]).flatMap((row) => {
    const name = parseTitleName(row?.name);
    if (!row || !isTitleId(row.id) || !name || !isTitleKind(row.kind)) return [];
    return [{ id: row.id, name, kind: row.kind, exp: Number(row.exp) || 0, gold: Number(row.gold) || 0, cut: Number(row.cut) || 0 }];
  });
  const best = Number(d.best);
  return { titles, worn: isTitleId(d.worn) ? d.worn : null, best: Number.isInteger(best) && best >= 0 ? best : 0 };
}

const isDigits = (v: unknown): v is string => typeof v === 'string' && /^\d{1,1100}$/.test(v);

function parseFameRow(row: Record<string, unknown> | null): FameRow | null {
  const rank = Number(row?.rank);
  if (!row || !Number.isInteger(rank) || rank < 1 || typeof row.name !== 'string' || !isDigits(row.value)) return null;
  return {
    rank,
    name: row.name.slice(0, MAX_NAME),
    title: parseTitleName(row.title),
    rich: row.rich === true,
    value: row.value,
    extra: isDigits(row.extra) ? row.extra : null,
    me: row.me === true,
  };
}

function parseBlock(row: { x?: unknown; y?: unknown; z?: unknown; block?: unknown }): PlacedBlock | null {
  if (!isTileCoord(row.x) || !isTileCoord(row.y) || !isLevel(row.z) || !isBlockId(row.block)) return null;
  return { x: row.x, y: row.y, z: row.z, id: row.block };
}

/**
 * 모든 맵을 합친 접속자 수를 세는 채널(2026-11-24 사용자 "몇 명 접속해있는지 알 수 있도록"). 맵 채널과 같은 정책(world:%)으로
 * 읽고 쓰므로 SQL이 필요 없다. 맵 id는 밑줄로 시작하지 않아 맵 채널과 겹치지 않는다. 들어올 때 빈 상태를 한 번 싣고,
 * 그 뒤로는 누가 들어오거나 나갈 때만 명단이 온다(맵을 옮겨도 다시 싣지 않는다).
 */
const ONLINE_TOPIC = 'world:_online';
/** 접속자 수 채널이 끊기고 이만큼 지나도 돌아오지 않으면 새로 만들어 다시 든다. */
const ONLINE_REJOIN_MS = 30_000;

/** 로그인한 플레이어 한 명의 서버 연결. 멀티플레이 통신은 이 파일에만 둔다. */
export class GameSession {
  private channel: RealtimeChannel | null = null;
  /** 지금 맵의 채팅. 서버만 보낼 수 있는 chat:<맵> 채널이라 닉네임을 사칭할 수 없다. */
  private mapChat: RealtimeChannel | null = null;
  /** 맵 채널에 들어가기를 시작한 차례. 겹치면 마지막 것만 채널을 만든다(2026-12-19, 같은 맵에 둘이 들어가면 구독한 채널에 또 붙어 오류가 났다). */
  private joinTurn = 0;
  private readonly chat;
  private events!: SessionEvents;
  /** 접속자 수 채널과 마지막으로 알린 수(끊겼으면 null) */
  private online: RealtimeChannel | null = null;
  private onlineCount: number | null = null;
  private onlineTimer = 0;
  /** 모든 맵을 합친 접속자 수가 바뀔 때만 부른다. 채널이 끊기면 null */
  onOnline: ((count: number | null) => void) | null = null;
  /** 접속한 계정 id 명단이 바뀔 때만 부른다(부재 중 친구, 2026-12-04). 채널이 끊기면 부르지 않는다. */
  onOnlineIds: ((ids: ReadonlySet<string>) => void) | null = null;
  /** 내게 새 편지가 왔다(letters INSERT, 받는 사람만 RLS로 받음, 2026-12-04 우편함) */
  onLetter: (() => void) | null = null;
  private onlineKey = '';
  private mapId: string;
  private joined = false;
  /**
   * 지금 맵 채널 접속 명단에서 나를 뺀 사람 수(presence sync). 0이면 이동·채집·싸움·총알·던전 몬스터 알림을 보내지 않는다(받을 사람이 없음,
   * 2026-11-25 Realtime 메시지 줄이기). 누가 새로 들어오면 join에서 announce가 지금 자리를 바로 보내므로 그 사람 화면은 맞는다.
   */
  private others = 0;
  private orchardNotice = false;
  private pending: ProfilePatch = {};
  private saveTimer = 0;
  private presenceTimer = 0;
  private lastTrack = -Infinity;
  /** 서버가 맵 채널에 보낸 마지막 시스템 메시지. 채널이 닫힌 이유를 알아보는 데 쓴다. */
  private lastSystem: string | null = null;
  private lastAnnounce = 0;
  private rejoinTimer = 0;
  private rejoinTries = 0;
  /** 이동 알림과 접속 명단에 싣는 내 단 칭호 id와 갑부 */
  private title: string | null = null;
  private rich = false;

  constructor(readonly profile: Profile) {
    this.mapId = profile.map;
    this.chat = supabase.channel('world-chat', { config: { private: true } });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') void this.flush();
    });
  }

  async connect(events: SessionEvents) {
    this.events = events;
    await supabase.realtime.setAuth();
    await this.joinMap();
    this.joinOnline();
    // 언덕 맵에서 껐다가 다시 접속한 때
    void noteMapVisit(this.mapId);

    // 서버만 보낼 수 있는 채널이다. 체력, 회피, 레벨 알림은 맵과 상관없이 모든 플레이어에게 전달된다.
    this.chat
      .on('broadcast', { event: 'hp' }, ({ payload }) => {
        if (typeof payload?.id === 'string' && isHp(payload.hp)) events.onHp(payload.id, payload.hp, isMaxHp(payload.max) ? payload.max : null);
      })
      .on('broadcast', { event: 'dodge' }, ({ payload }) => {
        if (typeof payload?.id === 'string') events.onDodge(payload.id);
      })
      .on('broadcast', { event: 'notice' }, ({ payload }) => {
        const notice = parseNotice(payload);
        if (notice) events.onNotice(notice);
      })
      .on('broadcast', { event: 'chat' }, ({ payload }) => {
        const message = parseChat(payload, true);
        if (message) events.onChat(message);
      })
      .on('broadcast', { event: 'mate-end' }, ({ payload }) => {
        if (typeof payload?.id === 'string') events.onMateEnd(payload.id);
      })
      .on('broadcast', { event: 'bounty' }, ({ payload }) => {
        const bounty = parseBounty(payload);
        if (bounty) events.onBounty(bounty);
      })
      .on('broadcast', { event: 'level' }, ({ payload }) => {
        const level = parseLevel(payload?.level);
        const exp = typeof payload?.exp === 'number' && payload.exp >= 0 ? payload.exp : 0;
        if (typeof payload?.id === 'string' && level) events.onLevel(payload.id, level, exp);
      })
      .subscribe();
  }

  /** 지금 접속한 계정 id(접속자 수 채널 명단). 채널이 끊겼으면 null */
  onlineIds(): ReadonlySet<string> | null {
    const channel = this.online;
    return channel && channel.state === 'joined' ? new Set(Object.keys(channel.presenceState())) : null;
  }

  /** 접속자 수 채널에 든다. 명단의 키(계정 id) 수가 접속자 수라, 한 사람이 창을 둘 열어도 한 명이다. 내게 오는 새 편지 알림도 이 채널로 받는다. */
  private joinOnline() {
    const channel = supabase.channel(ONLINE_TOPIC, { config: { private: true, presence: { key: this.profile.id } } });
    this.online = channel;
    const report = (count: number | null) => {
      if (count === this.onlineCount) return;
      this.onlineCount = count;
      this.onOnline?.(count);
    };
    channel
      .on('presence', { event: 'sync' }, () => {
        if (channel !== this.online) return;
        const ids = Object.keys(channel.presenceState());
        report(ids.length);
        const key = ids.sort().join(',');
        if (key === this.onlineKey) return;
        this.onlineKey = key;
        this.onOnlineIds?.(new Set(ids));
      })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'letters', filter: `recipient=eq.${this.profile.id}` }, () => {
        if (channel === this.online) this.onLetter?.();
      })
      .subscribe((status) => {
        if (channel !== this.online) return;
        if (status === 'SUBSCRIBED') {
          window.clearTimeout(this.onlineTimer);
          this.onlineTimer = 0;
          void channel.track({});
          return;
        }
        report(null);
        // 라이브러리도 스스로 다시 들려고 한다. 그래도 오래 끊겨 있으면 채널을 치우고 새로 든다.
        if (this.onlineTimer) return;
        this.onlineTimer = window.setTimeout(() => {
          this.onlineTimer = 0;
          if (channel !== this.online || channel.state === 'joined') return;
          this.online = null;
          void dropChannel(channel).then(() => this.joinOnline());
        }, ONLINE_REJOIN_MS);
      });
  }

  /** 지금 맵의 채널에 들어간다. 위치, 접속자, 채팅은 같은 맵끼리만 주고받는다(채팅은 2026-11-11 사용자 요청). */
  private async joinMap() {
    const { events } = this;
    // 광산은 혼자 들어가는 곳이라 사람마다 다른 채널을 쓴다(서로 보이지 않음, game/mine.ts). 채팅은 서버가 맵 이름(chat:mine)으로 보내므로 그대로 듣는다.
    const home = this.mapId;
    const mapId = home === 'mine' ? `mine:${this.profile.id}` : home;
    const turn = ++this.joinTurn;
    this.others = 0;
    if (mapId !== 'orchard') this.orchardNotice = false;
    await dropTopic(`chat:${home}`);
    await dropTopic(`world:${mapId}`);
    if (turn !== this.joinTurn || home !== this.mapId) return;
    const mapChat = supabase.channel(`chat:${home}`, { config: { private: true } });
    this.mapChat = mapChat;
    const channel = supabase.channel(`world:${mapId}`, {
      config: { private: true, presence: { key: this.profile.id } },
    });
    this.channel = channel;
    /** 맵을 옮기면 예전 채널은 나가는 중에도 알림이 올 수 있어서, 지금 맵의 채널에서 온 것만 받는다. */
    const current = () => channel === this.channel;

    mapChat
      .on('broadcast', { event: 'chat' }, ({ payload }) => {
        const message = parseChat(payload, false);
        if (message && mapChat === this.mapChat) events.onChat(message);
      })
      .subscribe();

    // 방 전등(2026-12-02)은 전등이 있는 방에서만 받는다.
    if (ROOM_LIGHT_MAPS.has(mapId)) {
      channel.on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'room_lights', filter: `map=eq.${mapId}` }, (change) => {
        if (!current()) return;
        const row = change.new as { map?: unknown; off?: unknown };
        if (row.map === mapId && typeof row.off === 'boolean') events.onRoomLight(mapId, row.off);
      });
    }

    // 시작마을 큰 트리 장식(2026-12-04 크리스마스)은 시작마을에서만 받는다.
    if (XMAS && mapId === 'plains') {
      channel.on('postgres_changes', { event: '*', schema: 'public', table: 'tree_ornaments' }, (change) => {
        if (current() && mapId === 'plains') events.onOrnament(change.eventType, change.new, change.old);
      });
    }
    // 시작마을 장식 지우기(2026-12-13)는 시작마을에서만 받는다. 되살리기(운영 SQL로 줄을 지움)는 받지 않고 다음에 그릴 때 돌아온다(townDecor.ts).
    if (mapId === 'plains') {
      channel.on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'town_decor_removed', filter: 'map=eq.plains' }, ({ new: row }) => {
        const key = decorRowKey(row);
        if (current() && key) events.onDecorRemoved(key);
      });
      // 깔린 바닥 지우기(2026-12-13 PM 덧붙임)도 같다.
      channel.on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'town_floor_removed', filter: 'map=eq.plains' }, ({ new: row }) => {
        const key = decorRowKey(row);
        if (current() && key) events.onFloorRemoved(key);
      });
    }
    // 농장 땅 바뀜은 농장 맵에서만 받는다(다른 맵에서 받으면 버리기만 하므로, 2026-11-25 Realtime 메시지 줄이기).
    if (mapId === 'farm') {
      channel.on('postgres_changes', { event: '*', schema: 'public', table: 'farm_plots' }, (change) => {
        if (!current() || mapId !== 'farm') return;
        if (change.eventType === 'DELETE') {
          const x = Number(change.old.x);
          const y = Number(change.old.y);
          if (Number.isInteger(x) && Number.isInteger(y)) events.onFarmPlotRemoved(x, y);
          return;
        }
        const plot = parsePlot(change.new);
        if (plot) events.onFarmPlot(plot);
      });
    }
    if (mapId === 'schoolyard') {
      channel.on('broadcast', { event: 'snowman' }, ({ payload }) => {
        if (current() && Number.isInteger(payload?.stage) && payload.stage >= 1 && payload.stage <= 3) events.onSnowman(payload.stage);
      });
    }
    if (mapId === 'orchard') {
      channel.on('broadcast', { event: 'orchard' }, () => {
        if (current()) events.onOrchard();
      });
    }
    if (mapId === 'ranch') {
      channel.on('broadcast', { event: 'ranch' }, () => {
        if (current()) events.onRanch();
      });
    }
    this.lastSystem = null;
    channel
      .on('system', {}, (payload: { message?: string; status?: string }) => {
        if (current() && payload?.status !== 'ok') this.lastSystem = String(payload?.message ?? payload?.status ?? '').slice(0, 80) || null;
      })
      .on('presence', { event: 'sync' }, () => {
        if (!current()) return;
        const state = channel.presenceState();
        this.others = Object.keys(state).filter((key) => key !== this.profile.id).length;
        // 입장 직후에는 밭이 먼저 정해지고 접속 명단이 나중에 올 수 있다.
        if (mapId === 'orchard' && this.orchardNotice && this.others) this.sendOrchard();
        events.onRoster(new Set(Object.keys(state)));
        // 접속 명단에 각자의 위치와 상태가 실려 있어서, 들어오자마자 다른 사람의 답을 기다리지 않고 그린다.
        for (const [key, metas] of Object.entries(state)) {
          if (key === this.profile.id) continue;
          const move = parseMove(metas[metas.length - 1]);
          if (move) events.onPresence(move);
        }
      })
      // 새로 들어온 사람에게는 명단보다 정확한 지금 위치를 한 번 더 보낸다. 명단 내용만 바뀐 것(currentPresences가 있음)은 넘긴다.
      .on('presence', { event: 'join' }, ({ key, currentPresences }) => {
        if (current() && key !== this.profile.id && currentPresences.length === 0) this.announce();
      })
      .on('broadcast', { event: 'move' }, ({ payload }) => {
        const move = parseMove(payload);
        if (current() && move && move.id !== this.profile.id) events.onMove(move);
      })
      .on('broadcast', { event: 'shot' }, ({ payload }) => {
        const shot = parseShot(payload);
        if (current() && shot && shot.id !== this.profile.id) events.onShot(shot);
      })
      .on('broadcast', { event: 'harvest' }, ({ payload }) => {
        if (current() && typeof payload?.id === 'string' && payload.id !== this.profile.id) events.onHarvest(payload.id, payload.rare === true);
      })
      .on('broadcast', { event: 'fight' }, ({ payload }) => {
        if (current() && typeof payload?.id === 'string' && payload.id !== this.profile.id) events.onFight(payload.id, payload.on === true, parseRun(payload.run));
      })
      .on('broadcast', { event: 'fuel' }, ({ payload }) => {
        if (current() && typeof payload?.id === 'string' && payload.id !== this.profile.id) events.onFuel(payload.id);
      })
      .on('broadcast', { event: 'snack' }, ({ payload }) => {
        if (current() && typeof payload?.id === 'string' && payload.id !== this.profile.id && typeof payload.food === 'string') events.onSnack(payload.id, payload.food);
      })
      .on('broadcast', { event: 'river' }, ({ payload }) => {
        const note = parseRiverNote(payload);
        if (current() && note && note.id !== this.profile.id) events.onRiver(note);
      })
      .on('broadcast', { event: 'petcare' }, ({ payload }) => {
        const act = payload?.act;
        if (current() && typeof payload?.id === 'string' && payload.id !== this.profile.id && typeof payload.owner === 'string' && payload.owner !== payload.id && isPetAct(act))
          events.onPetCare(payload.id, payload.owner, act);
      })
      .on('broadcast', { event: 'mstate' }, ({ payload }) => this.monsterIn(current, 'mstate', payload))
      .on('broadcast', { event: 'mhit' }, ({ payload }) => this.monsterIn(current, 'mhit', payload))
      .on('broadcast', { event: 'mdead' }, ({ payload }) => this.monsterIn(current, 'mdead', payload))
      .on('broadcast', { event: 'matk' }, ({ payload }) => this.monsterIn(current, 'matk', payload))
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'blocks', filter: `map=eq.${mapId}` }, ({ new: row }) => {
        const block = parseBlock(row);
        if (current() && block && row.map === mapId) events.onBlockPlaced(block);
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'blocks', filter: `map=eq.${mapId}` }, ({ new: row }) => {
        const block = parseBlock(row);
        if (current() && block && row.map === mapId) events.onBlockChanged(block);
      })
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'blocks' }, ({ old }) => {
        if (current() && old.map === mapId && isTileCoord(old.x) && isTileCoord(old.y) && isLevel(old.z)) events.onBlockRemoved(old.x, old.y, old.z);
      })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'ground_items', filter: `map=eq.${mapId}` }, ({ new: row }) => {
        const item = parseGround(row);
        if (current() && item && row.map === mapId) events.onGroundAdded(item);
      })
      // 지운 줄은 기본 키(id)만 온다. 다른 맵의 id면 화면에 없으니 지울 것도 없다.
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'ground_items' }, ({ old }) => {
        const id = Number(old.id);
        if (current() && Number.isSafeInteger(id)) events.onGroundRemoved(id);
      })
      .subscribe((status, error) => {
        if (!current()) return;
        this.joined = status === 'SUBSCRIBED';
        if (this.joined) {
          this.rejoinTries = 0;
          window.clearTimeout(this.rejoinTimer);
          this.rejoinTimer = 0;
          events.onConnection(true, null);
          this.trackNow();
          this.announce();
          void this.syncBlocks();
          void this.syncGround();
          if (mapId === 'plains') {
            void this.syncDecor();
            void this.syncFloor();
          }
          return;
        }
        const server = status === 'CLOSED' && this.lastSystem ? ` / 서버: ${this.lastSystem}` : '';
        const reason = dropReason(status, error) + server;
        console.warn('[실시간 연결 끊김]', mapId, reason, error);
        events.onConnection(false, reason);
        this.scheduleRejoin();
      });
  }

  /**
   * 맵 채널이 끊기고 잠시 뒤에도 돌아오지 않으면 채널을 치우고 새로 만들어 다시 든다(2026-11-11 사용자가 "연결하는 중" 문구가
   * 계속 뜬다고 함). 라이브러리도 스스로 다시 들려고 하므로, 그사이 붙으면 아무것도 하지 않는다.
   */
  private scheduleRejoin() {
    if (this.rejoinTimer) return;
    const delay = Math.min(REJOIN_MAX_MS, REJOIN_MS * 2 ** this.rejoinTries);
    this.rejoinTries++;
    this.rejoinTimer = window.setTimeout(() => {
      this.rejoinTimer = 0;
      if (!this.joined) void this.rejoin();
    }, delay);
  }

  private async rejoin() {
    const { channel, mapChat } = this;
    this.channel = null;
    this.mapChat = null;
    await dropChannel(mapChat);
    await dropChannel(channel);
    if (this.channel === null) await this.joinMap();
  }

  /** 다른 맵으로 옮겨 간다. */
  async changeMap(mapId: string, x: number, y: number) {
    const previous = this.channel;
    const previousChat = this.mapChat;
    const sameMap = mapId === this.mapId;
    this.channel = null;
    this.mapChat = null;
    this.joined = false;
    this.mapId = mapId;
    window.clearTimeout(this.presenceTimer);
    this.presenceTimer = 0;
    window.clearTimeout(this.rejoinTimer);
    this.rejoinTimer = 0;
    this.rejoinTries = 0;
    // 서버의 내 맵은 채널을 옮기기 전에 먼저 저장한다. 채널을 나가는 데 시간이 걸리면 그동안 서버가 나를 예전 맵에 있다고 보고
    // 작업장의 harvest나 땅의 물건 줍기를 거절했다(2026-11-13 사용자가 Supabase에 'not at a workplace'가 자주 뜬다고 함).
    this.saveLater({ map: mapId, x, y });
    const saved = this.flush();
    // 예전 맵 채널을 다 나갈 때까지 기다리지 않고 새 맵 채널에 바로 든다. 같은 맵이면 채널 이름이 같아서 먼저 나간다.
    if (previousChat) void dropChannel(previousChat);
    if (previous && sameMap) await dropChannel(previous);
    else if (previous) void dropChannel(previous);
    await this.joinMap();
    await saved;
    void noteMapVisit(mapId);
  }

  /**
   * 지금 맵의 블록을 서버 기준으로 다시 맞춘다.
   * Supabase API는 한 번에 1,000줄(max_rows)까지만 돌려주므로 1,000줄보다 적게 올 때까지 나눠 읽는다.
   * 예전에 한 번만 읽어서 블록이 1,000개 넘는 맵은 나머지가 안 보였고, 그 자리에 다시 놓으면 서버에 이미 있어 409로 실패했다(2026-11-12 사용자 보고).
   */
  async syncBlocks() {
    const { mapId } = this;
    const blocks = await this.readBlocks(mapId);
    if (!blocks || mapId !== this.mapId) return;
    this.events.onBlocksLoaded(blocks);
  }

  /** 시작마을에서 지운 장식을 서버 기준으로 다시 맞춘다(채널에 든 사이 지운 것을 놓치지 않게) */
  private async syncDecor() {
    const keys = await readTownDecor();
    if (keys && this.mapId === 'plains') this.events.onDecorLoaded(keys);
  }

  /** 시작마을 장식 하나를 지운다(누구나, 가방은 그대로). 이미 지워졌어도 true */
  async removeDecor(x: number, y: number) {
    return removeTownDecor(x, y);
  }

  /** 시작마을에서 지운 바닥을 서버 기준으로 다시 맞춘다(장식과 같음) */
  private async syncFloor() {
    const keys = await readTownFloor();
    if (keys && this.mapId === 'plains') this.events.onFloorLoaded(keys);
  }

  /** 시작마을 깔린 바닥 한 칸을 지운다(누구나, 가방은 그대로). 이미 지워졌어도 true */
  async removeFloor(x: number, y: number) {
    return removeTownFloor(x, y);
  }

  /** 한 맵의 블록을 모두 읽는다(1,000줄씩 나눠). 농협 땅 지도는 농장 블록을 이것으로 읽는다. 실패하면 null */
  async readBlocks(mapId: string): Promise<PlacedBlock[] | null> {
    const rows: Parameters<typeof parseBlock>[0][] = [];
    for (;;) {
      // 기본 키 순서로 읽어야 쪽이 겹치거나 빠지지 않는다.
      const { data, error } = await supabase
        .from('blocks')
        .select('x, y, z, block')
        .eq('map', mapId)
        .order('x')
        .order('y')
        .order('z')
        .range(rows.length, rows.length + BLOCK_PAGE - 1);
      if (error || !data) return null;
      rows.push(...data);
      if (data.length < BLOCK_PAGE) break;
    }
    return rows.map(parseBlock).filter((block) => block !== null);
  }

  /** 이동 알림과 접속 명단에 싣는 내 위치와 상태 */
  private myState(ms: number, motion: Motion, tile = this.events.currentTile()) {
    const { id, nickname, skin } = this.profile;
    return {
      id,
      nickname,
      x: tile.x,
      y: tile.y,
      ms,
      hp: this.events.currentHp(),
      maxHp: this.events.currentMaxHp(),
      level: this.events.currentLevel().toString(),
      motion,
      skin,
      look: this.lookVer,
      work: this.events.currentWork(),
      run: this.events.currentRun(),
      torch: this.events.currentTorch(),
      arm: this.events.currentArm(),
      pose: this.events.currentPose(),
      pet: this.events.currentPet()?.kind ?? null,
      petMood: this.events.currentPet()?.mood ?? null,
      petName: this.events.currentPet()?.name ?? null,
      title: this.title,
      rich: this.rich,
      // 타지 않았으면 싣지 않는다(알림 크기를 늘리지 않게).
      ride: this.events.currentRide() ?? undefined,
      play: this.events.currentPlay() ?? undefined,
      mate: this.events.currentMate() ?? undefined,
    };
  }

  /** 내 꾸밈 버전(2026-12-06 캐릭터 꾸미기 3단계). 꾸미지 않았으면 null. 이동 알림과 접속 명단에 실린다. */
  lookVer: number | null = null;

  /** 꾸밈을 저장했다: 접속 명단을 고치고, 같은 맵 사람들에게 바로 한 번 알린다(서 있어도 그림이 바뀌게). */
  setLookVer(ver: number) {
    if (ver === this.lookVer) return;
    this.lookVer = ver;
    this.tellState();
  }

  /** 서 있는 채 바뀐 것(꾸밈, 데리고 다니는 사람)을 같은 맵 사람들에게 바로 한 번 알리고 접속 명단을 고친다. */
  tellState() {
    this.refreshPresence();
    if (this.joined && this.channel && this.others > 0) void this.channel.send({ type: 'broadcast', event: 'move', payload: this.myState(0, 'walk') });
  }

  /** 내 단 칭호와 갑부(2026-11-28). 바뀌면 접속 명단을 고친다(15초 제한 안, 칭호는 거의 바뀌지 않음). */
  setMyTitle(title: string | null, rich: boolean) {
    if (title === this.title && rich === this.rich) return;
    this.title = title;
    this.rich = rich;
    this.refreshPresence();
  }

  sendMove(x: number, y: number, ms: number, motion: Motion = 'walk') {
    if (!this.joined || !this.channel) return;
    if (this.others > 0) void this.channel.send({ type: 'broadcast', event: 'move', payload: this.myState(ms, motion, { x, y }) });
    this.refreshPresence();
  }

  /** 잠시 뒤 접속 명단에 실린 내 위치와 상태를 지금 것으로 고친다. 체력이나 레벨이 바뀌었을 때도 부른다. */
  refreshPresence() {
    if (this.presenceTimer) return;
    const wait = Math.max(PRESENCE_DELAY_MS, this.lastTrack + PRESENCE_GAP_MS - performance.now());
    this.presenceTimer = window.setTimeout(() => {
      this.presenceTimer = 0;
      this.trackNow();
    }, wait);
  }

  /** 접속 명단에 지금 위치와 상태를 싣는다. 너무 자주 부르면 서버가 채널을 닫으므로 refreshPresence를 거친다. */
  private trackNow() {
    if (!this.joined || !this.channel) return;
    this.lastTrack = performance.now();
    void this.channel.track(this.myState(0, 'walk'));
  }

  sendRanch() {
    if (this.mapId !== 'ranch' || !this.joined || !this.channel || !this.others) return;
    void this.channel.send({ type: 'broadcast', event: 'ranch', payload: {} });
  }

  sendOrchard() {
    if (this.mapId !== 'orchard') return;
    this.orchardNotice = !this.joined || !this.channel || !this.others;
    if (this.orchardNotice || !this.channel) return;
    void this.channel.send({ type: 'broadcast', event: 'orchard', payload: {} });
  }

  /** 자원을 하나 얻었다고 같은 맵 사람들에게 알린다. 마무리 효과를 그리는 데만 쓴다. */
  sendHarvest(rare: boolean) {
    if (!this.joined || !this.channel || this.others === 0) return;
    void this.channel.send({ type: 'broadcast', event: 'harvest', payload: { id: this.profile.id, rare } });
  }

  /** 모험 전투를 시작했다(on)거나 끝냈다고 같은 맵 사람들에게 알린다. 머리 위 칼 표시와, 끝날 때 바뀐 판 레벨(이름표)에 쓴다. */
  /** 캠프파이어에 장작을 넣었다고 같은 맵 사람에게 알린다. 혼자면 보내지 않는다(서버 간격 1분이라 사람마다 1분에 1개까지). 골드는 알리지 않는다. */
  sendFuel() {
    if (!this.joined || !this.channel || this.others === 0) return;
    void this.channel.send({ type: 'broadcast', event: 'fuel', payload: { id: this.profile.id } });
  }

  sendSnowman(stage: number) {
    if (!this.joined || !this.channel || !this.others) return;
    void this.channel.send({ type: 'broadcast', event: 'snowman', payload: { stage } });
  }

  /** 음식을 먹기 시작했다고 같은 맵 사람에게 한 번 알린다(2026-12-26). 끝나는 때는 보내지 않는다(받는 쪽이 같은 시간 동안 보이고, 움직이면 끝난다). */
  sendSnack(food: string) {
    if (!this.joined || !this.channel || this.others === 0) return;
    void this.channel.send({ type: 'broadcast', event: 'snack', payload: { id: this.profile.id, food } });
  }

  /** 강변의 놀이를 같은 맵 사람에게 한 번 알린다(돌 하나, 연을 올리거나 내리기 시작함, 등불을 띄움) */
  sendRiver(note: RiverSent) {
    if (!this.joined || !this.channel || this.others === 0) return;
    void this.channel.send({ type: 'broadcast', event: 'river', payload: { id: this.profile.id, ...note } });
  }

  /**
   * 남의 펫(owner의 펫)을 돌봤다고 같은 맵 사람에게 알린다(2026-11-30 ③, 서버 pet_guest_act가 된 뒤에만). 주인 화면은 값을 다시 읽고,
   * 보는 사람은 그 펫의 돌보기 동작을 본다. 횟수는 서버 간격(쓰다듬기·칭찬 30초, 놀아 주기 2분, 말 걸기 3초)과 먹이 수가 막는다.
   */
  sendPetCare(owner: string, act: PetAct) {
    if (!this.joined || !this.channel || this.others === 0) return;
    void this.channel.send({ type: 'broadcast', event: 'petcare', payload: { id: this.profile.id, owner, act } });
  }

  /**
   * 캠프파이어에 장작을 넣는다(SQL throw_log, 2026-11-28 기획 4 life-1127.md 4-1). 1분 안이면 'too soon', 캠프파이어 맵이 아니면 'not here'.
   * total은 태운 장작 누적 수(하루 첫 번만 늘어남), gold는 넣은 뒤 골드(그날 10번까지 100G씩).
   */
  async throwLog(): Promise<{ total: number; gold: Gold } | 'too soon' | 'not here' | 'failed'> {
    const { data, error } = await supabase.rpc('throw_log');
    if (error) return error.message.includes('too soon') ? 'too soon' : error.message.includes('not here') ? 'not here' : 'failed';
    const d = data as { total: unknown; gold: unknown };
    return { total: Number(d.total) || 0, gold: toGold(d.gold) };
  }

  /** 내 태운 장작 누적 수. 줄이 없거나 읽지 못하면 0 */
  async campfireLogs(): Promise<number> {
    const { data, error } = await supabase.from('campfire_stats').select('total').eq('player', this.profile.id).maybeSingle();
    return error || !data ? 0 : Number(data.total) || 0;
  }

  sendFight(on: boolean) {
    if (!this.joined || !this.channel || this.others === 0) return;
    void this.channel.send({ type: 'broadcast', event: 'fight', payload: { id: this.profile.id, on, run: this.events.currentRun() } });
  }

  private monsterIn(current: () => boolean, event: (typeof MONSTER_EVENTS)[number], payload: Record<string, unknown> | undefined) {
    if (!current()) return;
    const message = parseMonsterMessage(event, payload);
    if (message) this.events.onMonster(message);
  }

  /** 던전 몬스터 알림을 같은 맵 사람들에게 보낸다. */
  sendMonster(message: MonsterMessage) {
    if (!this.joined || !this.channel || this.others === 0) return;
    const { event, ...payload } = message;
    void this.channel.send({ type: 'broadcast', event, payload });
  }

  /** 농장의 모든 땅과 주인 닉네임. 실패하면 null이다. */
  async readFarm(): Promise<Plot[] | null> {
    const { data, error } = await supabase.rpc('read_farm');
    if (error) return null;
    return (data as Record<string, unknown>[]).map(parsePlot).filter((plot) => plot !== null);
  }

  /** 땅을 여러 칸 한 번에 산다. cells는 [[x, y], ...]. */
  async buyPlots(cells: [number, number][]): Promise<{ gold: Gold; owned: number; cost: Gold; saved: Gold } | string> {
    const { data, error } = await supabase.rpc('buy_plots', { cells });
    if (error) return farmFail(error.message);
    const d = data as { gold: unknown; owned: number; cost: unknown; saved?: unknown };
    return { gold: toGold(d.gold), owned: Number(d.owned), cost: toGold(d.cost), saved: toGold(d.saved) };
  }

  async sellPlots(cells: [number, number][]): Promise<{ gold: Gold; owned: number; refund: Gold } | string> {
    const { data, error } = await supabase.rpc('sell_plots', { cells });
    if (error) return farmFail(error.message);
    const d = data as { gold: unknown; owned: number; refund: unknown };
    return { gold: toGold(d.gold), owned: Number(d.owned), refund: toGold(d.refund) };
  }

  async buySeeds(seed: CropId, amount: number): Promise<{ gold: Gold; count: number; saved: Gold } | string> {
    const { data, error } = await supabase.rpc('buy_seeds', { seed, amount });
    if (error) return farmFail(error.message);
    const d = data as { gold: unknown; count: number; saved?: unknown };
    return { gold: toGold(d.gold), count: Number(d.count), saved: toGold(d.saved) };
  }

  /** 내 빈 땅에 씨앗 하나를 심고 남은 씨앗 수를 돌려준다. */
  async plantCrop(x: number, y: number, seed: CropId): Promise<number | string> {
    const { data, error } = await supabase.rpc('plant_crop', { px: x, py: y, seed });
    return error ? farmFail(error.message) : Number(data);
  }

  /** 원정에서 돌아올 때 한 번만 읽는다. 그사이 심거나 거두었으면 더 늦은 결과를 지킨다. */
  async syncRegionSeeds(economy: Economy) {
    const version = economy.seedVersion;
    const { data, error } = await supabase.from('farm_stock').select('crop, count').eq('kind', 'seed').in('crop', REGION_CROPS);
    if (error || !data || economy.seedVersion !== version) return;
    for (const { crop, count } of data) {
      if (isCropId(crop) && economy.seedCount(crop) !== count) economy.setSeedCount(crop, count);
    }
  }

  async harvestPlot(x: number, y: number): Promise<{ seedCount?: number; crop: CropId; grade: Grade; count: number; stack: number } | string> {
    const { data, error } = await supabase.rpc('harvest_plot', { px: x, py: y });
    if (!error) quests.changed('work');
    if (error) return farmFail(error.message);
    const d = data as { seed_count?: number; crop: CropId; grade: Grade; count: number; stack: unknown };
    return { seedCount: d.seed_count, crop: d.crop, grade: d.grade, count: Number(d.count), stack: Number(d.stack) || 0 };
  }

  async voteCrop(x: number, y: number, good: boolean): Promise<{ praise: number; blame: number; next_at: string } | string> {
    const { data, error } = await supabase.rpc('vote_crop', { px: x, py: y, good });
    return error ? farmFail(error.message) : (data as { praise: number; blame: number; next_at: string });
  }

  /**
   * 한 번에 돌보기(2026-11-28, SQL tend_plots): (x, y)가 든 6×6 구획의 내 땅을 한 번에 다룬다.
   * act: 'harvest' 다 자란 것을 거둠, 'plant' 빈 칸에 seed를 심음, 'praise' 자라는 것을 칭찬, null 셋 다(F 길게 누르기).
   * plots는 돌본 뒤 그 구획의 내 땅(모두 내 것이라 owner를 채운다).
   */
  async tendPlots(x: number, y: number, seed: CropId | null, act: TendAct | null): Promise<TendResult | string> {
    const { data, error } = await supabase.rpc('tend_plots', act ? { px: x, py: y, seed, act } : { px: x, py: y, seed });
    if (error) return farmFail(error.message);
    const d = data as { saved_seeds?: Record<string, number>; harvested: { crop: CropId; grade: Grade; count: number; stack: unknown }[]; planted: number; praised: number; seeds: number | null; plots: Record<string, unknown>[] };
    const owner = this.profile.id;
    return {
      savedSeeds: Object.entries(d.saved_seeds ?? {}).filter((e): e is [CropId, number] => isCropId(e[0])),
      harvested: (d.harvested ?? []).filter((h) => isCropId(h.crop)).map((h) => ({ crop: h.crop, grade: h.grade, count: Number(h.count), stack: Number(h.stack) || 0 })),
      planted: Number(d.planted) || 0,
      praised: Number(d.praised) || 0,
      seeds: d.seeds === null || d.seeds === undefined ? null : Number(d.seeds),
      plots: (d.plots ?? []).map((row) => parsePlot({ ...row, owner })).filter((plot) => plot !== null),
    };
  }

  /**
   * 남의 땅 한 번에 비난하기(2026-12-01, SQL blame_plots): (x, y) 칸 주인의 땅 가운데 그 칸이 든 6×6 구획 안의 자라는 작물을 비난한다.
   * cells는 이번에 비난한 칸, plots는 비난한 뒤 그 구획의 그 주인 땅이다.
   */
  async blamePlots(x: number, y: number): Promise<{ blamed: number; cells: { x: number; y: number }[]; plots: Plot[]; nextAt: number } | string> {
    const { data, error } = await supabase.rpc('blame_plots', { px: x, py: y });
    if (error) return farmFail(error.message);
    const d = data as { blamed: unknown; cells: unknown; plots: Record<string, unknown>[]; next_at: unknown };
    const cells = Array.isArray(d.cells) ? d.cells.filter((c): c is [number, number] => Array.isArray(c) && c.length === 2).map(([cx, cy]) => ({ x: Number(cx), y: Number(cy) })) : [];
    return {
      blamed: Number(d.blamed) || 0,
      cells,
      plots: (d.plots ?? []).map(parsePlot).filter((plot) => plot !== null),
      nextAt: typeof d.next_at === 'string' ? Date.parse(d.next_at) : Date.now() + 30 * 60_000,
    };
  }

  /** 방 전등이 꺼져 있는지(SQL room_lights). 읽지 못하면 null */
  async readRoomLight(map: string): Promise<boolean | null> {
    const { data, error } = await supabase.from('room_lights').select('off').eq('map', map).maybeSingle();
    return error || !data ? null : data.off === true;
  }

  /** 방 전등을 켜고 끈다(SQL toggle_room_light, 그 방에 있어야 함). ok는 바꿨는지, off는 서버의 지금 상태. 실패하면 null */
  async toggleRoomLight(map: string): Promise<{ ok: boolean; off: boolean } | null> {
    const { data, error } = await supabase.rpc('toggle_room_light', { room: map });
    if (error || !data) return null;
    const d = data as { ok?: unknown; off?: unknown };
    return { ok: d.ok === true, off: d.off === true };
  }

  /** 이 작물에 내가 다시 누를 수 있는 시각(ms). 누른 적 없으면 null */
  async myVoteNext(x: number, y: number): Promise<number | null> {
    const { data, error } = await supabase.rpc('my_vote_next', { px: x, py: y });
    return error || typeof data !== 'string' ? null : Date.parse(data);
  }

  async sellCrops(): Promise<{ gold: Gold; earned: Gold } | null> {
    const { data, error } = await supabase.rpc('sell_crops');
    if (error) return null;
    const d = data as { gold: unknown; earned: unknown };
    return { gold: toGold(d.gold), earned: toGold(d.earned) };
  }

  /** 포션을 amount개 산다. 새 골드와 그 포션 개수를 돌려준다. 실패하면 null이다. */
  async buyPotion(kind: string, amount: number): Promise<{ gold: Gold; count: number; saved: Gold } | null> {
    const { data, error } = await supabase.rpc('buy_potion', { kind, amount });
    if (error) return null;
    const d = data as { gold: unknown; count: number; saved?: unknown };
    return { gold: toGold(d.gold), count: Number(d.count), saved: toGold(d.saved) };
  }

  /** 포션 하나를 마신다. 새 체력과 남은 개수, 또는 거절한 까닭을 돌려준다. */
  async usePotion(kind: string): Promise<{ hp: number; count: number } | 'full' | 'none' | 'fast' | 'down' | 'failed'> {
    const { data, error } = await supabase.rpc('use_potion', { kind });
    if (!error) return data as { hp: number; count: number };
    const message = error.message;
    if (message.includes('hp is full')) return 'full';
    if (message.includes('no potion')) return 'none';
    if (message.includes('too fast')) return 'fast';
    if (message.includes('player is down')) return 'down';
    return 'failed';
  }

  /** 몬스터를 잡은 보상을 받는다. 서버가 거절하면 null이다. */
  async killMonster(kind: string): Promise<KillReward | null> {
    const { data, error } = await supabase.rpc('kill_monster', { kind });
    if (error) return null;
    const d = data as Omit<KillReward, 'gold' | 'gained_gold'> & { gold: unknown; gained_gold: unknown };
    return { ...d, gold: toGold(d.gold), gained_gold: toGold(d.gained_gold) };
  }

  /** 몬스터에게 맞았다. 서버가 정한 남은 체력을 돌려준다. 던전 밖이거나 실패하면 null이다. */
  async monsterHit(kind: string): Promise<number | null> {
    const { data, error } = await supabase.rpc('monster_hit', { kind });
    return error || typeof data !== 'number' ? null : data;
  }

  /** 작업장 몬스터의 종류와 다시 생기기까지 남은 밀리초(살아 있으면 0). 작업장이 아니거나 실패하면 null이다. */
  async workplaceMonster(place: string): Promise<WorkMonsterState | null> {
    const { data, error } = await supabase.rpc('workplace_monster', { place });
    return error ? null : parseWorkMonster(data);
  }

  /** 작업장 몬스터가 쓰러졌다고 서버에 적는다(보상 없음). 답은 다시 생기기까지 남은 때다. 실패하면 null이다. */
  async killWorkplaceMonster(place: string): Promise<WorkMonsterState | null> {
    const { data, error } = await supabase.rpc('kill_workplace_monster', { place });
    return error ? null : parseWorkMonster(data);
  }

  /** 던전마다 지금 있는 사람(최근 2분 안에 움직였거나 몬스터를 잡은 사람). 실패하면 null이다. */
  async fetchDungeonRoster(): Promise<{ dungeon: string; nickname: string }[] | null> {
    const { data, error } = await supabase.rpc('dungeon_roster');
    return error ? null : (data as { dungeon: string; nickname: string }[]);
  }

  sendShot(weapon: WeaponId, level: number, fromX: number, fromY: number, toX: number, toY: number) {
    if (!this.joined || !this.channel || this.others === 0) return;
    const payload = { id: this.profile.id, weapon, level, fromX, fromY, toX, toY };
    void this.channel.send({ type: 'broadcast', event: 'shot', payload });
  }

  /**
   * 자원 하나를 캔다. 실패하면 까닭을 돌려준다. 'elsewhere'는 서버에 저장된 내 맵이 작업장이 아닐 때다:
   * 같은 계정의 다른 창이나 기기가 다른 맵으로 옮겨 간 경우다.
   */
  async harvest(): Promise<HarvestResult | HarvestFail> {
    const { data, error } = await supabase.rpc('harvest');
    if (!error) return data as HarvestResult;
    return error.message.includes('not at a workplace') ? 'elsewhere' : 'failed';
  }

  /** 가진 자원을 모두 팔고 새 골드를 돌려준다. */
  async sellAll(): Promise<Gold | null> {
    const { data, error } = await supabase.rpc('sell_all');
    return error ? null : parseGold(data);
  }

  /** 대장간에서 무기를 한 자루 산다(+0). 값(무기값 × LUK 배율)과 5자루 상한은 서버가 본다. */
  async buyGear(weapon: WeaponId): Promise<BoughtGear | ForgeFail> {
    const { data, error } = await supabase.rpc('buy_gear', { weapon });
    if (error) return forgeFail(error.message);
    const d = data as { id: unknown; gold: unknown; paid: unknown; saved?: unknown };
    return { gear: { id: Number(d.id), kind: weapon, level: 0 }, gold: toGold(d.gold), paid: toGold(d.paid), saved: toGold(d.saved) };
  }

  /** 자루 하나를 지금 판매가에 판다. */
  async sellGear(id: number): Promise<{ gold: Gold; earned: Gold } | ForgeFail> {
    const { data, error } = await supabase.rpc('sell_gear', { item: id });
    if (error) return forgeFail(error.message);
    const d = data as { gold: unknown; earned: unknown };
    return { gold: toGold(d.gold), earned: toGold(d.earned) };
  }

  /** 망치질 한 번. 결과는 서버가 정한다. 대장간 안에 있어야 하고, 3초 × 무기값/1,000마다 한 번이다. */
  async forgeGear(id: number, scrolls: ReadonlySet<ScrollId>): Promise<ForgeResult | ForgeFail> {
    const { data, error } = await supabase.rpc('forge_gear', {
      item: id,
      guard: scrolls.has('guard'),
      hold: scrolls.has('hold'),
      boost: scrolls.has('boost'),
    });
    if (error) return forgeFail(error.message);
    const d = data as { result: ForgeOutcome; saved: 'guard' | 'hold' | null; level: number | null; gold: unknown; paid: unknown; price: unknown; best?: unknown; title?: unknown; cut?: unknown };
    const best = Number(d.best);
    return {
      result: d.result,
      saved: d.saved ?? null,
      level: d.level ?? null,
      gold: toGold(d.gold),
      paid: toGold(d.paid),
      price: toGold(d.price),
      best: d.best !== undefined && d.best !== null && Number.isInteger(best) && best >= 0 ? best : null,
      title: parseTitleName(d.title),
      discount: toGold(d.cut),
    };
  }

  /** 모든 칭호의 id와 이름(다른 사람 이름표의 칭호 id를 이름으로 바꿈, 2026-11-28). 실패하면 빈 목록이다. */
  async loadTitleNames(): Promise<{ id: string; name: string }[]> {
    const { data, error } = await supabase.from('titles').select('id, name');
    if (error || !data) return [];
    return (data as { id: unknown; name: unknown }[]).flatMap(({ id, name }) => {
      const label = parseTitleName(name);
      return isTitleId(id) && label ? [{ id, name: label }] : [];
    });
  }

  /** 내 칭호와 단 칭호, 최고 강화 기록. 1분이 지났으면 서버가 랭킹 칭호를 먼저 다시 정한다. 실패하면 null이다. */
  async myTitles(): Promise<MyTitles | null> {
    const { data, error } = await supabase.rpc('my_titles');
    return error ? null : parseMyTitles(data);
  }

  /** 칭호를 단다(null이면 뗀다). 가진 칭호가 아니면 'not owned' */
  async setTitle(id: string | null): Promise<{ worn: string | null } | 'not owned' | 'failed'> {
    const { data, error } = await supabase.rpc('set_title', { title_id: id });
    if (error) return error.message.includes('not owned') ? 'not owned' : 'failed';
    return { worn: isTitleId(data) ? data : null };
  }

  /** 명예의 전당 한 탭의 위 size명과 내 줄. 실패하면 null이다. */
  async fameRanking(kind: FameKind, size: number): Promise<{ rows: FameRow[]; me: FameRow | null } | null> {
    const { data, error } = await supabase.rpc('ranking', { kind, how_many: size });
    if (error) return null;
    const d = data as { rows?: unknown; me?: unknown } | null;
    if (!d || !Array.isArray(d.rows)) return null;
    return {
      rows: (d.rows as (Record<string, unknown> | null)[]).map(parseFameRow).filter((row) => row !== null),
      me: parseFameRow(d.me as Record<string, unknown> | null),
    };
  }

  /** 닉네임 변경권을 한 장 사고 새 골드와 변경권 수를 돌려준다. 실패하면 null이다. */
  async buyRenameTicket(): Promise<{ gold: Gold; tickets: number; saved: Gold } | null> {
    const { data, error } = await supabase.rpc('buy_rename_ticket');
    if (error) return null;
    const d = data as { gold: unknown; tickets: number; saved?: unknown };
    return { gold: toGold(d.gold), tickets: Number(d.tickets), saved: toGold(d.saved) };
  }

  /**
   * 변경권 한 장을 써서 닉네임을 바꾼다. 바뀌면 접속 명단과 이동 알림에 새 이름을 실어 같은 맵 사람의 이름표도 바뀌게 한다.
   * 모든 사람에게 가는 변경 알림은 서버가 보낸다.
   */
  async changeNickname(name: string): Promise<{ ok: true; name: string } | { ok: false; reason: RenameFail }> {
    const { data, error } = await supabase.rpc('change_nickname', { new_name: name });
    if (error) return { ok: false, reason: renameFail(error.message) };
    this.profile.nickname = data as string;
    this.refreshPresence();
    this.announce();
    return { ok: true, name: this.profile.nickname };
  }

  /** 작업 도구를 사고 새 골드를 돌려준다. 실패하면 null이다. */
  async buyTool(tool: string): Promise<Gold | null> {
    const { data, error } = await supabase.rpc('buy_tool', { tool });
    return error ? null : parseGold(data);
  }

  /** 현상범 명단(지금 악업 1 이상). 실패하면 null이다. */
  async fetchWanted(): Promise<WantedEntry[] | null> {
    const { data, error } = await supabase.rpc('wanted_list');
    return error ? null : (data as WantedEntry[]);
  }

  /** 게시판의 최근 글을 새 글부터 읽는다. 실패하면 null이다. */
  async readBoard(size: number, kind: PostCategory | null): Promise<BoardPost[] | null> {
    const { data, error } = await supabase.rpc('read_board', { how_many: size, kind });
    if (error) return null;
    type Row = { id: number; nickname: string; body: string; created_at: string; mine: boolean; category: string };
    return (data as Row[]).map((row) => ({
      id: row.id,
      nickname: row.nickname,
      body: row.body,
      createdAt: new Date(row.created_at),
      mine: row.mine,
      category: row.category === 'suggestion' ? 'suggestion' : 'general',
    }));
  }

  /** 게시판에 글을 쓴다. 서버가 10초에 한 번만 받는다. */
  async writePost(body: string, category: PostCategory): Promise<WriteResult> {
    const { error } = await supabase.rpc('write_post', { body, category });
    if (!error) return 'ok';
    return error.message.includes('too fast') ? 'too_fast' : 'failed';
  }

  /** 내가 쓴 글을 지운다. 지웠으면 true */
  async deletePost(id: number) {
    const { data, error } = await supabase.rpc('delete_post', { post_id: id });
    return !error && data === true;
  }

  /** 작업장마다 지금 있는 사람(최근 2분 안에 일했거나 움직인 사람). 실패하면 null이다. */
  async fetchWorkplaceRoster(): Promise<{ workplace: string; nickname: string }[] | null> {
    const { data, error } = await supabase.rpc('workplace_roster');
    return error ? null : (data as { workplace: string; nickname: string }[]);
  }

  /** 접속했다고 모두에게 알린다. 같은 사람은 서버가 1분에 한 번만 알린다. */
  async announceJoin() {
    await supabase.rpc('announce_join');
  }

  /** 킬/데스 순위를 위에서 size명까지 읽어 온다. 실패하면 null이다. */
  async fetchKillRanking(size: number): Promise<KillEntry[] | null> {
    const { data, error } = await supabase.rpc('top_killers', { how_many: size });
    return error ? null : (data as KillEntry[]);
  }

  /** 스텟을 amount만큼 올리고 새 골드와 스텟 값을 돌려준다. 실패하면 null이다. */
  async buyStat(stat: StatId, amount: number): Promise<{ gold: Gold; value: number; saved: Gold } | null> {
    const { data, error } = await supabase.rpc('buy_stat', { stat, amount });
    if (error) return null;
    const d = data as { gold: unknown; value: number; saved?: unknown };
    return { gold: toGold(d.gold), value: Number(d.value), saved: toGold(d.saved) };
  }

  /** 친밀도 할인 견적(2026-12-12, 서버 discount_quote). 가게 창을 열 때 한 번 부른다. 실패하면 null이다(정상가로 보임). */
  async discountQuote(): Promise<unknown> {
    const { data, error } = await supabase.rpc('discount_quote');
    return error ? null : data;
  }

  /** 증권거래소 종목과 지금 가격. 실패하면 null이다. */
  async fetchQuotes(): Promise<Quote[] | null> {
    const { data, error } = await supabase.rpc('stock_quotes');
    if (error) return null;
    return (data as { id: string; name: string; price: number; prev_price: number; updated_at: string }[]).map((q) => ({
      id: q.id,
      name: q.name,
      price: Number(q.price),
      prevPrice: Number(q.prev_price),
      updatedAt: new Date(q.updated_at),
    }));
  }

  /** 내가 가진 주식. 실패하면 null이다. */
  async fetchHoldings(): Promise<{ stock: string; shares: number; cost: number }[] | null> {
    const { data, error } = await supabase.rpc('my_holdings');
    if (error) return null;
    return (data as { stock: string; shares: number; cost: number }[]).map(({ stock, shares, cost }) => ({
      stock,
      shares: Number(shares),
      cost: Number(cost),
    }));
  }

  /** 지금 맵 땅에 놓인 것을 서버 기준으로 다시 받는다. 한 사람당 20개까지라 1,000줄이면 넉넉하다. */
  async syncGround() {
    const { mapId } = this;
    const { data, error } = await supabase.from('ground_items').select('id, x, y, amount, stuff, grade, count').eq('map', mapId).order('id').limit(1000);
    if (error || !data || mapId !== this.mapId) return;
    this.events?.onGroundLoaded(data.map(parseGround).filter((item): item is GroundItem => item !== null));
  }

  /** 메모를 써서 (x, y)에 놓는다. */
  async dropMemo(body: string, x: number, y: number): Promise<{ ok: true; item: GroundItem } | { ok: false; reason: DropFail }> {
    const { data, error } = await supabase.rpc('drop_memo', { body, map: this.mapId, x, y });
    const item = error ? null : parseGround(data);
    return item ? { ok: true, item } : { ok: false, reason: dropFail(error?.message ?? '') };
  }

  /** 들고 있던 메모를 (x, y)에 다시 놓는다. */
  async placeMemo(memo: number, x: number, y: number): Promise<{ ok: true; item: GroundItem } | { ok: false; reason: DropFail }> {
    const { data, error } = await supabase.rpc('place_memo', { memo, map: this.mapId, x, y });
    const item = error ? null : parseGround(data);
    return item ? { ok: true, item } : { ok: false, reason: dropFail(error?.message ?? '') };
  }

  /** 골드를 amount만큼 (x, y)에 버린다. gold는 버린 뒤 남은 골드다. */
  async dropGold(amount: number, x: number, y: number): Promise<{ ok: true; item: GroundItem; gold: Gold } | { ok: false; reason: DropFail }> {
    const { data, error } = await supabase.rpc('drop_gold', { amount, map: this.mapId, x, y });
    const d = data as { item?: unknown; gold?: unknown } | null;
    const item = error || !d ? null : parseGround(d.item as Parameters<typeof parseGround>[0]);
    return item ? { ok: true, item, gold: toGold(d!.gold) } : { ok: false, reason: dropFail(error?.message ?? '') };
  }

  /**
   * 거둔 작물(grade)·붕어·풀(grade null)을 count개 (x, y)에 떨어뜨린다(2026-11-30 ②). 서버가 개수를 빼고, left는 그 칸에 남은 수다.
   */
  async dropStuff(
    stuff: string,
    grade: Grade | null,
    count: number,
    x: number,
    y: number,
  ): Promise<{ ok: true; item: GroundItem; left: number; leftStack: number | null } | { ok: false; reason: DropFail }> {
    const { data, error } = await supabase.rpc('drop_stuff', { stuff, grade, count, map: this.mapId, x, y });
    const d = data as { item?: unknown; left?: unknown; left_stack?: unknown } | null;
    const item = error || !d ? null : parseGround(d.item as Parameters<typeof parseGround>[0]);
    const left = Number(d?.left);
    const leftStack = d?.left_stack === null || d?.left_stack === undefined ? null : Number(d.left_stack);
    return item && Number.isSafeInteger(left) ? { ok: true, item, left, leftStack } : { ok: false, reason: dropFail(error?.message ?? '') };
  }

  /** 땅의 것을 줍는다. 먼저 주운 사람만 받는다. */
  async pickUp(item: number): Promise<PickResult> {
    const { data, error } = await supabase.rpc('pick_up', { item });
    if (error) {
      return { ok: false, reason: error.message.includes('gone') ? 'gone' : 'failed' };
    }
    const d = data as { amount?: unknown; gold?: unknown; memo?: Parameters<typeof parseMemo>[0]; stuff?: unknown; grade?: unknown; count?: unknown; total?: unknown; total_stack?: unknown };
    if (d.amount !== undefined && d.amount !== null) return { ok: true, kind: 'gold', amount: Number(d.amount), gold: toGold(d.gold) };
    if (d.stuff !== undefined && d.stuff !== null) {
      const stuff = parseStuff(d);
      const total = Number(d.total);
      const totalStack = d.total_stack === null || d.total_stack === undefined ? null : Number(d.total_stack);
      return stuff && Number.isSafeInteger(total) ? { ok: true, kind: 'stuff', stuff, total, totalStack } : { ok: false, reason: 'failed' };
    }
    const memo = parseMemo(d.memo);
    return memo ? { ok: true, kind: 'memo', memo } : { ok: false, reason: 'failed' };
  }

  /**
   * 땅의 메모 item의 쓴 사람과 글을 읽는다(줍지 않음, SQL read_memo). 서버는 내 칸이 그 메모 칸일 때만 돌려주므로
   * 미뤄 둔 내 위치를 먼저 저장한다. 다른 칸이거나 없어졌으면 null
   */
  async readMemo(item: number): Promise<{ author: string; body: string } | null> {
    await this.flush();
    const { data, error } = await supabase.rpc('read_memo', { item });
    const d = data as { author?: unknown; body?: unknown } | null;
    if (error || !d || typeof d.body !== 'string') return null;
    return { author: typeof d.author === 'string' ? d.author : '', body: d.body };
  }

  /** 내가 들고 있는 메모, 새것부터 */
  async myMemos(): Promise<HeldMemo[]> {
    const { data, error } = await supabase.rpc('my_memos');
    if (error || !Array.isArray(data)) return [];
    return data.map(parseMemo).filter((memo): memo is HeldMemo => memo !== null);
  }

  /** 주식을 지금 가격에 산다(amount > 0) 또는 판다(amount < 0). 체결 가격과 수는 서버가 정한다. */
  async tradeStock(stock: string, amount: number): Promise<TradeResult> {
    const { data, error } = await supabase.rpc('trade_stock', { stock, amount });
    if (error) {
      const reason = error.message.includes('not enough gold') ? 'gold' : error.message.includes('not enough shares') ? 'shares' : 'failed';
      return { ok: false, reason };
    }
    const d = data as { gold: unknown; shares: number; cost: number; price: number };
    return { ok: true, gold: toGold(d.gold), shares: Number(d.shares), cost: Number(d.cost), price: Number(d.price) };
  }

  /** 도박장에서 골드를 건다. 결과와 배당은 서버가 정한다. 실패하면 null이다. */
  async placeBet(game: GameId, pick: string, amount: number): Promise<BetResult | null> {
    const { data, error } = await supabase.rpc('place_bet', { game, pick, amount });
    if (error) return null;
    const d = data as Omit<BetResult, 'gold'> & { gold: unknown };
    return { ...d, gold: toGold(d.gold), payout: Number(d.payout) };
  }

  /**
   * 내 공격이 맞았음을 서버에 알린다. 피해량과 체력은 서버가 계산한다.
   * gear는 쏜 자루(기본 권총은 null), shot은 한 번 쏜 것의 번호, pellets는 이 사람에게 맞은 알 수(산탄총 1~5)다.
   */
  async hitPlayer(target: string, weapon: WeaponId, gear: number | null, shot: number, pellets: number) {
    await supabase.rpc('hit_player', { target, weapon, gear, shot, pellets });
  }

  /** 쓰러진 뒤 체력을 되찾는다. 실패하면 false를 돌려준다. */
  async respawn() {
    const { error } = await supabase.rpc('respawn');
    return !error;
  }

  private announce() {
    const now = performance.now();
    if (now - this.lastAnnounce < ANNOUNCE_GAP_MS) return;
    this.lastAnnounce = now;
    if (!this.joined || !this.channel) return;
    void this.channel.send({ type: 'broadcast', event: 'move', payload: this.myState(0, 'walk') });
  }

  /** everyone이면 모든 맵에(전체 채팅), 아니면 같은 맵에만(일반 채팅) 보낸다. */
  async sendChat(text: string, everyone: boolean) {
    await supabase.rpc('send_chat', { message: text, everyone });
  }

  /** 다른 사람이 먼저 같은 자리에 놓았거나 아래 블록이 빠졌으면 false를 돌려준다. */
  async placeBlock(x: number, y: number, z: number, id: BlockId) {
    const { error } = await supabase.from('blocks').insert({ map: this.mapId, x, y, z, block: id });
    return !error;
  }

  /** 블록을 지우고 지운 블록 종류를 돌려준다. 다른 사람이 먼저 지웠거나 그 위에 쌓았으면 null이다. */
  async removeBlock(x: number, y: number, z: number): Promise<BlockId | null> {
    const { data } = await supabase
      .from('blocks')
      .delete()
      .eq('map', this.mapId)
      .eq('x', x)
      .eq('y', y)
      .eq('z', z)
      .select('block')
      .maybeSingle();
    return data && isBlockId(data.block) ? data.block : null;
  }

  /** 놓인 블록을 짝 id로 바꾼다(등 켜고 끄기, 커튼 여닫기, SQL toggle_block). 남이 먼저 바꿨거나 없어졌으면 false */
  async toggleBlock(x: number, y: number, z: number, next: BlockId) {
    await this.flush();
    const { error } = await supabase.rpc('toggle_block', { map: this.mapId, x, y, z, next });
    return !error;
  }

  /** 빌라 방 주인 목록(SQL villa_room_list, 2026-11-27): 호수 → 주인 id·닉네임. 실패하면 null */
  async villaRooms(): Promise<Map<number, { owner: string; nickname: string }> | null> {
    const { data, error } = await supabase.rpc('villa_room_list');
    if (error || !Array.isArray(data)) return null;
    const rooms = new Map<number, { owner: string; nickname: string }>();
    for (const row of data as { room: number; owner: string; nickname: string | null }[]) rooms.set(Number(row.room), { owner: row.owner, nickname: row.nickname ?? '' });
    return rooms;
  }

  /** 빈 빌라 방을 내 방으로 한다(SQL claim_villa_room): 'ok' 됨, 'taken' 다른 사람이 가져감, 'have' 이미 내 방이 있음, null 실패 */
  async claimVillaRoom(room: number): Promise<'ok' | 'taken' | 'have' | null> {
    const { data, error } = await supabase.rpc('claim_villa_room', { p_room: room });
    if (error) return null;
    return data === 'ok' || data === 'taken' || data === 'have' ? data : null;
  }

  /** 상자 안을 읽는다(SQL box_list). 실패하면 null */
  async boxList(x: number, y: number, z: number): Promise<BoxItem[] | null> {
    await this.flush();
    const { data, error } = await supabase.rpc('box_list', { map: this.mapId, x, y, z });
    if (error || !Array.isArray(data)) return null;
    return data.map(parseBoxItem).filter((item): item is BoxItem => item !== null);
  }

  /** 상자에 내 메모 하나나 골드를 넣는다(SQL box_put). gold는 넣은 뒤 내 골드다. */
  async boxPut(x: number, y: number, z: number, item: { memo: number } | { amount: number }): Promise<{ ok: true; gold: Gold } | { ok: false; reason: BoxFail }> {
    const { data, error } = await supabase.rpc('box_put', {
      map: this.mapId,
      x,
      y,
      z,
      memo: 'memo' in item ? item.memo : null,
      amount: 'amount' in item ? item.amount : null,
    });
    if (error) return { ok: false, reason: boxFail(error.message) };
    return { ok: true, gold: toGold((data as { gold?: unknown } | null)?.gold) };
  }

  /** 상자 안의 한 줄을 꺼낸다(SQL box_take). 먼저 꺼낸 사람만 받는다. */
  async boxTake(item: number): Promise<PickResult> {
    const { data, error } = await supabase.rpc('box_take', { item });
    if (error) return { ok: false, reason: error.message.includes('gone') ? 'gone' : 'failed' };
    const d = data as { amount?: unknown; gold?: unknown; memo?: Parameters<typeof parseMemo>[0] };
    if (d.amount !== undefined && d.amount !== null) return { ok: true, kind: 'gold', amount: Number(d.amount), gold: toGold(d.gold) };
    const memo = parseMemo(d.memo);
    return memo ? { ok: true, kind: 'memo', memo } : { ok: false, reason: 'failed' };
  }

  saveLater(patch: ProfilePatch) {
    Object.assign(this.pending, patch);
    if (!this.saveTimer) this.saveTimer = window.setTimeout(() => void this.flush(), SAVE_DELAY_MS);
  }

  /** 저장을 미뤄 둔 위치와 인벤토리를 지금 저장한다. */
  async flush() {
    window.clearTimeout(this.saveTimer);
    this.saveTimer = 0;
    if (!Object.keys(this.pending).length) return;
    const patch = this.pending;
    this.pending = {};
    await supabase.from('profiles').update(patch).eq('id', this.profile.id);
  }
}
