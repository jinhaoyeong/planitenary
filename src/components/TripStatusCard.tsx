import { useMemo, type CSSProperties } from 'react';
import { ArrowRight, CalendarPlus, Camera, Check, ChevronRight, ListChecks, TicketCheck, Wallet, type LucideIcon } from 'lucide-react';
import type { Itinerary } from '../data';
import { toIso, toLocalDate } from '../lib/dateRange';
import {
  dayMoments,
  formatMinutesUntil,
  minutesOfDay,
  tripPhase,
  tripReadiness,
  type ReadinessItem,
} from '../lib/tripMoment';
import '../timetableStatus.css';

export type StatusDestination = 'checklist' | 'budget' | 'photos';

interface TripStatusCardProps {
  itinerary: Itinerary;
  /** `YYYY-MM-DD`, from the trip profile. Without it the card cannot count down. */
  startDate?: string;
  now: Date;
  /** The checklist as this device last saw it, or `null` if it was never opened here. */
  checklist: Array<{ completed?: boolean }> | null;
  bookingCount: number;
  onOpenDay: (day: number) => void;
  onNavigate?: (destination: StatusDestination) => void;
  onManageBookings?: () => void;
  /** Where travel dates are set. */
  onAddDates?: () => void;
}

const longDate = (iso: string) =>
  new Intl.DateTimeFormat(undefined, { weekday: 'short', day: 'numeric', month: 'short' }).format(toLocalDate(iso));

const READINESS_ICON: Record<ReadinessItem['id'], LucideIcon> = {
  days: CalendarPlus,
  checklist: ListChecks,
  bookings: TicketCheck,
};

/** A ring that fills to `progress`; a tick once it is whole. */
function ProgressMark({ progress = 0, done }: { progress?: number; done: boolean }) {
  if (done) {
    return <span className="tt-status-mark is-done" aria-hidden="true"><Check /></span>;
  }
  const circumference = 2 * Math.PI * 9;
  return (
    <span className="tt-status-mark" aria-hidden="true">
      <svg viewBox="0 0 24 24">
        <circle cx="12" cy="12" r="9" className="tt-status-ring-track" />
        <circle
          cx="12"
          cy="12"
          r="9"
          className="tt-status-ring"
          strokeDasharray={circumference}
          style={{ strokeDashoffset: circumference * (1 - Math.min(1, Math.max(0, progress))) }}
        />
      </svg>
    </span>
  );
}

interface StatusRow {
  key: string;
  icon: LucideIcon;
  label: string;
  detail?: string;
  done?: boolean;
  progress?: number;
  onSelect?: () => void;
}

function StatusRows({ rows }: { rows: StatusRow[] }) {
  return (
    <ul className="tt-status-rows">
      {rows.map((row, index) => {
        const content = (
          <>
            {row.done !== undefined
              ? <ProgressMark progress={row.progress} done={row.done} />
              : <span className="tt-status-mark is-icon" aria-hidden="true"><row.icon /></span>}
            <span className="tt-status-row-label">{row.label}</span>
            {row.detail && <span className="tt-status-row-detail">{row.detail}</span>}
            {row.onSelect && <ChevronRight className="tt-status-row-go" aria-hidden="true" />}
          </>
        );
        return (
          <li key={row.key} style={{ '--i': index } as CSSProperties}>
            {row.onSelect
              ? <button type="button" className="tt-status-row" onClick={row.onSelect}>{content}</button>
              : <div className="tt-status-row">{content}</div>}
          </li>
        );
      })}
    </ul>
  );
}

/**
 * The top of the itinerary, read against today.
 *
 * Before the trip it counts down and lists what is not ready yet; during it,
 * it names today and what comes next; afterwards it points at the photos and
 * the spending. Each row opens the place that fixes it.
 */
export function TripStatusCard({
  itinerary,
  startDate,
  now,
  checklist,
  bookingCount,
  onOpenDay,
  onNavigate,
  onManageBookings,
  onAddDates,
}: TripStatusCardProps) {
  const today = toIso(now);
  const phase = tripPhase(startDate, itinerary.days.length, today);
  const readiness = useMemo(
    () => tripReadiness({
      plansPerDay: itinerary.days.map((day) => day.activities.length),
      checklist,
      bookingCount,
    }),
    [itinerary.days, checklist, bookingCount],
  );

  const readinessRows: StatusRow[] = readiness.map((item) => ({
    key: item.id,
    icon: READINESS_ICON[item.id],
    label: item.label,
    detail: item.detail,
    done: item.done,
    progress: item.progress,
    onSelect: item.id === 'days'
      ? (item.firstOpenDay ? () => onOpenDay(item.firstOpenDay!) : undefined)
      : item.id === 'checklist'
        ? (onNavigate ? () => onNavigate('checklist') : undefined)
        : onManageBookings,
  }));
  const readyCount = readiness.filter((item) => item.done).length;

  if (phase.kind === 'active') {
    const day = itinerary.days[phase.dayNumber - 1];
    const ordered = [...(day?.activities ?? [])]
      .map((activity) => ({ activity, start: minutesOfDay(activity.time) }))
      .sort((a, b) => (a.start ?? Infinity) - (b.start ?? Infinity));
    const nowMinutes = now.getHours() * 60 + now.getMinutes();
    const marks = dayMoments(ordered.map((item) => item.activity.time), nowMinutes);
    const current = ordered[marks.indexOf('now')];
    const next = ordered[marks.indexOf('next')];
    const rows: StatusRow[] = [];
    if (current) rows.push({ key: 'now', icon: ArrowRight, label: current.activity.name, detail: `since ${current.activity.time}` });
    if (next) {
      rows.push({
        key: 'next',
        icon: ArrowRight,
        label: next.activity.name,
        detail: `${next.activity.time} · ${formatMinutesUntil((next.start ?? nowMinutes) - nowMinutes)}`,
      });
    }

    return (
      <section className="tt-status is-active" aria-label="Today on this trip">
        <div className="tt-status-board">
          <span className="tt-status-kicker"><span className="tt-status-live" aria-hidden="true" />Today · Day {phase.dayNumber} of {phase.dayCount}</span>
          <strong className="tt-status-headline">{day?.title || 'Today'}</strong>
          <span className="tt-status-sub">{day?.stayCity || day?.city}</span>
        </div>
        <div className="tt-status-body">
          {rows.length > 0 ? (
            <ul className="tt-status-rows is-timeline">
              {rows.map((row, index) => (
                <li key={row.key} style={{ '--i': index } as CSSProperties}>
                  <div className={`tt-status-row is-${row.key}`}>
                    <span className="tt-status-tag">{row.key === 'now' ? 'Now' : 'Next'}</span>
                    <span className="tt-status-row-label">{row.label}</span>
                    <span className="tt-status-row-detail">{row.detail}</span>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="tt-status-note">
              {day && day.activities.length > 0
                ? 'That is everything planned for today.'
                : `Nothing planned today — a free day${day?.city ? ` in ${day.city}` : ''}.`}
            </p>
          )}
          <button type="button" className="tt-button is-primary tt-status-cta" onClick={() => onOpenDay(phase.dayNumber)}>
            {day && day.activities.length > 0 ? 'Open today' : 'Plan today'} <ArrowRight aria-hidden="true" />
          </button>
        </div>
      </section>
    );
  }

  if (phase.kind === 'finished') {
    const rows: StatusRow[] = [
      ...(onNavigate ? [
        { key: 'photos', icon: Camera, label: 'Add photos to the wall', onSelect: () => onNavigate('photos') },
        { key: 'budget', icon: Wallet, label: 'Log what you spent', onSelect: () => onNavigate('budget') },
      ] : []),
    ];
    return (
      <section className="tt-status is-finished" aria-label="Trip complete">
        <div className="tt-status-board">
          <span className="tt-status-kicker">Trip complete</span>
          <strong className="tt-status-headline">Welcome back</strong>
          <span className="tt-status-sub">
            Ended {phase.daysSince === 0 ? 'today' : phase.daysSince === 1 ? 'yesterday' : `${phase.daysSince} days ago`}
          </span>
        </div>
        {rows.length > 0 && <div className="tt-status-body"><StatusRows rows={rows} /></div>}
      </section>
    );
  }

  const firstCity = itinerary.days[0]?.stayCity || itinerary.days[0]?.city || itinerary.cities[0];

  return (
    <section className={`tt-status is-${phase.kind}`} aria-label="Before you go">
      <div className="tt-status-board">
        {phase.kind === 'upcoming' ? (
          <>
            <span className="tt-status-kicker">{phase.daysUntil === 1 ? 'Leaves' : 'Leaves in'}</span>
            <strong className="tt-status-headline is-count">
              {phase.daysUntil === 1 ? 'Tomorrow' : <>{phase.daysUntil}<small> days</small></>}
            </strong>
            <span className="tt-status-sub">{longDate(phase.startDate)}{firstCity ? ` · ${firstCity}` : ''}</span>
          </>
        ) : (
          <>
            <span className="tt-status-kicker">Before you go</span>
            <strong className="tt-status-headline is-count">{readyCount}<small> of {readiness.length} ready</small></strong>
            {onAddDates ? (
              <button type="button" className="tt-status-link" onClick={onAddDates}>
                Add travel dates for a countdown and a live Today view <ArrowRight aria-hidden="true" />
              </button>
            ) : (
              <span className="tt-status-sub">Add travel dates for a countdown and a live Today view.</span>
            )}
          </>
        )}
      </div>
      <div className="tt-status-body">
        <StatusRows rows={readinessRows} />
      </div>
    </section>
  );
}
