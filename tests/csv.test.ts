import assert from 'node:assert/strict';
import test from 'node:test';
import { toCsv } from '../src/utils/csv';

test('escapes CSV quotes, newlines and spreadsheet formulas', () => {
  const csv = toCsv([{ name: '=HYPERLINK("https://example.com")', note: 'a,b\r\nc', normal: 'Lagos' }]);
  assert.equal(csv, 'name,note,normal\n"\'=HYPERLINK(""https://example.com"")","a,b\r\nc",Lagos');
});
test('neutralizes formulas following whitespace and control characters', () => {
  assert.equal(toCsv([{ a: '  +1', b: '\t@cmd', c: '-42', d: 'ok' }]), "a,b,c,d\n'  +1,'\t@cmd,'-42,ok");
});
