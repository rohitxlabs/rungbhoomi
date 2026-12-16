'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  Calendar,
  MapPin,
  Share2,
  Trophy,
  Users,
  Clock,
  Activity,
} from 'lucide-react';
import { useToast } from '@/components/providers';
import { Footer } from '@/components/shared/footer';
import {
  CompletedMatchCard,
  FeaturedMatchBanner,
  LiveMatchCard,
  UpcomingMatchCard,
} from '@/components/shared/match-cards';
import { Navbar } from '@/components/shared/navbar';
import { Badge } from '@/components/ui/badge';
import { Alert, EmptyState, Skeleton } from '@/components/ui/feedback';
import { SegmentedTabs } from '@/components/ui/tabs';
import { publicApi } from '@/lib/api';
import { useRealtimeSportsSync } from '@/lib/supabase-realtime';
import { formatDateOnly, formatScoreValue, formatTimeOnly, SCORING_TYPE_LABELS } from '@/lib/utils';

type EventViewTab = 'timeline' | 'matches' | 'teams';

export function EventDetailsView({ eventId }: { eventId: string }) {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState<EventViewTab>('timeline');

  const realtimeStatus = useRealtimeSportsSync(
    [['public', 'event', eventId]],
    `event-detail-${eventId}`,
    { scope: 'event', eventId }
  );

  const eventQuery = useQuery({
    queryKey: ['public', 'event', eventId],
    queryFn: () => publicApi.getEventDetails(eventId),
  });

  const data = eventQuery.data;
  const featuredMatch =
    data?.liveMatches[0] ?? data?.completedMatches[0] ?? data?.upcomingMatches[0];

  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast('Event link copied to clipboard', 'success');
    } catch {
      toast('Copy the URL from your browser address bar', 'info');
    }
  };

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar realtimeStatus={realtimeStatus} />

      <main className="mx-auto w-full max-w-5xl flex-1 space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        {/* Reference-style Top Circular Actions Bar */}
        <div className="flex items-center justify-between gap-3">
          <Link
            href="/"
            aria-label="Back to Live Hub"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-white/10 text-white transition-colors hover:bg-white/20"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>

          {data ? (
            <div className="text-center">
              <p className="text-sm font-semibold text-white">{data.event.name}</p>
              <p className="text-[11px] text-[var(--fg-muted)]">
                {data.event.category} · {data.event.venue}
              </p>
            </div>
          ) : (
            <div />
          )}

          <button
            type="button"
            onClick={handleShare}
            aria-label="Share event"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-white/10 text-white transition-colors hover:bg-white/20 cursor-pointer"
          >
            <Share2 className="h-4 w-4" />
          </button>
        </div>

        {eventQuery.isLoading ? (
          <div className="space-y-4">
            <Skeleton className="h-48" />
            <Skeleton className="h-64" />
          </div>
        ) : eventQuery.isError || !data ? (
          <Alert variant="error">
            {(eventQuery.error as Error)?.message ?? 'Unable to load event details.'}
          </Alert>
        ) : (
          <>
            {/* Stadium Match Banner (if event has a match) OR Event Overview */}
            {featuredMatch ? (
              <FeaturedMatchBanner match={featuredMatch} />
            ) : (
              <div className="rounded-2xl border border-white/15 bg-[var(--surface)] p-6 shadow-md">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="secondary">{data.event.category}</Badge>
                  <Badge variant="outline">
                    {data.event.tournament_format.replace('_', ' ')}
                  </Badge>
                  <Badge variant="outline">
                    {SCORING_TYPE_LABELS[data.event.scoring_type]}
                  </Badge>
                </div>
                <h1 className="mt-3 text-2xl font-bold text-white">{data.event.name}</h1>
                {data.event.description ? (
                  <p className="mt-2 text-sm text-[var(--fg-muted)]">{data.event.description}</p>
                ) : null}
                <div className="mt-4 flex flex-wrap gap-5 text-xs text-[var(--fg-muted)]">
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5 text-[#DCE6F7]" />
                    {formatDateOnly(data.event.event_date)}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-[#DCE6F7]" />
                    {data.event.venue}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Users className="h-3.5 w-3.5 text-[#DCE6F7]" />
                    {data.teams.length} Participating Teams
                  </span>
                </div>
              </div>
            )}

            {/* Reference-style Ice-Blue Pill Tabs */}
            <div className="flex justify-center">
              <SegmentedTabs
                value={activeTab}
                onChange={setActiveTab}
                options={[
                  { id: 'timeline', label: 'Timeline', count: data.matches.length },
                  { id: 'matches', label: 'Scoreboards', count: data.liveMatches.length },
                  { id: 'teams', label: 'Teams & Results', count: data.teams.length },
                ]}
              />
            </div>

            {activeTab === 'timeline' ? (
              <section className="space-y-3">
                {data.matches.length === 0 ? (
                  <EmptyState
                    icon={Clock}
                    title="No matches scheduled yet"
                    description="Fixtures will appear in this timeline once published."
                  />
                ) : (
                  <div className="space-y-2.5">
                    {data.matches.map((m) => (
                      <div
                        key={m.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#1B2253]/90 px-4 py-3.5"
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
                              {m.round_name} · {m.venue}
                              {m.winner_team ? ` · Winner: ${m.winner_team.name}` : ''}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          {m.status !== 'UPCOMING' ? (
                            <span className="font-mono text-sm font-bold tabular-nums text-[#DCE6F7]">
                              {formatScoreValue(m.score_a, data.event.scoring_type)} :{' '}
                              {formatScoreValue(m.score_b, data.event.scoring_type)}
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
                      </div>
                    ))}
                  </div>
                )}
              </section>
            ) : null}

            {activeTab === 'matches' ? (
              <div className="space-y-6">
                {data.liveMatches.length > 0 ? (
                  <section className="space-y-3">
                    <div className="flex items-center gap-2">
                      <Activity className="h-4 w-4 text-[#F44336]" />
                      <h2 className="text-base font-semibold text-white">
                        Live Matches ({data.liveMatches.length})
                      </h2>
                    </div>
                    <div className="grid gap-4 md:grid-cols-2">
                      {data.liveMatches.map((m) => (
                        <LiveMatchCard key={m.id} match={m} />
                      ))}
                    </div>
                  </section>
                ) : null}

                <section className="space-y-3">
                  <div className="flex items-center gap-2">
                    <Clock className="h-4 w-4 text-sky-300" />
                    <h2 className="text-base font-semibold text-white">
                      Upcoming Schedule ({data.upcomingMatches.length})
                    </h2>
                  </div>
                  {data.upcomingMatches.length === 0 ? (
                    <EmptyState
                      icon={Clock}
                      title="No upcoming matches"
                      description="All scheduled fixtures for this event have started or concluded."
                    />
                  ) : (
                    <div className="grid gap-4 md:grid-cols-2">
                      {data.upcomingMatches.map((m) => (
                        <UpcomingMatchCard key={m.id} match={m} />
                      ))}
                    </div>
                  )}
                </section>
              </div>
            ) : null}

            {activeTab === 'teams' ? (
              <div className="space-y-6">
                <section className="space-y-3">
                  <h2 className="text-base font-semibold text-white">
                    Participating Teams ({data.teams.length})
                  </h2>
                  {data.teams.length === 0 ? (
                    <EmptyState
                      icon={Users}
                      title="No teams registered yet"
                      description="Registered teams and seeds will appear here once added."
                    />
                  ) : (
                    <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3">
                      {data.teams.map((team, idx) => (
                        <div
                          key={team.id}
                          className="flex items-center gap-3 rounded-2xl border border-white/10 bg-[var(--surface)] p-3.5"
                        >
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/10 font-mono text-xs font-bold text-[#DCE6F7]">
                            {team.short_code ?? `#${team.seed_number ?? idx + 1}`}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-white">{team.name}</p>
                            {team.department_or_house ? (
                              <p className="truncate text-xs text-[var(--fg-muted)]">
                                {team.department_or_house}
                              </p>
                            ) : null}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                <section className="space-y-3">
                  <div className="flex items-center gap-2">
                    <Trophy className="h-4 w-4 text-[#DCE6F7]" />
                    <h2 className="text-base font-semibold text-white">
                      Completed Results ({data.completedMatches.length})
                    </h2>
                  </div>
                  {data.completedMatches.length === 0 ? (
                    <EmptyState
                      icon={Trophy}
                      title="No completed results yet"
                      description="Official results and winners will appear here as matches finish."
                    />
                  ) : (
                    <div className="grid gap-4 md:grid-cols-2">
                      {data.completedMatches.map((m) => (
                        <CompletedMatchCard key={m.id} match={m} />
                      ))}
                    </div>
                  )}
                </section>
              </div>
            ) : null}
          </>
        )}
      </main>

      <Footer />
    </div>
  );
}
