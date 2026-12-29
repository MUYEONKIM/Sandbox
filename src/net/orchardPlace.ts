import { setOrchardOpen } from '../game/orchardGate';
import { supabase } from './supabase';

export async function readOrchardGate() {
  const { data, error } = await supabase.rpc('orchard_enabled').abortSignal(AbortSignal.timeout(3000));
  setOrchardOpen(!error && data === true);
}
