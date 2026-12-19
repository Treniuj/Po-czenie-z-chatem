import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('landing page clearly shows the launch price deadline and later price', async () => {
  const html = await readFile(new URL('../content/landing.html', import.meta.url), 'utf8');
  assert.ok(html.includes('89 zł do 15 stycznia 2027 r.'));
  assert.ok(html.includes('cena wzrośnie do 119 zł'));
  assert.ok(html.includes('Od 16 stycznia 2027 r.'));
});
