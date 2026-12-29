import type { HillMap } from './hillMaps';
import { RUN_CLIFF } from './run/cliff';
import { RUN_MARSH } from './run/marsh';
import { RUN_FOREST } from './run/forest';
import { RUN_PLAIN } from './run/plain';
import { RUN_PRISM } from './run/prism';
import { RUN_CLOUD } from './run/cloud';
import { BETWEEN_MAPS } from './run/betweenMaps';
import { RUN_STAR } from './run/star';
import { RUN_ABYSS } from './run/abyss';
import { RUN_BONE } from './run/bone';
import { RUN_CAVE } from './run/cave';
import { RUN_CASTLE } from './run/castle';
import { RUN_DRAGON } from './run/dragon';
import { RUN_HELL } from './run/hell';
import { RUN_VOLCANO } from './run/volcano';

/**
 * 한 가지 일만 하는 작은 맵들(16~24칸). 지역마다 파일 하나(run/<지역>.ts)이고, 새 지역은 아래 RUN_MAPS에 한 줄을 더하면 된다.
 * 이름, 바닥, 화면 회전, 곡, 도움말, 블록 금지는 모두 여기서 나오므로 맵마다 고칠 곳이 없다. id는 <지역>run_<이름>이다(서버도 이 꼴로 작은 맵을 알아본다).
 * 길 끝이 없고 대륙 지도에 나오지 않는다(offMap).
 */
export const RUN_MAPS = { ...RUN_PLAIN, ...RUN_MARSH, ...RUN_FOREST, ...RUN_CLIFF, ...RUN_PRISM, ...RUN_CLOUD, ...RUN_STAR, ...RUN_ABYSS, ...RUN_CAVE, ...RUN_BONE, ...RUN_HELL, ...RUN_VOLCANO, ...RUN_CASTLE, ...RUN_DRAGON, ...BETWEEN_MAPS };

export type RunMapId = keyof typeof RUN_MAPS;
export const isRunMap = (id: string): id is RunMapId => Object.hasOwn(RUN_MAPS, id);
/** 이 작은 맵의 지역(plain 등) */
export const runRegion = (id: RunMapId) => id.slice(0, id.indexOf('run_'));

export type RunCell = readonly [x: number, y: number];

/** 물건 하나를 세우는 자리: 그림과 차지하는 칸, 다가가 서는 칸 */
export interface RunThing {
  sprite: NonNullable<HillMap['props']>[number]['sprite'];
  x: number;
  y: number;
  w: number;
  d: number;
  stand: RunCell;
}

/** 작은 맵의 자리들. 맵의 종류에 맞는 것만 적는다. */
export interface RunSpots {
  /** 들어서는 칸과 바라보는 쪽(칸 방향) */
  enter: { at: RunCell; face: RunCell };
  /** 문이 설 수 있는 칸과 문이 바라보는 쪽 셋. 할 일을 마친 사람에게서 가까운 하나에 선다(문 앞에 서는 칸은 at + face). 첫째가 가장 좋은 자리다. 양옆 한 칸까지 문이 차지한다 */
  doors?: readonly { at: RunCell; face: RunCell }[];
  /** 본 무리, 강적, 군주가 서는 칸과 어슬렁거리는 반지름(0이면 제자리). more는 장치 없이 함께 다니는 다른 무리들의 터(전투 맵 둘, 강적 맵 하나) */
  foe?: { at: RunCell; r: number; more?: readonly { at: RunCell; r: number }[] };
  /** 걸어 들어갈 수 있는 키 큰 풀숲 칸들 */
  grass?: readonly RunCell[];
  /** 바위가 놓인 네 칸, 미는 사람이 서는 칸들, 굴러가며 지나는 칸들(차례대로, 바위의 위쪽 귀퉁이 칸) */
  rock?: { cells: readonly RunCell[]; push: readonly RunCell[]; path: readonly RunCell[] };
  /** 거울 기둥이 선 칸(막힘)과 그 둘레로 고르게 트인 반지름(칸). foe는 진짜가 서는 칸이다 */
  mirror?: { post: RunCell; ring: number };
  /** 빛줄기를 받는 큰 거울(두 칸 × 두 칸, 도는 그림은 turned), 미는 사람이 서는 칸, 돈 뒤에 빛줄기가 지나는 칸들(거울에서 강적 앞까지 차례대로) */
  lamp?: { at: RunCell; sprite: RunThing['sprite']; turned: RunThing['sprite']; stand: RunCell; beam: readonly RunCell[] };
  /** 틈 양쪽 끝의 두 칸씩(다리가 놓이는 줄, a가 들어오는 쪽)과 틈의 칸들(a에서 b로 차례대로) */
  beam?: { a: readonly RunCell[]; b: readonly RunCell[]; over: readonly RunCell[] };
  /** 빛버섯이 선 칸들(HillSpots.glow와 같은 뜻). 그림은 trees에 있고 꺼진 채로 선다 */
  glow?: readonly RunCell[];
  /**
   * 뿌리 아치에 매단 통나무. at은 아치(7 × 2칸)의 위쪽 귀퉁이 칸이고 sprite는 통나무를 끌어 올려 묶은 아치(맵의 props), hung은 밧줄이 끊겨 통나무가 늘어진 아치,
   * bare는 통나무가 없는 아치다. swing은 흔들릴 때 bare 위에 돌리는 통나무 그림, stand는 밧줄을 끊는 칸, hit은 통나무가 닿는 칸(강적의 칸)이다.
   */
  log?: { at: RunCell; sprite: RunThing['sprite']; hung: RunThing['sprite']; bare: RunThing['sprite']; swing: RunThing['sprite']; stand: RunCell; hit: RunCell };
  /** 차례로 반짝이는 버섯 세 칸과 덩굴에 감긴 상자의 칸 */
  caps?: { cells: readonly RunCell[]; vine: readonly RunCell[] };
  /** 달빛 줄기가 차례로 지나는 칸들. 상자 셋 위를 지난다 */
  moon?: { path: readonly RunCell[] };
  /** 상자들: 놓인 칸과 여는 사람이 서는 칸. 평원은 나무, 쇠, 돌 차례의 셋이다 */
  chests?: readonly { at: RunCell; stand: RunCell }[];
  /** 물건 하나를 이야기마다 갈아 끼운다(dressRun). 처음에는 첫 이야기의 것이 서 있다. */
  odd?: Readonly<Record<string, RunThing>>;
  /** 신기루: 무리 셋이 서로 떨어져 어슬렁거리는 자리의 가운데들(첫째가 foe.at) */
  mirage?: { spots: readonly RunCell[] };
  /** 모래 마당의 돌마개(닫힌 그림은 맵의 props)와 뽑힌 그림, 뽑는 사람이 서는 칸, 모래가 꺼지는 둥근 자리(가운데 칸과 반지름) */
  drain?: { plug: RunCell; sprite: RunThing['sprite']; pulled: RunThing['sprite']; stand: RunCell; at: RunCell; r: number };
  /** 저절로 찍히는 발자국의 길 둘(들어선 칸 다음부터 차례대로)과 그 끝마다 상자가 묻힌 칸 */
  prints?: { trails: readonly (readonly RunCell[])[]; chests: readonly { at: RunCell; stand: RunCell }[] };
  /** 자리를 바꾸는 항아리(칸은 chests와 같다)의 그림: 닫힘(맵의 props), 열림, 빛이 비침, 깨짐 */
  urns?: { sprite: RunThing['sprite']; open: RunThing['sprite']; glow: RunThing['sprite']; broken: RunThing['sprite'] };
  fire?: { at: RunCell; stand: RunCell };
  /** 동료가 앉는 통나무 칸 둘과 바라보는 쪽 */
  seats?: readonly { at: RunCell; face: RunCell }[];
  pack?: { at: RunCell; stand: RunCell };
  tent?: { cells: readonly RunCell[]; stand: RunCell };
  /** 하늘에서 내려앉는 자리 셋 */
  dive?: { spots: readonly RunCell[] };
  /** 옛 돌종(두 칸 × 두 칸의 위쪽 귀퉁이)과 치는 사람이 서는 칸, 맞은편 벽의 칸들. struck은 친 뒤의 그림 */
  knell?: { at: RunCell; sprite: RunThing['sprite']; struck: RunThing['sprite']; stand: RunCell; wall: readonly RunCell[] };
  /** 솟는 바람의 짝들(차례대로): spots.lift와 같은 자리 */
  lift?: readonly { low: RunCell; high: RunCell }[];
  /** 매단 짐: 도르래에서 짐의 고리까지 쇠사슬의 길이(px, chests와 같은 차례)와 더 늘일 때 쓰는 쇠사슬 그림 */
  hoist?: { link: RunThing['sprite']; chains: readonly number[] };
  /** 물결이 차례로 도는 물 칸들(한 바퀴, 끝에서 처음으로 이어진다). 칸마다 바로 옆에 걸을 수 있는 땅이 있다. foe.at은 그 가운데 들어서는 칸에서 가까운 물 칸이다. */
  ripple?: { water: readonly RunCell[] };
  /** 물막이: 놓인 자리(두 칸의 위쪽 귀퉁이), 닫힌 그림(맵의 props에 서 있다)과 열린 그림, 돌리는 사람이 서는 칸, 물이 빠질 칸들 */
  sluice?: { at: RunCell; sprite: RunThing['sprite']; turned: RunThing['sprite']; stand: RunCell; pool: readonly RunCell[] };
  /** 징검돌: 들어온 쪽 끝 칸 a, 건너편 끝 칸 b, 그 사이의 돌이 놓인 물 칸들(a 쪽부터). 돌 그림은 맵의 trees에 있다. */
  stones?: { a: readonly RunCell[]; b: readonly RunCell[]; over: readonly RunCell[] };
  /** 구름에 가린 무리가 차례로 떠다니는 칸들(한 바퀴, 끝에서 처음으로 이어진다). 둘레가 트인 터이고 foe.at은 그 가운데 칸이다 */
  flash?: { drift: readonly RunCell[] };
  /** 누운 피뢰침(두 칸 × 한 칸의 위쪽 귀퉁이)과 일어선 그림, 쇠사슬을 당기는 칸, 번개가 튀는 강적의 칸 */
  rod?: { at: RunCell; sprite: RunThing['sprite']; raised: RunThing['sprite']; stand: RunCell; hit: RunCell };
  /** 구름 발판(두 칸 × 두 칸, 그림 sprite)이 오가는 두 물가의 두 칸씩(a가 들어오는 쪽)과 그 사이의 빈 칸들(a에서 b로 차례대로). 걸어서는 건널 수 없다 */
  drift?: { a: readonly RunCell[]; b: readonly RunCell[]; over: readonly RunCell[]; sprite: RunThing['sprite'] };
  /** 꽃봉오리 셋의 칸(chests와 같은 자리)과 그림: 닫힘(맵의 trees에 서 있다), 속이 비칠 때 큰 그림자와 작은 그림자, 열림 */
  bloom?: { buds: readonly RunCell[]; shut: RunThing['sprite']; big: RunThing['sprite']; small: RunThing['sprite']; open: RunThing['sprite'] };
  /** 꼬리를 끄는 무리가 도는 칸들(한 바퀴, 끝에서 처음으로 이어진다). 둘레까지 막는 물건이 없는 터이고 foe.at은 그 가운데 칸이다 */
  tail?: { loop: readonly RunCell[] };
  /**
   * 멈춘 큰 천구의(세 칸 × 세 칸의 위쪽 귀퉁이). sprite는 멈춘 모습(맵의 props), turned는 행성이 돌아가 강적을 친 뒤의 모습이다. 도는 동안은 base 위에 rings와 arm을 돌린다.
   * bar는 톱니에 낀 쇠막대가 보이는 칸, stand는 그것을 빼는 사람이 서는 칸, hit은 행성이 닿는 강적의 칸이다.
   */
  orrery?: { at: RunCell; sprite: RunThing['sprite']; turned: RunThing['sprite']; base: RunThing['sprite']; rings: RunThing['sprite']; arm: RunThing['sprite']; bar: RunCell; stand: RunCell; hit: RunCell };
  /** 별 바다의 작은 돌 넷(a 쪽부터)과 두 물가의 칸(a가 들어오는 쪽). 돌은 맵의 땅이지만 걸어서는 닿지 않는다 */
  leap?: { stones: readonly RunCell[]; a: RunCell; b: RunCell };
  /** 가운데 놋쇠 별지도(두 칸 × 두 칸의 위쪽 귀퉁이). 상자 셋은 chests에 있다 */
  chart?: { plate: RunCell };
  /** 물방울이 솟는 바닥 틈 vents와 무리가 도는 칸들 loop(한 바퀴, 끝에서 처음으로 이어진다). 틈은 도는 칸 위에 있고, 둘레까지 막는 물건이 없는 터다. foe.at은 그 가운데 칸이다 */
  bubble?: { loop: readonly RunCell[]; vents: readonly RunCell[] };
  /** 단 위의 큰 소라(두 칸 × 두 칸의 위쪽 귀퉁이)와 부는 사람이 서는 칸, 고래 그림자가 지나는 칸들(차례대로, 맵 밖에서 들어와 맵 밖으로 나간다), 강적의 칸 */
  conch?: { at: RunCell; sprite: RunThing['sprite']; stand: RunCell; shadow: readonly RunCell[]; hit: RunCell };
  /** 골짜기 턱의 두 칸 edge와 한 단 아래에 닿는 두 칸 land, 다시 올라오는 두 칸 up */
  sink?: { edge: readonly RunCell[]; land: readonly RunCell[]; up: readonly RunCell[] };
  /** 매단 얇은 돌판(두 칸 × 한 칸의 위쪽 귀퉁이)과 치는 사람이 서는 칸, 무리가 모여 귀를 기울일 칸 셋. foe.at은 그 무리의 터 가운데이고 loop는 도는 칸들(한 바퀴)이다 */
  gong?: { at: RunCell; sprite: RunThing['sprite']; stand: RunCell; hear: readonly RunCell[]; loop: readonly RunCell[] };
  /** 가죽으로 덮은 등잔(맵의 trees에 서 있다)과 연 그림, 여는 사람이 서는 칸, 강적의 칸. 사냥 벽화는 마주 보는 두 벽(walls)에 있어 어느 방향에서나 하나가 뒤에 선다. cells는 그 벽화 밑의 바닥 칸(사냥꾼이 달리는 차례) */
  hunt?: { lamp: RunCell; sprite: RunThing['sprite']; turned: RunThing['sprite']; stand: RunCell; walls: readonly { side: 'north' | 'east' | 'south' | 'west'; cells: readonly RunCell[] }[]; hit: RunCell };
  /** 끄는 등잔(맵의 trees에 서 있다)과 꺼진 그림, 끄는 사람이 서는 칸, 물 위에 숨은 얕은 길의 칸들(a 쪽부터), 양쪽 물가의 칸. 길은 맵 밖의 물이라 걸어서는 건널 수 없다 */
  worms?: { lamp: RunCell; sprite: RunThing['sprite']; turned: RunThing['sprite']; stand: RunCell; path: readonly RunCell[]; a: RunCell; b: RunCell };
  /** 둥근 벽감 셋의 위쪽 귀퉁이 칸. 상자 셋은 같은 차례로 chests에 있다 */
  knock?: { hollows: readonly RunCell[] };
  /** 서로 이어진 큰 액자 둘(맵의 props에 서 있다)의 위쪽 귀퉁이 칸과 그 앞에 서는 칸. 첫째가 들어선 곳에 가깝다. loop는 무리가 도는 칸들(한 바퀴)이다 */
  portrait?: { frames: readonly { at: RunCell; sprite: RunThing['sprite']; stand: RunCell }[]; loop: readonly RunCell[] };
  /** 큰 태엽 악기(두 칸 × 한 칸의 위쪽 귀퉁이)와 감는 사람이 서는 칸, 강적의 칸, 춤추는 그림자들이 도는 반지름(칸) */
  waltz?: { box: RunCell; sprite: RunThing['sprite']; stand: RunCell; hit: RunCell; ring: number };
  /** 마주 선 갑옷 짝들(들어서는 쪽부터)의 두 칸과 그 사이의 길 칸들. 상자는 chests에 있다 */
  halberds?: { pairs: readonly { a: RunCell; b: RunCell; lane: readonly RunCell[] }[] };
  /** 바닥에 하나만 비치는 상자 셋(chests) */
  polish?: Record<never, never>;
  /** 그림자의 줄이 지나는 칸들(한쪽 끝에서 다른 쪽 끝까지 차례대로). foe.at은 무리의 터 가운데이고 loop는 도는 칸들(한 바퀴)이다. 줄은 그 터를 스쳐 지나간다 */
  march?: { path: readonly RunCell[]; loop: readonly RunCell[] };
  /** 큰 저울: 기둥이 선 칸, 강적이 선 접시의 칸, 매달린 추 밑의 접시의 칸(맵의 바닥에 놓인 접시가 아니라 들려 있다), 추의 사슬을 감은 물레와 푸는 사람이 서는 칸 */
  scale?: { post: RunCell; sprite: RunThing['sprite']; hit: RunCell; pan: RunCell; winch: RunCell; stand: RunCell };
  /** 잠든 큰 개(세 칸 × 세 칸의 위쪽 귀퉁이)와 실눈을 뜬 그림, 들어서는 곳에서 상자 앞까지 트인 길의 칸들. 상자는 앞발 사이에 있다 */
  doze?: { at: RunCell; sprite: RunThing['sprite']; awake: RunThing['sprite']; path: readonly RunCell[] };
  /** 상자 셋과 같은 차례의 돌향로 셋(맵의 trees에 서 있다) */
  smoke?: { censers: readonly RunCell[] };
  /** 길가에 나온 덩굴의 끝과 건드리는 사람이 서는 칸, 불씨가 타들어 가는 칸들(끝에서 꽃까지 차례대로, 덩굴 줄기가 놓인 칸), 재주머니 꽃의 칸과 닫힌 그림, 터진 그림. foe.at은 무리의 터 가운데이고 loop는 도는 칸들(한 바퀴) */
  fuse?: { tip: RunCell; stand: RunCell; path: readonly RunCell[]; pod: RunCell; sprite: RunThing['sprite']; turned: RunThing['sprite']; loop: readonly RunCell[] };
  /** 김을 뿜는 구멍(두 칸 × 두 칸의 위쪽 귀퉁이)과 막힌 그림, 둥근 마개돌의 칸과 그림, 미는 사람이 서는 칸, 돌이 굴러 구멍에 닿는 칸들, 튀어 오른 돌이 떨어지는 강적의 칸 */
  plug?: { hole: RunCell; sprite: RunThing['sprite']; shut: RunThing['sprite']; stone: RunCell; ball: RunThing['sprite']; stand: RunCell; path: readonly RunCell[]; hit: RunCell };
  /** 빛나는 깃털의 칸과 그림, 줍는 사람이 서는 칸, 두 땅 사이의 굳을 수 있는 용암 칸의 네모(맵 밖이라 걸어서는 못 건넌다), 양쪽 물가의 칸들(a가 들어오는 쪽) */
  plume?: { at: RunCell; sprite: RunThing['sprite']; stand: RunCell; over: readonly [x0: number, y0: number, x1: number, y1: number]; a: readonly RunCell[]; b: readonly RunCell[] };
  /** 분기공 셋(낮음, 가운데, 높음의 차례)의 칸과 눌러 막는 사람이 서는 칸, 가운데 돌뚜껑(두 칸 × 두 칸의 위쪽 귀퉁이)의 닫힌 그림과 들린 그림 */
  vents?: { holes: readonly { at: RunCell; stand: RunCell }[]; lid: RunCell; sprite: RunThing['sprite']; turned: RunThing['sprite'] };
  /** 매끈한 얼음판의 네모(맵의 built)와 그 위를 곧게 지나는 칸들(들머리에서 가까운 끝부터). 끝 너머는 벽이나 막는 물건이라 떨어지지 않는다. loop는 무리가 얼음판의 끝을 가로질러 쉬지 않고 도는 칸들(차례로 이어진다) */
  slide?: { sheet: readonly [x0: number, y0: number, x1: number, y1: number]; run: readonly RunCell[]; loop: readonly RunCell[] };
  /** 큰 쇠뇌(위쪽 귀퉁이)와 시위를 거는 사람이 서는 칸, 화살이 지나는 칸들(쇠뇌에서 강적까지 곧은 한 줄), 강적의 칸과 밀려나 서는 칸, 시위를 건 것과 쏜 뒤의 그림, 강적이 부딪쳐 깨지는 얼음 턱(왼쪽 위 칸과 길이)과 깨진 뒤 바닥에 깔리는 그림 */
  ballista?: { at: RunCell; sprite: RunThing['sprite']; stand: RunCell; line: readonly RunCell[]; hit: RunCell; push: RunCell; drawn: RunThing['sprite']; spent: RunThing['sprite']; wall: { at: RunCell; w: number; low: RunThing['sprite'] } };
  /** 큰 알이 놓인 칸과 그림, 미는 사람이 처음 서는 칸, 알이 굴러 돌화로 앞까지 가는 칸들, 돌화로(두 칸 × 두 칸의 위쪽 귀퉁이), 얼음에 갇힌 상자의 그림(상자의 자리는 chests) */
  hatch?: { egg: RunCell; sprite: RunThing['sprite']; stand: RunCell; path: readonly RunCell[]; hearth: RunCell; ice: RunThing['sprite'] };
  /** 서리 낀 얼음 덩이 셋(두 칸 × 두 칸의 위쪽 귀퉁이)과 앞에 다가서는 칸. 상자의 자리(chests)는 덩이마다 하나씩 같은 차례다 */
  frost?: { blocks: readonly { at: RunCell; stand: RunCell }[]; sprite: RunThing['sprite'] };
  /** 떠다니는 불빛이 처음 떠 있는 칸(물 위) */
  wisp?: { rest: RunCell };
}

/** 낯선 곳의 맵에 이 이야기의 물건을 세운다. 맵에 들어가기 전에 부른다. 그 이야기가 없는 맵이면 false */
export function dressRun(id: RunMapId, tale: string): boolean {
  const map: HillMap = RUN_MAPS[id];
  const thing = map.run?.odd?.[tale];
  if (!thing) return false;
  const old = new Set(Object.values(map.run!.odd!).map(({ sprite }) => sprite));
  const { sprite, x, y, w, d } = thing;
  map.props = [...(map.props ?? []).filter((p) => !old.has(p.sprite)), { sprite, x, y, w, d }];
  return true;
}
