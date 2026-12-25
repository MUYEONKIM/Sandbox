import { parseGold, toGold, type Gold } from '../game/gold';
import { isCropId, type CropId, type Grade } from '../game/farm';
import { memberOf } from '../game/look';
import { supabase } from './supabase';

/**
 * 부재 중 친구와 쪽지·선물 우편함(2026-12-04, PM 기획 plan-xmas-friends-1204.md 1·2, SQL 20261204000000_letters.sql).
 * 서버가 금화·가방 개수를 검사하고 한 트랜잭션에서 옮긴다. 화면은 돌려받은 남은 개수로 내 가방을 맞춘다.
 */

/** 부재 중 친구 한 명. x·y는 마지막 맵이 시작마을일 때만 있다(다른 맵이면 null, 어느 맵인지는 서버가 주지 않는다). */
export interface AwayFriend {
  id: string;
  nickname: string;
  skin: number;
  /** 꾸민 캐릭터 버전(2026-12-06 캐릭터 꾸미기 3단계, 서버 look_ver). 꾸미지 않았으면 null */
  lookVer: number | null;
  title: string | null;
  seenAt: number;
  x: number | null;
  y: number | null;
}

/** 선물 한 줄. stash 자원, seed 씨앗(item = 작물 id), crop 거둔 작물(grade), potion 포션, treat 펫 간식(item = pet_treat) */
export type GiftKind = 'stash' | 'seed' | 'crop' | 'potion' | 'treat';
export interface Gift {
  kind: GiftKind;
  item: string;
  grade?: Grade;
  count: number;
}
/** 보낸 뒤 내 가방에 남은 개수(작물이면 남은 스택도) */
export interface GiftLeft extends Gift {
  left: number;
  leftStack?: number;
}
/** 받은 뒤 내 가방의 그 줄 합계(작물이면 스택 합계도) */
export interface GiftAdded extends Gift {
  total: number;
  totalStack?: number;
}

export interface Letter {
  id: number;
  sender: string | null;
  senderName: string;
  body: string;
  gold: Gold;
  gifts: Gift[];
  readAt: number | null;
  claimedAt: number | null;
  createdAt: number;
  /** 인물이 보낸 편지(하트 이벤트 결말 뒤, 2026-12-25)면 그 인물의 서버 id, 플레이어가 보낸 편지면 null */
  npc: string | null;
}

export const MAIL_BODY_MAX = 200;
export const MAIL_GIFTS_MAX = 5;

const GIFT_KINDS: readonly GiftKind[] = ['stash', 'seed', 'crop', 'potion', 'treat'];
const GRADES: readonly Grade[] = ['normal', 'praise', 'blame'];

function readGift(value: unknown): Gift | null {
  if (!value || typeof value !== 'object') return null;
  const row = value as Record<string, unknown>;
  const kind = row.kind as GiftKind;
  const count = Number(row.count);
  if (!GIFT_KINDS.includes(kind) || typeof row.item !== 'string' || !Number.isSafeInteger(count) || count < 1) return null;
  const gift: Gift = { kind, item: row.item, count };
  if (kind === 'crop') {
    if (!GRADES.includes(row.grade as Grade)) return null;
    gift.grade = row.grade as Grade;
  }
  return gift;
}

const time = (value: unknown) => (typeof value === 'string' ? Date.parse(value) : NaN);

export async function awayFriends(): Promise<AwayFriend[] | null> {
  const { data, error } = await supabase.rpc('away_friends');
  if (error || !Array.isArray(data)) return null;
  return (data as Record<string, unknown>[]).flatMap((row) => {
    const seenAt = time(row.seen_at);
    if (typeof row.id !== 'string' || typeof row.nickname !== 'string' || !Number.isFinite(seenAt)) return [];
    const x = typeof row.x === 'number' ? row.x : null;
    const y = typeof row.y === 'number' ? row.y : null;
    const lookVer = Number(row.look_ver);
    return [{ id: row.id, nickname: row.nickname, skin: row.skin == null ? memberOf(row.id) : Number(row.skin) || 0, lookVer: Number.isSafeInteger(lookVer) && lookVer > 0 ? lookVer : null, title: typeof row.title === 'string' ? row.title : null, seenAt, x, y: x === null ? null : y }];
  });
}

export async function letterPeople(): Promise<{ id: string; nickname: string }[] | null> {
  const { data, error } = await supabase.rpc('letter_people');
  if (error || !Array.isArray(data)) return null;
  return (data as Record<string, unknown>[]).flatMap((row) =>
    typeof row.id === 'string' && typeof row.nickname === 'string' ? [{ id: row.id, nickname: row.nickname }] : [],
  );
}

export async function myLetters(): Promise<Letter[] | null> {
  const { data, error } = await supabase.rpc('my_letters');
  if (error || !Array.isArray(data)) return null;
  return (data as Record<string, unknown>[]).flatMap((row) => {
    const id = Number(row.id);
    const createdAt = time(row.created_at);
    if (!Number.isSafeInteger(id) || !Number.isFinite(createdAt)) return [];
    const read = time(row.read_at);
    const claimed = time(row.claimed_at);
    return [
      {
        id,
        sender: typeof row.sender === 'string' ? row.sender : null,
        senderName: typeof row.sender_name === 'string' ? row.sender_name : '',
        body: typeof row.body === 'string' ? row.body : '',
        gold: toGold(row.gold),
        gifts: Array.isArray(row.gifts) ? row.gifts.flatMap((g) => readGift(g) ?? []) : [],
        readAt: Number.isFinite(read) ? read : null,
        claimedAt: Number.isFinite(claimed) ? claimed : null,
        createdAt,
        npc: typeof row.npc === 'string' ? row.npc : null,
      },
    ];
  });
}

export async function unreadLetters(): Promise<number | null> {
  const { data, error } = await supabase.rpc('unread_letters');
  return error ? null : Number(data) || 0;
}

/**
 * 하트 이벤트의 결말을 본 인물의 편지가 올 때가 됐으면 서버가 한 통을 우편함에 넣는다(SQL 20270103100000_heart_letters.sql).
 * 접속할 때 한 번 부른다. 때와 차례는 서버가 정하고, 하루에 한 통까지이며 같은 편지는 다시 오지 않는다. 함수가 없거나 끊겨도 그냥 넘어간다.
 */
export async function heartLetterArrive() {
  await supabase.rpc('heart_letter_arrive');
}

export async function readLetter(id: number) {
  await supabase.rpc('read_letter', { letter: id });
}

/** 서버가 거절한 까닭(쓰기 창이 숫자·확인 말 대신 짧게 보인다) */
export type MailRefusal = 'empty' | 'not enough gold' | 'not enough' | 'too long' | 'too fast' | 'full' | 'no recipient' | 'failed';

function refusal(message: string | undefined): MailRefusal {
  const known: MailRefusal[] = ['empty', 'not enough gold', 'not enough', 'too long', 'too fast', 'full', 'no recipient'];
  return known.find((k) => message === k) ?? 'failed';
}

export async function sendLetter(
  recipient: string,
  body: string,
  gold: Gold,
  gifts: Gift[],
): Promise<{ gold: Gold; taken: GiftLeft[] } | MailRefusal> {
  const { data, error } = await supabase.rpc('send_letter', { recipient, body, gold: gold.toString(), gifts });
  if (error) return refusal(error.message);
  const row = data as { gold?: unknown; taken?: unknown };
  const newGold = parseGold(row?.gold);
  if (newGold === null || !Array.isArray(row.taken)) return 'failed';
  const taken = row.taken.flatMap((value: Record<string, unknown>) => {
    const gift = readGift(value);
    const left = Number(value?.left);
    if (!gift || !Number.isSafeInteger(left)) return [];
    const out: GiftLeft = { ...gift, left };
    if (gift.kind === 'crop') out.leftStack = Number(value.left_stack) || 0;
    return [out];
  });
  return { gold: newGold, taken };
}

export async function claimLetter(id: number): Promise<{ gold: Gold; added: GiftAdded[] } | null> {
  const { data, error } = await supabase.rpc('claim_letter', { letter: id });
  if (error) return null;
  const row = data as { gold?: unknown; added?: unknown };
  const gold = parseGold(row?.gold);
  if (gold === null || !Array.isArray(row.added)) return null;
  const added = row.added.flatMap((value: Record<string, unknown>) => {
    const gift = readGift(value);
    const total = Number(value?.total);
    if (!gift || !Number.isSafeInteger(total)) return [];
    const out: GiftAdded = { ...gift, total };
    if (gift.kind === 'crop') out.totalStack = Number(value.total_stack) || 0;
    return [out];
  });
  return { gold, added };
}

/** 지웠으면 true. 선물을 받지 않은 편지는 서버가 거절한다(false). */
export async function deleteLetter(id: number): Promise<boolean> {
  const { data, error } = await supabase.rpc('delete_letter', { letter: id });
  return !error && data === true;
}

/** 작물 id가 맞는지(씨앗·작물 선물을 내 가방에 맞출 때) */
export function giftCrop(gift: Gift): CropId | null {
  return isCropId(gift.item) ? gift.item : null;
}
