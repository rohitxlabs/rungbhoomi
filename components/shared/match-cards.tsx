'use client';

import Link from 'next/link';
import { Calendar, Clock, MapPin, Trophy, Award, AlertTriangle } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import type { Match } from '@/lib/types';
import { formatDateOnly, formatDateTime, formatScoreValue, formatTimeOnly } from '@/lib/utils';

export function LiveMatchCard({ match }: { match: Match }) {
  const scoringType = match.event?.scoring_type ?? 'POINTS_BASED';
  const sets = match.match_result?.details?.sets ?? [];

  return (
    <Card className="group relative overflow-hidden border-rose-500/30 bg-gradient-to-br from-white via-white to-rose-50/30 transition-all hover:-translate-y-0.5 hover:shadow-md dark:from-slate-900 dark:via-slate-900 dark:to-rose-950/20">
      <div className="h-1 w-full bg-gradient-to-r from-rose-500 via-amber-500 to-emerald-500" />
      <CardContent className="p-5">
        <div className="mb-4 flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <Link
              href={`/events/${match.event_id}`}
              className="truncate text-xs font-bold uppercase tracking-wider text-slate-700 hover:text-emerald-600 dark:text-slate-200"
            >
              {match.event?.name ?? match.event?.category ?? 'Sport Event'}
            </Link>
            {match.round_name ? (
              <span className="shrink-0 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                {match.round_name}
              </span>
            ) : null}
          </div>

          <Badge variant="live" className="shrink-0">
            <span className="h-2 w-2 animate-pulse rounded-full bg-rose-500" />
            LIVE
          </Badge>
        </div>

        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 rounded-xl bg-slate-50/90 p-4 ring-1 ring-slate-200/70 dark:bg-slate-950/70 dark:ring-slate-800">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-slate-900 dark:text-white sm:text-base">
              {match.team_a?.name ?? 'TBD'}
            </p>
            {match.team_a?.department_or_house ? (
              <p className="truncate text-xs text-slate-500">{match.team_a.department_or_house}</p>
            ) : null}
          </div>

          <div className="flex items-center gap-2.5 font-mono text-2xl font-extrabold tabular-nums text-slate-950 dark:text-white sm:text-3xl">
            <span>{formatScoreValue(match.score_a, scoringType)}</span>
            <span className="text-base font-normal text-slate-400">:</span>
            <span>{formatScoreValue(match.score_b, scoringType)}</span>
          </div>

          <div className="min-w-0 text-right">
            <p className="truncate text-sm font-semibold text-slate-900 dark:text-white sm:text-base">
              {match.team_b?.name ?? 'TBD'}
            </p>
            {match.team_b?.department_or_house ? (
              <p className="truncate text-xs text-slate-500">{match.team_b.department_or_house}</p>
            ) : null}
          </div>
        </div>

        {scoringType === 'SETS_BASED' && sets.length > 0 ? (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {sets.map((s) => (
              <span
                key={s.setNumber}
                className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs text-slate-700 dark:bg-slate-800 dark:text-slate-300"
              >
                S{s.setNumber}: {s.scoreA}-{s.scoreB}
              </span>
            ))}
          </div>
        ) : null}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span className="inline-flex items-center gap-1">
            <MapPin className="h-3.5 w-3.5 text-slate-400" />
            {match.venue}
          </span>
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3.5 w-3.5 text-slate-400" />
            Started {formatTimeOnly(match.started_at ?? match.scheduled_at)}
          </span>
        </div>
      </CardContent>
    </Card>
  );
}

export function UpcomingMatchCard({ match }: { match: Match }) {
  return (
    <Card className="transition-all hover:border-slate-300 hover:shadow-sm dark:hover:border-slate-700">
      <CardContent className="p-5">
        <div className="mb-3 flex items-center justify-between gap-2">
          <Link
            href={`/events/${match.event_id}`}
            className="truncate text-xs font-bold uppercase tracking-wider text-emerald-700 hover:underline dark:text-emerald-400"
          >
            {match.event?.name ?? 'Sport Event'}
          </Link>
          <Badge variant="upcoming">{match.round_name}</Badge>
        </div>

        <div className="flex items-center justify-between gap-3 py-2">
          <p className="min-w-0 flex-1 truncate text-sm font-semibold text-slate-900 dark:text-white">
            {match.team_a?.name ?? 'TBD'}
          </p>
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-500 dark:bg-slate-800">
            VS
          </span>
          <p className="min-w-0 flex-1 truncate text-right text-sm font-semibold text-slate-900 dark:text-white">
            {match.team_b?.name ?? 'TBD'}
          </p>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
          <span className="inline-flex items-center gap-1">
            <Calendar className="h-3.5 w-3.5" />
            {formatDateOnly(match.scheduled_at)} · {formatTimeOnly(match.scheduled_at)}
          </span>
          <span className="inline-flex items-center gap-1">
            <MapPin className="h-3.5 w-3.5" />
            {match.venue}
          </span>
        </div>
      </CardContent>
    </Card>
  );
}

export function CompletedMatchCard({ match }: { match: Match }) {
  const scoringType = match.event?.scoring_type ?? 'POINTS_BASED';

  return (
    <Card className="transition-all hover:border-slate-300 dark:hover:border-slate-700">
      <CardContent className="p-5">
        <div className="mb-3 flex items-center justify-between gap-2">
          <Link
            href={`/events/${match.event_id}`}
            className="truncate text-xs font-bold uppercase tracking-wider text-slate-600 hover:text-emerald-600 dark:text-slate-300"
          >
            {match.event?.name ?? 'Sport Event'} · {match.round_name}
          </Link>
          <Badge variant="completed">FINAL</Badge>
        </div>

        <div className="space-y-2 rounded-xl bg-slate-50 p-3.5 dark:bg-slate-950/60">
          <div className="flex items-center justify-between gap-2">
            <span
              className={`truncate text-sm font-semibold ${
                match.winner_team_id === match.team_a_id
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-slate-700 dark:text-slate-300'
              }`}
            >
              {match.team_a?.name ?? 'Team A'}
              {match.winner_team_id === match.team_a_id ? ' (Winner)' : ''}
            </span>
            <span className="font-mono text-base font-bold tabular-nums text-slate-900 dark:text-white">
              {formatScoreValue(match.score_a, scoringType)}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span
              className={`truncate text-sm font-semibold ${
                match.winner_team_id === match.team_b_id
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-slate-700 dark:text-slate-300'
              }`}
            >
              {match.team_b?.name ?? 'Team B'}
              {match.winner_team_id === match.team_b_id ? ' (Winner)' : ''}
            </span>
            <span className="font-mono text-base font-bold tabular-nums text-slate-900 dark:text-white">
              {formatScoreValue(match.score_b, scoringType)}
            </span>
          </div>
        </div>

        <div className="mt-3 space-y-1.5 text-xs">
          {match.is_tie ? (
            <div className="flex items-center gap-1.5 font-medium text-amber-700 dark:text-amber-300">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              <span>{match.winning_margin ?? 'Match tied — official decision pending'}</span>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-400">
                <Trophy className="h-3.5 w-3.5" />
                Winner: {match.winner_team?.name ?? 'Declared'}
              </span>
              {match.winning_margin ? (
                <span className="inline-flex items-center gap-1 text-slate-500">
                  <Award className="h-3.5 w-3.5" />
                  Margin: {match.winning_margin}
                </span>
              ) : null}
            </div>
          )}

          <div className="flex items-center justify-between text-slate-400">
            <span>
              {match.runner_up_team ? `Runner-up: ${match.runner_up_team.name}` : match.venue}
            </span>
            <span>Ended {formatDateTime(match.completed_at)}</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
