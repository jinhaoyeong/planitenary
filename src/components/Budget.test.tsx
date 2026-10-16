// @vitest-environment jsdom

import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { productionShapedBudgetFixture } from '../../supabase/functions/_shared/budgetDocument';
import { emptyItinerary } from '../lib/itinerarySanitize';
import type { Itinerary } from '../data';

const { hydrateTripBudget, saveTripBudget, useMediaQuery, wallet } = vi.hoisted(() => ({
  hydrateTripBudget: vi.fn(),
  saveTripBudget: vi.fn(),
  useMediaQuery: vi.fn(),
  /** The wallet's display currency and how many of it one ringgit buys. */
  wallet: { currency: 'MYR', perRinggit: 1 },
}));

vi.mock('../hooks/useMediaQuery', () => ({ useMediaQuery }));

vi.mock('../lib/tripBudget', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../lib/tripBudget')>();
  return {
    ...actual,
    hydrateTripBudget,
    saveTripBudget,
  };
});

vi.mock('../lib/supabase', () => ({
  isSupabaseConfigured: () => true,
  supabase: {
    channel: () => ({
      on: () => ({
        subscribe: () => ({ unsubscribe: () => {} }),
      }),
    }),
  },
}));

vi.mock('../contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'user-owner' },
    isDemoUser: false,
    isLocalTestUser: false,
  }),
}));

vi.mock('../contexts/CurrencyContext', () => ({
  // Rounds to whole units, as `convertCurrency` does.
  useCurrency: () => ({
    currency: wallet.currency,
    convert: (value: number) => Math.round(value * wallet.perRinggit),
    toBase: (value: number) => Math.round(value / wallet.perRinggit),
    rates: {},
  }),
}));

vi.mock('./CurrencySelector', () => ({
  BudgetCurrencyToggle: () => null,
  BudgetExchangeRate: () => <span>Exchange rate details</span>,
}));

import { Budget } from './Budget';

const itinerary: Itinerary = {
  ...emptyItinerary,
  id: 'trip-f5262604-cb74-4d39-af90-0d8a233c9906',
  name: 'Flight Acceptance Test',
  cities: ['Fukuoka'],
  days: [{ day: 1, date: '2026-08-20', stayCity: 'Fukuoka', activityCities: [], city: 'Fukuoka', title: 'Arrive', activities: [] }],
};

function mockSavedBudget(budget = productionShapedBudgetFixture()) {
  hydrateTripBudget.mockResolvedValue({
    ok: true,
    kind: 'server',
    budget,
    source: 'server',
    imported: false,
    configured: true,
    updatedAt: '2026-08-19T00:00:00.000Z',
  });
}

async function renderLoadedBudget() {
  const view = render(<Budget itinerary={itinerary} />);
  await waitFor(() => expect(screen.queryByText('Loading budget…')).not.toBeInTheDocument());
  return view;
}

function savesSucceed() {
  saveTripBudget.mockImplementation(async ({ budget }: { budget: ReturnType<typeof productionShapedBudgetFixture> }) => ({
    ok: true,
    budget,
    source: 'server',
    updatedAt: '2026-08-19T00:00:01.000Z',
    conflict: false,
  }));
}

function savedItemCost(category: 'flights' | 'accommodation', id: string, cost: string) {
  return expect.objectContaining({
    budget: expect.objectContaining({
      [category]: expect.objectContaining({
        items: expect.arrayContaining([expect.objectContaining({ id, cost })]),
      }),
    }),
  });
}

describe('Budget UI source of truth', () => {
  beforeEach(() => {
    hydrateTripBudget.mockReset();
    saveTripBudget.mockReset();
    useMediaQuery.mockReturnValue(false);
    wallet.currency = 'MYR';
    wallet.perRinggit = 1;
  });

  it('renders the server-hydrated wallet after loading', async () => {
    mockSavedBudget();
    render(<Budget itinerary={itinerary} />);
    expect(screen.getByText('Loading budget…')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText('Loading budget…')).not.toBeInTheDocument());
    expect(hydrateTripBudget).toHaveBeenCalledWith({
      tripId: itinerary.id,
      mode: 'server',
    });
    expect(screen.getByText(/8,200/)).toBeInTheDocument();
    expect(screen.getByText(/85/)).toBeInTheDocument();
    expect(screen.getByText('Daily average')).toBeVisible();
    expect(screen.getByText('Round-trip transport')).toBeVisible();
    expect(screen.getByText('Average nightly rate')).toBeVisible();
    expect(screen.queryByRole('button', { name: /Budget details/i })).not.toBeInTheDocument();
  });

  it('shows a quiet import notice without a raw server error', async () => {
    hydrateTripBudget.mockResolvedValue({
      ok: true,
      kind: 'server',
      budget: productionShapedBudgetFixture(),
      source: 'server',
      imported: true,
      configured: true,
      updatedAt: '2026-08-19T00:00:00.000Z',
    });
    render(<Budget itinerary={itinerary} />);
    await waitFor(() => expect(screen.getByText('Budget saved to your trip.')).toBeInTheDocument());
    expect(screen.queryByText(/PGRST|JWT|permission denied/i)).toBeNull();
  });

  it('explains an unsaved estimate once beneath the total', async () => {
    hydrateTripBudget.mockResolvedValue({
      ok: true,
      kind: 'none',
      budget: null,
      source: 'none',
      imported: false,
      configured: false,
    });
    useMediaQuery.mockReturnValue(true);
    await renderLoadedBudget();
    const total = screen.getByRole('region', { name: 'Trip total' });
    expect(within(total).getByText(/No saved spending limit yet/)).toBeVisible();
    expect(screen.getAllByText(/No saved spending limit yet/)).toHaveLength(1);
    expect(screen.queryByText(/Couldn’t save your budget/)).toBeNull();
    expect(screen.queryByText(/^Spent .* of /)).toBeNull();
  });

  describe('phone disclosures', () => {
    beforeEach(() => {
      useMediaQuery.mockReturnValue(true);
      mockSavedBudget();
    });

    it('shows category ranges and opens only the chosen category', async () => {
      const user = userEvent.setup();
      await renderLoadedBudget();
      const flights = screen.getByRole('button', { name: /^Flights.*1,200.*2,000/ });
      const accommodation = screen.getByRole('button', { name: /^Accommodation.*1,500.*3,000/ });

      expect(flights).toHaveAttribute('aria-expanded', 'false');
      expect(accommodation).toHaveAttribute('aria-expanded', 'false');
      expect(screen.getByText('Round-trip transport')).not.toBeVisible();
      expect(screen.getByText('Average nightly rate')).not.toBeVisible();

      await user.click(flights);
      expect(flights).toHaveAttribute('aria-expanded', 'true');
      expect(document.getElementById(flights.getAttribute('aria-controls')!)).toBeVisible();
      expect(screen.getByText('Round-trip transport')).toBeVisible();

      await user.click(accommodation);
      expect(flights).toHaveAttribute('aria-expanded', 'false');
      expect(accommodation).toHaveAttribute('aria-expanded', 'true');
      expect(screen.getByText('Round-trip transport')).not.toBeVisible();
      expect(screen.getByText('Average nightly rate')).toBeVisible();

      await user.click(accommodation);
      expect(accommodation).toHaveAttribute('aria-expanded', 'false');
      expect(screen.getByText('Average nightly rate')).not.toBeVisible();
    });

    it('gives each category its share of the trip and keeps Edit beside them', async () => {
      await renderLoadedBudget();
      expect(screen.getByRole('button', { name: /^Flights.*about 26% of the trip/ })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /^Accommodation.*about 36% of the trip/ })).toBeInTheDocument();
      const categories = screen.getByRole('region', { name: 'Budget categories' });
      expect(within(categories).getByRole('button', { name: /Edit budget/i })).toBeVisible();
    });

    it('shows what is left once spending has started, without opening details', async () => {
      await renderLoadedBudget();
      expect(screen.getByRole('button', { name: /Budget details/i })).toHaveAttribute('aria-expanded', 'false');
      expect(screen.getByText('Spent RM85 of RM8,200')).toBeVisible();
      expect(screen.getByText('RM8,115 left')).toBeVisible();
    });

    it('reveals summary metrics and exchange rates only when requested', async () => {
      const user = userEvent.setup();
      await renderLoadedBudget();
      const details = screen.getByRole('button', { name: /Budget details/i });
      expect(details).toHaveAttribute('aria-expanded', 'false');
      expect(screen.getByText('Daily average')).not.toBeVisible();
      expect(screen.getByText('Spent so far')).not.toBeVisible();
      expect(screen.getByText('Remaining')).not.toBeVisible();
      expect(screen.getByText('Exchange rate details')).not.toBeVisible();

      await user.click(details);
      expect(details).toHaveAttribute('aria-expanded', 'true');
      expect(screen.getByText('Daily average')).toBeVisible();
      expect(screen.getByText('Spent so far')).toBeVisible();
      expect(screen.getByText('Remaining')).toBeVisible();
      expect(screen.getByText('Exchange rate details')).toBeVisible();
      expect(screen.getByText('RM85')).toBeVisible();

      await user.click(details);
      expect(details).toHaveAttribute('aria-expanded', 'false');
      expect(screen.getByText('Daily average')).not.toBeVisible();
    });

    it('opens Flights for editing and retains changes when another category opens', async () => {
      const user = userEvent.setup();
      await renderLoadedBudget();
      await user.click(screen.getByRole('button', { name: /Edit budget/i }));
      const flights = screen.getByRole('button', { name: /^Flights/ });
      expect(flights).toHaveAttribute('aria-expanded', 'true');
      const maximum = screen.getByRole('textbox', { name: 'Flights maximum' });
      await user.clear(maximum);
      await user.type(maximum, '2500');

      await user.click(screen.getByRole('button', { name: /^Accommodation/ }));
      expect(flights).toHaveAttribute('aria-expanded', 'false');
      expect(screen.getByRole('textbox', { name: 'Accommodation maximum' })).toBeVisible();
      expect(screen.queryByRole('textbox', { name: 'Flights maximum' })).not.toBeInTheDocument();

      await user.click(flights);
      expect(screen.getByRole('textbox', { name: 'Flights maximum' })).toHaveValue('2500');
      await user.click(screen.getByRole('button', { name: /^Done/ }));
      expect(screen.getByRole('button', { name: /^Flights.*2,500/ })).toBeVisible();
    });

    it('keeps overspending visible while the summary is collapsed', async () => {
      const budget = productionShapedBudgetFixture();
      budget.expenses[0].amountMYR = 9000;
      mockSavedBudget(budget);
      await renderLoadedBudget();

      expect(screen.getByRole('button', { name: /Budget details/i })).toHaveAttribute('aria-expanded', 'false');
      expect(screen.getByText(/over.*budget|over.*plan|above.*budget|above.*plan/i)).toBeVisible();
      expect(screen.getByText(/over.*budget|over.*plan|above.*budget|above.*plan/i)).toHaveTextContent(/800/);
    });

    it('replaces the estimate with the saved budget state after the first successful autosave', async () => {
      const user = userEvent.setup();
      hydrateTripBudget.mockResolvedValue({
        ok: true,
        kind: 'none',
        budget: null,
        source: 'none',
        imported: false,
        configured: false,
      });
      saveTripBudget.mockImplementation(async ({ budget }: { budget: ReturnType<typeof productionShapedBudgetFixture> }) => ({
        ok: true,
        budget,
        source: 'server',
        updatedAt: '2026-08-19T00:00:01.000Z',
        conflict: false,
      }));
      await renderLoadedBudget();
      expect(screen.getByText('Estimated trip cost')).toBeVisible();
      expect(screen.getByText(/No saved spending limit yet/)).toBeVisible();

      await user.click(screen.getByRole('button', { name: /Edit budget/i }));
      const maximum = screen.getByRole('textbox', { name: 'Flights maximum' });
      await user.clear(maximum);
      await user.type(maximum, '2500');
      await user.click(screen.getByRole('button', { name: /^Done/ }));

      await waitFor(() => expect(screen.getByText('Saved spending budget')).toBeVisible(), { timeout: 2500 });
      expect(screen.getByText('Your saved spending range for this trip.')).toBeVisible();
      expect(screen.queryByText(/No saved spending limit yet/)).not.toBeInTheDocument();
      expect(screen.queryByText('Estimated trip cost')).not.toBeInTheDocument();
      expect(saveTripBudget).toHaveBeenCalledWith(expect.objectContaining({
        tripId: itinerary.id,
        mode: 'server',
        budget: expect.objectContaining({ flights: expect.objectContaining({ max: 2500 }) }),
      }));
    });

    it('keeps a failed autosave visible after editing is closed', async () => {
      const user = userEvent.setup();
      saveTripBudget.mockResolvedValue({ ok: false, message: 'Couldn’t save your budget. Try again.' });
      await renderLoadedBudget();
      await user.click(screen.getByRole('button', { name: /Edit budget/i }));
      const maximum = screen.getByRole('textbox', { name: 'Flights maximum' });
      await user.clear(maximum);
      await user.type(maximum, '2500');
      await user.click(screen.getByRole('button', { name: /^Done/ }));

      await waitFor(() => expect(screen.getByText('Couldn’t save your budget. Try again.')).toBeVisible(), { timeout: 2500 });
      expect(saveTripBudget).toHaveBeenCalledWith(expect.objectContaining({
        tripId: itinerary.id,
        mode: 'server',
        budget: expect.objectContaining({ flights: expect.objectContaining({ max: 2500 }) }),
      }));
      expect(screen.getByRole('button', { name: /Budget details/i })).toHaveAttribute('aria-expanded', 'false');
      expect(screen.queryByText('Budget saved to your trip.')).not.toBeInTheDocument();
    });
  });

  describe('editing in place on a phone', () => {
    beforeEach(() => {
      useMediaQuery.mockReturnValue(true);
      mockSavedBudget();
      savesSucceed();
    });

    it('changes an item estimate on a double tap and saves it', async () => {
      const user = userEvent.setup();
      await renderLoadedBudget();
      const flights = screen.getByRole('button', { name: /^Flights/ });
      await user.click(flights);
      const details = document.getElementById(flights.getAttribute('aria-controls')!)!;
      expect(within(details).getByText('Double-tap to edit')).toBeVisible();

      await user.dblClick(screen.getByText('Round-trip transport'));
      const field = screen.getByRole('textbox', { name: 'Round-trip transport, in RM' });
      expect(field).toHaveFocus();
      expect(field).toHaveValue('1800');
      await user.clear(field);
      await user.type(field, '2400{Enter}');

      expect(screen.queryByRole('textbox', { name: 'Round-trip transport, in RM' })).not.toBeInTheDocument();
      expect(screen.getByText('RM 2,400')).toBeVisible();
      // 2,400 and 120 of items now reach past the 2,000 ceiling.
      expect(flights).toHaveAccessibleName(/RM1,200 – RM2,520/);
      await waitFor(() => expect(saveTripBudget).toHaveBeenCalledWith(savedItemCost('flights', 'def-flight-1', 'RM 2400')), { timeout: 2500 });
    });

    it('puts the estimate back on Escape', async () => {
      const user = userEvent.setup();
      await renderLoadedBudget();
      await user.click(screen.getByRole('button', { name: /^Flights/ }));
      await user.dblClick(screen.getByText('Round-trip transport'));
      await user.type(screen.getByRole('textbox', { name: 'Round-trip transport, in RM' }), '9{Escape}');

      expect(screen.queryByRole('textbox', { name: 'Round-trip transport, in RM' })).not.toBeInTheDocument();
      expect(screen.getByText('RM 1,800')).toBeVisible();
      await new Promise((resolve) => setTimeout(resolve, 1200));
      expect(saveTripBudget).not.toHaveBeenCalled();
    });

    it('keeps the number of nights a count rather than money', async () => {
      const user = userEvent.setup();
      await renderLoadedBudget();
      await user.click(screen.getByRole('button', { name: /^Accommodation/ }));
      expect(screen.getByText('5 Nights')).toBeVisible();

      await user.dblClick(screen.getByText('Number of nights'));
      const field = screen.getByRole('textbox', { name: 'Number of nights, in nights' });
      expect(field).toHaveValue('5');
      await user.clear(field);
      await user.type(field, '7{Enter}');

      expect(screen.getByText('7 Nights')).toBeVisible();
      await waitFor(() => expect(saveTripBudget).toHaveBeenCalledWith(savedItemCost('accommodation', 'def-acc-2', '7 Nights')), { timeout: 2500 });
    });

    it('opens a closed category with its range ready on a double tap of the range', async () => {
      const user = userEvent.setup();
      await renderLoadedBudget();
      const flights = screen.getByRole('button', { name: /^Flights/ });
      expect(flights).toHaveAttribute('aria-expanded', 'false');

      await user.dblClick(within(flights).getByText('RM1,200 – RM2,000'));
      expect(flights).toHaveAttribute('aria-expanded', 'true');
      const minimum = screen.getByRole('textbox', { name: 'Flights minimum' });
      expect(minimum).toHaveFocus();
      await user.clear(minimum);
      await user.type(minimum, '1000{Enter}');
      const maximum = screen.getByRole('textbox', { name: 'Flights maximum' });
      expect(maximum).toHaveFocus();
      await user.clear(maximum);
      await user.type(maximum, '2600{Enter}');

      expect(screen.queryByRole('textbox', { name: 'Flights maximum' })).not.toBeInTheDocument();
      expect(flights).toHaveAccessibleName(/RM1,000 – RM2,600/);
      await waitFor(() => expect(saveTripBudget).toHaveBeenCalledWith(expect.objectContaining({
        budget: expect.objectContaining({ flights: expect.objectContaining({ min: 1000, max: 2600 }) }),
      })), { timeout: 2500 });
    });

    it('keeps an open category open for a double tap of its range, and still closes it on one tap', async () => {
      const user = userEvent.setup();
      await renderLoadedBudget();
      const flights = screen.getByRole('button', { name: /^Flights/ });
      await user.click(flights);

      await user.dblClick(within(flights).getByText('RM1,200 – RM2,000'));
      expect(flights).toHaveAttribute('aria-expanded', 'true');
      expect(screen.getByRole('textbox', { name: 'Flights minimum' })).toHaveFocus();
      await user.keyboard('{Escape}');

      await user.click(within(flights).getByText('RM1,200 – RM2,000'));
      expect(flights).toHaveAttribute('aria-expanded', 'true');
      await waitFor(() => expect(flights).toHaveAttribute('aria-expanded', 'false'));
    });

    it('shows and saves item costs in the wallet currency, from Edit budget too', async () => {
      wallet.currency = 'EUR';
      wallet.perRinggit = 0.2;
      const user = userEvent.setup();
      await renderLoadedBudget();
      await user.click(screen.getByRole('button', { name: /^Flights/ }));
      expect(screen.getByText('€ 360')).toBeVisible();

      await user.dblClick(screen.getByText('Round-trip transport'));
      const field = screen.getByRole('textbox', { name: 'Round-trip transport, in €' });
      expect(field).toHaveValue('360');
      await user.clear(field);
      await user.type(field, '400{Enter}');
      expect(screen.getByText('€ 400')).toBeVisible();

      await user.click(screen.getByRole('button', { name: /Edit budget/i }));
      const baggage = screen.getByRole('textbox', { name: 'Flights item 2 cost' });
      expect(baggage).toHaveValue('24');
      await user.clear(baggage);
      await user.type(baggage, '50');
      expect(baggage).toHaveValue('50');
      await user.click(screen.getByRole('button', { name: /^Done/ }));

      expect(screen.getByText('€ 50')).toBeVisible();
      await waitFor(() => expect(saveTripBudget).toHaveBeenLastCalledWith(expect.objectContaining({
        budget: expect.objectContaining({
          flights: expect.objectContaining({
            items: [
              expect.objectContaining({ id: 'def-flight-1', cost: 'RM 2000' }),
              expect.objectContaining({ id: 'def-flight-2', cost: 'RM 250' }),
            ],
          }),
        }),
      })), { timeout: 2500 });
    });
  });

  it('edits a figure in place on a double click on a wide screen', async () => {
    mockSavedBudget();
    savesSucceed();
    const user = userEvent.setup();
    await renderLoadedBudget();
    expect(screen.getAllByText('Double-click to edit')[0]).toBeVisible();

    await user.dblClick(screen.getByText('RM1,200 – RM2,000'));
    expect(screen.getByRole('textbox', { name: 'Flights minimum' })).toHaveFocus();
    // Moving between the two fields is still editing; Escape then drops the change.
    await user.tab();
    const maximum = screen.getByRole('textbox', { name: 'Flights maximum' });
    expect(maximum).toHaveFocus();
    await user.clear(maximum);
    await user.type(maximum, '2200');
    await user.tab({ shift: true });
    expect(screen.getByRole('textbox', { name: 'Flights minimum' })).toHaveFocus();
    await user.keyboard('{Escape}');

    expect(screen.queryByRole('textbox', { name: 'Flights maximum' })).not.toBeInTheDocument();
    expect(screen.getByText('RM1,200 – RM2,000')).toBeVisible();

    await user.dblClick(screen.getByText('Round-trip transport'));
    await user.type(screen.getByRole('textbox', { name: 'Round-trip transport, in RM' }), '{Backspace}{Backspace}{Backspace}{Backspace}1500');
    await user.tab();
    expect(screen.getByText('RM 1,500')).toBeVisible();
  });

  describe('leaving before autosave', () => {
    const editedFlights = {
      tripId: itinerary.id,
      mode: 'server',
      budget: expect.objectContaining({ flights: expect.objectContaining({ max: 2500 }) }),
    };

    beforeEach(() => {
      useMediaQuery.mockReturnValue(true);
      mockSavedBudget();
      saveTripBudget.mockImplementation(async ({ budget }: { budget: ReturnType<typeof productionShapedBudgetFixture> }) => ({
        ok: true,
        budget,
        source: 'server',
        updatedAt: '2026-08-19T00:00:01.000Z',
        conflict: false,
      }));
    });

    async function editFlightsMaximum() {
      const user = userEvent.setup();
      await user.click(screen.getByRole('button', { name: /Edit budget/i }));
      const maximum = screen.getByRole('textbox', { name: 'Flights maximum' });
      await user.clear(maximum);
      await user.type(maximum, '2500');
    }

    it('saves the edit straight away when the page closes inside the autosave delay', async () => {
      const { unmount } = await renderLoadedBudget();
      await editFlightsMaximum();
      expect(saveTripBudget).not.toHaveBeenCalled();

      unmount();

      expect(saveTripBudget).toHaveBeenCalledTimes(1);
      expect(saveTripBudget).toHaveBeenCalledWith(editedFlights);
    });

    it('saves the edit when the app is hidden, and not again on leaving', async () => {
      const { unmount } = await renderLoadedBudget();
      await editFlightsMaximum();
      expect(saveTripBudget).not.toHaveBeenCalled();

      window.dispatchEvent(new Event('pagehide'));
      expect(saveTripBudget).toHaveBeenCalledTimes(1);
      expect(saveTripBudget).toHaveBeenCalledWith(editedFlights);

      unmount();
      expect(saveTripBudget).toHaveBeenCalledTimes(1);
    });

    it('does not save again on leaving once autosave has run', async () => {
      const { unmount } = await renderLoadedBudget();
      await editFlightsMaximum();
      await waitFor(() => expect(saveTripBudget).toHaveBeenCalledTimes(1), { timeout: 2500 });

      unmount();

      expect(saveTripBudget).toHaveBeenCalledTimes(1);
      expect(saveTripBudget).toHaveBeenCalledWith(editedFlights);
    });
  });
});
