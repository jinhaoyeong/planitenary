import { ArrowRight, Check, CheckSquare, FileText, Image as ImageIcon, Lightbulb, Map, Wallet, type LucideIcon } from 'lucide-react';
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

  const card = 'rounded-[1.4rem] p-5 md:p-7';
  // Dark in both looks, so the yellow and pink sit on it the same way.
  const cardStyle = { backgroundColor: 'var(--feature)', color: '#FFFFFF', border: '2.5px solid var(--outline)' };
  const soft = 'rgba(255,255,255,0.75)';

  if (moment.phase === 'after') {
    return (
      <section aria-label="After the trip" className={`${card} flex flex-col sm:flex-row sm:items-center gap-4 sm:justify-between`} style={cardStyle}>
        <div>
          <h2 className="font-display text-xl md:text-2xl leading-tight">Back home. Save the best bits</h2>
          <p className="mt-1.5 text-[15px]" style={{ color: soft }}>Add your photos to each day and keep them together on the Photos page.</p>
        </div>
        <button type="button" onClick={() => onOpenTab('photos')} className="pill-btn pill-primary justify-center shrink-0 min-h-12">
          Add photos <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </section>
    );
  }

  const total = itinerary.days.length;
  const empty = itinerary.days.filter((day) => day.activities.length === 0);
  const dated = tripDates(itinerary, now).size > 0;
  const left = counts.checklistTotal - counts.checklistDone;
  const parts = [
    { done: empty.length === 0, text: `${total - empty.length} of ${plural(total, 'day')} planned`, share: (total - empty.length) / total },
    { done: dated, text: dated ? 'Dates set' : 'No dates yet', share: dated ? 1 : 0 },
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
    <section aria-label="Getting ready" className={card} style={cardStyle}>
      <div className="flex flex-col md:flex-row md:items-center gap-x-10 gap-y-4">
        <div className="flex-1 min-w-0">
          <h2 className="font-display text-xl md:text-[1.75rem] leading-tight">{countdown}</h2>
          <p className="mt-1.5 text-[15px] md:text-base" style={{ color: soft }}>{next.text}</p>
          <div
            role="progressbar"
            aria-valuenow={ready}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="How ready the trip is"
            className="mt-4 h-3 rounded-full overflow-hidden"
            style={{ backgroundColor: 'rgba(255,255,255,0.2)' }}
          >
            <div className="h-full rounded-full transition-[width] duration-700" style={{ width: `${ready}%`, backgroundColor: 'var(--sun)' }} />
          </div>
          <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[13px] font-semibold">
            {parts.map((part) => (
              <li key={part.text} className="inline-flex items-center gap-1.5" style={{ color: part.done ? '#FFE14D' : soft }}>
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

interface Tile {
  tab: TripTab;
  icon: LucideIcon;
  /** The page's name, as on the tab bar. */
  name: string;
  /** What it holds now; nothing while it is empty. */
  value: string | null;
  /** What it is for, in a few words. */
  about: string;
  /** The family its colour belongs to, for its edge at night. */
  tone: 'tone-sun' | 'tone-accent' | 'tone-deep';
  style: { backgroundColor: string; color: string };
}

/** Each part of the trip as a tile: what it is, what's in it, and a way in. */
function TripTiles({ counts, onOpenTab }: { counts: TripCounts; onOpenTab: (tab: TripTab) => void }) {
  const tiles: Tile[] = [
    { tab: 'maps', icon: Map, name: 'Map', value: counts.places ? String(counts.places) : null, about: counts.places ? 'places, all pinned' : 'See the plan on a map', tone: 'tone-sun', style: { backgroundColor: 'var(--sun)', color: '#141014' } },
    { tab: 'budget', icon: Wallet, name: 'Budget', value: counts.budgetFrom, about: counts.budgetFrom ? 'and up, estimated' : 'See what it may cost', tone: 'tone-accent', style: { backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' } },
    { tab: 'checklist', icon: CheckSquare, name: 'Checklist', value: `${counts.checklistDone}/${counts.checklistTotal}`, about: 'packed and prepared', tone: 'tone-deep', style: { backgroundColor: 'var(--tile-checklist)', color: '#FFFFFF' } },
    { tab: 'draft', icon: Lightbulb, name: 'Ideas', value: counts.ideas ? String(counts.ideas) : null, about: counts.ideas ? 'places to decide on' : 'Save places you like', tone: 'tone-deep', style: { backgroundColor: 'var(--tile-ideas)', color: 'var(--ink)' } },
    { tab: 'documents', icon: FileText, name: 'Documents', value: counts.documents ? String(counts.documents) : null, about: counts.documents ? 'tickets and bookings' : 'Keep tickets here', tone: 'tone-deep', style: { backgroundColor: 'var(--tile-documents)', color: 'var(--ink)' } },
    { tab: 'photos', icon: ImageIcon, name: 'Photos', value: null, about: 'Your photos, by day', tone: 'tone-deep', style: { backgroundColor: 'var(--tile-photos)', color: 'var(--ink)' } },
  ];
  return (
    <section aria-labelledby="your-trip">
      <div className="flex items-baseline justify-between gap-3 mb-3 md:mb-4">
        <h2 id="your-trip" className="font-display text-xl md:text-[1.75rem] leading-tight" style={{ color: 'var(--ink)' }}>Your trip</h2>
        <span className="text-sm font-semibold" style={{ color: 'var(--ink-muted)' }}>Tap to open</span>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-3 gap-2.5 md:gap-4">
        {tiles.map(({ tab, icon: Icon, name, value, about, tone, style }) => (
          <button
            key={tab}
            type="button"
            onClick={() => onOpenTab(tab)}
            className={`editorial-card card-press ${tone} min-h-[8.25rem] md:min-h-[9.5rem] p-3.5 md:p-5 flex flex-col justify-between gap-3 text-left`}
            style={style}
          >
            <span className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-[15px] md:text-base font-bold">
                <Icon className="w-5 h-5 shrink-0" aria-hidden="true" /> {name}
              </span>
              <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </span>
            <span>
              {value && <span className="block font-display text-[1.6rem] md:text-4xl leading-none tabular-nums">{value}</span>}
              <span className="block mt-1.5 text-[13px] md:text-sm font-medium leading-snug">{about}</span>
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}

/** The top of the trip's front page, above its days. */
export function TripHome(props: TripHomeProps) {
  const counts = useTripCounts(props.itinerary);
  return (
    <div className="space-y-8 md:space-y-12">
      <NextStep {...props} counts={counts} />
      <TripTiles counts={counts} onOpenTab={props.onOpenTab} />
    </div>
  );
}
