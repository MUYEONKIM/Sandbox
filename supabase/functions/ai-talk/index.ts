/**
 * NPC AI 대화(2026-12-18, 코드 세션 37, 사용자 "4. NPC와 대화하기에서, 현재 Claude api 를 이용해서 대화할 수 있도록 한다.", PM 전달).
 * 기획: 본 checkout docs/balance/ITS_NPC_DESIGN/AI_TALK_DESIGN_1218.md 5-2(한 턴의 처리 차례), 6절(호출 설정과 프롬프트), 11절(직접 말하기).
 * SQL: supabase/migrations/20261218100000_ai_talk.sql(ai_talk_begin·finish·fail, ai_say_begin·finish·fail, service_role만 부름), 20261220950000_ai_talk_one_line.sql(직접 한 말의 점수, 한 번에 한 마디).
 *
 * 화면(대화창)이 POST로 보내는 것(1KB 안팎)
 *   선택지 턴: {npc, shown, first, snow, request}. shown: 방금 보인 고정 대사(세 줄까지, 서버가 아는 글만 씀), first: 이 대화창의 첫 턴,
 *     snow: 그 맵에 눈이 내림, request: 부탁 id(uuid).
 *   직접 말하기: {npc, say, snow, request}. say: 플레이어가 쓴 말(글자 수는 SQL이 ai.say_chars로 본다).
 *     Claude가 대답과 함께 고른 판단(like·neutral·dislike)만 SQL에 넘기고, 점수와 하루 한도는 SQL이 셈한다(2026-12-20).
 * 1. 로그인 확인(/auth/v1/user) → 2. ai_talk_begin 또는 ai_say_begin(service_role) → make가 아니면 그대로 돌려줌(off, tired, wait, turn, said, fail)
 * 3. make면 Claude Sonnet 5.5를 한 번 부르고(자동 다시 부르기 없음) 답 모양을 본 뒤 finish, API 오류면 fail.
 *    두 가지 모두 같은 system 글과 같은 출력 스키마를 써서 캐시를 함께 쓴다.
 *    직접 말하기는 판단 기준 글(system의 셋째, content_ai_texts judge)을 뒤에 하나 더 붙이고, 판단을 choices 한 줄의 text로 받는다.
 *    판단 칸을 따로 두지 않은 까닭: 공통 글이나 스키마를 바꾸면 선택지 턴까지 달라진다(넣어 보니 NPC 말이 길어져 버리는 턴이 늘었다).
 *    화면이 창을 닫아 연결이 끊겨도 EdgeRuntime.waitUntil로 끝까지 적는다(다시 열면 그 턴이 보임).
 * 선택지 턴은 NPC 말 없이 선택지만 만든다(npc_line은 늘 빈 글, 2026-12-20 사용자 "답변을 한다음, 대화를 한번 더 하면서").
 * 화면에 돌려주는 것은 {state, turn, line(빈 글), choices: [{id, text}]}, {state: 'said', line, points, gain, more}, {state: 'tired', line} 등뿐이다(효과·화제·대답·판단 없음).
 * 기억 메모(2026-12-22, SQL 20261222700000_ai_talk_memory.sql, 스위치 ai.memo_on): begin이 memo: true를 주면 스키마 끝에 memo 칸을 하나 더 받는다. Claude가 새로 기억할 것이 있을 때만 적고,
 *    대답을 저장한 뒤 화면을 기다리게 하지 않고 ai_memo_note로 넘긴다. 무엇을 넣을지는 SQL이 다시 거른다. 꺼져 있으면 부르기와 스키마가 예전과 같다.
 * 기록(console.log)에는 턴 id, 토큰, 까닭만 남긴다. 플레이어가 쓴 말과 NPC 대답은 남기지 않는다.
 *
 * 환경값(운영: prod\.env와 docker-compose.its.yml의 functions 환경, 로컬: supabase/functions/.env.local)
 *   ANTHROPIC_API_KEY  Claude 키(사용자가 직접 넣음. 문서·커밋·채팅에 쓰지 않음)
 *   AI_TALK_MODEL      모델 id(없으면 claude-sonnet-5-5)
 *   AI_TALK_ORIGINS    부를 수 있는 화면 주소(쉼표로, 없으면 GitHub Pages와 로컬 5173)
 *   AI_TALK_FAKE       로컬 시험용 가짜 답(1 정상, fail API 오류, slow 시간 넘김, refusal 거절, bad 긴 글, ban 금지 낱말). 운영에는 넣지 않는다.
 *   AI_TALK_FAKE_DELAY_MS  가짜 답이 걸리는 시간(ms, 없으면 1200)
 *   AI_TALK_FAKE_FIRST_MS, AI_TALK_FAKE_CPS  첫 조각까지 ms와 초당 글자 수. 끊김은 cut, 대답 하나 탈락은 badreply.
 *   AI_TALK_FAKE_QUICK_CPS  빠른 형식의 글자 속도를 따로 재었을 때만 지정
 *   SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY  함수 실행기가 넣어 줌
 */
import { earlyChoices, quickSchema } from './quick.ts';
import Anthropic from 'npm:@anthropic-ai/sdk@1.22.0';

declare const EdgeRuntime: { waitUntil(promise: Promise<unknown>): void } | undefined;

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? '';
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY') || SERVICE_KEY;
const MODEL = Deno.env.get('AI_TALK_MODEL') || 'claude-sonnet-5-5';
const FAKE = Deno.env.get('AI_TALK_FAKE') ?? '';
const FAKE_DELAY_MS = Number(Deno.env.get('AI_TALK_FAKE_DELAY_MS') ?? '1200') || 0;
const FAKE_FIRST_MS = Number(Deno.env.get('AI_TALK_FAKE_FIRST_MS') ?? '1000');
const FAKE_CPS = Number(Deno.env.get('AI_TALK_FAKE_CPS') ?? '0');
const FAKE_QUICK_CPS = Number(Deno.env.get('AI_TALK_FAKE_QUICK_CPS') ?? FAKE_CPS);
const ORIGINS = (Deno.env.get('AI_TALK_ORIGINS') || 'https://muyeonkim.github.io,http://localhost:5173,http://127.0.0.1:5173')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);
/** 출력 상한(답은 300~500토큰. 실제로 쓴 토큰만 값이 붙음, 정리본 6-3) */
const MAX_TOKENS = 2000;
const BODY_MAX = 2048;
/** NPC id의 꼴만 본다. 아는 NPC인지, 그 맵에 있는지는 DB가 본다(content_npc_cards, content_npcs, ai_talk_gate). 모르는 id면 DB가 'off'로 답한다 */
const NPC_RE = /^[a-z][a-z0-9_-]{1,31}$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** 정리본 6-4 ③. 길이와 개수는 API가 지키지 않으므로 SQL ai_talk_check가 본다. */
const TURN_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['npc_line', 'choices'],
  properties: {
    npc_line: { type: 'string' },
    choices: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['slot', 'text', 'reply'],
        properties: { slot: { type: 'integer' }, text: { type: 'string' }, reply: { type: 'string' } },
      },
    },
  },
} as const;

/** 기억 메모를 켰을 때만 쓰는 모양: 끝에 memo 한 칸(새로 기억할 것, 없으면 빈 글) */
const MEMO_SCHEMA = {
  ...TURN_SCHEMA,
  required: [...TURN_SCHEMA.required, 'memo'],
  properties: { ...TURN_SCHEMA.properties, memo: { type: 'string' } },
} as const;

interface Begin {
  quick?: boolean;
  state: string;
  turn?: string;
  timeout_ms?: number;
  system?: string[];
  user?: string;
  /** 기억 메모를 받을 차례인가 */
  memo?: boolean;
}

/** Claude 응답에서 쓰는 것만 */
interface Reply {
  stop_reason: string | null;
  stop_details?: { category?: string | null } | null;
  model: string;
  content: { type: string; text?: string }[];
  usage: { input_tokens?: number; output_tokens?: number; cache_read_input_tokens?: number | null; cache_creation_input_tokens?: number | null };
}

let client: Anthropic | null = null;
/** 키는 ANTHROPIC_API_KEY 환경값. 자동 다시 부르기 없음(정리본 2-4) */
const claude = () => (client ??= new Anthropic({ maxRetries: 0 }));

function cors(origin: string | null): Record<string, string> {
  const headers: Record<string, string> = { Vary: 'Origin' };
  if (origin && ORIGINS.includes(origin)) {
    headers['Access-Control-Allow-Origin'] = origin;
    headers['Access-Control-Allow-Headers'] = 'authorization, x-client-info, apikey, content-type';
    headers['Access-Control-Allow-Methods'] = 'POST, OPTIONS';
    headers['Access-Control-Max-Age'] = '86400';
  }
  return headers;
}

function reply(body: unknown, status: number, origin: string | null) {
  return new Response(JSON.stringify(body), { status, headers: { ...cors(origin), 'Content-Type': 'application/json' } });
}

async function rpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(args),
  });
  if (!res.ok) {
    // details에는 줄 값(플레이어가 쓴 말)이 들어올 수 있어 code와 message만 쓴다
    const err = (await res.json().catch(() => ({}))) as { code?: string; message?: string };
    throw new Error(`${fn} ${res.status} ${err.code ?? ''} ${err.message ?? ''}`.slice(0, 200));
  }
  return (await res.json()) as T;
}

/** 로그인한 사람 id(토큰을 인증 서버에 물어 확인). 아니면 null */
async function signedIn(req: Request): Promise<string | null> {
  const auth = req.headers.get('Authorization') ?? '';
  if (!auth.startsWith('Bearer ')) return null;
  const res = await fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: { apikey: ANON_KEY, Authorization: auth } });
  if (!res.ok) return null;
  const user = (await res.json()) as { id?: unknown };
  return typeof user.id === 'string' && UUID_RE.test(user.id) ? user.id : null;
}

interface Ask {
  stream: boolean;
  npc: string;
  /** 직접 쓴 말. 없으면 선택지 턴 */
  say: string | null;
  shown: string[];
  first: boolean;
  snow: boolean;
  request: string;
}

function parseAsk(text: string): Ask | null {
  let b: Record<string, unknown>;
  try {
    b = JSON.parse(text);
  } catch {
    return null;
  }
  if (!b || typeof b !== 'object') return null;
  const { npc, say, shown, first, snow, request } = b;
  if (say !== undefined && typeof say !== 'string') return null;
  if (typeof npc !== 'string' || !NPC_RE.test(npc) || typeof request !== 'string' || !UUID_RE.test(request)) return null;
  const lines = Array.isArray(shown) ? shown.filter((s): s is string => typeof s === 'string' && s.length > 0 && s.length <= 120).slice(0, 3) : [];
  return { stream: b.stream === true, npc, say: say ?? null, shown: lines, first: first === true, snow: snow === true, request };
}

interface Turn {
  npc_line: string;
  choices: { slot: number; text: string; reply: string }[];
  memo?: string;
}

/** Claude 답이 스키마 모양인가(글 내용은 SQL이 본다) */
function shapeOk(v: unknown, memo: boolean): v is Turn {
  if (!v || typeof v !== 'object') return false;
  const o = v as Record<string, unknown>;
  if (typeof o.npc_line !== 'string' || !Array.isArray(o.choices) || Object.keys(o).length !== (memo ? 3 : 2)) return false;
  if (memo && typeof o.memo !== 'string') return false;
  return o.choices.every((c) => {
    if (!c || typeof c !== 'object') return false;
    const x = c as Record<string, unknown>;
    return Number.isInteger(x.slot) && typeof x.text === 'string' && typeof x.reply === 'string' && Object.keys(x).length === 3;
  });
}

/** 빠른 형식의 자리 번호로 대답을 붙인다. 빈 대답과 중복 자리는 SQL에서 걸러낸다. */
function joinReplies(value: unknown, said: boolean): unknown {
  if (!value || typeof value !== 'object') return null;
  const { replies, ...head } = value as Record<string, unknown>;
  if (!Array.isArray(replies) || !Array.isArray(head.choices)) return null;
  if (said && replies.length) return null;
  if (!replies.every((r) => r && Number.isInteger(r.slot) && typeof r.reply === 'string' && Object.keys(r).length === 2)) return null;
  const choices = head.choices.map((c) => {
    if (!c || Object.keys(c).length !== 2 || typeof c.text !== 'string') return null;
    const found = replies.filter((r) => r.slot === c.slot);
    return { ...c, reply: found.length === 1 ? found[0].reply : '' };
  });
  return { ...head, choices };
}

type Progress = { text: (snapshot: string) => void; partial: Reply | null };

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** 로컬 시험용 가짜 답(AI_TALK_FAKE). 계획의 slot과 화제로 정해진 글을 만든다. 직접 한 말은 '좋'이 있으면 like, '싫'이 있으면 dislike로 판단한다. 기억 메모를 켰으면 '좋아'나 '싫어'가 든 말을 그대로 적는다. */
async function fakeReply(b: Begin, progress: Progress): Promise<Reply> {
  const user = JSON.parse(b.user ?? '{}') as { player_said?: string; remember_from?: string; flow?: string; plan?: { slots?: { slot: number; effect: string; topic?: string; reply_style?: string }[] } };
  const slots = (user.plan?.slots ?? []).map((s) => ({ ...s, topic: s.topic ?? `${s.slot}번 이어서 할 말` }));
  if (FAKE === 'slow') {
    await sleep((b.timeout_ms ?? 15000) + 500);
    throw new Error('fake timeout');
  }
  const start = Date.now();
  const cps = b.quick ? FAKE_QUICK_CPS : FAKE_CPS;
  await sleep(cps > 0 ? FAKE_FIRST_MS : FAKE_DELAY_MS);
  if (FAKE === 'fail') throw new Error('fake api error');
  const usage = { input_tokens: 700, output_tokens: 300, cache_read_input_tokens: 2500, cache_creation_input_tokens: 0 };
  if (FAKE === 'refusal') return { stop_reason: 'refusal', stop_details: { category: 'general_harms' }, model: 'fake', content: [], usage };
  const first = slots[0]?.topic ?? '';
  const heard = user.player_said;
  const out = {
    npc_line:
      FAKE === 'ban' ? '하트 이야기를 해 볼까.' : heard === undefined ? (user.flow ? '' : `요즘은 ${first.slice(0, 20)} 생각을 해요.`) : FAKE === 'bad' ? '긴 글 '.repeat(30) : `${heard.slice(0, 30)} 하는 말, 잘 들었어요.`,
    choices:
      heard !== undefined
        ? [{ slot: 1, text: heard.includes('좋') ? 'like' : heard.includes('싫') ? 'dislike' : 'neutral', reply: '' }]
        : slots.map((s) => ({
            slot: s.slot,
            text: FAKE === 'bad' ? s.topic.repeat(3).slice(0, 30) : s.topic.slice(0, 18),
            reply: FAKE === 'badreply' && s.slot === 1 ? '긴 글 '.repeat(30)
              : `${s.effect} 쪽 대답입니다.${cps > 0 ? ' 오늘은 해가 지기 전에 하던 일을 마치려고 해요.' : ''}${s.reply_style === '묻기' ? ' 어떠세요?' : ''}`,
          })),
    ...(b.memo ? { memo: /좋아|싫어/.test(heard ?? user.remember_from ?? '') ? (heard ?? user.remember_from ?? '').slice(0, 30) : '' } : {}),
  };
  const text = JSON.stringify(b.quick ? {
    npc_line: out.npc_line,
    choices: out.choices.map(({ slot, text }) => ({ slot, text })),
    replies: heard === undefined ? out.choices.map(({ slot, reply }) => ({ slot, reply })) : [],
    memo: out.memo,
  } : out);
  // 속도를 지정하지 않으면 기존 시험의 총 대기 시간을 지킨다.
  const step = cps > 0 ? Math.max(1, Math.round(cps / 25)) : 8;
  for (let i = 1; i < text.length; i += step) {
    if (cps > 0) {
      const due = FAKE_FIRST_MS + (i - 1) * 1000 / cps;
      if (due > (b.timeout_ms ?? 15000)) throw new Error('fake timeout');
      await sleep(Math.max(0, start + due - Date.now()));
    }
    const part = text.slice(0, i);
    if (b.quick) progress.text(part);
    if (FAKE === 'cut' && earlyChoices(part)) throw new Error('fake disconnect');
  }
  if (b.quick) progress.text(text);
  return { stop_reason: 'end_turn', model: 'fake', content: [{ type: 'text', text }], usage };
}

async function callClaude(b: Begin, said: boolean, progress: Progress): Promise<Reply> {
  const [common = '', card = '', judge] = b.system ?? [];
  // 생각 끔(between_tools), effort low, 구조화 출력, system 블록 캐시(정리본 6-3). 앞의 둘은 두 가지 부르기가 같은 글이라 캐시를 함께 쓴다. fallbacks는 cyber·frontier_llm 거절일 때만 Claude Sonnet 5로 다시 돈다.
  const params = {
    model: MODEL,
    max_tokens: MAX_TOKENS,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    thinking: { type: 'between_tools' },
    output_config: { effort: 'low', format: { type: 'json_schema', schema: b.quick ? quickSchema(b.memo) : b.memo ? MEMO_SCHEMA : TURN_SCHEMA } },
    system: (said && judge ? [common, card, judge] : [common, card]).map((text) => ({ type: 'text', text, cache_control: { type: 'ephemeral' } })),
    messages: [{ role: 'user', content: b.user ?? '{}' }],
  };
  if (b.quick) {
    const timeout = b.timeout_ms ?? 15000;
    // SDK의 요청 제한과 별도로, 첫 응답 뒤 조각이 끊겼을 때도 전체 시간을 제한한다.
    // deno-lint-ignore no-explicit-any
    const stream = claude().beta.messages.stream(params as any, { timeout, maxRetries: 0 });
    const timer = setTimeout(() => stream.abort(), timeout);
    let stopped = false;
    try {
      stream.on('text', (_, snapshot) => progress.text(snapshot));
      stream.on('streamEvent', (event, snapshot) => {
        progress.partial = snapshot as unknown as Reply;
        if (event.type === 'message_stop') stopped = true;
      });
      const message = await stream.finalMessage();
      if (!stopped) throw new Error('incomplete stream');
      return message as unknown as Reply;
    } finally {
      clearTimeout(timer);
    }
  }
  // deno-lint-ignore no-explicit-any
  const res = await claude().beta.messages.create(params as any, { timeout: b.timeout_ms ?? 15000, maxRetries: 0 });
  return res as unknown as Reply;
}

function usageOf(r: Reply | null, started: number) {
  return {
    model: r?.model ?? MODEL,
    input_tokens: r?.usage.input_tokens ?? 0,
    output_tokens: r?.usage.output_tokens ?? 0,
    cache_read_input_tokens: r?.usage.cache_read_input_tokens ?? 0,
    cache_creation_input_tokens: r?.usage.cache_creation_input_tokens ?? 0,
    latency_ms: Date.now() - started,
  };
}

function reasonOf(e: unknown) {
  if (e instanceof Anthropic.APIError) return `api ${e.status ?? '-'} ${e.name}`.slice(0, 200);
  return `error ${e instanceof Error ? e.name + ' ' + e.message : String(e)}`.slice(0, 200);
}

/** pending 하나(선택지 턴 또는 직접 한 말)를 끝낸다. 화면에 돌려줄 모양을 돌려준다. */
async function make(b: Begin, said: boolean, early?: (data: unknown) => void): Promise<unknown> {
  const turn = b.turn!;
  const started = Date.now();
  let saving: Promise<void> | undefined;
  let rejected = false;
  /** 선택지를 화면에 보낸 때(ms). 기록에만 남긴다 */
  let early_ms: number | undefined;
  const progress: Progress = {
    partial: null,
    text(snapshot) {
      if (!early || said || saving) return;
      const options = earlyChoices(snapshot);
      if (!options) return;
      // 모델은 계속 쓰게 두고, 완료와 실패 모두 이 저장이 끝난 뒤 처리한다.
      saving = rpc<Begin>('ai_talk_early', { turn, options }).then((view) => {
        if (view.state === 'turn') {
          early(view);
          early_ms = Date.now() - started;
        } else rejected = true;
      }).catch(() => console.log(JSON.stringify({ fn: 'ai-talk', turn, result: 'early-error' })));
    },
  };
  let res: Reply;
  try {
    res = FAKE ? await fakeReply(b, progress) : await callClaude(b, said, progress);
  } catch (e) {
    // API 오류, 키 오류, 한도, 시간 넘김: 서버 잇단 실패로 센다
    await saving;
    const reason = b.quick && !(e instanceof Anthropic.APIError) ? 'stream error' : reasonOf(e);
    const usage = usageOf(progress.partial, started);
    console.log(JSON.stringify({ fn: 'ai-talk', said, turn, result: 'api-fail', reason, ms: Date.now() - started }));
    return said
      ? await rpc('ai_say_fail', { say: turn, reason, usage, api_error: true })
      : await rpc('ai_talk_fail', { turn, reason, usage, api_error: true });
  }
  await saving;
  const usage = usageOf(res, started);
  console.log(JSON.stringify({ fn: 'ai-talk', said, turn, stop: res.stop_reason, early_ms, ...usage }));
  let out: unknown = null;
  let why: string | null = null;
  if (res.stop_reason === 'refusal') why = `refusal ${res.stop_details?.category ?? 'none'}`;
  else if (res.stop_reason !== 'end_turn') why = `stop ${res.stop_reason}`;
  else if (rejected) why = 'check choices';
  else {
    try {
      out = JSON.parse(res.content.find((c) => c.type === 'text')?.text ?? '');
    } catch {
      // 아래에서 모양 탈락
    }
    if (b.quick) out = joinReplies(out, said);
    if (!shapeOk(out, b.memo === true)) why = 'check json';
  }
  const ok = why === null ? (out as Turn) : null;
  if (!ok && !said) return await rpc('ai_talk_fail', { turn, reason: why, usage, api_error: false });
  // 판단이 없거나 세 가지 밖이면 SQL이 보통으로 본다. 직접 한 말은 대답을 쓸 수 없어도 SQL이 그 NPC의 talk_dodge 한 줄로 대신한다
  const done = said
    ? await rpc('ai_say_finish', { say: turn, answer: ok?.npc_line ?? null, usage, why, judge: ok?.choices[0]?.text ?? null })
    : await rpc('ai_talk_finish', { turn, said: ok!.npc_line, options: ok!.choices, usage });
  // 선택지 턴에서는 앞서 실제로 고른 말이 있어야 기억한다. 새 선택지는 아직 하지 않은 말이다.
  if (ok?.memo && (said || JSON.parse(b.user ?? '{}').remember_from)) later(note(turn, ok.memo));
  return done;
}

/** 화면이 연결을 끊거나 답을 먼저 보내도 끝까지 한다 */
function later(work: Promise<unknown>) {
  if (typeof EdgeRuntime !== 'undefined') EdgeRuntime.waitUntil(work);
}

/** 기억 메모를 넘긴다(대답을 저장한 뒤). 실패해도 대화에는 영향이 없다. 기록에는 결과 낱말만 */
async function note(turn: string, memo: string) {
  try {
    console.log(JSON.stringify({ fn: 'ai-talk', turn, memo: await rpc<string>('ai_memo_note', { turn, memo }) }));
  } catch (e) {
    console.log(JSON.stringify({ fn: 'ai-talk', turn, memo: 'error', reason: reasonOf(e) }));
  }
}

/** 연결이 닫혀도 저장을 멈추지 않는다. 모델의 원문 대신 SQL이 검사한 화면용 값만 쓴다. */
function streamTurn(b: Begin, said: boolean, origin: string | null) {
  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      const send = (event: string, data: unknown) => {
        try {
          controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
        } catch { /* 창을 닫음 */ }
      };
      later(make(b, said, (view) => send('early', view)).then((view) => {
        send((view as Begin).state === 'fail' ? 'fail' : 'done', view);
      }).catch(() => {
        console.log(JSON.stringify({ fn: 'ai-talk', turn: b.turn, result: 'error' }));
        send('fail', { state: 'fail' });
      }).finally(() => {
        try { controller.close(); } catch { /* 창을 닫음 */ }
      }));
    },
  });
  return new Response(body, { headers: {
    ...cors(origin), 'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform', 'X-Accel-Buffering': 'no',
  } });
}

Deno.serve(async (req) => {
  const origin = req.headers.get('Origin');
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(origin) });
  if (req.method !== 'POST') return reply({ error: 'method' }, 405, origin);
  const text = await req.text();
  if (text.length > BODY_MAX) return reply({ error: 'too large' }, 413, origin);
  const ask = parseAsk(text);
  if (!ask) return reply({ error: 'bad request' }, 400, origin);
  try {
    const who = await signedIn(req);
    if (!who) return reply({ error: 'not signed in' }, 401, origin);
    const said = ask.say !== null;
    const begin = said
      ? await rpc<Begin>('ai_say_begin', { who, target_npc: ask.npc, said: ask.say, quick: ask.stream, snow: ask.snow, request: ask.request })
      : await rpc<Begin>('ai_talk_begin', {
          who,
          target_npc: ask.npc,
          quick: ask.stream,
          shown: ask.shown,
          first_in_window: ask.first,
          snow: ask.snow,
          request: ask.request,
        });
    if (begin.state !== 'make') return reply(begin, 200, origin);
    if (ask.stream && begin.quick) return streamTurn(begin, said, origin);
    const work = make(begin, said).catch((e) => {
      console.log(JSON.stringify({ fn: 'ai-talk', turn: begin.turn, result: 'error', reason: reasonOf(e) }));
      return { state: 'fail' };
    });
    // 화면이 창을 닫아 연결이 끊겨도 끝까지 적는다
    later(work);
    return reply(await work, 200, origin);
  } catch (e) {
    console.log(JSON.stringify({ fn: 'ai-talk', result: 'error', reason: reasonOf(e) }));
    return reply({ state: 'fail' }, 500, origin);
  }
});
