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
import { Navbar } from '@/components/shared/navbar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog } from '@/components/ui/dialog';
import { Alert, Skeleton } from '@/components/ui/feedback';
import { Input, Label } from '@/components/ui/input';
import { ApiError, authApi, refereeApi } from '@/lib/api';
import { useRealtimeSportsSync } from '@/lib/supabase-realtime';
import type { Match, MatchResultDetails } from '@/lib/types';
import { formatDateTime, formatScoreValue, SCORING_TYPE_LABELS } from '@/lib/utils';

export function RefereeDashboard() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [selectedMatchId, setSelectedMatchId] = useState<string | null>(null);
  const [confirmStartOpen, setConfirmStartOpen] = useState(false);
  const [confirmEndOpen, setConfirmEndOpen] = useState(false);
  const [endNotes, setEndNotes] = useState('');

  // Draft overrides keyed by active match so values always follow live DB updates unless edited
  const [metricDraft, setMetricDraft] = useState<{ matchId: string; a: string; b: string } | null>(null);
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

  const effectiveMatchId = useMemo(() => {
    if (selectedMatchId && matches.some((m) => m.id === selectedMatchId)) {
      return selectedMatchId;
    }
    const firstLive = matches.find((m) => m.status === 'LIVE');
    const firstUpcoming = matches.find((m) => m.status === 'UPCOMING');
    return (firstLive ?? firstUpcoming ?? matches[0])?.id ?? null;
  }, [matches, selectedMatchId]);

  const realtimeStatus = useRealtimeSportsSync(
    [['referee', 'matches'], ['referee', 'match', effectiveMatchId]],
    'referee-panel-live'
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
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
      <Navbar realtimeStatus={realtimeStatus} />

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        {matchesQuery.isLoading ? (
          <div className="space-y-4">
            <Skeleton className="h-24" />
            <Skeleton className="h-96" />
          </div>
        ) : matchesQuery.isError ? (
          <Alert variant="error">
            {(matchesQuery.error as Error)?.message ?? 'Unable to load referee panel.'}
          </Alert>
        ) : (
          <>
            {/* Referee Header */}
            <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center">
              <div className="flex items-center gap-3.5">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-600 text-white">
                  <ClipboardCheck className="h-6 w-6" />
                </div>
                <div>
                  <h1 className="text-xl font-bold text-slate-900 dark:text-white">
                    {matchesQuery.data?.referee.full_name}
                  </h1>
                  <p className="text-xs text-slate-500">
                    @{matchesQuery.data?.referee.username ?? matchesQuery.data?.referee.email} ·{' '}
                    {matchesQuery.data?.assignedEvents.length ?? 0} Assigned Events ·{' '}
                    {matches.length} Assigned Matches
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <Badge variant="live">
                  Live: {matchesQuery.data?.liveMatches.length ?? 0}
                </Badge>
                <Badge variant="upcoming">
                  Upcoming: {matchesQuery.data?.upcomingMatches.length ?? 0}
                </Badge>
                <Badge variant="completed">
                  Done: {matchesQuery.data?.completedMatches.length ?? 0}
                </Badge>
                <Button variant="outline" size="sm" onClick={handleLogout}>
                  <LogOut className="h-4 w-4" />
                  Logout
                </Button>
              </div>
            </div>

            {matches.length === 0 ? (
              <Card>
                <CardContent className="p-10 text-center text-sm text-slate-500">
                  No matches are currently assigned to your referee account. Please contact the Sports Day Administrator.
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
                {/* Assigned Matches Sidebar */}
                <div className="space-y-3">
                  <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">
                    Your Assigned Matches
                  </h2>
                  <div className="space-y-2.5">
                    {matches.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setSelectedMatchId(m.id)}
                        className={`w-full rounded-2xl border p-4 text-left transition-all cursor-pointer ${
                          effectiveMatchId === m.id
                            ? 'border-emerald-500 bg-emerald-50/60 ring-2 ring-emerald-500/20 dark:bg-emerald-950/30'
                            : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900'
                        }`}
                      >
                        <div className="mb-1.5 flex items-center justify-between gap-2">
                          <span className="truncate text-xs font-bold uppercase text-slate-600 dark:text-slate-300">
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
                        <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                          {m.team_a?.name ?? 'TBD'} vs {m.team_b?.name ?? 'TBD'}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          {m.round_name} · {m.venue}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Distraction-Free Match Control Console */}
                {activeMatch ? (
                  <div className="space-y-6">
                    <Card className="overflow-hidden">
                      <CardHeader className="border-b border-slate-100 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-950/50">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                                {activeMatch.event?.name} · {activeMatch.round_name}
                              </span>
                              <Badge variant="outline">{SCORING_TYPE_LABELS[scoringType]}</Badge>
                            </div>
                            <CardTitle className="mt-1.5 text-xl">
                              {activeMatch.team_a?.name ?? 'TBD'} vs{' '}
                              {activeMatch.team_b?.name ?? 'TBD'}
                            </CardTitle>
                            <div className="mt-2 flex flex-wrap gap-4 text-xs text-slate-500">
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
                            className="px-3 py-1 text-sm"
                          >
                            {activeMatch.status}
                          </Badge>
                        </div>
                      </CardHeader>

                      <CardContent className="space-y-6 p-6">
                        {/* Current Scoreboard Banner */}
                        <div className="grid grid-cols-1 gap-4 rounded-2xl bg-slate-900 p-6 text-white sm:grid-cols-[1fr_auto_1fr] sm:items-center">
                          <div>
                            <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                              Team A
                            </p>
                            <p className="mt-1 text-lg font-bold sm:text-xl">
                              {activeMatch.team_a?.name ?? 'TBD'}
                            </p>
                          </div>

                          <div className="flex items-center justify-center gap-4 font-mono text-4xl font-extrabold tabular-nums sm:text-5xl">
                            <span>{formatScoreValue(activeMatch.score_a, scoringType)}</span>
                            <span className="text-2xl text-slate-500">:</span>
                            <span>{formatScoreValue(activeMatch.score_b, scoringType)}</span>
                          </div>

                          <div className="sm:text-right">
                            <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                              Team B
                            </p>
                            <p className="mt-1 text-lg font-bold sm:text-xl">
                              {activeMatch.team_b?.name ?? 'TBD'}
                            </p>
                          </div>
                        </div>

                        {/* UPCOMING -> Start Match */}
                        {activeMatch.status === 'UPCOMING' ? (
                          <div className="flex flex-col items-center justify-center gap-4 rounded-2xl border border-dashed border-slate-300 p-8 text-center dark:border-slate-700">
                            <p className="max-w-md text-sm text-slate-600 dark:text-slate-300">
                              Ready to begin? Starting the match sets its status to{' '}
                              <strong>LIVE</strong>, records the start time, and publishes the live
                              scoreboard to everyone.
                            </p>
                            <Button
                              size="lg"
                              variant="primary"
                              disabled={!activeMatch.team_a_id || !activeMatch.team_b_id}
                              onClick={() => setConfirmStartOpen(true)}
                            >
                              <Play className="h-5 w-5" />
                              Start Match
                            </Button>
                            {!activeMatch.team_a_id || !activeMatch.team_b_id ? (
                              <p className="text-xs text-amber-600">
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
                                <div className="rounded-2xl border border-slate-200 p-4 dark:border-slate-800">
                                  <p className="mb-3 truncate text-sm font-bold text-slate-900 dark:text-white">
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
                                      +5 Bonus
                                    </Button>
                                  </div>
                                </div>

                                {/* Team B Controls */}
                                <div className="rounded-2xl border border-slate-200 p-4 dark:border-slate-800">
                                  <p className="mb-3 truncate text-sm font-bold text-slate-900 dark:text-white">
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
                                      +5 Bonus
                                    </Button>
                                  </div>
                                </div>
                              </div>
                            ) : null}

                            {scoringType === 'SETS_BASED' ? (
                              <div className="space-y-3 rounded-2xl border border-slate-200 p-4 dark:border-slate-800">
                                <div className="flex items-center justify-between">
                                  <p className="text-sm font-bold">Set-by-Set Scoring</p>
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
                                    <div key={s.setNumber} className="grid grid-cols-[80px_1fr_1fr] items-center gap-3">
                                      <span className="text-xs font-semibold text-slate-500">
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
                              <div className="space-y-4 rounded-2xl border border-slate-200 p-4 dark:border-slate-800">
                                <p className="text-sm font-bold">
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
                              <div className="space-y-3 rounded-2xl border border-slate-200 p-4 dark:border-slate-800">
                                <p className="text-sm font-bold">Select Match Winner</p>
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

                            <div className="flex items-center justify-between border-t border-slate-200 pt-5 dark:border-slate-800">
                              <p className="text-xs text-slate-500">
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
                          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5 dark:border-emerald-900 dark:bg-emerald-950/30">
                            <div className="flex items-start gap-3">
                              {activeMatch.is_tie ? (
                                <AlertTriangle className="mt-0.5 h-5 w-5 text-amber-600" />
                              ) : (
                                <Trophy className="mt-0.5 h-5 w-5 text-emerald-600" />
                              )}
                              <div>
                                <p className="font-bold text-slate-900 dark:text-white">
                                  {activeMatch.is_tie
                                    ? 'Match Completed as TIE (Admin / Official Decision Required)'
                                    : `Official Winner: ${activeMatch.winner_team?.name ?? 'Declared'}`}
                                </p>
                                <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                                  {activeMatch.winning_margin} · Completed{' '}
                                  {formatDateTime(activeMatch.completed_at)}
                                </p>
                                <p className="mt-2 text-xs text-slate-500">
                                  Score editing is locked. Contact an Administrator for audited result corrections.
                                </p>
                              </div>
                            </div>
                          </div>
                        ) : null}
                      </CardContent>
                    </Card>

                    {/* Match Score Audit Trail */}
                    <Card>
                      <CardHeader>
                        <CardTitle className="flex items-center gap-2 text-base">
                          <History className="h-4 w-4 text-slate-500" />
                          Match Score Audit Log
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        {scoreLogs.length === 0 ? (
                          <p className="text-xs text-slate-500">No score events logged yet.</p>
                        ) : (
                          <div className="space-y-2">
                            {scoreLogs.map((log) => (
                              <div
                                key={log.id}
                                className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs dark:bg-slate-950/60"
                              >
                                <div className="flex items-center gap-2">
                                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                                    {log.action_type}
                                  </span>
                                  <span className="font-mono text-slate-600 dark:text-slate-400">
                                    {log.previous_score_a}:{log.previous_score_b} → {log.new_score_a}:
                                    {log.new_score_b}
                                  </span>
                                  {log.reason ? (
                                    <span className="text-slate-500">({log.reason})</span>
                                  ) : null}
                                </div>
                                <span className="text-slate-400">{formatDateTime(log.created_at)}</span>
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

      {/* Start Match Confirmation */}
      <Dialog
        open={confirmStartOpen}
        onClose={() => setConfirmStartOpen(false)}
        title="Start Match Now?"
        description="This will mark the match as LIVE and broadcast the scoreboard to the public dashboard."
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
          activeMatch && activeMatch.score_a === activeMatch.score_b && scoringType !== 'WINNER_BASED'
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
