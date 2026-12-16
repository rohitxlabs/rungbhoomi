'use client';

import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Calendar, MapPin, Plus, Trash2, Trophy, Users } from 'lucide-react';
import { useToast } from '@/components/providers';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog } from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/feedback';
import { Input, Label, Select, Textarea } from '@/components/ui/input';
import { adminApi } from '@/lib/api';
import type { SportEvent, Team } from '@/lib/types';
import { formatDateOnly, SCORING_TYPE_LABELS } from '@/lib/utils';

export function AdminEventsTeamsPanel({
  events,
  teams,
}: {
  events: SportEvent[];
  teams: Team[];
}) {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [eventDialogOpen, setEventDialogOpen] = useState(false);
  const [eventForm, setEventForm] = useState({
    name: '',
    category: 'Kabaddi',
    description: '',
    eventType: 'TEAM',
    scoringType: 'POINTS_BASED',
    tournamentFormat: 'KNOCKOUT',
    maxParticipants: 8,
    eventDate: new Date().toISOString().slice(0, 10),
    venue: '',
  });

  const [teamDialogOpen, setTeamDialogOpen] = useState(false);
  const [teamForm, setTeamForm] = useState({
    name: '',
    shortCode: '',
    departmentOrHouse: '',
    description: '',
  });

  const [assignEvent, setAssignEvent] = useState<SportEvent | null>(null);
  const [selectedTeamIds, setSelectedTeamIds] = useState<string[]>([]);

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['admin'] });
  };

  const createEventMutation = useMutation({
    mutationFn: () => adminApi.createEvent(eventForm),
    onSuccess: () => {
      setEventDialogOpen(false);
      setEventForm({
        name: '',
        category: 'Kabaddi',
        description: '',
        eventType: 'TEAM',
        scoringType: 'POINTS_BASED',
        tournamentFormat: 'KNOCKOUT',
        maxParticipants: 8,
        eventDate: new Date().toISOString().slice(0, 10),
        venue: '',
      });
      invalidate();
      toast('Sport event created', 'success');
    },
    onError: (err) => toast((err as Error).message, 'error'),
  });

  const deleteEventMutation = useMutation({
    mutationFn: (id: string) => adminApi.deleteEvent(id),
    onSuccess: () => {
      invalidate();
      toast('Event deleted', 'success');
    },
    onError: (err) => toast((err as Error).message, 'error'),
  });

  const createTeamMutation = useMutation({
    mutationFn: () => adminApi.createTeam(teamForm),
    onSuccess: () => {
      setTeamDialogOpen(false);
      setTeamForm({ name: '', shortCode: '', departmentOrHouse: '', description: '' });
      invalidate();
      toast('Team created', 'success');
    },
    onError: (err) => toast((err as Error).message, 'error'),
  });

  const deleteTeamMutation = useMutation({
    mutationFn: (id: string) => adminApi.deleteTeam(id),
    onSuccess: () => {
      invalidate();
      toast('Team deleted', 'success');
    },
    onError: (err) => toast((err as Error).message, 'error'),
  });

  const addTeamsToEventMutation = useMutation({
    mutationFn: () => adminApi.addTeamsToEvent(assignEvent!.id, selectedTeamIds),
    onSuccess: () => {
      setSelectedTeamIds([]);
      setAssignEvent(null);
      invalidate();
      toast('Teams registered for event', 'success');
    },
    onError: (err) => toast((err as Error).message, 'error'),
  });

  const removeTeamFromEventMutation = useMutation({
    mutationFn: ({ eventId, teamId }: { eventId: string; teamId: string }) =>
      adminApi.removeTeamFromEvent(eventId, teamId),
    onSuccess: () => {
      invalidate();
      toast('Team removed from event', 'success');
    },
    onError: (err) => toast((err as Error).message, 'error'),
  });

  return (
    <div className="space-y-8">
      {/* Events Section */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-[var(--fg)]">
              Sports Events ({events.length})
            </h2>
            <p className="text-xs text-[var(--fg-muted)]">
              Configure scoring format, tournament structure, date, and venue.
            </p>
          </div>
          <Button variant="primary" onClick={() => setEventDialogOpen(true)}>
            <Plus className="h-4 w-4" />
            Create Event
          </Button>
        </div>

        {events.length === 0 ? (
          <EmptyState
            icon={Trophy}
            title="No events created yet"
            description="Create your first sport event to register teams and generate match fixtures."
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {events.map((ev) => {
              const registeredTeams = ev.event_teams ?? [];
              return (
                <Card key={ev.id}>
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge variant="secondary">{ev.category}</Badge>
                          <Badge
                            variant={
                              ev.status === 'LIVE'
                                ? 'live'
                                : ev.status === 'COMPLETED'
                                  ? 'completed'
                                  : 'upcoming'
                            }
                          >
                            {ev.status}
                          </Badge>
                        </div>
                        <CardTitle className="mt-2 text-base">{ev.name}</CardTitle>
                      </div>
                      <Button
                        size="icon"
                        variant="ghost"
                        title="Delete event"
                        onClick={() => deleteEventMutation.mutate(ev.id)}
                      >
                        <Trash2 className="h-4 w-4 text-rose-500" />
                      </Button>
                    </div>
                  </CardHeader>

                  <CardContent className="space-y-3 text-xs">
                    <div className="flex flex-wrap gap-3 text-[var(--fg-muted)]">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5" />
                        {formatDateOnly(ev.event_date)}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5" />
                        {ev.venue}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      <Badge variant="outline">{ev.event_type}</Badge>
                      <Badge variant="outline">{ev.tournament_format}</Badge>
                      <Badge variant="outline">{SCORING_TYPE_LABELS[ev.scoring_type]}</Badge>
                    </div>

                    <div className="border-t border-[var(--border)] pt-3">
                      <div className="mb-2 flex items-center justify-between">
                        <span className="font-medium text-[var(--fg)]">
                          Registered Teams ({registeredTeams.length}/{ev.max_participants})
                        </span>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setAssignEvent(ev);
                            setSelectedTeamIds([]);
                          }}
                        >
                          <Users className="h-3.5 w-3.5" />
                          Add Teams
                        </Button>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {registeredTeams.length === 0 ? (
                          <span className="text-[var(--fg-muted)]">No teams added yet</span>
                        ) : (
                          registeredTeams.map((et) => (
                            <span
                              key={et.team_id}
                              className="inline-flex items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--surface-subtle)] px-2 py-1 text-xs font-medium text-[var(--fg)]"
                            >
                              {et.team?.name}
                              <button
                                type="button"
                                aria-label={`Remove ${et.team?.name}`}
                                className="ml-0.5 text-[var(--fg-muted)] hover:text-rose-500 cursor-pointer"
                                onClick={() =>
                                  removeTeamFromEventMutation.mutate({
                                    eventId: ev.id,
                                    teamId: et.team_id,
                                  })
                                }
                              >
                                ×
                              </button>
                            </span>
                          ))
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </section>

      {/* Teams Section */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-[var(--fg)]">
              Teams &amp; Houses ({teams.length})
            </h2>
            <p className="text-xs text-[var(--fg-muted)]">
              Create participating houses, department squads, or individual athletes.
            </p>
          </div>
          <Button variant="default" onClick={() => setTeamDialogOpen(true)}>
            <Plus className="h-4 w-4" />
            Create Team
          </Button>
        </div>

        {teams.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No teams created yet"
            description="Create teams or houses to assign them to sports events."
          />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {teams.map((team) => (
              <Card key={team.id}>
                <CardContent className="flex items-start justify-between gap-2 p-4">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      {team.short_code ? (
                        <span className="rounded border border-[var(--border)] bg-[var(--surface-subtle)] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[var(--fg)]">
                          {team.short_code}
                        </span>
                      ) : null}
                      <p className="truncate text-sm font-semibold text-[var(--fg)]">{team.name}</p>
                    </div>
                    {team.department_or_house ? (
                      <p className="mt-1 truncate text-xs text-[var(--fg-muted)]">
                        {team.department_or_house}
                      </p>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    aria-label={`Delete ${team.name}`}
                    onClick={() => deleteTeamMutation.mutate(team.id)}
                    className="rounded p-1 text-[var(--fg-muted)] transition-colors hover:bg-rose-500/10 hover:text-rose-500 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>

      {/* Create Event Dialog */}
      <Dialog
        open={eventDialogOpen}
        onClose={() => setEventDialogOpen(false)}
        title="Create Sports Event"
        maxWidthClass="max-w-xl"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createEventMutation.mutate();
          }}
          className="space-y-4"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Event Name</Label>
              <Input
                required
                placeholder="e.g. Inter-House Kabaddi Championship"
                value={eventForm.name}
                onChange={(e) => setEventForm((f) => ({ ...f, name: e.target.value }))}
              />
            </div>

            <div className="space-y-1.5">
              <Label>Sport Category</Label>
              <Input
                required
                placeholder="e.g. Kabaddi, Basketball, Athletics"
                value={eventForm.category}
                onChange={(e) => setEventForm((f) => ({ ...f, category: e.target.value }))}
              />
            </div>

            <div className="space-y-1.5">
              <Label>Event Type</Label>
              <Select
                value={eventForm.eventType}
                onChange={(e) => setEventForm((f) => ({ ...f, eventType: e.target.value }))}
              >
                <option value="TEAM">Team-based</option>
                <option value="INDIVIDUAL">Individual</option>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Scoring Format</Label>
              <Select
                value={eventForm.scoringType}
                onChange={(e) => setEventForm((f) => ({ ...f, scoringType: e.target.value }))}
              >
                <option value="POINTS_BASED">Points Based (Basketball, Kabaddi, Football)</option>
                <option value="SETS_BASED">Sets Based (Volleyball, Badminton)</option>
                <option value="WINNER_BASED">Winner Based (Tug of War)</option>
                <option value="TIME_BASED">Time Based (100m Race)</option>
                <option value="DISTANCE_BASED">Distance Based (Long Jump)</option>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Tournament Format</Label>
              <Select
                value={eventForm.tournamentFormat}
                onChange={(e) =>
                  setEventForm((f) => ({ ...f, tournamentFormat: e.target.value }))
                }
              >
                <option value="KNOCKOUT">Knockout Bracket</option>
                <option value="ROUND_ROBIN">Round Robin</option>
                <option value="LEAGUE">League</option>
                <option value="HEAT_FINAL">Heats / Final</option>
                <option value="SINGLE_MATCH">Single Match</option>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Event Date</Label>
              <Input
                type="date"
                required
                value={eventForm.eventDate}
                onChange={(e) => setEventForm((f) => ({ ...f, eventDate: e.target.value }))}
              />
            </div>

            <div className="space-y-1.5">
              <Label>Max Teams / Participants</Label>
              <Input
                type="number"
                min={2}
                max={128}
                required
                value={eventForm.maxParticipants}
                onChange={(e) =>
                  setEventForm((f) => ({ ...f, maxParticipants: Number(e.target.value) }))
                }
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label>Venue / Location</Label>
              <Input
                required
                placeholder="e.g. Main Sports Ground"
                value={eventForm.venue}
                onChange={(e) => setEventForm((f) => ({ ...f, venue: e.target.value }))}
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label>Description</Label>
              <Textarea
                placeholder="Rules summary, eligibility, or match duration..."
                value={eventForm.description}
                onChange={(e) => setEventForm((f) => ({ ...f, description: e.target.value }))}
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setEventDialogOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={createEventMutation.isPending}>
              {createEventMutation.isPending ? 'Creating...' : 'Create Event'}
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Create Team Dialog */}
      <Dialog
        open={teamDialogOpen}
        onClose={() => setTeamDialogOpen(false)}
        title="Create Team / Participant"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createTeamMutation.mutate();
          }}
          className="space-y-4"
        >
          <div className="space-y-1.5">
            <Label>Team / House Name</Label>
            <Input
              required
              placeholder="e.g. Red House"
              value={teamForm.name}
              onChange={(e) => setTeamForm((f) => ({ ...f, name: e.target.value }))}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Short Code</Label>
              <Input
                placeholder="e.g. RED"
                maxLength={12}
                value={teamForm.shortCode}
                onChange={(e) => setTeamForm((f) => ({ ...f, shortCode: e.target.value }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Department / House</Label>
              <Input
                placeholder="e.g. Computer Science"
                value={teamForm.departmentOrHouse}
                onChange={(e) =>
                  setTeamForm((f) => ({ ...f, departmentOrHouse: e.target.value }))
                }
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setTeamDialogOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={createTeamMutation.isPending}>
              {createTeamMutation.isPending ? 'Saving...' : 'Save Team'}
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Add Teams to Event Dialog */}
      <Dialog
        open={Boolean(assignEvent)}
        onClose={() => setAssignEvent(null)}
        title={`Add Teams to ${assignEvent?.name ?? ''}`}
        description="Select teams to register for this event."
      >
        <div className="space-y-4">
          <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
            {teams.map((team) => {
              const alreadyAdded = assignEvent?.event_teams?.some((et) => et.team_id === team.id);
              const checked = selectedTeamIds.includes(team.id);
              return (
                <label
                  key={team.id}
                  className={`flex items-center justify-between rounded-lg border p-3 text-sm ${
                    alreadyAdded
                      ? 'border-[var(--border)] bg-[var(--surface-subtle)] opacity-60'
                      : 'border-[var(--border)] hover:bg-[var(--surface-subtle)]/60 cursor-pointer'
                  }`}
                >
                  <span>
                    <span className="font-medium">{team.name}</span>
                    {team.department_or_house ? (
                      <span className="ml-2 text-xs text-[var(--fg-muted)]">
                        ({team.department_or_house})
                      </span>
                    ) : null}
                  </span>
                  <input
                    type="checkbox"
                    disabled={alreadyAdded}
                    checked={alreadyAdded || checked}
                    onChange={(e) => {
                      if (e.target.checked) {
                        setSelectedTeamIds((prev) => [...prev, team.id]);
                      } else {
                        setSelectedTeamIds((prev) => prev.filter((id) => id !== team.id));
                      }
                    }}
                  />
                </label>
              );
            })}
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setAssignEvent(null)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              disabled={selectedTeamIds.length === 0 || addTeamsToEventMutation.isPending}
              onClick={() => addTeamsToEventMutation.mutate()}
            >
              Register Selected ({selectedTeamIds.length})
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
