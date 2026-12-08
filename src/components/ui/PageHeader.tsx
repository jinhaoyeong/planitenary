import type { ReactNode } from 'react';

/** A little wave, like the sea drawn on a postcard. */
export function TitleWave({ className = 'title-wave' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 72 10" fill="none" aria-hidden="true" preserveAspectRatio="none">
      <path
        d="M2 6c5-5 9-5 14 0s9 5 14 0 9-5 14 0 9 5 14 0 9-5 12-1"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** The title at the top of each tab: what it is, one line on what it's for, and its main action. */
export function PageHeader({ title, subtitle, action }: { title: ReactNode; subtitle?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between mb-6">
      <div className="min-w-0">
        <h2 className="font-display text-3xl md:text-4xl tracking-tight" style={{ color: 'var(--ink)' }}>{title}</h2>
        <TitleWave />
        {subtitle && (
          <p className="mt-2 text-sm md:text-base max-w-2xl" style={{ color: 'var(--ink-muted)' }}>{subtitle}</p>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
