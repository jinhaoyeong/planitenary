import { describe, expect, it } from 'vitest';
import type { Itinerary } from '../data';
import { emptyItinerary } from './itinerarySanitize';
import { itineraryDateLabel } from './itineraryDate';

const trip = (dates: string[], startDate?: string, endDate?: string): Itinerary => ({
  ...emptyItinerary,
  days: dates.map((date, index) => ({
    day: index + 1, date, city: 'Paris', stayCity: 'Paris', activityCities: [], title: '', activities: [],
  })),
  tripProfile: startDate ? { version: 1, startDate, endDate, destinations: [] } : undefined,
});

describe('itinerary calendar labels', () => {
  it('uses the trip year for legacy month/day labels', () => {
    expect(itineraryDateLabel(trip(['Sep 10'], '2026-09-10', '2026-09-17'), 0)).toEqual({
      iso: '2026-09-10',
      date: 'Sep 10',
      weekday: 'Thu',
      fullWeekday: 'Thursday',
      accessibleDate: 'Thursday, September 10, 2026',
    });
  });

  it('resolves the right year when a trip crosses New Year', () => {
    const itinerary = trip(['Dec 31', 'Jan 1'], '2026-12-31', '2027-01-01');
    expect(itineraryDateLabel(itinerary, 0).weekday).toBe('Thu');
    expect(itineraryDateLabel(itinerary, 1)).toMatchObject({ iso: '2027-01-01', weekday: 'Fri' });
  });

  it('keeps the calendar weekday around a daylight-saving transition', () => {
    const itinerary = trip(['2026-11-01', '2026-11-02']);
    expect(itineraryDateLabel(itinerary, 0).weekday).toBe('Sun');
    expect(itineraryDateLabel(itinerary, 1).weekday).toBe('Mon');
  });

  it('does not guess a year or weekday for an undated legacy plan', () => {
    expect(itineraryDateLabel(trip(['Sep 10']), 0)).toEqual({ date: 'Sep 10' });
  });

  it('does not invent a weekday for an invalid calendar date', () => {
    expect(itineraryDateLabel(trip(['2026-02-30']), 0)).toEqual({ date: '2026-02-30' });
  });
});
