-- Restrictive policies supplement the existing owner checks. Only test factors
-- for the caller, without granting client roles access to auth.mfa_factors.
create schema if not exists private;
create or replace function private.trip_assurance_ok()
returns boolean language sql stable security definer set search_path = ''
as $$
  select auth.uid() is not null and (
    coalesce(auth.jwt()->>'aal', '') = 'aal2'
    or not exists (
      select 1 from auth.mfa_factors
      where user_id = auth.uid() and status = 'verified'
    )
  );
$$;
revoke all on function private.trip_assurance_ok() from public;
grant usage on schema private to authenticated;
grant execute on function private.trip_assurance_ok() to authenticated;

do $$
declare
  target text;
begin
  foreach target in array array['itineraries', 'trip_registry', 'checklists', 'budgets',
    'draft_items', 'day_photos', 'trip_documents', 'user_preferences']
  loop
    if to_regclass('public.' || target) is not null then
      execute format('drop policy if exists trip_assurance on public.%I', target);
      execute format('create policy trip_assurance on public.%I as restrictive for all to authenticated
        using ((select private.trip_assurance_ok())) with check ((select private.trip_assurance_ok()))', target);
    end if;
  end loop;
end $$;

drop policy if exists trip_assurance on storage.objects;
create policy trip_assurance on storage.objects as restrictive for all to authenticated
using (bucket_id not in ('day-photos', 'draft-screenshots', 'trip-documents') or (select private.trip_assurance_ok()))
with check (bucket_id not in ('day-photos', 'draft-screenshots', 'trip-documents') or (select private.trip_assurance_ok()));
