import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { BasicsSection } from './components/editor/BasicsSection';
import { normalizeConfig } from './config';
import { buildConfig, loadVacuumSegmentOptions } from './discovery';
import { dockOptionText, optionText, t, tf, vacuumStateText } from './i18n';
import { editorLanguage, et } from './i18n/editor';
import { createDiscoveryHass } from './test/discovery-hass';
import { configFixture, createHass } from './test/fixtures';

describe('Swedish translations', () => {
  it('accepts Swedish YAML configuration and preserves existing defaults', () => {
    expect(normalizeConfig({ ...configFixture, language: 'sv' }).language).toBe('sv');
    expect(normalizeConfig({ ...configFixture, language: undefined }).language).toBe('en');
  });

  it('uses the Swedish editor for regional locales', () => {
    expect(editorLanguage({ locale: { language: 'sv-SE' } }, 'en')).toBe('sv');
    expect(editorLanguage({ locale: { language: 'en' } }, 'sv')).toBe('en');
    expect(editorLanguage({}, 'sv')).toBe('sv');
    expect(et('sv', 'wizardStep', { n: 2, total: 7 })).toBe('Installationsguide · steg 2 av 7');
  });

  it('localizes the card and live values independently of the editor', () => {
    expect(t('sv', 'selectedRooms')).toBe('Valda rum');
    expect(tf('sv', 'minutesAgo', { n: '15' })).toBe('för 15 min sedan');
    expect(vacuumStateText('sv', 'docked')).toBe('I dockan');
    expect(optionText('sv', 'quiet')).toBe('Tyst');
    expect(optionText('sv', 'pure_water_flow_middle')).toBe('Medel');
    expect(dockOptionText('sv', '3h')).toBe('3 tim · Standard');
    expect(t('en', 'selectedRooms')).toBe('Selected rooms');
  });

  it.each(['sv', 'sv-SE'])('defaults newly discovered cards to Swedish for %s', async (language) => {
    const hass = createDiscoveryHass(undefined, { locale: { language } });
    const vacuum = 'vacuum.qrevo_curv_2_flow';
    const { config } = buildConfig(hass, vacuum, await loadVacuumSegmentOptions(hass, vacuum));
    expect(config.language).toBe('sv');
    expect(normalizeConfig(config).language).toBe('sv');
  });

  it('offers Svenska in the visual editor and saves the selected language', () => {
    const onChange = vi.fn();
    render(<BasicsSection language="sv" hass={createHass()} config={configFixture} onChange={onChange} t={(key) => et('sv', key)} />);
    const language = screen.getByLabelText('Kortets språk');
    expect(screen.getByRole('option', { name: 'Svenska' })).toHaveValue('sv');
    fireEvent.change(language, { target: { value: 'sv' } });
    expect(onChange.mock.calls.at(-1)?.[0].language).toBe('sv');
  });
});
