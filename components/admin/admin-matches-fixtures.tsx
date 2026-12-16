'use client';

import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { CalendarClock, Plus, Sparkles, UserCheck, Ban } from 'lucide-react';
import { useToast } from '@/components/providers';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog } from '@/components/ui/dialog';
import { Input, Label, Select } from '@/components/ui/input';
import { adminApi } from '@/lib/api';
import type { GeneratedFixtureDraft, Match, Profile, SportEvent, Team } from '@/lib/types';
import { formatDateTime } from '@/lib/utils';

export function AdminMatchesFixturesPanel({
  events,
  teams,
  referees,
  matches,
}: {
  events: SportEvent[];
  teams: Team[];
  referees: Profile[];
  matches: Match[];
}) {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  // Manual Match Dialog
  const [matchDialogOpen, setMatchDialogOpen] = useState(false);
  const [matchForm, setMatchForm] = useState(() => ({
    eventId: events[0]?.id ?? '',
    teamAId: '',
    teamBId: '',
    refereeId: '',
    roundName: 'Match 1',
    scheduledAt: new Date(Date.now() + 3600_000).toISOString().slice(0, 16),
    venue: events[0]?.venue ?? '',
  }));

  // Fixture Generator Dialog
  const [fixtureDialogOpen, setFixtureDialogOpen] = useState(false);
  const [fixtureConfig, setFixtureConfig] = useState(() => ({
    eventId: events[0]?.id ?? '',
    startTimeIso: new Date(Date.now() + 3600_000).toISOString().slice(0, 16),
    intervalMinutes: 30,
    venue: '',
    replaceUpcoming: false,
  }));
  const [previewDrafts, setPreviewDrafts] = useState<GeneratedFixtureDraft[]>([]);

  // Reschedule / Edit Dialog
  const [editingMatch, setEditingMatch] = useState<Match | null>(null);
  const [editForm, setEditForm] = useState({
    scheduledAt: '',
    venue: '',
    roundName: '',
    refereeId: '',
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['admin'] });

  const createMatchMutation = useMutation({
    mutationFn: () =>
      adminApi.createMatch({
        eventId: matchForm.eventId,
        teamAId: matchForm.teamAId || null,
        teamBId: matchForm.teamBId || null,
        refereeId: matchForm.refereeId || null,
        roundName: matchForm.roundName,
        scheduledAt: new Date(matchForm.scheduledAt).toISOString(),
        venue: matchForm.venue,
      }),
    onSuccess: () => {
      setMatchDialogOpen(false);
      invalidate();
      toast('Match created and scheduled', 'success');
    },
    onError: (err) => toast((err as Error).message, 'error'),
  });

  const updateMatchMutation = useMutation({
    mutationFn: () =>
      adminApi.updateMatch(editingMatch!.id, {
        scheduledAt: new Date(editForm.scheduledAt).toISOString(),
        venue: editForm.venue,
        roundName: editForm.roundName,
        refereeId: editForm.refereeId || null,
      }),
    onSuccess: () => {
      setEditingMatch(null);
      invalidate();
      toast('Match schedule updated', 'success');
    },
    onError: (err) => toast((err as Error).message, 'error'),
  });

  const assignRefereeMutation = useMutation({
    mutationFn: ({ matchId, refereeId }: { matchId: string; refereeId: string | null }) =>
      adminApi.assignReferee(matchId, refereeId),
    onSuccess: () => {
      invalidate();
      toast('Referee assignment updated', 'success');
    },
    onError: (err) => toast((err as Error).message, 'error'),
  });

  const cancelMatchMutation = useMutation({
    mutationFn: (matchId: string) => adminApi.updateMatch(matchId, { status: 'CANCELLED' }),
    onSuccess: () => {
      invalidate();
      toast('Match cancelled', 'info');
    },
    onError: (err) => toast((err as Error).message, 'error'),
  });

  const previewFixturesMutation = useMutation({
    mutationFn: () =>
      adminApi.generateFixtures({
        eventId: fixtureConfig.eventId,
        startTimeIso: new Date(fixtureConfig.startTimeIso).toISOString(),
        intervalMinutes: fixtureConfig.intervalMinutes,
        venue: fixtureConfig.venue || undefined,
        previewOnly: true,
      }),
    onSuccess: (res) => {
      setPreviewDrafts(res.preview ?? []);
      toast(`Generated ${res.preview?.length ?? 0} draft matches for review`, 'info');
    },
    onError: (err) => toast((err as Error).message, 'error'),
  });

  const publishFixturesMutation = useMutation({
    mutationFn: () =>
      adminApi.generateFixtures({
        eventId: fixtureConfig.eventId,
        startTimeIso: new Date(fixtureConfig.startTimeIso).toISOString(),
        intervalMinutes: fixtureConfig.intervalMinutes,
        replaceUpcoming: fixtureConfig.replaceUpcoming,
        customFixtures: previewDrafts,
        previewOnly: false,
      }),
    onSuccess: () => {
      setFixtureDialogOpen(false);
      setPreviewDrafts([]);
      invalidate();
      toast('Fixtures published to database!', 'success');
    },
    onError: (err) => toast((err as Error).message, 'error'),
  });

  const teamName = (id: string | null) => teams.find((t) => t.id === id)?.name ?? 'TBD (Winner)';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Match Schedule & Fixture Generator
          </h2>
          <p className="text-xs text-slate-500">
            Create matches manually, generate tournament brackets, assign referees, or reschedule.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            disabled={events.length === 0}
            onClick={() => {
              setFixtureConfig((f) => ({
                ...f,
                eventId: events[0]?.id ?? '',
                venue: events[0]?.venue ?? '',
              }));
              setPreviewDrafts([]);
              setFixtureDialogOpen(true);
            }}
          >
            <Sparkles className="h-4 w-4 text-emerald-600" />
            Generate Fixtures
          </Button>
          <Button
            variant="primary"
            disabled={events.length === 0}
            onClick={() => {
              setMatchForm((f) => ({
                ...f,
                eventId: events[0]?.id ?? '',
                venue: events[0]?.venue ?? '',
              }));
              setMatchDialogOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            Create Match
          </Button>
        </div>
      </div>

      {/* Matches List */}
      <div className="space-y-3">
        {matches.length === 0 ? (
          <Card>
            <CardContent className="p-8 text-center text-sm text-slate-500">
              No matches scheduled yet. Create a match manually or run the fixture generator.
            </CardContent>
          </Card>
        ) : (
          matches.map((m) => (
            <Card key={m.id}>
              <CardContent className="flex flex-col justify-between gap-4 p-4 lg:flex-row lg:items-center">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="secondary">{m.event?.name}</Badge>
                    <Badge variant="outline">{m.round_name}</Badge>
                    <Badge
                      variant={
                        m.status === 'LIVE'
                          ? 'live'
                          : m.status === 'COMPLETED'
                            ? 'completed'
                            : m.status === 'CANCELLED'
                              ? 'cancelled'
                              : 'upcoming'
                      }
                    >
                      {m.status}
                    </Badge>
                  </div>
                  <p className="text-base font-bold text-slate-900 dark:text-white">
                    {m.team_a?.name ?? 'TBD'} <span className="text-slate-400">vs</span>{' '}
                    {m.team_b?.name ?? 'TBD'}
                    {m.status !== 'UPCOMING' ? (
                      <span className="ml-3 font-mono text-emerald-600">
                        ({m.score_a} - {m.score_b})
                      </span>
                    ) : null}
                  </p>
                  <p className="text-xs text-slate-500">
                    {formatDateTime(m.scheduled_at)} · {m.venue}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center gap-1.5">
                    <UserCheck className="h-4 w-4 text-slate-400" />
                    <Select
                      className="h-9 w-44 text-xs"
                      disabled={m.status === 'COMPLETED' || m.status === 'CANCELLED'}
                      value={m.referee_id ?? ''}
                      onChange={(e) =>
                        assignRefereeMutation.mutate({
                          matchId: m.id,
                          refereeId: e.target.value || null,
                        })
                      }
                    >
                      <option value="">Unassigned Referee</option>
                      {referees
                        .filter((r) => r.is_active)
                        .map((ref) => (
                          <option key={ref.id} value={ref.id}>
                            {ref.full_name}
                          </option>
                        ))}
                    </Select>
                  </div>

                  {m.status !== 'COMPLETED' && m.status !== 'CANCELLED' ? (
                    <>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setEditingMatch(m);
                          setEditForm({
                            scheduledAt: new Date(m.scheduled_at).toISOString().slice(0, 16),
                            venue: m.venue,
                            roundName: m.round_name,
                            refereeId: m.referee_id ?? '',
                          });
                        }}
                      >
                        <CalendarClock className="h-3.5 w-3.5" />
                        Edit
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => cancelMatchMutation.mutate(m.id)}
                      >
                        <Ban className="h-3.5 w-3.5 text-rose-500" />
                      </Button>
                    </>
                  ) : null}
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>

      {/* Create Match Dialog */}
      <Dialog
        open={matchDialogOpen}
        onClose={() => setMatchDialogOpen(false)}
        title="Create Match Manually"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMatchMutation.mutate();
          }}
          className="space-y-4"
        >
          <div className="space-y-1.5">
            <Label>Event</Label>
            <Select
              value={matchForm.eventId}
              onChange={(e) => {
                const ev = events.find((item) => item.id === e.target.value);
                setMatchForm((f) => ({
                  ...f,
                  eventId: e.target.value,
                  venue: ev?.venue ?? f.venue,
                }));
              }}
            >
              {events.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.name}
                </option>
              ))}
            </Select>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Team A</Label>
              <Select
                required
                value={matchForm.teamAId}
                onChange={(e) => setMatchForm((f) => ({ ...f, teamAId: e.target.value }))}
              >
                <option value="">Select Team A</option>
                {teams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Team B</Label>
              <Select
                required
                value={matchForm.teamBId}
                onChange={(e) => setMatchForm((f) => ({ ...f, teamBId: e.target.value }))}
              >
                <option value="">Select Team B</option>
                {teams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Round</Label>
              <Input
                required
                value={matchForm.roundName}
                onChange={(e) => setMatchForm((f) => ({ ...f, roundName: e.target.value }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Assigned Referee</Label>
              <Select
                value={matchForm.refereeId}
                onChange={(e) => setMatchForm((f) => ({ ...f, refereeId: e.target.value }))}
              >
                <option value="">Assign later</option>
                {referees
                  .filter((r) => r.is_active)
                  .map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.full_name}
                    </option>
                  ))}
              </Select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Scheduled Date & Time</Label>
              <Input
                type="datetime-local"
                required
                value={matchForm.scheduledAt}
                onChange={(e) => setMatchForm((f) => ({ ...f, scheduledAt: e.target.value }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Venue</Label>
              <Input
                required
                value={matchForm.venue}
                onChange={(e) => setMatchForm((f) => ({ ...f, venue: e.target.value }))}
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setMatchDialogOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={createMatchMutation.isPending}>
              {createMatchMutation.isPending ? 'Creating...' : 'Create Match'}
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Edit / Reschedule Match Dialog */}
      <Dialog
        open={Boolean(editingMatch)}
        onClose={() => setEditingMatch(null)}
        title="Reschedule / Edit Match"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            updateMatchMutation.mutate();
          }}
          className="space-y-4"
        >
          <div className="space-y-1.5">
            <Label>Round Name</Label>
            <Input
              required
              value={editForm.roundName}
              onChange={(e) => setEditForm((f) => ({ ...f, roundName: e.target.value }))}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Scheduled Date & Time</Label>
            <Input
              type="datetime-local"
              required
              value={editForm.scheduledAt}
              onChange={(e) => setEditForm((f) => ({ ...f, scheduledAt: e.target.value }))}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Venue</Label>
            <Input
              required
              value={editForm.venue}
              onChange={(e) => setEditForm((f) => ({ ...f, venue: e.target.value }))}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setEditingMatch(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={updateMatchMutation.isPending}>
              Save Changes
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Automatic Fixture Generator Dialog (with Manual Edit Before Publish) */}
      <Dialog
        open={fixtureDialogOpen}
        onClose={() => setFixtureDialogOpen(false)}
        title="Automatic Fixture Generator"
        description="Preview generated brackets using teams registered in the event, edit rounds/venues/referees, and then publish."
        maxWidthClass="max-w-2xl"
      >
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Event</Label>
              <Select
                value={fixtureConfig.eventId}
                onChange={(e) => {
                  const ev = events.find((item) => item.id === e.target.value);
                  setFixtureConfig((f) => ({
                    ...f,
                    eventId: e.target.value,
                    venue: ev?.venue ?? f.venue,
                  }));
                  setPreviewDrafts([]);
                }}
              >
                {events.map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    {ev.name} ({ev.tournament_format} · {ev.event_teams?.length ?? 0} teams)
                  </option>
                ))}
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>First Match Start Time</Label>
              <Input
                type="datetime-local"
                value={fixtureConfig.startTimeIso}
                onChange={(e) =>
                  setFixtureConfig((f) => ({ ...f, startTimeIso: e.target.value }))
                }
              />
            </div>

            <div className="space-y-1.5">
              <Label>Minutes Between Matches</Label>
              <Input
                type="number"
                min={5}
                max={480}
                value={fixtureConfig.intervalMinutes}
                onChange={(e) =>
                  setFixtureConfig((f) => ({ ...f, intervalMinutes: Number(e.target.value) }))
                }
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
            <input
              type="checkbox"
              checked={fixtureConfig.replaceUpcoming}
              onChange={(e) =>
                setFixtureConfig((f) => ({ ...f, replaceUpcoming: e.target.checked }))
              }
            />
            Replace existing UPCOMING matches for this event
          </label>

          <Button
            type="button"
            variant="outline"
            disabled={previewFixturesMutation.isPending}
            onClick={() => previewFixturesMutation.mutate()}
          >
            <Sparkles className="h-4 w-4 text-emerald-600" />
            {previewFixturesMutation.isPending ? 'Generating...' : 'Generate Draft Preview'}
          </Button>

          {previewDrafts.length > 0 ? (
            <div className="space-y-2.5 border-t border-slate-200 pt-4 dark:border-slate-800">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Editable Draft Fixtures ({previewDrafts.length})
              </p>
              <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
                {previewDrafts.map((draft, idx) => (
                  <div
                    key={draft.id}
                    className="grid gap-2 rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-800 sm:grid-cols-[1fr_130px_150px]"
                  >
                    <div>
                      <p className="font-bold text-slate-900 dark:text-white">
                        #{draft.match_number} · {teamName(draft.team_a_id)} vs{' '}
                        {teamName(draft.team_b_id)}
                      </p>
                      <p className="text-slate-500">{formatDateTime(draft.scheduled_at)}</p>
                    </div>
                    <Input
                      className="h-8 text-xs"
                      value={draft.round_name}
                      onChange={(e) => {
                        const val = e.target.value;
                        setPreviewDrafts((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, round_name: val } : item))
                        );
                      }}
                    />
                    <Select
                      className="h-8 text-xs"
                      value={draft.referee_id ?? ''}
                      onChange={(e) => {
                        const val = e.target.value || null;
                        setPreviewDrafts((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, referee_id: val } : item))
                        );
                      }}
                    >
                      <option value="">No referee yet</option>
                      {referees
                        .filter((r) => r.is_active)
                        .map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.full_name}
                          </option>
                        ))}
                    </Select>
                  </div>
                ))}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button variant="outline" onClick={() => setFixtureDialogOpen(false)}>
                  Cancel
                </Button>
                <Button
                  variant="primary"
                  disabled={publishFixturesMutation.isPending}
                  onClick={() => publishFixturesMutation.mutate()}
                >
                  {publishFixturesMutation.isPending ? 'Publishing...' : 'Publish Fixtures'}
                </Button>
              </div>
            </div>
          ) : null}
        </div>
      </Dialog>
    </div>
  );
}
