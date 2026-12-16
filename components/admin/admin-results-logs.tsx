'use client';

import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, CheckCircle2, Edit3, Megaphone, Trash2, Trophy } from 'lucide-react';
import { useToast } from '@/components/providers';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog } from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/feedback';
import { Input, Label, Select } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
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

  const [correcting, setCorrecting] = useState<Match | null>(null);
  const [corrForm, setCorrForm] = useState({
    scoreA: 0,
    scoreB: 0,
    winnerSide: '' as '' | 'A' | 'B' | 'TIE',
    winningMargin: '',
    reason: '',
  });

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
      {/* Completed Results & Corrections */}
      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-[var(--fg)]">
            Completed Results &amp; Tie Resolution
          </h2>
          <p className="text-xs text-[var(--fg-muted)]">
            Review official results, resolve tied matches, or apply audited score corrections.
          </p>
        </div>

        {completedMatches.length === 0 ? (
          <EmptyState
            icon={Trophy}
            title="No completed results yet"
            description="Completed matches, winners, and tie-breaker controls will appear here."
          />
        ) : (
          <>
            <TableContainer className="hidden md:block">
              <Table>
                <TableHeader>
                  <tr>
                    <TableHead>Event / Round</TableHead>
                    <TableHead>Final Score</TableHead>
                    <TableHead>Outcome</TableHead>
                    <TableHead>Official &amp; Time</TableHead>
                    <TableHead className="text-right">Correction</TableHead>
                  </tr>
                </TableHeader>
                <TableBody>
                  {completedMatches.map((m) => (
                    <TableRow key={m.id}>
                      <TableCell>
                        <p className="font-medium text-[var(--fg)]">{m.event?.name}</p>
                        <p className="text-xs text-[var(--fg-muted)]">{m.round_name}</p>
                      </TableCell>
                      <TableCell>
                        <p className="font-semibold text-[var(--fg)]">
                          {m.team_a?.name}{' '}
                          <span className="font-mono">
                            ({m.score_a} - {m.score_b})
                          </span>{' '}
                          {m.team_b?.name}
                        </p>
                        <p className="text-xs text-[var(--fg-muted)]">
                          Margin: {m.winning_margin ?? '--'}
                        </p>
                      </TableCell>
                      <TableCell>
                        {m.is_tie ? (
                          <Badge variant="upcoming">
                            <AlertTriangle className="h-3 w-3" />
                            Tie Decision Needed
                          </Badge>
                        ) : (
                          <Badge variant="completed">
                            <Trophy className="h-3 w-3" />
                            {m.winner_team?.name ?? 'Declared'}
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        <p className="text-xs text-[var(--fg)]">{m.referee?.full_name ?? 'Admin'}</p>
                        <p className="font-mono text-[11px] text-[var(--fg-muted)]">
                          {formatDateTime(m.completed_at)}
                        </p>
                      </TableCell>
                      <TableCell className="text-right">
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
                          {m.is_tie ? 'Resolve Tie' : 'Correct'}
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>

            <div className="space-y-3 md:hidden">
              {completedMatches.map((m) => (
                <Card key={m.id}>
                  <CardContent className="space-y-2 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-medium text-[var(--fg-muted)]">
                        {m.event?.name} · {m.round_name}
                      </span>
                      {m.is_tie ? (
                        <Badge variant="upcoming">Tie Decision</Badge>
                      ) : (
                        <Badge variant="completed">{m.winner_team?.name ?? 'Declared'}</Badge>
                      )}
                    </div>
                    <p className="text-sm font-semibold">
                      {m.team_a?.name} ({m.score_a}) vs {m.team_b?.name} ({m.score_b})
                    </p>
                    <div className="flex items-center justify-between pt-1">
                      <span className="text-xs text-[var(--fg-muted)]">
                        {formatDateTime(m.completed_at)}
                      </span>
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
                        {m.is_tie ? 'Resolve Tie' : 'Correct'}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </>
        )}
      </section>

      {/* Announcements */}
      <section className="space-y-4">
        <h2 className="flex items-center gap-2 text-lg font-semibold tracking-tight text-[var(--fg)]">
          <Megaphone className="h-4 w-4 text-amber-500" />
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
              <Button
                type="submit"
                variant="primary"
                disabled={createAnnouncementMutation.isPending}
              >
                Publish
              </Button>
            </form>

            {announcements.length > 0 ? (
              <div className="mt-4 space-y-2">
                {announcements.map((a) => (
                  <div
                    key={a.id}
                    className="flex items-center justify-between gap-3 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)]/50 px-3.5 py-2.5 text-sm"
                  >
                    <div>
                      <span className="font-semibold text-[var(--fg)]">{a.title}: </span>
                      <span className="text-[var(--fg-muted)]">{a.message}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteAnnouncementMutation.mutate(a.id)}
                      className="rounded p-1 text-[var(--fg-muted)] hover:text-rose-500 cursor-pointer"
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
          <CardHeader className="border-b border-[var(--border)]">
            <CardTitle>System Activity Audit Trail</CardTitle>
          </CardHeader>
          <CardContent className="max-h-96 space-y-2 overflow-y-auto pt-4">
            {activityLogs.length === 0 ? (
              <p className="text-xs text-[var(--fg-muted)]">No activity logs yet.</p>
            ) : (
              activityLogs.map((log) => (
                <div
                  key={log.id}
                  className="flex items-start justify-between gap-3 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)]/40 p-3 text-xs"
                >
                  <div>
                    <p className="font-semibold text-[var(--fg)]">{log.action}</p>
                    <p className="text-[var(--fg-muted)]">
                      {log.actor?.full_name ?? 'System'} ({log.actor?.role ?? 'SYS'}) ·{' '}
                      {log.entity_type}
                    </p>
                  </div>
                  <span className="shrink-0 font-mono text-[11px] text-[var(--fg-muted)]">
                    {formatDateTime(log.created_at)}
                  </span>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="border-b border-[var(--border)]">
            <CardTitle>Recent Score Audit Trail</CardTitle>
          </CardHeader>
          <CardContent className="max-h-96 space-y-2 overflow-y-auto pt-4">
            {scoreLogs.length === 0 ? (
              <p className="text-xs text-[var(--fg-muted)]">No score logs yet.</p>
            ) : (
              scoreLogs.map((log) => (
                <div
                  key={log.id}
                  className="flex items-start justify-between gap-3 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)]/40 p-3 text-xs"
                >
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
                    <div>
                      <p className="font-semibold text-[var(--fg)]">
                        {log.action_type}{' '}
                        <span className="font-mono">
                          ({log.previous_score_a}:{log.previous_score_b} → {log.new_score_a}:
                          {log.new_score_b})
                        </span>
                      </p>
                      <p className="text-[var(--fg-muted)]">
                        {log.referee?.full_name ?? 'Official'}
                        {log.reason ? ` · ${log.reason}` : ''}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 font-mono text-[11px] text-[var(--fg-muted)]">
                    {formatDateTime(log.created_at)}
                  </span>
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
