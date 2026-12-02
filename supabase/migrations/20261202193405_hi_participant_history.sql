-- Authenticated participants can list only their own survey activity, including
-- unlisted and closed surveys they personally responded to. No answers are returned.
create index hi_submissions_user_updated on public.hi_submissions(user_id,updated_at desc);
create function public.hi_my_submissions() returns table(survey_id uuid,survey_title text,survey_status text,response_status text,updated_at timestamptz,submitted_at timestamptz)
language sql stable security definer set search_path=pg_catalog,public as $$
 select s.id,s.title,s.status,r.status,r.updated_at,r.submitted_at
 from public.hi_submissions r join public.hi_surveys s on s.id=r.survey_id
 where r.user_id=auth.uid() order by r.updated_at desc,r.id desc limit 100
$$;
revoke all on function public.hi_my_submissions() from public,anon;
grant execute on function public.hi_my_submissions() to authenticated;
