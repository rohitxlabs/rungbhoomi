'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  Calendar,
  Clock,
  MapPin,
  Megaphone,
  Radio,
  RefreshCw,
  Search,
  Trophy,
  Users,
  Activity,
} from 'lucide-react';
import { Footer } from '@/components/shared/footer';
import {
  CompletedMatchCard,
  FeaturedMatchBanner,
  LiveMatchCard,
  UpcomingMatchCard,
} from '@/components/shared/match-cards';
import { Navbar } from '@/components/shared/navbar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Alert, EmptyState, Skeleton, StatCard } from '@/components/ui/feedback';
import { Input, Select } from '@/components/ui/input';
import { SegmentedTabs } from '@/components/ui/tabs';
import { publicApi } from '@/lib/api';
import { useRealtimeSportsSync } from '@/lib/supabase-realtime';
import { cn, formatDateOnly, formatScoreValue, formatTimeOnly, SCORING_TYPE_LABELS } from '@/lib/utils';

type StatusFilter = 'ALL' | 'LIVE' | 'UPCOMING' | 'COMPLETED';

export function PublicDashboard() {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [dateFilter, setDateFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const realtimeStatus = useRealtimeSportsSync(
    [['public', 'settings'], ['public', 'events'], ['public', 'matches']],
    'public-hub-live',
    { scope: 'public' }
  );

  const settingsQuery = useQuery({
    queryKey: ['public', 'settings'],
    queryFn: () => publicApi.getSettings(),
  });

  const eventsQuery = useQuery({
    queryKey: ['public', 'events'],
    queryFn: () => publicApi.getEvents(),
  });

  const matchesQuery = useQuery({
    queryKey: ['public', 'matches'],
    queryFn: () => publicApi.getMatches(),
  });

  const events = useMemo(() => eventsQuery.data?.events ?? [], [eventsQuery.data]);
  const allMatches = useMemo(() => matchesQuery.data?.matches ?? [], [matchesQuery.data]);
  const settings = settingsQuery.data?.settings;
  const announcements = settingsQuery.data?.announcements ?? [];

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const ev of events) {
      if (ev.category) set.add(ev.category);
    }
    return ['ALL', ...Array.from(set).sort()];
  }, [events]);

  const availableDates = useMemo(() => {
    const set = new Set<string>();
    for (const m of allMatches) {
      if (m.status !== 'CANCELLED' && m.scheduled_at) {
        set.add(m.scheduled_at.slice(0, 10));
      }
    }
    for (const ev of events) {
      if (ev.event_date) set.add(ev.event_date);
    }
    return Array.from(set).sort();
  }, [allMatches, events]);

  const normalizedSearch = searchQuery.trim().toLowerCase();

  const filteredMatches = useMemo(() => {
    return allMatches.filter((m) => {
      if (m.status === 'CANCELLED') return false;
      if (
        categoryFilter !== 'ALL' &&
        m.event?.category?.toLowerCase() !== categoryFilter.toLowerCase()
      ) {
        return false;
      }
      if (dateFilter !== 'ALL' && !m.scheduled_at.startsWith(dateFilter)) {
        return false;
      }
      if (normalizedSearch) {
        const hay = [
          m.event?.name,
          m.event?.category,
          m.team_a?.name,
          m.team_b?.name,
          m.venue,
          m.round_name,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(normalizedSearch)) return false;
      }
      return true;
    });
  }, [allMatches, categoryFilter, dateFilter, normalizedSearch]);

  const filteredEvents = useMemo(() => {
    return events.filter((ev) => {
      if (statusFilter !== 'ALL' && ev.status !== statusFilter) return false;
      if (categoryFilter !== 'ALL' && ev.category.toLowerCase() !== categoryFilter.toLowerCase()) {
        return false;
      }
      if (dateFilter !== 'ALL' && ev.event_date !== dateFilter) {
        return false;
      }
      if (normalizedSearch) {
        const hay = `${ev.name} ${ev.category} ${ev.venue}`.toLowerCase();
        if (!hay.includes(normalizedSearch)) return false;
      }
      return true;
    });
  }, [events, statusFilter, categoryFilter, dateFilter, normalizedSearch]);

  const liveMatches = filteredMatches.filter((m) => m.status === 'LIVE');
  const upcomingMatches = filteredMatches.filter((m) => m.status === 'UPCOMING');
  const completedMatches = filteredMatches.filter((m) => m.status === 'COMPLETED');

  const spotlightMatch = liveMatches[0] ?? upcomingMatches[0] ?? completedMatches[0];
  const remainingLiveMatches = liveMatches.length > 1 ? liveMatches.slice(1) : [];

  const totalLiveCount = allMatches.filter((m) => m.status === 'LIVE').length;
  const totalUpcomingCount = allMatches.filter((m) => m.status === 'UPCOMING').length;
  const totalCompletedCount = allMatches.filter((m) => m.status === 'COMPLETED').length;

  const isLoading = eventsQuery.isLoading || matchesQuery.isLoading;
  const hasError = eventsQuery.isError || matchesQuery.isError;

  const showLive = statusFilter === 'ALL' || statusFilter === 'LIVE';
  const showUpcoming = statusFilter === 'ALL' || statusFilter === 'UPCOMING';
  const showCompleted = statusFilter === 'ALL' || statusFilter === 'COMPLETED';

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar realtimeStatus={realtimeStatus} sportsDayName={settings?.sports_day_name} />

      <main className="mx-auto w-full max-w-7xl flex-1 space-y-8 px-4 py-6 sm:px-6 lg:px-8">
        {/* Header & Overview Stats */}
        <section className="space-y-5">
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[11px] font-medium text-[#DCE6F7]">
                <Radio className="h-3 w-3 animate-pulse text-emerald-300" />
                <span>{settings?.college_name ?? 'College Sports Complex'}</span>
              </div>
              <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
                {settings?.sports_day_name ?? 'Rungbhoomi — College Sports Day'}
              </h1>
              <p className="max-w-2xl text-sm text-[var(--fg-muted)]">
                {settings?.tagline ?? 'Real-time scores, match schedules, venues, and official results'}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-3 sm:w-auto">
              <StatCard label="Live Now" value={totalLiveCount} accentClass="text-rose-400" />
              <StatCard label="Upcoming" value={totalUpcomingCount} accentClass="text-sky-200" />
              <StatCard
                label="Completed"
                value={totalCompletedCount}
                accentClass="text-emerald-300"
              />
            </div>
          </div>

          {announcements.length > 0 ? (
            <div className="flex items-start gap-3 rounded-2xl border border-white/15 bg-[#1C245B]/90 px-4 py-3 text-xs sm:text-sm">
              <Megaphone className="mt-0.5 h-4 w-4 shrink-0 text-[#DCE6F7]" />
              <div className="min-w-0 flex-1">
                <span className="font-semibold text-white">{announcements[0].title}: </span>
                <span className="text-[var(--fg-muted)]">{announcements[0].message}</span>
              </div>
            </div>
          ) : null}
        </section>

        {/* Spotlight Stadium Match Banner */}
        {!isLoading && spotlightMatch ? (
          <section className="space-y-3">
            <FeaturedMatchBanner match={spotlightMatch} />
          </section>
        ) : null}

        {/* Pill Filter Controls */}
        <section className="space-y-3 rounded-2xl border border-white/10 bg-[var(--surface)]/90 p-4 shadow-sm">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <SegmentedTabs
              value={statusFilter}
              onChange={setStatusFilter}
              options={[
                { id: 'ALL', label: 'All Matches', count: filteredMatches.length },
                { id: 'LIVE', label: 'Live', count: liveMatches.length },
                { id: 'UPCOMING', label: 'Upcoming', count: upcomingMatches.length },
                { id: 'COMPLETED', label: 'Results', count: completedMatches.length },
              ]}
            />

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <div className="w-full sm:w-44">
                <Select
                  aria-label="Filter by sport category"
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                >
                  {categories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat === 'ALL' ? 'All Sports' : cat}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--fg-muted)]" />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search team, sport, venue..."
                  className="pl-9"
                />
              </div>
            </div>
          </div>

          {availableDates.length > 0 ? (
            <div className="flex items-center gap-1.5 overflow-x-auto border-t border-white/10 pt-3">
              <span className="mr-1 shrink-0 text-[11px] font-medium text-[var(--fg-muted)]">
                Date:
              </span>
              <button
                type="button"
                onClick={() => setDateFilter('ALL')}
                className={cn(
                  'shrink-0 rounded-full px-3 py-1 text-xs font-semibold transition-colors cursor-pointer',
                  dateFilter === 'ALL'
                    ? 'bg-[#DCE6F7] text-[#101642]'
                    : 'bg-white/5 text-[var(--fg-muted)] hover:text-white'
                )}
              >
                All Dates
              </button>
              {availableDates.map((dateStr) => {
                const active = dateFilter === dateStr;
                return (
                  <button
                    key={dateStr}
                    type="button"
                    onClick={() => setDateFilter(dateStr)}
                    className={cn(
                      'shrink-0 rounded-full px-3 py-1 font-mono text-xs font-semibold transition-colors cursor-pointer',
                      active
                        ? 'bg-[#DCE6F7] text-[#101642]'
                        : 'bg-white/5 text-[var(--fg-muted)] hover:text-white'
                    )}
                  >
                    {formatDateOnly(dateStr)}
                  </button>
                );
              })}
            </div>
          ) : null}
        </section>

        {hasError ? (
          <Alert variant="error">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span>Unable to load live sports data from the API server.</span>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  eventsQuery.refetch();
                  matchesQuery.refetch();
                }}
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Retry
              </Button>
            </div>
          </Alert>
        ) : null}

        {isLoading ? (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            <Skeleton className="h-48" />
            <Skeleton className="h-48" />
            <Skeleton className="h-48" />
          </div>
        ) : null}

        {/* LIVE MATCHES */}
        {!isLoading && showLive ? (
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 animate-pulse rounded-full bg-[#F44336]" />
                <h2 className="text-base font-semibold tracking-tight text-white sm:text-lg">
                  Live Matches
                </h2>
                <Badge variant="live">{liveMatches.length}</Badge>
              </div>
              <span className="text-xs text-[var(--fg-muted)]">Real-time scoreboard</span>
            </div>

            {liveMatches.length === 0 ? (
              <EmptyState
                icon={Activity}
                title="No matches currently live"
                description="Live scoreboards will appear here the moment a referee starts a scheduled match."
              />
            ) : (
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {(statusFilter === 'LIVE' ? liveMatches : remainingLiveMatches.length > 0 ? remainingLiveMatches : liveMatches).map(
                  (match) => (
                    <LiveMatchCard key={match.id} match={match} />
                  )
                )}
              </div>
            )}
          </section>
        ) : null}

        {/* REFERENCE-STYLE TIMELINE / LIVE MATCH FEED */}
        {!isLoading && filteredMatches.length > 0 ? (
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold tracking-tight text-white sm:text-lg">
                Match Timeline
              </h2>
              <span className="text-xs text-[var(--fg-muted)]">Latest fixtures &amp; updates</span>
            </div>
            <div className="space-y-2.5">
              {filteredMatches.slice(0, 6).map((m) => (
                <Link
                  key={m.id}
                  href={`/events/${m.event_id}`}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#1B2253]/90 px-4 py-3 transition-colors hover:border-white/25 hover:bg-[#222B66]"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="shrink-0 rounded-lg bg-white/10 px-2.5 py-1 font-mono text-xs font-semibold text-[#DCE6F7]">
                      {formatTimeOnly(m.started_at ?? m.scheduled_at)}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-white">
                        {m.team_a?.name ?? 'TBD'} vs {m.team_b?.name ?? 'TBD'}
                      </p>
                      <p className="truncate text-xs text-[var(--fg-muted)]">
                        {m.event?.name} · {m.round_name} · {m.venue}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    {m.status !== 'UPCOMING' ? (
                      <span className="font-mono text-sm font-bold tabular-nums text-[#DCE6F7]">
                        {formatScoreValue(m.score_a, m.event?.scoring_type)} :{' '}
                        {formatScoreValue(m.score_b, m.event?.scoring_type)}
                      </span>
                    ) : null}
                    <Badge
                      variant={
                        m.status === 'LIVE'
                          ? 'live'
                          : m.status === 'COMPLETED'
                            ? 'completed'
                            : 'upcoming'
                      }
                    >
                      {m.status}
                    </Badge>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        ) : null}

        {/* SPORTS EVENTS DIRECTORY */}
        {!isLoading ? (
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold tracking-tight text-white sm:text-lg">
                Sports Events &amp; Venues
              </h2>
              <span className="text-xs text-[var(--fg-muted)]">
                Select an event for full schedule &amp; results
              </span>
            </div>

            {filteredEvents.length === 0 ? (
              <EmptyState
                icon={Trophy}
                title="No matching events"
                description="Adjust your status, sport category, date, or search filters to view events."
              />
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {filteredEvents.map((ev) => (
                  <Link key={ev.id} href={`/events/${ev.id}`} className="group">
                    <div className="flex h-full flex-col justify-between rounded-2xl border border-white/10 bg-[var(--surface)]/95 p-5 shadow-sm transition-all duration-150 group-hover:border-white/25 group-hover:bg-[#1b2357]">
                      <div>
                        <div className="mb-3 flex items-center justify-between gap-2">
                          <Badge variant="secondary">{ev.category}</Badge>
                          <Badge
                            variant={
                              ev.status === 'LIVE'
                                ? 'live'
                                : ev.status === 'COMPLETED'
                                  ? 'completed'
                                  : 'upcoming'
                            }
                          >
                            {ev.status}
                          </Badge>
                        </div>
                        <h3 className="text-base font-semibold tracking-tight text-white group-hover:text-[#DCE6F7]">
                          {ev.name}
                        </h3>
                        {ev.description ? (
                          <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[var(--fg-muted)]">
                            {ev.description}
                          </p>
                        ) : null}
                      </div>

                      <div className="mt-4 space-y-2 border-t border-white/10 pt-3 text-xs text-[var(--fg-muted)]">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1 truncate">
                            <MapPin className="h-3.5 w-3.5 shrink-0" />
                            {ev.venue}
                          </span>
                          <span className="inline-flex shrink-0 items-center gap-1">
                            <Users className="h-3.5 w-3.5" />
                            {ev.team_count ?? 0} teams
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="h-3.5 w-3.5" />
                            {formatDateOnly(ev.event_date)}
                          </span>
                          <span className="inline-flex items-center gap-1 font-semibold text-[#DCE6F7]">
                            {SCORING_TYPE_LABELS[ev.scoring_type]}
                            <ArrowRight className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5" />
                          </span>
                        </div>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </section>
        ) : null}

        {/* UPCOMING SCHEDULE */}
        {!isLoading && showUpcoming ? (
          <section className="space-y-4">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-sky-300" />
              <h2 className="text-base font-semibold tracking-tight text-white sm:text-lg">
                Upcoming Matches
              </h2>
              <Badge variant="upcoming">{upcomingMatches.length}</Badge>
            </div>

            {upcomingMatches.length === 0 ? (
              <EmptyState
                icon={Clock}
                title="No upcoming matches"
                description="There are no scheduled upcoming matches under the current filters."
              />
            ) : (
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {upcomingMatches.map((match) => (
                  <UpcomingMatchCard key={match.id} match={match} />
                ))}
              </div>
            )}
          </section>
        ) : null}

        {/* COMPLETED MATCHES & WINNERS */}
        {!isLoading && showCompleted ? (
          <section className="space-y-4">
            <div className="flex items-center gap-2">
              <Trophy className="h-4 w-4 text-[#DCE6F7]" />
              <h2 className="text-base font-semibold tracking-tight text-white sm:text-lg">
                Completed Results &amp; Winners
              </h2>
              <Badge variant="completed">{completedMatches.length}</Badge>
            </div>

            {completedMatches.length === 0 ? (
              <EmptyState
                icon={Trophy}
                title="No completed results yet"
                description="Final scores, winning margins, and tournament winners will appear here automatically."
              />
            ) : (
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {completedMatches.map((match) => (
                  <CompletedMatchCard key={match.id} match={match} />
                ))}
              </div>
            )}
          </section>
        ) : null}
      </main>

      <Footer sportsDayName={settings?.sports_day_name} />
    </div>
  );
}
