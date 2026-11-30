import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addDaysToKey,
  compareDateKeys,
  getDateKeysBetween,
  getIsoDayOfWeek,
  getMonthRangeKeys,
  getWeekRangeKeys,
  isValidDateKey,
  parseDateKey,
  toDateKey,
} from './dateKey';

test('isValidDateKey validates strict YYYY-MM-DD and leap years', () => {
  assert.equal(isValidDateKey('2026-11-21'), true);
  assert.equal(isValidDateKey('2024-02-29'), true);
  assert.equal(isValidDateKey('2025-02-29'), false);
  assert.equal(isValidDateKey('2026-13-01'), false);
  assert.equal(isValidDateKey('2026-04-31'), false);
  assert.equal(isValidDateKey('21-11-2026'), false);
});

test('parseDateKey and toDateKey round-trip without timezone shift', () => {
  const key = '2026-11-21';
  const parsed = parseDateKey(key);
  assert.equal(parsed.getFullYear(), 2026);
  assert.equal(parsed.getMonth(), 10);
  assert.equal(parsed.getDate(), 21);
  assert.equal(toDateKey(parsed), key);
});

test('getIsoDayOfWeek returns 1 for Monday through 7 for Sunday', () => {
  assert.equal(getIsoDayOfWeek('2026-11-16'), 1); // Monday
  assert.equal(getIsoDayOfWeek('2026-11-21'), 6); // Saturday
  assert.equal(getIsoDayOfWeek('2026-11-22'), 7); // Sunday
});

test('date ranges and additions work accurately across month boundaries', () => {
  assert.equal(addDaysToKey('2026-11-30', 1), '2026-12-01');
  assert.equal(compareDateKeys('2026-11-20', '2026-11-21'), -1);
  assert.deepEqual(getWeekRangeKeys('2026-11-21'), {
    start: '2026-11-16',
    end: '2026-11-22',
  });
  assert.deepEqual(getMonthRangeKeys(2024, 2), {
    start: '2024-02-01',
    end: '2024-02-29',
  });
  assert.deepEqual(getDateKeysBetween('2026-11-19', '2026-11-21'), [
    '2026-11-19',
    '2026-11-20',
    '2026-11-21',
  ]);
});
