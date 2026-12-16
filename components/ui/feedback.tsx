import * as React from 'react';
import { AlertCircle, CheckCircle2, Info, AlertTriangle, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

export function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn('animate-pulse rounded-xl bg-[var(--surface-muted)]', className)}
      {...props}
    />
  );
}

export function Alert({
  className,
  variant = 'info',
  children,
}: {
  className?: string;
  variant?: 'info' | 'error' | 'success' | 'warning';
  children: React.ReactNode;
}) {
  const styles = {
    info: 'border-sky-400/30 bg-sky-500/15 text-sky-100',
    error: 'border-rose-400/35 bg-[#F44336]/15 text-rose-100',
    success: 'border-emerald-400/30 bg-emerald-500/15 text-emerald-100',
    warning: 'border-amber-400/30 bg-amber-500/15 text-amber-100',
  };

  const icons = {
    info: Info,
    error: AlertCircle,
    success: CheckCircle2,
    warning: AlertTriangle,
  };

  const Icon = icons[variant];

  return (
    <div
      className={cn(
        'flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm',
        styles[variant],
        className
      )}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center rounded-xl border border-dashed border-[var(--border)] bg-[var(--surface)] px-6 py-10 text-center',
        className
      )}
    >
      <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] text-[var(--fg-muted)]">
        <Icon className="h-5 w-5" />
      </div>
      <p className="text-sm font-semibold text-[var(--fg)]">{title}</p>
      <p className="mt-1 max-w-sm text-xs leading-relaxed text-[var(--fg-muted)]">{description}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

export function StatCard({
  label,
  value,
  hint,
  accentClass,
  icon: Icon,
}: {
  label: string;
  value: string | number;
  hint?: string;
  accentClass?: string;
  icon?: LucideIcon;
}) {
  return (
    <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-xs transition-colors hover:border-[var(--border-strong)]">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium text-[var(--fg-muted)]">{label}</p>
        {Icon ? <Icon className="h-3.5 w-3.5 text-[var(--fg-muted)]" /> : null}
      </div>
      <p className={cn('mt-2 font-mono text-2xl font-semibold tabular-nums tracking-tight', accentClass)}>
        {value}
      </p>
      {hint ? <p className="mt-1 text-[11px] text-[var(--fg-muted)]">{hint}</p> : null}
    </div>
  );
}
