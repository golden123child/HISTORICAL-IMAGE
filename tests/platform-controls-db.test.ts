import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
const platform='11111111-1111-4111-8111-111111111111', owner='22222222-2222-4222-8222-222222222222', stranger='33333333-3333-4333-8333-333333333333';
test('platform oversight is admin-only; pausing is atomic, audited and not an access grant',async()=>{
 const db=new PGlite();try{
 await db.exec(`create role anon; create role authenticated; create schema auth; create table auth.users(id uuid primary key); grant usage on schema auth to authenticated; create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$; insert into auth.users values ('${platform}'),('${owner}'),('${stranger}');`);
 for(const n of ['20261202175644_hi_account_consent.sql','20261202175713_hi_surveys.sql','20261202182108_hi_legal_admin.sql','20261203095813_hi_platform_controls.sql']) await db.exec(await readFile(`supabase/migrations/${n}`,'utf8'));
 await db.exec(`insert into public.hi_platform_admins(user_id) values ('${platform}'); set role authenticated; select set_config('request.jwt.claim.sub','${owner}',false)`);
 const org=(await db.query<{id:string}>("select public.hi_create_organization('Independent') id")).rows[0].id;
 const survey=(await db.query<{id:string}>(`select public.hi_create_survey('${org}','Example','','Question',null) id`)).rows[0].id;
 await db.exec(`select public.hi_set_survey_status('${survey}','active')`);
 await assert.rejects(db.exec('select * from public.hi_platform_overview()'),/Not authorized/);
 await assert.rejects(db.exec(`select public.hi_platform_pause_survey('${survey}','Reason to pause')`),/Not authorized/);
 await db.exec(`select set_config('request.jwt.claim.sub','${stranger}',false)`);
 await assert.rejects(db.exec('select * from public.hi_platform_surveys()'),/Not authorized/);
 assert.equal((await db.query('select * from public.hi_platform_control_audit')).rows.length,0);
 await db.exec(`select set_config('request.jwt.claim.sub','${platform}',false)`);
 const totals=(await db.query<{organizations:number;active_surveys:number}>('select * from public.hi_platform_overview()')).rows[0]; assert.equal(Number(totals.organizations),1);assert.equal(Number(totals.active_surveys),1);
 assert.equal((await db.query('select * from public.hi_platform_surveys()')).rows.length,1);
 await assert.rejects(db.exec(`select * from public.hi_platform_surveys(now(),null)`),/Invalid page cursor/);
 await assert.rejects(db.exec(`select public.hi_platform_pause_survey('${survey}','short')`),/Provide a reason/);
 assert.equal((await db.query('select * from public.hi_platform_control_audit')).rows.length,0);
 await db.exec(`select public.hi_platform_pause_survey('${survey}','Safety investigation')`);
 await assert.rejects(db.exec(`select public.hi_platform_pause_survey('${survey}','Safety investigation')`),/Only an active/);
 const logs=(await db.query<{actor_id:string;action:string;reason:string}>('select actor_id,action,reason from public.hi_platform_control_audit')).rows;
 assert.equal(logs.length,1);assert.equal(logs[0].actor_id,platform);assert.equal(logs[0].reason,'Safety investigation');
 assert.equal((await db.query('select * from public.hi_organizations')).rows.length,0,'platform admin does not inherit tenant membership');
 await db.exec(`select set_config('request.jwt.claim.sub','${owner}',false)`);
 assert.equal((await db.query<{status:string}>(`select status from public.hi_surveys where id='${survey}'`)).rows[0].status,'paused');
 assert.equal((await db.query('select * from public.hi_platform_control_audit')).rows.length,0);
 await db.exec('reset role; set role anon');
 await assert.rejects(db.exec('select * from public.hi_platform_overview()'),/permission denied/);
 }finally{await db.close();}
});

test('platform survey list uses stable keyset pagination and audit table is not directly writable',async()=>{
 const db=new PGlite();try{
 await db.exec(`create role anon; create role authenticated; create schema auth; create table auth.users(id uuid primary key); grant usage on schema auth to authenticated; create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$; insert into auth.users values ('${platform}'),('${owner}');`);
 for(const n of ['20261202175644_hi_account_consent.sql','20261202175713_hi_surveys.sql','20261202182108_hi_legal_admin.sql','20261203095813_hi_platform_controls.sql']) await db.exec(await readFile(`supabase/migrations/${n}`,'utf8'));
 await db.exec(`insert into public.hi_platform_admins(user_id) values ('${platform}'); set role authenticated; select set_config('request.jwt.claim.sub','${owner}',false)`);
 const org=(await db.query<{id:string}>("select public.hi_create_organization('Synthetic') id")).rows[0].id;
 await db.exec(`select public.hi_create_survey('${org}','Survey '||n,'','Question',null) from generate_series(1,55) n`);
 await db.exec(`select set_config('request.jwt.claim.sub','${platform}',false)`);
 const first=(await db.query<{id:string;created_at:Date}>('select * from public.hi_platform_surveys()')).rows;assert.equal(first.length,51);
 const last=first[49];const second=(await db.query<{id:string}>('select * from public.hi_platform_surveys($1,$2)',[last.created_at,last.id])).rows;
 assert.equal(second.length,5);assert.equal(new Set([...first.slice(0,50),...second].map(row=>row.id)).size,55);
 await assert.rejects(db.exec(`insert into public.hi_platform_control_audit(actor_id,action,survey_id,reason) values ('${platform}','pause_survey','${last.id}','Fake audit entry')`),/permission denied/);
 }finally{await db.close();}
});
