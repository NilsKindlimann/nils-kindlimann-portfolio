// Add Captcha: ohne Variablen aus; Antwort von siteverify wird ausgewertet
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCap } from '../server/cap.js';

test('ohne CAP_ENDPOINT/CAP_SECRET aus', () => {
  assert.equal(createCap({}), null);
});

test('siteverify: success true → passed, sonst failed, Fehler → unavailable', async () => {
  const calls = [];
  const ok = createCap({ CAP_ENDPOINT: 'https://c.example/abc', CAP_SECRET: 's' }, { fetchImpl: async (url, o) => { calls.push([String(url), JSON.parse(o.body)]); return { json: async () => ({ success: true }) }; } });
  assert.equal(await ok.verify('t'), 'passed');
  assert.deepEqual(calls[0], ['https://c.example/abc/siteverify', { secret: 's', response: 't' }]);
  const no = createCap({ CAP_ENDPOINT: 'https://c.example/abc/', CAP_SECRET: 's' }, { fetchImpl: async () => ({ json: async () => ({ success: false }) }) });
  assert.equal(await no.verify('t'), 'failed');
  assert.equal(await no.verify(''), 'failed');
  const down = createCap({ CAP_ENDPOINT: 'https://c.example/abc/', CAP_SECRET: 's' }, { fetchImpl: async () => { throw new Error('x'); } });
  assert.equal(await down.verify('t'), 'unavailable');
});
