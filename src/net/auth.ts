import type { AuthError, User } from '@supabase/supabase-js';
import type { DungeonInfo, MonsterKind } from '../game/dungeon';
import { isCropId, type CropId, type CropInfo, type Grade } from '../game/farm';
import { DUNGEON_IDS, type DungeonId } from '../game/maps';
import type { EconomyData, PotionInfo } from '../game/economy';
import { DEFAULT_MAP, isMapId, type WorkId } from '../game/maps';
import { RANCH_DOOR } from '../game/ranchGate';
import { BASE_HP } from '../config';
import { toGold } from '../game/gold';
import { isStat } from '../game/stats';
import { parseCents, type ForgeStep, type Gear } from '../game/forge';
import { isPotion, isWeapon, type PotionId } from '../items';
import { supabase } from './supabase';

export interface Profile {
  id: string;
  nickname: string;
  map: string;
  x: number;
  y: number;
  hp: number;
  /** 최대 체력. HP 스텟을 살 때마다 1씩 는다. */
  max_hp: number;
  /** 골드도 끝이 없어 문자열로 받는다(gold::text). 화면에서는 BigInt로 다룬다(src/game/gold.ts). */
  gold: string;
  /** 숫자가 아주 커질 수 있어 문자열로 받는다. */
  level: string;
  /** 지금 레벨에서 모은 경험치 */
  exp: number;
  inventory: unknown;
  str: number;
  def: number;
  agi: number;
  luk: number;
  owned_tools: string[];
  /** 회원가입 때 고른 캐릭터. 옛 계정은 null이다. */
  skin: number | null;
  /** 가진 닉네임 변경권 수. 처음에 1장(무료)이고 상점에서 더 산다. */
  rename_tickets: number;
}

const MESSAGES: Record<string, string> = {
  email_provider_disabled: '서버에서 이메일 로그인이 꺼져 있습니다. 관리자에게 문의해 주세요.',
  signup_disabled: '지금은 회원가입을 받지 않습니다.',
  invalid_credentials: '이메일 또는 비밀번호가 맞지 않습니다.',
  email_not_confirmed: '메일함에서 확인 링크를 먼저 눌러 주세요.',
  user_already_exists: '이미 가입된 이메일입니다.',
  email_exists: '이미 가입된 이메일입니다.',
  weak_password: '비밀번호가 너무 약합니다. 6자 이상으로 정해 주세요.',
  validation_failed: '이메일 또는 비밀번호 형식이 맞지 않습니다.',
  email_address_invalid: '사용할 수 없는 이메일입니다.',
  over_request_rate_limit: '요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.',
  over_email_send_rate_limit: '메일 발송 한도를 넘었습니다. 잠시 후 다시 시도해 주세요.',
};

export const FAILED = '요청을 처리하지 못했습니다. 잠시 후 다시 시도해 주세요.';

function describe(error: AuthError) {
  return (error.code && MESSAGES[error.code]) || FAILED;
}

export async function currentUser(): Promise<User | null> {
  const { data } = await supabase.auth.getSession();
  return data.session?.user ?? null;
}

export async function signIn(email: string, password: string): Promise<User> {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw new Error(describe(error));
  return data.user;
}

/** 가입과 동시에 접속되면 사용자를, 메일 확인이 필요하면 null을 돌려준다. */
export async function signUp(email: string, password: string, nickname: string, skin: number): Promise<User | null> {
  const { data, error } = await supabase.auth.signUp({ email, password, options: { data: { nickname, skin } } });
  // 닉네임은 프로필을 만들 때 DB가 검사하므로, 어긋나면 서버 오류(500)로 돌아온다.
  if (error?.status === 500) throw new Error('이미 쓰이는 닉네임입니다. 다른 닉네임을 입력해 주세요.');
  if (error) throw new Error(describe(error));
  return data.session ? data.user : null;
}

export async function signOut() {
  await supabase.auth.signOut();
}

/** 프로필에서 오는 것(골드, 스텟, 도구, 변경권) */
type FromProfile = 'gold' | 'renameTickets' | 'myStats' | 'ownedTools';

/** 노동청과 상점에서 쓸 작업장, 자원, 무기, 도구, 스텟 표와 내 자원을 읽어 온다. 프로필과 함께 읽을 수 있게 프로필에서 오는 것은 나중에 합친다(withProfile). */
export async function loadEconomy(): Promise<Omit<EconomyData, FromProfile>> {
  const [workplaces, loot, stash, weapons, tools, stats] = await Promise.all([
    supabase.from('workplaces').select('id, name, blurb, gather_ms').order('sort'),
    supabase.from('loot').select('item, workplace, name, blurb, price, weight'),
    supabase.from('stash').select('item, count'),
    supabase.from('weapons').select('id, blurb, price, damage, cooldown_ms, magazine, reload_ms, pellets').order('sort'),
    supabase.from('tools').select('id, workplace, name, blurb, price').order('sort'),
    supabase.from('stats').select('id, name, blurb, base_price, price_step').order('sort'),
  ]);
  const error = workplaces.error ?? loot.error ?? stash.error ?? weapons.error ?? tools.error ?? stats.error;
  if (error) throw new Error(error.message);
  return {
    weapons: (weapons.data ?? []).flatMap(({ id, cooldown_ms: cooldownMs, reload_ms: reloadMs, magazine, pellets, ...rest }) =>
      isWeapon(id) ? [{ ...rest, id, cooldownMs, reloadMs, magazine: magazine ?? null, pellets: pellets ?? 1 }] : [],
    ),
    tools: (tools.data ?? []).map(({ workplace, ...rest }) => ({ ...rest, workplace: workplace as WorkId })),
    stats: (stats.data ?? []).flatMap(({ id, base_price: basePrice, price_step: priceStep, ...rest }) =>
      isStat(id) ? [{ ...rest, id, basePrice, priceStep }] : [],
    ),
    loot: loot.data ?? [],
    stash: stash.data ?? [],
    workplaces: (workplaces.data ?? []).map(({ id, name, blurb, gather_ms: gatherMs }) => ({
      id: id as WorkId,
      name,
      blurb,
      gatherMs,
    })),
  };
}

export function withProfile(tables: Omit<EconomyData, FromProfile>, profile: Profile): EconomyData {
  const { gold, str, def, agi, luk, max_hp: maxHp, owned_tools: ownedTools, rename_tickets: renameTickets } = profile;
  return { ...tables, gold: toGold(gold), renameTickets, myStats: { str, def, agi, luk, hp: maxHp - BASE_HP }, ownedTools };
}

export async function loadProfile(id: string): Promise<Profile | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, nickname, map, x, y, hp, max_hp, gold::text, level::text, exp, inventory, str, def, agi, luk, owned_tools, skin, rename_tickets')
    .eq('id', id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  // 사람마다의 옛 축사에 있던 사람은 농장 거리의 축사 문 앞에서 시작한다.
  if (!isMapId(data.map) && /^barn\d+$/.test(data.map)) return { ...data, map: DEFAULT_MAP, ...RANCH_DOOR };
  // 없어진 맵(행복 아파트 등)에 저장된 플레이어는 시작마을에서 시작한다.
  return isMapId(data.map) ? data : { ...data, map: DEFAULT_MAP };
}

/** 던전과 몬스터 표를 읽는다. 표가 아직 없거나 실패하면 빈 목록이다(던전 창에 안내가 뜬다). */
export async function loadDungeons(): Promise<{ dungeons: DungeonInfo[]; monsters: MonsterKind[] }> {
  const [dungeons, monsters] = await Promise.all([
    supabase.from('dungeons').select('id, name, blurb').order('sort'),
    supabase.from('monsters').select('id, dungeon, name, hp, damage, speed, attack_ms, reach, sight, gold, exp, count').order('sort'),
  ]);
  if (dungeons.error || monsters.error) return { dungeons: [], monsters: [] };
  const known = (id: string): id is DungeonId => (DUNGEON_IDS as readonly string[]).includes(id);
  return {
    dungeons: (dungeons.data as { id: string; name: string; blurb: string }[]).filter((d) => known(d.id)) as DungeonInfo[],
    monsters: (monsters.data as Record<string, unknown>[])
      .filter((m) => known(String(m.dungeon)))
      .map((m) => ({
        id: String(m.id),
        dungeon: m.dungeon as DungeonId,
        name: String(m.name),
        hp: Number(m.hp),
        damage: Number(m.damage),
        speed: Number(m.speed),
        attackMs: Number(m.attack_ms),
        reach: Number(m.reach),
        sight: Number(m.sight),
        gold: Number(m.gold),
        exp: Number(m.exp),
        count: Number(m.count),
      })),
  };
}

/**
 * 대장간 단계표와 내 자루(2026-11-16). 표가 아직 없거나 실패하면 빈 목록이다(대장간 창에 안내가 뜬다).
 * 판매가는 글자로 받는다(+99는 10^42를 넘는다).
 */
export async function loadForge(): Promise<{ steps: ForgeStep[]; gear: Gear[] }> {
  const [steps, gear] = await Promise.all([
    supabase.from('forge_steps').select('level, success, keep, fall, destroy, price::text').order('level'),
    supabase.from('gear').select('id, kind, level').order('id'),
  ]);
  if (steps.error || gear.error) return { steps: [], gear: [] };
  return {
    steps: (steps.data as { level: number; success: number; keep: number; fall: number; destroy: number; price: string }[]).flatMap(
      ({ price, ...rest }) => {
        const cents = parseCents(price);
        return cents === null ? [] : [{ ...rest, cents }];
      },
    ),
    gear: (gear.data as { id: number; kind: string; level: number }[]).flatMap(({ id, kind, level }) =>
      isWeapon(kind) && kind !== 'pistol' ? [{ id: Number(id), kind, level }] : [],
    ),
  };
}

/** 포션 표와 내가 가진 포션. 표가 아직 없거나 실패하면 빈 목록이다. */
export async function loadPotions(): Promise<{ catalog: PotionInfo[]; counts: { potion: PotionId; count: number }[] }> {
  const [catalog, mine] = await Promise.all([
    supabase.from('potions').select('id, name, blurb, heal, price').order('sort'),
    supabase.from('player_potions').select('potion, count'),
  ]);
  if (catalog.error || mine.error) return { catalog: [], counts: [] };
  return {
    catalog: (catalog.data as PotionInfo[]).filter((potion) => isPotion(potion.id)),
    counts: (mine.data as { potion: string; count: number }[]).filter((row): row is { potion: PotionId; count: number } => isPotion(row.potion)),
  };
}

/** 농장 작물 표와 내 씨앗·거둔 작물. 표가 아직 없거나 실패하면 빈 목록이다. */
export async function loadFarm(): Promise<{ crops: CropInfo[]; stock: { kind: 'seed' | Grade; crop: CropId; count: number; stack: number }[] }> {
  const [crops, stock] = await Promise.all([
    supabase.from('crops').select('id, name, grow_seconds, price, sell_price, yield').order('sort'),
    supabase.from('farm_stock').select('kind, crop, count, stack'),
  ]);
  if (crops.error || stock.error) return { crops: [], stock: [] };
  return {
    crops: (crops.data as { id: string; name: string; grow_seconds: number; price: number; sell_price: number; yield: number }[])
      .filter((row) => isCropId(row.id))
      .map((row) => ({
        id: row.id as CropId,
        name: row.name,
        growSeconds: row.grow_seconds,
        price: row.price,
        sellPrice: row.sell_price,
        yield: row.yield,
      })),
    stock: (stock.data as { kind: 'seed' | Grade; crop: string; count: number; stack: unknown }[])
      .filter((row) => isCropId(row.crop))
      .map((row) => ({ kind: row.kind, crop: row.crop as CropId, count: row.count, stack: Number(row.stack) || 0 })),
  };
}
