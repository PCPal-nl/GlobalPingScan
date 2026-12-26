import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

test('security.txt is geldig en nog minstens een maand houdbaar', () => {
  const t = readFileSync(new URL('../public/.well-known/security.txt', import.meta.url), 'utf8');
  const veld = (n: string) => [...t.matchAll(new RegExp(`^${n}: (.+)$`, 'gm'))].map((m) => m[1]);
  assert.ok(veld('Contact').length && veld('Contact').every((c) => c.startsWith('https://')));
  assert.equal(veld('Expires').length, 1);
  const dagen = (Date.parse(veld('Expires')[0]) - Date.now()) / 86_400_000;
  assert.ok(dagen > 30, `security.txt verloopt over ${Math.round(dagen)} dagen: zet Expires vooruit`);
  assert.deepEqual(veld('Canonical'), ['https://scan.zutphen.online/.well-known/security.txt']);
});
