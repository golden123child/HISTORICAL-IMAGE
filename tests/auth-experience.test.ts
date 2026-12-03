import { readFileSync } from 'node:fs';
import { strict as assert } from 'node:assert';
import { test } from 'node:test';

test('account presents common actions first and retains recovery options', () => {
  const form = readFileSync('src/components/auth/AuthForm.tsx', 'utf8');
  for (const option of ['Forgot password?', 'Resend confirmation email', 'Email me a sign-in link']) assert.ok(form.includes(option));
  assert.match(form, /auth\.signUp/);
  assert.match(form, /auth\.resetPasswordForEmail/);
  assert.match(form, /auth\.resend/);
  assert.match(form, /role="alert"/);
});

test('sign out checks failure and preserves consent gate', () => {
  const account = readFileSync('src/pages/AccountPage.tsx', 'utf8');
  assert.match(account, /signOut\(\{ scope: 'local' \}\)/);
  assert.match(account, /if \(failure\).*reportFailure/);
  assert.match(account, /Signed out on this device, but/);
  assert.match(account, /navigate\('\/', \{ replace: true \}\)/);
  assert.match(account, /!version \?/);
  assert.match(account, /agreed && <section/);
});
