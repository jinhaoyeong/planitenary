// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppSettingsPanel } from './AppSettingsPanel';
import { JOURNEY_PALETTE_STORAGE_KEY, loadJourneyPalette } from '../lib/journeyPalette';

vi.mock('./CurrencySelector', () => ({ CurrencyPairSettings: () => null }));
vi.mock('./TripIdentityPanel', () => ({ TripIdentityPanel: () => null }));

beforeEach(() => {
  window.localStorage.clear();
  document.documentElement.removeAttribute('data-journey-palette');
  document.documentElement.removeAttribute('data-theme');
});

const renderPanel = () =>
  render(<AppSettingsPanel showPets={false} onTogglePets={vi.fn()} />);

describe('choosing a colour palette from settings', () => {
  it('offers every colourway as a radio, with the shipped one selected', () => {
    renderPanel();

    const group = screen.getByRole('radiogroup', { name: 'Colour palette' });
    expect(group).toBeInTheDocument();

    const airmail = screen.getByRole('radio', { name: /Airmail/ });
    expect(airmail).toHaveAttribute('aria-checked', 'true');
    for (const name of [/Passport/, /Sunset/, /Lagoon/, /Graphite/]) {
      expect(screen.getByRole('radio', { name })).toHaveAttribute('aria-checked', 'false');
    }
    expect(screen.getByLabelText('Selected colour palette preview')).toHaveTextContent('Your next journey');
  });

  it('applies the chosen colourway to the document and remembers it', () => {
    renderPanel();

    fireEvent.click(screen.getByRole('radio', { name: /Passport/ }));

    expect(document.documentElement.getAttribute('data-journey-palette')).toBe('passport');
    expect(window.localStorage.getItem(JOURNEY_PALETTE_STORAGE_KEY)).toBe('passport');
    expect(loadJourneyPalette()).toBe('passport');
    expect(screen.getByRole('radio', { name: /Passport/ })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('radio', { name: /Airmail/ })).toHaveAttribute('aria-checked', 'false');
  });

  it('opens on the colourway already saved on this device', () => {
    window.localStorage.setItem(JOURNEY_PALETTE_STORAGE_KEY, 'sunset');

    renderPanel();

    expect(screen.getByRole('radio', { name: /Sunset/ })).toHaveAttribute('aria-checked', 'true');
  });

  it('falls back to the shipped colourway when a retired palette is saved', () => {
    window.localStorage.setItem(JOURNEY_PALETTE_STORAGE_KEY, 'rose-pink');

    renderPanel();

    expect(screen.getByRole('radio', { name: /Airmail/ })).toHaveAttribute('aria-checked', 'true');
  });

  it('leaves the light/dark choice alone', () => {
    document.documentElement.dataset.theme = 'dark';

    renderPanel();
    fireEvent.click(screen.getByRole('radio', { name: /Lagoon/ }));

    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(document.documentElement.getAttribute('data-journey-palette')).toBe('lagoon');
  });
});
