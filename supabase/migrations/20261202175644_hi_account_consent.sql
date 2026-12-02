-- Additive, isolated first slice. No BOET schemas, auth settings, or existing tables are changed.
-- Publish a legally reviewed consent version separately; there is intentionally no default text.
create table public.hi_consent_versions (
  id uuid primary key default gen_random_uuid(),
  version text not null unique check (length(trim(version)) between 1 and 100),
  title text not null check (length(trim(title)) between 1 and 200),
  body text not null check (length(trim(body)) between 1 and 20000),
  published_at timestamptz,
  created_at timestamptz not null default now()
);
create table public.hi_consent_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id),
  version_id uuid not null references public.hi_consent_versions(id),
  decision text not null check (decision in ('agreed', 'declined', 'withdrawn')),
  recorded_at timestamptz not null default clock_timestamp()
);
create index hi_consent_events_user_id_id_idx on public.hi_consent_events (user_id, id desc);
create table public.hi_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '' check (length(full_name) <= 200),
  phone text not null default '' check (length(phone) <= 40),
  gender text not null default '' check (length(gender) <= 100),
  date_of_birth date,
  country text not null default '' check (length(country) <= 100),
  state text not null default '' check (length(state) <= 100),
  city text not null default '' check (length(city) <= 100),
  address text not null default '' check (length(address) <= 500),
  updated_at timestamptz not null default now()
);

alter table public.hi_consent_versions enable row level security;
alter table public.hi_consent_events enable row level security;
alter table public.hi_profiles enable row level security;
revoke all on public.hi_consent_versions, public.hi_consent_events, public.hi_profiles from anon, authenticated;
grant select on public.hi_consent_versions, public.hi_consent_events, public.hi_profiles to authenticated;
grant insert (user_id, full_name, phone, gender, date_of_birth, country, state, city, address),
      update (full_name, phone, gender, date_of_birth, country, state, city, address) on public.hi_profiles to authenticated;

create policy hi_published_consent_read on public.hi_consent_versions for select to authenticated using (published_at is not null and published_at <= now());
create policy hi_own_consent_events_read on public.hi_consent_events for select to authenticated using (user_id = (select auth.uid()));
create policy hi_own_profile_read on public.hi_profiles for select to authenticated using (user_id = (select auth.uid()));

-- SECURITY DEFINER bypasses RLS solely to check the calling user's own latest event.
create function public.hi_has_current_consent() returns boolean
language sql stable security definer set search_path = pg_catalog, public
as $$
  select coalesce((select e.decision = 'agreed' and e.version_id = (
    select v.id from public.hi_consent_versions v where v.published_at <= now()
    order by v.published_at desc, v.id desc limit 1
  ) from public.hi_consent_events e where e.user_id = auth.uid() order by e.id desc limit 1), false)
$$;
revoke all on function public.hi_has_current_consent() from public, anon;
grant execute on function public.hi_has_current_consent() to authenticated;
create policy hi_profile_insert_with_consent on public.hi_profiles for insert to authenticated
with check (user_id = (select auth.uid()) and public.hi_has_current_consent());
create policy hi_profile_update_with_consent on public.hi_profiles for update to authenticated
using (user_id = (select auth.uid()) and public.hi_has_current_consent())
with check (user_id = (select auth.uid()) and public.hi_has_current_consent());

-- Append-only to ordinary users. Client cannot choose user_id, event time or historical version.
create function public.hi_record_consent(p_version_id uuid, p_decision text) returns void
language plpgsql security definer set search_path = pg_catalog, public
as $$
declare v_latest uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  if p_decision is null or p_decision not in ('agreed','declined','withdrawn') then raise exception 'Invalid consent decision'; end if;
  select id into v_latest from public.hi_consent_versions where published_at <= now() order by published_at desc, id desc limit 1;
  if v_latest is null or p_version_id is distinct from v_latest then raise exception 'Consent version is not current'; end if;
  insert into public.hi_consent_events(user_id, version_id, decision) values (auth.uid(), v_latest, p_decision);
end;
$$;
revoke all on function public.hi_record_consent(uuid, text) from public, anon;
grant execute on function public.hi_record_consent(uuid, text) to authenticated;

-- Published consent text cannot be silently rewritten; publish a new version instead.
create function public.hi_protect_published_consent() returns trigger
language plpgsql set search_path = pg_catalog, public as $$
begin
  if old.published_at is not null then raise exception 'Published consent versions are immutable'; end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;
create trigger hi_consent_version_immutable before update or delete on public.hi_consent_versions
for each row execute function public.hi_protect_published_consent();
create function public.hi_touch_profile() returns trigger
language plpgsql set search_path = pg_catalog, public as $$ begin new.updated_at = now(); return new; end $$;
create trigger hi_profile_updated before update on public.hi_profiles for each row execute function public.hi_touch_profile();
