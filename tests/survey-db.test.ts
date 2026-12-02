import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';

const owner = '11111111-1111-4111-8111-111111111111';
const participant = '22222222-2222-4222-8222-222222222222';
const stranger = '33333333-3333-4333-8333-333333333333';
const consent = '44444444-4444-4444-8444-444444444444';

test('survey lifecycle, consent, tenant isolation and quota', async () => {
  const db = new PGlite();
  try {
    await db.exec(`create role anon; create role authenticated; create schema auth; create table auth.users(id uuid primary key); grant usage on schema auth to authenticated; create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true),'')::uuid $$; insert into auth.users values ('${owner}'),('${participant}'),('${stranger}');`);
    await db.exec(await readFile('supabase/migrations/20261202175644_hi_account_consent.sql', 'utf8'));
    await db.exec(await readFile('supabase/migrations/20261202175713_hi_surveys.sql', 'utf8'));
    await db.exec(`insert into public.hi_consent_versions(id,version,title,body,published_at) values ('${consent}','test-1','Test','Synthetic text', now()); set role authenticated; select set_config('request.jwt.claim.sub','${owner}',false);`);
    const org = (await db.query<{id:string}>(`select public.hi_create_organization('Test org') as id`)).rows[0].id;
    const survey = (await db.query<{id:string}>(`select public.hi_create_survey('${org}','Test survey','Example','What is your answer?',1) as id`)).rows[0].id;
    await db.exec(`select public.hi_set_survey_status('${survey}','active')`);
    await db.exec(`select set_config('request.jwt.claim.sub','${stranger}',false)`);
    assert.equal((await db.query('select * from public.hi_organizations')).rows.length, 0);
    assert.equal((await db.query('select * from public.hi_surveys')).rows.length, 0);
    await assert.rejects(db.exec(`select public.hi_set_survey_status('${survey}','closed')`), /Not authorized/);
    assert.equal((await db.query(`select * from public.hi_get_active_survey('${survey}')`)).rows.length, 0);
    await assert.rejects(db.exec(`select public.hi_save_survey_response('${survey}','answer',true)`), /consent is required/i);
    await db.exec(`select set_config('request.jwt.claim.sub','${participant}',false); select public.hi_record_consent('${consent}','agreed');`);
    assert.equal((await db.query(`select * from public.hi_get_active_survey('${survey}')`)).rows.length, 1);
    await db.exec(`select public.hi_save_survey_response('${survey}','draft text',false)`);
    assert.equal((await db.query<{answer:string}>('select answer from public.hi_submissions')).rows[0].answer, 'draft text');
    await db.exec(`select public.hi_save_survey_response('${survey}','final text',true)`);
    await assert.rejects(db.exec(`select public.hi_save_survey_response('${survey}','second',true)`), /not accepting responses/i);
    await db.exec(`select set_config('request.jwt.claim.sub','${owner}',false)`);
    assert.equal((await db.query<{status:string}>('select status from public.hi_surveys')).rows[0].status, 'closed');
    assert.equal((await db.query<{answer:string}>('select answer from public.hi_submissions')).rows[0].answer, 'final text');
    await assert.rejects(db.exec(`select public.hi_set_survey_status('${survey}','active')`), /limit already reached/i);
    await db.exec(`select set_config('request.jwt.claim.sub','${stranger}',false); select public.hi_record_consent('${consent}','agreed');`);
    assert.equal((await db.query('select * from public.hi_submissions')).rows.length, 0);
    await assert.rejects(db.exec(`select public.hi_save_survey_response('${survey}','too late',true)`), /not accepting responses/i);
    await db.exec(`select set_config('request.jwt.claim.sub','${participant}',false); select public.hi_record_consent('${consent}','withdrawn')`);
    await assert.rejects(db.exec(`select public.hi_save_survey_response('${survey}','answer',false)`), /consent is required/i);
  } finally { await db.close(); }
});
