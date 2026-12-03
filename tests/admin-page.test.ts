import { readFileSync } from 'node:fs';
import { strict as assert } from 'node:assert';
import { test } from 'node:test';
test('administration has a separate route, checks platform access and fails closed', () => {
 const app=readFileSync('src/App.tsx','utf8'); const page=readFileSync('src/pages/AdminPage.tsx','utf8');
 assert.match(app,/path="\/admin" element=\{<AdminPage/);
 assert.match(page,/rpc\('hi_is_platform_admin'\)/);
 assert.match(page,/Access restricted/);
 assert.match(page,/Unable to check access/);
 assert.match(page,/Creating an account does not grant access/);
 for(const href of ['/workspace','/settings/legal','/payments']) assert.ok(page.includes(`to="${href}"`));
});
