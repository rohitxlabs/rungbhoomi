'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Activity, Shield, Trophy, ClipboardCheck, Radio, WifiOff } from 'lucide-react';
import type { RealtimeStatus } from '@/lib/supabase-realtime';
import { cn } from '@/lib/utils';

function getRealtimeLabel(status: RealtimeStatus): string {
  switch (status) {
    case 'connected':
      return 'Connected';
    case 'reconnecting':
    case 'connecting':
      return 'Reconnecting';
    case 'disconnected':
      return 'Connection lost';
    case 'unconfigured':
      return 'API Mode';
  }
}

export function Navbar({
  realtimeStatus,
  sportsDayName,
}: {
  realtimeStatus?: RealtimeStatus;
  sportsDayName?: string;
  variant?: 'broadcast' | 'default';
}) {
  const pathname = usePathname();

  const navLinks = [
    {
      href: '/',
      label: 'Live Hub',
      icon: Activity,
      active: pathname === '/' || pathname.startsWith('/events'),
    },
    {
      href: '/referee',
      label: 'Referee Panel',
      icon: ClipboardCheck,
      active: pathname.startsWith('/referee'),
    },
    {
      href: '/admin',
      label: 'Admin Console',
      icon: Shield,
      active: pathname.startsWith('/admin'),
    },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#0E143D]/85 backdrop-blur-xl">
      <div className="mx-auto flex h-15 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        <Link href="/" className="flex min-w-0 items-center gap-2.5 group">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/10 text-[#DCE6F7] transition-transform duration-150 group-hover:scale-105">
            <Trophy className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold tracking-tight text-white">
              {sportsDayName ?? 'Rungbhoomi'}
            </p>
            <p className="hidden text-[11px] text-[var(--fg-muted)] sm:block">
              College Sports Day Live Center
            </p>
          </div>
        </Link>

        <nav className="flex items-center gap-1.5">
          {navLinks.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-all',
                  item.active
                    ? 'bg-[#DCE6F7] text-[#101642] shadow-xs'
                    : 'border border-white/10 bg-white/5 text-[#C5D0EC] hover:bg-white/10 hover:text-white'
                )}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden md:inline">{item.label}</span>
                <span className="md:hidden">{item.label.split(' ')[0]}</span>
              </Link>
            );
          })}

          {realtimeStatus ? (
            <div
              role="status"
              aria-live="polite"
              title={`Realtime status: ${getRealtimeLabel(realtimeStatus)}`}
              className={cn(
                'ml-1 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold',
                realtimeStatus === 'connected' &&
                  'border-emerald-400/30 bg-emerald-400/15 text-emerald-200',
                realtimeStatus === 'disconnected' &&
                  'border-rose-400/35 bg-[#F44336]/20 text-rose-200',
                (realtimeStatus === 'reconnecting' ||
                  realtimeStatus === 'connecting' ||
                  realtimeStatus === 'unconfigured') &&
                  'border-sky-300/30 bg-sky-400/15 text-sky-200'
              )}
            >
              {realtimeStatus === 'disconnected' ? (
                <WifiOff className="h-3 w-3 shrink-0" />
              ) : (
                <Radio
                  className={cn(
                    'h-3 w-3 shrink-0',
                    realtimeStatus === 'connected' && 'animate-pulse'
                  )}
                />
              )}
              <span className="hidden sm:inline">{getRealtimeLabel(realtimeStatus)}</span>
            </div>
          ) : null}
        </nav>
      </div>
    </header>
  );
}
