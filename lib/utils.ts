import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type { ScoringType } from './types';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const SCORING_TYPE_LABELS: Record<ScoringType, string> = {
  POINTS_BASED: 'Points Based',
  SETS_BASED: 'Sets Based',
  WINNER_BASED: 'Winner Based',
  TIME_BASED: 'Time Based (Lower Wins)',
  DISTANCE_BASED: 'Distance Based (Higher Wins)',
};

export function formatScoreValue(score: number, scoringType?: ScoringType): string {
  if (scoringType === 'TIME_BASED') {
    return score > 0 ? `${Number(score).toFixed(2)}s` : '--';
  }
  if (scoringType === 'DISTANCE_BASED') {
    return score > 0 ? `${Number(score).toFixed(2)}m` : '--';
  }
  return String(Math.round(Number(score)));
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return 'TBD';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'TBD';
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatTimeOnly(iso: string | null | undefined): string {
  if (!iso) return 'TBD';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'TBD';
  return date.toLocaleTimeString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDateOnly(dateStr: string | null | undefined): string {
  if (!dateStr) return 'TBD';
  const date = new Date(dateStr.includes('T') ? dateStr : `${dateStr}T00:00:00`);
  if (Number.isNaN(date.getTime())) return dateStr;
  return date.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}
