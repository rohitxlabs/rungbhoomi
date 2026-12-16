'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  ClipboardCheck,
  Clock,
  History,
  LogOut,
  MapPin,
  Minus,
  Play,
  Plus,
  Square,
  Trophy,
  AlertTriangle,
} from 'lucide-react';
import { useToast } from '@/components/providers';
import { Footer } from '@/components/shared/footer';
import { Navbar } from '@/components/shared/navbar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog } from '@/components/ui/dialog';
import { Alert, EmptyState, Skeleton } from '@/components/ui/feedback';
import { Input, Label } from '@/components/ui/input';
import { SegmentedTabs } from '@/components/ui/tabs';
import { ApiError, authApi, refereeApi } from '@/lib/api';
import { useRealtimeSportsSync } from '@/lib/supabase-realtime';
import type { Match, MatchResultDetails } from '@/lib/types';
import { cn, formatDateTime, formatScoreValue, SCORING_TYPE_LABELS } from '@/lib/utils';

type RefMatchFilter = 'ALL' | 'LIVE' | 'UPCOMING' | 'COMPLETED';

export function RefereeDashboard() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [selectedMatchId, setSelectedMatchId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<RefMatchFilter>('ALL');
  const [confirmStartOpen, setConfirmStartOpen] = useState(false);
  const [confirmEndOpen, setConfirmEndOpen] = useState(false);
  const [endNotes, setEndNotes] = useState('');

  // Draft overrides keyed by active match so values always follow live DB updates unless edited
  const [metricDraft, setMetricDraft] = useState<{ matchId: string; a: string; b: string } | null>(
    null
  );
  const [setsOverride, setSetsOverride] = useState<{
    matchId: string;
    sets: Array<{ setNumber: number; scoreA: number; scoreB: number }>;
  } | null>(null);
  const [winnerSideOverride, setWinnerSideOverride] = useState<{
    matchId: string;
    side: 'A' | 'B' | 'TIE';
  } | null>(null);

  const matchesQuery = useQuery({
    queryKey: ['referee', 'matches'],
    queryFn: () => refereeApi.getMatches(),
  });

  useEffect(() => {
    if (matchesQuery.error instanceof ApiError && matchesQuery.error.status === 401) {
      router.replace('/referee/login');
    }
  }, [matchesQuery.error, router]);

  const matches = useMemo(() => matchesQuery.data?.matches ?? [], [matchesQuery.data]);
  const filteredMatches = useMemo(() => {
    if (statusFilter === 'ALL') return matches;
    return matches.filter((m) => m.status === statusFilter);
  }, [matches, statusFilter]);

  const effectiveMatchId = useMemo(() => {
    if (selectedMatchId && filteredMatches.some((m) => m.id === selectedMatchId)) {
      return selectedMatchId;
    }
    const firstLive = filteredMatches.find((m) => m.status === 'LIVE');
    const firstUpcoming = filteredMatches.find((m) => m.status === 'UPCOMING');
    return (firstLive ?? firstUpcoming ?? filteredMatches[0])?.id ?? null;
  }, [filteredMatches, selectedMatchId]);

  const refereeProfile = matchesQuery.data?.referee;
  const realtimeStatus = useRealtimeSportsSync(
    [['referee', 'matches'], ['referee', 'match', effectiveMatchId]],
    'referee-panel-live',
    {
      scope: 'referee',
      refereeId: refereeProfile?.role === 'REFEREE' ? refereeProfile.id : undefined,
      matchId: effectiveMatchId ?? undefined,
    }
  );

  const detailQuery = useQuery({
    queryKey: ['referee', 'match', effectiveMatchId],
    queryFn: () => refereeApi.getMatchDetail(effectiveMatchId!),
    enabled: Boolean(effectiveMatchId),
  });

  const activeMatch: Match | undefined =
    detailQuery.data?.match ?? matches.find((m) => m.id === effectiveMatchId);
  const scoreLogs = detailQuery.data?.scoreLogs ?? [];

  const metricA =
    metricDraft && activeMatch && metricDraft.matchId === activeMatch.id
      ? metricDraft.a
      : String(activeMatch?.score_a ?? 0);
  const metricB =
    metricDraft && activeMatch && metricDraft.matchId === activeMatch.id
      ? metricDraft.b
      : String(activeMatch?.score_b ?? 0);

  const existingSets = activeMatch?.match_result?.details?.sets ?? [];
  const setsDraft =
    setsOverride && activeMatch && setsOverride.matchId === activeMatch.id
      ? setsOverride.sets
      : existingSets.length > 0
        ? existingSets
        : [{ setNumber: 1, scoreA: 0, scoreB: 0 }];

  const winnerSideDraft =
    winnerSideOverride && activeMatch && winnerSideOverride.matchId === activeMatch.id
      ? winnerSideOverride.side
      : activeMatch?.match_result?.details?.selectedWinnerSide;

  const invalidateRefereeQueries = () => {
    queryClient.invalidateQueries({ queryKey: ['referee', 'matches'] });
    if (effectiveMatchId) {
      queryClient.invalidateQueries({ queryKey: ['referee', 'match', effectiveMatchId] });
    }
  };

  const startMutation = useMutation({
    mutationFn: (id: string) => refereeApi.startMatch(id),
    onSuccess: () => {
      setConfirmStartOpen(false);
      invalidateRefereeQueries();
      toast('Match is now LIVE on the public scoreboard!', 'success');
    },
    onError: (err) => toast((err as Error).message, 'error'),
  });

  const scoreMutation = useMutation({
    mutationFn: (payload: Parameters<typeof refereeApi.updateScore>[1]) =>
      refereeApi.updateScore(activeMatch!.id, payload),
    onSuccess: () => {
      setMetricDraft(null);
      setSetsOverride(null);
      setWinnerSideOverride(null);
      invalidateRefereeQueries();
      toast('Score updated & broadcast live', 'success');
    },
    onError: (err) => toast((err as Error).message, 'error'),
  });

  const completeMutation = useMutation({
    mutationFn: (payload: Parameters<typeof refereeApi.completeMatch>[1]) =>
      refereeApi.completeMatch(activeMatch!.id, payload),
    onSuccess: (res) => {
      setConfirmEndOpen(false);
      setEndNotes('');
      invalidateRefereeQueries();
      if (res.match.is_tie) {
        toast('Match ended as a TIE. Referee/Admin tie decision required.', 'info');
      } else {
        toast(`Match completed! Winner: ${res.match.winner_team?.name ?? 'Declared'}`, 'success');
      }
    },
    onError: (err) => toast((err as Error).message, 'error'),
  });

  const handleLogout = async () => {
    await authApi.logout();
    router.push('/referee/login');
  };

  const scoringType = activeMatch?.event?.scoring_type ?? 'POINTS_BASED';

  const handleSaveSets = () => {
    scoreMutation.mutate({
      details: { sets: setsDraft },
      actionType: 'SET_UPDATE',
    });
  };

  const handleSaveMetrics = () => {
    const a = Number(metricA);
    const b = Number(metricB);
    if (Number.isNaN(a) || Number.isNaN(b) || a < 0 || b < 0) {
      toast('Enter valid non-negative numbers', 'error');
      return;
    }
    scoreMutation.mutate({
      scoreA: a,
      scoreB: b,
      details:
        scoringType === 'DISTANCE_BASED'
          ? { attemptsA: [a], attemptsB: [b], unit: 'm' }
          : { timeA: `${a}s`, timeB: `${b}s` },
      actionType: 'RESULT_UPDATE',
    });
  };

  const handleSelectWinnerSide = (side: 'A' | 'B' | 'TIE') => {
    if (!activeMatch) return;
    setWinnerSideOverride({ matchId: activeMatch.id, side });
    scoreMutation.mutate({
      scoreA: side === 'A' ? 1 : 0,
      scoreB: side === 'B' ? 1 : 0,
      details: { selectedWinnerSide: side },
      actionType: 'RESULT_UPDATE',
    });
  };

  const handleConfirmComplete = () => {
    if (!activeMatch) return;
    const details: MatchResultDetails = {};
    if (scoringType === 'SETS_BASED') details.sets = setsDraft;
    if (scoringType === 'WINNER_BASED' && winnerSideDraft) {
      details.selectedWinnerSide = winnerSideDraft;
    }
    completeMutation.mutate({
      details: Object.keys(details).length > 0 ? details : undefined,
      notes: endNotes || undefined,
    });
  };

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg)]">
      <Navbar realtimeStatus={realtimeStatus} />

      <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        {matchesQuery.isLoading ? (
          <div className="space-y-4">
            <Skeleton className="h-20" />
            <Skeleton className="h-96" />
          </div>
        ) : matchesQuery.isError ? (
          <Alert variant="error">
            {(matchesQuery.error as Error)?.message ?? 'Unable to load referee panel.'}
          </Alert>
        ) : (
          <>
            {/* Referee Header */}
            <div className="flex flex-col justify-between gap-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-xs sm:flex-row sm:items-center">
              <div className="flex items-center gap-3.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] text-[var(--fg)]">
                  <ClipboardCheck className="h-5 w-5" />
                </div>
                <div>
                  <h1 className="text-lg font-semibold tracking-tight text-[var(--fg)]">
                    {matchesQuery.data?.referee.full_name}
                  </h1>
                  <p className="text-xs text-[var(--fg-muted)]">
                    @{matchesQuery.data?.referee.username ?? matchesQuery.data?.referee.email} ·{' '}
                    {matchesQuery.data?.assignedEvents.length ?? 0} Events · {matches.length} Matches
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="live">Live {matchesQuery.data?.liveMatches.length ?? 0}</Badge>
                <Badge variant="upcoming">
                  Upcoming {matchesQuery.data?.upcomingMatches.length ?? 0}
                </Badge>
                <Badge variant="completed">
                  Done {matchesQuery.data?.completedMatches.length ?? 0}
                </Badge>
                <Button variant="outline" size="sm" onClick={handleLogout}>
                  <LogOut className="h-3.5 w-3.5" />
                  Logout
                </Button>
              </div>
            </div>

            {matches.length === 0 ? (
              <EmptyState
                icon={ClipboardCheck}
                title="No matches assigned yet"
                description="Your administrator hasn't assigned any matches to your referee account yet."
              />
            ) : (
              <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
                {/* Assigned Matches Sidebar */}
                <div className="space-y-3">
                  <SegmentedTabs
                    value={statusFilter}
                    onChange={setStatusFilter}
                    className="w-full justify-between"
                    options={[
                      { id: 'ALL', label: 'All', count: matches.length },
                      { id: 'LIVE', label: 'Live', count: matchesQuery.data?.liveMatches.length },
                      {
                        id: 'UPCOMING',
                        label: 'Next',
                        count: matchesQuery.data?.upcomingMatches.length,
                      },
                      {
                        id: 'COMPLETED',
                        label: 'Done',
                        count: matchesQuery.data?.completedMatches.length,
                      },
                    ]}
                  />

                  <div className="space-y-2">
                    {filteredMatches.length === 0 ? (
                      <EmptyState
                        icon={Clock}
                        title="No matches in this filter"
                        description="Switch status tab to view your other assigned matches."
                      />
                    ) : (
                      filteredMatches.map((m) => {
                        const selected = effectiveMatchId === m.id;
                        return (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => setSelectedMatchId(m.id)}
                            className={cn(
                              'w-full rounded-xl border p-4 text-left transition-all duration-150 cursor-pointer',
                              selected
                                ? 'border-emerald-500/60 bg-[var(--surface)] ring-1 ring-emerald-500/30 shadow-xs'
                                : 'border-[var(--border)] bg-[var(--surface)] hover:border-[var(--border-strong)]'
                            )}
                          >
                            <div className="mb-1.5 flex items-center justify-between gap-2">
                              <span className="truncate text-[11px] font-medium text-[var(--fg-muted)]">
                                {m.event?.name ?? 'Event'}
                              </span>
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
                            <p className="truncate text-sm font-semibold text-[var(--fg)]">
                              {m.team_a?.name ?? 'TBD'} vs {m.team_b?.name ?? 'TBD'}
                            </p>
                            <p className="mt-1 text-xs text-[var(--fg-muted)]">
                              {m.round_name} · {m.venue}
                            </p>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>

                {/* Distraction-Free Match Control Console */}
                {activeMatch ? (
                  <div className="space-y-6">
                    <Card>
                      <CardHeader className="border-b border-[var(--border)]">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                                {activeMatch.event?.name} · {activeMatch.round_name}
                              </span>
                              <Badge variant="outline">{SCORING_TYPE_LABELS[scoringType]}</Badge>
                            </div>
                            <CardTitle className="mt-1.5 text-lg">
                              {activeMatch.team_a?.name ?? 'TBD'} vs{' '}
                              {activeMatch.team_b?.name ?? 'TBD'}
                            </CardTitle>
                            <div className="mt-2 flex flex-wrap gap-4 text-xs text-[var(--fg-muted)]">
                              <span className="inline-flex items-center gap-1">
                                <MapPin className="h-3.5 w-3.5" />
                                {activeMatch.venue}
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <Clock className="h-3.5 w-3.5" />
                                Scheduled {formatDateTime(activeMatch.scheduled_at)}
                              </span>
                            </div>
                          </div>

                          <Badge
                            variant={
                              activeMatch.status === 'LIVE'
                                ? 'live'
                                : activeMatch.status === 'COMPLETED'
                                  ? 'completed'
                                  : 'upcoming'
                            }
                          >
                            {activeMatch.status}
                          </Badge>
                        </div>
                      </CardHeader>

                      <CardContent className="space-y-6 p-6">
                        {/* Stadium-lit Scoreboard Banner */}
                        <div
                          className="grid grid-cols-1 gap-4 rounded-2xl border border-white/20 p-6 text-white shadow-lg sm:grid-cols-[1fr_auto_1fr] sm:items-center"
                          style={{
                            background:
                              'radial-gradient(ellipse 80% 75% at 50% 10%, rgba(214,226,248,0.28), rgba(43,53,110,0.75) 60%, rgba(16,22,66,0.98) 100%)',
                          }}
                        >
                          <div>
                            <p className="text-[11px] font-semibold uppercase tracking-wider text-white/70">
                              Team A
                            </p>
                            <p className="mt-1 text-base font-bold sm:text-lg">
                              {activeMatch.team_a?.name ?? 'TBD'}
                            </p>
                          </div>

                          <div className="flex items-center justify-center gap-3 rounded-2xl border border-white/25 bg-white/15 px-6 py-3 font-mono text-4xl font-bold tabular-nums tracking-tight backdrop-blur-md sm:text-5xl">
                            <span>{formatScoreValue(activeMatch.score_a, scoringType)}</span>
                            <span className="text-2xl text-white/50">:</span>
                            <span>{formatScoreValue(activeMatch.score_b, scoringType)}</span>
                          </div>

                          <div className="sm:text-right">
                            <p className="text-[11px] font-semibold uppercase tracking-wider text-white/70">
                              Team B
                            </p>
                            <p className="mt-1 text-base font-bold sm:text-lg">
                              {activeMatch.team_b?.name ?? 'TBD'}
                            </p>
                          </div>
                        </div>

                        {/* UPCOMING -> Start Match */}
                        {activeMatch.status === 'UPCOMING' ? (
                          <div className="flex flex-col items-center justify-center gap-4 rounded-xl border border-dashed border-[var(--border)] bg-[var(--surface-subtle)]/50 p-8 text-center">
                            <p className="max-w-md text-xs leading-relaxed text-[var(--fg-muted)] sm:text-sm">
                              Starting the match sets its status to{' '}
                              <strong className="text-[var(--fg)]">LIVE</strong>, records the start
                              timestamp, and immediately publishes the live scoreboard.
                            </p>
                            <Button
                              size="lg"
                              variant="primary"
                              disabled={!activeMatch.team_a_id || !activeMatch.team_b_id}
                              onClick={() => setConfirmStartOpen(true)}
                            >
                              <Play className="h-4 w-4" />
                              Start Match
                            </Button>
                            {!activeMatch.team_a_id || !activeMatch.team_b_id ? (
                              <p className="text-xs text-amber-600 dark:text-amber-300">
                                Both teams must be assigned before starting this match.
                              </p>
                            ) : null}
                          </div>
                        ) : null}

                        {/* LIVE -> Adaptive Scoring Controls */}
                        {activeMatch.status === 'LIVE' ? (
                          <div className="space-y-6">
                            {scoringType === 'POINTS_BASED' ? (
                              <div className="grid gap-4 sm:grid-cols-2">
                                {/* Team A Controls */}
                                <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)]/40 p-4">
                                  <p className="mb-3 truncate text-xs font-semibold uppercase tracking-wider text-[var(--fg-muted)]">
                                    {activeMatch.team_a?.name}
                                  </p>
                                  <div className="grid grid-cols-3 gap-2">
                                    {[1, 2, 3].map((pts) => (
                                      <Button
                                        key={pts}
                                        variant="primary"
                                        size="lg"
                                        disabled={scoreMutation.isPending}
                                        onClick={() => scoreMutation.mutate({ deltaA: pts })}
                                      >
                                        <Plus className="h-4 w-4" />
                                        {pts}
                                      </Button>
                                    ))}
                                    <Button
                                      variant="outline"
                                      disabled={scoreMutation.isPending || activeMatch.score_a <= 0}
                                      onClick={() => scoreMutation.mutate({ deltaA: -1 })}
                                    >
                                      <Minus className="h-4 w-4" />1
                                    </Button>
                                    <Button
                                      variant="secondary"
                                      className="col-span-2"
                                      disabled={scoreMutation.isPending}
                                      onClick={() => scoreMutation.mutate({ deltaA: 5 })}
                                    >
                                      +5 Points
                                    </Button>
                                  </div>
                                </div>

                                {/* Team B Controls */}
                                <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)]/40 p-4">
                                  <p className="mb-3 truncate text-xs font-semibold uppercase tracking-wider text-[var(--fg-muted)]">
                                    {activeMatch.team_b?.name}
                                  </p>
                                  <div className="grid grid-cols-3 gap-2">
                                    {[1, 2, 3].map((pts) => (
                                      <Button
                                        key={pts}
                                        variant="primary"
                                        size="lg"
                                        disabled={scoreMutation.isPending}
                                        onClick={() => scoreMutation.mutate({ deltaB: pts })}
                                      >
                                        <Plus className="h-4 w-4" />
                                        {pts}
                                      </Button>
                                    ))}
                                    <Button
                                      variant="outline"
                                      disabled={scoreMutation.isPending || activeMatch.score_b <= 0}
                                      onClick={() => scoreMutation.mutate({ deltaB: -1 })}
                                    >
                                      <Minus className="h-4 w-4" />1
                                    </Button>
                                    <Button
                                      variant="secondary"
                                      className="col-span-2"
                                      disabled={scoreMutation.isPending}
                                      onClick={() => scoreMutation.mutate({ deltaB: 5 })}
                                    >
                                      +5 Points
                                    </Button>
                                  </div>
                                </div>
                              </div>
                            ) : null}

                            {scoringType === 'SETS_BASED' ? (
                              <div className="space-y-3 rounded-xl border border-[var(--border)] p-4">
                                <div className="flex items-center justify-between">
                                  <p className="text-sm font-semibold">Set-by-Set Scoring</p>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() =>
                                      setSetsOverride({
                                        matchId: activeMatch.id,
                                        sets: [
                                          ...setsDraft,
                                          { setNumber: setsDraft.length + 1, scoreA: 0, scoreB: 0 },
                                        ],
                                      })
                                    }
                                  >
                                    <Plus className="h-3.5 w-3.5" />
                                    Add Set
                                  </Button>
                                </div>

                                <div className="space-y-2">
                                  {setsDraft.map((s, idx) => (
                                    <div
                                      key={s.setNumber}
                                      className="grid grid-cols-[72px_1fr_1fr] items-center gap-3"
                                    >
                                      <span className="text-xs font-medium text-[var(--fg-muted)]">
                                        Set {s.setNumber}
                                      </span>
                                      <Input
                                        type="number"
                                        min={0}
                                        value={s.scoreA}
                                        onChange={(e) => {
                                          const val = Number(e.target.value);
                                          setSetsOverride({
                                            matchId: activeMatch.id,
                                            sets: setsDraft.map((item, i) =>
                                              i === idx ? { ...item, scoreA: val } : item
                                            ),
                                          });
                                        }}
                                      />
                                      <Input
                                        type="number"
                                        min={0}
                                        value={s.scoreB}
                                        onChange={(e) => {
                                          const val = Number(e.target.value);
                                          setSetsOverride({
                                            matchId: activeMatch.id,
                                            sets: setsDraft.map((item, i) =>
                                              i === idx ? { ...item, scoreB: val } : item
                                            ),
                                          });
                                        }}
                                      />
                                    </div>
                                  ))}
                                </div>

                                <Button
                                  variant="primary"
                                  disabled={scoreMutation.isPending}
                                  onClick={handleSaveSets}
                                >
                                  Save Set Scores
                                </Button>
                              </div>
                            ) : null}

                            {scoringType === 'TIME_BASED' || scoringType === 'DISTANCE_BASED' ? (
                              <div className="space-y-4 rounded-xl border border-[var(--border)] p-4">
                                <p className="text-sm font-semibold">
                                  {scoringType === 'TIME_BASED'
                                    ? 'Record Finish Times (Seconds — Lower Wins)'
                                    : 'Record Best Distances (Meters — Higher Wins)'}
                                </p>
                                <div className="grid gap-4 sm:grid-cols-2">
                                  <div className="space-y-1.5">
                                    <Label>{activeMatch.team_a?.name}</Label>
                                    <Input
                                      type="number"
                                      step="0.01"
                                      min="0"
                                      value={metricA}
                                      onChange={(e) =>
                                        setMetricDraft({
                                          matchId: activeMatch.id,
                                          a: e.target.value,
                                          b: metricB,
                                        })
                                      }
                                    />
                                  </div>
                                  <div className="space-y-1.5">
                                    <Label>{activeMatch.team_b?.name}</Label>
                                    <Input
                                      type="number"
                                      step="0.01"
                                      min="0"
                                      value={metricB}
                                      onChange={(e) =>
                                        setMetricDraft({
                                          matchId: activeMatch.id,
                                          a: metricA,
                                          b: e.target.value,
                                        })
                                      }
                                    />
                                  </div>
                                </div>
                                <Button
                                  variant="primary"
                                  disabled={scoreMutation.isPending}
                                  onClick={handleSaveMetrics}
                                >
                                  Save Official Measurements
                                </Button>
                              </div>
                            ) : null}

                            {scoringType === 'WINNER_BASED' ? (
                              <div className="space-y-3 rounded-xl border border-[var(--border)] p-4">
                                <p className="text-sm font-semibold">Select Match Winner</p>
                                <div className="grid gap-3 sm:grid-cols-3">
                                  <Button
                                    variant={winnerSideDraft === 'A' ? 'primary' : 'outline'}
                                    onClick={() => handleSelectWinnerSide('A')}
                                  >
                                    {activeMatch.team_a?.name} Wins
                                  </Button>
                                  <Button
                                    variant={winnerSideDraft === 'B' ? 'primary' : 'outline'}
                                    onClick={() => handleSelectWinnerSide('B')}
                                  >
                                    {activeMatch.team_b?.name} Wins
                                  </Button>
                                  <Button
                                    variant={winnerSideDraft === 'TIE' ? 'default' : 'outline'}
                                    onClick={() => handleSelectWinnerSide('TIE')}
                                  >
                                    Declare Tie
                                  </Button>
                                </div>
                              </div>
                            ) : null}

                            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-5">
                              <p className="text-xs text-[var(--fg-muted)]">
                                Once ended, normal score editing locks automatically.
                              </p>
                              <Button
                                variant="destructive"
                                size="lg"
                                onClick={() => setConfirmEndOpen(true)}
                              >
                                <Square className="h-4 w-4" />
                                End Match
                              </Button>
                            </div>
                          </div>
                        ) : null}

                        {/* COMPLETED -> Locked Summary */}
                        {activeMatch.status === 'COMPLETED' ? (
                          <Alert variant={activeMatch.is_tie ? 'warning' : 'success'}>
                            <div className="flex items-start gap-2.5">
                              {activeMatch.is_tie ? (
                                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                              ) : (
                                <Trophy className="mt-0.5 h-4 w-4 shrink-0" />
                              )}
                              <div>
                                <p className="font-semibold">
                                  {activeMatch.is_tie
                                    ? 'Match Completed as TIE (Admin / Official Decision Required)'
                                    : `Official Winner: ${activeMatch.winner_team?.name ?? 'Declared'}`}
                                </p>
                                <p className="mt-1 text-xs opacity-85">
                                  {activeMatch.winning_margin} · Completed{' '}
                                  {formatDateTime(activeMatch.completed_at)}
                                </p>
                                <p className="mt-1 text-xs opacity-75">
                                  Score editing is locked. Contact an Administrator for audited
                                  result corrections.
                                </p>
                              </div>
                            </div>
                          </Alert>
                        ) : null}
                      </CardContent>
                    </Card>

                    {/* Match Score Audit Trail */}
                    <Card>
                      <CardHeader className="border-b border-[var(--border)]">
                        <CardTitle className="flex items-center gap-2">
                          <History className="h-4 w-4 text-[var(--fg-muted)]" />
                          Match Score Audit Log
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="pt-4">
                        {scoreLogs.length === 0 ? (
                          <p className="text-xs text-[var(--fg-muted)]">No score events logged yet.</p>
                        ) : (
                          <div className="space-y-2">
                            {scoreLogs.map((log) => (
                              <div
                                key={log.id}
                                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)]/50 px-3.5 py-2.5 text-xs"
                              >
                                <div className="flex items-center gap-2">
                                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                                  <span className="font-semibold text-[var(--fg)]">
                                    {log.action_type}
                                  </span>
                                  <span className="font-mono text-[var(--fg-muted)]">
                                    {log.previous_score_a}:{log.previous_score_b} → {log.new_score_a}:
                                    {log.new_score_b}
                                  </span>
                                  {log.reason ? (
                                    <span className="text-[var(--fg-muted)]">({log.reason})</span>
                                  ) : null}
                                </div>
                                <span className="font-mono text-[11px] text-[var(--fg-muted)]">
                                  {formatDateTime(log.created_at)}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  </div>
                ) : null}
              </div>
            )}
          </>
        )}
      </main>

      <Footer />

      {/* Start Match Confirmation */}
      <Dialog
        open={confirmStartOpen}
        onClose={() => setConfirmStartOpen(false)}
        title="Start Match Now?"
        description="This sets the match status to LIVE and publishes the scoreboard to everyone."
      >
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" onClick={() => setConfirmStartOpen(false)}>
            Cancel
          </Button>
          <Button
            variant="primary"
            disabled={startMutation.isPending}
            onClick={() => activeMatch && startMutation.mutate(activeMatch.id)}
          >
            {startMutation.isPending ? 'Starting...' : 'Confirm Start Match'}
          </Button>
        </div>
      </Dialog>

      {/* End Match Confirmation */}
      <Dialog
        open={confirmEndOpen}
        onClose={() => setConfirmEndOpen(false)}
        title="Complete Match & Lock Score?"
        description={
          activeMatch &&
          activeMatch.score_a === activeMatch.score_b &&
          scoringType !== 'WINNER_BASED'
            ? 'Scores are currently EQUAL. Completing now will mark the match as TIED without selecting an automatic winner.'
            : 'Once completed, the winner will be published and normal score editing will be disabled.'
        }
      >
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="end-notes">Official Match Notes (Optional)</Label>
            <Input
              id="end-notes"
              placeholder="e.g. Clean match, extra time played"
              value={endNotes}
              onChange={(e) => setEndNotes(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setConfirmEndOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={completeMutation.isPending}
              onClick={handleConfirmComplete}
            >
              {completeMutation.isPending ? 'Completing...' : 'Confirm End Match'}
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
