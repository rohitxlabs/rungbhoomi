'use client';

import { useMemo, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { CalendarClock, CalendarDays, Plus, Search, Sparkles, Ban } from 'lucide-react';
import { useToast } from '@/components/providers';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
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
import { SegmentedTabs } from '@/components/ui/tabs';
import { adminApi } from '@/lib/api';
import type { GeneratedFixtureDraft, Match, Profile, SportEvent, Team } from '@/lib/types';
import { formatDateTime } from '@/lib/utils';

type MatchFilter = 'ALL' | 'UPCOMING' | 'LIVE' | 'COMPLETED';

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

  const [statusFilter, setStatusFilter] = useState<MatchFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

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

  const [fixtureDialogOpen, setFixtureDialogOpen] = useState(false);
  const [fixtureConfig, setFixtureConfig] = useState(() => ({
    eventId: events[0]?.id ?? '',
    startTimeIso: new Date(Date.now() + 3600_000).toISOString().slice(0, 16),
    intervalMinutes: 30,
    venue: '',
    replaceUpcoming: false,
  }));
  const [previewDrafts, setPreviewDrafts] = useState<GeneratedFixtureDraft[]>([]);

  const [editingMatch, setEditingMatch] = useState<Match | null>(null);
  const [editForm, setEditForm] = useState({
    scheduledAt: '',
    venue: '',
    roundName: '',
    refereeId: '',
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['admin'] });

  const filteredMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return matches.filter((m) => {
      if (statusFilter !== 'ALL' && m.status !== statusFilter) return false;
      if (q) {
        const hay = [m.event?.name, m.team_a?.name, m.team_b?.name, m.round_name, m.venue]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [matches, statusFilter, searchQuery]);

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
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-[var(--fg)]">
            Match Schedule &amp; Fixture Generator
          </h2>
          <p className="text-xs text-[var(--fg-muted)]">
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
            <Sparkles className="h-4 w-4 text-emerald-500" />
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

      {/* Filter & Search Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <SegmentedTabs
          value={statusFilter}
          onChange={setStatusFilter}
          options={[
            { id: 'ALL', label: 'All', count: matches.length },
            {
              id: 'UPCOMING',
              label: 'Upcoming',
              count: matches.filter((m) => m.status === 'UPCOMING').length,
            },
            {
              id: 'LIVE',
              label: 'Live',
              count: matches.filter((m) => m.status === 'LIVE').length,
            },
            {
              id: 'COMPLETED',
              label: 'Completed',
              count: matches.filter((m) => m.status === 'COMPLETED').length,
            },
          ]}
        />

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--fg-muted)]" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search matches..."
            className="pl-9"
          />
        </div>
      </div>

      {filteredMatches.length === 0 ? (
        <EmptyState
          icon={CalendarDays}
          title="No matches found"
          description="Create a match manually, run the fixture generator, or adjust your search filter."
        />
      ) : (
        <>
          {/* Desktop Data Table */}
          <TableContainer className="hidden md:block">
            <Table>
              <TableHeader>
                <tr>
                  <TableHead>Matchup</TableHead>
                  <TableHead>Event / Round</TableHead>
                  <TableHead>Schedule &amp; Venue</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Assigned Referee</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </tr>
              </TableHeader>
              <TableBody>
                {filteredMatches.map((m) => (
                  <TableRow key={m.id}>
                    <TableCell>
                      <p className="font-semibold text-[var(--fg)]">
                        {m.team_a?.name ?? 'TBD'} vs {m.team_b?.name ?? 'TBD'}
                      </p>
                      {m.status !== 'UPCOMING' ? (
                        <p className="font-mono text-xs text-emerald-600 dark:text-emerald-400">
                          Score: {m.score_a} - {m.score_b}
                        </p>
                      ) : null}
                    </TableCell>
                    <TableCell>
                      <p className="font-medium text-[var(--fg)]">{m.event?.name}</p>
                      <p className="text-xs text-[var(--fg-muted)]">{m.round_name}</p>
                    </TableCell>
                    <TableCell>
                      <p className="font-mono text-xs text-[var(--fg)]">
                        {formatDateTime(m.scheduled_at)}
                      </p>
                      <p className="text-xs text-[var(--fg-muted)]">{m.venue}</p>
                    </TableCell>
                    <TableCell>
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
                    </TableCell>
                    <TableCell className="w-48">
                      <Select
                        className="h-8 text-xs"
                        disabled={m.status === 'COMPLETED' || m.status === 'CANCELLED'}
                        value={m.referee_id ?? ''}
                        onChange={(e) =>
                          assignRefereeMutation.mutate({
                            matchId: m.id,
                            refereeId: e.target.value || null,
                          })
                        }
                      >
                        <option value="">Unassigned</option>
                        {referees
                          .filter((r) => r.is_active)
                          .map((ref) => (
                            <option key={ref.id} value={ref.id}>
                              {ref.full_name}
                            </option>
                          ))}
                      </Select>
                    </TableCell>
                    <TableCell className="text-right">
                      {m.status !== 'COMPLETED' && m.status !== 'CANCELLED' ? (
                        <div className="inline-flex items-center gap-1">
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
                            size="icon"
                            variant="ghost"
                            title="Cancel match"
                            onClick={() => cancelMatchMutation.mutate(m.id)}
                          >
                            <Ban className="h-3.5 w-3.5 text-rose-500" />
                          </Button>
                        </div>
                      ) : (
                        <span className="text-xs text-[var(--fg-muted)]">—</span>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>

          {/* Mobile Responsive Card List */}
          <div className="space-y-3 md:hidden">
            {filteredMatches.map((m) => (
              <Card key={m.id}>
                <CardContent className="space-y-3 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[var(--fg-muted)]">
                      {m.event?.name} · {m.round_name}
                    </span>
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
                  <p className="text-sm font-semibold text-[var(--fg)]">
                    {m.team_a?.name ?? 'TBD'} vs {m.team_b?.name ?? 'TBD'}
                  </p>
                  <p className="text-xs text-[var(--fg-muted)]">
                    {formatDateTime(m.scheduled_at)} · {m.venue}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <div className="min-w-0 flex-1">
                      <Select
                        className="h-8 text-xs"
                        disabled={m.status === 'COMPLETED' || m.status === 'CANCELLED'}
                        value={m.referee_id ?? ''}
                        onChange={(e) =>
                          assignRefereeMutation.mutate({
                            matchId: m.id,
                            refereeId: e.target.value || null,
                          })
                        }
                      >
                        <option value="">Unassigned</option>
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
                          Edit
                        </Button>
                        <Button
                          size="icon"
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
            ))}
          </div>
        </>
      )}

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
              <Label>Scheduled Date &amp; Time</Label>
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
            <Label>Scheduled Date &amp; Time</Label>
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

      {/* Automatic Fixture Generator Dialog */}
      <Dialog
        open={fixtureDialogOpen}
        onClose={() => setFixtureDialogOpen(false)}
        title="Automatic Fixture Generator"
        description="Preview generated brackets using registered event teams, customize rounds or referees, and publish."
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

          <label className="flex items-center gap-2 text-xs text-[var(--fg-muted)]">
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
            <Sparkles className="h-4 w-4 text-emerald-500" />
            {previewFixturesMutation.isPending ? 'Generating...' : 'Generate Draft Preview'}
          </Button>

          {previewDrafts.length > 0 ? (
            <div className="space-y-2.5 border-t border-[var(--border)] pt-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--fg-muted)]">
                Editable Draft Fixtures ({previewDrafts.length})
              </p>
              <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
                {previewDrafts.map((draft, idx) => (
                  <div
                    key={draft.id}
                    className="grid gap-2 rounded-lg border border-[var(--border)] p-3 text-xs sm:grid-cols-[1fr_130px_150px]"
                  >
                    <div>
                      <p className="font-semibold text-[var(--fg)]">
                        #{draft.match_number} · {teamName(draft.team_a_id)} vs{' '}
                        {teamName(draft.team_b_id)}
                      </p>
                      <p className="text-[var(--fg-muted)]">{formatDateTime(draft.scheduled_at)}</p>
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
