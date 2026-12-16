'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  CalendarDays,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  MapPin,
  Settings,
  Shield,
  Trophy,
  UserCheck,
  Users,
} from 'lucide-react';
import { useToast } from '@/components/providers';
import { Footer } from '@/components/shared/footer';
import { Navbar } from '@/components/shared/navbar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, EmptyState, Skeleton, StatCard } from '@/components/ui/feedback';
import { Input, Label } from '@/components/ui/input';
import { adminApi, ApiError, authApi } from '@/lib/api';
import { useRealtimeSportsSync } from '@/lib/supabase-realtime';
import { cn, formatTimeOnly } from '@/lib/utils';
import { AdminEventsTeamsPanel } from './admin-events-teams';
import { AdminMatchesFixturesPanel } from './admin-matches-fixtures';
import { AdminRefereesPanel } from './admin-referees';
import { AdminResultsAndLogsPanel } from './admin-results-logs';

type AdminTab = 'overview' | 'events' | 'matches' | 'referees' | 'results' | 'settings';

export function AdminDashboard() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');

  const realtimeStatus = useRealtimeSportsSync([['admin']], 'admin-console-live', {
    scope: 'admin',
  });

  const dashboardQuery = useQuery({
    queryKey: ['admin', 'dashboard'],
    queryFn: () => adminApi.getDashboard(),
  });

  const eventsQuery = useQuery({
    queryKey: ['admin', 'events'],
    queryFn: () => adminApi.getEvents(),
  });

  const teamsQuery = useQuery({
    queryKey: ['admin', 'teams'],
    queryFn: () => adminApi.getTeams(),
  });

  const refereesQuery = useQuery({
    queryKey: ['admin', 'referees'],
    queryFn: () => adminApi.getReferees(),
  });

  const matchesQuery = useQuery({
    queryKey: ['admin', 'matches'],
    queryFn: () => adminApi.getMatches(),
  });

  const announcementsQuery = useQuery({
    queryKey: ['admin', 'announcements'],
    queryFn: () => adminApi.getAnnouncements(),
  });

  const logsQuery = useQuery({
    queryKey: ['admin', 'logs'],
    queryFn: () => adminApi.getActivityLogs(),
  });

  useEffect(() => {
    const err = dashboardQuery.error;
    if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
      router.replace('/admin/login');
    }
  }, [dashboardQuery.error, router]);

  const [settingsDraft, setSettingsDraft] = useState<{
    sportsDayName: string;
    collegeName: string;
    editionYear: number;
    tagline: string;
    isLiveBannerActive: boolean;
  } | null>(null);

  const serverSettings = dashboardQuery.data?.settings;
  const settingsForm = settingsDraft ?? {
    sportsDayName: serverSettings?.sports_day_name ?? '',
    collegeName: serverSettings?.college_name ?? '',
    editionYear: serverSettings?.edition_year ?? 2026,
    tagline: serverSettings?.tagline ?? '',
    isLiveBannerActive: serverSettings?.is_live_banner_active ?? true,
  };

  const settingsMutation = useMutation({
    mutationFn: () => adminApi.updateSettings(settingsForm),
    onSuccess: () => {
      setSettingsDraft(null);
      queryClient.invalidateQueries({ queryKey: ['admin'] });
      toast('Sports Day settings updated', 'success');
    },
    onError: (err) => toast((err as Error).message, 'error'),
  });

  const handleLogout = async () => {
    await authApi.logout();
    router.push('/admin/login');
  };

  const dash = dashboardQuery.data;
  const events = eventsQuery.data?.events ?? [];
  const teams = teamsQuery.data?.teams ?? [];
  const referees = refereesQuery.data?.referees ?? [];
  const matches = matchesQuery.data?.matches ?? [];
  const completedMatches = matches.filter((m) => m.status === 'COMPLETED');

  const navItems: Array<{ id: AdminTab; label: string; icon: typeof LayoutDashboard }> = [
    { id: 'overview', label: 'Overview & Live', icon: LayoutDashboard },
    { id: 'events', label: 'Events & Teams', icon: Trophy },
    { id: 'matches', label: 'Matches & Fixtures', icon: CalendarDays },
    { id: 'referees', label: 'Referees', icon: UserCheck },
    { id: 'results', label: 'Results & Logs', icon: ClipboardList },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg)]">
      <Navbar
        realtimeStatus={realtimeStatus}
        sportsDayName={dash?.settings?.sports_day_name}
      />

      <div className="mx-auto grid w-full max-w-7xl flex-1 gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[232px_1fr] lg:px-8">
        {/* Sidebar Navigation */}
        <aside className="space-y-3">
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-2.5 shadow-xs lg:sticky lg:top-20">
            <div className="mb-2 flex items-center gap-2.5 border-b border-[var(--border)] px-2 pb-2.5">
              <div className="flex h-7 w-7 items-center justify-center rounded-md bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950">
                <Shield className="h-3.5 w-3.5" />
              </div>
              <div>
                <p className="text-xs font-semibold text-[var(--fg)]">Admin Console</p>
                <p className="text-[11px] text-[var(--fg-muted)]">Control Plane</p>
              </div>
            </div>

            <nav className="flex flex-row gap-1 overflow-x-auto lg:flex-col">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={cn(
                      'flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium transition-colors cursor-pointer',
                      active
                        ? 'bg-[var(--surface-subtle)] text-[var(--fg)] ring-1 ring-[var(--border)]'
                        : 'text-[var(--fg-muted)] hover:bg-[var(--surface-subtle)]/60 hover:text-[var(--fg)]'
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>

            <div className="mt-3 hidden border-t border-[var(--border)] pt-2.5 lg:block">
              <Button
                variant="ghost"
                size="sm"
                className="w-full justify-start"
                onClick={handleLogout}
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </Button>
            </div>
          </div>
        </aside>

        {/* Main Workspace */}
        <main className="min-w-0 space-y-6">
          {dashboardQuery.isLoading ? (
            <div className="space-y-4">
              <Skeleton className="h-28" />
              <Skeleton className="h-64" />
            </div>
          ) : dashboardQuery.isError ? (
            <Alert variant="error">
              {(dashboardQuery.error as Error)?.message ?? 'Unable to load admin dashboard.'}
            </Alert>
          ) : null}

          {!dashboardQuery.isLoading && dash && activeTab === 'overview' ? (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="text-xl font-semibold tracking-tight text-[var(--fg)]">
                    Tournament Overview
                  </h1>
                  <p className="text-xs text-[var(--fg-muted)]">
                    Live telemetry across all active venues, matches, and officials.
                  </p>
                </div>
                <Button variant="outline" size="sm" className="lg:hidden" onClick={handleLogout}>
                  <LogOut className="h-3.5 w-3.5" />
                  Sign Out
                </Button>
              </div>

              {/* Summary Cards */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
                <StatCard label="Events" value={dash.overview.totalEvents} />
                <StatCard label="Teams" value={dash.overview.totalTeams} />
                <StatCard label="Matches" value={dash.overview.totalMatches} />
                <StatCard
                  label="Live"
                  value={dash.overview.liveMatches}
                  accentClass="text-rose-600 dark:text-rose-400"
                />
                <StatCard
                  label="Upcoming"
                  value={dash.overview.upcomingMatches}
                  accentClass="text-amber-600 dark:text-amber-300"
                />
                <StatCard
                  label="Completed"
                  value={dash.overview.completedMatches}
                  accentClass="text-emerald-600 dark:text-emerald-400"
                />
                <StatCard label="Referees" value={dash.overview.totalReferees} />
              </div>

              {/* Daily Activity Summary */}
              <Card>
                <CardHeader className="border-b border-[var(--border)]">
                  <CardTitle className="flex items-center gap-2">
                    <Activity className="h-4 w-4 text-emerald-500" />
                    Daily Activity Summary ({dash.dailySummary.date})
                  </CardTitle>
                </CardHeader>
                <CardContent className="grid gap-3 pt-4 sm:grid-cols-5">
                  <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)]/50 p-3">
                    <p className="text-[11px] text-[var(--fg-muted)]">Scheduled Today</p>
                    <p className="mt-1 font-mono text-xl font-semibold tabular-nums">
                      {dash.dailySummary.eventsScheduledToday}
                    </p>
                  </div>
                  <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)]/50 p-3">
                    <p className="text-[11px] text-[var(--fg-muted)]">Events Completed</p>
                    <p className="mt-1 font-mono text-xl font-semibold tabular-nums">
                      {dash.dailySummary.eventsCompletedToday}
                    </p>
                  </div>
                  <div className="rounded-lg border border-rose-500/20 bg-rose-500/5 p-3">
                    <p className="text-[11px] text-rose-600 dark:text-rose-400">Currently Live</p>
                    <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-rose-600 dark:text-rose-400">
                      {dash.dailySummary.matchesCurrentlyLive}
                    </p>
                  </div>
                  <div className="rounded-lg border border-amber-500/20 bg-amber-500/5 p-3">
                    <p className="text-[11px] text-amber-700 dark:text-amber-300">Upcoming</p>
                    <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-amber-600 dark:text-amber-300">
                      {dash.dailySummary.upcomingMatches}
                    </p>
                  </div>
                  <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-3">
                    <p className="text-[11px] text-emerald-700 dark:text-emerald-300">
                      Results Today
                    </p>
                    <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                      {dash.dailySummary.resultsSubmittedToday}
                    </p>
                  </div>
                </CardContent>
              </Card>

              {/* Live Monitoring */}
              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-semibold tracking-tight text-[var(--fg)]">
                    Live Match Monitoring ({dash.liveMonitoring.length})
                  </h2>
                  <span className="text-xs text-[var(--fg-muted)]">Real-time sync active</span>
                </div>

                {dash.liveMonitoring.length === 0 ? (
                  <EmptyState
                    icon={Activity}
                    title="No live matches running"
                    description="Assign referees to upcoming matches and they will appear here once started."
                  />
                ) : (
                  <div className="grid gap-4 md:grid-cols-2">
                    {dash.liveMonitoring.map((m) => (
                      <Card key={m.id} className="border-rose-500/30">
                        <CardContent className="p-5">
                          <div className="mb-3 flex items-center justify-between gap-2">
                            <span className="text-xs font-medium text-[var(--fg-muted)]">
                              {m.event?.name} · {m.round_name}
                            </span>
                            <Badge variant="live">
                              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-rose-500" />
                              LIVE
                            </Badge>
                          </div>
                          <div className="flex items-center justify-between rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)]/60 p-3.5">
                            <span className="truncate text-sm font-semibold">{m.team_a?.name}</span>
                            <span className="px-3 font-mono text-xl font-bold tabular-nums">
                              {m.score_a} - {m.score_b}
                            </span>
                            <span className="truncate text-right text-sm font-semibold">
                              {m.team_b?.name}
                            </span>
                          </div>
                          <div className="mt-3 flex flex-wrap justify-between gap-2 text-xs text-[var(--fg-muted)]">
                            <span className="inline-flex items-center gap-1">
                              <Users className="h-3.5 w-3.5" />
                              Ref: {m.referee?.full_name ?? 'Unassigned'}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="h-3.5 w-3.5" />
                              {m.venue} · {formatTimeOnly(m.started_at)}
                            </span>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                )}
              </section>
            </div>
          ) : null}

          {activeTab === 'events' ? (
            <AdminEventsTeamsPanel events={events} teams={teams} />
          ) : null}

          {activeTab === 'matches' ? (
            <AdminMatchesFixturesPanel
              events={events}
              teams={teams}
              referees={referees}
              matches={matches}
            />
          ) : null}

          {activeTab === 'referees' ? <AdminRefereesPanel referees={referees} /> : null}

          {activeTab === 'results' ? (
            <AdminResultsAndLogsPanel
              completedMatches={completedMatches}
              announcements={announcementsQuery.data?.announcements ?? []}
              activityLogs={logsQuery.data?.activityLogs ?? []}
              scoreLogs={logsQuery.data?.scoreLogs ?? []}
            />
          ) : null}

          {activeTab === 'settings' ? (
            <Card>
              <CardHeader className="border-b border-[var(--border)]">
                <CardTitle>College Sports Day Settings</CardTitle>
              </CardHeader>
              <CardContent className="pt-5">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    settingsMutation.mutate();
                  }}
                  className="max-w-xl space-y-4"
                >
                  <div className="space-y-1.5">
                    <Label>College Sports Day Name</Label>
                    <Input
                      required
                      value={settingsForm.sportsDayName}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsForm, sportsDayName: e.target.value })
                      }
                    />
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label>College / Venue Name</Label>
                      <Input
                        required
                        value={settingsForm.collegeName}
                        onChange={(e) =>
                          setSettingsDraft({ ...settingsForm, collegeName: e.target.value })
                        }
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Edition Year</Label>
                      <Input
                        type="number"
                        required
                        value={settingsForm.editionYear}
                        onChange={(e) =>
                          setSettingsDraft({
                            ...settingsForm,
                            editionYear: Number(e.target.value),
                          })
                        }
                      />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Tagline</Label>
                    <Input
                      value={settingsForm.tagline}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsForm, tagline: e.target.value })
                      }
                    />
                  </div>
                  <Button type="submit" variant="primary" disabled={settingsMutation.isPending}>
                    {settingsMutation.isPending ? 'Saving...' : 'Save Settings'}
                  </Button>
                </form>
              </CardContent>
            </Card>
          ) : null}
        </main>
      </div>

      <Footer sportsDayName={dash?.settings?.sports_day_name} />
    </div>
  );
}
