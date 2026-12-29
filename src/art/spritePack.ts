/** 처음 읽는 그림 묶음의 주소(scripts/sprite-pack.ts). 개발 서버에서는 빈 글자다. */
declare const __SPRITE_PACK__: string;

/** 묶음을 두는 Cache Storage 이름. 주소에 내용의 해시가 있어 한 번 받으면 다시 묻지 않는다. */
const STORE = 'sandbox-sprites';
/** 이만큼 아무것도 오지 않으면 끊고 다시 받는다(제가 정한 것) */
const STALL_MS = 15_000;

/** 묶음을 이름마다 나눈다. 덜 받았거나 깨졌으면 null */
async function split(pack: Blob) {
  try {
    const size = new DataView(await pack.slice(0, 4).arrayBuffer()).getUint32(0, true);
    const files = new Map<string, Blob>();
    let at = 4 + size;
    for (const [name, length] of JSON.parse(await pack.slice(4, at).text()) as [string, number][]) files.set(name, pack.slice(at, (at += length)));
    return at === pack.size ? files : null;
  } catch {
    return null;
  }
}

async function download() {
  const stop = new AbortController();
  let timer = window.setTimeout(() => stop.abort(), STALL_MS);
  try {
    const res = await fetch(__SPRITE_PACK__, { signal: stop.signal });
    if (!res.ok || !res.body) return null;
    const reader = res.body.getReader();
    const parts: Uint8Array<ArrayBuffer>[] = [];
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return new Blob(parts);
      parts.push(value);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => stop.abort(), STALL_MS);
    }
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
}

/** 새 묶음을 두고 옛 판의 묶음을 지운다. 둘 자리가 없으면 다음에 다시 받는다. */
async function keep(store: Cache, pack: Blob) {
  try {
    await store.put(__SPRITE_PACK__, new Response(pack));
    const now = new URL(__SPRITE_PACK__, location.href).href;
    for (const old of await store.keys()) if (old.url !== now) await store.delete(old);
  } catch {
    // 두지 못해도 이번 접속에는 받은 것을 그대로 쓴다.
  }
}

/** 처음 읽는 그림 묶음(이름 → 그림 파일). 묶음이 없거나 두 번 받아도 안 되면 null이고, 그때는 그림을 하나씩 읽는다. */
export async function openSpritePack(): Promise<Map<string, Blob> | null> {
  if (!__SPRITE_PACK__) return null;
  // 사생활 보호 창처럼 Cache Storage를 쓸 수 없는 곳에서는 두지 않고 받기만 한다.
  let store: Cache | null = null;
  try {
    store = await caches.open(STORE);
    const saved = await store.match(__SPRITE_PACK__);
    const files = saved && (await split(await saved.blob()));
    if (files) return files;
  } catch {
    // 새로 받는다.
  }
  for (let tries = 0; tries < 2; tries++) {
    const pack = await download();
    const files = pack && (await split(pack));
    if (!files) continue;
    if (store) void keep(store, pack);
    return files;
  }
  return null;
}
