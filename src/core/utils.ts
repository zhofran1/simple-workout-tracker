import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type { SplitColor } from './types';

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

export function createId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export function formatWeight(kg: number | null | undefined): string {
  if (kg === null || kg === undefined || Number.isNaN(kg)) return '—';
  return `${Number(kg.toFixed(1)).toLocaleString('id-ID')} kg`;
}

export function formatHeight(cm: number | null | undefined): string {
  if (cm === null || cm === undefined || Number.isNaN(cm)) return '—';
  return `${Number(cm.toFixed(1)).toLocaleString('id-ID')} cm`;
}

export function formatVolume(kg: number): string {
  return `${Math.round(kg).toLocaleString('id-ID')} kg`;
}

export const SPLIT_COLOR_TOKENS: Record<
  SplitColor,
  {
    label: string;
    dot: string;
    text: string;
    bgSubtle: string;
    border: string;
    hex: string;
  }
> = {
  emerald: {
    label: 'Zamrud',
    dot: 'bg-emerald-500',
    text: 'text-emerald-600 dark:text-emerald-400',
    bgSubtle: 'bg-emerald-500/10',
    border: 'border-emerald-500/30',
    hex: '#10b981',
  },
  sky: {
    label: 'Biru Langit',
    dot: 'bg-sky-500',
    text: 'text-sky-600 dark:text-sky-400',
    bgSubtle: 'bg-sky-500/10',
    border: 'border-sky-500/30',
    hex: '#0ea5e9',
  },
  amber: {
    label: 'Kuning Amber',
    dot: 'bg-amber-500',
    text: 'text-amber-600 dark:text-amber-400',
    bgSubtle: 'bg-amber-500/10',
    border: 'border-amber-500/30',
    hex: '#f59e0b',
  },
  violet: {
    label: 'Ungu',
    dot: 'bg-violet-500',
    text: 'text-violet-600 dark:text-violet-400',
    bgSubtle: 'bg-violet-500/10',
    border: 'border-violet-500/30',
    hex: '#8b5cf6',
  },
  rose: {
    label: 'Merah Mawar',
    dot: 'bg-rose-500',
    text: 'text-rose-600 dark:text-rose-400',
    bgSubtle: 'bg-rose-500/10',
    border: 'border-rose-500/30',
    hex: '#f43f5e',
  },
  slate: {
    label: 'Abu Netral',
    dot: 'bg-zinc-500',
    text: 'text-zinc-600 dark:text-zinc-400',
    bgSubtle: 'bg-zinc-500/10',
    border: 'border-zinc-500/30',
    hex: '#71717a',
  },
};

export const DAY_NAMES_ID: Record<number, { full: string; short: string }> = {
  1: { full: 'Senin', short: 'Sen' },
  2: { full: 'Selasa', short: 'Sel' },
  3: { full: 'Rabu', short: 'Rab' },
  4: { full: 'Kamis', short: 'Kam' },
  5: { full: 'Jumat', short: 'Jum' },
  6: { full: 'Sabtu', short: 'Sab' },
  7: { full: 'Minggu', short: 'Min' },
};
