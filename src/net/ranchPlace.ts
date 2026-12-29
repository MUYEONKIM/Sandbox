import { setRanchOpen } from '../game/ranchGate';
import { supabase } from './supabase';

/** 접속할 때 한 번 목장이 열렸는지 받는다. 3초를 넘기거나 못 받으면 이번 접속에서는 닫힌 채로 둔다. */
export async function readRanchGate() {
  const { data, error } = await supabase.rpc('ranch_enabled').abortSignal(AbortSignal.timeout(3000));
  setRanchOpen(!error && data === true);
}
