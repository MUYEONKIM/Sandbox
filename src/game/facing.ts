import { BLOCK_IDS, blockArt, rotatedBlock, type BlockId } from '../blocks';
import { viewTurn } from '../iso';

/**
 * 가구 방향 표(2026-12-05, Q/E 90도 화면 전환 0단계, 공유 노트 plan-rotate-1205.md 1.5·3.2).
 * 놓인 블록 id의 방향 번호(_1~_4)는 **월드 방향**이다. 화면을 돌리면 그 가구가 화면에서 보는 쪽이 바뀌므로, 그릴 때만 보이는 id를 고른다.
 * 서버 blocks 표와 R 돌리기 사슬은 그대로다.
 *
 * 월드 방향 번호(Facing): 0 앞이 +y(회전 0 화면 왼쪽 아래), 1 +x(오른쪽 아래), 2 −y(오른쪽 위, 뒷모습), 3 −x(왼쪽 위, 뒷모습).
 * - rd_·rd4_·rdx_·방 꾸미기 새 거리와 2방향 옛 가구: _1 +y, _2 +x, _3 −y, _4 −x(그리기 스크립트 iso.rotate 차례 [0, 3, 2, 1]).
 * - 4방향 옛 가구(f_, 12종, CLOCKWISE_FURNITURE): make-furniture.cjs가 왼쪽 → 뒤 왼쪽 → 뒤 오른쪽 → 오른쪽 차례라 _1 +y, _2 −x, _3 −y, _4 +x.
 * 화면을 r번 돌리면(iso.ts) 월드 방향 f는 화면 방향 (f − r) mod 4로 보인다.
 *
 * 그림이 없는 방향(2방향 가구의 뒷모습)은 분류마다 다르게 채운다(plan-rotate-1205-furniture.csv의 분류).
 * - flat(평면 깔개 41종): 같은 축 반대 방향 그림을 180도 돌려 그린다(납작해서 정확히 같다).
 * - sym(180도 대칭 46종): 같은 축 반대 방향 그림을 그대로 쓴다.
 * - back(앞뒤 있음): 뒷모습 그림이 없으면 같은 축 반대 방향(앞모습) 그림을 그대로 쓴다(제가 정한 임시). 차지한 칸 모양이 같은 그림은 이것뿐이다.
 *   뒷모습 그림이 들어오면 id를 <종류>_3(−y)·<종류>_4(−x)로 블록 목록과 R 사슬(_1 → _2 → _3 → _4)에 더하면 표가 저절로 쓴다(옛 가구 2방향도 같은 이름 규칙).
 *   2026-12-05 운영에 놓인 31종에 뒷모습을 더해 4방향(four)이 됐다(디자인 세션 16, 그림 furniture-back.png·room/room-decor-back.png). 나머지 47종은 아직 back이다.
 */
export type Facing = 0 | 1 | 2 | 3;
export type FacingClass = 'four' | 'flat' | 'sym' | 'back';

/** 4방향 옛 가구: 방향 번호가 시계 방향 차례인 것 */
const CLOCKWISE_FURNITURE: ReadonlySet<string> = new Set([
  'f_chair_wood',
  'f_chair_blue',
  'f_chair_red',
  'f_chair_white',
  'f_lamp_arc',
  'f_slippers_greyblue',
  'f_slippers_red',
  'f_slippers_white',
  'f_laptop',
  'f_cat_tower',
  'f_cat_roomba',
  'f_teddy',
]);

/** 평면 깔개(2방향): 180도 돌린 그림 = 그림을 180도 돌린 것 */
const FLAT_KINDS: ReadonlySet<string> = new Set(
  (
    'f_carpet_stripe f_carpet_plain f_carpet_big_white f_futon rd_rug_stripe rd_blanket rd_slippers rd_doormat rd_futon_yo rd_rug_runner rd_rug_persian ' +
    'rd_yoga_mat rd_mat_hwamunseok rd4_rug_shag_cream rd4_rug_plain_gray rd4_rug_plain_red rd4_rug_stripe_navy rd4_rug_stripe_rainbow rd4_rug_stripe_mono ' +
    'rd4_rug_stripe_mint rd4_rug_check_red_m rd4_rug_check_red_l rd4_rug_buffalo_red_l rd4_rug_tartan rd4_rug_diamond rd4_rug_zigzag rd4_rug_trellis ' +
    'rd4_rug_border rd4_rug_kilim rd4_rug_persian_red rd4_rug_persian_navy rd4_rug_oval_braid rd4_rug_oval_cream rd4_rug_cowhide rd4_rug_fur_white ' +
    'rd4_rug_fur_gray rd4_mat_coir rd4_mat_bath_stripe rd4_mat_kitchen rd4_mat_road rdx_rug_green_stripe'
  ).split(' '),
);

/** 180도 대칭(2방향): 반대 방향이 지금 그림과 같다 */
const SYM_KINDS: ReadonlySet<string> = new Set(
  (
    'f_table_s_glass f_table_s_white f_table_s_wood f_table_glass f_table_white f_table_wood f_table_round_glass f_table_round_wood f_box_parcel f_box ' +
    'f_blanket_blue f_blanket_lightblue f_blanket_purple f_blanket_red f_cushion f_cushion_floor_blue f_gift_big_red f_gift_mid_blue f_gift_blue f_gift_red ' +
    'rd_hammock rd_bench_wood rd_table_coffee rd_table_long rd_crib rd_table_pingpong rd_table_pool rd_firewood rd_string_bulbs rd_string_bulbs_off ' +
    'rd_bunting_pastel rd_garland_star rd4_table_oak_wide rd4_table_oak_low_wide rd4_table_glass_wide rd4_table_glass_low_wide rd4_table_white_wide ' +
    'rd4_table_white_low_wide rd4_table_walnut_wide rd4_table_walnut_low_wide rd4_table_oval rd4_table_oval_low rd4_remote_tray rdx_hang_tinsel ' +
    'rdx_hang_string_color rdx_hang_string_color_off'
  ).split(' '),
);

interface Kind {
  name: string;
  /** 월드 방향마다 그 id(그림이 없으면 null) */
  ids: (BlockId | null)[];
  cls: FacingClass;
}

const KIND_OF = new Map<BlockId, { kind: Kind; facing: Facing }>();
let built = false;

/** 방향 번호(_n)를 월드 방향으로 */
function facingFor(kind: string, n: number, count: number): Facing {
  if (count === 4 && CLOCKWISE_FURNITURE.has(kind)) return ([0, 3, 2, 1] as const)[n - 1];
  return (n - 1) as Facing;
}

/** 블록 목록에서 방향 묶음을 한 번 모은다(가구·장식품 그림만: room, furniture). 문·창문·커튼·놓는 벽은 축(x·y)으로 따로 다룬다. */
function build() {
  if (built) return;
  built = true;
  const groups = new Map<string, { id: BlockId; n: number }[]>();
  for (const id of BLOCK_IDS) {
    const kind = blockArt(id).kind;
    if (kind !== 'room' && kind !== 'furniture') continue;
    const m = /^(.*)_([1-4])$/.exec(id);
    // 방향 묶음은 R 돌리기 사슬에 든 것이다(번호로 끝나도 사슬이 없으면 한 방향).
    if (!m || !rotatedBlock(id)) continue;
    const list = groups.get(m[1]) ?? [];
    list.push({ id, n: Number(m[2]) });
    groups.set(m[1], list);
  }
  for (const [name, list] of groups) {
    const ids: (BlockId | null)[] = [null, null, null, null];
    for (const { id, n } of list) ids[facingFor(name, n, list.length)] = id;
    const cls: FacingClass = list.length >= 4 ? 'four' : FLAT_KINDS.has(name) ? 'flat' : SYM_KINDS.has(name) ? 'sym' : 'back';
    const kind = { name, ids, cls };
    ids.forEach((id, f) => {
      if (id) KIND_OF.set(id, { kind, facing: f as Facing });
    });
  }
}

/** 블록의 월드 방향. 방향 묶음이 아니면 null */
export function facingOf(id: BlockId): Facing | null {
  build();
  return KIND_OF.get(id)?.facing ?? null;
}

/** 화면 회전 r에서 그 블록을 그릴 그림: id와 180도 돌려 그릴지(평면 깔개). 회전 0이면 그대로다. */
export function shownBlock(id: BlockId, r = viewTurn()): { id: BlockId; turned: boolean } {
  if (!r) return { id, turned: false };
  build();
  const info = KIND_OF.get(id);
  if (!info) return { id, turned: false };
  const { kind, facing } = info;
  const view = (((facing - r) % 4) + 4) % 4;
  const exact = kind.ids[view];
  if (exact) return { id: exact, turned: false };
  // 그림이 없는 방향: 같은 축 반대 방향 그림(칸 모양이 같음). 평면 깔개만 180도 돌린다.
  const opposite = kind.ids[view ^ 2] ?? id;
  return { id: opposite, turned: kind.cls === 'flat' };
}

/**
 * 들고 있는 가구 id(화면 방향으로 본 것, 인벤토리·미리보기 그림)를 화면 회전 r에서 놓을 월드 id로 바꾼다(제가 정한 것: 미리보기에 보인 쪽을 보고 놓임).
 * 그 월드 방향 그림이 없는 2방향 가구는 같은 축 반대 방향으로 놓는다. 회전 0이면 그대로다.
 */
export function placedBlock(held: BlockId, r = viewTurn()): BlockId {
  if (!r) return held;
  build();
  const info = KIND_OF.get(held);
  if (!info) return held;
  const world = (info.facing + r) % 4;
  return info.kind.ids[world] ?? info.kind.ids[world ^ 2] ?? held;
}

/** 문·창문·커튼·놓는 벽의 축(x·y)을 화면 축으로: 90·270도에서 바뀐다. */
export function viewAxis<T extends 'x' | 'y' | 'none'>(axis: T, r = viewTurn()): T {
  if (r % 2 === 0 || axis === 'none') return axis;
  return (axis === 'x' ? 'y' : 'x') as T;
}

/**
 * 놓는 벽 이음 비트(+x 1, −x 2, +y 4, −y 8, partition.ts NEIGHBOR)를 화면 기준으로 돌린다.
 * 월드 +x는 회전 1에서 화면 +y, 회전 2에서 −x, 회전 3에서 −y다(iso.ts viewDir).
 */
export function viewMask(mask: number, r = viewTurn()): number {
  if (!r) return mask;
  // 비트 차례를 시계 반대 방향 순서(+x, +y, −x, −y)로 놓고 r칸 민다.
  const ring = [1, 4, 2, 8];
  let out = 0;
  ring.forEach((bit, i) => {
    if (mask & bit) out |= ring[(i + r) % 4];
  });
  return out;
}

/** 방향 묶음 표 전체(문서·점검용): 종류 이름, 분류, 월드 방향마다 id */
export function facingTable(): { name: string; cls: FacingClass; ids: (BlockId | null)[] }[] {
  build();
  const seen = new Set<Kind>();
  for (const { kind } of KIND_OF.values()) seen.add(kind);
  return [...seen].map(({ name, cls, ids }) => ({ name, cls, ids: [...ids] }));
}
