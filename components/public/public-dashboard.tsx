'use client';

import Link from 'next/link';
import { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Calendar,
  MapPin,
  Megaphone,
  RefreshCw,
  Search,
  Trophy,
  Users,
  Radio,
  ArrowRight,
} from 'lucide-react';
import { Navbar } from '@/components/shared/navbar';
import {
  CompletedMatchCard,
  LiveMatchCard,
  UpcomingMatchCard,
} from '@/components/shared/match-cards';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Alert, Skeleton } from '@/components/ui/feedback';
import { Input } from '@/components/ui/input';
import { publicApi } from '@/lib/api';
import { useRealtimeSportsSync } from '@/lib/supabase-realtime';
import { formatDateOnly, SCORING_TYPE_LABELS } from '@/lib/utils';

type StatusFilter = 'ALL' | 'LIVE' | 'UPCOMING' | 'COMPLETED';

export function PublicDashboard() {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const realtimeStatus = useRealtimeSportsSync(
    [['public', 'settings'], ['public', 'events'], ['public', 'matches']],
    'public-hub-live'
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

  const normalizedSearch = searchQuery.trim().toLowerCase();

  const filteredMatches = useMemo(() => {
    return allMatches.filter((m) => {
      if (m.status === 'CANCELLED') return false;
      if (categoryFilter !== 'ALL' && m.event?.category?.toLowerCase() !== categoryFilter.toLowerCase()) {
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
  }, [allMatches, categoryFilter, normalizedSearch]);

  const filteredEvents = useMemo(() => {
    return events.filter((ev) => {
      if (statusFilter !== 'ALL' && ev.status !== statusFilter) return false;
      if (categoryFilter !== 'ALL' && ev.category.toLowerCase() !== categoryFilter.toLowerCase()) {
        return false;
      }
      if (normalizedSearch) {
        const hay = `${ev.name} ${ev.category} ${ev.venue}`.toLowerCase();
        if (!hay.includes(normalizedSearch)) return false;
      }
      return true;
    });
  }, [events, statusFilter, categoryFilter, normalizedSearch]);

  const liveMatches = filteredMatches.filter((m) => m.status === 'LIVE');
  const upcomingMatches = filteredMatches.filter((m) => m.status === 'UPCOMING');
  const completedMatches = filteredMatches.filter((m) => m.status === 'COMPLETED');

  const isLoading = eventsQuery.isLoading || matchesQuery.isLoading;
  const hasError = eventsQuery.isError || matchesQuery.isError;

  const showLive = statusFilter === 'ALL' || statusFilter === 'LIVE';
  const showUpcoming = statusFilter === 'ALL' || statusFilter === 'UPCOMING';
  const showCompleted = statusFilter === 'ALL' || statusFilter === 'COMPLETED';

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
      <Navbar realtimeStatus={realtimeStatus} sportsDayName={settings?.sports_day_name} />

      <main className="mx-auto max-w-7xl space-y-8 px-4 py-6 sm:px-6 lg:px-8">
        {/* Hero Header */}
        <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-slate-900 to-emerald-950 p-6 text-white shadow-xl sm:p-8">
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-300 ring-1 ring-emerald-400/30">
                <Radio className="h-3.5 w-3.5 animate-pulse" />
                <span>{settings?.college_name ?? 'College Sports Complex'}</span>
              </div>
              <h1 className="text-2xl font-extrabold tracking-tight sm:text-4xl">
                {settings?.sports_day_name ?? 'Rungbhoomi — College Sports Day'}
              </h1>
              <p className="max-w-2xl text-sm text-slate-300 sm:text-base">
                {settings?.tagline ?? 'Real-time scores, match schedules, venues, and official results'}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-3 sm:gap-4">
              <div className="rounded-2xl bg-white/10 p-3 text-center backdrop-blur-xs sm:px-5">
                <p className="font-mono text-2xl font-bold tabular-nums text-rose-400">
                  {allMatches.filter((m) => m.status === 'LIVE').length}
                </p>
                <p className="text-[11px] font-medium uppercase tracking-wider text-slate-300">
                  Live Now
                </p>
              </div>
              <div className="rounded-2xl bg-white/10 p-3 text-center backdrop-blur-xs sm:px-5">
                <p className="font-mono text-2xl font-bold tabular-nums text-amber-300">
                  {allMatches.filter((m) => m.status === 'UPCOMING').length}
                </p>
                <p className="text-[11px] font-medium uppercase tracking-wider text-slate-300">
                  Upcoming
                </p>
              </div>
              <div className="rounded-2xl bg-white/10 p-3 text-center backdrop-blur-xs sm:px-5">
                <p className="font-mono text-2xl font-bold tabular-nums text-emerald-300">
                  {allMatches.filter((m) => m.status === 'COMPLETED').length}
                </p>
                <p className="text-[11px] font-medium uppercase tracking-wider text-slate-300">
                  Completed
                </p>
              </div>
            </div>
          </div>

          {announcements.length > 0 ? (
            <div className="mt-6 flex items-start gap-3 rounded-2xl bg-white/10 px-4 py-3 text-sm ring-1 ring-white/15">
              <Megaphone className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
              <div className="min-w-0 flex-1">
                <span className="font-semibold text-amber-200">{announcements[0].title}: </span>
                <span className="text-slate-100">{announcements[0].message}</span>
              </div>
            </div>
          ) : null}
        </section>

        {/* Filter Bar */}
        <section className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-1.5">
            {(['ALL', 'LIVE', 'UPCOMING', 'COMPLETED'] as const).map((status) => (
              <Button
                key={status}
                size="sm"
                variant={statusFilter === status ? 'default' : 'outline'}
                onClick={() => setStatusFilter(status)}
              >
                {status === 'ALL'
                  ? 'All Events'
                  : status.charAt(0) + status.slice(1).toLowerCase()}
              </Button>
            ))}
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="flex flex-wrap gap-1.5">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`rounded-full px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                    categoryFilter === cat
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {cat === 'ALL' ? 'All Sports' : cat}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-56">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search team, sport, venue..."
                className="pl-9"
              />
            </div>
          </div>
        </section>

        {hasError ? (
          <Alert variant="error" className="flex items-center justify-between gap-4">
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
          </Alert>
        ) : null}

        {isLoading ? (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            <Skeleton className="h-44" />
            <Skeleton className="h-44" />
            <Skeleton className="h-44" />
          </div>
        ) : null}

        {/* LIVE MATCHES SECTION */}
        {!isLoading && showLive ? (
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-rose-500" />
                <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
                  Live Matches
                </h2>
                <Badge variant="live">{liveMatches.length}</Badge>
              </div>
              <span className="text-xs text-slate-500">Auto-updates in real time</span>
            </div>

            {liveMatches.length === 0 ? (
              <Card>
                <CardContent className="p-8 text-center text-sm text-slate-500">
                  No matches are live right now for the selected filters. Check upcoming fixtures below.
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {liveMatches.map((match) => (
                  <LiveMatchCard key={match.id} match={match} />
                ))}
              </div>
            )}
          </section>
        ) : null}

        {/* SPORTS EVENTS DIRECTORY */}
        {!isLoading ? (
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
                Sports Events & Venues
              </h2>
              <span className="text-xs text-slate-500">Click an event for full bracket & schedule</span>
            </div>

            {filteredEvents.length === 0 ? (
              <Card>
                <CardContent className="p-8 text-center text-sm text-slate-500">
                  No published events match the current filter.
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {filteredEvents.map((ev) => (
                  <Link key={ev.id} href={`/events/${ev.id}`} className="group">
                    <Card className="h-full transition-all group-hover:-translate-y-0.5 group-hover:border-emerald-500/50 group-hover:shadow-md">
                      <CardContent className="flex h-full flex-col justify-between p-5">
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
                          <h3 className="text-lg font-bold text-slate-900 group-hover:text-emerald-600 dark:text-white">
                            {ev.name}
                          </h3>
                          {ev.description ? (
                            <p className="mt-1 line-clamp-2 text-xs text-slate-500 dark:text-slate-400">
                              {ev.description}
                            </p>
                          ) : null}
                        </div>

                        <div className="mt-4 space-y-2 border-t border-slate-100 pt-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                          <div className="flex items-center justify-between">
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="h-3.5 w-3.5" />
                              {ev.venue}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <Users className="h-3.5 w-3.5" />
                              {ev.team_count ?? 0} teams
                            </span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="inline-flex items-center gap-1">
                              <Calendar className="h-3.5 w-3.5" />
                              {formatDateOnly(ev.event_date)}
                            </span>
                            <span className="inline-flex items-center gap-1 font-medium text-emerald-600">
                              {SCORING_TYPE_LABELS[ev.scoring_type]}
                              <ArrowRight className="h-3.5 w-3.5" />
                            </span>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </Link>
                ))}
              </div>
            )}
          </section>
        ) : null}

        {/* UPCOMING SCHEDULE */}
        {!isLoading && showUpcoming ? (
          <section className="space-y-4">
            <div className="flex items-center gap-2.5">
              <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
                Upcoming Matches
              </h2>
              <Badge variant="upcoming">{upcomingMatches.length}</Badge>
            </div>

            {upcomingMatches.length === 0 ? (
              <Card>
                <CardContent className="p-8 text-center text-sm text-slate-500">
                  No upcoming matches scheduled under the current filters.
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {upcomingMatches.map((match) => (
                  <UpcomingMatchCard key={match.id} match={match} />
                ))}
              </div>
            )}
          </section>
        ) : null}

        {/* COMPLETED MATCHES & FINAL WINNERS */}
        {!isLoading && showCompleted ? (
          <section className="space-y-4 pb-8">
            <div className="flex items-center gap-2.5">
              <Trophy className="h-5 w-5 text-emerald-600" />
              <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
                Completed Matches & Winners
              </h2>
              <Badge variant="completed">{completedMatches.length}</Badge>
            </div>

            {completedMatches.length === 0 ? (
              <Card>
                <CardContent className="p-8 text-center text-sm text-slate-500">
                  No completed results yet. Final results will appear here automatically.
                </CardContent>
              </Card>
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
    </div>
  );
}
