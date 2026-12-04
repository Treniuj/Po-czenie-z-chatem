import test from 'node:test';
import assert from 'node:assert/strict';
import { ONBOARDING_PATHS, recommendStartingVariants, validateBaseline } from '../lib/training-onboarding.mjs';

test('zero classic pull-ups recommends assisted pull-ups and zero push-ups recommends knee push-ups', () => {
  const result = recommendStartingVariants(0, 0);
  assert.equal(result.progression_pullup_id, ONBOARDING_PATHS.pullup[5].id);
  assert.equal(result.progression_pushup_id, ONBOARDING_PATHS.pushup[3].id);
});

test('existing classic strength recommends classic variations', () => {
  const result = recommendStartingVariants(3, 10);
  assert.equal(result.progression_pullup_id, ONBOARDING_PATHS.pullup[6].id);
  assert.equal(result.progression_pushup_id, ONBOARDING_PATHS.pushup[6].id);
});

test('baseline validation accepts zero and integer values up to 100', () => {
  assert.equal(validateBaseline('0', '15'), true);
  assert.equal(validateBaseline(100, 100), true);
  assert.equal(validateBaseline(-1, 5), false);
  assert.equal(validateBaseline(2.5, 5), false);
  assert.equal(validateBaseline(101, 5), false);
  assert.equal(validateBaseline('', 5), false);
});
