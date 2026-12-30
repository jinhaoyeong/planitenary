import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Share, X } from 'lucide-react';

/** When the tip was closed last: shown once a month at most, not each time the app is opened. */
const CLOSED_KEY = 'install-tip-closed';
const wasClosedLately = () => {
  try {
    return Date.now() - Number(localStorage.getItem(CLOSED_KEY)) < 30 * 24 * 60 * 60 * 1000;
  } catch {
    return false;
  }
};

export const InstallPrompt = () => {
  const [showPrompt, setShowPrompt] = useState(false);

  useEffect(() => {
    const isIOSDevice = /iPad|iPhone|iPod/.test(navigator.userAgent) && !('MSStream' in window);
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches || (window.navigator as Navigator & { standalone?: boolean }).standalone === true;

    if (isIOSDevice && !isStandalone && !wasClosedLately()) {
      const timer = setTimeout(() => setShowPrompt(true), 1000);
      return () => clearTimeout(timer);
    }
  }, []);

  const close = () => {
    setShowPrompt(false);
    try { localStorage.setItem(CLOSED_KEY, String(Date.now())); } catch { /* It is only a tip. */ }
  };

  return (
    <AnimatePresence>
      {showPrompt && <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[60] flex flex-col justify-end pb-8"
        style={{ backgroundColor: 'color-mix(in srgb, #1B1220 70%, transparent)', backdropFilter: 'blur(6px)' }}
        onClick={close}
      >
        <motion.div
          initial={{ y: 100, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 100, opacity: 0 }}
          className="mx-4 editorial-card p-6 relative"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            onClick={close}
            className="absolute top-3 right-3 flex h-11 w-11 items-center justify-center rounded-full"
            style={{ color: 'var(--ink-muted)', border: '1px solid var(--outline)' }}
            aria-label="Dismiss"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="flex items-start gap-4 mb-5">
            <img src="/apple-touch-icon.png" alt="App Icon" className="w-16 h-16 rounded-3xl" style={{ border: '1px solid var(--outline)' }} />
            <div>
              <h3 className="font-display text-2xl leading-tight pr-10" style={{ color: 'var(--ink)' }}>
                Add to home screen
              </h3>
              <p className="text-sm mt-1" style={{ color: 'var(--ink-muted)' }}>
                It opens full screen, like your other apps.
              </p>
            </div>
          </div>

          <div className="space-y-3 pt-4" style={{ borderTop: '1px solid var(--border)' }}>
            {/* Safari has moved Share about: older iPhones show it at the bottom, newer ones keep it in the menu by the address. */}
            {[
              <>Tap <Share className="mx-0.5 inline h-4 w-4 align-[-2px]" aria-hidden="true" /> <b className="font-semibold">Share</b>. If you can't see it, open the menu next to the address first.</>,
              <>Choose <b className="font-semibold">Add to Home Screen</b>. It may be under <b className="font-semibold">View More</b>.</>,
            ].map((step, i) => (
              <div key={i} className="flex items-start gap-3" style={{ color: 'var(--ink)' }}>
                <span className="w-8 shrink-0 text-center font-display text-2xl leading-6" style={{ color: 'var(--accent)' }}>{i + 1}</span>
                <span className="text-sm leading-6">{step}</span>
              </div>
            ))}
          </div>

          <div className="absolute -bottom-8 left-1/2 -translate-x-1/2 animate-bounce" style={{ color: 'var(--bg-elevated)' }}>
            ▼
          </div>
        </motion.div>
      </motion.div>}
    </AnimatePresence>
  );
};
