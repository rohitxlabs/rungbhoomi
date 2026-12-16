'use client';

import { createClient, type RealtimeChannel, type SupabaseClient } from '@supabase/supabase-js';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';

export type RealtimeStatus = 'connecting' | 'connected' | 'reconnecting' | 'unconfigured';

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

/**
 * Subscribes to Supabase Realtime changes on sports day tables and invalidates
 * matching TanStack Query keys (with debounced deduping and reconnection handling)
 * so PostgreSQL remains the single source of truth.
 */
export function useRealtimeSportsSync(queryKeys: readonly unknown[][], channelName = 'sports-live') {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<RealtimeStatus>(() =>
    getBrowserSupabase() ? 'connecting' : 'unconfigured'
  );
  const lastInvalidateRef = useRef<number>(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const keysRef = useRef(queryKeys);

  useEffect(() => {
    keysRef.current = queryKeys;
  }, [queryKeys]);

  useEffect(() => {
    const supabase = getBrowserSupabase();
    if (!supabase) {
      return;
    }

    const triggerInvalidation = () => {
      const now = Date.now();
      if (now - lastInvalidateRef.current < 150) {
        if (timerRef.current) clearTimeout(timerRef.current);
        timerRef.current = setTimeout(() => {
          lastInvalidateRef.current = Date.now();
          for (const key of keysRef.current) {
            queryClient.invalidateQueries({ queryKey: key });
          }
        }, 150);
        return;
      }

      lastInvalidateRef.current = now;
      for (const key of keysRef.current) {
        queryClient.invalidateQueries({ queryKey: key });
      }
    };

    const channel: RealtimeChannel = supabase
      .channel(channelName)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'matches' }, triggerInvalidation)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'events' }, triggerInvalidation)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'match_results' },
        triggerInvalidation
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'announcements' },
        triggerInvalidation
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'sports_day_settings' },
        triggerInvalidation
      )
      .subscribe((channelStatus) => {
        if (channelStatus === 'SUBSCRIBED') {
          setStatus('connected');
          triggerInvalidation();
        } else if (
          channelStatus === 'CHANNEL_ERROR' ||
          channelStatus === 'TIMED_OUT' ||
          channelStatus === 'CLOSED'
        ) {
          setStatus('reconnecting');
        }
      });

    const handleOnline = () => {
      setStatus('reconnecting');
      triggerInvalidation();
    };
    window.addEventListener('online', handleOnline);

    return () => {
      window.removeEventListener('online', handleOnline);
      if (timerRef.current) clearTimeout(timerRef.current);
      supabase.removeChannel(channel);
    };
  }, [channelName, queryClient]);

  return status;
}
