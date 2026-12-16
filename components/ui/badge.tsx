import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-wide transition-colors',
  {
    variants: {
      variant: {
        default: 'border-transparent bg-[#DCE6F7] text-[#101642]',
        live: 'border-transparent bg-[#F44336] text-white shadow-xs',
        upcoming: 'border-sky-300/25 bg-sky-400/15 text-sky-200',
        completed: 'border-emerald-300/25 bg-emerald-400/15 text-emerald-200',
        cancelled: 'border-white/10 bg-white/5 text-[var(--fg-muted)]',
        outline: 'border-[var(--border)] bg-white/5 text-[var(--fg-muted)]',
        secondary: 'border-white/10 bg-[var(--surface-subtle)] text-[#DCE6F7]',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
