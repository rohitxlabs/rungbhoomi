'use client';

import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, CheckCircle2, Edit3, Megaphone, Trash2, Trophy } from 'lucide-react';
import { useToast } from '@/components/providers';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog } from '@/components/ui/dialog';
import { Input, Label, Select } from '@/components/ui/input';
import { adminApi } from '@/lib/api';
import type { ActivityLog, Announcement, Match, ScoreLog } from '@/lib/types';
import { formatDateTime } from '@/lib/utils';

export function AdminResultsAndLogsPanel({
  completedMatches,
  announcements,
  activityLogs,
  scoreLogs,
}: {
  completedMatches: Match[];
  announcements: Announcement[];
  activityLogs: ActivityLog[];
  scoreLogs: ScoreLog[];
}) {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  // Result Correction / Tie Resolution Dialog
  const [correcting, setCorrecting] = useState<Match | null>(null);
  const [corrForm, setCorrForm] = useState({
    scoreA: 0,
    scoreB: 0,
    winnerSide: '' as '' | 'A' | 'B' | 'TIE',
    winningMargin: '',
    reason: '',
  });

  // Announcements
  const [annForm, setAnnForm] = useState({ title: '', message: '' });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['admin'] });

  const correctMutation = useMutation({
    mutationFn: () =>
      adminApi.correctResult(correcting!.id, {
        scoreA: Number(corrForm.scoreA),
        scoreB: Number(corrForm.scoreB),
        winnerSide: corrForm.winnerSide || undefined,
        winningMargin: corrForm.winningMargin || undefined,
        reason: corrForm.reason,
      }),
    onSuccess: () => {
      setCorrecting(null);
      invalidate();
      toast('Result updated with audit log entry', 'success');
    },
    onError: (err) => toast((err as Error).message, 'error'),
  });

  const createAnnouncementMutation = useMutation({
    mutationFn: () => adminApi.createAnnouncement(annForm),
    onSuccess: () => {
      setAnnForm({ title: '', message: '' });
      invalidate();
      toast('Announcement published live', 'success');
    },
    onError: (err) => toast((err as Error).message, 'error'),
  });

  const deleteAnnouncementMutation = useMutation({
    mutationFn: (id: string) => adminApi.deleteAnnouncement(id),
    onSuccess: () => {
      invalidate();
      toast('Announcement removed', 'info');
    },
  });

  return (
    <div className="space-y-8">
      {/* Results Management & Exceptional Correction */}
      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Completed Results & Tie Resolution
          </h2>
          <p className="text-xs text-slate-500">
            Review official results, resolve tied matches, or apply audited score corrections.
          </p>
        </div>

        <div className="space-y-3">
          {completedMatches.length === 0 ? (
            <Card>
              <CardContent className="p-8 text-center text-sm text-slate-500">
                No completed matches yet.
              </CardContent>
            </Card>
          ) : (
            completedMatches.map((m) => (
              <Card key={m.id}>
                <CardContent className="flex flex-col justify-between gap-4 p-4 lg:flex-row lg:items-center">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="secondary">{m.event?.name}</Badge>
                      <Badge variant="outline">{m.round_name}</Badge>
                      {m.is_tie ? (
                        <Badge variant="upcoming">
                          <AlertTriangle className="h-3 w-3" />
                          TIE DECISION NEEDED
                        </Badge>
                      ) : (
                        <Badge variant="completed">
                          <Trophy className="h-3 w-3" />
                          Winner: {m.winner_team?.name ?? 'Declared'}
                        </Badge>
                      )}
                    </div>
                    <p className="text-sm font-bold text-slate-900 dark:text-white">
                      {m.team_a?.name} ({m.score_a}) vs {m.team_b?.name} ({m.score_b})
                    </p>
                    <p className="text-xs text-slate-500">
                      Margin: {m.winning_margin ?? '--'} · Referee:{' '}
                      {m.referee?.full_name ?? 'Admin'} · Completed {formatDateTime(m.completed_at)}
                    </p>
                  </div>

                  <Button
                    size="sm"
                    variant={m.is_tie ? 'primary' : 'outline'}
                    onClick={() => {
                      setCorrecting(m);
                      setCorrForm({
                        scoreA: m.score_a,
                        scoreB: m.score_b,
                        winnerSide: m.is_tie ? 'A' : '',
                        winningMargin: m.winning_margin ?? '',
                        reason: m.is_tie ? 'Official tie-breaker decision' : '',
                      });
                    }}
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    {m.is_tie ? 'Resolve Tie' : 'Correct Result'}
                  </Button>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      </section>

      {/* Announcements */}
      <section className="space-y-4">
        <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900 dark:text-white">
          <Megaphone className="h-5 w-5 text-amber-500" />
          Public Announcements
        </h2>

        <Card>
          <CardContent className="p-5">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                createAnnouncementMutation.mutate();
              }}
              className="grid gap-3 sm:grid-cols-[220px_1fr_auto]"
            >
              <Input
                required
                placeholder="Announcement title"
                value={annForm.title}
                onChange={(e) => setAnnForm((f) => ({ ...f, title: e.target.value }))}
              />
              <Input
                required
                placeholder="Message to display on public sports hub..."
                value={annForm.message}
                onChange={(e) => setAnnForm((f) => ({ ...f, message: e.target.value }))}
              />
              <Button type="submit" variant="primary" disabled={createAnnouncementMutation.isPending}>
                Publish
              </Button>
            </form>

            {announcements.length > 0 ? (
              <div className="mt-4 space-y-2">
                {announcements.map((a) => (
                  <div
                    key={a.id}
                    className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-4 py-2.5 text-sm dark:bg-slate-950"
                  >
                    <div>
                      <span className="font-semibold">{a.title}: </span>
                      <span className="text-slate-600 dark:text-slate-300">{a.message}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteAnnouncementMutation.mutate(a.id)}
                      className="rounded p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            ) : null}
          </CardContent>
        </Card>
      </section>

      {/* Activity & Score Audit Logs */}
      <section className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">System Activity Audit Trail</CardTitle>
          </CardHeader>
          <CardContent className="max-h-96 space-y-2 overflow-y-auto">
            {activityLogs.length === 0 ? (
              <p className="text-xs text-slate-500">No activity logs yet.</p>
            ) : (
              activityLogs.map((log) => (
                <div
                  key={log.id}
                  className="flex items-start justify-between gap-3 rounded-xl bg-slate-50 p-3 text-xs dark:bg-slate-950"
                >
                  <div>
                    <p className="font-bold text-slate-800 dark:text-slate-200">{log.action}</p>
                    <p className="text-slate-500">
                      By {log.actor?.full_name ?? 'System'} ({log.actor?.role ?? 'SYS'}) ·{' '}
                      {log.entity_type}
                    </p>
                  </div>
                  <span className="shrink-0 text-slate-400">{formatDateTime(log.created_at)}</span>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Recent Score Audit Trail</CardTitle>
          </CardHeader>
          <CardContent className="max-h-96 space-y-2 overflow-y-auto">
            {scoreLogs.length === 0 ? (
              <p className="text-xs text-slate-500">No score logs yet.</p>
            ) : (
              scoreLogs.map((log) => (
                <div
                  key={log.id}
                  className="flex items-start justify-between gap-3 rounded-xl bg-slate-50 p-3 text-xs dark:bg-slate-950"
                >
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 text-emerald-600" />
                    <div>
                      <p className="font-bold text-slate-800 dark:text-slate-200">
                        {log.action_type} ({log.previous_score_a}:{log.previous_score_b} →{' '}
                        {log.new_score_a}:{log.new_score_b})
                      </p>
                      <p className="text-slate-500">
                        By {log.referee?.full_name ?? 'Official'}
                        {log.reason ? ` · ${log.reason}` : ''}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 text-slate-400">{formatDateTime(log.created_at)}</span>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </section>

      {/* Result Correction Dialog */}
      <Dialog
        open={Boolean(correcting)}
        onClose={() => setCorrecting(null)}
        title={`Official Result Correction: ${correcting?.team_a?.name ?? ''} vs ${correcting?.team_b?.name ?? ''}`}
        description="Every correction is permanently logged in both score_logs and activity_logs."
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            correctMutation.mutate();
          }}
          className="space-y-4"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>{correcting?.team_a?.name} Score</Label>
              <Input
                type="number"
                step="0.01"
                required
                value={corrForm.scoreA}
                onChange={(e) => setCorrForm((f) => ({ ...f, scoreA: Number(e.target.value) }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label>{correcting?.team_b?.name} Score</Label>
              <Input
                type="number"
                step="0.01"
                required
                value={corrForm.scoreB}
                onChange={(e) => setCorrForm((f) => ({ ...f, scoreB: Number(e.target.value) }))}
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Winner Override (for tie-breakers)</Label>
              <Select
                value={corrForm.winnerSide}
                onChange={(e) =>
                  setCorrForm((f) => ({
                    ...f,
                    winnerSide: e.target.value as '' | 'A' | 'B' | 'TIE',
                  }))
                }
              >
                <option value="">Auto-compute from score</option>
                <option value="A">{correcting?.team_a?.name} Wins</option>
                <option value="B">{correcting?.team_b?.name} Wins</option>
                <option value="TIE">Keep as Tie</option>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Winning Margin Note</Label>
              <Input
                placeholder="e.g. Won in tie-breaker"
                value={corrForm.winningMargin}
                onChange={(e) => setCorrForm((f) => ({ ...f, winningMargin: e.target.value }))}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Audit Reason (Required)</Label>
            <Input
              required
              minLength={3}
              placeholder="Explain why this result is being updated..."
              value={corrForm.reason}
              onChange={(e) => setCorrForm((f) => ({ ...f, reason: e.target.value }))}
            />
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setCorrecting(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="destructive" disabled={correctMutation.isPending}>
              {correctMutation.isPending ? 'Applying...' : 'Apply Official Correction'}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
