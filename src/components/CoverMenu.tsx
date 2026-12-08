import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Camera, ImagePlus, Images, RefreshCw, RotateCcw, X } from 'lucide-react';
import type { DayPhoto } from '../data';
import { getAllPhotosForItinerary } from '../lib/photoStorage';
import { forgetCover, makeCover } from '../lib/coverPhoto';

interface WallPhoto {
  day: number;
  photo: DayPhoto;
}

/**
 * The button on a trip's cover for choosing its photo: one of your own, one
 * from the trip's Photo Wall, or back to the one the app picks.
 * Sits inside the cover, top right.
 */
export function CoverMenu({ tripId, hasOwnCover, resetLabel, onChange }: {
  tripId: string;
  hasOwnCover: boolean;
  /** What going back is called: the trip's original photo, or the automatic one. */
  resetLabel: string;
  /** A new cover's address, or null to go back. */
  onChange: (cover: string | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const [picking, setPicking] = useState(false);
  const [photos, setPhotos] = useState<WallPhoto[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  // Making a cover takes a moment; by then the trip may have moved on.
  const onChangeRef = useRef(onChange);
  const alive = useRef(true);
  useEffect(() => {
    onChangeRef.current = onChange;
  });
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  useEffect(() => {
    if (!problem) return;
    const timer = window.setTimeout(() => setProblem(null), 4000);
    return () => window.clearTimeout(timer);
  }, [problem]);

  useEffect(() => {
    if (!picking) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setPicking(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [picking]);

  useEffect(() => {
    if (!picking) return;
    let current = true;
    getAllPhotosForItinerary(tripId)
      .then((byDay) => {
        if (!current) return;
        const days = Object.keys(byDay).map(Number).sort((a, b) => a - b);
        setPhotos(days.flatMap((day) => byDay[day].map((photo) => ({ day, photo }))));
      })
      .catch(() => current && setPhotos([]));
    return () => {
      current = false;
    };
  }, [picking, tripId]);

  const use = async (source: Blob | string) => {
    setOpen(false);
    setPicking(false);
    setProblem(null);
    setBusy(true);
    try {
      const cover = await makeCover(source);
      if (alive.current) onChangeRef.current(cover);
      else forgetCover(cover);
    } catch {
      if (alive.current) setProblem("That photo couldn't be used. Try another one.");
    } finally {
      if (alive.current) setBusy(false);
    }
  };

  const item = 'w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold text-left transition-colors hover:bg-[var(--accent-soft)]';

  return (
    <>
      <div ref={menuRef} className="absolute top-3 right-3 z-10 flex flex-col items-end">
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          disabled={busy}
          aria-label={busy ? 'Saving the cover' : 'Change cover'}
          title="Change cover"
          aria-haspopup="menu"
          aria-expanded={open}
          className="w-10 h-10 rounded-full flex items-center justify-center shadow-md backdrop-blur-md transition-transform active:scale-95"
          style={{ backgroundColor: 'rgba(0,0,0,0.45)', color: '#fff' }}
        >
          {busy ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Camera className="w-[18px] h-[18px]" />}
        </button>

        <AnimatePresence>
          {open && (
            <motion.div
              role="menu"
              initial={{ opacity: 0, y: -6, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.97 }}
              transition={{ duration: 0.16 }}
              className="mt-2 w-60 p-1.5 rounded-2xl shadow-xl origin-top-right"
              style={{ backgroundColor: 'var(--bg-elevated)', color: 'var(--ink)', border: '1px solid var(--border)' }}
            >
              <button type="button" role="menuitem" className={item} onClick={() => fileRef.current?.click()}>
                <ImagePlus className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} /> Upload a photo
              </button>
              <button
                type="button"
                role="menuitem"
                className={item}
                onClick={() => {
                  setOpen(false);
                  setPhotos(null);
                  setPicking(true);
                }}
              >
                <Images className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} /> Choose from Photo Wall
              </button>
              {hasOwnCover && (
                <button
                  type="button"
                  role="menuitem"
                  className={item}
                  onClick={() => {
                    setOpen(false);
                    onChange(null);
                  }}
                >
                  <RotateCcw className="w-4 h-4 shrink-0" style={{ color: 'var(--ink-muted)' }} /> {resetLabel}
                </button>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = '';
            if (file) void use(file);
          }}
        />
      </div>

      {problem && (
        <div
          role="status"
          className="absolute bottom-3 left-3 right-14 z-10 px-3 py-1.5 rounded-full text-xs font-semibold"
          style={{ backgroundColor: 'rgba(0,0,0,0.6)', color: '#fff' }}
        >
          {problem}
        </div>
      )}

      {createPortal(
        <AnimatePresence>
          {picking && (
            <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center sm:p-4">
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm"
                onClick={() => setPicking(false)}
              />
              <motion.div
                role="dialog"
                aria-modal="true"
                aria-labelledby="cover-picker-title"
                initial={{ opacity: 0, y: 40 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 40 }}
                transition={{ type: 'spring', stiffness: 380, damping: 34 }}
                className="w-full sm:max-w-lg p-5 sm:p-6 relative z-10 rounded-t-3xl sm:rounded-3xl shadow-2xl max-h-[85vh] flex flex-col"
                style={{ backgroundColor: 'var(--bg-elevated)', color: 'var(--ink)', border: '1px solid var(--border)', paddingBottom: 'max(1.25rem, env(safe-area-inset-bottom))' }}
              >
                <button onClick={() => setPicking(false)} aria-label="Close" className="absolute top-4 right-4 p-2" style={{ color: 'var(--ink-muted)' }}>
                  <X className="w-5 h-5" />
                </button>
                <h3 id="cover-picker-title" className="font-display text-3xl pr-8">Choose a cover</h3>
                <p className="mt-1 text-sm" style={{ color: 'var(--ink-muted)' }}>From this trip's Photo Wall.</p>

                <div className="mt-5 overflow-y-auto -mx-1 px-1">
                  {photos === null ? (
                    <div className="flex items-center gap-2 py-10 justify-center text-sm" style={{ color: 'var(--ink-muted)' }}>
                      <RefreshCw className="w-4 h-4 animate-spin" /> Loading photos…
                    </div>
                  ) : photos.length === 0 ? (
                    <div className="py-8 text-center">
                      <p className="text-sm" style={{ color: 'var(--ink-muted)' }}>No photos on the Photo Wall yet.</p>
                      <button
                        type="button"
                        className="pill-btn pill-primary mt-4"
                        onClick={() => {
                          setPicking(false);
                          fileRef.current?.click();
                        }}
                      >
                        <ImagePlus className="w-4 h-4" /> Upload a photo instead
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-3 gap-2">
                      {photos.map(({ day, photo }) => (
                        <button
                          key={photo.id}
                          type="button"
                          onClick={() => void use(photo.dataUrl)}
                          className="relative aspect-square overflow-hidden rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                          aria-label={photo.caption ? `Day ${day}: ${photo.caption}` : `A photo from day ${day}`}
                        >
                          <img src={photo.dataUrl} alt="" loading="lazy" decoding="async" className="absolute inset-0 w-full h-full object-cover" />
                          <span
                            className="absolute left-1.5 bottom-1.5 px-1.5 py-0.5 rounded-full text-[10px] font-bold"
                            style={{ backgroundColor: 'rgba(0,0,0,0.5)', color: '#fff' }}
                          >
                            Day {day}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </>
  );
}
