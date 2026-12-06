import { NOTICE_TITLE, UPDATES, updateLines, type Update } from '../updates';
import { element } from './dom';
import { Modal } from './modal';

/** 한 번에 보여 줄 날짜 수. 더 밀린 것은 게시판 공지에서 본다. */
const MAX_SHOWN = 3;

interface Day {
  date: string;
  items: Update['items'];
  /** 이 날짜 앞까지의 항목 수 */
  before: number;
}

/** UPDATES를 날짜로 묶는다. 예전에는 같은 날 배포마다 따로 적었고, 지금은 같은 날짜 묶음에 항목을 덧붙인다. */
function days(): Day[] {
  const out: Day[] = [];
  let count = 0;
  for (const { date, items } of UPDATES) {
    const last = out[out.length - 1];
    if (last && last.date === date) last.items = [...last.items, ...items];
    else out.push({ date, items: [...items], before: count });
    count += items.length;
  }
  return out;
}

/**
 * 이 브라우저에 남은, 본 항목 수. 남은 것이 없으면 null.
 * 2026-12-06 전에는 본 UPDATES 묶음 수를 `seen-updates:`에 남겼다. 같은 날 여러 번 배포하면 한 묶음에 항목만 늘어 창이 안 떴다.
 * 그 값만 있으면 마지막으로 본 묶음 앞까지를 본 것으로 옮긴다(마지막 묶음은 그 뒤 항목이 늘었을 수 있어 한 번 더 보인다, PM 결정).
 */
function readSeen(key: string, oldKey: string): number | null {
  try {
    const saved = Number(localStorage.getItem(key) ?? NaN);
    if (Number.isFinite(saved)) return Math.max(0, Math.floor(saved));
    const old = Number(localStorage.getItem(oldKey) ?? NaN);
    if (Number.isFinite(old)) {
      const seenEntries = Math.min(UPDATES.length, Math.max(0, Math.floor(old))) - 1;
      return UPDATES.slice(0, Math.max(0, seenEntries)).reduce((sum, u) => sum + u.items.length, 0);
    }
  } catch {
    // 저장소를 못 쓰는 브라우저면 매번 가장 최근 날짜만 보인다.
  }
  return null;
}

function saveSeen(key: string, oldKey: string, total: number) {
  try {
    localStorage.setItem(key, String(total));
    localStorage.removeItem(oldKey);
  } catch {
    // 못 남기면 다음에 또 보인다.
  }
}

/**
 * 접속하거나 새로고침했을 때 아직 안 본 업데이트 항목이 있으면 창으로 띄운다(2026-11-13 사용자 요청).
 * 본 항목 수는 이 브라우저의 localStorage에 사람마다 남긴다. 처음 들어온 사람에게는 가장 최근 날짜만 보인다.
 * 항목 수가 늘 때만 뜬다. 있던 항목의 글만 고친 배포로는 뜨지 않는다.
 */
export function showWhatsNew(root: HTMLElement, playerId: string) {
  const key = `seen-update-items:${playerId}`;
  const oldKey = `seen-updates:${playerId}`;
  const all = days();
  const lastDay = all[all.length - 1];
  if (!lastDay) return;
  const total = lastDay.before + lastDay.items.length;
  const seen = readSeen(key, oldKey);
  if (seen !== null && seen >= total) {
    // 항목을 합치거나 뺀 배포 뒤에는 남은 수가 더 크다. 지금 수로 맞춰 다음에 늘어난 항목을 놓치지 않게 한다.
    if (seen > total) saveSeen(key, oldKey, total);
    return;
  }

  const seenUpTo = seen ?? lastDay.before;
  const firstNew = all.findIndex((day) => day.before + day.items.length > seenUpTo);
  if (firstNew < 0) return;
  const from = Math.max(firstNew, all.length - MAX_SHOWN);
  const modal = new Modal(root, 'whats-new', '자리 비운 사이 바뀐 것');
  const list = element('whats-new-list', modal.box);
  for (const day of all.slice(from).reverse()) {
    element('whats-new-date', list).textContent = day.date;
    const ul = element('whats-new-items', list, 'ul');
    // 그날 일부를 이미 봤으면 새 항목을 앞에, 본 항목을 그 뒤에 둔다.
    const cut = Math.min(day.items.length, Math.max(0, seenUpTo - day.before));
    for (const item of [...day.items.slice(cut), ...day.items.slice(0, cut)]) {
      const { text, details } = updateLines(item);
      const li = element('', ul, 'li');
      li.textContent = text;
      // 자세한 줄(2026-11-30): 제목 아래 '- ' 작은 줄
      if (details.length) {
        const sub = element('update-details', li, 'ul');
        for (const line of details) element('', sub, 'li').textContent = line;
      }
    }
  }
  // 보이지 않은 앞 날짜의 안 본 항목 수
  const older = Math.max(0, all[from].before - seenUpTo);
  element('whats-new-more', modal.box).textContent =
    older > 0 ? `이보다 앞선 ${older}건은 게시판 공지 "${NOTICE_TITLE}"에서 볼 수 있습니다.` : `지난 내역은 게시판 공지 "${NOTICE_TITLE}"에 다 있습니다.`;
  modal.button('확인', () => undefined, true);
  modal.whenClosed(() => saveSeen(key, oldKey, total));
}
