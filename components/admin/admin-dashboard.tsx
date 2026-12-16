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
import { Navbar } from '@/components/shared/navbar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, Skeleton } from '@/components/ui/feedback';
import { Input, Label } from '@/components/ui/input';
import { adminApi, ApiError, authApi } from '@/lib/api';
import { useRealtimeSportsSync } from '@/lib/supabase-realtime';
import { formatTimeOnly } from '@/lib/utils';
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

  const realtimeStatus = useRealtimeSportsSync([['admin']], 'admin-console-live');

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
    { id: 'settings', label: 'Sports Day Settings', icon: Settings },
  ];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
      <Navbar
        realtimeStatus={realtimeStatus}
        sportsDayName={dash?.settings?.sports_day_name}
      />

      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[240px_1fr] lg:px-8">
        {/* Sidebar Navigation */}
        <aside className="space-y-3">
          <Card>
            <CardContent className="p-3">
              <div className="mb-3 flex items-center gap-2.5 px-2 py-1.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 text-white dark:bg-emerald-500 dark:text-slate-950">
                  <Shield className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                    Admin Control
                  </p>
                  <p className="text-[11px] text-slate-500">Full Access</p>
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
                      className={`flex shrink-0 items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs font-semibold transition-colors cursor-pointer sm:text-sm ${
                        active
                          ? 'bg-emerald-600 text-white shadow-xs'
                          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>

              <div className="mt-4 border-t border-slate-100 pt-3 dark:border-slate-800">
                <Button variant="ghost" size="sm" className="w-full justify-start" onClick={handleLogout}>
                  <LogOut className="h-4 w-4" />
                  Sign Out
                </Button>
              </div>
            </CardContent>
          </Card>
        </aside>

        {/* Main Workspace */}
        <main className="min-w-0 space-y-6">
          {dashboardQuery.isLoading ? (
            <div className="space-y-4">
              <Skeleton className="h-32" />
              <Skeleton className="h-64" />
            </div>
          ) : dashboardQuery.isError ? (
            <Alert variant="error">
              {(dashboardQuery.error as Error)?.message ?? 'Unable to load admin dashboard.'}
            </Alert>
          ) : null}

          {!dashboardQuery.isLoading && dash && activeTab === 'overview' ? (
            <div className="space-y-6">
              {/* Summary Cards */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
                {[
                  { label: 'Events', value: dash.overview.totalEvents, accent: 'text-slate-900 dark:text-white' },
                  { label: 'Teams', value: dash.overview.totalTeams, accent: 'text-slate-900 dark:text-white' },
                  { label: 'Matches', value: dash.overview.totalMatches, accent: 'text-slate-900 dark:text-white' },
                  { label: 'Live', value: dash.overview.liveMatches, accent: 'text-rose-600' },
                  { label: 'Upcoming', value: dash.overview.upcomingMatches, accent: 'text-amber-600' },
                  { label: 'Completed', value: dash.overview.completedMatches, accent: 'text-emerald-600' },
                  { label: 'Referees', value: dash.overview.totalReferees, accent: 'text-sky-600' },
                ].map((stat) => (
                  <Card key={stat.label}>
                    <CardContent className="p-4">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        {stat.label}
                      </p>
                      <p className={`mt-1 font-mono text-2xl font-extrabold tabular-nums ${stat.accent}`}>
                        {stat.value}
                      </p>
                    </CardContent>
                  </Card>
                ))}
              </div>

              {/* Daily Activity Summary */}
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Activity className="h-4 w-4 text-emerald-600" />
                    Daily Activity Summary ({dash.dailySummary.date})
                  </CardTitle>
                </CardHeader>
                <CardContent className="grid gap-3 sm:grid-cols-5">
                  <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-950">
                    <p className="text-xs text-slate-500">Scheduled Today</p>
                    <p className="mt-1 font-mono text-xl font-bold">
                      {dash.dailySummary.eventsScheduledToday}
                    </p>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-950">
                    <p className="text-xs text-slate-500">Events Completed</p>
                    <p className="mt-1 font-mono text-xl font-bold">
                      {dash.dailySummary.eventsCompletedToday}
                    </p>
                  </div>
                  <div className="rounded-xl bg-rose-50/70 p-3 dark:bg-rose-950/30">
                    <p className="text-xs text-rose-700 dark:text-rose-300">Currently Live</p>
                    <p className="mt-1 font-mono text-xl font-bold text-rose-600">
                      {dash.dailySummary.matchesCurrentlyLive}
                    </p>
                  </div>
                  <div className="rounded-xl bg-amber-50/70 p-3 dark:bg-amber-950/30">
                    <p className="text-xs text-amber-700 dark:text-amber-300">Upcoming</p>
                    <p className="mt-1 font-mono text-xl font-bold text-amber-600">
                      {dash.dailySummary.upcomingMatches}
                    </p>
                  </div>
                  <div className="rounded-xl bg-emerald-50/70 p-3 dark:bg-emerald-950/30">
                    <p className="text-xs text-emerald-700 dark:text-emerald-300">Results Today</p>
                    <p className="mt-1 font-mono text-xl font-bold text-emerald-600">
                      {dash.dailySummary.resultsSubmittedToday}
                    </p>
                  </div>
                </CardContent>
              </Card>

              {/* Live Monitoring */}
              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                    Live Match Monitoring ({dash.liveMonitoring.length})
                  </h2>
                  <span className="text-xs text-slate-500">Updates automatically</span>
                </div>

                {dash.liveMonitoring.length === 0 ? (
                  <Card>
                    <CardContent className="p-8 text-center text-sm text-slate-500">
                      No matches are currently LIVE. Assign referees and have them start scheduled matches.
                    </CardContent>
                  </Card>
                ) : (
                  <div className="grid gap-4 md:grid-cols-2">
                    {dash.liveMonitoring.map((m) => (
                      <Card key={m.id} className="border-rose-500/30">
                        <CardContent className="p-5">
                          <div className="mb-3 flex items-center justify-between gap-2">
                            <span className="text-xs font-bold uppercase text-slate-600 dark:text-slate-300">
                              {m.event?.name} · {m.round_name}
                            </span>
                            <Badge variant="live">LIVE</Badge>
                          </div>
                          <div className="flex items-center justify-between rounded-xl bg-slate-50 p-3.5 dark:bg-slate-950">
                            <span className="font-semibold">{m.team_a?.name}</span>
                            <span className="font-mono text-2xl font-extrabold">
                              {m.score_a} - {m.score_b}
                            </span>
                            <span className="font-semibold">{m.team_b?.name}</span>
                          </div>
                          <div className="mt-3 flex flex-wrap justify-between gap-2 text-xs text-slate-500">
                            <span className="inline-flex items-center gap-1">
                              <Users className="h-3.5 w-3.5" />
                              Ref: {m.referee?.full_name ?? 'Unassigned'}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="h-3.5 w-3.5" />
                              {m.venue} · Started {formatTimeOnly(m.started_at)}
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
              <CardHeader>
                <CardTitle>College Sports Day Settings</CardTitle>
              </CardHeader>
              <CardContent>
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
                          setSettingsDraft({ ...settingsForm, editionYear: Number(e.target.value) })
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
    </div>
  );
}
