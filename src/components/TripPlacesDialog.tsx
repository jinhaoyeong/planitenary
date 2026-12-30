import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Plus, Save, X } from 'lucide-react';
import { rememberHomeCountry } from '../lib/trips';
import { CountryPicker } from './CountryPicker';

export interface TripPlacesValue {
  homeCountry: string;
  destinationCountries: string[];
}

const MAX_DESTINATIONS = 6;

/**
 * Asks where travellers live and where the trip goes. Home sets the wallet's
 * currency; the first destination's money is how plan costs are read.
 */
export function TripPlacesDialog({ open, initial, title, intro, confirmLabel, onConfirm, onClose }: {
  open: boolean;
  initial: TripPlacesValue;
  title: string;
  intro?: string;
  confirmLabel: string;
  onConfirm: (value: TripPlacesValue) => void;
  onClose: () => void;
}) {
  const [home, setHome] = useState(initial.homeCountry);
  const [destinations, setDestinations] = useState<string[]>(initial.destinationCountries.length ? initial.destinationCountries : ['']);

  useEffect(() => {
    if (!open) return;
    setHome(initial.homeCountry);
    setDestinations(initial.destinationCountries.length ? initial.destinationCountries : ['']);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const chosen = Array.from(new Set(destinations.filter(Boolean)));
  const updateDestination = (index: number, code: string) =>
    setDestinations((current) => current.map((value, position) => (position === index ? code : value)));
  const removeDestination = (index: number) =>
    setDestinations((current) => (current.length > 1 ? current.filter((_, position) => position !== index) : ['']));

  const confirm = () => {
    if (!home || chosen.length === 0) return;
    rememberHomeCountry(home);
    onConfirm({ homeCountry: home, destinationCountries: chosen });
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[60] flex items-start sm:items-center justify-center p-3 sm:p-4 pt-10 sm:pt-4 overflow-y-auto">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm"
            onClick={onClose}
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="trip-places-title"
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            className="editorial-card w-full max-w-md p-5 sm:p-6 relative z-10 my-auto"
            style={{ backgroundColor: 'var(--bg-elevated)', color: 'var(--ink)' }}
          >
            <button onClick={onClose} aria-label="Close" className="absolute top-2.5 right-2.5 w-11 h-11 grid place-items-center" style={{ color: 'var(--ink-muted)' }}>
              <X className="w-5 h-5" />
            </button>

            <h3 id="trip-places-title" className="font-display text-3xl pr-8">{title}</h3>
            {intro && <p className="mt-2 text-sm leading-relaxed" style={{ color: 'var(--ink-muted)' }}>{intro}</p>}

            <div className="mt-6 space-y-2">
              <label htmlFor="trip-home-country" className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--ink-muted)' }}>
                Home
              </label>
              <CountryPicker id="trip-home-country" label="Home country" value={home} onChange={setHome} />
              <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>The wallet keeps your budget in this country's money.</p>
            </div>

            <div className="mt-5 space-y-2">
              <div className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--ink-muted)' }}>Going to</div>
              {destinations.map((code, index) => (
                <div key={index} className="flex items-start gap-2">
                  <CountryPicker
                    id={`trip-destination-${index}`}
                    label={index === 0 ? 'Main destination' : `Destination ${index + 1}`}
                    value={code}
                    onChange={(next) => updateDestination(index, next)}
                    placeholder="Search for a country"
                  />
                  {(destinations.length > 1 || code) && (
                    <button
                      type="button"
                      onClick={() => removeDestination(index)}
                      aria-label="Remove this country"
                      className="p-2 mt-1.5 shrink-0"
                      style={{ color: 'var(--ink-muted)' }}
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
              {destinations.length < MAX_DESTINATIONS && destinations.every(Boolean) && (
                <button
                  type="button"
                  onClick={() => setDestinations((current) => [...current, ''])}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold pt-1"
                  style={{ color: 'var(--accent)' }}
                >
                  <Plus className="w-3.5 h-3.5" /> Add another country
                </button>
              )}
              <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                Costs in your plans are read in the first country's money unless they say otherwise. Pick home again for a trip at home.
              </p>
            </div>

            <button
              type="button"
              onClick={confirm}
              disabled={!home || chosen.length === 0}
              className="pill-btn pill-primary w-full mt-6 inline-flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <Save className="w-4 h-4" /> {confirmLabel}
            </button>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
