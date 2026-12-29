import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Minus, Moon, Plus, Sun } from 'lucide-react';
import { clsx } from 'clsx';
import { useTheme } from '../../contexts/ThemeContext';
import type { ModelScene } from '../../lib/cityScenes';
import type { CityEngine } from './engine';

/** Said once, until the model has been turned. */
const TURNED_KEY = 'model-turned';
const hasTurned = () => {
  try { return localStorage.getItem(TURNED_KEY) === 'true'; } catch { return true; }
};

/**
 * The 3D model at the top of a page (beside it on a wide screen). It shows the
 * scene it is given and says which building was tapped. Its code loads on its
 * own, and on a device that can't draw 3D the page simply goes without it.
 */
export function CityStage({ scene, onPick, size = 'normal', stays = false, tilts = false, children }: {
  scene: ModelScene;
  onPick?: (key: string) => void;
  /** How tall it is on a phone; `front` is the trip's front page, where it stands beside the title. */
  size?: 'short' | 'normal' | 'tall' | 'front';
  /** Stays in view on a phone while the page scrolls beneath it. */
  stays?: boolean;
  /** A page that is mostly the model: dragging up and down tilts it instead of scrolling. */
  tilts?: boolean;
  /** Controls along the top. */
  children?: ReactNode;
}) {
  const { theme, toggleTheme } = useTheme();
  const hostRef = useRef<HTMLDivElement | null>(null);
  const pickRef = useRef(onPick);
  const [engine, setEngine] = useState<CityEngine | null>(null);
  const [cannotDraw, setCannotDraw] = useState(false);
  const [showsHint, setShowsHint] = useState(() => !hasTurned());

  useEffect(() => { pickRef.current = onPick; }, [onPick]);

  useEffect(() => {
    let isGone = false;
    import('./engine')
      .then((module) => {
        const ready = module.cityEngine();
        if (!isGone) setEngine(ready);
      })
      .catch((error) => {
        console.error('The 3D model could not start:', error);
        if (!isGone) setCannotDraw(true);
      });
    return () => { isGone = true; };
  }, []);

  useLayoutEffect(() => {
    const host = hostRef.current;
    if (!engine || !host) return;
    const turned = () => {
      setShowsHint(false);
      try { localStorage.setItem(TURNED_KEY, 'true'); } catch { /* It is said again next time. */ }
    };
    host.addEventListener('model-turned', turned);
    const detach = engine.attach(host, { onPick: (key) => pickRef.current?.(key), tilts });
    return () => {
      host.removeEventListener('model-turned', turned);
      detach();
    };
  }, [engine, tilts]);

  useEffect(() => { engine?.setNight(theme === 'dark'); }, [engine, theme]);
  useEffect(() => { engine?.show(scene); }, [engine, scene]);

  if (cannotDraw) return null;

  return (
    <div className={clsx('city-stage', `is-${size}`, stays && 'is-staying')}>
      <div ref={hostRef} className="absolute inset-0" />
      <div className="city-controls">
        <div className="min-w-0">{children}</div>
        <button
          type="button"
          onClick={toggleTheme}
          className="city-button md:hidden"
          aria-label={theme === 'dark' ? 'Turn on the day' : 'Turn on the night'}
        >
          {theme === 'dark' ? <Sun className="w-5 h-5" aria-hidden="true" /> : <Moon className="w-5 h-5" aria-hidden="true" />}
        </button>
      </div>
      {showsHint && engine && <p className="city-hint">Drag to turn the model</p>}
      {engine && (
        <div className="city-zoom">
          <button type="button" className="city-button" onClick={() => engine.zoom(0.78)} aria-label="Zoom in"><Plus className="w-5 h-5" aria-hidden="true" /></button>
          <button type="button" className="city-button" onClick={() => engine.zoom(1.28)} aria-label="Zoom out"><Minus className="w-5 h-5" aria-hidden="true" /></button>
        </div>
      )}
    </div>
  );
}

/** Which of the trip's cities the model shows. Nothing to choose with only one. */
export function CitySwitch({ cities, selected, onSelect }: { cities: string[]; selected: string; onSelect: (city: string) => void }) {
  if (cities.length < 2) return null;
  return (
    <div className="city-switch" role="group" aria-label="City">
      {cities.map((city) => (
        <button key={city} type="button" aria-pressed={city === selected} onClick={() => onSelect(city)}>{city}</button>
      ))}
    </div>
  );
}
