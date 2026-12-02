import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { validNewPassword } from '../src/lib/password-policy';

test('new passwords need six characters, an uppercase letter and a symbol', () => {
  for (const password of ['Abcd!1', 'ABCDEF!', 'Abcdef@', 'Éclair%', 'Pass word!']) assert.equal(validNewPassword(password), true, password);
  for (const password of ['', 'Ab!12', 'abcdef!', 'ABCDEF', 'Abc123', 'AB    ']) assert.equal(validNewPassword(password), false, password);
});
