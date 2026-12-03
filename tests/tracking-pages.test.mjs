import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { getCalendarMonthRange, getGoalPageRange, hasNextPage } from '../lib/tracking-pagination.mjs';

test('calendar month range covers leap-year February', () => {
  const range = getCalendarMonthRange(2028, 1);
  assert.equal(range.startDate, '2028-02-01');
  assert.equal(range.endDate, '2028-03-01');
  assert.match(range.startDateTime, /^2028-02-01T00:00:00[+-]\\d{2}:\\d{2}$/);
  assert.match(range.endDateTime, /^2028-03-01T00:00:00[+-]\\d{2}:\\d{2}$/);
});

test('calendar month range handles December to January rollover', () => {
  const range = getCalendarMonthRange(2026, 11);
  assert.equal(range.startDate, '2026-12-01');
  assert.equal(range.endDate, '2027-01-01');
});

test('goal pagination produces contiguous non-overlapping pages', () => {
  assert.deepEqual(getGoalPageRange(0, 20), { from: 0, to: 19 });
  assert.deepEqual(getGoalPageRange(20, 20), { from: 20, to: 39 });
  assert.deepEqual(getGoalPageRange(40, 20), { from: 40, to: 59 });
});

test('hasNextPage only offers another page when the current page is full', () => {
  assert.equal(hasNextPage(Array(20).fill({}), 20), true);
  assert.equal(hasNextPage(Array(19).fill({}), 20), false);
  assert.equal(hasNextPage([], 20), false);
});

test('calendar page scopes workout fetches to the selected month and loads details on demand', async () => {
  const source = await readFile(new URL('../app/kalendarz/page.js', import.meta.url), 'utf8');
  assert.match(source, /getCalendarMonthRange\\(month\\.getFullYear\\(\\),month\\.getMonth\\(\\)\\)/);
  assert.match(source, /\\.eq\\('user_id',userId\\)/);
  assert.match(source, /planned_for\\.gte\\.\\$\\{start\\}/);
  assert.match(source, /async function openWorkoutDetails\\(workout\\)/);
  assert.match(source, /sb\\.from\\('workout_sets'\\)/);
  assert.match(source, /openWorkoutDetails\\(r\\)/);
});

test('progress page uses bounded goal pages and does not fetch workout history', async () => {
  const source = await readFile(new URL('../app/postepy/page.js', import.meta.url), 'utf8');
  assert.match(source, /\\.range\\(0, GOALS_PAGE_SIZE - 1\\)/);
  assert.match(source, /getGoalPageRange\\(goals\\.length, GOALS_PAGE_SIZE\\)/);
  assert.match(source, /\\.range\\(from, to\\)/);
  assert.match(source, /hasNextPage\\(data \\|\\| \\[\\], GOALS_PAGE_SIZE\\)/);
  assert.match(source, /Pokaż starsze cele/);
  assert.doesNotMatch(source, /from\\('workouts'\\)|from\\('workout_sets'\\)/);
});
