import test from 'node:test';
import assert from 'node:assert/strict';
import { buildTrainingJourney, TRAINING_JOURNEYS } from '../lib/training-goal-progress.mjs';

const pullupBand = '3405570e-2471-417b-8889-10b3b57ed22b';
const classicPullup = '9437fa1f-11b0-4253-893e-adbe6024b032';
const kneePushup = '69d2ad9d-5e24-40ba-907b-7f62111c4241';
const classicPushup = 'ce00e7c3-f849-4edc-a408-a8ba61cb99af';

test('journey measures the best single set for the selected progression, not total reps', () => {
  const sets = [
    { exercise_id: pullupBand, reps: 6, value_unit: 'reps' },
    { exercise_id: pullupBand, reps: 8, value_unit: 'reps' },
  ];
  const result = buildTrainingJourney('pullup', sets, [{ id: pullupBand, name: 'Podciąganie z gumą', reps_max: 10, target_unit: 'reps' }], pullupBand);
  assert.equal(result.best, 8);
  assert.equal(result.percent, 80);
  assert.equal(result.stageIndex, 5);
  assert.equal(result.stageComplete, false);
});

test('journey advances only after the recorded top range of a progression is reached', () => {
  const sets = [{ exercise_id: pullupBand, reps: 10, value_unit: 'reps' }];
  const exercises = [
    { id: pullupBand, name: 'Podciąganie z gumą', reps_max: 10, target_unit: 'reps' },
    { id: classicPullup, name: 'Klasyczne podciąganie', reps_max: 10, target_unit: 'reps' },
  ];
  const result = buildTrainingJourney('pullup', sets, exercises, pullupBand);
  assert.equal(result.stageComplete, true);
  assert.equal(result.nextStageName, 'Klasyczne podciąganie');
});

test('final goal uses the classic movement only and never counts easier variations as pull-ups', () => {
  const sets = [
    { exercise_id: pullupBand, reps: 10, value_unit: 'reps' },
    { exercise_id: kneePushup, reps: 12, value_unit: 'reps' },
  ];
  const pullup = buildTrainingJourney('pullup', sets, [{ id: pullupBand, name: 'Podciąganie z gumą', reps_max: 10 }], pullupBand);
  const pushup = buildTrainingJourney('pushup', sets, [{ id: kneePushup, name: 'Pompki na kolanach', reps_max: 12 }], kneePushup);
  assert.equal(pullup.finalHasRecord, false);
  assert.equal(pullup.finalBest, 0);
  assert.equal(pushup.finalHasRecord, false);
  assert.equal(pushup.goal, 15);
  assert.equal(TRAINING_JOURNEYS.pullup.goal, 10);
});

test('classic exercise record is reported as the actual end-goal progress', () => {
  const sets = [{ exercise_id: classicPushup, reps: 11, value_unit: 'reps' }];
  const result = buildTrainingJourney('pushup', sets, [{ id: classicPushup, name: 'Pompki klasyczne', reps_max: 15 }], classicPushup);
  assert.equal(result.isFinal, true);
  assert.equal(result.finalBest, 11);
  assert.equal(result.percent, 73);
});


test('explicitly selected progression overrides a later recorded progression', () => {
  const easierPullup = 'da80ce1a-c212-4e85-ace5-5b5c85cb1d75';
  const laterPullup = '3405570e-2471-417b-8889-10b3b57ed22b';
  const sets = [{ exercise_id: laterPullup, reps: 8, value_unit: 'reps' }];
  const exercises = [
    { id: easierPullup, name: 'Podciąganie australijskie', reps_max: 12, target_unit: 'reps' },
    { id: laterPullup, name: 'Podciąganie z gumą', reps_max: 10, target_unit: 'reps' },
  ];
  const result = buildTrainingJourney('pullup', sets, exercises, easierPullup);
  assert.equal(result.stageIndex, 2);
  assert.equal(result.stageName, 'Podciąganie australijskie');
  assert.equal(result.best, 0);
});

test('without an explicit selection, journey still detects the furthest recorded progression', () => {
  const laterPullup = '3405570e-2471-417b-8889-10b3b57ed22b';
  const sets = [{ exercise_id: laterPullup, reps: 8, value_unit: 'reps' }];
  const result = buildTrainingJourney('pullup', sets, [{ id: laterPullup, name: 'Podciąganie z gumą', reps_max: 10 }], '');
  assert.equal(result.stageIndex, 5);
  assert.equal(result.stageName, 'Podciąganie z gumą');
});
