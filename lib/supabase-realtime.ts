'use client';

import {
  createClient,
  type RealtimeChannel,
  type RealtimePostgresChangesPayload,
  type SupabaseClient,
} from '@supabase/supabase-js';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useId, useRef, useState } from 'react';
import { publicApi, refereeApi } from './api';
import type {
  AdminDashboardData,
  Match,
  MatchResultDetails,
  MatchStatus,
  ScoringType,
  SportEvent,
} from './types';

export type RealtimeStatus =
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'disconnected'
  | 'unconfigured';

export type RealtimeScope = 'public' | 'event' | 'referee' | 'admin';

export interface RealtimeSyncOptions {
  scope?: RealtimeScope;
  eventId?: string;
  refereeId?: string;
  matchId?: string;
}

interface RawMatchRow {
  id: string;
  event_id: string;
  team_a_id: string | null;
  team_b_id: string | null;
  referee_id: string | null;
  round_name: string;
  round_order: number;
  match_number: number;
  scheduled_at: string;
  venue: string;
  status: MatchStatus;
  started_at: string | null;
  completed_at: string | null;
  winner_team_id: string | null;
  runner_up_team_id: string | null;
  is_tie: boolean;
  tie_resolution_required: boolean;
  score_a: number | string;
  score_b: number | string;
  winning_margin: string | null;
  next_match_id: string | null;
  next_match_slot: 'A' | 'B' | null;
  updated_at?: string;
}

interface RawMatchResultRow {
  id: string;
  match_id: string;
  scoring_type: ScoringType;
  details: MatchResultDetails;
  notes: string | null;
  corrected_at: string | null;
  updated_at: string;
}

interface RawEventRow {
  id: string;
  name: string;
  description: string;
  category: string;
  event_date: string;
  venue: string;
  status: SportEvent['status'];
  is_published: boolean;
}

let browserClient: SupabaseClient | null = null;

function getBrowserSupabase(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey || anonKey === 'your-supabase-anon-key') {
    return null;
  }

  if (!browserClient) {
    browserClient = createClient(url, anonKey, {
      realtime: {
        params: {
          eventsPerSecond: 10,
        },
      },
    });
  }
  return browserClient;
}

function patchMatchFromRow(existing: Match, row: RawMatchRow): Match {
  const winnerTeam =
    row.winner_team_id === existing.team_a_id
      ? existing.team_a
      : row.winner_team_id === existing.team_b_id
        ? existing.team_b
        : row.winner_team_id === null
          ? null
          : existing.winner_team;

  const runnerUpTeam =
    row.runner_up_team_id === existing.team_a_id
      ? existing.team_a
      : row.runner_up_team_id === existing.team_b_id
        ? existing.team_b
        : row.runner_up_team_id === null
          ? null
          : existing.runner_up_team;

  return {
    ...existing,
    team_a_id: row.team_a_id,
    team_b_id: row.team_b_id,
    referee_id: row.referee_id,
    round_name: row.round_name,
    round_order: row.round_order,
    match_number: row.match_number,
    scheduled_at: row.scheduled_at,
    venue: row.venue,
    status: row.status,
    started_at: row.started_at,
    completed_at: row.completed_at,
    winner_team_id: row.winner_team_id,
    runner_up_team_id: row.runner_up_team_id,
    is_tie: row.is_tie,
    tie_resolution_required: row.tie_resolution_required,
    score_a: Number(row.score_a ?? 0),
    score_b: Number(row.score_b ?? 0),
    winning_margin: row.winning_margin,
    next_match_id: row.next_match_id,
    next_match_slot: row.next_match_slot,
    winner_team: winnerTeam,
    runner_up_team: runnerUpTeam,
  };
}

function upsertMatchList(list: Match[], patched: Match): Match[] {
  const idx = list.findIndex((m) => m.id === patched.id);
  if (idx === -1) return [patched, ...list];
  const next = [...list];
  next[idx] = patched;
  return next;
}

function partitionMatches(matches: Match[]) {
  return {
    liveMatches: matches.filter((m) => m.status === 'LIVE'),
    upcomingMatches: matches.filter((m) => m.status === 'UPCOMING'),
    completedMatches: matches.filter((m) => m.status === 'COMPLETED'),
  };
}

/**
 * Subscribes to Supabase Realtime PostgreSQL Changes with targeted React Query cache
 * patching, deduplication, scoped server-side filters, and reconnect resync.
 */
export function useRealtimeSportsSync(
  queryKeys: readonly unknown[][],
  channelName = 'sports-live',
  options: RealtimeSyncOptions = {}
): RealtimeStatus {
  const queryClient = useQueryClient();
  const instanceId = useId().replace(/:/g, '');
  const [status, setStatus] = useState<RealtimeStatus>(() => {
    if (!getBrowserSupabase()) return 'unconfigured';
    if (typeof navigator !== 'undefined' && !navigator.onLine) return 'disconnected';
    return 'connecting';
  });

  const keysRef = useRef(queryKeys);
  const seenEventsRef = useRef<Map<string, number>>(new Map());
  const wasDisconnectedRef = useRef<boolean>(false);

  const { scope = 'public', eventId, refereeId, matchId } = options;

  useEffect(() => {
    keysRef.current = queryKeys;
  }, [queryKeys]);

  useEffect(() => {
    const supabase = getBrowserSupabase();
    if (!supabase) return;

    const isDuplicateEvent = (
      table: string,
      payload: RealtimePostgresChangesPayload<Record<string, unknown>>
    ): boolean => {
      const record = (payload.new && Object.keys(payload.new).length > 0
        ? payload.new
        : payload.old) as Record<string, unknown> | undefined;
      const id = String(record?.id ?? record?.match_id ?? 'unknown');
      const updated = String(record?.updated_at ?? '');
      const dedupeKey = `${table}:${payload.eventType}:${id}:${payload.commit_timestamp}:${updated}`;
      const now = Date.now();
      const prev = seenEventsRef.current.get(dedupeKey);
      if (prev && now - prev < 5000) {
        return true;
      }
      seenEventsRef.current.set(dedupeKey, now);
      if (seenEventsRef.current.size > 200) {
        const cutoff = now - 10_000;
        for (const [k, ts] of seenEventsRef.current) {
          if (ts < cutoff) seenEventsRef.current.delete(k);
        }
      }
      return false;
    };

    const resyncAuthoritativeState = () => {
      for (const key of keysRef.current) {
        queryClient.invalidateQueries({ queryKey: key });
      }
    };

    const upsertHydratedMatch = (hydrated: Match) => {
      queryClient.setQueriesData<{ matches: Match[] }>(
        { queryKey: ['public', 'matches'] },
        (old) => (old ? { matches: upsertMatchList(old.matches, hydrated) } : old)
      );

      queryClient.setQueriesData<{
        event: SportEvent;
        teams: unknown[];
        matches: Match[];
        liveMatches: Match[];
        upcomingMatches: Match[];
        completedMatches: Match[];
      }>({ queryKey: ['public', 'event', hydrated.event_id] }, (old) => {
        if (!old) return old;
        const nextMatches = upsertMatchList(old.matches, hydrated);
        return { ...old, matches: nextMatches, ...partitionMatches(nextMatches) };
      });

      queryClient.setQueriesData<{
        referee: unknown;
        assignedEvents: SportEvent[];
        matches: Match[];
        liveMatches: Match[];
        upcomingMatches: Match[];
        completedMatches: Match[];
      }>({ queryKey: ['referee', 'matches'] }, (old) => {
        if (!old) return old;
        const nextMatches = upsertMatchList(old.matches, hydrated);
        return { ...old, matches: nextMatches, ...partitionMatches(nextMatches) };
      });

      queryClient.setQueriesData<{ match: Match; scoreLogs: unknown[] }>(
        { queryKey: ['referee', 'match', hydrated.id] },
        (old) => (old ? { ...old, match: hydrated } : old)
      );

      queryClient.setQueriesData<{ matches: Match[] }>(
        { queryKey: ['admin', 'matches'] },
        (old) => (old ? { matches: upsertMatchList(old.matches, hydrated) } : old)
      );

      queryClient.setQueriesData<AdminDashboardData>(
        { queryKey: ['admin', 'dashboard'] },
        (old) => {
          if (!old) return old;
          const allMatchesCache = queryClient.getQueryData<{ matches: Match[] }>([
            'admin',
            'matches',
          ]);
          const sourceMatches = allMatchesCache?.matches;
          const liveMonitoring =
            hydrated.status === 'LIVE'
              ? upsertMatchList(old.liveMonitoring, hydrated)
              : old.liveMonitoring.filter((m) => m.id !== hydrated.id);
          const recentResults =
            hydrated.status === 'COMPLETED'
              ? upsertMatchList(old.recentResults, hydrated).slice(0, 15)
              : old.recentResults.filter((m) => m.id !== hydrated.id);

          const counts = sourceMatches ? partitionMatches(sourceMatches) : null;
          return {
            ...old,
            liveMonitoring,
            recentResults,
            overview: counts
              ? {
                  ...old.overview,
                  totalMatches: sourceMatches!.length,
                  liveMatches: counts.liveMatches.length,
                  upcomingMatches: counts.upcomingMatches.length,
                  completedMatches: counts.completedMatches.length,
                }
              : old.overview,
            dailySummary: counts
              ? {
                  ...old.dailySummary,
                  matchesCurrentlyLive: counts.liveMatches.length,
                  upcomingMatches: counts.upcomingMatches.length,
                }
              : old.dailySummary,
          };
        }
      );
    };

    const handleMatchChange = async (
      payload: RealtimePostgresChangesPayload<Record<string, unknown>>
    ) => {
      if (isDuplicateEvent('matches', payload)) return;

      if (payload.eventType === 'DELETE') {
        const deletedId = String((payload.old as { id?: string })?.id ?? '');
        if (!deletedId) return;
        queryClient.setQueriesData<{ matches: Match[] }>(
          { queryKey: ['public', 'matches'] },
          (old) => (old ? { matches: old.matches.filter((m) => m.id !== deletedId) } : old)
        );
        queryClient.setQueriesData<{ matches: Match[] }>(
          { queryKey: ['admin', 'matches'] },
          (old) => (old ? { matches: old.matches.filter((m) => m.id !== deletedId) } : old)
        );
        queryClient.setQueriesData<{ matches: Match[] }>(
          { queryKey: ['referee', 'matches'] },
          (old) => (old ? { matches: old.matches.filter((m) => m.id !== deletedId) } : old)
        );
        return;
      }

      const row = payload.new as unknown as RawMatchRow;
      if (!row?.id) return;

      // Locate an existing hydrated Match from any active cache to patch immediately
      const existingPublic = queryClient
        .getQueryData<{ matches: Match[] }>(['public', 'matches'])
        ?.matches.find((m) => m.id === row.id);
      const existingEvent = queryClient
        .getQueryData<{ matches: Match[] }>(['public', 'event', row.event_id])
        ?.matches.find((m) => m.id === row.id);
      const existingRef = queryClient
        .getQueryData<{ matches: Match[] }>(['referee', 'matches'])
        ?.matches.find((m) => m.id === row.id);
      const existingAdmin = queryClient
        .getQueryData<{ matches: Match[] }>(['admin', 'matches'])
        ?.matches.find((m) => m.id === row.id);

      const existing = existingPublic ?? existingEvent ?? existingRef ?? existingAdmin;

      const teamsChanged =
        existing &&
        (existing.team_a_id !== row.team_a_id || existing.team_b_id !== row.team_b_id);

      if (payload.eventType === 'UPDATE' && existing && !teamsChanged) {
        const patched = patchMatchFromRow(existing, row);
        upsertHydratedMatch(patched);

        // If on referee detail view for this match, refresh only that match's audit log
        if (scope === 'referee' && matchId === row.id) {
          queryClient.invalidateQueries({ queryKey: ['referee', 'match', row.id] });
        }
        return;
      }

      // New match INSERT or bracket team advancement: fetch only this single match
      try {
        if (scope === 'referee') {
          const { match, scoreLogs } = await refereeApi.getMatchDetail(row.id);
          upsertHydratedMatch(match);
          queryClient.setQueryData(['referee', 'match', row.id], { match, scoreLogs });
        } else {
          const { match } = await publicApi.getMatchById(row.id);
          upsertHydratedMatch(match);
        }
      } catch {
        // Fallback if single-match fetch is unavailable for this scope (e.g. unpublished event)
        resyncAuthoritativeState();
      }
    };

    const handleMatchResultChange = (
      payload: RealtimePostgresChangesPayload<Record<string, unknown>>
    ) => {
      if (isDuplicateEvent('match_results', payload)) return;
      if (payload.eventType === 'DELETE') return;
      const row = payload.new as unknown as RawMatchResultRow;
      if (!row?.match_id) return;

      const patchResultOnList = (matches: Match[]) =>
        matches.map((m) =>
          m.id === row.match_id
            ? {
                ...m,
                match_result: {
                  id: row.id,
                  scoring_type: row.scoring_type,
                  details: row.details,
                  notes: row.notes,
                  corrected_at: row.corrected_at,
                  updated_at: row.updated_at,
                },
              }
            : m
        );

      queryClient.setQueriesData<{ matches: Match[] }>(
        { queryKey: ['public', 'matches'] },
        (old) => (old ? { matches: patchResultOnList(old.matches) } : old)
      );
      queryClient.setQueriesData<{ matches: Match[]; liveMatches: Match[]; upcomingMatches: Match[]; completedMatches: Match[] }>(
        { queryKey: ['public', 'event'] },
        (old) => {
          if (!old) return old;
          const nextMatches = patchResultOnList(old.matches);
          return { ...old, matches: nextMatches, ...partitionMatches(nextMatches) };
        }
      );
      queryClient.setQueriesData<{ matches: Match[] }>(
        { queryKey: ['referee', 'matches'] },
        (old) => (old ? { matches: patchResultOnList(old.matches) } : old)
      );
      queryClient.setQueriesData<{ match: Match; scoreLogs: unknown[] }>(
        { queryKey: ['referee', 'match', row.match_id] },
        (old) =>
          old
            ? {
                ...old,
                match: {
                  ...old.match,
                  match_result: {
                    id: row.id,
                    scoring_type: row.scoring_type,
                    details: row.details,
                    notes: row.notes,
                    corrected_at: row.corrected_at,
                    updated_at: row.updated_at,
                  },
                },
              }
            : old
      );
      queryClient.setQueriesData<{ matches: Match[] }>(
        { queryKey: ['admin', 'matches'] },
        (old) => (old ? { matches: patchResultOnList(old.matches) } : old)
      );
    };

    const handleEventChange = (
      payload: RealtimePostgresChangesPayload<Record<string, unknown>>
    ) => {
      if (isDuplicateEvent('events', payload)) return;
      if (payload.eventType === 'UPDATE') {
        const row = payload.new as unknown as RawEventRow;
        queryClient.setQueriesData<{ events: SportEvent[] }>(
          { queryKey: ['public', 'events'] },
          (old) =>
            old
              ? {
                  events: old.events
                    .map((ev) => (ev.id === row.id ? { ...ev, ...row } : ev))
                    .filter((ev) => ev.is_published !== false),
                }
              : old
        );
        queryClient.setQueriesData<{ event: SportEvent }>(
          { queryKey: ['public', 'event', row.id] },
          (old) => (old ? { ...old, event: { ...old.event, ...row } } : old)
        );
        if (scope === 'admin') {
          queryClient.invalidateQueries({ queryKey: ['admin', 'events'] });
        }
        return;
      }
      queryClient.invalidateQueries({ queryKey: ['public', 'events'] });
      if (scope === 'admin') {
        queryClient.invalidateQueries({ queryKey: ['admin', 'events'] });
      }
    };

    const matchFilter =
      scope === 'event' && eventId
        ? `event_id=eq.${eventId}`
        : scope === 'referee' && refereeId
          ? `referee_id=eq.${refereeId}`
          : undefined;

    const eventFilter = scope === 'event' && eventId ? `id=eq.${eventId}` : undefined;
    const resultFilter = scope === 'referee' && matchId ? `match_id=eq.${matchId}` : undefined;

    const channel: RealtimeChannel = supabase
      .channel(`${channelName}-${instanceId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'matches',
          ...(matchFilter ? { filter: matchFilter } : {}),
        },
        handleMatchChange
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'events',
          ...(eventFilter ? { filter: eventFilter } : {}),
        },
        handleEventChange
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'match_results',
          ...(resultFilter ? { filter: resultFilter } : {}),
        },
        handleMatchResultChange
      );

    if (scope === 'public' || scope === 'admin') {
      channel
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'announcements' },
          (payload) => {
            if (isDuplicateEvent('announcements', payload)) return;
            queryClient.invalidateQueries({ queryKey: ['public', 'settings'] });
            if (scope === 'admin') {
              queryClient.invalidateQueries({ queryKey: ['admin', 'announcements'] });
            }
          }
        )
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'sports_day_settings' },
          (payload) => {
            if (isDuplicateEvent('sports_day_settings', payload)) return;
            queryClient.invalidateQueries({ queryKey: ['public', 'settings'] });
            if (scope === 'admin') {
              queryClient.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
            }
          }
        );
    }

    channel.subscribe((channelStatus) => {
      if (channelStatus === 'SUBSCRIBED') {
        setStatus('connected');
        if (wasDisconnectedRef.current) {
          wasDisconnectedRef.current = false;
          resyncAuthoritativeState();
        }
      } else if (channelStatus === 'CHANNEL_ERROR' || channelStatus === 'TIMED_OUT') {
        wasDisconnectedRef.current = true;
        setStatus(typeof navigator !== 'undefined' && !navigator.onLine ? 'disconnected' : 'reconnecting');
      } else if (channelStatus === 'CLOSED') {
        wasDisconnectedRef.current = true;
        setStatus('disconnected');
      }
    });

    const handleOffline = () => {
      wasDisconnectedRef.current = true;
      setStatus('disconnected');
    };

    const handleOnline = () => {
      wasDisconnectedRef.current = true;
      setStatus('reconnecting');
      resyncAuthoritativeState();
    };

    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);

    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
      supabase.removeChannel(channel);
    };
  }, [channelName, eventId, instanceId, matchId, queryClient, refereeId, scope]);

  return status;
}
