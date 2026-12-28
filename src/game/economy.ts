import type { PotionId, WeaponId } from '../items';
import { CROP_IDS, cropValue, isRegionCrop, stackAfterTaking, type CropId, type CropInfo, type Grade } from './farm';
import type { WorkId } from './maps';
import type { StatId } from './stats';
import type { Gold } from './gold';
import { Discounts, type DiscountService } from './discount';

export interface LootItem {
  item: string;
  workplace: string;
  name: string;
  blurb: string;
  price: number;
  weight: number;
}

export interface Workplace {
  id: WorkId;
  name: string;
  blurb: string;
  gatherMs: number;
}

export interface ShopWeapon {
  id: WeaponId;
  blurb: string;
  price: number;
  damage: number;
  cooldownMs: number;
  /** 탄창 발 수. 근접 무기는 null이다. */
  magazine: number | null;
  reloadMs: number;
  /** 한 번 쏠 때 나가는 알 수(산탄총 5) */
  pellets: number;
}

export interface ShopTool {
  id: string;
  workplace: WorkId;
  name: string;
  blurb: string;
  price: number;
}

export interface ShopStat {
  id: StatId;
  name: string;
  blurb: string;
  basePrice: number;
  priceStep: number;
}

export interface EconomyData {
  gold: Gold;
  renameTickets: number;
  loot: LootItem[];
  workplaces: Workplace[];
  stash: { item: string; count: number }[];
  weapons: ShopWeapon[];
  tools: ShopTool[];
  stats: ShopStat[];
  myStats: Record<StatId, number>;
  ownedTools: string[];
}

/** 상점에서 파는 포션(서버 potions 표) */
export interface PotionInfo {
  id: PotionId;
  name: string;
  blurb: string;
  heal: number;
  price: number;
}

/** 닉네임 변경권 한 장 값. 서버 buy_rename_ticket의 100000과 같다(2026-11-13 사용자 요청 "10만 골드"). */
export const RENAME_PRICE = 100_000;

/** 한 번 캘 때 얻는 기본 개수. 서버 harvest의 2와 같다(2026-11-11 사용자 요청으로 2배). */
export const HARVEST_COUNT = 2;

/** 희귀 자원을 알림에서 돋보이게 하는 가격 기준 */
const RARE_PRICE = 40;

/** DB에 없는 무기를 쏠 때 쓰는 발사 간격 */
const DEFAULT_COOLDOWN_MS = 250;

/** 내 골드, 자원, 무기, 스텟. 값은 모두 서버가 정하고 여기서는 화면에 보여 줄 사본만 들고 있다. */
export class Economy {
  /** 끝이 없어 BigInt다(src/game/gold.ts). */
  gold: Gold;
  /** 가진 닉네임 변경권 수 */
  renameTickets: number;
  readonly workplaces: Workplace[];
  readonly stats: ShopStat[];
  readonly tools: ShopTool[];
  private readonly weapons: ShopWeapon[];
  private readonly myStats: Record<StatId, number>;
  private readonly ownedTools: Set<string>;
  private readonly loot = new Map<string, LootItem>();
  private readonly stash = new Map<string, number>();
  private readonly listeners: (() => void)[] = [];
  potions: PotionInfo[] = [];
  private readonly potionCounts = new Map<PotionId, number>();
  /** 농장 작물 표, 내 씨앗과 거둔 작물(2026-11-15) */
  crops: CropInfo[] = [];
  private readonly seeds = new Map<CropId, number>();
  /** 거둔 작물 줄(등급:작물)마다 개수와 스택(서버 farm_stock.stack, 2026-12-01) */
  private readonly harvested = new Map<string, { count: number; stack: number }>();
  /** 직업 NPC 친밀도 할인 견적(2026-12-12, discount.ts). 가게 창은 결제할 값을 이것으로 셈해 보인다. */
  readonly discounts = new Discounts();
  /** 서버 견적을 받는 함수(main.ts가 넣음, session.discountQuote) */
  discountLoader: (() => Promise<unknown>) | null = null;
  private discountLoading: Promise<void> | null = null;

  constructor(data: EconomyData) {
    this.gold = data.gold;
    this.renameTickets = data.renameTickets;
    this.workplaces = data.workplaces;
    this.stats = data.stats;
    this.tools = data.tools;
    this.weapons = data.weapons;
    this.myStats = { ...data.myStats };
    this.ownedTools = new Set(data.ownedTools);
    for (const item of data.loot) this.loot.set(item.item, item);
    for (const { item, count } of data.stash) this.stash.set(item, count);
  }

  onChange(fn: () => void) {
    this.listeners.push(fn);
  }

  private changed() {
    for (const fn of this.listeners) fn();
  }

  workplace(id: string) {
    return this.workplaces.find((w) => w.id === id);
  }

  lootItem(item: string) {
    return this.loot.get(item);
  }

  /** 자원 표의 확률과 가격으로 계산한 분당 평균 벌이. LUK와 도구는 빼고 센다. */
  goldPerMinute(place: Workplace) {
    const items = [...this.loot.values()].filter((item) => item.workplace === place.id);
    const totalWeight = items.reduce((sum, { weight }) => sum + weight, 0);
    const totalValue = items.reduce((sum, { weight, price }) => sum + weight * price, 0);
    return totalWeight ? (totalValue / totalWeight) * HARVEST_COUNT * (60000 / place.gatherMs) : 0;
  }

  isRare(item: LootItem) {
    return item.price >= RARE_PRICE;
  }

  add(item: string, count = 1) {
    this.stash.set(item, (this.stash.get(item) ?? 0) + count);
    this.changed();
  }

  /** 현상금으로 빼앗긴 자원을 뺀다. */
  take(item: string, count: number) {
    const left = (this.stash.get(item) ?? 0) - count;
    if (left > 0) this.stash.set(item, left);
    else this.stash.delete(item);
    this.changed();
  }

  /** 가진 자원 목록. 비싼 것부터 보여 준다. */
  entries() {
    return [...this.stash.entries()]
      .flatMap(([item, count]) => {
        const info = this.loot.get(item);
        return info ? [{ ...info, count }] : [];
      })
      .sort((a, b) => b.price - a.price);
  }

  get stashValue() {
    return this.entries().reduce((sum, { price, count }) => sum + price * count, 0);
  }

  /** 서버가 알려 준 골드로 맞춘다. 도박장에서 걸고 받을 때 쓴다. */
  setGold(gold: Gold) {
    this.gold = gold;
    this.changed();
  }

  setSold(gold: Gold) {
    this.gold = gold;
    this.stash.clear();
    this.changed();
  }

  /** 대장간에서 파는 무기. 기본 지급품은 뺀다. */
  get forSale() {
    return this.weapons.filter(({ price }) => price > 0);
  }

  weapon(id: WeaponId) {
    return this.weapons.find((weapon) => weapon.id === id);
  }

  cooldownOf(id: WeaponId) {
    return this.weapon(id)?.cooldownMs ?? DEFAULT_COOLDOWN_MS;
  }

  /**
   * 몬스터에게 주는 한 알의 피해: 무기 피해 × 1.03^단계 × (1 + STR × 0.1%). 소수점 아래는 그 확률만큼 1을 더한다(서버 hit_player와 같은 식).
   * 몬스터 체력은 서버가 모르고 같은 던전 사람끼리 나눠 보므로 피해도 클라이언트가 정한다.
   */
  monsterDamage(id: WeaponId, level: number) {
    const base = this.weapon(id)?.damage ?? 0;
    return Math.max(1, Math.floor(base * 1.03 ** level * (1 + this.stat('str') * 0.001) + Math.random()));
  }

  /** 몬스터를 잡으면 받는 골드: round(몬스터 골드 × (1 + LUK/300)), 서버 kill_monster와 같은 식(사용자가 정함, 2026-11-15) */
  killGold(gold: number): Gold {
    const luk = BigInt(Math.max(0, Math.floor(this.stat('luk'))));
    return (BigInt(gold) * (300n + luk) * 2n + 300n) / 600n;
  }

  /** 포션 표와 내가 가진 개수. 접속할 때 따로 읽는다(표가 없으면 빈 목록). */
  setPotions(catalog: PotionInfo[], counts: { potion: PotionId; count: number }[]) {
    this.potions = catalog;
    this.potionCounts.clear();
    for (const { potion, count } of counts) this.potionCounts.set(potion, count);
    this.changed();
  }

  potion(id: PotionId) {
    return this.potions.find((potion) => potion.id === id);
  }

  potionCount(id: PotionId) {
    return this.potionCounts.get(id) ?? 0;
  }

  setPotionCount(id: PotionId, count: number) {
    this.potionCounts.set(id, count);
    this.changed();
  }

  /** 작물 표와 내 씨앗·작물. 접속할 때 따로 읽는다(표가 없으면 빈 목록). */
  setFarm(crops: CropInfo[], stock: { kind: 'seed' | Grade; crop: CropId; count: number; stack: number }[]) {
    this.crops = crops;
    this.seedVersion++;
    this.seeds.clear();
    this.harvested.clear();
    for (const { kind, crop, count, stack } of stock) {
      if (kind === 'seed') this.seeds.set(crop, count);
      else if (count > 0) this.harvested.set(`${kind}:${crop}`, { count, stack });
    }
    this.changed();
  }

  cropInfo(id: CropId) {
    return this.crops.find((crop) => crop.id === id);
  }

  seedCount(crop: CropId) {
    return this.seeds.get(crop) ?? 0;
  }

  setSeedCount(crop: CropId, count: number) {
    this.seeds.set(crop, count);
    this.seedVersion++;
    this.changed();
  }

  /** 캠프파이어에 태운 장작 누적 수(서버 campfire_stats.total, 정보창 '태운 장작') */
  campfireLogs = 0;

  setCampfireLogs(total: number) {
    if (this.campfireLogs === total) return;
    this.campfireLogs = total;
    this.changed();
  }

  /** 씨앗 수가 바뀔 때마다 1씩 는다. 작물 곁 안내 창이 매 프레임 이 값만 견준다(2026-11-28 씨앗 고르기). */
  seedVersion = 0;

  /** 가진 씨앗(1개 이상)과 개수, 작물 차례 */
  get ownedSeeds() {
    return CROP_IDS.filter((id) => (this.seeds.get(id) ?? 0) > 0).map((crop) => ({ crop, count: this.seeds.get(crop)! }));
  }

  /** 거둔 작물을 더한다. stack은 서버가 돌려준 이번 몫의 스택 */
  addCrop(crop: CropId, grade: Grade, count: number, stack: number) {
    const k = `${grade}:${crop}`;
    const row = this.harvested.get(k);
    this.harvested.set(k, { count: (row?.count ?? 0) + count, stack: (row?.stack ?? 0) + stack });
    this.changed();
  }

  clearSoldCrops() {
    for (const { crop, grade } of this.cropStock) {
      if (!isRegionCrop(crop.id)) this.harvested.delete(`${grade}:${crop.id}`);
    }
    this.changed();
  }

  /** 펫 먹이(2026-11-28): 거둔 작물 수(등급 합) */
  cropCount(crop: CropId) {
    let n = 0;
    for (const grade of ['normal', 'praise', 'blame'] as Grade[]) n += this.harvested.get(`${grade}:${crop}`)?.count ?? 0;
    return n;
  }

  /** 그 등급의 거둔 작물 수(NPC 선물은 일반 등급만 받음, 2026-12-18) */
  cropGradeCount(crop: CropId, grade: Grade) {
    return this.harvested.get(`${grade}:${crop}`)?.count ?? 0;
  }

  /**
   * 그 등급 줄의 남은 수를 서버 값으로 맞춘다(펫 먹이, 떨어뜨리기, 줍기). stack을 서버가 돌려주면 그 값을 쓰고,
   * 아니면(펫 먹이) 서버 트리거와 같은 식으로 뺀 개수만큼 평균 스택을 뺀다.
   */
  setCropCount(crop: CropId, grade: Grade, count: number, stack?: number | null) {
    const k = `${grade}:${crop}`;
    const row = this.harvested.get(k);
    const next = stack ?? (row ? stackAfterTaking(row.stack, row.count, row.count - count) : 0);
    if (count > 0) this.harvested.set(k, { count, stack: next });
    else this.harvested.delete(k);
    this.changed();
  }

  /** 가진 자원 수(펫 먹이: 말 안 듣는 붕어, 길가의 그냥 풀) */
  stashCount(item: string) {
    return this.stash.get(item) ?? 0;
  }

  /** 펫이 자원 하나를 먹었다: 남은 수를 서버 값으로 맞춘다. */
  setStashCount(item: string, count: number) {
    if (count > 0) this.stash.set(item, count);
    else this.stash.delete(item);
    this.changed();
  }

  /** 가진 펫 간식 수(서버 player_items 'pet_treat', 상점·인벤토리 펫 탭이 보임) */
  petTreats = 0;

  setPetTreats(count: number, gold = this.gold) {
    if (count === this.petTreats && gold === this.gold) return;
    this.petTreats = count;
    this.gold = gold;
    this.changed();
  }

  /** 거둔 작물(종류마다 한 줄)과 팔면 받는 값 */
  get cropStock() {
    const rows: { crop: CropInfo; grade: Grade; count: number; value: number }[] = [];
    for (const crop of this.crops) {
      for (const grade of ['praise', 'normal', 'blame'] as Grade[]) {
        const row = this.harvested.get(`${grade}:${crop.id}`);
        if (row && row.count > 0) rows.push({ crop, grade, count: row.count, value: cropValue(crop.sellPrice, row.count, row.stack) });
      }
    }
    return rows;
  }

  ownsTool(id: string) {
    return this.ownedTools.has(id);
  }

  stat(id: StatId) {
    return this.myStats[id];
  }

  /**
   * 스텟을 count포인트 한 번에 살 때의 값. 1포인트마다 priceStep씩 비싸지므로 그 합이다.
   * 서버의 buy_stat과 같은 계산이다.
   */
  statPrice({ id, basePrice, priceStep }: ShopStat, count = 1): Gold {
    const n = BigInt(count);
    const owned = BigInt(this.myStats[id]);
    return n * BigInt(basePrice) + BigInt(priceStep) * (n * owned + (n * (n - 1n)) / 2n);
  }

  setToolBought(id: string, gold: Gold) {
    this.gold = gold;
    this.ownedTools.add(id);
    this.changed();
  }

  setRenameTickets(tickets: number, gold = this.gold) {
    this.gold = gold;
    this.renameTickets = tickets;
    this.changed();
  }

  /** 스텟 count포인트를 살 때 결제할 값(친밀도 할인을 넣은 값) */
  statPay(stat: ShopStat, count = 1): Gold {
    return this.discounts.stat(this.statPrice(stat, count), stat.basePrice, stat.priceStep, this.myStats[stat.id], count);
  }

  /**
   * 친밀도 할인 견적을 다시 받는다(가게 창을 열 때와 접속할 때 한 번). 받는 중이면 그 요청을 같이 기다린다.
   * 실패하면 앞 견적을 그대로 쓴다(처음이면 정상가).
   */
  refreshDiscounts(): Promise<void> {
    const load = this.discountLoader;
    if (!load) return Promise.resolve();
    this.discountLoading ??= load()
      .then((data) => {
        if (this.discounts.apply(data)) this.changed();
      })
      .catch(() => undefined)
      .finally(() => {
        this.discountLoading = null;
      });
    return this.discountLoading;
  }

  /**
   * 친밀도가 바뀐 뒤(대화창의 npc_talk 답, 2026-12-12): 받는 중인 견적이 있으면 그것이 끝난 뒤 한 번 더, 없으면 바로 받는다.
   * 받는 중인 견적은 오르기 전 점수로 셈했을 수 있다.
   */
  refreshDiscountsAgain(): Promise<void> {
    const loading = this.discountLoading;
    return loading ? loading.then(() => this.refreshDiscounts()) : this.refreshDiscounts();
  }

  /** 결제가 끝나면 서버가 깎은 골드만큼 오늘 남은 한도를 줄여 둔다. 골드를 맞추는 setGold 등보다 먼저 부른다(그때 다시 그림). */
  spendDiscount(service: DiscountService, saved: Gold) {
    this.discounts.spend(service, saved);
  }

  setStatBought(id: StatId, value: number, gold: Gold) {
    this.gold = gold;
    this.myStats[id] = value;
    this.changed();
  }
}
