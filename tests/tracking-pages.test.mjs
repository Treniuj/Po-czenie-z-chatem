import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { getCalendarMonthRange, getGoalPageRange, hasNextPage } from '../lib/tracking-pagination.mjs';

test('calendar month range covers leap-year February', () => {
  const range = getCalendarMonthRange(2028, 1);
  assert.equal(range.startDate, '2028-02-01');
  assert.equal(range.endDate, '2028-03-01');
  assert.equal(new Date(range.startDateTime).getDate(), 1);
  assert.equal(new Date(range.endDateTime).getDate(), 1);
  assert.equal(new Date(range.endDateTime).getMonth(), 2);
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
  assert.ok(source.includes('getCalendarMonthRange(month.getFullYear(),month.getMonth())'));
  assert.ok(source.includes(".eq('user_id',userId)"));
  assert.ok(source.includes('planned_for.gte.${start}'));
  assert.ok(source.includes('async function openWorkoutDetails(workout)'));
  assert.ok(source.includes("sb.from('workout_sets')"));
  assert.ok(source.includes('openWorkoutDetails(r)'));
  assert.ok(source.includes('iso(new Date(r.completed_at))'));
});

test('progress page loads real completed workouts and set history for stats', async () => {
  const source = await readFile(new URL('../app/postepy/page.js', import.meta.url), 'utf8');
  assert.ok(source.includes('.range(0, PAGE_SIZE - 1)'));
  assert.ok(source.includes('getGoalPageRange(goals.length, PAGE_SIZE)'));
  assert.ok(source.includes('.range(from, to)'));
  assert.ok(source.includes('hasNextPage(data || [], PAGE_SIZE)'));
  assert.ok(source.includes('Pokaż starsze cele'));
  assert.ok(source.includes("from('workouts')"));
  assert.ok(source.includes("from('workout_sets')"));
  assert.ok(source.includes(".eq('status', 'completed')"));
  assert.ok(source.includes('WORKOUT_PAGE_SIZE'));
  assert.ok(source.includes('Kamienie milowe'));
  assert.ok(source.includes('Rekordy osobiste'));
  assert.ok(source.includes('Historia wyników'));
  assert.ok(source.includes('bestByExercise'));
});

test('training loader resolves dynamic exercise slots and filters missing exercises before render', async () => {
  const source = await readFile(new URL('../app/trening/page.js', import.meta.url), 'utf8');
  assert.ok(source.includes('resolveDynamicExercise(row, library || [], prefsOverride)'));
  assert.ok(source.includes('resolvedRows.filter(row => row.exercise)'));
});
