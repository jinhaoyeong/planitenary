// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Activity, Itinerary } from '../data';
import { emptyItinerary } from '../lib/itinerarySanitize';
import { ItineraryView } from './ItineraryView';

vi.mock('../lib/photoStorage', () => ({
  getPhotos: vi.fn(async () => []),
  subscribeToPhotoChanges: () => () => {},
  syncAllPhotosFromRemote: vi.fn(async () => {}),
}));

vi.mock('./PlannerPreview', () => ({
  PlannerPreview: () => null,
}));

vi.mock('./ItineraryChangeHistoryPanel', () => ({
  ItineraryChangeHistoryPanel: () => null,
}));

vi.mock('./PhotoGallery', () => ({
  PhotoGallery: () => null,
}));

vi.mock('../contexts/CurrencyContext', () => ({
  useCurrency: () => ({ homeCurrency: 'MYR', rates: {}, currency: 'MYR' }),
}));

const castle: Activity = {
  id: 'castle',
  time: '11:00',
  name: 'Osaka Castle',
  description: 'Keep',
  type: 'sight',
};

const trip: Itinerary = {
  ...emptyItinerary,
  id: 'trip-open-day',
  name: 'Open day trip',
  cities: ['Osaka'],
  days: [{ day: 1, date: '17 Aug', stayCity: 'Osaka', activityCities: [], city: 'Osaka', title: 'Castle day', activities: [castle] }],
};

beforeEach(() => {
  window.sessionStorage.clear();
});

describe('the open day', () => {
  it('shows the weekday in both day navigation and the selected-day heading', () => {
    const datedTrip = {
      ...trip,
      tripProfile: { version: 1, startDate: '2026-08-17', endDate: '2026-08-17', dayCount: 1, destinations: [{ city: 'Osaka' }] },
    };
    const { container } = render(<ItineraryView itinerary={datedTrip} />);
    fireEvent.click(screen.getByText('01'));

    const day = screen.getByRole('tab', { name: 'Monday, August 17, 2026, day 1, Osaka' });
    expect(day).toHaveTextContent('Mon, Aug 17');
    expect(container.querySelector('.tt-day-heading-meta time')).toHaveTextContent('Monday, Aug 17');
    expect(container.querySelector('.tt-day-heading-meta time')).toHaveAttribute('datetime', '2026-08-17');
  });

  it('is still open after leaving the section and coming back, when the shell asks for it', () => {
    const { unmount } = render(<ItineraryView itinerary={trip} rememberOpenDay />);
    fireEvent.click(screen.getByText('01'));
    expect(screen.getByRole('button', { name: 'Back to Overview' })).toBeInTheDocument();

    unmount();
    render(<ItineraryView itinerary={trip} rememberOpenDay />);
    expect(screen.getByRole('button', { name: 'Back to Overview' })).toBeInTheDocument();
  });

  it('is forgotten once the traveller goes back to the overview', () => {
    const { unmount } = render(<ItineraryView itinerary={trip} rememberOpenDay />);
    fireEvent.click(screen.getByText('01'));
    fireEvent.click(screen.getByRole('button', { name: 'Back to Overview' }));

    unmount();
    render(<ItineraryView itinerary={trip} rememberOpenDay />);
    expect(screen.queryByRole('button', { name: 'Back to Overview' })).toBeNull();
  });

  it('starts fresh in a view that does not ask to remember', () => {
    const { unmount } = render(<ItineraryView itinerary={trip} />);
    fireEvent.click(screen.getByText('01'));

    unmount();
    cleanup();
    render(<ItineraryView itinerary={trip} />);
    expect(screen.queryByRole('button', { name: 'Back to Overview' })).toBeNull();
  });
});

describe("a plan's actions", () => {
  it('keeps Map on the card and the rest behind More', () => {
    render(<ItineraryView itinerary={trip} />);
    fireEvent.click(screen.getByText('01'));

    expect(screen.getByRole('link', { name: /Map/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Lock schedule for Osaka Castle/ })).toBeNull();

    const more = screen.getByRole('button', { name: 'More for Osaka Castle' });
    expect(more).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(more);

    expect(more).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('button', { name: /Lock schedule for Osaka Castle/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Voice note/ })).toBeInTheDocument();
  });
});
