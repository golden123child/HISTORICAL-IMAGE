-- Platform administrators are provisioned by a trusted database operator, never by clients.
create table public.hi_platform_admins (user_id uuid primary key references auth.users(id), created_at timestamptz not null default now());
alter table public.hi_platform_admins enable row level security;
revoke all on public.hi_platform_admins from public,anon,authenticated;
create function public.hi_is_platform_admin() returns boolean language sql stable security definer set search_path=pg_catalog,public as $$
 select exists(select 1 from public.hi_platform_admins where user_id=auth.uid())
$$;
revoke all on function public.hi_is_platform_admin() from public,anon;
grant execute on function public.hi_is_platform_admin() to authenticated;
create table public.hi_legal_documents (
 id uuid primary key default gen_random_uuid(), kind text not null check(kind in ('privacy','terms')),
 version text not null check(length(trim(version)) between 1 and 100), title text not null check(length(trim(title)) between 1 and 200),
 body text not null check(length(trim(body)) between 1 and 20000), published_at timestamptz not null default clock_timestamp(),
 published_by uuid not null references auth.users(id), unique(kind,version)
);
create table public.hi_admin_audit (
 id bigint generated always as identity primary key, actor_id uuid not null references auth.users(id),
 action text not null, resource_id uuid not null, occurred_at timestamptz not null default clock_timestamp()
);
alter table public.hi_legal_documents enable row level security;
alter table public.hi_admin_audit enable row level security;
revoke all on public.hi_legal_documents,public.hi_admin_audit from public,anon,authenticated;
grant select on public.hi_legal_documents to anon,authenticated;
grant select on public.hi_admin_audit to authenticated;
create policy hi_legal_read on public.hi_legal_documents for select to anon,authenticated using (published_at <= now());
create policy hi_admin_audit_read on public.hi_admin_audit for select to authenticated using (public.hi_is_platform_admin());
create policy hi_admin_consent_read on public.hi_consent_versions for select to authenticated using (public.hi_is_platform_admin());
create function public.hi_publish_legal(p_kind text,p_version text,p_title text,p_body text) returns uuid language plpgsql security definer set search_path=pg_catalog,public as $$
declare v_id uuid;
begin
 if not public.hi_is_platform_admin() then raise exception 'Not authorized' using errcode='42501'; end if;
 if p_kind not in ('consent','privacy','terms') or p_kind is null or p_version is null or length(trim(p_version)) not between 1 and 100 or p_title is null or length(trim(p_title)) not between 1 and 200 or p_body is null or length(trim(p_body)) not between 1 and 20000 then raise exception 'Invalid document'; end if;
 if p_kind='consent' then
   insert into public.hi_consent_versions(version,title,body,published_at) values(trim(p_version),trim(p_title),p_body,clock_timestamp()) returning id into v_id;
 else
   insert into public.hi_legal_documents(kind,version,title,body,published_by) values(p_kind,trim(p_version),trim(p_title),p_body,auth.uid()) returning id into v_id;
 end if;
 insert into public.hi_admin_audit(actor_id,action,resource_id) values(auth.uid(),'publish_'||p_kind,v_id);
 return v_id;
end $$;
revoke all on function public.hi_publish_legal(text,text,text,text) from public,anon;
grant execute on function public.hi_publish_legal(text,text,text,text) to authenticated;
