'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Calendar, MapPin, Trophy, Users } from 'lucide-react';
import { Navbar } from '@/components/shared/navbar';
import {
  CompletedMatchCard,
  LiveMatchCard,
  UpcomingMatchCard,
} from '@/components/shared/match-cards';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Alert, Skeleton } from '@/components/ui/feedback';
import { publicApi } from '@/lib/api';
import { useRealtimeSportsSync } from '@/lib/supabase-realtime';
import { formatDateOnly, SCORING_TYPE_LABELS } from '@/lib/utils';

export function EventDetailsView({ eventId }: { eventId: string }) {
  const realtimeStatus = useRealtimeSportsSync(
    [['public', 'event', eventId]],
    `event-detail-${eventId}`
  );

  const eventQuery = useQuery({
    queryKey: ['public', 'event', eventId],
    queryFn: () => publicApi.getEventDetails(eventId),
  });

  const data = eventQuery.data;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
      <Navbar realtimeStatus={realtimeStatus} />

      <main className="mx-auto max-w-7xl space-y-8 px-4 py-6 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Live Sports Hub
        </Link>

        {eventQuery.isLoading ? (
          <div className="space-y-4">
            <Skeleton className="h-40" />
            <Skeleton className="h-64" />
          </div>
        ) : eventQuery.isError || !data ? (
          <Alert variant="error">
            {(eventQuery.error as Error)?.message ?? 'Unable to load event details.'}
          </Alert>
        ) : (
          <>
            {/* Event Banner */}
            <Card className="overflow-hidden border-0 bg-gradient-to-br from-slate-900 to-slate-800 text-white shadow-lg">
              <CardContent className="p-6 sm:p-8">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge className="bg-emerald-500 text-slate-950">{data.event.category}</Badge>
                  <Badge variant="outline" className="border-white/25 text-white">
                    {data.event.tournament_format.replace('_', ' ')}
                  </Badge>
                  <Badge variant="outline" className="border-white/25 text-white">
                    {SCORING_TYPE_LABELS[data.event.scoring_type]}
                  </Badge>
                  <Badge
                    variant={
                      data.event.status === 'LIVE'
                        ? 'live'
                        : data.event.status === 'COMPLETED'
                          ? 'completed'
                          : 'upcoming'
                    }
                  >
                    {data.event.status}
                  </Badge>
                </div>

                <h1 className="mt-4 text-2xl font-extrabold tracking-tight sm:text-4xl">
                  {data.event.name}
                </h1>
                {data.event.description ? (
                  <p className="mt-2 max-w-3xl text-sm text-slate-300">{data.event.description}</p>
                ) : null}

                <div className="mt-6 flex flex-wrap gap-6 text-sm text-slate-200">
                  <span className="inline-flex items-center gap-2">
                    <Calendar className="h-4 w-4 text-emerald-400" />
                    {formatDateOnly(data.event.event_date)}
                  </span>
                  <span className="inline-flex items-center gap-2">
                    <MapPin className="h-4 w-4 text-emerald-400" />
                    {data.event.venue}
                  </span>
                  <span className="inline-flex items-center gap-2">
                    <Users className="h-4 w-4 text-emerald-400" />
                    {data.teams.length} Participating Teams
                  </span>
                </div>
              </CardContent>
            </Card>

            {/* Participating Teams */}
            <section className="space-y-3">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Participating Teams
              </h2>
              {data.teams.length === 0 ? (
                <Card>
                  <CardContent className="p-6 text-sm text-slate-500">
                    No teams registered for this event yet.
                  </CardContent>
                </Card>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-4">
                  {data.teams.map((team, idx) => (
                    <Card key={team.id}>
                      <CardContent className="flex items-center gap-3 p-4">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 font-mono text-xs font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                          {team.short_code ?? `#${team.seed_number ?? idx + 1}`}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                            {team.name}
                          </p>
                          {team.department_or_house ? (
                            <p className="truncate text-xs text-slate-500">
                              {team.department_or_house}
                            </p>
                          ) : null}
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </section>

            {/* Live Matches */}
            {data.liveMatches.length > 0 ? (
              <section className="space-y-3">
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                  Live Matches ({data.liveMatches.length})
                </h2>
                <div className="grid gap-4 md:grid-cols-2">
                  {data.liveMatches.map((m) => (
                    <LiveMatchCard key={m.id} match={m} />
                  ))}
                </div>
              </section>
            ) : null}

            {/* Upcoming Schedule */}
            <section className="space-y-3">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Upcoming Schedule ({data.upcomingMatches.length})
              </h2>
              {data.upcomingMatches.length === 0 ? (
                <Card>
                  <CardContent className="p-6 text-sm text-slate-500">
                    No upcoming fixtures remaining for this event.
                  </CardContent>
                </Card>
              ) : (
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {data.upcomingMatches.map((m) => (
                    <UpcomingMatchCard key={m.id} match={m} />
                  ))}
                </div>
              )}
            </section>

            {/* Completed Results & Winners */}
            <section className="space-y-3 pb-8">
              <div className="flex items-center gap-2">
                <Trophy className="h-5 w-5 text-emerald-600" />
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                  Results & Winners ({data.completedMatches.length})
                </h2>
              </div>
              {data.completedMatches.length === 0 ? (
                <Card>
                  <CardContent className="p-6 text-sm text-slate-500">
                    No completed matches yet.
                  </CardContent>
                </Card>
              ) : (
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {data.completedMatches.map((m) => (
                    <CompletedMatchCard key={m.id} match={m} />
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
}
