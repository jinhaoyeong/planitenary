import type { CSSProperties } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { Wordmark } from './RouteMark';
import { routeLineStyle } from '../lib/routeLines';
import '../timetableEntry.css';

type BoardStatus = 'Booked' | 'Planned' | 'Open';

const EXAMPLE_ROWS: { time: string; day: string; plan: string; stop: number; city: string; status: BoardStatus; change?: boolean }[] = [
  { time: '09:40', day: '01', plan: 'Land at Haneda', stop: 0, city: 'Tokyo', status: 'Booked' },
  { time: '12:30', day: '01', plan: 'Check in, Asakusa', stop: 0, city: 'Tokyo', status: 'Booked' },
  { time: '15:00', day: '01', plan: 'Senso-ji and Nakamise', stop: 0, city: 'Tokyo', status: 'Planned' },
  { time: '08:12', day: '04', plan: 'Shinkansen to Kyoto', stop: 1, city: 'Kyoto', status: 'Booked', change: true },
  { time: '10:30', day: '04', plan: 'Fushimi Inari', stop: 1, city: 'Kyoto', status: 'Planned' },
  { time: '19:00', day: '05', plan: 'Dinner in Pontocho', stop: 1, city: 'Kyoto', status: 'Open' },
];

/** A labelled, non-interactive example of a trip set out as a departure board. */
export const ExampleBoard = ({ rows = EXAMPLE_ROWS.length }: { rows?: number }) => (
  <section className="tt-board" aria-label="Example trip timetable">
    <header className="tt-board-head">
      <span>Departures</span>
      <strong>Tokyo → Kyoto</strong>
      <span>7 days</span>
    </header>
    <div className="tt-board-row tt-board-cols" aria-hidden="true">
      <span>Time</span><span>Day</span><span>Plan</span><span>Line</span><span>Status</span>
    </div>
    <ol>
      {EXAMPLE_ROWS.slice(0, rows).map((row) => (
        <li key={`${row.day}-${row.time}`} className="tt-board-row" style={routeLineStyle(row.stop) as CSSProperties}>
          <span className="tt-board-time">{row.time}</span>
          <span className="tt-board-day">{row.day}</span>
          <span className="tt-board-plan">{row.plan}</span>
          <span className="tt-board-line">
            {row.change && <span className="tt-roundel" style={routeLineStyle(0)}>1</span>}
            <span className="tt-roundel">{row.stop + 1}</span>
            <span>{row.city}</span>
          </span>
          <span className={`tt-board-status is-${row.status.toLowerCase()}`}>{row.status}</span>
        </li>
      ))}
    </ol>
  </section>
);

export const WelcomeScreen = ({ onStart }: { onStart: () => void }) => {
  const reduceMotion = useReducedMotion();
  const start = () => {
    window.scrollTo({ top: 0, behavior: 'instant' });
    onStart();
  };

  return (
    <motion.main
      initial={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: reduceMotion ? 0 : 0.15 }}
      className="tt-entry tt-welcome"
    >
      <header className="tt-entry-bar">
        <span className="tt-brand"><Wordmark /></span>
        <button type="button" className="tt-topbar-button is-text" onClick={start}>Sign in</button>
      </header>

      <section className="tt-welcome-hero" aria-labelledby="welcome-title">
        <div className="tt-welcome-copy">
          <span className="tt-label">Trip planner</span>
          <h1 id="welcome-title">Your trip,<br />as a timetable.</h1>
          <p>
            Tell Planitenary where you are going and for how long. It sets the trip out as a line:
            every city a stop, every day a station, every plan with a time you can follow on the road.
          </p>
          <div className="tt-welcome-cta">
            <button type="button" onClick={start} className="tt-button is-signal tt-welcome-start">
              Start planning <ArrowRight aria-hidden="true" />
            </button>
            <span>Sign in, create an account, or try the demo trip.</span>
          </div>
        </div>
        <ExampleBoard />
      </section>

      <ol className="tt-welcome-steps" aria-label="How a trip comes together">
        <li><span>01</span><strong>Draw the route</strong><p>Cities, dates and how long you stay in each.</p></li>
        <li><span>02</span><strong>Fill each day</strong><p>Places, times and transfers, in the order you will do them.</p></li>
        <li><span>03</span><strong>Carry it with you</strong><p>Bookings, budget and documents beside the plan.</p></li>
      </ol>
    </motion.main>
  );
};
