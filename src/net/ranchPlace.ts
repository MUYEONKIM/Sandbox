import { barnNo, setRanch, settleRanch } from '../game/ranchGate';
import { supabase } from './supabase';

/** 목장이 열렸는지와 축사의 크기를 받는다. 번호를 적지 않으면 내 축사다. 못 받으면 가진 값을 그대로 둔다(처음이면 닫혀 있다). 달라졌으면 true */
export async function readRanch(barn?: number): Promise<boolean> {
  const { data, error } = await supabase.rpc('ranch_state', barn ? { barn_no: barn } : {});
  if (error || !data || typeof data !== 'object') return false;
  const { on, barn: no, level } = data as { on?: unknown; barn?: unknown; level?: unknown };
  return setRanch({ on: on === true, barn: Number(no) || 0, level: Number(level) || 1 }, !barn);
}

/** 접속할 때 한 번: 내 것을 받고, 축사에서 접속하면 그 축사의 크기도 받는다. 3초를 넘기면 이번 접속에서는 닫힌 채로 둔다. */
export async function firstRanch(map: string): Promise<void> {
  const barn = barnNo(map);
  const read = Promise.all([readRanch(), barn ? readRanch(barn) : false]).catch(() => false);
  await Promise.race([read, new Promise((done) => setTimeout(done, 3000))]);
  settleRanch();
}
