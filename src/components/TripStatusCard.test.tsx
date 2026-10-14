// @vitest-environment jsdom

import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Itinerary } from '../data';
import { TripStatusCard } from './TripStatusCard';

const itinerary: Itinerary = {
  id: 'osaka',
  name: 'Osaka',
  cities: ['Osaka'],
  description: '',
  days: [
    {
      day: 1,
      date: 'Nov 2',
      city: 'Osaka',
      title: 'Arrival',
      activities: [{ time: '15:00', name: 'Check in', description: '', type: 'hotel' }],
    },
    {
      day: 2,
      date: 'Nov 3',
      city: 'Osaka',
      title: 'Castle and market',
      activities: [
        { time: '09:00', name: 'Osaka Castle', description: '', type: 'sight' },
        { time: '12:30', name: 'Kuromon Market', description: '', type: 'food' },
        { time: '18:00', name: 'Dotonbori', description: '', type: 'walk' },
      ],
    },
    { day: 3, date: 'Nov 4', city: 'Osaka', title: 'Free day', activities: [] },
  ],
} as unknown as Itinerary;

const baseProps = {
  itinerary,
  checklist: [{ completed: true }, { completed: false }],
  bookingCount: 0,
  onOpenDay: vi.fn(),
};

describe('TripStatusCard', () => {
  it('counts down before the trip and leads each unready item to its fix', () => {
    const onOpenDay = vi.fn();
    const onNavigate = vi.fn();
    const onManageBookings = vi.fn();
    render(
      <TripStatusCard
        {...baseProps}
        startDate="2026-11-02"
        now={new Date(2026, 9, 21, 10, 0)}
        onOpenDay={onOpenDay}
        onNavigate={onNavigate}
        onManageBookings={onManageBookings}
      />,
    );

    expect(screen.getByText('Leaves in')).toBeInTheDocument();
    expect(screen.getByText('12')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /1 day still open/ }));
    expect(onOpenDay).toHaveBeenCalledWith(3);

    fireEvent.click(screen.getByRole('button', { name: /Checklist/ }));
    expect(onNavigate).toHaveBeenCalledWith('checklist');

    fireEvent.click(screen.getByRole('button', { name: /No bookings saved/ }));
    expect(onManageBookings).toHaveBeenCalled();
  });

  it('says tomorrow the day before', () => {
    render(<TripStatusCard {...baseProps} startDate="2026-11-02" now={new Date(2026, 10, 1, 20, 0)} />);
    expect(screen.getByText('Tomorrow')).toBeInTheDocument();
  });

  it('names today and what is now and next during the trip', () => {
    const onOpenDay = vi.fn();
    render(
      <TripStatusCard {...baseProps} startDate="2026-11-02" now={new Date(2026, 10, 3, 13, 15)} onOpenDay={onOpenDay} />,
    );

    expect(screen.getByText(/Day 2 of 3/)).toBeInTheDocument();
    expect(screen.getByText('Castle and market')).toBeInTheDocument();
    expect(screen.getByText('Kuromon Market')).toBeInTheDocument();
    expect(screen.getByText('since 12:30')).toBeInTheDocument();
    expect(screen.getByText('Dotonbori')).toBeInTheDocument();
    expect(screen.getByText('18:00 · in 4 h 45 min')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Open today/ }));
    expect(onOpenDay).toHaveBeenCalledWith(2);
  });

  it('offers to plan a free day rather than open an empty one', () => {
    render(<TripStatusCard {...baseProps} startDate="2026-11-02" now={new Date(2026, 10, 4, 9, 0)} />);
    expect(screen.getByText(/Nothing planned today/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Plan today/ })).toBeInTheDocument();
  });

  it('asks for dates when the trip has none', () => {
    const onAddDates = vi.fn();
    render(<TripStatusCard {...baseProps} now={new Date(2026, 9, 21)} onAddDates={onAddDates} />);

    expect(screen.getByText('Before you go')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Add travel dates/ }));
    expect(onAddDates).toHaveBeenCalled();
  });

  it('points at the photos and the spending once the trip is over', () => {
    const onNavigate = vi.fn();
    render(<TripStatusCard {...baseProps} startDate="2026-11-02" now={new Date(2026, 10, 8)} onNavigate={onNavigate} />);

    expect(screen.getByText('Welcome back')).toBeInTheDocument();
    expect(screen.getByText('Ended 4 days ago')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Add photos to the wall/ }));
    expect(onNavigate).toHaveBeenCalledWith('photos');
  });
});
