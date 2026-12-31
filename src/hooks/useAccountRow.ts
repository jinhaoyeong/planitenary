import { useEffect, useRef } from 'react';
import { currentRevision, flushRow, pendingRow, type AccountRow } from '../lib/accountRows';
import { supabase } from '../lib/supabase';

/** Ignore late reads, including reads started before a local write was acknowledged. */
export function useAccountRow(row: AccountRow | null, apply: (value: unknown) => void) {
  const latest = useRef(apply);
  useEffect(() => { latest.current = apply; });
  const { owner, table, key, id } = row ?? {};
  useEffect(() => {
    if (!owner || !table || !key || !id) return;
    const target = { owner, table, key, id };
    let active = true;
    let revision = 0;
    const refresh = async () => {
      const read = ++revision;
      if (pendingRow(target) === 'local') return;
      if (pendingRow(target)) {
        await flushRow(target).catch(() => window.dispatchEvent(new Event('account-write-failed')));
        return;
      }
      const before = localStorage.getItem(key);
      const { data, error } = await supabase.from(table).select('data,updated_at')
        .eq('user_id', owner).eq('id', id).maybeSingle();
      if (error || !data?.data || !active || read !== revision || pendingRow(target)) return;
      if (currentRevision(target, data.updated_at) && before === localStorage.getItem(key)) latest.current(data.data);
    };
    void refresh();
    window.addEventListener('online', refresh);
    window.addEventListener('retry-account-write', refresh);
    const channel = supabase.channel(`${table}-${owner}-${id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table, filter: `id=eq.${id}` }, () => void refresh())
      .subscribe();
    return () => {
      active = false;
      window.removeEventListener('online', refresh);
      window.removeEventListener('retry-account-write', refresh);
      void channel.unsubscribe();
    };
  }, [owner, table, key, id]);
}
