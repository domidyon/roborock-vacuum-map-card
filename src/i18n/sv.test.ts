import { describe, expect, it } from 'vitest';
import { editorLanguage, et } from './editor';
import { dockOptionText, optionText, t, tf, vacuumStateText } from './index';

describe('Swedish translations', () => {
  it('uses the Swedish editor for regional locales', () => {
    const hass = { locale: { language: 'sv-SE' } } as Parameters<typeof editorLanguage>[0];
    expect(editorLanguage(hass, 'en')).toBe('sv');
    expect(et('sv', 'wizardStep', { n: 2, total: 7 })).toBe('Installationsguide · steg 2 av 7');
  });

  it('localizes the card and live values independently of the editor', () => {
    expect(t('sv', 'selectedRooms')).toBe('Valda rum');
    expect(tf('sv', 'minutesAgo', { n: '15' })).toBe('för 15 min sedan');
    expect(vacuumStateText('sv', 'docked')).toBe('I dockan');
    expect(optionText('sv', 'quiet')).toBe('Tyst');
    expect(dockOptionText('sv', '3h')).toBe('3 tim · Standard');
    expect(t('en', 'selectedRooms')).toBe('Selected rooms');
  });
});
