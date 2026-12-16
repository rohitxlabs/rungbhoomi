import Link from 'next/link';
import { Trophy } from 'lucide-react';

export function Footer({ sportsDayName }: { sportsDayName?: string }) {
  return (
    <footer className="mt-auto border-t border-white/10 bg-[#0A0E2D]/80">
      <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-4 px-4 py-6 text-xs text-[var(--fg-muted)] sm:flex-row sm:items-center sm:px-6 lg:px-8">
        <div className="flex items-center gap-2">
          <Trophy className="h-3.5 w-3.5 text-[#DCE6F7]" />
          <span className="font-semibold text-white">{sportsDayName ?? 'Rungbhoomi'}</span>
          <span>·</span>
          <span>Official Live Scores &amp; Fixtures</span>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <Link href="/" className="transition-colors hover:text-white">
            Live Hub
          </Link>
          <Link href="/referee" className="transition-colors hover:text-white">
            Referee Panel
          </Link>
          <Link href="/admin" className="transition-colors hover:text-white">
            Admin Console
          </Link>
        </div>
      </div>
    </footer>
  );
}
