import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-medium transition-all duration-150 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8FB3FF]/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg)] cursor-pointer select-none',
  {
    variants: {
      variant: {
        default:
          'bg-[#DCE6F7] text-[#101642] hover:bg-white shadow-sm font-semibold',
        primary:
          'bg-[#DCE6F7] text-[#101642] hover:bg-white shadow-sm font-semibold',
        destructive:
          'bg-[#F44336] text-white hover:bg-[#e53935] shadow-sm font-semibold',
        outline:
          'border border-[var(--border)] bg-[var(--surface)]/80 text-[var(--fg)] hover:bg-[var(--surface-subtle)] hover:border-[var(--border-strong)]',
        secondary:
          'bg-[var(--surface-subtle)] text-[var(--fg)] hover:bg-[var(--surface-muted)] border border-white/5',
        ghost:
          'text-[var(--fg-muted)] hover:bg-white/10 hover:text-[var(--fg)]',
      },
      size: {
        default: 'h-9 px-3.5 py-2',
        sm: 'h-8 rounded-lg px-2.5 text-xs',
        lg: 'h-11 rounded-xl px-5 text-sm font-semibold',
        icon: 'h-9 w-9 rounded-full',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => (
    <button ref={ref} className={cn(buttonVariants({ variant, size, className }))} {...props} />
  )
);
Button.displayName = 'Button';
