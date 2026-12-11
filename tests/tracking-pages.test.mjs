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
  assert.ok(source.includes("sb.from('workouts').select(selectFields).eq('user_id',userId)"));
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

import { getCalendarSummary, getNextPlannedWorkout, getCalendarWeekDays } from '../lib/calendar-dashboard.mjs';

test('calendar dashboard separates completed, upcoming, missed and skipped sessions', () => {
  const summary = getCalendarSummary([
    { status: 'completed', duration_seconds: 3600 },
    { status: 'planned', planned_for: '2026-12-05' },
    { status: 'planned', planned_for: '2026-12-02' },
    { status: 'skipped', planned_for: '2026-12-03' },
  ], '2026-12-04');
  assert.deepEqual(summary, { completed: 1, planned: 1, missed: 1, skipped: 1, durationSeconds: 3600, completionRate: 25 });
});

test('next workout is found even when it is outside the visible month', () => {
  const next = getNextPlannedWorkout([
    { id: 'later', status: 'planned', planned_for: '2027-01-08' },
    { id: 'past', status: 'planned', planned_for: '2026-12-01' },
    { id: 'done', status: 'completed', planned_for: '2026-12-06' },
  ], '2026-12-04');
  assert.equal(next.id, 'later');
});

test('week view always returns all seven days across month boundaries', () => {
  const days = getCalendarWeekDays('2027-01-01');
  assert.equal(days.length, 7);
  assert.deepEqual(days.map(day => day.toISOString().slice(0, 10)), [
    '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03',
  ]);
});

test('calendar preserves skipped workouts and merges the next planned session outside the visible month', async () => {
  const source = await readFile(new URL('../app/kalendarz/page.js', import.meta.url), 'utf8');
  assert.ok(source.includes("update({status:'skipped'})"));
  assert.ok(source.includes('upcomingResult'));
  assert.ok(source.includes('(upcomingResult.data||[]).forEach(row=>byId.set(row.id,row))'));
  assert.ok(source.includes('setRows([...byId.values()])'));
  assert.ok(source.includes("r.status==='skipped'?'Pominięty'"));
  assert.ok(source.includes('getCalendarSummary(monthRows,iso(new Date()))'));
});

test('calendar warns before adding a second planned workout on the same day and refreshes the list after save', async () => {
  const source = await readFile(new URL('../app/kalendarz/page.js', import.meta.url), 'utf8');
  assert.ok(source.includes("rows.some(r=>r.planned_for===selected&&r.status==='planned')"));
  assert.ok(source.includes('setDuplicateWarning(true)'));
  assert.ok(source.includes('onClick={()=>add(null,true)}'));
  assert.ok(source.includes(".select('id,status,planned_for,completed_at,started_at,duration_seconds,note,mode,session_data,plan_workout_id,plan_workout:plan_workouts(name,approx_minutes,plan:plans(name))').single()"));
  assert.ok(source.includes(".eq('planned_for',selected).eq('status','planned').limit(1)"));
  assert.ok(source.includes('setRows(current=>[...current,created])'));
});
