import { assetUrl } from '../assetUrl';
import { composeLook, loadLookBody, parseLook } from '../game/look';
import { fetchLooks } from './look';
import { supabase } from './supabase';

/** 맵에 따로 받을 묶음이 있으면 받아서 돌린다. 있는지는 로그인한 뒤 서버에 한 번만 묻는다. */
const API = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/extras`;
/** 첫 물음을 기다리는 시간. 게임은 기다리지 않는다. */
const ASK_MS = 8_000;
/** 게임의 모든 창보다 위 */
const LAYER = 'position:fixed;inset:0;z-index:20000;pointer-events:none';
interface Extras { at: string[]; sheets?: Record<string, string>; [key: string]: unknown }
interface Loader { label?: string; run(o: object): Promise<{ stop(): void }>; warm(o: object): Promise<unknown> }
/** laid는 화면을 다 덮은 것이고 못 덮었으면 null. label은 다시 여는 단추에 적을 글(묶음이 준다). */
interface Opened { laid: { stop(): void } | null; label?: string }
let asked: { user: string; mine: Promise<Extras | null> } | null = null;
let loader: Promise<Loader | null> | null = null;

/** 404는 받을 것이 없다는 답이라 null, 그 밖의 실패는 던진다. */
async function ask(path: string, body?: string): Promise<Response | null> {
  const token = (await supabase.auth.getSession()).data.session?.access_token;
  if (!token) return null;
  const headers: Record<string, string> = { Authorization: `Bearer ${token}` };
  if (body) headers['Content-Type'] = 'application/json';
  const response = await fetch(API + path, { method: body ? 'POST' : 'GET', headers, body, signal: AbortSignal.timeout(ASK_MS) });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`${response.status}`);
  return response;
}

async function load(): Promise<Loader | null> {
  const response = await ask('/boot.js');
  if (!response) return null;
  const url = URL.createObjectURL(new Blob([await response.text()], { type: 'text/javascript' }));
  return (await import(/* @vite-ignore */ url)) as Loader;
}

/** 로그인한 뒤 한 번. 받을 것이 있는 계정이면 한가할 때 미리 받아 둔다. 답을 받지 못했으면 다음 맵에서 다시 묻는다. */
function askExtras(user: string): Promise<Extras | null> {
  if (asked?.user === user) return asked.mine;
  loader = null;
  const mine = ask('', '{"op":"open"}').then(async (r) => (r ? ((await r.json()) as Extras) : null));
  const now = (asked = { user, mine: mine.catch(() => {
    if (asked === now) asked = null;
    return null;
  }) });
  void now.mine.then((found) => {
    if (found) setTimeout(() => void (loader ??= load()).then((l) => l?.warm({ api: API, sb: supabase })).catch(() => (loader = null)), 20_000);
  });
  return now.mine;
}

/** 묶음이 이름으로 달라는 시트 하나(게임 파일이거나 합성한 꾸밈). 없거나 받지 못하면 null. */
async function sheet(from: string | undefined): Promise<Blob | null> {
  try {
    if (!from) return null;
    if (from.startsWith('sprites/')) {
      const response = await fetch(assetUrl(from));
      return response.ok ? await response.blob() : null;
    }
    const [body, rows] = await Promise.all([loadLookBody(), fetchLooks([from])]);
    const look = rows?.[0] ? parseLook(rows[0].look, body) : null;
    return look && (await new Promise<Blob | null>((done) => composeLook(look, body).toBlob(done)));
  } catch {
    return null;
  }
}

/**
 * 맵에 들어올 때. 받을 것이 없으면(거의 늘) null이고 게임은 그대로 간다.
 * 받는 동안에는 게임이 그대로 보이고, 묶음이 화면을 다 덮은 다음에 답한다. 못 받았거나 그 전에 gone이 울리면 laid가 null이다.
 * 묶음이 스스로 끝나려 하면 leave를 부른다.
 */
export async function openExtras(user: string, map: string, leave: () => void, gone: AbortSignal): Promise<Opened | null> {
  const mine = await askExtras(user);
  if (gone.aborted || !mine?.at.includes(map)) return null;
  const el = document.createElement('div');
  el.className = 'extras';
  el.style.cssText = LAYER;
  document.body.append(el);
  gone.addEventListener('abort', () => el.remove(), { once: true });
  const l = await (loader ??= load()).catch(() => null);
  if (!l) loader = null;
  const made = gone.aborted ? null : await l?.run({ api: API, sb: supabase, el, leave, mine, gone, sheet: (name: string) => sheet(mine.sheets?.[name]) }).catch(() => null);
  if (made && !gone.aborted) return { laid: made, label: l?.label };
  made?.stop();
  el.remove();
  return { laid: null, label: l?.label };
}
