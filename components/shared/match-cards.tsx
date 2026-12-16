'use client';

import Link from 'next/link';
import {
  ArrowUpRight,
  Award,
  Calendar,
  Clock,
  MapPin,
  Trophy,
  AlertTriangle,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import type { Match, Team } from '@/lib/types';
import { cn, formatDateOnly, formatDateTime, formatScoreValue, formatTimeOnly } from '@/lib/utils';

function getTeamMonogram(team: Team | null, fallback: string): string {
  if (team?.short_code) return team.short_code.slice(0, 4).toUpperCase();
  if (!team?.name) return fallback;
  const words = team.name.trim().split(/\s+/);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  return team.name.slice(0, 3).toUpperCase();
}

function TeamCrest({
  team,
  fallback,
  variant = 'navy',
}: {
  team: Team | null;
  fallback: string;
  variant?: 'navy' | 'stadium' | 'winner';
}) {
  return (
    <div
      className={cn(
        'flex shrink-0 items-center justify-center rounded-xl border font-mono font-bold tracking-tight shadow-sm',
        variant === 'stadium' &&
          'h-12 w-14 border-white/25 bg-white/15 text-sm text-white backdrop-blur-md sm:h-14 sm:w-16',
        variant === 'winner' &&
          'h-10 w-10 border-emerald-300/40 bg-emerald-400/20 text-xs text-emerald-100',
        variant === 'navy' &&
          'h-10 w-10 border-white/15 bg-white/10 text-xs text-[#DCE6F7]'
      )}
    >
      {getTeamMonogram(team, fallback)}
    </div>
  );
}

/**
 * Featured Stadium Scoreboard Card inspired by the midnight-navy reference UI:
 * - Top frosted date/event ribbon pill
 * - Atmospheric stadium-lit backdrop with centered frosted score capsule (2 : 4)
 * - Left & right team crests and names
 * - Coral-red LIVE pill anchored cleanly at the bottom
 */
export function FeaturedMatchBanner({ match }: { match: Match }) {
  const scoringType = match.event?.scoring_type ?? 'POINTS_BASED';
  const sets = match.match_result?.details?.sets ?? [];
  const isLive = match.status === 'LIVE';
  const isCompleted = match.status === 'COMPLETED';

  return (
    <Link href={`/events/${match.event_id}`} className="group block">
      <div className="relative pt-3">
        {/* Top Centered Date & Event Ribbon */}
        <div className="relative z-10 mx-auto -mb-3.5 w-fit max-w-[90%] rounded-full border border-white/30 bg-[#DCE6F7] px-4 py-1 text-center text-[11px] font-bold tracking-tight text-[#101642] shadow-md">
          <span className="truncate">
            {formatDateOnly(match.started_at ?? match.scheduled_at)} ·{' '}
            {match.event?.name ?? 'Match'}
          </span>
        </div>

        {/* Stadium Backdrop Card */}
        <div
          className="relative overflow-hidden rounded-2xl border border-white/20 px-4 pb-5 pt-7 text-white shadow-xl transition-transform duration-150 group-hover:-translate-y-0.5 sm:px-8 sm:pt-8"
          style={{
            background:
              'radial-gradient(ellipse 80% 70% at 50% 10%, rgba(214,226,248,0.38), rgba(74,88,125,0.55) 55%, rgba(28,36,78,0.92) 100%)',
          }}
        >
          {/* Subtle architectural stadium pitch perspective lines */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-20 opacity-25"
            style={{
              background:
                'linear-gradient(to top, rgba(255,255,255,0.45), transparent), repeating-linear-gradient(90deg, transparent, transparent 36px, rgba(255,255,255,0.22) 37px)',
            }}
          />

          <div className="relative z-10 grid grid-cols-[1fr_auto_1fr] items-center gap-3 sm:gap-6">
            {/* Team A */}
            <div className="flex flex-col items-center text-center">
              <TeamCrest team={match.team_a} fallback="TA" variant="stadium" />
              <p className="mt-2.5 max-w-[140px] truncate text-sm font-bold text-white sm:max-w-[200px] sm:text-base">
                {match.team_a?.name ?? 'TBD'}
              </p>
              <p className="mt-0.5 truncate text-[11px] text-white/75">
                {match.team_a?.department_or_house ?? match.round_name}
              </p>
            </div>

            {/* Centered Frosted Score Capsule */}
            <div className="flex flex-col items-center gap-2">
              <div className="flex items-center justify-center gap-2.5 rounded-2xl border border-white/25 bg-white/15 px-5 py-2.5 font-mono text-2xl font-bold tabular-nums tracking-tight text-white shadow-inner backdrop-blur-md sm:px-7 sm:py-3 sm:text-4xl">
                <span>{formatScoreValue(match.score_a, scoringType)}</span>
                <span className="text-lg text-white/60 sm:text-2xl">:</span>
                <span>{formatScoreValue(match.score_b, scoringType)}</span>
              </div>

              {scoringType === 'SETS_BASED' && sets.length > 0 ? (
                <div className="flex flex-wrap justify-center gap-1">
                  {sets.map((s) => (
                    <span
                      key={s.setNumber}
                      className="rounded-full bg-black/25 px-2 py-0.5 font-mono text-[10px] text-white/90"
                    >
                      S{s.setNumber} {s.scoreA}-{s.scoreB}
                    </span>
                  ))}
                </div>
              ) : null}
            </div>

            {/* Team B */}
            <div className="flex flex-col items-center text-center">
              <TeamCrest team={match.team_b} fallback="TB" variant="stadium" />
              <p className="mt-2.5 max-w-[140px] truncate text-sm font-bold text-white sm:max-w-[200px] sm:text-base">
                {match.team_b?.name ?? 'TBD'}
              </p>
              <p className="mt-0.5 truncate text-[11px] text-white/75">
                {match.team_b?.department_or_house ?? match.venue}
              </p>
            </div>
          </div>

          {/* Bottom Centered Status Pill + Venue */}
          <div className="relative z-10 mt-5 flex flex-col items-center gap-1.5">
            {isLive ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F44336] px-4 py-1 text-[11px] font-bold uppercase tracking-wider text-white shadow-md">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />
                LIVE
              </span>
            ) : isCompleted ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DCE6F7] px-4 py-1 text-[11px] font-bold uppercase tracking-wider text-[#101642] shadow-md">
                FINAL · {match.winner_team?.name ?? 'Result'}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-4 py-1 text-[11px] font-bold uppercase tracking-wider text-white backdrop-blur-xs">
                {formatTimeOnly(match.scheduled_at)} · UPCOMING
              </span>
            )}
            <span className="text-[11px] text-white/75">
              {match.round_name} · {match.venue}
            </span>
          </div>
        </div>
      </div>
    </Link>
  );
}

export function LiveMatchCard({
  match,
}: {
  match: Match;
  featured?: boolean;
}) {
  const scoringType = match.event?.scoring_type ?? 'POINTS_BASED';
  const sets = match.match_result?.details?.sets ?? [];

  return (
    <div className="group flex flex-col justify-between rounded-2xl border border-white/15 bg-[var(--surface)]/95 p-5 shadow-md transition-all duration-150 hover:border-white/25 hover:bg-[#1b2357]">
      <div>
        <div className="mb-4 flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <Link
              href={`/events/${match.event_id}`}
              className="truncate text-xs font-semibold text-[#DCE6F7] hover:text-white"
            >
              {match.event?.name ?? match.event?.category ?? 'Sport Event'}
            </Link>
            <span className="shrink-0 rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-medium text-[var(--fg-muted)]">
              {match.round_name}
            </span>
          </div>

          <Badge variant="live" className="shrink-0">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />
            LIVE
          </Badge>
        </div>

        {/* Stadium Scoreboard Inner Row */}
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 rounded-xl border border-white/10 bg-[#101642]/80 px-3.5 py-4">
          <div className="flex min-w-0 flex-col items-center text-center">
            <TeamCrest team={match.team_a} fallback="TA" variant="navy" />
            <p className="mt-2 w-full truncate text-xs font-semibold text-white sm:text-sm">
              {match.team_a?.name ?? 'TBD'}
            </p>
          </div>

          <div className="rounded-xl border border-white/15 bg-white/10 px-3.5 py-2 font-mono text-xl font-bold tabular-nums text-white backdrop-blur-xs sm:text-2xl">
            {formatScoreValue(match.score_a, scoringType)}{' '}
            <span className="text-white/45">:</span>{' '}
            {formatScoreValue(match.score_b, scoringType)}
          </div>

          <div className="flex min-w-0 flex-col items-center text-center">
            <TeamCrest team={match.team_b} fallback="TB" variant="navy" />
            <p className="mt-2 w-full truncate text-xs font-semibold text-white sm:text-sm">
              {match.team_b?.name ?? 'TBD'}
            </p>
          </div>
        </div>

        {scoringType === 'SETS_BASED' && sets.length > 0 ? (
          <div className="mt-3 flex flex-wrap justify-center gap-1.5">
            {sets.map((s) => (
              <span
                key={s.setNumber}
                className="rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 font-mono text-[10px] text-[var(--fg-muted)]"
              >
                S{s.setNumber}: {s.scoreA}-{s.scoreB}
              </span>
            ))}
          </div>
        ) : null}
      </div>

      <Link
        href={`/events/${match.event_id}`}
        className="mt-4 flex items-center justify-between gap-2 border-t border-white/10 pt-3 text-xs text-[var(--fg-muted)] transition-colors hover:text-white"
      >
        <div className="flex min-w-0 flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1 truncate">
            <MapPin className="h-3.5 w-3.5 shrink-0" />
            {match.venue}
          </span>
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3.5 w-3.5 shrink-0" />
            {formatTimeOnly(match.started_at ?? match.scheduled_at)}
          </span>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1 font-semibold text-[#DCE6F7]">
          Details
          <ArrowUpRight className="h-3.5 w-3.5" />
        </span>
      </Link>
    </div>
  );
}

export function UpcomingMatchCard({ match }: { match: Match }) {
  return (
    <div className="flex flex-col justify-between rounded-2xl border border-white/10 bg-[var(--surface)]/90 p-4 shadow-sm transition-colors hover:border-white/20">
      <div className="mb-3 flex items-center justify-between gap-2">
        <Link
          href={`/events/${match.event_id}`}
          className="truncate text-xs font-semibold text-[#DCE6F7] hover:text-white"
        >
          {match.event?.name ?? 'Sport Event'}
        </Link>
        <Badge variant="upcoming">{match.round_name}</Badge>
      </div>

      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2.5 rounded-xl border border-white/10 bg-[#101642]/65 px-3 py-3">
        <div className="flex min-w-0 items-center gap-2">
          <TeamCrest team={match.team_a} fallback="TA" variant="navy" />
          <p className="truncate text-sm font-semibold text-white">
            {match.team_a?.name ?? 'TBD'}
          </p>
        </div>
        <span className="rounded-full border border-white/15 bg-white/10 px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#DCE6F7]">
          VS
        </span>
        <div className="flex min-w-0 items-center justify-end gap-2">
          <p className="truncate text-right text-sm font-semibold text-white">
            {match.team_b?.name ?? 'TBD'}
          </p>
          <TeamCrest team={match.team_b} fallback="TB" variant="navy" />
        </div>
      </div>

      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--fg-muted)]">
        <span className="inline-flex items-center gap-1.5">
          <Calendar className="h-3.5 w-3.5 text-[#DCE6F7]" />
          {formatDateOnly(match.scheduled_at)} · {formatTimeOnly(match.scheduled_at)}
        </span>
        <span className="inline-flex items-center gap-1">
          <MapPin className="h-3.5 w-3.5" />
          {match.venue}
        </span>
      </div>
    </div>
  );
}

export function CompletedMatchCard({ match }: { match: Match }) {
  const scoringType = match.event?.scoring_type ?? 'POINTS_BASED';
  const aWon = match.winner_team_id === match.team_a_id;
  const bWon = match.winner_team_id === match.team_b_id;

  return (
    <div className="flex flex-col justify-between rounded-2xl border border-white/10 bg-[var(--surface)]/90 p-4 shadow-sm transition-colors hover:border-white/20">
      <div>
        <div className="mb-3 flex items-center justify-between gap-2">
          <Link
            href={`/events/${match.event_id}`}
            className="truncate text-xs font-semibold text-[var(--fg-muted)] hover:text-white"
          >
            {match.event?.name ?? 'Sport Event'} · {match.round_name}
          </Link>
          <Badge variant="completed">FINAL</Badge>
        </div>

        <div className="space-y-2 rounded-xl border border-white/10 bg-[#101642]/65 p-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2.5">
              <TeamCrest
                team={match.team_a}
                fallback="TA"
                variant={aWon ? 'winner' : 'navy'}
              />
              <span
                className={cn(
                  'truncate text-sm',
                  aWon ? 'font-bold text-white' : 'font-medium text-[var(--fg-muted)]'
                )}
              >
                {match.team_a?.name ?? 'Team A'}
              </span>
            </div>
            <span
              className={cn(
                'font-mono text-lg font-bold tabular-nums',
                aWon ? 'text-[#DCE6F7]' : 'text-[var(--fg-muted)]'
              )}
            >
              {formatScoreValue(match.score_a, scoringType)}
            </span>
          </div>

          <div className="h-px bg-white/10" />

          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2.5">
              <TeamCrest
                team={match.team_b}
                fallback="TB"
                variant={bWon ? 'winner' : 'navy'}
              />
              <span
                className={cn(
                  'truncate text-sm',
                  bWon ? 'font-bold text-white' : 'font-medium text-[var(--fg-muted)]'
                )}
              >
                {match.team_b?.name ?? 'Team B'}
              </span>
            </div>
            <span
              className={cn(
                'font-mono text-lg font-bold tabular-nums',
                bWon ? 'text-[#DCE6F7]' : 'text-[var(--fg-muted)]'
              )}
            >
              {formatScoreValue(match.score_b, scoringType)}
            </span>
          </div>
        </div>
      </div>

      <div className="mt-3.5 space-y-1.5 border-t border-white/10 pt-3 text-xs">
        {match.is_tie ? (
          <div className="flex items-center gap-1.5 font-medium text-amber-300">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            <span>{match.winning_margin ?? 'Match tied — official decision pending'}</span>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-300">
              <Trophy className="h-3.5 w-3.5" />
              {match.winner_team?.name ?? 'Winner Declared'}
            </span>
            {match.winning_margin ? (
              <span className="inline-flex items-center gap-1 text-[var(--fg-muted)]">
                <Award className="h-3.5 w-3.5" />
                {match.winning_margin}
              </span>
            ) : null}
          </div>
        )}

        <div className="flex items-center justify-between text-[11px] text-[var(--fg-muted)]">
          <span>
            {match.runner_up_team ? `Runner-up: ${match.runner_up_team.name}` : match.venue}
          </span>
          <span>{formatDateTime(match.completed_at)}</span>
        </div>
      </div>
    </div>
  );
}
