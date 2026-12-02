import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
const owner='11111111-1111-4111-8111-111111111111', participant='22222222-2222-4222-8222-222222222222', outsider='33333333-3333-4333-8333-333333333333', consent='44444444-4444-4444-8444-444444444444';
test('participant history lists only own activity, including closed surveys',async()=>{
 const db=new PGlite();try{
 await db.exec(`create role anon; create role authenticated; create schema auth; create table auth.users(id uuid primary key); grant usage on schema auth to authenticated; create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$; insert into auth.users values ('${owner}'),('${participant}'),('${outsider}');`);
 for(const file of ['20261202175644_hi_account_consent.sql','20261202175713_hi_surveys.sql','20261202193405_hi_participant_history.sql']) await db.exec(await readFile(`supabase/migrations/${file}`,'utf8'));
 await db.exec(`insert into public.hi_consent_versions(id,version,title,body,published_at) values ('${consent}','test','Test','Synthetic',now()); set role authenticated; select set_config('request.jwt.claim.sub','${owner}',false);`);
 const org=(await db.query<{id:string}>("select public.hi_create_organization('Test') id")).rows[0].id;
 const survey=(await db.query<{id:string}>(`select public.hi_create_survey('${org}','Private survey','','Question',null) id`)).rows[0].id;
 await db.exec(`select public.hi_set_survey_status('${survey}','active');select set_config('request.jwt.claim.sub','${participant}',false);select public.hi_record_consent('${consent}','agreed');select public.hi_save_survey_response('${survey}','Private answer',false);`);
 let rows=(await db.query<{survey_title:string,response_status:string,survey_status:string}>('select * from public.hi_my_submissions()')).rows;
 assert.equal(rows.length,1);assert.equal(rows[0].survey_title,'Private survey');assert.equal(rows[0].response_status,'draft');assert.ok(!('answer' in rows[0]));
 await db.exec(`select public.hi_save_survey_response('${survey}','Final',true);select set_config('request.jwt.claim.sub','${owner}',false);select public.hi_set_survey_status('${survey}','closed');`);
 assert.equal((await db.query('select * from public.hi_my_submissions()')).rows.length,0);
 await db.exec(`select set_config('request.jwt.claim.sub','${outsider}',false);`);assert.equal((await db.query('select * from public.hi_my_submissions()')).rows.length,0);
 await db.exec(`select set_config('request.jwt.claim.sub','${participant}',false);`);rows=(await db.query<typeof rows[0]>('select * from public.hi_my_submissions()')).rows;assert.equal(rows[0].survey_status,'closed');assert.equal(rows[0].response_status,'submitted');
 await db.exec('reset role; set role anon');await assert.rejects(db.exec('select * from public.hi_my_submissions()'),/permission denied/);
 }finally{await db.close();}
});
