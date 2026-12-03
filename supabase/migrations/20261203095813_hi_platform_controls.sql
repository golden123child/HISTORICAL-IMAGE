-- Cross-organization administration: metadata only and audited emergency pause.
-- Does not grant an administrator access to participant responses or payment data.
create table public.hi_platform_control_audit (
  id bigint generated always as identity primary key,
  actor_id uuid not null references auth.users(id),
  action text not null check (action in ('pause_survey')),
  survey_id uuid not null references public.hi_surveys(id),
  reason text not null check (length(btrim(reason)) between 10 and 500),
  occurred_at timestamptz not null default clock_timestamp()
);
alter table public.hi_platform_control_audit enable row level security;
revoke all on public.hi_platform_control_audit from public, anon, authenticated;
grant select on public.hi_platform_control_audit to authenticated;
create policy hi_platform_control_audit_admin_read on public.hi_platform_control_audit
 for select to authenticated using (public.hi_is_platform_admin());

create function public.hi_platform_overview()
returns table(organizations bigint, surveys bigint, active_surveys bigint, submitted_responses bigint)
language plpgsql stable security definer set search_path=pg_catalog,public as $$
begin
 if auth.uid() is null or not public.hi_is_platform_admin() then raise exception 'Not authorized' using errcode='42501'; end if;
 return query select (select count(*) from public.hi_organizations),
   (select count(*) from public.hi_surveys),
   (select count(*) from public.hi_surveys where status='active'),
   (select count(*) from public.hi_submissions where status='submitted');
end $$;

-- Keyset pagination prevents silently hiding surveys once the first page fills.
create function public.hi_platform_surveys(p_before timestamptz default null, p_before_id uuid default null)
returns table(id uuid, organization_name text, title text, status text, created_at timestamptz)
language plpgsql stable security definer set search_path=pg_catalog,public as $$
begin
 if auth.uid() is null or not public.hi_is_platform_admin() then raise exception 'Not authorized' using errcode='42501'; end if;
 if (p_before is null) <> (p_before_id is null) then raise exception 'Invalid page cursor'; end if;
 return query select s.id,o.name,s.title,s.status,s.created_at
 from public.hi_surveys s join public.hi_organizations o on o.id=s.organization_id
 where p_before is null or (s.created_at,s.id)<(p_before,p_before_id)
 order by s.created_at desc,s.id desc limit 51;
end $$;

-- Pause only. Resuming and other survey changes remain subject to org permissions.
create function public.hi_platform_pause_survey(p_survey uuid,p_reason text)
returns void language plpgsql security definer set search_path=pg_catalog,public as $$
declare s public.hi_surveys%rowtype;
begin
 if auth.uid() is null or not public.hi_is_platform_admin() then raise exception 'Not authorized' using errcode='42501'; end if;
 if p_reason is null or length(btrim(p_reason)) not between 10 and 500 then raise exception 'Provide a reason of 10 to 500 characters'; end if;
 select * into s from public.hi_surveys where id=p_survey for update;
 if not found then raise exception 'Survey not found'; end if;
 if s.status <> 'active' then raise exception 'Only an active survey can be paused'; end if;
 update public.hi_surveys set status='paused',updated_at=clock_timestamp() where id=s.id;
 insert into public.hi_platform_control_audit(actor_id,action,survey_id,reason) values(auth.uid(),'pause_survey',s.id,btrim(p_reason));
end $$;
revoke all on function public.hi_platform_overview(),public.hi_platform_surveys(timestamptz,uuid),public.hi_platform_pause_survey(uuid,text) from public,anon;
grant execute on function public.hi_platform_overview(),public.hi_platform_surveys(timestamptz,uuid),public.hi_platform_pause_survey(uuid,text) to authenticated;
