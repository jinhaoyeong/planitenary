import { useEffect, useId, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Bus, Car, Footprints, Plane, Ship, TrainFront, X } from 'lucide-react';
import { timeValue, type DayTripPlan } from '../lib/dayRoute';

const WAYS = [
  { how: 'Train', icon: TrainFront },
  { how: 'Bus', icon: Bus },
  { how: 'Car', icon: Car },
  { how: 'Ferry', icon: Ship },
  { how: 'Plane', icon: Plane },
  { how: 'Walk', icon: Footprints },
];

/**
 * Plans a trip out for part of a day — Nara from Osaka — as two plans: going
 * there and coming back. Whatever is already planned in between then happens
 * there.
 */
export function DayTripDialog({ open, from, endsIn, suggestions, plansBetween, onConfirm, onClose }: {
  open: boolean;
  /** Where the day starts. */
  from: string;
  /** Where the day ends, normally the same place. */
  endsIn: string;
  /** Places to offer, e.g. the trip's other places. */
  suggestions: string[];
  /** How many plans already fall between two times, to say what moves. */
  plansBetween: (leave: string, back: string) => number;
  onConfirm: (plan: DayTripPlan) => void;
  onClose: () => void;
}) {
  const id = useId();
  const [place, setPlace] = useState('');
  const [how, setHow] = useState('Train');
  const [leave, setLeave] = useState('09:00');
  const [back, setBack] = useState('18:00');
  const [comingBack, setComingBack] = useState(true);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const sameEnd = from.trim().toLowerCase() === endsIn.trim().toLowerCase();
  const there = place.trim();
  const backTooEarly = comingBack && timeValue(back) <= timeValue(leave);
  const ready = Boolean(leave && (!comingBack || back) && there) && there.toLowerCase() !== from.trim().toLowerCase() && !backTooEarly;
  const moving = comingBack ? plansBetween(leave, back) : plansBetween(leave, '23:59');

  const confirm = () => {
    if (!ready) return;
    onConfirm({ place: there, how, leave, back: comingBack ? back : '' });
    setPlace('');
  };

  const label = 'text-xs font-bold uppercase tracking-wider';

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center sm:p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm"
            onClick={onClose}
          />
          <motion.form
            role="dialog"
            aria-modal="true"
            aria-labelledby={`${id}-title`}
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 40 }}
            transition={{ type: 'spring', stiffness: 380, damping: 34 }}
            onSubmit={(event) => {
              event.preventDefault();
              confirm();
            }}
            className="w-full sm:max-w-md p-5 sm:p-6 relative z-10 rounded-t-3xl sm:rounded-3xl shadow-2xl max-h-[90vh] overflow-y-auto"
            style={{ backgroundColor: 'var(--bg-elevated)', color: 'var(--ink)', border: '1px solid var(--outline)', paddingBottom: 'max(1.25rem, env(safe-area-inset-bottom))' }}
          >
            <button type="button" onClick={onClose} aria-label="Close" className="absolute top-2.5 right-2.5 w-11 h-11 grid place-items-center" style={{ color: 'var(--ink-muted)' }}>
              <X className="w-5 h-5" />
            </button>
            <h3 id={`${id}-title`} className="font-display text-3xl pr-8">Day trip from {from || 'here'}</h3>
            <p className="mt-1 text-sm" style={{ color: 'var(--ink-muted)' }}>Head out for the day and come back at night.</p>

            <div className="mt-5 space-y-2">
              <label htmlFor={`${id}-place`} className={label} style={{ color: 'var(--ink-muted)' }}>Where to?</label>
              <input
                id={`${id}-place`}
                autoFocus
                list={`${id}-places`}
                value={place}
                onChange={(event) => setPlace(event.target.value)}
                placeholder="e.g. Nara"
                className="editorial-input"
              />
              <datalist id={`${id}-places`}>
                {suggestions.map((suggestion) => <option key={suggestion} value={suggestion} />)}
              </datalist>
            </div>

            <div className="mt-4 space-y-2">
              <div className={label} style={{ color: 'var(--ink-muted)' }}>Getting there</div>
              <div className="flex flex-wrap gap-1.5">
                {WAYS.map(({ how: way, icon: Icon }) => (
                  <button
                    key={way}
                    type="button"
                    onClick={() => setHow(way)}
                    aria-pressed={how === way}
                    className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold border transition-colors"
                    style={how === way
                      ? { backgroundColor: 'var(--accent)', color: 'var(--accent-ink)', borderColor: 'var(--accent)' }
                      : { borderColor: 'var(--outline)', color: 'var(--ink)' }}
                  >
                    <Icon className="w-4 h-4" /> {way}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <label htmlFor={`${id}-leave`} className={label} style={{ color: 'var(--ink-muted)' }}>Leave</label>
                <input id={`${id}-leave`} type="time" value={leave} onChange={(event) => setLeave(event.target.value)} className="editorial-input" required />
              </div>
              <div className="space-y-2">
                <label htmlFor={`${id}-back`} className={label} style={{ color: 'var(--ink-muted)' }}>{sameEnd ? 'Head back' : `On to ${endsIn}`}</label>
                <input id={`${id}-back`} type="time" required={comingBack} value={back} onChange={(event) => setBack(event.target.value)} className="editorial-input" disabled={!comingBack} />
              </div>
            </div>

            <label className="mt-4 flex items-center gap-2.5 text-sm font-semibold cursor-pointer">
              <input type="checkbox" checked={comingBack} onChange={(event) => setComingBack(event.target.checked)} className="w-4 h-4 accent-[var(--accent)]" />
              {sameEnd ? `Back in ${from} for the night` : `On to ${endsIn} for the night`}
            </label>
            {!comingBack && (
              <p className="mt-1.5 text-xs" style={{ color: 'var(--ink-muted)' }}>
                You'll spend the night in {there || 'the new place'}; the next day starts from there.
              </p>
            )}

            <p className="mt-4 text-sm rounded-2xl px-3 py-2.5" style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--ink)' }}>
              {backTooEarly
                ? 'Head back after you leave.'
                : moving > 0
                  ? `${moving} ${moving === 1 ? 'plan' : 'plans'} already set ${comingBack ? `between ${leave} and ${back}` : `after ${leave}`} will be in ${there || 'the new place'}.`
                  : `Adds “${how} to ${there || '…'}” at ${leave}${comingBack ? ` and “${how} ${sameEnd ? 'back' : `to ${endsIn}`}” at ${back}` : ''}. Plans you add in between will be there.`}
            </p>

            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={onClose} className="pill-btn pill-ghost">Cancel</button>
              <button type="submit" disabled={!ready} className="pill-btn pill-primary disabled:opacity-45 disabled:cursor-not-allowed">Add day trip</button>
            </div>
          </motion.form>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
