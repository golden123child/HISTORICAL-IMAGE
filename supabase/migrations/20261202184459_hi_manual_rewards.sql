-- Manual rewards: the platform records administrator decisions; it never transfers money.
-- Existing surveys remain private unless an administrator explicitly opts in.
alter table public.hi_surveys add column discoverable boolean not null default false;
create table public.hi_survey_rewards (
 survey_id uuid primary key references public.hi_surveys(id),
 amount numeric(12,2) not null check(amount>=0), currency text not null check(currency ~ '^[A-Z]{3}$'),
 reward_type text not null check(reward_type in ('cash','airtime','mobile_money','bank_transfer')),
 eligibility_rule text not null check(eligibility_rule in ('submission','manual_review')),
 updated_at timestamptz not null default now()
);
create table public.hi_payment_profiles (
 user_id uuid primary key references auth.users(id), method text not null check(method in ('airtime','mobile_money','bank_transfer','cash_collection')),
 details jsonb not null check(jsonb_typeof(details)='object'), updated_at timestamptz not null default now()
);
create table public.hi_rewards (
 id uuid primary key default gen_random_uuid(), submission_id uuid not null unique references public.hi_submissions(id),
 survey_id uuid not null references public.hi_surveys(id), user_id uuid not null references auth.users(id),
 amount numeric(12,2) not null check(amount>0), currency text not null check(currency ~ '^[A-Z]{3}$'),
 reward_type text not null, status text not null check(status in ('not_eligible','eligible','pending_review','approved_for_payment','paid','rejected','on_hold')),
 payment_method text, payment_details jsonb, payment_reference text, paid_at timestamptz,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index hi_rewards_survey_status on public.hi_rewards(survey_id,status);
create table public.hi_reward_audit (
 id bigint generated always as identity primary key, reward_id uuid references public.hi_rewards(id), actor_id uuid not null references auth.users(id),
 action text not null, before_status text, after_status text, reason text, occurred_at timestamptz not null default clock_timestamp()
);
alter table public.hi_survey_rewards enable row level security;
alter table public.hi_payment_profiles enable row level security;
alter table public.hi_rewards enable row level security;
alter table public.hi_reward_audit enable row level security;
revoke all on public.hi_survey_rewards,public.hi_payment_profiles,public.hi_rewards,public.hi_reward_audit from public,anon,authenticated;
grant select on public.hi_survey_rewards,public.hi_payment_profiles,public.hi_rewards to authenticated;
create policy hi_reward_config_read on public.hi_survey_rewards for select to authenticated using (exists(select 1 from public.hi_surveys s where s.id=survey_id and public.hi_is_org_member(s.organization_id)));
create policy hi_payment_profile_own on public.hi_payment_profiles for select to authenticated using (user_id=auth.uid());
create policy hi_reward_own on public.hi_rewards for select to authenticated using (user_id=auth.uid());

create function public.hi_set_survey_reward(p_survey uuid,p_amount numeric,p_currency text,p_type text,p_rule text,p_discoverable boolean) returns void language plpgsql security definer set search_path=pg_catalog,public as $$
declare s public.hi_surveys%rowtype;
begin
 select * into s from public.hi_surveys where id=p_survey for update;
 if not found or not public.hi_can_manage_org(s.organization_id) then raise exception 'Not authorized' using errcode='42501'; end if;
 if s.status <> 'draft' then raise exception 'Rewards can only be changed while the survey is a draft'; end if;
 if p_discoverable is null then raise exception 'Select a visibility'; end if;
 if p_amount is null or p_amount<0 or p_amount>9999999999.99 or p_amount <> round(p_amount,2) or p_currency is null or p_currency !~ '^[A-Z]{3}$' or p_type is null or p_type not in ('cash','airtime','mobile_money','bank_transfer') or p_rule is null or p_rule not in ('submission','manual_review') then raise exception 'Invalid reward configuration'; end if;
 insert into public.hi_survey_rewards(survey_id,amount,currency,reward_type,eligibility_rule) values(p_survey,p_amount,p_currency,p_type,p_rule)
 on conflict(survey_id) do update set amount=excluded.amount,currency=excluded.currency,reward_type=excluded.reward_type,eligibility_rule=excluded.eligibility_rule,updated_at=now();
 update public.hi_surveys set discoverable=p_discoverable where id=p_survey;
 insert into public.hi_reward_audit(actor_id,action,reason) values(auth.uid(),'configure_survey_reward',jsonb_build_object('survey_id',p_survey,'amount',p_amount,'currency',p_currency,'type',p_type,'rule',p_rule,'discoverable',p_discoverable)::text);
end $$;
create function public.hi_save_payment_profile(p_method text,p_details jsonb) returns void language plpgsql security definer set search_path=pg_catalog,public as $$
declare clean jsonb;
begin
 if auth.uid() is null or not public.hi_has_current_consent() then raise exception 'Current consent is required' using errcode='42501'; end if;
 if p_details is null or jsonb_typeof(p_details)<>'object' or length(p_details::text)>1500 then raise exception 'Invalid payment details'; end if;
 if p_method='airtime' and length(trim(coalesce(p_details->>'mobile_number',''))) between 7 and 30 and length(trim(coalesce(p_details->>'network',''))) between 1 and 80 then
  clean=jsonb_build_object('mobile_number',trim(p_details->>'mobile_number'),'network',trim(p_details->>'network'));
 elsif p_method='mobile_money' and length(trim(coalesce(p_details->>'mobile_number',''))) between 7 and 30 and length(trim(coalesce(p_details->>'provider',''))) between 1 and 80 then
  clean=jsonb_build_object('mobile_number',trim(p_details->>'mobile_number'),'provider',trim(p_details->>'provider'));
 elsif p_method='bank_transfer' and length(trim(coalesce(p_details->>'account_name',''))) between 1 and 150 and length(trim(coalesce(p_details->>'account_number',''))) between 4 and 40 and length(trim(coalesce(p_details->>'bank_name',''))) between 1 and 150 then
  clean=jsonb_build_object('account_name',trim(p_details->>'account_name'),'account_number',trim(p_details->>'account_number'),'bank_name',trim(p_details->>'bank_name'));
 elsif p_method='cash_collection' and length(trim(coalesce(p_details->>'collection_name',''))) between 1 and 150 then
  clean=jsonb_build_object('collection_name',trim(p_details->>'collection_name'));
 else raise exception 'Enter the required payment details'; end if;
 insert into public.hi_payment_profiles(user_id,method,details) values(auth.uid(),p_method,clean)
 on conflict(user_id) do update set method=excluded.method,details=excluded.details,updated_at=now();
 insert into public.hi_reward_audit(actor_id,action) values(auth.uid(),'update_payment_profile');
end $$;
create function public.hi_create_submission_reward() returns trigger language plpgsql security definer set search_path=pg_catalog,public as $$
declare c public.hi_survey_rewards%rowtype; v_id uuid; v_status text;
begin
 if new.status='submitted' and (tg_op='INSERT' or old.status is distinct from 'submitted') then
  select * into c from public.hi_survey_rewards where survey_id=new.survey_id;
  if found and c.amount>0 then
   v_status=case when c.eligibility_rule='manual_review' then 'pending_review' else 'eligible' end;
   insert into public.hi_rewards(submission_id,survey_id,user_id,amount,currency,reward_type,status) values(new.id,new.survey_id,new.user_id,c.amount,c.currency,c.reward_type,v_status) on conflict(submission_id) do nothing returning id into v_id;
   if v_id is not null then insert into public.hi_reward_audit(reward_id,actor_id,action,after_status) values(v_id,new.user_id,'reward_created',v_status); end if;
  end if;
 end if;
 return new;
end $$;
create trigger hi_submission_reward after insert or update of status on public.hi_submissions for each row execute function public.hi_create_submission_reward();

create function public.hi_change_rewards(p_ids uuid[],p_status text,p_reason text) returns integer language plpgsql security definer set search_path=pg_catalog,public as $$
declare r public.hi_rewards%rowtype; org uuid; profile public.hi_payment_profiles%rowtype; n integer:=0; note text;
begin
 if auth.uid() is null or p_ids is null or cardinality(p_ids) not between 1 and 100 or p_status is null then raise exception 'Invalid request'; end if;
 if cardinality(p_ids) <> (select count(distinct x) from unnest(p_ids) x) then raise exception 'Duplicate rewards'; end if;
 note=trim(coalesce(p_reason,''));
 if length(note)>500 then raise exception 'Reason is too long'; end if;
 if p_status in ('paid','rejected','on_hold') and length(note) not between 1 and 500 then raise exception 'A payment reference or reason is required'; end if;
 if p_status='paid' and cardinality(p_ids)<>1 then raise exception 'Mark each payment individually with its own reference'; end if;
 for r in select * from public.hi_rewards where id=any(p_ids) order by id for update loop
  select organization_id into org from public.hi_surveys where id=r.survey_id;
  if not public.hi_can_manage_org(org) then raise exception 'Not authorized' using errcode='42501'; end if;
  if not ((r.status in ('eligible','pending_review','not_eligible') and p_status in ('approved_for_payment','rejected','on_hold','not_eligible','eligible','pending_review') and r.status<>p_status)
    or (r.status='on_hold' and p_status in ('eligible','pending_review','approved_for_payment','rejected'))
    or (r.status='approved_for_payment' and p_status in ('paid','on_hold','rejected'))) then raise exception 'Invalid reward transition'; end if;
  if p_status='approved_for_payment' then
   select * into profile from public.hi_payment_profiles where user_id=r.user_id;
   if not found then raise exception 'Participant has not provided payment details'; end if;
   update public.hi_rewards set status=p_status,payment_method=profile.method,payment_details=profile.details,updated_at=now() where id=r.id;
  else
   update public.hi_rewards set status=p_status,updated_at=now(),payment_reference=case when p_status='paid' then note else payment_reference end,paid_at=case when p_status='paid' then now() else paid_at end where id=r.id;
  end if;
  insert into public.hi_reward_audit(reward_id,actor_id,action,before_status,after_status,reason) values(r.id,auth.uid(),'change_status',r.status,p_status,nullif(note,''));
  n=n+1;
 end loop;
 if n<>cardinality(p_ids) then raise exception 'One or more rewards could not be found'; end if;
 return n;
end $$;

-- Security-definer read is restricted to organization finance owners/admins and logs each access.
create function public.hi_payment_dashboard(p_org uuid) returns table(reward_id uuid,survey_id uuid,survey_title text,user_id uuid,full_name text,amount numeric,currency text,reward_type text,status text,payment_method text,payment_details jsonb,payment_reference text,paid_at timestamptz)
language plpgsql security definer set search_path=pg_catalog,public as $$
begin
 if not public.hi_can_manage_org(p_org) then raise exception 'Not authorized' using errcode='42501'; end if;
 insert into public.hi_reward_audit(actor_id,action,reason) values(auth.uid(),'view_payment_dashboard',p_org::text);
 return query select r.id,s.id,s.title,r.user_id,p.full_name,r.amount,r.currency,r.reward_type,r.status,coalesce(r.payment_method,pp.method),coalesce(r.payment_details,pp.details),r.payment_reference,r.paid_at
 from public.hi_rewards r join public.hi_surveys s on s.id=r.survey_id left join public.hi_profiles p on p.user_id=r.user_id left join public.hi_payment_profiles pp on pp.user_id=r.user_id where s.organization_id=p_org order by r.created_at desc;
end $$;
create function public.hi_public_survey_catalog() returns table(id uuid,title text,description text,amount numeric,currency text,reward_type text)
language sql stable security definer set search_path=pg_catalog,public as $$
 select s.id,s.title,s.description,c.amount,c.currency,c.reward_type from public.hi_surveys s left join public.hi_survey_rewards c on c.survey_id=s.id where s.status='active' and s.discoverable order by s.created_at desc limit 100
$$;
revoke all on function public.hi_set_survey_reward(uuid,numeric,text,text,text,boolean),public.hi_save_payment_profile(text,jsonb),public.hi_change_rewards(uuid[],text,text),public.hi_payment_dashboard(uuid),public.hi_public_survey_catalog() from public,anon;
grant execute on function public.hi_set_survey_reward(uuid,numeric,text,text,text,boolean),public.hi_save_payment_profile(text,jsonb),public.hi_change_rewards(uuid[],text,text),public.hi_payment_dashboard(uuid) to authenticated;
grant execute on function public.hi_public_survey_catalog() to anon,authenticated;

create function public.hi_log_reward_export(p_org uuid,p_format text) returns void language plpgsql security definer set search_path=pg_catalog,public as $$
begin
 if not public.hi_can_manage_org(p_org) then raise exception 'Not authorized' using errcode='42501'; end if;
 if p_format not in ('csv','xlsx','pdf') or p_format is null then raise exception 'Invalid export format'; end if;
 insert into public.hi_reward_audit(actor_id,action,reason) values(auth.uid(),'export_'||p_format,p_org::text);
end $$;
revoke all on function public.hi_log_reward_export(uuid,text) from public,anon;
grant execute on function public.hi_log_reward_export(uuid,text) to authenticated;
create function public.hi_my_rewards() returns table(id uuid,survey_id uuid,survey_title text,amount numeric,currency text,reward_type text,status text,created_at timestamptz,paid_at timestamptz)
language sql stable security definer set search_path=pg_catalog,public as $$
 select r.id,r.survey_id,s.title,r.amount,r.currency,r.reward_type,r.status,r.created_at,r.paid_at from public.hi_rewards r join public.hi_surveys s on s.id=r.survey_id where r.user_id=auth.uid() order by r.created_at desc
$$;
revoke all on function public.hi_my_rewards() from public,anon;
grant execute on function public.hi_my_rewards() to authenticated;
create function public.hi_set_survey_visibility(p_survey uuid,p_visible boolean) returns void language plpgsql security definer set search_path=pg_catalog,public as $$
declare s public.hi_surveys%rowtype;
begin
 select * into s from public.hi_surveys where id=p_survey for update;
 if not found or not public.hi_can_manage_org(s.organization_id) then raise exception 'Not authorized' using errcode='42501'; end if;
 if p_visible is null then raise exception 'Invalid visibility'; end if;
 update public.hi_surveys set discoverable=p_visible,updated_at=now() where id=s.id;
 insert into public.hi_reward_audit(actor_id,action,reason) values(auth.uid(),'survey_visibility',s.id::text||' '||p_visible::text);
end $$;
revoke all on function public.hi_set_survey_visibility(uuid,boolean) from public,anon;
grant execute on function public.hi_set_survey_visibility(uuid,boolean) to authenticated;

create function public.hi_reward_history(p_org uuid) returns table(occurred_at timestamptz,actor_id uuid,reward_id uuid,action text,before_status text,after_status text,reason text)
language plpgsql security definer set search_path=pg_catalog,public as $$
begin
 if not public.hi_can_manage_org(p_org) then raise exception 'Not authorized' using errcode='42501'; end if;
 return query select a.occurred_at,a.actor_id,a.reward_id,a.action,a.before_status,a.after_status,a.reason from public.hi_reward_audit a join public.hi_rewards r on r.id=a.reward_id join public.hi_surveys s on s.id=r.survey_id where s.organization_id=p_org order by a.id desc limit 500;
end $$;
revoke all on function public.hi_reward_history(uuid) from public,anon;
grant execute on function public.hi_reward_history(uuid) to authenticated;
