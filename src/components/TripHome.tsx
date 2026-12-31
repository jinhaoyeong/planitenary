import { ArrowRight, Check, CheckSquare, FileText, Image as ImageIcon, Lightbulb, Map, Wallet, type LucideIcon } from 'lucide-react';
import { clsx } from 'clsx';
import type { Itinerary } from '../data';
import { useTripCounts, type TripCounts } from '../hooks/useTripCounts';
import { tripDates, tripMoment } from '../lib/tripCalendar';

export type TripTab = 'itinerary' | 'maps' | 'draft' | 'budget' | 'checklist' | 'documents' | 'photos';

interface TripHomeProps {
  itinerary: Itinerary;
  now: Date;
  onOpenTab: (tab: TripTab) => void;
  onOpenDay: (day: number) => void;
  /** Opens the plan for changing, to set its dates. */
  onEditPlan: () => void;
}

const plural = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;

/**
 * How ready the trip is and the one thing to do next. Before the trip it
 * counts down; after it, it asks for the photos. While travelling it steps
 * aside for today's plan.
 */
function NextStep({ itinerary, counts, now, onOpenTab, onOpenDay, onEditPlan }: TripHomeProps & { counts: TripCounts }) {
  const moment = tripMoment(itinerary, now);
  if (moment.phase === 'during') return null;

  const card = 'editorial-card p-5 md:p-7';

  if (moment.phase === 'after') {
    return (
      <section aria-label="After the trip" className={`${card} flex flex-col sm:flex-row sm:items-center gap-4 sm:justify-between`}>
        <div>
          <h2 className="font-display text-xl md:text-2xl leading-tight">Back home. Save the best bits</h2>
          <p className="mt-1.5 text-[15px]" style={{ color: 'var(--ink-muted)' }}>Add your photos to each day and keep them together on the Photos page.</p>
        </div>
        <button type="button" onClick={() => onOpenTab('photos')} className="pill-btn pill-primary justify-center shrink-0 min-h-12">
          Add photos <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </section>
    );
  }

  const total = itinerary.days.length;
  const empty = itinerary.days.filter((day) => day.activities.length === 0);
  const dated = tripDates(itinerary, now).size === total;
  const left = counts.checklistTotal - counts.checklistDone;
  const parts = [
    { done: empty.length === 0, text: `${total - empty.length} of ${plural(total, 'day')} planned`, share: (total - empty.length) / total },
    { done: dated, text: dated ? 'Dates set' : 'Dates incomplete', share: dated ? 1 : 0 },
    { done: left === 0, text: `${counts.checklistDone} of ${counts.checklistTotal} ticked off`, share: counts.checklistTotal ? counts.checklistDone / counts.checklistTotal : 1 },
  ];
  const ready = Math.round((parts.reduce((sum, part) => sum + part.share, 0) / parts.length) * 100);

  const next = !dated
    ? { text: 'Next: say when you’re going, so every day gets its date.', label: 'Set the dates', go: onEditPlan }
    : empty.length > 0
      ? { text: `Next: ${empty.length === 1 ? `day ${empty[0].day} has` : `${empty.length} days have`} nothing on yet.`, label: `Plan day ${empty[0].day}`, go: () => onOpenDay(empty[0].day) }
      : left > 0
        ? { text: `Next: pack and prepare. ${plural(left, 'thing')} left to do.`, label: 'Open the checklist', go: () => onOpenTab('checklist') }
        : { text: 'Everything is done. Have a great trip.', label: 'See the map', go: () => onOpenTab('maps') };
  const countdown = moment.phase === 'before' && moment.daysUntil !== undefined
    ? moment.daysUntil === 1 ? 'You leave tomorrow' : `${moment.daysUntil} days to go`
    : `${ready}% ready to go`;

  return (
    <section aria-label="Getting ready" className={card}>
      <div className="flex flex-col md:flex-row md:items-center gap-x-10 gap-y-4">
        <div className="flex-1 min-w-0">
          <h2 className="font-display text-xl md:text-[1.75rem] leading-tight">{countdown}</h2>
          <p className="mt-1.5 text-[15px] md:text-base" style={{ color: 'var(--ink-muted)' }}>{next.text}</p>
          <div
            role="progressbar"
            aria-valuenow={ready}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="How ready the trip is"
            className="mt-4 h-2.5 rounded-full overflow-hidden"
            style={{ backgroundColor: 'var(--fill)' }}
          >
            <div className="h-full rounded-full transition-[width] duration-700" style={{ width: `${ready}%`, backgroundColor: 'var(--accent)' }} />
          </div>
          <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-sm font-semibold">
            {parts.map((part) => (
              <li key={part.text} className="inline-flex items-center gap-1.5" style={{ color: part.done ? 'var(--accent-deep)' : 'var(--ink-muted)' }}>
                {part.done
                  ? <Check className="w-3.5 h-3.5" strokeWidth={3} aria-hidden="true" />
                  : <span className="w-3 h-3 rounded-full border-2" style={{ borderColor: 'currentColor' }} aria-hidden="true" />}
                {part.text}
              </li>
            ))}
          </ul>
        </div>
        <button type="button" onClick={next.go} className="pill-btn pill-primary justify-center shrink-0 min-h-12">
          {next.label} <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}

/** Each other part of the trip as a figure: what it holds now, and a way in. */
function TripFacts({ counts, onOpenTab }: { counts: TripCounts; onOpenTab: (tab: TripTab) => void }) {
  const facts: { tab: TripTab; icon: LucideIcon; name: string; value: string | null }[] = [
    { tab: 'maps', icon: Map, name: counts.places === 1 ? 'place' : 'places', value: counts.places ? String(counts.places) : null },
    { tab: 'budget', icon: Wallet, name: 'budget', value: counts.budgetFrom },
    { tab: 'checklist', icon: CheckSquare, name: 'packed', value: `${counts.checklistDone}/${counts.checklistTotal}` },
    { tab: 'draft', icon: Lightbulb, name: counts.ideas === 1 ? 'idea' : 'ideas', value: counts.ideas ? String(counts.ideas) : null },
    { tab: 'documents', icon: FileText, name: counts.documents === 1 ? 'document' : 'documents', value: counts.documents ? String(counts.documents) : null },
    { tab: 'photos', icon: ImageIcon, name: 'photos', value: null },
  ];
  return (
    <nav aria-label="Parts of the trip" className="grid grid-cols-3 lg:grid-cols-6" style={{ borderBlock: '1px solid var(--border)' }}>
      {facts.map(({ tab, icon: Icon, name, value }, index) => (
        <button
          key={tab}
          type="button"
          onClick={() => onOpenTab(tab)}
          className={clsx(
            'min-h-[4.6rem] py-3 pr-2 text-left flex flex-col justify-end transition-colors hover:text-[var(--accent)]',
            index % 3 > 0 && 'pl-3.5 md:pl-5 border-l',
            index === 3 && 'lg:pl-5 lg:border-l',
            index > 2 && 'max-lg:border-t',
          )}
          style={{ borderColor: 'var(--border)' }}
        >
          {value
            ? <span className="text-[1.35rem] md:text-[1.6rem] font-bold leading-tight tabular-nums truncate max-w-full" style={{ letterSpacing: '-0.03em' }}>{value}</span>
            : <Icon className="w-6 h-6" strokeWidth={1.8} aria-hidden="true" />}
          <span className="mt-0.5 text-sm font-medium" style={{ color: 'var(--ink-muted)' }}>{name[0].toUpperCase() + name.slice(1)}</span>
        </button>
      ))}
    </nav>
  );
}

/** The top of the trip's front page, above its days. */
export function TripHome(props: TripHomeProps) {
  const counts = useTripCounts(props.itinerary);
  return (
    <div className="space-y-6 md:space-y-10">
      <NextStep {...props} counts={counts} />
      <TripFacts counts={counts} onOpenTab={props.onOpenTab} />
    </div>
  );
}
