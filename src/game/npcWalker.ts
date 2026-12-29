import { brightenBody } from '../art/moonlight';
import Phaser from 'phaser';
import { TOUCH } from '../ui/touch';
import { depthOf, gridToWorld, keepDepth, stepDepth, viewDir, viewTurn } from '../iso';
import type { NameTags } from '../ui/nametags';
import { PROP_SEATS, propSeatDepth, seatFace, type PropSeat } from './campfire';
import { cityLanes, cityPasserLeg } from './cityPassers';
import { cityCost, cityPlaces, isCityMap, type CityMap } from './cityRoam';
import { kstHour, phaseOf } from './daylight';
import { composeLook, LOOK_POSES, LOOK_SHEET, LOOK_STAND, lookBody, sheetSpot, type LookPose, type LookStandFrame } from './look';
import { NPC_TALK_RANGE, npcBubbleMs } from './npcs';
import { NPC_TUNING } from './npcTuning';
import { hiddenAt, hiddenCost } from './occlusion';
import { findPath, pathSteps } from './path';
import { PASSER_LANES, PASSER_LOOKS, passerFrameId, passerLeg, passerReady, visitorLanes, warmPasser, type PasserLeg } from './passers';
import type { CrowdSpeaker, CrowdSay } from './chatter';
import { GREETING, isGreeting, passerLine, residentDialogLine, residentGreeting, residentLine, type LineContext } from './residentLines';
import { RESIDENTS, residentLook, residentName, type ResidentSpec } from './residents';
import { HOME_GATES, isRoomMap, PATH_SPOTS, PLACE_DOORS, PLAZA_SPOTS, ROOM_DOORS, ROOM_SPOTS, residentCityLeg, residentLeg, residentRoomLeg, STROLL_WALK_MS, TOWN_SPOTS, type Endpoint, type ResidentLeg, type RoomMap } from './residentSchedule';
import type { SceneActor, SceneRun } from './scenes';
import type { Tile, World } from './world';
import { snowOn } from './xmas';
import { SNOW } from './season';

/**
 * 도시 맵(cityRoam.ts, 2026-12-26)도 같은 방식으로 그린다: 땅 높이만큼 올려 그리고, 깊이는 플레이어(avatar.ts)처럼 두 칸 가운데 앞쪽을 따른다.
 * 시작마을을 걷는 신규 주민(2026-12-11 NPC 생활 2단계 2-2, 구현 계획 CLAUDE_IMPLEMENTATION_PLAN.md, 피드백 F-06 F-14 F-17).
 * 자리와 걸음은 residentSchedule.ts가 시각으로 정한다(누구 화면에서나 같은 때 같은 칸). 여기서는 그 일정을 그림으로 옮긴다.
 * - 걷는 주민은 칸을 막지 않는다(F-06). 블록은 피해서 걷고, 블록을 길에 놓으면 그 걸음을 다시 찾는다. 서는 자리가 막히면 가장 가까운 빈칸에 선다.
 * - 한 칸 0.4초, 칸마다 걷기 두 장. 마을을 떠나는 걸음이 길면 55초 안에 끝나게 빨리 걷는다(일정의 1분 셈).
 * - 렌더링(F-14): 깊이는 걸음마다 한 번, 화면(여유 64px) 밖이면 숨기고 장도 고르지 않는다. 이름표는 자리가 바뀔 때만 쓴다. 길찾기는 한 프레임에 하나.
 *   그림은 주민과 행인을 한 장(288 × 80 × 사람 수)에 합쳐 처음 마을에 들어올 때 한 번 올리고 게임 동안 둔다(장마다 따로 올리면 올릴 때마다 멈칫해서).
 *   그림자는 없다(직업 NPC·떠난 친구와 같음). 반투명 처리는 하지 않는다(F-17).
 * - 말 걸기(2026-12-11 사용자 "npc들이 전부다 말을 안녕하세요. 밖에 안하는데?"): 맵에 들어와 처음은 그 주민 첫 인사(행인은 '안녕하세요.'), 다음부터 그 사람 대사(residentLines.ts). 나를 3초 돌아본다. 먼저 하는 말은 GameScene의 CrowdChatter가 화면에 보이는 사람 가운데 골라 chatter()로 시킨다.
 * - 서 있는 주민은 residentTurnMs, 행인은 passerTurnMs(15~40초)마다 보는 쪽을 바꾸고(구경하는 행인은 보는 것 쪽을 계속 봄), 3칸 안에 선 사람이 있으면 대개 그쪽을 본다(각자 화면에서만, 앉은 사람은 그대로).
 * - 서 있는 주민 둘이 meetTiles칸 안에서 만나면 그 맵 방문에서 한 번 첫 인사를 주고받는다(chatter, CrowdChatter가 받는 말을 띄움).
 * - 다른 맵(2b): 카페·상점·대장간·농협·성형외과·도박장·노동청·증권거래소·낚시터·캠프파이어 안에서도 같은 규칙으로 그린다(residentRoomLeg).
 *   그 맵 문 칸에서 나타나고 문 칸으로 사라진다. 캠프파이어는 통나무 자리에 앉는다.
 * - 행인·방문자(passers.ts): 시작마을은 행인 줄(시마다 목표, 가장 많은 때 줄 수), 다른 맵은 그 맵 익명 방문자 줄을 같은 코드로 그린다.
 *   이름표가 없고(말할 때만 말풍선 자리를 만든다), 겉모습은 나올 때마다 일정이 정한다. 걸음 빠르기는 사람마다 일정이 준다(leg.stepMs).
 * - 다인 대화(scenes.ts): 지금 일에 붙은 장면(주민 leg.scene, 무리 앞사람 leg.scenes)을 sceneRuns()로 내주고, SceneStage가 턴마다 sceneActor()로 띄운다.
 * - 대화창(2026-12-11 3단계, F-31): 주민과 대화창이 열린 동안 이 화면에서만 그 주민이 그 자리에 멈춰 나를 본다(hold). 혼잣말·장면 말풍선도 그동안 띄우지 않는다.
 *   닫으면(release) 조금 빠른 걸음(REJOIN_STEP_MS)으로 지금 일의 자리까지 걸어가고, 그 일이 끝나면 다시 일정대로 걷는다.
 */

const STEP_MS = 400;
const MAX_WALK_MS = 55_000;
/** 한 프레임에 길 찾기에 쓰는 시간(ms). 적어도 한 토막은 찾는다(제가 정한 것) */
const PATH_BUDGET_MS = 1.5;
/**
 * 셈해 두지 않은 행인 일정을 한 프레임에 셈하는 시간(ms, 제가 정한 것). 처음 들어올 때 시작마을 66줄을 한꺼번에 셈하면 70~100ms 멈춰서(2026-12-11 5C 잼)
 * 이 안에서 한 칸씩 셈하고, 다 못 한 행인은 그 프레임에 숨겨 두었다가 다음 프레임에 이어 셈한다.
 */
const COLD_BUDGET_MS = 4;
/** 일정을 이만큼 앞서 미리 셈해 둔다(한 프레임에 한 사람, 줄 차례로). 칸이 바뀌는 때 한꺼번에 셈하느라 멈칫하지 않게(제가 정한 것) */
const WARM_AHEAD_MS = 90_000;
const VIEW_MARGIN = 64;
const IDLE_FRAME_MS = 500;
const LOOK_BACK_MS = 3000;
/** 대화창을 닫은 뒤 일정 자리로 돌아가는 한 칸 시간(ms, 주민 보통 300~400보다 조금 빠르게, 제가 정한 것) */
const REJOIN_STEP_MS = 240;
/** 대화창에서 다시 고르지 않는 바로 앞 줄 수(기획 01_SYSTEM_v2 '최근 5줄 제외') */
const DIALOG_RECENT = 5;
/** 걸음은 일 끝보다 이만큼 먼저 닿게 걷는다(행인 일정은 칸 거리로 잡아서 실제 길이 길면 빨리 걷는다) */
const ARRIVE_SPARE_MS = 1000;
/** 바로 앞에 한 줄들(같은 줄을 이어서 쓰지 않게) */
const RECENT_LINES = 3;
const PASSER_RECENT = 6;
/** 막 닿았다고 보는 시간(행인 '광장 도착') */
const ARRIVED_MS = 30_000;
/** 시작마을 광장 칸 범위(대사 [광장], 2026-12-12 B2 가운데 광장 구역 C를 두른 상자) */
const PLAZA_BOX = { x0: 18, y0: 15, x1: 34, y1: 33 };
/** 둘레에 선 사람을 볼 때 칸 거리(npcTuning meetTiles와 같게 3칸) */
const NEAR_TILES = 3;
/** 행인 '상점 앞' 거리(칸) */
const SHOP_NEAR = 5;
/** 둘레 빈 그루터기·통나무를 보는 거리(칸) */
const SEAT_NEAR = 2;
/** 보는 쪽을 바꿀 때 고르는 월드 방향 넷(화면에서 앞·뒤, 좌우) */
const TURN_DIRS = [
  { dx: 0, dy: 1 },
  { dx: 1, dy: 0 },
  { dx: 0, dy: -1 },
  { dx: -1, dy: 0 },
] as const;
const FOOT_Y = 39;
const BODY_H = 40;
const BODY_W = 22;
/** 이름표 높이(GameScene HEAD_HEIGHT와 같음) */
const HEAD_HEIGHT = 40;
/** 시작마을에서 닿을 수 있는 칸을 셀 때 시작점(리스폰). 다른 맵은 문 앞 칸이다. */
const PLAINS_HUB = { x: 23, y: 26 };

const IDLE: Record<'f' | 'b', readonly LookStandFrame[]> = { f: ['f-idle0', 'f-idle1'], b: ['b-idle0', 'b-idle1'] };
const WALK: Record<'f' | 'b', readonly LookStandFrame[]> = { f: ['f-walk0', 'f-walk1', 'f-walk2', 'f-walk3'], b: ['b-walk0', 'b-walk1', 'b-walk2', 'b-walk3'] };
/** 주민과 행인 겉모습 16가지 그림 한 장(장 이름 `<주민 id 또는 passer_n>:<장 이름>`) */
/** 멈추지 않고 지나가는 맵에서 가장 천천히 걷는 한 칸 시간(ms) */
const STRETCH_STEP_MS = 520;

/** 문으로 드나드는 끝점인지(걸어 들어가며 흐려지고 문이 열린다) */
const isDoor = (end: Endpoint): end is Extract<Endpoint, { kind: 'door' | 'gate' }> => end.kind === 'door' || (end.kind === 'gate' && end.door);

const ATLAS = 'residents-look';

export function guestAtlas(scene: Phaser.Scene) {
  ensureAtlas(scene);
  return ATLAS;
}

function ensureAtlas(scene: Phaser.Scene) {
  if (scene.textures.exists(ATLAS)) return;
  const body = lookBody();
  const rows: { id: string; look: ResidentSpec['look'] }[] = [
    ...RESIDENTS.map((spec) => ({ id: spec.id, look: spec.look })),
    ...PASSER_LOOKS.map((look, i) => ({ id: passerFrameId(i), look })),
  ];
  const canvas = document.createElement('canvas');
  canvas.width = LOOK_SHEET.w;
  canvas.height = LOOK_SHEET.h * rows.length;
  const ctx = canvas.getContext('2d')!;
  rows.forEach((row, i) => ctx.drawImage(composeLook(residentLook(row, body), body), 0, i * LOOK_SHEET.h));
  const texture = scene.textures.addCanvas(ATLAS, canvas)!;
  rows.forEach((row, i) => {
    for (const frame of [...LOOK_STAND, ...LOOK_POSES]) {
      const spot = sheetSpot(frame);
      const f = body.frames[frame];
      texture.add(`${row.id}:${frame}`, 0, spot.x, i * LOOK_SHEET.h + spot.y, f.w, f.h);
    }
  });
}

const AROUND = [
  [0, 1], [1, 0], [-1, 0], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1],
] as const;

class Walker {
  readonly tag: string;
  image: Phaser.GameObjects.Image | null = null;
  shadow: Phaser.GameObjects.Image | null = null;
  /** 그림 한 장 안 이 주민 장 이름 앞머리(행인은 나올 때마다 겉모습에 따라 바뀐다) */
  fp: string;
  leg: ResidentLeg | null = null;
  /** 시작마을 야외 의자: 지금 일(leg)의 가는 곳을 바꿨으면 바꾸기 전 key. 다음 일은 바꾼 곳에서 떠난다(chairLeg) */
  chairKey = '';
  /** 지금 걸음의 길(첫 칸 = 떠나는 칸)과 그 길을 찾은 때의 key(일정·맵 버전) */
  path: Tile[] | null = null;
  pathKey = '';
  stepMs = STEP_MS;
  /** 일이 시작되고 걷기 시작하기까지(ms, 때를 맞춰 닿는 걸음) */
  delay = 0;
  /** 머무는 칸(막힘을 피한 칸)과 그 key */
  stay: Tile | null = null;
  stayKey = '';
  /** 1층 카페: 블록에 막힌 자리·서는 칸 대신 가는 곳(끝점 key → 바꾼 끝점, null이면 방문 끝). 블록이 바뀌면(version) 다시 고른다. */
  subs = new Map<string, Endpoint | null>();
  subsVersion = -1;
  // 그린 상태(바뀔 때만 고침)
  shown = false;
  frame = '';
  flip = false;
  back = false;
  alpha = 1;
  x = NaN;
  y = NaN;
  depthKey = '';
  posture: 'stand' | 'sit' = 'stand';
  /** 보는 월드 방향 */
  dir = { dx: 0, dy: 1 };
  /** 지금 칸(말 걸기 범위) */
  tile: Tile = { x: 0, y: 0 };
  /** 이 때까지 이 칸을 본다(말 걸면) */
  lookAt: Tile | null = null;
  lookUntil = 0;
  tagX = NaN;
  tagY = NaN;
  tagShown = true;
  /** 문으로 드나드는 중인 문 칸 key(문 여닫기) */
  door = '';
  /** 행인 말풍선이 떠 있는 끝 시각(장면 시각). 행인은 이름표가 없어 말할 때만 자리를 만든다. 0이면 없음 */
  talkUntil = 0;
  /** 바로 앞에 말한 줄들 */
  recent: string[] = [];
  /** 서 있을 때 다음에 보는 쪽을 바꿀 때(장면 시각, 0이면 아직 안 잡음) */
  turnAt = 0;
  /** 거쳐 가는 칸이 있는 길을 한 토막씩(한 프레임에 하나) 찾는 중: key, 거칠 칸들, 이어 붙인 길, 찾은 토막 수 */
  partKey = '';
  partPts: Tile[] = [];
  partPath: Tile[] = [];
  partSeg = 0;
  /** 지금 토막을 나눠 찾는 중 */
  finder: Generator<undefined, Tile[], void> | null = null;
  /** 대화창이 열린 동안 멈춘 칸(이 화면에서만). null이면 일정대로 */
  heldAt: Tile | null = null;
  /** 대화창을 닫은 뒤 돌아가는 걸음: 그 일(leg.start), 길(첫 칸 = 멈췄던 칸), 시작(장면 시각) */
  rejoin: { legStart: number; path: Tile[]; at: number } | null = null;

  /** 주민이면 spec, 행인·방문자면 그 맵(area)의 줄 번호 */
  constructor(
    readonly spec: ResidentSpec | null,
    readonly lane = -1,
    readonly area = 'plains',
  ) {
    this.tag = spec ? `res:${spec.id}` : `pas:${area}:${lane}`;
    this.fp = spec ? `${spec.id}:` : `${passerFrameId(0)}:`;
  }

  /** 이름표 이름(행인은 없음) */
  get name() {
    return this.spec ? residentName(this.spec) : null;
  }
}

/** 시작마을 서는 자리(광장·길·넓힌 땅). 열쇠는 주민 일정·행인과 같다(plaza:i, path:i, town:i) */
const VILLAGE_STAND_SPOTS: readonly { x: number; y: number; key: string }[] = [
  ...PLAZA_SPOTS.map((p, i) => ({ x: p.x, y: p.y, key: `plaza:${i}` })),
  ...PATH_SPOTS.map((p, i) => ({ x: p.x, y: p.y, key: `path:${i}` })),
  ...TOWN_SPOTS.map((p, i) => ({ x: p.x, y: p.y, key: `town:${i}` })),
];

export class ResidentCrew {
  private readonly walkers = RESIDENTS.map((spec) => new Walker(spec));
  /** 이 맵의 행인(시작마을)·익명 방문자(다른 맵) 줄. 맵을 옮길 때마다 새로 만든다 */
  private extras: Walker[] = [];
  /** 이 맵에 그리는 사람(주민과 행인·방문자) */
  private list: Walker[] = [];
  private readonly byTag = new Map<string, Walker>();
  private warmIdx = 0;
  private active = false;
  /** 주민을 그리는 맵(plains 또는 다른 맵 RoomMap) */
  private mapId: 'plains' | RoomMap | CityMap = 'plains';
  /** 길 찾기에 덧붙는 값(시작마을과 도시 맵: 가려지는 칸을 돌아간다) */
  private extraCost: ((x: number, y: number) => number) | undefined = hiddenCost;
  private hub: Tile = PLAINS_HUB;
  private version = -1;
  private reach: Uint8Array | null = null;
  /** 도시 맵: 닿는 칸을 여러 프레임에 나눠 세는 중 */
  private reaching: Generator<undefined, Uint8Array, void> | null = null;
  /** 주민이 드나드는 문 칸 key(x,y). 비어 있으면 문 여닫기 검사를 건너뛴다. */
  readonly doors = new Set<string>();
  /** 이번 맵 방문에 이미 인사한 주민 */
  private readonly greeted = new Set<string>();
  /** 이 맵 방문에서 인사를 주고받은 주민 쌍 */
  private readonly met = new Set<string>();
  /** 행인들이 바로 앞에 한 줄들(행인끼리 같은 줄을 잇따라 하지 않게, 제가 정한 6줄) */
  private passerRecent: string[] = [];
  /** 대화창에서 주민마다 바로 앞에 한 줄들(DIALOG_RECENT줄, 화면을 켜 둔 동안) */
  private readonly dialogRecent = new Map<string, string[]>();

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly tags: NameTags,
    private readonly world: () => World,
    /** 서버 시각(ms) */
    private readonly clock: () => number,
    /** 그 칸 통나무 자리에 누가(나, 다른 사람, 떠난 친구) 앉아 있는지 */
    private readonly seatBusy: (x: number, y: number) => boolean,
  ) {}

  /** 맵을 올린 뒤: 시작마을이나 주민이 가는 다른 맵이면 주민을 둔다(그림은 화면에 들 때 만든다). */
  show(mapId: string) {
    this.clear();
    const city = isCityMap(mapId);
    if (mapId !== 'plains' && !isRoomMap(mapId) && !city) return;
    this.mapId = mapId;
    this.hub = mapId === 'plains' ? PLAINS_HUB : city ? cityPlaces(mapId).hub : ROOM_DOORS[mapId].front;
    this.extraCost = mapId === 'plains' ? hiddenCost : city ? cityCost(mapId) : undefined;
    const lanes = mapId === 'plains' ? PASSER_LANES : city ? cityLanes(mapId, TOUCH) : visitorLanes(mapId);
    this.extras = Array.from({ length: lanes }, (_, lane) => new Walker(null, lane, mapId));
    this.list = [...this.walkers, ...this.extras];
    for (const w of this.list) this.byTag.set(w.tag, w);
    this.active = true;
    this.version = -1;
    ensureAtlas(this.scene);
  }

  clear() {
    this.active = false;
    this.reach = null;
    this.reaching = null;
    this.doors.clear();
    this.greeted.clear();
    this.met.clear();
    this.byTag.clear();
    for (const w of [...this.walkers, ...this.extras]) {
      w.partKey = '';
      w.finder = null;
      w.shadow?.destroy();
      w.shadow = null;
      if (w.image) w.image.destroy();
      this.tags.remove(w.tag);
      w.image = null;
      w.leg = null;
      w.path = null;
      w.pathKey = '';
      w.stay = null;
      w.stayKey = '';
      w.shown = false;
      w.frame = '';
      w.depthKey = '';
      w.x = w.y = NaN;
      w.tagX = w.tagY = NaN;
      w.tagShown = true;
      w.door = '';
      w.talkUntil = 0;
      w.lookAt = null;
      w.turnAt = 0;
      w.heldAt = null;
      w.rejoin = null;
    }
    this.extras = [];
    this.list = [];
  }

  /** 화면 회전(Q/E) 뒤: 자리·깊이·좌우를 다시 고른다. */
  relayout() {
    for (const w of this.list) {
      w.x = w.y = NaN;
      w.depthKey = '';
      w.frame = '';
    }
  }

  /** 누군가와 다니는 주민(resident_NN): 제 일정 자리에는 그리지 않는다. */
  out: ReadonlySet<string> = new Set();

  get all() {
    return this.active ? this.list.filter((w) => w.shown) : [];
  }

  /** 누군가와 다니는 중이라 제 자리에 보이지 않아도 찾는다. 이름을 아직 모르면 없다. */
  ofId(id: string) {
    return this.active ? this.list.find((w) => w.spec?.id === id && w.name !== null) : undefined;
  }

  /** 매 프레임: 일정을 칸으로 옮기고 보이는 주민만 그린다. */
  update(time: number, view: Phaser.Geom.Rectangle) {
    if (!this.active) return;
    const world = this.world();
    if (world.version !== this.version) {
      this.version = world.version;
      this.reach = null;
      this.reaching = null;
    }
    const now = this.clock();
    // 길 찾기는 한 프레임에 PATH_BUDGET_MS까지(적어도 한 토막)
    const pathStart = performance.now();
    let pathCount = 0;
    const pathOk = () => pathCount === 0 || performance.now() - pathStart < PATH_BUDGET_MS;
    this.doors.clear();
    if (isCityMap(this.mapId)) this.stepReach(world, pathStart);
    for (const w of this.list) {
      // 같이 다니러 나간 주민, 이름을 아직 받지 못했거나 쉬는 주민(DB)
      if (w.spec && (this.out.has(w.spec.id) || w.name === null)) {
        this.hide(w);
        continue;
      }
      if (w.heldAt) {
        this.drawHeld(w, time);
        continue;
      }
      if (!w.leg || now >= w.leg.end || now < w.leg.start) {
        // 도시 맵에 막 들어오면 아직 아무것도 셈하지 않았다. 한 프레임에 몰리지 않게 나머지는 다음 프레임에 셈한다.
        if (!w.leg && isCityMap(this.mapId) && performance.now() - pathStart > COLD_BUDGET_MS) continue;
        if (!w.spec && !this.passerWarm(w, now, pathStart)) {
          this.hide(w);
          continue;
        }
        // 지난 일의 가는 곳을 바꿔 두었으면(막힌 자리) 다음 일의 떠나는 곳도 같은 자리로 둔다(2026-12-12, 서 있던 곳에서 떠나게)
        const prevTo = w.leg?.to.key;
        const carry = prevTo !== undefined && w.subsVersion === this.version ? w.subs.get(prevTo) : undefined;
        w.leg = this.legOf(w, now);
        w.path = null;
        w.pathKey = '';
        w.subs.clear();
        if (carry && prevTo !== undefined && w.leg?.from?.key === prevTo) w.subs.set(prevTo, carry);
      }
      const leg = w.leg;
      if (w.rejoin && (!leg || w.rejoin.legStart !== leg.start)) w.rejoin = null;
      if (!leg) {
        this.hide(w);
        continue;
      }
      if (w.rejoin) {
        this.drawRejoin(w, leg, time, view);
        continue;
      }
      // 1층 카페: 블록에 막힌 자리는 다른 자리 → 서는 자리 → 문(방문 끝) 차례로 바꾼다(2026-12-12 안 B2).
      // 시작마을: 블록에 막힌 서는 자리는 건너뛰어 가까운 다른 서는 자리로 간다(2026-12-12 블록 놓기 허용).
      const from = !leg.from ? null : this.mapId === 'tower1' ? this.cafeEnd(w, leg.from, world) : this.mapId === 'plains' ? this.townEnd(w, leg.from, world) : leg.from;
      const to = this.mapId === 'tower1' ? this.cafeEnd(w, leg.to, world) : this.mapId === 'plains' ? this.townEnd(w, leg.to, world, from?.key) : leg.to;
      if (!to) {
        this.hide(w);
        continue;
      }
      const toIn = to.kind === 'spot' || to.kind === 'seat';
      const fromIn = from !== null && (from.kind === 'spot' || from.kind === 'seat');
      let elapsed = now - leg.start;
      // 걸음 시간 상한: 거쳐 가는 곳이 있는 걸음은 더 길게 걷는다(residentSchedule.ts 7, 행인은 그 일 길이까지)
      const walkCap = leg.via ? Math.max(STROLL_WALK_MS, leg.end - leg.start) : MAX_WALK_MS;
      const baseStep = leg.stepMs ?? STEP_MS;
      // 걸음이 없거나 끝났으면 머무는 자리(마을 밖이면 숨김)
      const done = leg.arriveAt !== undefined ? now >= leg.arriveAt : elapsed >= walkCap + baseStep;
      if (!from || from.key === to.key || done || (!toIn && !fromIn && !leg.through)) {
        if (toIn) this.drawStay(w, to, time, view);
        else this.hide(w);
        continue;
      }
      // 걸음: 길이 없으면 찾는다(한 프레임에 하나). 못 찾은 프레임에는 그대로 둔다.
      const key = `${leg.start}:${from.key}>${to.key}@${this.version}`;
      if (w.pathKey !== key) {
        // 거쳐 가는 칸(leg.via)이 있으면 토막마다 길을 찾아 잇는다. 길 찾기는 한 프레임에 한 토막이고, 다 찾기 전에는 그대로 둔다.
        if (w.partKey !== key) {
          w.partKey = key;
          w.partPts = [this.cellOf(from, world), ...(leg.via ?? []).map((v) => this.nearestReachable(v, world)), this.cellOf(to, world)];
          w.partPath = [w.partPts[0]];
          w.partSeg = 0;
          w.finder = null;
        }
        while (pathOk() && w.partSeg < w.partPts.length - 1) {
          pathCount++;
          w.finder ??= pathSteps(world, w.partPath[w.partPath.length - 1], w.partPts[w.partSeg + 1], undefined, this.extraCost);
          const { done, value } = w.finder.next();
          if (!done) continue;
          w.finder = null;
          w.partPath.push(...value);
          w.partSeg++;
        }
        if (w.partSeg < w.partPts.length - 1) {
          if (!w.shown) continue;
          if (w.image && w.frame.includes('walk')) this.setFrame(w, IDLE[w.back ? 'b' : 'f'][0]);
          continue;
        }
        w.path = w.partPath;
        const b = w.partPts[w.partPts.length - 1];
        // 문은 벽 칸이라 길이 문 앞 칸에서 끝난다: 마지막 한 걸음은 문 칸으로 걸어 들어가며 흐려진다(나올 때는 문 칸에서 시작).
        const last = w.path[w.path.length - 1];
        if (isDoor(to) && (last.x !== b.x || last.y !== b.y)) w.path.push(b);
        w.pathKey = key;
        const steps = w.path.length - 1;
        w.stepMs = steps > 0 ? Math.min(baseStep, walkCap / steps, Math.max(50, (leg.end - leg.start - ARRIVE_SPARE_MS) / steps)) : baseStep;
        w.delay = 0;
        // 때를 맞춰 닿아야 하는 걸음: 그만큼 늦게 떠나거나(그동안 있던 자리에), 지나가기만 하는 맵이면 천천히 걷는다.
        if (leg.arriveAt !== undefined && steps > 0) {
          const span = leg.arriveAt - leg.start;
          w.stepMs = Math.min(leg.stretch ? STRETCH_STEP_MS : baseStep, span / steps);
          w.delay = Math.max(0, span - steps * w.stepMs);
        }
      }
      elapsed -= w.delay;
      if (elapsed < 0) {
        if (fromIn) this.drawStay(w, from, time, view);
        else this.hide(w);
        continue;
      }
      const path = w.path!;
      const steps = path.length - 1;
      const i = Math.floor(elapsed / w.stepMs);
      if (i >= steps) {
        if (!toIn) this.hide(w);
        else this.drawStay(w, to, time, view);
        continue;
      }
      const t = (elapsed - i * w.stepMs) / w.stepMs;
      const p = path[i];
      const q = path[i + 1];
      let alpha = 1;
      if (!fromIn && i === 0) alpha = t;
      if (!toIn && i === steps - 1) alpha = 1 - t;
      if ((i <= 1 && isDoor(from)) || (i >= steps - 2 && isDoor(to))) {
        const d = isDoor(from) && i <= 1 ? this.doorCell(from) : isDoor(to) ? this.doorCell(to) : undefined;
        if (d) this.doors.add(`${d.x},${d.y}`);
      }
      w.tile = t < 0.5 ? p : q;
      w.dir = { dx: Math.sign(q.x - p.x), dy: Math.sign(q.y - p.y) };
      const gx = p.x + (q.x - p.x) * t;
      const gy = p.y + (q.y - p.y) * t;
      const at = gridToWorld(gx + 0.5, gy + 0.5);
      if (world.map.hill) at.y -= world.walkLift(p.x, p.y, q.x, q.y, t);
      if (!this.inView(at.x, at.y, view)) {
        this.cull(w);
        continue;
      }
      if (!this.ensureImage(w)) continue;
      this.showImage(w);
      this.stand(w);
      this.face(w);
      const side = w.back ? 'b' : 'f';
      this.setFrame(w, WALK[side][(i % 2) * 2 + (t >= 0.5 ? 1 : 0)]);
      this.setAlpha(w, alpha);
      this.move(w, Math.round(at.x), Math.round(at.y));
      const depthKey = `${i}:${p.x},${p.y}`;
      if (w.depthKey !== depthKey) {
        w.depthKey = depthKey;
        keepDepth(w.image!, this.walkDepth(p, q));
      }
    }
    if (performance.now() - pathStart < PATH_BUDGET_MS) this.warm(now);
  }

  /** 행인 w의 지금 칸이 셈해져 있으면 true. 아니면 이 프레임 COLD_BUDGET_MS(t0부터)까지 한 칸씩 셈한다. */
  private passerWarm(w: Walker, now: number, t0: number) {
    if (passerReady(w.lane, now, w.area)) return true;
    while (performance.now() - t0 < COLD_BUDGET_MS) {
      if (!warmPasser(w.lane, now, w.area)) return true;
    }
    return passerReady(w.lane, now, w.area);
  }

  /** 다음 사람 하나의 WARM_AHEAD_MS 뒤 일정을 미리 셈한다(결과는 일정 쪽 캐시에 남는다). 행인은 한 칸씩(warmPasser) */
  private warm(now: number) {
    if (!this.list.length) return;
    const w = this.list[this.warmIdx % this.list.length];
    const ahead = now + WARM_AHEAD_MS;
    if (!w.spec) {
      // 그 줄이 다 셈해질 때까지 이 줄에 머문다(한 프레임에 한 칸)
      if (isCityMap(w.area)) cityPasserLeg(w.area, w.lane, ahead);
      if (!warmPasser(w.lane, ahead, w.area)) this.warmIdx++;
      return;
    }
    this.warmIdx++;
    this.residentLegOf(w.spec.id, ahead);
  }

  /** 지금 일: 주민은 그 맵 일정, 행인은 줄 일정(겉모습이 바뀌면 장을 다시 고르게 한다) */
  private legOf(w: Walker, now: number): ResidentLeg | null {
    if (!w.spec) {
      const leg = isCityMap(w.area) ? cityPasserLeg(w.area, w.lane, now) : passerLeg(w.lane, now, w.area);
      const fp = leg.look >= 0 ? `${passerFrameId(leg.look)}:` : w.fp;
      if (fp !== w.fp) {
        w.fp = fp;
        w.frame = '';
        w.lookAt = null;
        w.recent = [];
      }
      return this.chairLeg(w, leg);
    }
    return this.chairLeg(w, this.residentLegOf(w.spec.id, now));
  }

  private residentLegOf(id: string, ms: number): ResidentLeg | null {
    if (this.mapId === 'plains') return residentLeg(id, ms);
    return isCityMap(this.mapId) ? residentCityLeg(id, this.mapId, ms) : residentRoomLeg(id, this.mapId, ms);
  }

  /** 칸 p → q로 걷는 동안의 깊이. 높낮이가 있는 맵은 플레이어와 같은 셈(avatar.ts)이다 */
  private walkDepth(p: Tile, q: Tile) {
    return (this.world().map.hill ? Math.max(depthOf(p.x, p.y), depthOf(q.x, q.y)) : stepDepth(p.x, p.y, q.x, q.y)) + 1;
  }

  /**
   * 시작마을 야외 의자(2026-12-12 TZ2, townPlan.ts TOWN_CHAIRS): 일이 바뀔 때 가는 의자에 누가 앉아 있거나 앉으러 가는 칸에 닿지 못하면
   * 가장 가까운 다른 빈 의자로 바꾸고, 빈 의자가 없으면 그 의자 옆 칸에 선다(drawStay). 1층 카페(cafe.ts)와 같은 차례이되 마을 가운데에서 사라지지 않게
   * 떠나기 대신 서 있는다(제가 정한 것). 다른 사람이 가는 의자는 고르지 않고, 다음 일은 바꾼 의자에서 떠난다. 벤치·그루터기는 예전 그대로다.
   */
  private chairLeg(w: Walker, leg: ResidentLeg | null): ResidentLeg | null {
    const prev = w.leg;
    const prevKey = w.chairKey;
    w.chairKey = '';
    if (!leg || this.mapId !== 'plains') return leg;
    let { from, to } = leg;
    if (from && prev && prevKey && from.key === prevKey) from = prev.to;
    const seats = PROP_SEATS.plains ?? [];
    if (to.kind === 'seat' && seats[to.seat]?.from) {
      const world = this.world();
      const ok = (i: number) => {
        const seat = seats[i];
        if (!seat?.from || this.seatBusy(seat.x, seat.y) || world.isOccupied(seat.x, seat.y)) return false;
        return this.reachable(seat.from.x, seat.from.y, world);
      };
      const target = to.seat;
      if (!ok(target)) {
        const used = new Set<string>();
        for (const o of this.list) if (o !== w && o.leg) used.add(o.leg.to.key);
        const at = seats[target];
        let best = -1;
        let bestD = Infinity;
        seats.forEach((seat, i) => {
          if (i === target || used.has(`seat:${i}`) || !ok(i)) return;
          const d = Math.hypot(seat.x - at.x, seat.y - at.y);
          if (d < bestD) {
            bestD = d;
            best = i;
          }
        });
        if (best >= 0) {
          w.chairKey = to.key;
          to = { kind: 'seat', seat: best, key: `seat:${best}` };
        }
      }
    }
    return from === leg.from && to === leg.to ? leg : { ...leg, from, to };
  }

  /** 머무는 자리에 그린다(서기, 그루터기·통나무면 앉기). */
  private drawStay(w: Walker, to: Endpoint, time: number, view: Phaser.Geom.Rectangle) {
    const world = this.world();
    const stayKey = `${to.key}@${this.version}`;
    if (w.stayKey !== stayKey) {
      w.stayKey = stayKey;
      w.stay = this.cellOf(to, world);
      w.depthKey = '';
    }
    const cell = w.stay!;
    w.tile = cell;
    const seat = to.kind === 'seat' ? this.seatOf(to.seat) : undefined;
    // 자리 칸에 블록이 있거나 자리 옆까지 못 갔으면(닿는 칸이 멀리) 서 있는다.
    const sitting = !!seat && !this.seatBusy(seat.x, seat.y) && !world.isOccupied(seat.x, seat.y) && Math.max(Math.abs(cell.x - seat.x), Math.abs(cell.y - seat.y)) <= 1;
    let x: number;
    let y: number;
    if (sitting && seat) {
      const c = gridToWorld(seat.cx, seat.cy);
      x = Math.round(c.x + seat.dx);
      y = Math.round(c.y + seat.dy - seat.z - (world.map.hill ? world.groundLift(seat.x, seat.y) : 0));
      w.tile = { x: seat.x, y: seat.y };
    } else {
      const at = gridToWorld(cell.x + 0.5, cell.y + 0.5);
      x = Math.round(at.x);
      y = Math.round(at.y - (world.map.hill ? world.walkLift(cell.x, cell.y, cell.x, cell.y, 1) : 0));
    }
    if (!this.inView(x, y, view)) {
      this.cull(w);
      return;
    }
    if (!this.ensureImage(w)) return;
    this.showImage(w);
    this.setAlpha(w, 1);
    if (sitting && seat) {
      const face = seatFace(seat, viewTurn());
      const back = face === 'NW' || face === 'NE';
      const flip = face === 'SE' || face === 'NE';
      const pose: LookPose = back ? 'sitBack' : 'sit';
      if (w.posture !== 'sit' || w.frame !== pose || w.flip !== flip) {
        const { w: fw, h, ax, ay } = lookBody().frames[pose];
        w.posture = 'sit';
        w.shadow?.setVisible(false);
        w.frame = pose;
        w.flip = flip;
        w.image!.setFrame(w.fp + pose).setOrigin((flip ? fw - ax : ax) / fw, ay / h).setFlipX(flip);
      }
      this.move(w, x, y);
      const depthKey = `sit:${seat.x},${seat.y}`;
      if (w.depthKey !== depthKey) {
        w.depthKey = depthKey;
        keepDepth(w.image!, propSeatDepth(this.mapId, seat.x, seat.y, back));
      }
      return;
    }
    this.stand(w);
    if (w.lookAt && time < w.lookUntil) {
      w.dir = { dx: Math.sign(w.lookAt.x - cell.x), dy: Math.sign(w.lookAt.y - cell.y) };
    } else {
      if (w.lookAt) w.lookAt = null;
      // 구경하는 행인은 보는 것 쪽을 본다(기획 A-3)
      const faceTo = w.spec ? undefined : (w.leg as PasserLeg | null)?.faceTo;
      if (faceTo) w.dir = { dx: Math.sign(faceTo.x - cell.x), dy: Math.sign(faceTo.y - cell.y) };
      // 가끔 보는 쪽을 바꾼다(각자 화면에서만). 행인은 15~40초마다(기획 A-2)
      const [lo, hi] = w.spec ? NPC_TUNING.residentTurnMs : NPC_TUNING.passerTurnMs;
      if (faceTo) {
        // 구경 중에는 돌지 않는다
      } else if (!w.turnAt) w.turnAt = time + lo + Math.random() * (hi - lo);
      else if (time >= w.turnAt) {
        w.turnAt = time + lo + Math.random() * (hi - lo);
        // 둘레(3칸 안)에 선 사람이 있으면 대개 그쪽을 본다(모여 서서 마주 봄).
        const mate = Math.random() * 100 < NPC_TUNING.residentFacePct ? this.nearest(w, cell) : null;
        if (mate) w.dir = { dx: Math.sign(mate.tile.x - cell.x), dy: Math.sign(mate.tile.y - cell.y) };
        else {
          const options = TURN_DIRS.filter((d) => d.dx !== w.dir.dx || d.dy !== w.dir.dy);
          w.dir = { ...options[Math.floor(Math.random() * options.length)] };
        }
      }
    }
    this.face(w);
    this.setFrame(w, IDLE[w.back ? 'b' : 'f'][Math.floor(time / IDLE_FRAME_MS) % 2]);
    this.move(w, x, y);
    const depthKey = `stand:${cell.x},${cell.y}`;
    if (w.depthKey !== depthKey) {
      w.depthKey = depthKey;
      keepDepth(w.image!, depthOf(cell.x, cell.y) + 1);
    }
  }

  /** 이름표: 보이는 주민만, 자리가 바뀔 때만 쓴다. 행인은 말풍선이 떠 있는 동안만 자리를 쓰고 끝나면 지운다. */
  placeTags(view: { x: number; y: number }, zoom: number) {
    if (!this.active) return;
    const time = this.scene.time.now;
    for (const w of this.list) {
      if (!w.spec) {
        if (!w.talkUntil) continue;
        if (time >= w.talkUntil) {
          w.talkUntil = 0;
          this.tags.remove(w.tag);
          continue;
        }
      }
      const visible = w.shown && w.image !== null && w.alpha > 0.5;
      if (visible !== w.tagShown) {
        w.tagShown = visible;
        this.tags.setHidden(w.tag, !visible);
      }
      if (!visible) continue;
      const image = w.image!;
      // 앉은 자세는 머리가 낮다(회전 직후 장을 다시 고르기 전에는 선 높이).
      const sat = w.posture === 'sit' ? lookBody().frames[w.frame as LookPose] : undefined;
      const lift = sat ? HEAD_HEIGHT - FOOT_Y + sat.ay : HEAD_HEIGHT;
      const x = Math.round((image.x - view.x) * zoom);
      const y = Math.round((image.y - lift - view.y) * zoom);
      if (x === w.tagX && y === w.tagY) continue;
      w.tagX = x;
      w.tagY = y;
      this.tags.place(w.tag, x, y);
    }
  }

  /** 화면 점이 주민 그림 위면 그 주민(앞에 그린 쪽) */
  hit(wx: number, wy: number): Walker | undefined {
    if (!this.active) return undefined;
    let best: Walker | undefined;
    for (const w of this.list) {
      const image = w.image;
      if (!w.shown || !image || w.alpha < 0.5) continue;
      const top = image.y - image.displayOriginY;
      if (wx < image.x - BODY_W / 2 || wx >= image.x + BODY_W / 2 || wy < top || wy > top + image.height) continue;
      if (!best || image.depth > best.image!.depth) best = w;
    }
    return best;
  }

  /** 범위 안에서 말 걸 주민: 가까운 쪽, 같으면 보는 쪽 */
  pick(me: Tile, facing: { dx: number; dy: number }): Walker | undefined {
    let best: Walker | undefined;
    let bestDist = Infinity;
    let bestAim = -Infinity;
    for (const w of this.all) {
      if (w.alpha < 0.5 || !this.inRange(w, me)) continue;
      const dx = w.tile.x - me.x;
      const dy = w.tile.y - me.y;
      const dist = Math.hypot(dx, dy);
      const aim = dist ? (dx * facing.dx + dy * facing.dy) / dist : 0;
      if (dist < bestDist - 1e-9 || (Math.abs(dist - bestDist) <= 1e-9 && aim > bestAim)) {
        best = w;
        bestDist = dist;
        bestAim = aim;
      }
    }
    return best;
  }

  inRange(w: Walker, me: Tile) {
    return Math.max(Math.abs(w.tile.x - me.x), Math.abs(w.tile.y - me.y)) <= NPC_TALK_RANGE;
  }

  /** 지금 칸(눌렀을 때 걸어갈 곳) */
  tileOf(w: Walker): Tile {
    return w.tile;
  }

  /** 대화창을 연다(3단계): 이 화면에서 그 자리에 멈추고 나를 본다. 앉아 있으면 앉은 채로 둔다. */
  hold(w: Walker, me: Tile, time: number) {
    // 누군가와 다니는 중이면 제 자리에 세울 모습이 없다.
    if (w.spec && this.out.has(w.spec.id)) return;
    w.heldAt = { ...w.tile };
    w.rejoin = null;
    w.lookAt = { x: me.x, y: me.y };
    w.lookUntil = Infinity;
    this.drawHeld(w, time);
  }

  /** 대화창을 닫았다: 멈췄던 칸에서 지금 일의 자리(걸음이면 그 끝)까지 조금 빨리 걸어간다. */
  release(w: Walker, time: number) {
    const from = w.heldAt;
    w.heldAt = null;
    w.lookAt = null;
    w.lookUntil = 0;
    if (!from || !this.active || !this.list.includes(w)) return;
    // 멈춘 동안 일이 바뀌었으면 지금 일로(그 일의 걸음 대신 멈췄던 칸에서 걷는다)
    const now = this.clock();
    if (!w.leg || now >= w.leg.end || now < w.leg.start) {
      w.leg = this.legOf(w, now);
      w.path = null;
      w.pathKey = '';
    }
    const leg = w.leg;
    if (!leg) return;
    const world = this.world();
    const goal = this.cellOf(leg.to, world);
    // 앉아 있던 칸(그루터기·통나무)은 걸을 수 없어 옆 칸에서 걷기 시작한다.
    const start = this.reachable(from.x, from.y, world) ? from : this.nearestReachable(from, world);
    const path = [start, ...findPath(world, start, goal, undefined, this.extraCost)];
    const last = path[path.length - 1];
    if (isDoor(leg.to) && (last.x !== goal.x || last.y !== goal.y)) path.push(goal);
    w.rejoin = { legStart: leg.start, path, at: time };
    w.depthKey = '';
  }

  /**
   * 대화창 본문(3단계, residentLines.ts residentDialogLine). points는 이번 이야기 뒤 친밀도(모르면 null), first는 계정 첫 만남.
   * 그 주민 대화창 바로 앞 5줄과 말풍선 바로 앞 줄들은 다시 고르지 않는다.
   */
  dialog(w: Walker, points: number | null, first: boolean): string[] {
    if (!w.spec) return [GREETING];
    const id = w.spec.id;
    const said = this.dialogRecent.get(id) ?? [];
    const lines = residentDialogLine(id, points, first, this.context(w), [...said, ...w.recent]);
    this.dialogRecent.set(id, [...said, lines[0]].slice(-DIALOG_RECENT));
    if (!isGreeting(lines[0])) w.recent = [...w.recent, lines[0]].slice(-RECENT_LINES);
    return lines;
  }

  /** 멈춘 동안: 자리는 그대로, 나를 보고 숨쉬기(앉아 있으면 그대로) */
  private drawHeld(w: Walker, time: number) {
    if (!w.image || !w.shown || !w.heldAt) return;
    this.setAlpha(w, 1);
    if (w.posture === 'sit') return;
    this.stand(w);
    if (w.lookAt) {
      const dx = Math.sign(w.lookAt.x - w.heldAt.x);
      const dy = Math.sign(w.lookAt.y - w.heldAt.y);
      if (dx || dy) w.dir = { dx, dy };
    }
    this.face(w);
    this.setFrame(w, IDLE[w.back ? 'b' : 'f'][Math.floor(time / IDLE_FRAME_MS) % 2]);
  }

  /** 대화창 뒤 돌아가는 걸음. 다 걸으면 그 일이 끝날 때까지 그 자리(문이면 숨김) */
  private drawRejoin(w: Walker, leg: ResidentLeg, time: number, view: Phaser.Geom.Rectangle) {
    const { path, at } = w.rejoin!;
    const steps = path.length - 1;
    const elapsed = Math.max(0, time - at);
    const i = Math.floor(elapsed / REJOIN_STEP_MS);
    const toIn = leg.to.kind === 'spot' || leg.to.kind === 'seat';
    if (i >= steps) {
      if (toIn) this.drawStay(w, leg.to, time, view);
      else this.hide(w);
      return;
    }
    const t = (elapsed - i * REJOIN_STEP_MS) / REJOIN_STEP_MS;
    const p = path[i];
    const q = path[i + 1];
    w.tile = t < 0.5 ? p : q;
    w.dir = { dx: Math.sign(q.x - p.x), dy: Math.sign(q.y - p.y) };
    const at2 = gridToWorld(p.x + (q.x - p.x) * t + 0.5, p.y + (q.y - p.y) * t + 0.5);
    const world = this.world();
    if (world.map.hill) at2.y -= world.walkLift(p.x, p.y, q.x, q.y, t);
    if (!this.inView(at2.x, at2.y, view)) {
      this.cull(w);
      return;
    }
    if (!this.ensureImage(w)) return;
    this.showImage(w);
    this.stand(w);
    this.face(w);
    const side = w.back ? 'b' : 'f';
    this.setFrame(w, WALK[side][(i % 2) * 2 + (t >= 0.5 ? 1 : 0)]);
    this.setAlpha(w, !toIn && i === steps - 1 ? 1 - t : 1);
    this.move(w, Math.round(at2.x), Math.round(at2.y));
    const depthKey = `re${i}:${p.x},${p.y}`;
    if (w.depthKey !== depthKey) {
      w.depthKey = depthKey;
      keepDepth(w.image!, this.walkDepth(p, q));
    }
  }

  /**
   * 말을 건다: 서 있으면 나를 돌아보고 머리 위에 한 줄. 주민은 이번 맵 방문에 처음이면 '안녕하세요.', 다음부터 그 주민 대사, 행인은 늘 '안녕하세요.'.
   * 말풍선 시간(ms)을 돌려준다(CrowdChatter가 셈).
   */
  greet(w: Walker, me: Tile, time: number): number {
    w.lookAt = { x: me.x, y: me.y };
    w.lookUntil = time + LOOK_BACK_MS;
    // 이 맵 방문에서 처음이면 인사(주민은 그 주민 첫 인사), 그다음부터 그 사람 줄(행인은 나올 때마다 처음부터)
    const key = w.spec ? w.spec.id : `${w.tag}|${w.fp}`;
    const first = !this.greeted.has(key);
    this.greeted.add(key);
    const hello = w.spec ? residentGreeting(w.spec.id) : GREETING;
    let text = hello;
    if (!first) text = (w.spec ? residentLine(w.spec.id, 'talk', this.context(w), w.recent) : passerLine(this.context(w), this.passerRecent, 'talk')) ?? hello;
    return this.say(w, text, time);
  }

  /** 화면에 보이는 주민·행인(먼저 말 걸기 차례) */
  speakers(): Walker[] {
    return this.active ? this.list.filter((w) => w.shown && w.image !== null && w.alpha >= 0.5 && !w.heldAt) : [];
  }

  /**
   * 먼저 한 줄(혼잣말). 그때 맞는 줄이 없으면 false, 말했으면 말풍선 시간(ms).
   * 서 있는 주민 곁(meetTiles칸 안)에 이 맵 방문에서 아직 인사하지 않은 주민이 서 있으면 첫 인사를 하고, 그 주민이 받아 인사한다(reply, 제가 정한 것).
   */
  chatter(w: Walker): CrowdSay {
    const time = this.scene.time.now;
    if (w.spec && NPC_TUNING.meetTiles > 0 && !w.frame.includes('walk')) {
      const mate = this.meetMate(w);
      if (mate?.spec) {
        this.met.add([w.spec.id, mate.spec.id].sort().join('|'));
        const ms = this.say(w, residentGreeting(w.spec.id), time);
        this.faceEach(w, mate, time, ms + 5000);
        const reply: CrowdSpeaker = {
          key: mate.tag,
          x: mate.x,
          y: mate.y,
          say: () => (mate.shown ? this.say(mate, residentGreeting(mate.spec!.id), this.scene.time.now) : false),
        };
        return { ms, reply };
      }
    }
    const c = this.context(w);
    const text = w.spec ? residentLine(w.spec.id, 'chatter', c, w.recent) : passerLine(c, this.passerRecent);
    return text ? this.say(w, text, time) : false;
  }

  /** 곁(meetTiles칸 안)에 서 있고 이 맵 방문에서 아직 인사를 주고받지 않은 주민 */
  private meetMate(w: Walker): Walker | null {
    for (const o of this.list) {
      if (o === w || !o.spec || !o.shown || o.alpha < 0.5 || o.frame.includes('walk') || o.heldAt) continue;
      if (Math.max(Math.abs(o.tile.x - w.tile.x), Math.abs(o.tile.y - w.tile.y)) > NPC_TUNING.meetTiles) continue;
      if (this.met.has([w.spec!.id, o.spec.id].sort().join('|'))) continue;
      return o;
    }
    return null;
  }

  /** 둘이 서로 본다(ms 동안) */
  private faceEach(a: Walker, b: Walker, time: number, ms: number) {
    a.lookAt = { ...b.tile };
    a.lookUntil = time + ms;
    b.lookAt = { ...a.tile };
    b.lookUntil = time + ms;
  }

  /** 칸 cell 둘레 3칸 안에 서 있는 가장 가까운 사람(주민·행인) */
  private nearest(w: Walker, cell: Tile): Walker | null {
    let best: Walker | null = null;
    let bestD = NEAR_TILES + 1;
    for (const o of this.list) {
      if (o === w || !o.shown || o.alpha < 0.5 || o.frame.includes('walk')) continue;
      const d = Math.max(Math.abs(o.tile.x - cell.x), Math.abs(o.tile.y - cell.y));
      if (d > 0 && d < bestD) {
        bestD = d;
        best = o;
      }
    }
    return best;
  }

  /** 머리 위 말풍선(행인은 이때만 이름 없는 말풍선 자리를 만든다) */
  private say(w: Walker, text: string, time: number) {
    const ms = npcBubbleMs(text);
    this.bubble(w, text, ms, time);
    if (!isGreeting(text)) {
      if (w.spec) w.recent = [...w.recent, text].slice(-RECENT_LINES);
      else this.passerRecent = [...this.passerRecent, text].slice(-PASSER_RECENT);
    }
    return ms;
  }

  private bubble(w: Walker, text: string, ms: number, time: number) {
    if (!w.spec) {
      if (!w.talkUntil) {
        this.tags.add(w.tag, '', 'npc');
        this.tags.setLabel(w.tag);
        w.tagShown = true;
        w.tagX = w.tagY = NaN;
      }
      w.talkUntil = Math.max(w.talkUntil, time + ms);
    }
    this.tags.say(w.tag, text, ms);
  }

  /** 대사 조건을 볼 그때 상황(말할 때만 만든다) */
  private context(w: Walker): LineContext {
    const now = this.clock();
    const kst = new Date(now + 9 * 3600_000);
    const hour = kstHour(now);
    const walking = w.frame.includes('walk');
    const sitting = w.posture === 'sit';
    let arrivedPlaza = false;
    const leg = w.leg;
    if (!walking && !sitting && leg && leg.to.key.startsWith('plaza:') && leg.from && leg.from.key !== leg.to.key) {
      const steps = w.path ? w.path.length - 1 : 0;
      arrivedPlaza = now - (leg.start + steps * w.stepMs) < ARRIVED_MS;
    }
    let freeSeatNear = false;
    for (const seat of PROP_SEATS[this.mapId] ?? []) {
      if (Math.max(Math.abs(seat.x - w.tile.x), Math.abs(seat.y - w.tile.y)) > SEAT_NEAR) continue;
      if (sitting && seat.x === w.tile.x && seat.y === w.tile.y) continue;
      if (this.seatBusy(seat.x, seat.y)) continue;
      if (this.list.some((o) => o.shown && o.posture === 'sit' && o.tile.x === seat.x && o.tile.y === seat.y)) continue;
      freeSeatNear = true;
      break;
    }
    const shop = PLACE_DOORS.mart?.front;
    const nearShop = !!shop && Math.max(Math.abs(shop.x - w.tile.x), Math.abs(shop.y - w.tile.y)) <= SHOP_NEAR;
    let othersSeen = 0;
    for (const o of this.list) if (o !== w && o.shown && o.alpha >= 0.5) othersSeen++;
    return {
      map: this.mapId,
      hour,
      month: kst.getUTCMonth() + 1,
      day: kst.getUTCDate(),
      walking,
      sitting,
      freeSeatNear,
      arrivedPlaza,
      nearShop,
      lampsOn: phaseOf(hour) !== 'morning',
      snowing: SNOW && snowOn(),
      othersSeen,
      inPlaza: this.mapId === 'plains' && w.tile.x >= PLAZA_BOX.x0 && w.tile.x <= PLAZA_BOX.x1 && w.tile.y >= PLAZA_BOX.y0 && w.tile.y <= PLAZA_BOX.y1,
    };
  }

  /** 지금 일에 붙은 다인 대화(주민 장면, 무리 앞사람 장면). 그리지 않는 사람 것도 낸다(턴마다 보일 때만 띄움) */
  sceneRuns(): SceneRun[] {
    const out: SceneRun[] = [];
    if (!this.active) return out;
    for (const w of this.list) {
      const leg = w.leg as PasserLeg | null;
      if (!leg) continue;
      if (leg.scene) out.push(leg.scene);
      if (leg.scenes) out.push(...leg.scenes);
    }
    return out;
  }

  /** 장면에서 말할 사람: 그 tag의 주민·행인이 화면에 보이면 */
  sceneActor(tag: string): SceneActor | null {
    const w = this.byTag.get(tag);
    if (!w || !w.shown || !w.image || w.alpha < 0.5 || w.heldAt) return null;
    return {
      key: w.tag,
      x: w.x,
      y: w.y,
      tile: w.tile,
      say: (text, ms, look) => {
        const time = this.scene.time.now;
        if (look) {
          w.lookAt = { x: look.x, y: look.y };
          w.lookUntil = time + ms + 1000;
        }
        this.bubble(w, text, ms, time);
      },
    };
  }

  /** 주민이 지금 드나드는 문 칸인지(문 여닫기) */
  usesDoor(x: number, y: number) {
    return this.doors.size > 0 && this.doors.has(`${x},${y}`);
  }

  /** 확인용: 보이는 주민·행인 수와 걷는 수 */
  stats() {
    let shown = 0;
    let walking = 0;
    let passers = 0;
    let passersWalking = 0;
    for (const w of this.list) {
      if (!w.shown) continue;
      const walk = w.frame.includes('walk');
      if (w.spec) {
        shown++;
        if (walk) walking++;
      } else {
        passers++;
        if (walk) passersWalking++;
      }
    }
    return { shown, walking, passers, passersWalking };
  }

  /** 그루터기·통나무 자리(시작마을, 캠프파이어 맵) */
  private seatOf(i: number): PropSeat | undefined {
    return PROP_SEATS[this.mapId]?.[i];
  }

  /** 문 칸: 시작마을은 그 건물 문, 도시 맵은 그 문, 다른 맵은 시작마을로 나가는 문(포탈) */
  private doorCell(end: Extract<Endpoint, { kind: 'door' | 'gate' }>): Tile | undefined {
    if (end.kind === 'gate') return { x: end.x, y: end.y };
    return this.mapId === 'plains' ? PLACE_DOORS[end.place]?.door : isCityMap(this.mapId) ? undefined : ROOM_DOORS[this.mapId].door;
  }

  /** 가는 곳의 칸. 자리가 막혔거나 닿을 수 없으면 가장 가까운 닿는 칸, 통나무 자리는 그 옆 칸, 문은 문 칸, 집은 가장자리 칸 */
  private cellOf(end: Endpoint, world: World): Tile {
    if (end.kind === 'door' || end.kind === 'gate') return this.doorCell(end) ?? this.hub;
    if (end.kind === 'home') return HOME_GATES[end.gate] ?? this.hub;
    if (end.kind === 'seat') {
      const seat = this.seatOf(end.seat);
      if (!seat) return this.nearestReachable(this.hub, world);
      if (seat.from && this.reachable(seat.from.x, seat.from.y, world)) return seat.from;
      for (const [dx, dy] of AROUND) {
        if (this.reachable(seat.x + dx, seat.y + dy, world)) return { x: seat.x + dx, y: seat.y + dy };
      }
      return this.nearestReachable({ x: seat.x, y: seat.y }, world);
    }
    return this.nearestReachable({ x: end.x, y: end.y }, world);
  }

  /**
   * 1층 카페 끝점 바꾸기(2026-12-12 안 B2 블록 규칙): 자리 칸에 블록이 있거나 앉으러 가는 칸에 닿지 못하는 자리, 막히거나 닿지 못하는 서는 칸은 쓰지 않는다.
   * 자리는 가까운 다른 빈 자리 → 서는 자리, 서는 칸은 다른 서는 칸으로 바꾸고, 갈 곳이 없으면 null(문으로 나가 방문을 끝낸 것으로 숨김).
   * 다른 사람이 가는 곳과 플레이어가 앉은 자리는 고르지 않는다. 블록이 바뀌면 다시 고르고, 길은 지금 블록으로 다시 찾는다(update의 pathKey).
   */
  private cafeEnd(w: Walker, end: Endpoint, world: World): Endpoint | null {
    if (end.kind !== 'seat' && end.kind !== 'spot') return end;
    if (w.subsVersion !== this.version) {
      w.subs.clear();
      w.subsVersion = this.version;
    }
    const known = w.subs.get(end.key);
    if (known !== undefined) return known;
    const seatOk = (i: number) => {
      const seat = this.seatOf(i);
      if (!seat || world.isOccupied(seat.x, seat.y) || this.seatBusy(seat.x, seat.y)) return false;
      if (seat.from && this.reachable(seat.from.x, seat.from.y, world)) return true;
      return AROUND.some(([dx, dy]) => this.reachable(seat.x + dx, seat.y + dy, world));
    };
    let out: Endpoint | null = null;
    if (end.kind === 'seat' ? seatOk(end.seat) : this.reachable(end.x, end.y, world)) out = end;
    else {
      const used = new Set<string>();
      for (const o of this.list) {
        if (o === w || !o.leg) continue;
        used.add(o.leg.to.key);
        for (const sub of o.subs.values()) if (sub) used.add(sub.key);
      }
      const at = end.kind === 'seat' ? this.seatOf(end.seat)! : end;
      const near = <T extends { x: number; y: number }>(list: T[]) => list.sort((a, b) => Math.hypot(a.x - at.x, a.y - at.y) - Math.hypot(b.x - at.x, b.y - at.y));
      if (end.kind === 'seat') {
        const seats = near((PROP_SEATS.tower1 ?? []).map((seat, i) => ({ x: seat.x, y: seat.y, i })));
        const free = seats.find(({ i }) => i !== end.seat && !used.has(`seat:${i}`) && seatOk(i));
        if (free) out = { kind: 'seat', seat: free.i, key: `seat:${free.i}` };
      }
      if (!out) {
        const spots = near(ROOM_SPOTS.tower1.map((p, i) => ({ x: p.x, y: p.y, i })));
        const free = spots.find(({ x, y, i }) => !used.has(`room:${i}`) && `room:${i}` !== end.key && this.reachable(x, y, world));
        if (free) out = { kind: 'spot', x: free.x, y: free.y, key: `room:${free.i}` };
      }
    }
    w.subs.set(end.key, out);
    return out;
  }

  /**
   * 시작마을 서는 자리 바꾸기(2026-12-12 사용자 "마을에는 … 모두 커스텀으로 블록노고 할 수 있도록한다", 서는 자리에도 블록을 놓는다).
   * 자리 칸에 바닥 타일·깔개가 아닌 블록이 있거나 닿지 못하면 그 자리를 건너뛰어, 다른 사람이 가지 않는 가장 가까운 빈 서는 자리로 간다.
   * 바꿀 곳이 없으면 그대로 두고 가장 가까운 닿는 칸에 선다(cellOf). 막히지 않은 자리는 칸 둘을 보는 것뿐이고, 바꾼 것은 블록이 바뀔 때까지 기억한다.
   * avoid(가는 곳을 바꿀 때 떠나는 자리)는 고르지 않는다: 떠난 자리로 되돌아가 제자리에 서 있지 않게.
   */
  private townEnd(w: Walker, end: Endpoint, world: World, avoid?: string): Endpoint {
    if (end.kind !== 'spot') return end;
    const free = (x: number, y: number) => world.isFlatStack(x, y) && this.reachable(x, y, world);
    if (free(end.x, end.y)) return end;
    if (w.subsVersion !== this.version) {
      w.subs.clear();
      w.subsVersion = this.version;
    }
    const known = w.subs.get(end.key);
    if (known) return known;
    const used = new Set<string>();
    for (const o of this.list) {
      if (o === w || !o.leg) continue;
      used.add(o.leg.to.key);
      for (const sub of o.subs.values()) if (sub) used.add(sub.key);
    }
    let best: (typeof VILLAGE_STAND_SPOTS)[number] | null = null;
    let bestD = Infinity;
    for (const p of VILLAGE_STAND_SPOTS) {
      if (p.key === end.key || p.key === avoid || used.has(p.key) || !free(p.x, p.y)) continue;
      const d = Math.hypot(p.x - end.x, p.y - end.y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    const out: Endpoint = best ? { kind: 'spot', x: best.x, y: best.y, key: best.key } : end;
    w.subs.set(end.key, out);
    return out;
  }

  /** 닿는 가장 가까운 칸. 시작마을은 기본 방향에서 가려지지 않는 칸을 먼저 본다(2칸 안, occlusion.ts) */
  private nearestReachable(at: Tile, world: World): Tile {
    const open = (x: number, y: number) => this.mapId !== 'plains' || !hiddenAt(x, y);
    if (this.reachable(at.x, at.y, world) && open(at.x, at.y)) return at;
    for (const strict of [true, false]) {
      for (let r = strict ? 0 : 1; r < (strict ? 3 : world.map.size); r++) {
        for (let dy = -r; dy <= r; dy++) {
          for (let dx = -r; dx <= r; dx++) {
            if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
            if (this.reachable(at.x + dx, at.y + dy, world) && (!strict || open(at.x + dx, at.y + dy))) return { x: at.x + dx, y: at.y + dy };
          }
        }
      }
    }
    return at;
  }

  /** 시작점(마을은 리스폰, 다른 맵은 문 앞)에서 걸어 닿는 칸(블록이 바뀌면 다시 셈) */
  private reachable(x: number, y: number, world: World) {
    const size = world.map.size;
    if (x < 0 || y < 0 || x >= size || y >= size) return false;
    // 도시 맵은 다 셀 때까지 걸을 수 있는 칸이면 닿는 칸으로 친다(서는 자리는 모두 닿는 칸에서 골랐다).
    if (!this.reach && isCityMap(this.mapId)) return world.isWalkable(x, y);
    if (!this.reach) {
      const steps = this.reachSteps(world);
      let step = steps.next();
      while (!step.done) step = steps.next();
      this.reach = step.value;
    }
    return this.reach[y * size + x] === 1;
  }

  /** 도시 맵의 닿는 칸 세기를 이 프레임 몫만큼 나아간다 */
  private stepReach(world: World, t0: number) {
    if (this.reach) return;
    this.reaching ??= this.reachSteps(world);
    do {
      const { done, value } = this.reaching.next();
      if (!done) continue;
      this.reach = value;
      this.reaching = null;
      return;
    } while (performance.now() - t0 < PATH_BUDGET_MS / 2);
  }

  private *reachSteps(world: World): Generator<undefined, Uint8Array, void> {
    const { size } = world.map;
    const reach = new Uint8Array(size * size);
    const queue = [this.hub.y * size + this.hub.x];
    reach[queue[0]] = 1;
    for (let qi = 0; qi < queue.length; qi++) {
      if (qi % 32 === 31) yield;
      const k = queue[qi];
      const cx = k % size;
      const cy = (k - cx) / size;
      for (const [dx, dy] of AROUND) {
        const nx = cx + dx;
        const ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= size || ny >= size) continue;
        const nk = ny * size + nx;
        if (reach[nk] || world.portalAt(nx, ny) || !world.canStep({ x: cx, y: cy }, dx, dy)) continue;
        reach[nk] = 1;
        queue.push(nk);
      }
    }
    return reach;
  }

  private inView(x: number, y: number, view: Phaser.Geom.Rectangle) {
    return x > view.x - VIEW_MARGIN && x < view.right + VIEW_MARGIN && y > view.y - VIEW_MARGIN && y < view.bottom + VIEW_MARGIN;
  }

  /** 그림이 없으면 만든다(처음 화면에 들 때). */
  private moonlit = false;

  setMoonlight(on: boolean) {
    this.moonlit = on;
    for (const w of this.list) if (w.image) {
      if (on) brightenBody(w.image);
      else w.image.setTintMode(Phaser.TintModes.MULTIPLY).clearTint();
    }
  }

  private ensureImage(w: Walker) {
    if (w.image) return true;
    if (this.mapId === 'plains' || isCityMap(this.mapId)) w.shadow = this.scene.add.image(0, 0, 'jump-shadow').setDepth(0.8);
    w.image = this.scene.add.image(0, 0, ATLAS, `${w.fp}f-idle0`).setOrigin(0.5, FOOT_Y / BODY_H);
    if (this.moonlit) brightenBody(w.image);
    w.frame = 'f-idle0';
    w.posture = 'stand';
    if (w.name !== null) this.tags.add(w.tag, w.name, 'npc');
    w.tagShown = true;
    w.tagX = w.tagY = NaN;
    return true;
  }

  private showImage(w: Walker) {
    if (w.shown) return;
    w.shown = true;
    w.image!.setVisible(true);
    w.shadow?.setVisible(w.posture === 'stand');
  }

  /** 화면 밖: 숨긴다(그림은 둔다). */
  private cull(w: Walker) {
    if (!w.shown) return;
    w.shown = false;
    w.image?.setVisible(false);
    w.shadow?.setVisible(false);
  }

  /** 마을에 없음 */
  private hide(w: Walker) {
    this.cull(w);
  }

  private stand(w: Walker) {
    if (w.posture === 'stand') return;
    w.shadow?.setVisible(w.shown);
    w.posture = 'stand';
    w.frame = '';
    w.image!.setOrigin(0.5, FOOT_Y / BODY_H);
  }

  /** 보는 월드 방향을 지금 화면 회전으로: 화면 오른쪽이면 뒤집고, 화면 위쪽이면 뒷모습 */
  private face(w: Walker) {
    const v = viewDir(w.dir.dx, w.dir.dy);
    const screenX = v.dx - v.dy;
    const screenY = v.dx + v.dy;
    const flip = screenX !== 0 ? screenX > 0 : w.flip;
    const back = screenY !== 0 ? screenY < 0 : w.back;
    w.back = back;
    if (flip !== w.flip) {
      w.flip = flip;
      w.image!.setFlipX(flip);
    }
  }

  private setFrame(w: Walker, frame: string) {
    if (w.frame === frame) return;
    w.frame = frame;
    w.image!.setFrame(w.fp + frame);
  }

  private setAlpha(w: Walker, alpha: number) {
    const a = Math.round(alpha * 10) / 10;
    if (a === w.alpha) return;
    w.alpha = a;
    w.image!.setAlpha(a);
    w.shadow?.setAlpha(a);
  }

  private move(w: Walker, x: number, y: number) {
    if (x === w.x && y === w.y) return;
    w.x = x;
    w.y = y;
    w.image!.setPosition(x, y);
    w.shadow?.setPosition(x, y);
  }
}

export type ResidentWalker = Walker;
