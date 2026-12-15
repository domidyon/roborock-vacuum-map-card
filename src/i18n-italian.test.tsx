import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { BasicsSection } from './components/editor/BasicsSection';
import { normalizeConfig } from './config';
import { buildConfig, loadVacuumSegmentOptions } from './discovery';
import { t, dockOptionText, optionText, vacuumStateText } from './i18n';
import { et, editorLanguage } from './i18n/editor';
import { createDiscoveryHass } from './test/discovery-hass';
import { configFixture, createHass } from './test/fixtures';

describe('Italian translations', () => {
  it('accepts Italian YAML configuration and preserves existing defaults', () => {
    expect(normalizeConfig({ ...configFixture, language: 'it' }).language).toBe('it');
    expect(normalizeConfig({ ...configFixture, language: undefined }).language).toBe('en');
  });

  it('uses Italian card text, robot states and interpolated phrases', () => {
    expect(t('it', 'configureTitle')).toBe('Configura la pulizia');
    expect(t('it', 'minutesAgo')).toBe('{n} min fa');
    expect(vacuumStateText('it', 'returning_home')).toBe('Ritorno alla base');
    expect(et('it', 'wizardStep', { n: 2, total: 7 })).toBe('Configurazione guidata · passaggio 2 di 7');
  });

  it('uses the Home Assistant locale before the card language', () => {
    expect(editorLanguage({ locale: { language: 'it-IT' } }, 'en')).toBe('it');
    expect(editorLanguage({ locale: { language: 'en' } }, 'it')).toBe('en');
    expect(editorLanguage({}, 'it')).toBe('it');
  });

  it('labels suction, routes, raw water-slider values and dock settings', () => {
    expect(optionText('it', 'quiet')).toBe('Silenzioso');
    expect(optionText('it', 'deep_plus')).toBe('Intenso+');
    expect(optionText('it', 'pure_water_flow_middle')).toBe('Medio');
    expect(dockOptionText('it', 'smart')).toBe('Intelligente');
    expect(dockOptionText('it', 'hot')).toBe('Alta temperatura');
    expect(dockOptionText('it', '3h')).toBe('3 ore · Standard');
    expect(optionText('it', 'future_option')).toBe('Future Option');
  });

  it.each(['it', 'it-IT'])('defaults newly discovered cards to Italian for %s', async (language) => {
    const hass = createDiscoveryHass(undefined, { locale: { language } });
    const vacuum = 'vacuum.qrevo_curv_2_flow';
    const { config } = buildConfig(hass, vacuum, await loadVacuumSegmentOptions(hass, vacuum));
    expect(config.language).toBe('it');
    expect(normalizeConfig(config).language).toBe('it');
  });

  it('offers Italiano in the visual editor and saves the selected language', () => {
    const onChange = vi.fn();
    render(<BasicsSection language="it" hass={createHass()} config={configFixture} onChange={onChange} t={(key) => et('it', key)} />);
    const language = screen.getByLabelText('Lingua della scheda');
    expect(screen.getByRole('option', { name: 'Italiano' })).toHaveValue('it');
    fireEvent.change(language, { target: { value: 'it' } });
    expect(onChange.mock.calls.at(-1)?.[0].language).toBe('it');
  });
});
