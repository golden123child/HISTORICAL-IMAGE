-- Run only against an isolated development/test database as a privileged role.
-- Synthetic users, consent and profiles are rolled back. Do not run against production.
begin;
create temp table hi_test_ids (u1 uuid, u2 uuid, version_id uuid);
insert into hi_test_ids values (gen_random_uuid(), gen_random_uuid(), gen_random_uuid());
insert into auth.users (id, email) select u1, u1::text || '@example.invalid' from hi_test_ids
union all select u2, u2::text || '@example.invalid' from hi_test_ids;
insert into public.hi_consent_versions (id, version, title, body, published_at)
select version_id, 'rls-test-' || version_id, 'Test', 'Synthetic test text', now() from hi_test_ids;
grant select on hi_test_ids to authenticated;
set local role authenticated;
select set_config('request.jwt.claim.sub', (select u1::text from hi_test_ids), true);
do $$ begin
  if public.hi_has_current_consent() then raise exception 'consent incorrectly granted'; end if;
  begin
    insert into public.hi_profiles(user_id, full_name) select u1, 'Synthetic' from hi_test_ids;
    raise exception 'profile insert before consent unexpectedly succeeded';
  exception when insufficient_privilege then null; end;
  begin
    insert into public.hi_consent_events(user_id,version_id,decision) select u1,version_id,'agreed' from hi_test_ids;
    raise exception 'direct event insert unexpectedly succeeded';
  exception when insufficient_privilege then null; end;
end $$;
select public.hi_record_consent((select version_id from hi_test_ids), 'agreed');
insert into public.hi_profiles(user_id,full_name) select u1,'Synthetic' from hi_test_ids;
do $$ begin if not public.hi_has_current_consent() then raise exception 'consent not granted'; end if; end $$;
select set_config('request.jwt.claim.sub', (select u2::text from hi_test_ids), true);
do $$ begin
  if exists(select 1 from public.hi_profiles) then raise exception 'cross-user profile visible'; end if;
  if exists(select 1 from public.hi_consent_events) then raise exception 'cross-user consent visible'; end if;
end $$;
select set_config('request.jwt.claim.sub', (select u1::text from hi_test_ids), true);
select public.hi_record_consent((select version_id from hi_test_ids), 'withdrawn');
do $$ declare n integer; begin
  if public.hi_has_current_consent() then raise exception 'withdrawal failed'; end if;
  update public.hi_profiles set full_name='Must not save'; get diagnostics n = row_count;
  if n <> 0 then raise exception 'profile updated after withdrawal'; end if;
end $$;
rollback;
