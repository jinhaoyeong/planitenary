import { describe, expect, it } from 'vitest';
import {
  NOW_WINDOW_MINUTES,
  dayMoments,
  formatMinutesUntil,
  minutesOfDay,
  tripPhase,
  tripReadiness,
} from './tripMoment';

describe('tripPhase', () => {
  it('has nothing to count down to without a start date', () => {
    expect(tripPhase(undefined, 5, '2026-10-15')).toEqual({ kind: 'undated' });
    expect(tripPhase('not-a-date', 5, '2026-10-15')).toEqual({ kind: 'undated' });
    expect(tripPhase('2026-10-20', 0, '2026-10-15')).toEqual({ kind: 'undated' });
  });

  it('counts whole days until departure', () => {
    expect(tripPhase('2026-10-16', 5, '2026-10-15')).toEqual({ kind: 'upcoming', startDate: '2026-10-16', daysUntil: 1 });
    expect(tripPhase('2026-10-27', 5, '2026-10-15')).toMatchObject({ kind: 'upcoming', daysUntil: 12 });
  });

  it('counts across a month boundary', () => {
    expect(tripPhase('2026-11-02', 3, '2026-10-30')).toMatchObject({ kind: 'upcoming', daysUntil: 3 });
  });

  it('is day 1 on the start date and day N on the last day', () => {
    expect(tripPhase('2026-10-15', 11, '2026-10-15')).toEqual({ kind: 'active', dayNumber: 1, dayCount: 11, date: '2026-10-15' });
    expect(tripPhase('2026-10-05', 11, '2026-10-15')).toMatchObject({ kind: 'active', dayNumber: 11 });
  });

  it('is finished the day after the last planned day', () => {
    expect(tripPhase('2026-10-05', 10, '2026-10-15')).toEqual({ kind: 'finished', endDate: '2026-10-14', daysSince: 1 });
  });
});

describe('minutesOfDay', () => {
  it('reads 24-hour and 12-hour times', () => {
    expect(minutesOfDay('07:30')).toBe(450);
    expect(minutesOfDay('7:05')).toBe(425);
    expect(minutesOfDay('12:00 AM')).toBe(0);
    expect(minutesOfDay('12:15 pm')).toBe(735);
    expect(minutesOfDay('2:30 PM')).toBe(870);
  });

  it('refuses what a clock cannot read', () => {
    expect(minutesOfDay(undefined)).toBeNull();
    expect(minutesOfDay('Morning')).toBeNull();
    expect(minutesOfDay('25:00')).toBeNull();
    expect(minutesOfDay('13:00 PM')).toBeNull();
  });
});

describe('dayMoments', () => {
  const day = ['07:30', '14:00', '18:00'];

  it('marks everything as still to come before the first plan', () => {
    expect(dayMoments(day, 6 * 60)).toEqual([ 'next', undefined, undefined ]);
  });

  it('marks the plan under way as now and the following one as next', () => {
    expect(dayMoments(day, 15 * 60)).toEqual(['past', 'now', 'next']);
  });

  it('does not keep a plan "now" long after it began', () => {
    expect(dayMoments(day, 7 * 60 + 30 + NOW_WINDOW_MINUTES + 1)).toEqual(['past', 'next', undefined]);
  });

  it('leaves untimed plans unmarked and does not depend on order', () => {
    expect(dayMoments(['18:00', 'Morning', '07:30'], 8 * 60)).toEqual(['next', undefined, 'now']);
  });

  it('has nothing next after the last plan', () => {
    expect(dayMoments(day, 19 * 60)).toEqual(['past', 'past', 'now']);
  });
});

describe('formatMinutesUntil', () => {
  it('reads like a departure board', () => {
    expect(formatMinutesUntil(0)).toBe('now');
    expect(formatMinutesUntil(45)).toBe('in 45 min');
    expect(formatMinutesUntil(60)).toBe('in 1 h');
    expect(formatMinutesUntil(80)).toBe('in 1 h 20 min');
  });
});

describe('tripReadiness', () => {
  it('points at the first open day', () => {
    const [days] = tripReadiness({ plansPerDay: [3, 0, 2, 0], checklist: null, bookingCount: 0 });
    expect(days).toMatchObject({ label: '2 days still open', detail: '2/4', done: false, firstOpenDay: 2, progress: 0.5 });
  });

  it('is ready when every day has a plan, the list is ticked off and something is booked', () => {
    const items = tripReadiness({
      plansPerDay: [1, 2],
      checklist: [{ completed: true }, { completed: true }],
      bookingCount: 2,
    });
    expect(items.map((item) => item.done)).toEqual([true, true, true]);
    expect(items.map((item) => item.label)).toEqual(['Every day planned', 'Checklist complete', '2 bookings saved']);
  });

  it('says so when the checklist was never opened on this device', () => {
    const checklist = tripReadiness({ plansPerDay: [1], checklist: null, bookingCount: 0 })[1];
    expect(checklist).toMatchObject({ label: 'Checklist not started', detail: '—', done: false });
  });

  it('counts a partly ticked checklist', () => {
    const checklist = tripReadiness({ plansPerDay: [1], checklist: [{ completed: true }, {}, { completed: false }], bookingCount: 0 })[1];
    expect(checklist).toMatchObject({ detail: '1/3', done: false });
    expect(checklist.progress).toBeCloseTo(1 / 3);
  });
});
