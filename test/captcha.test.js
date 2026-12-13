// Rechen-Captcha: richtige Antwort einmal gültig, abgelaufen/falsch/gefälscht nicht
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCaptcha } from '../server/captcha.js';

const answer = (prompt) => prompt.split('+').map(Number).reduce((a, b) => a + b);

test('richtige Antwort gilt genau einmal', () => {
  const c = createCaptcha({ secret: 's' });
  const { token, prompt } = c.issue();
  assert.equal(c.verify(token, String(answer(prompt))).ok, true);
  assert.equal(c.verify(token, answer(prompt)).ok, false);
});

test('falsche Antwort, fremder Schlüssel und Ablauf werden abgelehnt', () => {
  let t = 0;
  const c = createCaptcha({ secret: 's', now: () => t });
  const { token, prompt } = c.issue();
  assert.equal(c.verify(token, answer(prompt) + 1).ok, false);
  assert.equal(createCaptcha({ secret: 'anders' }).verify(token, answer(prompt)).ok, false);
  t = 11 * 60_000;
  assert.equal(c.verify(token, answer(prompt)).ok, false);
});
