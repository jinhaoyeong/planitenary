import type { ReactNode } from 'react';
import clsx from 'clsx';
import '../timetablePages.css';

export interface PageStat {
  label: string;
  value: ReactNode;
  /** Highlights the figure when it needs the traveller's attention. */
  attention?: boolean;
}

interface PageHeaderProps {
  /** Short section label above the title, set in mono like a timetable column head. */
  label: string;
  title: ReactNode;
  description?: ReactNode;
  stats?: PageStat[];
  actions?: ReactNode;
  /** A second row for view switches and filters that belong to the page. */
  toolbar?: ReactNode;
  className?: string;
}

/**
 * Every section of a trip opens the same way: label, title, one line of
 * purpose, then its figures and actions, ruled off from the content below.
 */
export function PageHeader({ label, title, description, stats, actions, toolbar, className }: PageHeaderProps) {
  return (
    <header className={clsx('tt-page-header', className)}>
      <div className="tt-page-heading">
        <div className="tt-page-title">
          <span className="tt-label">{label}</span>
          <h2>{title}</h2>
          {description && <p>{description}</p>}
        </div>
        {(stats?.length || actions) && (
          <div className="tt-page-aside">
            {stats && stats.length > 0 && (
              <dl className="tt-page-stats">
                {stats.map((stat) => (
                  <div key={stat.label} className={clsx(stat.attention && 'needs-attention')}>
                    <dt>{stat.label}</dt>
                    <dd>{stat.value}</dd>
                  </div>
                ))}
              </dl>
            )}
            {actions && <div className="tt-page-actions">{actions}</div>}
          </div>
        )}
      </div>
      {toolbar && <div className="tt-page-toolbar">{toolbar}</div>}
    </header>
  );
}

interface SegmentedProps<T extends string> {
  label: string;
  value: T;
  options: { id: T; label: string; icon?: ReactNode; count?: number }[];
  onChange: (value: T) => void;
}

/** A ruled switch between views of the same page. */
export function Segmented<T extends string>({ label, value, options, onChange }: SegmentedProps<T>) {
  return (
    <div className="tt-segmented" role="tablist" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.id}
          type="button"
          role="tab"
          aria-selected={value === option.id}
          className={clsx(value === option.id && 'is-active')}
          onClick={() => onChange(option.id)}
        >
          {option.icon}
          <span>{option.label}</span>
          {option.count !== undefined && <small>{option.count}</small>}
        </button>
      ))}
    </div>
  );
}
