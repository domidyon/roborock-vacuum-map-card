import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { BasicsSection } from './components/editor/BasicsSection';
import { VacuumCard } from './components/VacuumCard';
import { normalizeConfig, validateConfig } from './config';
import { et } from './i18n/editor';
import { availableSelectionModes, defaultSelectionMode, effectiveSelectionMode } from './selection-modes';
import { configFixture, createHass } from './test/fixtures';
import type { RoborockVacuumMapCardConfig } from './types';

function loadMap() {
  const image = screen.getByRole('img');
  Object.defineProperty(image, 'naturalWidth', { configurable: true, value: 1200 });
  Object.defineProperty(image, 'naturalHeight', { configurable: true, value: 800 });
  fireEvent.load(image);
}

const withModes = (modes: Partial<RoborockVacuumMapCardConfig>) => ({ ...configFixture, ...modes });

describe('selection modes (#32)', () => {
  it('keeps both modes and Rooms as the default when nothing is configured', () => {
    expect(availableSelectionModes({})).toEqual(['rooms', 'zone']);
    expect(defaultSelectionMode({})).toBe('rooms');
    expect(availableSelectionModes({ available_selection_modes: [] })).toEqual(['rooms', 'zone']);
  });

  it('resolves the configured default and falls back to the first offered mode', () => {
    expect(defaultSelectionMode({ default_selection_mode: 'zone' })).toBe('zone');
    expect(defaultSelectionMode({ available_selection_modes: ['zone'] })).toBe('zone');
    expect(defaultSelectionMode({ default_selection_mode: 'rooms', available_selection_modes: ['zone'] })).toBe('zone');
    expect(availableSelectionModes({ available_selection_modes: ['zone', 'rooms', 'zone'] })).toEqual(['rooms', 'zone']);
  });

  it('always selects rooms on an assisted-carry floor', () => {
    const config = { available_selection_modes: ['zone' as const] };
    expect(effectiveSelectionMode(config, { assisted_carry: true }, 'zone')).toBe('rooms');
    expect(effectiveSelectionMode(config, {}, 'rooms')).toBe('zone');
  });

  it('validates the options in YAML', () => {
    expect(validateConfig(withModes({ default_selection_mode: 'zone', available_selection_modes: ['zone'] }))).toEqual([]);
    expect(validateConfig(withModes({ default_selection_mode: 'rooms', available_selection_modes: ['zone'] }))).toEqual([
      'default_selection_mode: Default selection mode must be one of available_selection_modes',
    ]);
    expect(validateConfig(withModes({ available_selection_modes: [] }))).not.toEqual([]);
    expect(validateConfig(withModes({ default_selection_mode: 'spot' as never }))).not.toEqual([]);
    expect(normalizeConfig(configFixture).available_selection_modes).toBeUndefined();
  });

  it('shows both tabs by default and opens in Rooms', () => {
    render(<VacuumCard hass={createHass()} config={configFixture} />);
    loadMap();
    expect(screen.getByRole('tab', { name: 'Rooms' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: 'Zone' })).toHaveAttribute('aria-selected', 'false');
  });

  it('opens in Zone when default_selection_mode is zone', () => {
    render(<VacuumCard hass={createHass()} config={withModes({ default_selection_mode: 'zone' })} />);
    loadMap();
    expect(screen.getByRole('tab', { name: 'Zone' })).toHaveAttribute('aria-selected', 'true');
  });

  it('hides the switch and stays in Zone on a zone-only card', () => {
    render(<VacuumCard hass={createHass()} config={withModes({ available_selection_modes: ['zone'] })} />);
    loadMap();
    expect(screen.queryByRole('tab', { name: 'Rooms' })).not.toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: 'Zone' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Kitchen' })).toHaveAttribute('aria-disabled', 'true');
  });

  it('hides the switch on a rooms-only card', async () => {
    render(<VacuumCard hass={createHass()} config={withModes({ available_selection_modes: ['rooms'] })} />);
    loadMap();
    expect(screen.queryByRole('tab', { name: 'Zone' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Kitchen' }));
    await userEvent.click(screen.getByRole('button', { name: 'Configure job' }));
    expect(screen.getByRole('dialog')).toHaveTextContent('Kitchen');
  });

  it('returns a zone-only card to Zone after leaving an assisted-carry floor', async () => {
    render(<VacuumCard hass={createHass()} config={withModes({ available_selection_modes: ['zone'] })} />);
    loadMap();
    await userEvent.click(screen.getByRole('tab', { name: 'Upstairs' }));
    expect(screen.getByRole('button', { name: 'Office' })).not.toHaveAttribute('aria-disabled', 'true');
    await userEvent.click(screen.getByRole('tab', { name: 'Downstairs' }));
    expect(screen.getByRole('button', { name: 'Kitchen' })).toHaveAttribute('aria-disabled', 'true');
  });

  it('sets both options from one choice in the visual editor', () => {
    const onChange = vi.fn();
    const props = { language: 'en' as const, hass: createHass(), onChange, t: (key: Parameters<typeof et>[1]) => et('en', key) };
    const { rerender } = render(<BasicsSection {...props} config={configFixture} />);
    const select = screen.getByLabelText('Map selection');
    expect(select).toHaveValue('both_rooms');

    fireEvent.change(select, { target: { value: 'zone' } });
    let next = onChange.mock.calls.at(-1)?.[0];
    expect(next.available_selection_modes).toEqual(['zone']);
    expect(next.default_selection_mode).toBeUndefined();

    rerender(<BasicsSection {...props} config={next} />);
    expect(screen.getByLabelText('Map selection')).toHaveValue('zone');

    fireEvent.change(screen.getByLabelText('Map selection'), { target: { value: 'both_zone' } });
    next = onChange.mock.calls.at(-1)?.[0];
    expect(next.available_selection_modes).toBeUndefined();
    expect(next.default_selection_mode).toBe('zone');

    fireEvent.change(screen.getByLabelText('Map selection'), { target: { value: 'both_rooms' } });
    next = onChange.mock.calls.at(-1)?.[0];
    expect(next.available_selection_modes).toBeUndefined();
    expect(next.default_selection_mode).toBeUndefined();
  });
});
