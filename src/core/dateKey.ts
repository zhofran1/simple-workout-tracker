import { addDays, endOfMonth, endOfWeek, format, startOfMonth, startOfWeek } from 'date-fns';
import { id as idLocale } from 'date-fns/locale';
import type { DayOfWeek } from './types';

const DATE_KEY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Validates that a string is a strictly valid YYYY-MM-DD calendar date.
 */
export function isValidDateKey(value: string): boolean {
  if (!DATE_KEY_REGEX.test(value)) return false;
  const [yStr, mStr, dStr] = value.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  const day = Number(dStr);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const date = new Date(year, month - 1, day);
  return (
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  );
}

/**
 * Converts a local Date object to YYYY-MM-DD without UTC timezone drift.
 */
export function toDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Parses a YYYY-MM-DD key into a local midnight Date object.
 */
export function parseDateKey(key: string): Date {
  if (!isValidDateKey(key)) {
    throw new Error(`Format tanggal tidak valid: "${key}". Gunakan YYYY-MM-DD.`);
  }
  const [year, month, day] = key.split('-').map(Number);
  return new Date(year, month - 1, day, 0, 0, 0, 0);
}

export function todayDateKey(now: Date = new Date()): string {
  return toDateKey(now);
}

export function addDaysToKey(key: string, days: number): string {
  return toDateKey(addDays(parseDateKey(key), days));
}

/**
 * Returns ISO weekday: 1 = Monday ... 7 = Sunday.
 */
export function getIsoDayOfWeek(key: string): DayOfWeek {
  const day = parseDateKey(key).getDay();
  return (day === 0 ? 7 : day) as DayOfWeek;
}

export function compareDateKeys(a: string, b: string): number {
  if (a === b) return 0;
  return a < b ? -1 : 1;
}

export function getDateKeysBetween(startKey: string, endKey: string): string[] {
  if (compareDateKeys(startKey, endKey) > 0) return [];
  const result: string[] = [];
  let cursor = startKey;
  while (compareDateKeys(cursor, endKey) <= 0) {
    result.push(cursor);
    cursor = addDaysToKey(cursor, 1);
  }
  return result;
}

export function getWeekRangeKeys(anchorKey: string): { start: string; end: string } {
  const d = parseDateKey(anchorKey);
  const start = startOfWeek(d, { weekStartsOn: 1 });
  const end = endOfWeek(d, { weekStartsOn: 1 });
  return { start: toDateKey(start), end: toDateKey(end) };
}

export function getMonthRangeKeys(year: number, month1Based: number): { start: string; end: string } {
  const d = new Date(year, month1Based - 1, 1);
  return {
    start: toDateKey(startOfMonth(d)),
    end: toDateKey(endOfMonth(d)),
  };
}

export function getYearRangeKeys(year: number): { start: string; end: string } {
  return {
    start: `${year}-01-01`,
    end: `${year}-12-31`,
  };
}

export function formatDateKeyDisplay(key: string, pattern = 'EEEE, d MMMM yyyy'): string {
  return format(parseDateKey(key), pattern, { locale: idLocale });
}
