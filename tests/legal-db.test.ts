import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';

test('only platform admins can publish legal documents; consent changes require re-consent', async () => {
  const db = new PGlite();
  const admin = '11111111-1111-4111-8111-111111111111', user = '22222222-2222-4222-8222-222222222222';
  try {
    await db.exec(`create role anon; create role authenticated; create schema auth; create table auth.users(id uuid primary key); grant usage on schema auth to authenticated; create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$; insert into auth.users values ('${admin}'),('${user}');`);
    for (const name of ['20261202175644_hi_account_consent.sql','20261202175713_hi_surveys.sql','20261202182108_hi_legal_admin.sql']) await db.exec(await readFile(`supabase/migrations/${name}`, 'utf8'));
    await db.exec(`insert into public.hi_platform_admins(user_id) values ('${admin}'); set role authenticated; select set_config('request.jwt.claim.sub','${user}',false)`);
    await assert.rejects(db.exec(`select public.hi_publish_legal('consent','1','Consent','Text')`), /Not authorized/);
    await db.exec(`select set_config('request.jwt.claim.sub','${admin}',false); select public.hi_publish_legal('consent','1','Consent','Text'); select public.hi_publish_legal('privacy','1','Privacy','Policy');`);
    assert.equal((await db.query('select * from public.hi_admin_audit')).rows.length,2);
    const first = (await db.query<{id:string}>('select id from public.hi_consent_versions')).rows[0].id;
    await db.exec(`select set_config('request.jwt.claim.sub','${user}',false); select public.hi_record_consent('${first}','agreed')`);
    assert.equal((await db.query<{ok:boolean}>('select public.hi_has_current_consent() as ok')).rows[0].ok,true);
    await db.exec(`select set_config('request.jwt.claim.sub','${admin}',false); select public.hi_publish_legal('consent','2','Consent','New text'); select set_config('request.jwt.claim.sub','${user}',false);`);
    assert.equal((await db.query<{ok:boolean}>('select public.hi_has_current_consent() as ok')).rows[0].ok,false);
    assert.equal((await db.query('select * from public.hi_admin_audit')).rows.length,0);
  } finally { await db.close(); }
});
