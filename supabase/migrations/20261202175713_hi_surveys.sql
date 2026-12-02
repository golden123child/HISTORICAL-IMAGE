-- Separate development foundation; the legacy local-only app is unaffected.
create table public.hi_organizations (
 id uuid primary key default gen_random_uuid(), name text not null check (length(trim(name)) between 1 and 120), created_at timestamptz not null default now()
);
create table public.hi_organization_members (
 organization_id uuid not null references public.hi_organizations(id), user_id uuid not null references auth.users(id),
 role text not null check (role in ('owner','admin','reviewer')), created_at timestamptz not null default now(), primary key (organization_id,user_id)
);
create table public.hi_surveys (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.hi_organizations(id),
 title text not null check (length(trim(title)) between 1 and 160), description text not null default '' check (length(description)<=2000),
 question text not null check (length(trim(question)) between 1 and 1000),
 status text not null default 'draft' check (status in ('draft','active','paused','closed','archived')),
 max_participants integer check (max_participants between 1 and 100000), created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index hi_surveys_org_created on public.hi_surveys(organization_id, created_at desc);
create table public.hi_submissions (
 id uuid primary key default gen_random_uuid(), survey_id uuid not null references public.hi_surveys(id),
 user_id uuid not null references auth.users(id), answer text not null default '' check(length(answer)<=10000),
 status text not null default 'draft' check(status in ('draft','submitted')),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(), submitted_at timestamptz,
 unique(survey_id,user_id)
);
create index hi_submissions_survey_status on public.hi_submissions(survey_id,status);
alter table public.hi_organizations enable row level security;
alter table public.hi_organization_members enable row level security;
alter table public.hi_surveys enable row level security;
alter table public.hi_submissions enable row level security;
revoke all on public.hi_organizations, public.hi_organization_members, public.hi_surveys, public.hi_submissions from public, anon, authenticated;
grant select on public.hi_organizations, public.hi_organization_members, public.hi_surveys, public.hi_submissions to authenticated;

create function public.hi_is_org_member(p_org uuid) returns boolean language sql stable security definer set search_path=pg_catalog,public as $$
 select exists(select 1 from public.hi_organization_members where organization_id=p_org and user_id=auth.uid())
$$;
create function public.hi_can_manage_org(p_org uuid) returns boolean language sql stable security definer set search_path=pg_catalog,public as $$
 select exists(select 1 from public.hi_organization_members where organization_id=p_org and user_id=auth.uid() and role in ('owner','admin'))
$$;
revoke all on function public.hi_is_org_member(uuid), public.hi_can_manage_org(uuid) from public, anon;
grant execute on function public.hi_is_org_member(uuid), public.hi_can_manage_org(uuid) to authenticated;
create policy hi_org_read on public.hi_organizations for select to authenticated using (public.hi_is_org_member(id));
create policy hi_members_read on public.hi_organization_members for select to authenticated using (user_id=(select auth.uid()));
create policy hi_survey_read on public.hi_surveys for select to authenticated using (public.hi_is_org_member(organization_id));
create policy hi_submission_read on public.hi_submissions for select to authenticated using (user_id=(select auth.uid()) or exists(select 1 from public.hi_surveys s where s.id=survey_id and public.hi_is_org_member(s.organization_id)));

-- The unguessable survey UUID is a shareable capability; no global active-survey list is exposed.
create function public.hi_get_active_survey(p_survey uuid) returns table(id uuid,title text,description text,question text)
language sql stable security definer set search_path=pg_catalog,public as $$
 select s.id,s.title,s.description,s.question from public.hi_surveys s
 where s.id=p_survey and s.status='active' and auth.uid() is not null and public.hi_has_current_consent()
$$;
revoke all on function public.hi_get_active_survey(uuid) from public,anon;
grant execute on function public.hi_get_active_survey(uuid) to authenticated;

create function public.hi_create_organization(p_name text) returns uuid language plpgsql security definer set search_path=pg_catalog,public as $$
declare v_id uuid;
begin
 if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
 if p_name is null or length(trim(p_name)) not between 1 and 120 then raise exception 'Enter an organization name'; end if;
 insert into public.hi_organizations(name) values(trim(p_name)) returning id into v_id;
 insert into public.hi_organization_members(organization_id,user_id,role) values(v_id,auth.uid(),'owner');
 return v_id;
end $$;
create function public.hi_create_survey(p_org uuid,p_title text,p_description text,p_question text,p_max integer) returns uuid language plpgsql security definer set search_path=pg_catalog,public as $$
declare v_id uuid;
begin
 if not public.hi_can_manage_org(p_org) then raise exception 'Not authorized' using errcode='42501'; end if;
 if p_title is null or length(trim(p_title)) not between 1 and 160 or p_question is null or length(trim(p_question)) not between 1 and 1000 or length(coalesce(p_description,'')) > 2000 or (p_max is not null and p_max not between 1 and 100000) then raise exception 'Invalid survey fields'; end if;
 insert into public.hi_surveys(organization_id,title,description,question,max_participants) values(p_org,trim(p_title),coalesce(p_description,''),trim(p_question),p_max) returning id into v_id;
 return v_id;
end $$;
create function public.hi_set_survey_status(p_survey uuid,p_status text) returns void language plpgsql security definer set search_path=pg_catalog,public as $$
declare s public.hi_surveys%rowtype;
begin
 select * into s from public.hi_surveys where id=p_survey for update;
 if not found or not public.hi_can_manage_org(s.organization_id) then raise exception 'Not authorized' using errcode='42501'; end if;
 if p_status is null or not ((s.status='draft' and p_status in ('active','archived')) or (s.status='active' and p_status in ('paused','closed')) or (s.status='paused' and p_status in ('active','closed')) or (s.status='closed' and p_status in ('active','archived')) or (s.status='archived' and p_status='closed')) then raise exception 'Invalid status transition'; end if;
 if p_status='active' and s.max_participants is not null and (select count(*) from public.hi_submissions where survey_id=s.id and status='submitted') >= s.max_participants then raise exception 'Participant limit already reached'; end if;
 update public.hi_surveys set status=p_status, updated_at=now() where id=s.id;
end $$;
create function public.hi_save_survey_response(p_survey uuid,p_answer text,p_submit boolean) returns uuid language plpgsql security definer set search_path=pg_catalog,public as $$
declare s public.hi_surveys%rowtype; r public.hi_submissions%rowtype; v_id uuid; n bigint;
begin
 if auth.uid() is null or not public.hi_has_current_consent() then raise exception 'Current consent is required' using errcode='42501'; end if;
 if p_answer is null or length(p_answer)>10000 or p_submit is null or (p_submit and length(trim(p_answer))=0) then raise exception 'Enter a valid response'; end if;
 select * into s from public.hi_surveys where id=p_survey for update;
 if not found or s.status <> 'active' then raise exception 'Survey is not accepting responses'; end if;
 select * into r from public.hi_submissions where survey_id=s.id and user_id=auth.uid();
 if found and r.status='submitted' then raise exception 'Response already submitted'; end if;
 if p_submit and s.max_participants is not null then
  select count(*) into n from public.hi_submissions where survey_id=s.id and status='submitted';
  if n>=s.max_participants then raise exception 'Participant limit reached'; end if;
 end if;
 insert into public.hi_submissions(survey_id,user_id,answer,status,submitted_at) values(s.id,auth.uid(),p_answer,case when p_submit then 'submitted' else 'draft' end,case when p_submit then now() else null end)
 on conflict(survey_id,user_id) do update set answer=excluded.answer,status=excluded.status,submitted_at=excluded.submitted_at,updated_at=now() returning id into v_id;
 if p_submit and s.max_participants is not null and (select count(*) from public.hi_submissions where survey_id=s.id and status='submitted') >= s.max_participants then update public.hi_surveys set status='closed',updated_at=now() where id=s.id; end if;
 return v_id;
end $$;
revoke all on function public.hi_create_organization(text), public.hi_create_survey(uuid,text,text,text,integer), public.hi_set_survey_status(uuid,text), public.hi_save_survey_response(uuid,text,boolean) from public,anon;
grant execute on function public.hi_create_organization(text), public.hi_create_survey(uuid,text,text,text,integer), public.hi_set_survey_status(uuid,text), public.hi_save_survey_response(uuid,text,boolean) to authenticated;
