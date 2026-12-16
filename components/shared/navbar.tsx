'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Activity, Shield, Trophy, ClipboardCheck, Radio } from 'lucide-react';
import type { RealtimeStatus } from '@/lib/supabase-realtime';
import { cn } from '@/lib/utils';

export function Navbar({
  realtimeStatus,
  sportsDayName,
}: {
  realtimeStatus?: RealtimeStatus;
  sportsDayName?: string;
}) {
  const pathname = usePathname();

  const navLinks = [
    { href: '/', label: 'Live Hub', icon: Activity, active: pathname === '/' || pathname.startsWith('/events') },
    { href: '/referee', label: 'Referee Panel', icon: ClipboardCheck, active: pathname.startsWith('/referee') },
    { href: '/admin', label: 'Admin Console', icon: Shield, active: pathname.startsWith('/admin') },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/85 backdrop-blur-md dark:border-slate-800 dark:bg-slate-950/85">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm">
            <Trophy className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold tracking-tight text-slate-900 dark:text-white sm:text-base">
              {sportsDayName ?? 'Rungbhoomi'}
            </p>
            <p className="hidden text-[11px] font-medium text-slate-500 sm:block">
              College Sports Day Management
            </p>
          </div>
        </Link>

        <nav className="flex items-center gap-1 sm:gap-2">
          {navLinks.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-medium transition-colors sm:px-3 sm:text-sm',
                  item.active
                    ? 'bg-slate-900 text-white dark:bg-emerald-500 dark:text-slate-950'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                )}
              >
                <Icon className="h-4 w-4" />
                <span className="hidden md:inline">{item.label}</span>
                <span className="md:hidden">{item.label.split(' ')[0]}</span>
              </Link>
            );
          })}

          {realtimeStatus ? (
            <div
              title={
                realtimeStatus === 'connected'
                  ? 'Connected to Supabase Realtime'
                  : realtimeStatus === 'unconfigured'
                    ? 'Realtime awaiting Supabase anon key'
                    : 'Connecting to live stream'
              }
              className={cn(
                'ml-1 hidden items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold sm:inline-flex',
                realtimeStatus === 'connected' &&
                  'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-500/30 dark:bg-emerald-950/60 dark:text-emerald-300',
                realtimeStatus === 'reconnecting' &&
                  'bg-amber-50 text-amber-700 ring-1 ring-amber-500/30',
                realtimeStatus === 'connecting' &&
                  'bg-slate-100 text-slate-600',
                realtimeStatus === 'unconfigured' &&
                  'bg-slate-100 text-slate-500'
              )}
            >
              <Radio
                className={cn(
                  'h-3 w-3',
                  realtimeStatus === 'connected' && 'animate-pulse text-emerald-600'
                )}
              />
              <span>{realtimeStatus === 'connected' ? 'LIVE SYNC' : realtimeStatus === 'unconfigured' ? 'API MODE' : 'SYNCING'}</span>
            </div>
          ) : null}
        </nav>
      </div>
    </header>
  );
}
