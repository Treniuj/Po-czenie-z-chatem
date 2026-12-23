import test from 'node:test';
import assert from 'node:assert/strict';
import { ONBOARDING_PATHS, recommendStartingVariants, validateBaseline } from '../lib/training-onboarding.mjs';

test('zero classic pull-ups recommends assisted pull-ups and zero push-ups recommends the knee push-up progression step', () => {
  const result = recommendStartingVariants(0, 0);
  assert.equal(result.progression_pullup_id, ONBOARDING_PATHS.pullup[5].id);
  assert.equal(result.progression_pushup_id, ONBOARDING_PATHS.pushup[4].id);
});

test('existing classic strength recommends classic variations', () => {
  const result = recommendStartingVariants(3, 10);
  assert.equal(result.progression_pullup_id, ONBOARDING_PATHS.pullup[6].id);
  assert.equal(result.progression_pushup_id, ONBOARDING_PATHS.pushup[7].id);
});

test('baseline validation accepts zero and integer values up to 100', () => {
  assert.equal(validateBaseline('0', '15'), true);
  assert.equal(validateBaseline(100, 100), true);
  assert.equal(validateBaseline(-1, 5), false);
  assert.equal(validateBaseline(2.5, 5), false);
  assert.equal(validateBaseline(101, 5), false);
  assert.equal(validateBaseline('', 5), false);
});

test('push-up onboarding order matches the progression path shown in the exercise library', () => {
  assert.deepEqual(ONBOARDING_PATHS.pushup.map(item => item.id), [
    '4dea66a6-70dc-4119-8ccc-e2a191149010',
    'f904c3e8-33d2-4604-ba9f-b1b5d71db9f0',
    '12f63cfa-e18b-40fe-b35e-d5e98de219dc',
    '5d68787b-b6a9-48c2-843a-c4212cc14713',
    '69d2ad9d-5e24-40ba-907b-7f62111c4241',
    'ad732a92-eec2-4bc5-8694-0d3f64a46597',
    '770e593c-5f6b-4877-83ab-4193e9ece9bc',
    'ce00e7c3-f849-4edc-a408-a8ba61cb99af',
  ]);
});

test('core onboarding repetition values accept zero and reject invalid values', () => {
  assert.equal(validateBaseline('0', '0'), true);
  assert.equal(validateBaseline('15', '15'), true);
  assert.equal(validateBaseline('', ''), false);
  assert.equal(validateBaseline('1.5', '1.5'), false);
  assert.equal(validateBaseline('101', '101'), false);
});
