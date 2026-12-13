import type { ReactNode } from 'react';

/** The title at the top of each tab: what it is, one line on what it's for, and its main action. */
export function PageHeader({ title, subtitle, action }: { title: ReactNode; subtitle?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between mb-6">
      <div className="min-w-0">
        <h1 className="font-display text-[1.9rem] md:text-[2.6rem] leading-tight" style={{ color: 'var(--ink)', fontWeight: 800 }}>{title}</h1>
        {subtitle && (
          <p className="mt-2 text-[15px] md:text-lg max-w-2xl" style={{ color: 'var(--ink-muted)' }}>{subtitle}</p>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
